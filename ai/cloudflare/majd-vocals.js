// دراما المجد AI — مخزن مشترك لنسخ «صوت المنشد فقط».
// أول زائر يعزل الشارة على جهازه يرفعها هنا، وبعدها كل الزوار يسمعونها مباشرة بدون معالجة ولا مساحة على أجهزتهم.
// يحتاج ربط KV باسم VOCALS.
const ORIGIN = "https://almajddrama.giize.com";
const MAX_BYTES = 20 * 1024 * 1024;

const cors = {
  "Access-Control-Allow-Origin": ORIGIN,
  "Access-Control-Allow-Methods": "GET, HEAD, PUT, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

async function sha256(text) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/v\/([0-9a-f]{64})$/);
    if (!m) return new Response("دراما المجد AI", { headers: cors });
    const key = m[1];

    if (request.method === "GET" || request.method === "HEAD") {
      const { value, metadata } = await env.VOCALS.getWithMetadata(key, { type: "stream" });
      if (!value) return new Response("not found", { status: 404, headers: cors });
      return new Response(request.method === "HEAD" ? null : value, {
        headers: { ...cors, "Content-Type": (metadata && metadata.type) || "audio/wav", "Cache-Control": "public, max-age=31536000, immutable" },
      });
    }

    if (request.method === "PUT") {
      // نقبل فقط من موقع دراما المجد، ولشارات مستضافة على file.garden، وأول نسخة تُحفظ ولا تُستبدل
      if (request.headers.get("Origin") !== ORIGIN) return new Response("forbidden", { status: 403, headers: cors });
      const src = url.searchParams.get("src") || "";
      if (!/^https:\/\/file\.garden\//.test(src) || (await sha256(src)) !== key)
        return new Response("bad source", { status: 400, headers: cors });
      const type = request.headers.get("Content-Type") || "";
      if (!/^audio\/(wav|x-wav)$/.test(type)) return new Response("bad type", { status: 415, headers: cors });
      const len = Number(request.headers.get("Content-Length") || 0);
      if (!len || len > MAX_BYTES) return new Response("too large", { status: 413, headers: cors });
      if (await env.VOCALS.get(key, { type: "stream" })) return new Response("exists", { status: 200, headers: cors });
      const body = await request.arrayBuffer();
      const v = new DataView(body);
      if (body.byteLength < 44 || v.getUint32(0, false) !== 0x52494646 || v.getUint32(8, false) !== 0x57415645)
        return new Response("not wav", { status: 400, headers: cors });
      await env.VOCALS.put(key, body, { metadata: { type: "audio/wav", src, at: Date.now() } });
      return new Response("saved", { status: 201, headers: cors });
    }
    return new Response("method", { status: 405, headers: cors });
  },
};
