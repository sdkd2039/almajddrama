/* عزل صوت المنشد بالذكاء الاصطناعي داخل جهاز الزائر (MDX-Net «Kim Vocal 2» عبر onnxruntime-web).
   لا يُرسل أي صوت لأي خادم، والنموذج يُحمَّل مرة وحدة ويُحفظ في ذاكرة المتصفح. */
import * as ort from "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort.webgpu.min.mjs";

const MODEL_URL = "https://huggingface.co/seanghay/uvr_models/resolve/main/Kim_Vocal_2.onnx";
const MODEL_CACHE = "majd-ai-models-v2";
const MODEL_SHA256 = "ce74ef3b6a6024ce44211a07be9cf8bc6d87728cc852a68ab34eb8e58cde9c8b";
const N_FFT = 7680, HOP = 1024, DIM_F = 3072, DIM_T = 256, COMPENSATE = 1.009;
const N_BINS = N_FFT / 2 + 1;
const CHUNK = HOP * (DIM_T - 1);          // 261120
const TRIM = N_FFT / 2;                   // 3840
const GEN = CHUNK - 2 * TRIM;             // 253440

ort.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/";
ort.env.wasm.numThreads = 1;

const post = (m) => self.postMessage(m);
// وضع خفيف للجوالات والأجهزة الضعيفة: بدون كرت الشاشة، واستراحة بين كل جزء حتى ما يعلق الجهاز
const LITE = (navigator.userAgentData && navigator.userAgentData.mobile) || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
const rest = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- FFT مركّب بأي طول مكوّن من 2 و3 و5 (7680 = 2^9·3·5) ---------- */
function makeFFT(n) {
  const factors = []; let m = n;
  for (const p of [4, 2, 3, 5]) while (m % p === 0) { factors.push(p); m /= p; }
  if (m !== 1) throw new Error("FFT size");
  const twr = new Float64Array(n), twi = new Float64Array(n);
  for (let i = 0; i < n; i++) { twr[i] = Math.cos(-2 * Math.PI * i / n); twi[i] = Math.sin(-2 * Math.PI * i / n); }
  const tmpR = new Float64Array(n), tmpI = new Float64Array(n);
  // kissfft-style recursive decimation in time
  function work(outR, outI, oOff, inR, inI, iOff, fstride, istride, fi, inverse) {
    const p = factors[fi], mm = (fi === factors.length - 1) ? 1 : factors.slice(fi + 1).reduce((a, b) => a * b, 1);
    const begin = oOff, end = oOff + p * mm;
    if (mm === 1) {
      for (let k = 0, o = oOff, ii = iOff; o < end; k++, o++, ii += fstride * istride) { outR[o] = inR[ii]; outI[o] = inI[ii]; }
    } else {
      for (let k = 0, o = oOff, ii = iOff; o < end; k++, o += mm, ii += fstride * istride)
        work(outR, outI, o, inR, inI, ii, fstride * p, istride, fi + 1, inverse);
    }
    // butterflies
    const sgn = inverse ? -1 : 1;
    if (p === 2) {
      for (let k = 0; k < mm; k++) {
        const a = begin + k, b = a + mm, t = (k * fstride) % n;
        const wr = twr[t], wi = sgn * twi[t];
        const br = outR[b] * wr - outI[b] * wi, bi = outR[b] * wi + outI[b] * wr;
        outR[b] = outR[a] - br; outI[b] = outI[a] - bi; outR[a] += br; outI[a] += bi;
      }
    } else if (p === 4) {
      for (let k = 0; k < mm; k++) {
        const i0 = begin + k, i1 = i0 + mm, i2 = i1 + mm, i3 = i2 + mm;
        const t1 = (k * fstride) % n, t2 = (2 * k * fstride) % n, t3 = (3 * k * fstride) % n;
        const w1r = twr[t1], w1i = sgn * twi[t1], w2r = twr[t2], w2i = sgn * twi[t2], w3r = twr[t3], w3i = sgn * twi[t3];
        const s1r = outR[i1] * w1r - outI[i1] * w1i, s1i = outR[i1] * w1i + outI[i1] * w1r;
        const s2r = outR[i2] * w2r - outI[i2] * w2i, s2i = outR[i2] * w2i + outI[i2] * w2r;
        const s3r = outR[i3] * w3r - outI[i3] * w3i, s3i = outR[i3] * w3i + outI[i3] * w3r;
        const a0r = outR[i0] + s2r, a0i = outI[i0] + s2i, a1r = outR[i0] - s2r, a1i = outI[i0] - s2i;
        const a2r = s1r + s3r, a2i = s1i + s3i, a3r = s1r - s3r, a3i = s1i - s3i;
        outR[i0] = a0r + a2r; outI[i0] = a0i + a2i;
        outR[i2] = a0r - a2r; outI[i2] = a0i - a2i;
        // forward: -j*(a3); inverse: +j*(a3)
        if (!inverse) { outR[i1] = a1r + a3i; outI[i1] = a1i - a3r; outR[i3] = a1r - a3i; outI[i3] = a1i + a3r; }
        else { outR[i1] = a1r - a3i; outI[i1] = a1i + a3r; outR[i3] = a1r + a3i; outI[i3] = a1i - a3r; }
      }
    } else {
      // generic radix (3, 5)
      const sr = new Float64Array(p), si = new Float64Array(p);
      for (let u = 0; u < mm; u++) {
        for (let q1 = 0, k = u; q1 < p; q1++, k += mm) { sr[q1] = outR[begin + k]; si[q1] = outI[begin + k]; }
        for (let q1 = 0, k = u; q1 < p; q1++, k += mm) {
          let accR = sr[0], accI = si[0], twidx = 0;
          for (let q = 1; q < p; q++) {
            twidx = (twidx + fstride * k) % n;
            const wr = twr[twidx], wi = sgn * twi[twidx];
            accR += sr[q] * wr - si[q] * wi; accI += sr[q] * wi + si[q] * wr;
          }
          outR[begin + k] = accR; outI[begin + k] = accI;
        }
      }
    }
  }
  return {
    // يحوّل في نفس المصفوفات
    run(re, im, inverse) {
      tmpR.set(re); tmpI.set(im);
      work(re, im, 0, tmpR, tmpI, 0, 1, 1, 0, inverse);
    }
  };
}

const fft = makeFFT(N_FFT);
const win = new Float64Array(N_FFT);
for (let i = 0; i < N_FFT; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N_FFT); // hann periodic
const fr = new Float64Array(N_FFT), fi = new Float64Array(N_FFT);

// STFT للقناتين معًا (L + jR) → مصفوفة [4, DIM_F, DIM_T]: L_re, L_im, R_re, R_im
function stft(L, R, out) {
  const len = L.length, pad = N_FFT / 2;
  const at = (x, idx) => { // reflect padding
    let j = idx - pad;
    if (j < 0) j = -j; else if (j >= len) j = 2 * (len - 1) - j;
    return x[j];
  };
  const plane = DIM_F * DIM_T;
  for (let t = 0; t < DIM_T; t++) {
    const s = t * HOP;
    for (let i = 0; i < N_FFT; i++) { fr[i] = at(L, s + i) * win[i]; fi[i] = at(R, s + i) * win[i]; }
    fft.run(fr, fi, false);
    for (let k = 0; k < DIM_F; k++) {
      const nk = k === 0 ? 0 : N_FFT - k;
      const xr = fr[k], xi = fi[k], yr = fr[nk], yi = fi[nk];
      const o = k * DIM_T + t;
      out[o] = (xr + yr) / 2;               // L real
      out[plane + o] = (xi - yi) / 2;        // L imag
      out[2 * plane + o] = (xi + yi) / 2;    // R real
      out[3 * plane + o] = -(xr - yr) / 2;   // R imag
    }
  }
}

// ISTFT (center=True) ← مصفوفة [4, DIM_F, DIM_T]، الترددات فوق DIM_F صفر
function istft(spec, outL, outR) {
  const plane = DIM_F * DIM_T, total = HOP * (DIM_T - 1) + N_FFT;
  const accL = new Float64Array(total), accR = new Float64Array(total), env = new Float64Array(total);
  for (let t = 0; t < DIM_T; t++) {
    fr.fill(0); fi.fill(0);
    for (let k = 0; k < DIM_F; k++) {
      const o = k * DIM_T + t;
      const lr = spec[o], li = spec[plane + o], rr = spec[2 * plane + o], ri = spec[3 * plane + o];
      // Z_k = L_k + j R_k ، Z_{N-k} = conj(L_k) + j conj(R_k)
      fr[k] = lr - ri; fi[k] = li + rr;
      if (k > 0) { const nk = N_FFT - k; fr[nk] = lr + ri; fi[nk] = -li + rr; }
    }
    fft.run(fr, fi, true);
    const s = t * HOP;
    for (let i = 0; i < N_FFT; i++) {
      const w = win[i];
      accL[s + i] += fr[i] / N_FFT * w; accR[s + i] += fi[i] / N_FFT * w; env[s + i] += w * w;
    }
  }
  const pad = N_FFT / 2;
  for (let i = 0; i < outL.length; i++) {
    const e = env[pad + i] > 1e-11 ? env[pad + i] : 1;
    outL[i] = accL[pad + i] / e; outR[i] = accR[pad + i] / e;
  }
}

async function sha256Hex(buf) {
  const d = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function downloadModel(cache) {
  post({ type: "status", stage: "model", progress: 0 });
  const res = await fetch(MODEL_URL, { cache: "no-store" });
  if (!res.ok) throw new Error("model " + res.status);
  const total = Number(res.headers.get("content-length")) || 66800000;
  const reader = res.body.getReader(); const parts = []; let got = 0;
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    parts.push(value); got += value.length;
    post({ type: "status", stage: "model", progress: Math.min(1, got / total) });
  }
  const blob = new Blob(parts);
  const buf = await blob.arrayBuffer();
  if (await sha256Hex(buf) !== MODEL_SHA256) throw new Error("model damaged");
  if (cache) await cache.put(MODEL_URL, new Response(blob, { headers: { "x-sha256": MODEL_SHA256 } })).catch(() => {});
  return buf;
}

async function loadModel() {
  // نمسح أي نسخ قديمة (كانت ممكن تنحفظ ناقصة)
  caches.delete("majd-ai-models-v1").catch(() => {}); caches.delete("majd-ai-parts-v1").catch(() => {});
  const cache = await caches.open(MODEL_CACHE).catch(() => null);
  const hit = cache && await cache.match(MODEL_URL);
  let buf = hit ? await hit.arrayBuffer() : null;
  // نتأكد إن الملف سليم 100% قبل التشغيل، وإذا فيه خلل نحمّله من جديد
  if (buf && hit.headers.get("x-sha256") !== MODEL_SHA256 && await sha256Hex(buf) !== MODEL_SHA256) { buf = null; if (cache) await cache.delete(MODEL_URL).catch(() => {}); }
  if (!buf) buf = await downloadModel(cache);
  const tryEP = async (ep) => ort.InferenceSession.create(buf, { executionProviders: [ep], graphOptimizationLevel: "all" });
  // كرت الشاشة أسرع بكثير من المعالج (حتى في الجوال)، ونريّحه بين الأجزاء حتى ما يعلّق الشاشة
  if ("gpu" in navigator) { try { return { session: await tryEP("webgpu"), ep: "webgpu" }; } catch (e) {} }
  return { session: await tryEP("wasm"), ep: "wasm" };
}

self.onmessage = async (e) => {
  // تحميل مسبق فقط (من الإعدادات): ننزّل النموذج ونتأكد إنه سليم ونحفظه
  if (e.data && e.data.preload) {
    try {
      const cache = await caches.open(MODEL_CACHE).catch(() => null);
      const hit = cache && await cache.match(MODEL_URL);
      if (!(hit && hit.headers.get("x-sha256") === MODEL_SHA256)) {
        caches.delete("majd-ai-models-v1").catch(() => {}); caches.delete("majd-ai-parts-v1").catch(() => {}); caches.delete("majd-ai-parts-v2").catch(() => {});
        await downloadModel(cache);
      }
      post({ type: "ready" });
    } catch (err) { post({ type: "error", message: String(err && err.message || err) }); }
    return;
  }
  const { left, right } = e.data;
  try {
    const { session, ep } = await loadModel();
    const inputName = session.inputNames[0], outputName = session.outputNames[0];
    const n = left.length;
    const chunks = Math.ceil(n / GEN);
    const padded = TRIM + chunks * GEN + TRIM;
    const pL = new Float32Array(padded), pR = new Float32Array(padded);
    pL.set(left, TRIM); pR.set(right, TRIM);
    const outV = new Float32Array(n);
    const spec = new Float32Array(4 * DIM_F * DIM_T);
    const cL = new Float32Array(CHUNK), cR = new Float32Array(CHUNK);
    for (let c = 0; c < chunks; c++) {
      const s = c * GEN;
      const segL = pL.subarray(s, s + CHUNK), segR = pR.subarray(s, s + CHUNK);
      stft(segL, segR, spec);
      const res = await session.run({ [inputName]: new ort.Tensor("float32", spec, [1, 4, DIM_F, DIM_T]) });
      const out = res[outputName];
      istft(out.data, cL, cR);
      try { out.dispose && out.dispose(); } catch (e) {}
      for (let i = 0; i < GEN; i++) {
        const o = s + i; if (o >= n) break;
        outV[o] = (cL[TRIM + i] + cR[TRIM + i]) * 0.5 * COMPENSATE;
      }
      post({ type: "status", stage: "separate", progress: (c + 1) / chunks, ep });
      await rest(LITE ? (ep === "webgpu" ? 300 : 150) : 40);
    }
    post({ type: "done", vocals: outV }, [outV.buffer]);
  } catch (err) {
    post({ type: "error", message: "ai: " + String(err && err.message || err) });
  }
};
