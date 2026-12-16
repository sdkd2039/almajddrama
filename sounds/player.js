/* مشغل صوتيات المجد الاحترافي
   الاستخدام: MajdPlayer.open({title, video, file}, {name, c, logo})
   video = رابط يوتيوب (اختياري) · file = ملف MP4 أو MP3 (رابط مباشر أو Google Drive)
   ملف MP4 ← تحميل MP4 + MP3 (يُستخرج الصوت داخل المتصفح) · ملف MP3 ← تحميل MP3 فقط
   ملفات Google Drive تُجلب عبر سكربت Google Apps (ملف ai/google-script/sounds.gs) حتى تشتغل في المشغل نفسه */
(function () {
  // سكربت «صوتيات المجد» المربوط بجدول صوتيات المجد (ai/google-script/sounds.gs)
  const DRIVE_PROXY = 'https://script.google.com/macros/s/AKfycbyE194rW-U1sCO0LiEo7_cAru_fJZD4GGchUSIlTPpw8Uv0ZLRc72Ut8W_W6RsX8Pi7/exec';

  const css = `
.mp-sheet,.mp-mini{-webkit-tap-highlight-color:transparent}
.mp-sheet button,.mp-sheet a,.mp-mini button{-webkit-tap-highlight-color:transparent;outline:none;transition:transform .12s ease,background-color .2s,box-shadow .2s;touch-action:manipulation}
.mp-sheet button:focus-visible,.mp-sheet a:focus-visible{outline:2px solid var(--pc);outline-offset:2px}
.mp-sheet button:active,.mp-sheet a:active,.mp-mini button:active{transform:scale(.88)}
.mp-row button::after{content:'';position:absolute;inset:0;border-radius:inherit;background:currentColor;opacity:0;transform:scale(.4);transition:opacity .35s,transform .35s;pointer-events:none}
.mp-row button.tap::after{opacity:.16;transform:scale(1.25);transition:0s}
.mp-sheet{position:fixed;inset:0;height:100dvh;z-index:20;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.6);opacity:0;pointer-events:none;transition:opacity .25s}
.mp-sheet.open{opacity:1;pointer-events:auto}
.mp-box{width:100%;max-width:620px;max-height:96dvh;overflow:auto;background:var(--panel);border-radius:26px 26px 0 0;padding:10px 16px calc(20px + env(safe-area-inset-bottom));transform:translateY(40px);transition:transform .3s cubic-bezier(.2,.8,.2,1)}
.mp-sheet.open .mp-box{transform:none}
@media(min-width:700px){.mp-sheet{align-items:center}.mp-box{border-radius:26px}}
.mp-grab{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px}
.mp-head{flex:1;text-align:center;min-width:0}
.mp-head h3{font-size:1.08rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mp-head small{display:block;color:var(--muted);font-size:.78rem;margin-top:2px}

.mp-screen{position:relative;aspect-ratio:16/9;border-radius:18px;overflow:hidden;background:#000;user-select:none;-webkit-user-select:none}
.mp-screen video,.mp-screen iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#000}
.mp-screen.audio{aspect-ratio:auto;height:min(56dvh,440px);margin:0 auto;background:linear-gradient(160deg,color-mix(in srgb,var(--pc) 85%,#fff) 0%,var(--pc) 45%,color-mix(in srgb,var(--pc) 45%,#000) 100%)}
.mp-screen.audio video{opacity:0;pointer-events:none}
.mp-art{position:absolute;inset:0;display:none;place-content:center;justify-items:center;gap:20px;overflow:hidden}
.mp-screen.audio .mp-art{display:grid}
.mp-art .glow{position:absolute;inset:-20%;background-size:60%;background-position:center;background-repeat:no-repeat;filter:blur(46px) saturate(1.6);opacity:.55;pointer-events:none}
.mp-art .grain{position:absolute;inset:0;background:radial-gradient(70% 55% at 50% 42%,rgba(255,255,255,.18),transparent 70%),radial-gradient(120% 80% at 50% 120%,rgba(0,0,0,.45),transparent 60%);pointer-events:none}
.mp-art .stage{position:relative;width:min(46vw,200px);aspect-ratio:1;display:grid;place-items:center}
.mp-art .ring{position:absolute;inset:-14px;border-radius:50%;border:2px solid rgba(255,255,255,.35);opacity:0}
.mp-screen:not(.paused) .mp-art .ring{animation:mpPulse 2.4s ease-out infinite}
.mp-screen:not(.paused) .mp-art .ring.r2{animation-delay:1.2s}
@keyframes mpPulse{0%{transform:scale(.85);opacity:.7}100%{transform:scale(1.35);opacity:0}}
.mp-art .halo{position:absolute;inset:-6px;border-radius:50%;background:conic-gradient(from 0deg,rgba(255,255,255,.9),rgba(255,255,255,.05) 30%,rgba(255,255,255,.6) 55%,rgba(255,255,255,.05) 80%,rgba(255,255,255,.9));animation:mpSpin 6s linear infinite;-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 4px),#000 calc(100% - 3px));mask:radial-gradient(farthest-side,transparent calc(100% - 4px),#000 calc(100% - 3px))}
.mp-screen.paused .mp-art .halo{animation-play-state:paused;opacity:.5}
.mp-art .disc{position:relative;width:100%;height:100%;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#f1f3f6 70%);display:grid;place-items:center;box-shadow:0 22px 50px rgba(0,0,0,.4),inset 0 -6px 14px rgba(0,0,0,.08);transition:transform .5s cubic-bezier(.2,.8,.2,1)}
.mp-art .disc img{width:68%;height:68%;object-fit:contain;filter:drop-shadow(0 3px 6px rgba(0,0,0,.12))}
.mp-screen.paused .mp-art .disc{transform:scale(.92)}
.mp-eq{position:relative;display:flex;gap:4px;align-items:flex-end;height:26px}
.mp-eq i{width:4px;border-radius:3px;background:rgba(255,255,255,.95);animation:mpEq 1s ease-in-out infinite}
.mp-eq i:nth-child(2){animation-delay:.15s}.mp-eq i:nth-child(3){animation-delay:.3s}.mp-eq i:nth-child(4){animation-delay:.45s}.mp-eq i:nth-child(5){animation-delay:.6s}.mp-eq i:nth-child(6){animation-delay:.75s}.mp-eq i:nth-child(7){animation-delay:.9s}
.mp-screen.paused .mp-eq i{animation:none;height:4px}
@keyframes mpEq{0%,100%{height:5px}50%{height:24px}}
.mp-big{position:absolute;inset:0;margin:auto;width:72px;height:72px;border-radius:50%;background:rgba(0,0,0,.5);backdrop-filter:blur(6px);color:#fff;font-size:1.6rem;display:grid;place-items:center;opacity:0;transform:scale(.85);transition:.2s;pointer-events:none}
.mp-screen.paused:not(.audio):not(.loading) .mp-big{opacity:1;transform:none}
.mp-spin{position:absolute;inset:0;margin:auto;width:46px;height:46px;border-radius:50%;border:4px solid rgba(255,255,255,.25);border-top-color:#fff;animation:mpSpin .8s linear infinite;display:none}
.mp-screen.loading .mp-spin{display:block}
@keyframes mpSpin{to{transform:rotate(360deg)}}
.mp-flash{position:absolute;top:50%;transform:translateY(-50%);width:64px;height:64px;border-radius:50%;background:rgba(0,0,0,.45);color:#fff;display:grid;place-items:center;font-size:.8rem;opacity:0;transition:opacity .3s;pointer-events:none}
.mp-flash.l{left:12%}.mp-flash.r{right:12%}.mp-flash.on{opacity:1}
.mp-msg{position:absolute;inset:0;display:grid;place-items:center;color:#cbd5e1;font-size:.9rem;text-align:center;padding:20px}
.mp-corner{position:absolute;top:10px;left:10px;display:flex;gap:6px}
.mp-corner button{width:38px;height:38px;border-radius:12px;background:rgba(0,0,0,.45);color:#fff;font-size:.95rem;backdrop-filter:blur(6px)}

.mp-ctrl{margin-top:16px}
.mp-ctrl[hidden]{display:none}
.mp-seek{position:relative;height:22px;cursor:pointer;touch-action:none;direction:ltr}
.mp-seek .rail{position:absolute;left:0;right:0;top:50%;height:5px;margin-top:-2.5px;border-radius:5px;background:var(--line);overflow:hidden}
.mp-seek .buf{position:absolute;inset:0 auto 0 0;background:color-mix(in srgb,var(--pc) 30%,var(--line))}
.mp-seek .done{position:absolute;inset:0 auto 0 0;background:var(--pc)}
.mp-seek .thumb{position:absolute;top:50%;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;background:var(--pc);box-shadow:0 0 0 4px color-mix(in srgb,var(--pc) 25%,transparent);transition:transform .15s}
.mp-seek.drag .thumb{transform:scale(1.3)}
.mp-times{display:flex;justify-content:space-between;color:var(--muted);font-size:.78rem;margin-top:2px;direction:ltr;font-variant-numeric:tabular-nums}
.mp-row{display:flex;align-items:center;justify-content:space-between;margin-top:8px;direction:ltr}
.mp-row button{width:46px;height:46px;border-radius:50%;color:var(--text);font-size:1.1rem;display:grid;place-items:center;position:relative}
.mp-row button.on{color:var(--pc)}
.mp-row .skip span{position:absolute;font-size:.55rem;font-weight:bold;top:55%}
.mp-row .play{width:68px;height:68px;background:var(--pc);color:#fff;font-size:1.45rem;box-shadow:0 10px 24px color-mix(in srgb,var(--pc) 40%,transparent)}
.mp-row .rate{font-size:.8rem;font-weight:bold}

.mp-actions{display:flex;gap:8px;margin-top:16px}
.mp-actions a{flex:1}
.mp-actions a,.mp-actions button{display:flex;align-items:center;justify-content:center;gap:8px;min-height:50px;padding:0 12px;border-radius:14px;font-size:.95rem;border:1px solid var(--line);background:var(--panel-2);color:var(--text);text-decoration:none}
.mp-actions .v{background:var(--pc);border-color:var(--pc);color:#fff}
.mp-actions .a i{color:var(--pc)}
.mp-actions .off{display:none!important}
.mp-actions .busy{opacity:.7;pointer-events:none}
.mp-actions .fav{width:50px;padding:0;color:var(--muted)}
.mp-actions .fav.on{color:#f43f5e}

.mp-mini{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:15;max-width:600px;margin:0 auto;padding:12px 12px 12px 10px;border-radius:20px;background:color-mix(in srgb,var(--panel) 92%,var(--pc));border:1px solid color-mix(in srgb,var(--pc) 25%,var(--line));box-shadow:0 12px 32px rgba(0,0,0,.35);transform:translateY(calc(100% + 40px));opacity:0;transition:transform .35s cubic-bezier(.2,.8,.2,1),opacity .25s;cursor:pointer}
.mp-mini.show{transform:none;opacity:1}
.mp-mini .row{display:flex;align-items:center;gap:12px}
.mp-mini .art{flex:none;width:48px;height:48px;border-radius:14px;background:#fff;display:grid;place-items:center;box-shadow:0 3px 10px rgba(0,0,0,.2);overflow:hidden}
.mp-mini .art img{width:82%;height:82%;object-fit:contain}
.mp-mini .t{flex:1;min-width:0}
.mp-mini b{display:block;font-size:.95rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mp-mini small{display:block;color:var(--muted);font-size:.76rem;margin-top:2px}
.mp-mini button{flex:none;width:44px;height:44px;border-radius:50%;font-size:1rem;color:var(--muted);display:grid;place-items:center}
.mp-mini .pp{background:var(--pc);color:#fff;box-shadow:0 4px 12px color-mix(in srgb,var(--pc) 40%,transparent)}
.mp-mini .line{height:3px;border-radius:3px;background:color-mix(in srgb,var(--pc) 18%,var(--line));margin:10px 2px 0;overflow:hidden;direction:ltr}
.mp-mini .line i{display:block;height:100%;width:0;background:var(--pc);border-radius:3px;transition:width .25s linear}
.mp-toast{position:fixed;left:50%;bottom:100px;transform:translateX(-50%);z-index:30;background:#111;color:#fff;padding:9px 16px;border-radius:999px;font-size:.85rem;opacity:0;transition:opacity .2s;pointer-events:none;white-space:nowrap}
.mp-toast.show{opacity:1}`;
  document.head.insertAdjacentHTML('beforeend', '<style>' + css + '</style>');
  document.body.insertAdjacentHTML('beforeend', `
<div class="mp-sheet" id="mpSheet" aria-hidden="true">
  <div class="mp-box" role="dialog" aria-label="مشغل الشارة">
    <div class="mp-grab">
      <button class="icon-btn" id="mpMin" aria-label="تصغير"><i class="fa-solid fa-chevron-down"></i></button>
      <div class="mp-head"><h3 id="mpTitle"></h3><small id="mpSub"></small></div>
      <button class="icon-btn" id="mpClose" aria-label="إغلاق"><i class="fa-solid fa-xmark"></i></button>
    </div>
    <div class="mp-screen" id="mpScreen"></div>
    <div class="mp-ctrl" id="mpCtrl">
      <div class="mp-seek" id="mpSeek" role="slider" aria-label="موضع التشغيل" tabindex="0"><div class="rail"><div class="buf" id="mpBuf"></div><div class="done" id="mpDone"></div></div><div class="thumb" id="mpThumb"></div></div>
      <div class="mp-times"><span id="mpCur">0:00</span><span id="mpDur">0:00</span></div>
      <div class="mp-row">
        <button id="mpLoop" aria-label="تكرار"><i class="fa-solid fa-repeat"></i></button>
        <button class="skip" id="mpBack" aria-label="رجوع 10 ثوان"><i class="fa-solid fa-rotate-left"></i><span>10</span></button>
        <button class="play" id="mpPlay" aria-label="تشغيل"><i class="fa-solid fa-play"></i></button>
        <button class="skip" id="mpFwd" aria-label="تقديم 10 ثوان"><i class="fa-solid fa-rotate-right"></i><span>10</span></button>
        <button class="rate" id="mpRate" aria-label="سرعة التشغيل">1×</button>
      </div>
    </div>
    <div class="mp-actions">
      <a class="v" id="mpMp4" download><i class="fa-solid fa-download"></i> تحميل MP4</a>
      <a class="a" id="mpMp3" download><i class="fa-solid fa-music"></i> <span>تحميل MP3</span></a>
      <button class="fav" id="mpFav" aria-label="المفضلة"><i class="fa-regular fa-heart"></i></button>
    </div>
  </div>
</div>
<div class="mp-mini" id="mpMini">
  <div class="row">
    <span class="art"><img id="mpMiniArt" alt=""></span>
    <div class="t"><b id="mpMiniTitle"></b><small id="mpMiniSub"></small></div>
    <button class="pp" id="mpMiniPlay" aria-label="تشغيل"><i class="fa-solid fa-play"></i></button>
    <button id="mpMiniClose" aria-label="إغلاق"><i class="fa-solid fa-xmark"></i></button>
  </div>
  <div class="line"><i id="mpMiniLine"></i></div>
</div>
<div class="mp-toast" id="mpToast"></div>`);

  const $ = id => document.getElementById(id);
  const sheet = $('mpSheet'), mini = $('mpMini'), screen = $('mpScreen'), ctrl = $('mpCtrl');
  let cur = null, curCh = null, media = null, blobUrl = null, mode = null, token = 0;
  const api = { onFav: null, isFav: () => false, onChange: null };

  /* ---------- أدوات الروابط ---------- */
  function ytId(url) {
    const m = String(url || '').match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/);
    return m ? m[1] : null;
  }
  function driveId(url) { const m = String(url || '').match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=)([\w-]+)/); return m ? m[1] : null; }
  function direct(url) { const id = driveId(url); return id ? 'https://drive.google.com/uc?export=download&id=' + id : (url || ''); }
  const AUDIO_EXT = /\.(mp3|m4a|aac|wav|ogg|oga|opus)(?:[?#]|$)/i;
  const VIDEO_EXT = /\.(mp4|m4v|webm|mov)(?:[?#]|$)/i;
  const safeName = t => (t || 'شارة').replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '-');
  function kindOf(url) { return AUDIO_EXT.test(url) ? 'audio' : VIDEO_EXT.test(url) ? 'video' : null; }
  const fmt = s => { if (!isFinite(s) || s < 0) s = 0; s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };

  /* ---------- أزرار التحميل ---------- */
  function setButtons(kind) {
    const mp4 = $('mpMp4'), mp3 = $('mpMp3'), file = blobUrl || direct(cur && cur.file);
    const name = safeName(cur && cur.title);
    mp3.querySelector('span').textContent = 'تحميل MP3';
    mp3.classList.remove('busy'); mp3.removeAttribute('target');
    const yid = cur && ytId(cur.video);
    if (kind === 'yt' && yid) {   // يوتيوب بدون ملف: التحميل عبر موقع ssyt.rip والرابط جاهز فيه
      mp4.classList.add('off'); mp4.removeAttribute('href');
      mp3.classList.remove('off'); delete mp3.dataset.convert; mp3.removeAttribute('download');
      mp3.href = 'https://ssyt.rip/ar/watch?v=' + yid; mp3.target = '_blank'; mp3.rel = 'noopener';
      mp3.querySelector('span').textContent = 'تحميل MP4 / MP3'; return;
    }
    if (!cur || !cur.file) { mp4.classList.add('off'); mp3.classList.add('off'); return; }
    mp3.classList.remove('off');
    if (kind === 'unknown') {
      mp4.classList.add('off'); mp4.removeAttribute('href');
      mp3.href = direct(cur.file); mp3.removeAttribute('download'); mp3.target = '_blank'; delete mp3.dataset.convert;
      mp3.querySelector('span').textContent = 'تحميل الملف'; return;
    }
    if (kind === 'video') {
      mp4.href = file; mp4.setAttribute('download', name + '.mp4'); mp4.classList.remove('off');
      mp3.href = '#'; mp3.removeAttribute('download'); mp3.dataset.convert = '1';
    } else {
      mp4.classList.add('off'); mp4.removeAttribute('href');
      mp3.href = file; mp3.setAttribute('download', name + '.mp3'); delete mp3.dataset.convert;
    }
  }

  /* ---------- استخراج MP3 من الفيديو ---------- */
  function loadLame() {
    if (window.lamejs) return Promise.resolve();
    return loadLame.p || (loadLame.p = new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/lamejs/1.2.1/lame.min.js';
      s.onload = ok; s.onerror = () => { loadLame.p = null; no(new Error('lame')); };
      document.head.appendChild(s);
    }));
  }
  async function convertToMp3(btn) {
    const label = btn.querySelector('span'), item = cur, src = blobUrl || direct(item.file);
    const say = t => { if (cur === item) label.textContent = t; };
    btn.classList.add('busy');
    try {
      say('جاري التجهيز...');
      const [res] = await Promise.all([fetch(src), loadLame()]);
      if (!res.ok) throw new Error('fetch');
      const buf = await res.arrayBuffer();
      say('جاري استخراج الصوت...');
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const audio = await new Promise((ok, no) => ctx.decodeAudioData(buf, ok, no));
      ctx.close && ctx.close();
      const chs = Math.min(2, audio.numberOfChannels), rate = audio.sampleRate;
      const enc = new lamejs.Mp3Encoder(chs, rate, 128);
      const toI16 = f => { const o = new Int16Array(f.length); for (let i = 0; i < f.length; i++) { const v = Math.max(-1, Math.min(1, f[i])); o[i] = v < 0 ? v * 32768 : v * 32767; } return o; };
      const L = toI16(audio.getChannelData(0)), R = chs > 1 ? toI16(audio.getChannelData(1)) : null;
      const out = [], step = 1152, total = L.length;
      for (let i = 0, n = 0; i < total; i += step, n++) {
        const d = R ? enc.encodeBuffer(L.subarray(i, i + step), R.subarray(i, i + step)) : enc.encodeBuffer(L.subarray(i, i + step));
        if (d.length) out.push(new Uint8Array(d));
        if (n % 400 === 0) { say('جاري التحويل ' + Math.round(i / total * 100) + '%'); await new Promise(r => setTimeout(r)); }
      }
      const end = enc.flush(); if (end.length) out.push(new Uint8Array(end));
      const url = URL.createObjectURL(new Blob(out, { type: 'audio/mpeg' }));
      const a = document.createElement('a'); a.href = url; a.download = safeName(item.title) + '.mp3';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      toast('تم تجهيز ملف MP3');
    } catch (e) {
      toast('تعذر استخراج الصوت من هذا الملف');
    } finally {
      btn.classList.remove('busy'); say('تحميل MP3');
    }
  }

  function toast(t) { const el = $('mpToast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 1800); }
  function paintFav() { const on = !!(cur && api.isFav(cur)); const b = $('mpFav'); b.classList.toggle('on', on); b.innerHTML = `<i class="fa-${on ? 'solid' : 'regular'} fa-heart"></i>`; }

  /* ---------- جلب ملف Drive عبر السكربت ---------- */
  async function driveBlob(id) {
    if (!DRIVE_PROXY) return null;
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 25000);
    try {
      const r = await (await fetch(DRIVE_PROXY + '?sound=' + encodeURIComponent(id), { signal: ctl.signal })).json();
      if (!r || !r.ok || !r.data) return null;
      const bin = atob(r.data), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new Blob([bytes], { type: r.mime || 'application/octet-stream' });
    } catch (e) { return null; } finally { clearTimeout(t); }
  }

  /* ---------- واجهة التحكم ---------- */
  function paintPlay() {
    const paused = !media || media.paused;
    screen.classList.toggle('paused', paused);
    const ic = `<i class="fa-solid fa-${paused ? 'play' : 'pause'}"></i>`;
    $('mpPlay').innerHTML = ic; $('mpMiniPlay').innerHTML = ic;
    $('mpPlay').setAttribute('aria-label', paused ? 'تشغيل' : 'إيقاف مؤقت');
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = paused ? 'paused' : 'playing';
    api.onChange && api.onChange(cur);
  }
  function paintTime() {
    if (!media) return;
    const d = media.duration, c = media.currentTime, p = isFinite(d) && d ? c / d * 100 : 0;
    $('mpDone').style.width = p + '%'; $('mpThumb').style.left = p + '%'; $('mpMiniLine').style.width = p + '%';
    $('mpCur').textContent = fmt(c); $('mpDur').textContent = fmt(d);
    try { const b = media.buffered; if (b.length && d) $('mpBuf').style.width = (b.end(b.length - 1) / d * 100) + '%'; } catch (e) {}
  }
  const toggle = () => { if (!media) return; media.paused ? media.play().catch(() => {}) : media.pause(); };
  const seekBy = s => { if (media && isFinite(media.duration)) media.currentTime = Math.max(0, Math.min(media.duration, media.currentTime + s)); };
  function flash(side, text) { const el = screen.querySelector('.mp-flash.' + side); if (!el) return; el.textContent = text; el.classList.add('on'); clearTimeout(el.t); el.t = setTimeout(() => el.classList.remove('on'), 500); }

  function mediaSession() {
    if (!('mediaSession' in navigator) || !cur) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: cur.title || '', artist: (curCh && curCh.name) || 'صوتيات المجد', album: 'صوتيات المجد',
        artwork: curCh && curCh.logo ? [{ src: new URL(curCh.logo, location.href).href, sizes: '512x512' }] : []
      });
      const h = { play: () => media && media.play(), pause: () => media && media.pause(), seekbackward: () => seekBy(-10), seekforward: () => seekBy(10),
        seekto: e => { if (media && e.seekTime != null) media.currentTime = e.seekTime; } };
      for (const k in h) { try { navigator.mediaSession.setActionHandler(k, h[k]); } catch (e) {} }
    } catch (e) {}
  }

  function attach(src, kind) {
    const tk = token;
    screen.className = 'mp-screen loading paused' + (kind === 'audio' ? ' audio' : '');
    screen.innerHTML = `<video playsinline preload="metadata"></video>
      <div class="mp-art"><div class="glow"></div><div class="grain"></div><div class="stage"><span class="ring"></span><span class="ring r2"></span><span class="halo"></span><div class="disc"><img alt=""></div></div><div class="mp-eq"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></div>
      <div class="mp-big"><i class="fa-solid fa-play"></i></div><div class="mp-spin"></div>
      <div class="mp-flash l"></div><div class="mp-flash r"></div>
      <div class="mp-corner"><button id="mpMute" aria-label="كتم الصوت"><i class="fa-solid fa-volume-high"></i></button>${kind !== 'audio' ? '<button id="mpFull" aria-label="ملء الشاشة"><i class="fa-solid fa-expand"></i></button>' : ''}</div>`;
    if (!(curCh && curCh.logo)) screen.querySelector('.disc img').remove();
    if (curCh && curCh.logo) { screen.querySelector('.disc img').src = curCh.logo; screen.querySelector('.glow').style.backgroundImage = `url("${curCh.logo}")`; }

    media = screen.querySelector('video');
    media.src = src;
    media.playbackRate = rates[rateIdx]; media.loop = $('mpLoop').classList.contains('on');
    ctrl.hidden = false;
    media.addEventListener('loadedmetadata', () => {
      if (tk !== token) return;
      const k = media.videoWidth > 0 ? 'video' : 'audio';
      if (!kindOf(cur.file || '') || blobUrl) setButtons(k);
      screen.classList.toggle('audio', k === 'audio');
      if (k === 'audio') { const f = $('mpFull'); f && f.remove(); }
      paintTime();
    });
    ['waiting', 'loadstart'].forEach(ev => media.addEventListener(ev, () => screen.classList.add('loading')));
    ['canplay', 'playing', 'error'].forEach(ev => media.addEventListener(ev, () => screen.classList.remove('loading')));
    media.addEventListener('play', paintPlay); media.addEventListener('pause', paintPlay); media.addEventListener('ended', paintPlay);
    media.addEventListener('timeupdate', paintTime); media.addEventListener('progress', paintTime); media.addEventListener('durationchange', paintTime);
    // نقرة: تشغيل/إيقاف · نقرتان على الجانب: تقديم/رجوع 10 ثوان
    let last = 0;
    screen.addEventListener('click', e => {
      if (e.target.closest('.mp-corner')) return;
      const now = Date.now(), r = screen.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
      if (now - last < 300 && (x < .35 || x > .65)) { clearTimeout(screen.t); const back = x < .35; seekBy(back ? -10 : 10); flash(back ? 'l' : 'r', back ? '−10' : '+10'); last = 0; return; }
      last = now; clearTimeout(screen.t); screen.t = setTimeout(toggle, 220);
    });
    const mute = $('mpMute');
    mute.onclick = () => { media.muted = !media.muted; mute.innerHTML = `<i class="fa-solid fa-volume-${media.muted ? 'xmark' : 'high'}"></i>`; };
    const full = $('mpFull');
    if (full) full.onclick = () => { const el = screen; if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen().catch(() => { media.webkitEnterFullscreen && media.webkitEnterFullscreen(); }); else if (media.webkitEnterFullscreen) media.webkitEnterFullscreen(); };
    mediaSession();
    media.play().catch(() => paintPlay());
    paintTime(); paintPlay();
    return media;
  }

  function showFrame(html) {
    media = null; ctrl.hidden = true;
    screen.className = 'mp-screen'; screen.innerHTML = html;
    paintPlay();
  }

  async function render(item, ch) {
    const tk = ++token;
    if (blobUrl) { URL.revokeObjectURL(blobUrl); blobUrl = null; }
    const yt = ytId(item.video), dId = driveId(item.file);
    if (yt) {
      // يوتيوب يُدار بنفس أزرار المشغل (تشغيل/إيقاف، التقديم، السرعة، المشغل المصغّر)
      setButtons(item.file ? (kindOf(item.file) || 'audio') : 'yt');
      screen.className = 'mp-screen loading paused'; screen.innerHTML = '<div id="mpYT"></div><div class="mp-spin"></div>'; ctrl.hidden = false;
      media = null; paintTime(); paintPlay();
      try { await loadYT(); } catch (e) { if (tk === token) showFrame('<div class="mp-msg">تعذر تحميل مشغل يوتيوب، تحقق من الاتصال</div>'); return; }
      if (tk !== token) return;
      const player = new YT.Player('mpYT', {
        videoId: yt, host: 'https://www.youtube-nocookie.com',
        playerVars: { autoplay: 1, rel: 0, modestbranding: 1, playsinline: 1 },
        events: {
          onReady: () => { if (tk !== token) return; media = ytAdapter(player); media.playbackRate = rates[rateIdx]; media.loop = $('mpLoop').classList.contains('on'); screen.classList.remove('loading'); player.playVideo(); paintTime(); paintPlay(); },
          onStateChange: e => {
            if (tk !== token) return;
            screen.classList.toggle('loading', e.data === 3);
            if (e.data === 0 && media && media.loop) { player.seekTo(0, true); player.playVideo(); }
            paintTime(); paintPlay();
          },
          onError: () => { if (tk === token) { screen.classList.remove('loading'); toast('هذا الفيديو لا يسمح صاحبه بتشغيله خارج يوتيوب'); } }
        }
      });
      return;
    }
    if (!item.file) { showFrame('<div class="mp-msg">لا يوجد رابط لهذه الشارة بعد</div>'); setButtons(null); return; }
    const known = kindOf(item.file);
    setButtons(known || 'audio');
    if (dId) {
      // Drive لا يسمح بالتشغيل المباشر: نجلب الملف عبر السكربت، وإن تعذر نعرض مشغّل Drive
      screen.className = 'mp-screen loading audio paused'; screen.innerHTML = '<div class="mp-spin"></div>'; ctrl.hidden = true;
      const blob = await driveBlob(dId);
      if (tk !== token) return;
      if (blob) {
        blobUrl = URL.createObjectURL(blob);
        const k = /^video\//.test(blob.type) ? 'video' : /^audio\//.test(blob.type) ? 'audio' : null;
        setButtons(k || 'audio');
        attach(blobUrl, k || 'video');
      } else {
        showFrame(`<iframe src="https://drive.google.com/file/d/${dId}/preview" allow="autoplay; fullscreen" allowfullscreen></iframe>`);
        setButtons('unknown');
      }
      return;
    }
    attach(direct(item.file), known || 'video');
  }

  function stopMedia() {
    if (media && media.isYT) { media.destroy(); media = null; screen.innerHTML = ''; return; }
    if (media) { media.pause(); media.removeAttribute('src'); try { media.load(); } catch (e) {} }
    const f = screen.querySelector('iframe'); if (f) f.src = 'about:blank';
    media = null;
  }

  /* ---------- يوتيوب ---------- */
  function loadYT() {
    if (window.YT && window.YT.Player) return Promise.resolve();
    return loadYT.p || (loadYT.p = new Promise((ok, no) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { prev && prev(); ok(); };
      const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => { loadYT.p = null; no(new Error('yt')); };
      document.head.appendChild(s);
      setTimeout(() => no(new Error('timeout')), 15000);
    }));
  }
  function ytAdapter(p) {
    let loopOn = false; const timer = setInterval(paintTime, 500);
    const st = () => (p.getPlayerState ? p.getPlayerState() : -1);
    return {
      isYT: true,
      get paused() { const x = st(); return !(x === 1 || x === 3); },
      get currentTime() { return p.getCurrentTime ? p.getCurrentTime() : 0; },
      set currentTime(t) { p.seekTo(t, true); },
      get duration() { const d = p.getDuration ? p.getDuration() : 0; return d || NaN; },
      get buffered() { const d = this.duration, f = p.getVideoLoadedFraction ? p.getVideoLoadedFraction() : 0; return { length: 1, end: () => f * d }; },
      set playbackRate(r) { try { p.setPlaybackRate(r); } catch (e) {} },
      get loop() { return loopOn; }, set loop(v) { loopOn = v; },
      get muted() { return p.isMuted ? p.isMuted() : false; }, set muted(v) { v ? p.mute() : p.unMute(); },
      play() { p.playVideo(); return Promise.resolve(); },
      pause() { p.pauseVideo(); },
      destroy() { clearInterval(timer); try { p.destroy(); } catch (e) {} }
    };
  }

  /* ---------- شريط التقدم ---------- */
  const seek = $('mpSeek');
  function seekTo(e) {
    if (!media || !isFinite(media.duration)) return;
    const r = seek.getBoundingClientRect(), x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    media.currentTime = x * media.duration; paintTime();
  }
  seek.addEventListener('pointerdown', e => { seek.setPointerCapture(e.pointerId); seek.classList.add('drag'); seekTo(e); });
  seek.addEventListener('pointermove', e => { if (seek.classList.contains('drag')) seekTo(e); });
  seek.addEventListener('pointerup', () => seek.classList.remove('drag'));
  seek.addEventListener('keydown', e => { if (e.key === 'ArrowRight') seekBy(5); if (e.key === 'ArrowLeft') seekBy(-5); });

  document.querySelectorAll('.mp-row button').forEach(b => b.addEventListener('pointerdown', () => { b.classList.remove('tap'); void b.offsetWidth; b.classList.add('tap'); setTimeout(() => b.classList.remove('tap'), 30); }));
  const rates = [1, 1.25, 1.5, 2, 0.75];
  let rateIdx = 0;
  $('mpPlay').onclick = toggle;
  $('mpBack').onclick = () => seekBy(-10);
  $('mpFwd').onclick = () => seekBy(10);
  $('mpRate').onclick = () => { rateIdx = (rateIdx + 1) % rates.length; $('mpRate').textContent = rates[rateIdx] + '×'; if (media) media.playbackRate = rates[rateIdx]; };
  $('mpLoop').onclick = () => { const b = $('mpLoop'); b.classList.toggle('on'); if (media) media.loop = b.classList.contains('on'); toast(b.classList.contains('on') ? 'التكرار مفعّل' : 'التكرار متوقف'); };

  /* ---------- الواجهة العامة ---------- */
  api.open = function (item, ch) {
    if (!cur || cur !== item) {
      stopMedia();
      cur = item; curCh = ch || null;
      document.documentElement.style.setProperty('--pc', (ch && ch.c) || '#18a558');
      $('mpTitle').textContent = item.title || '';
      $('mpSub').textContent = (ch && ch.name) || '';
      $('mpMiniTitle').textContent = item.title || '';
      $('mpMiniSub').textContent = (ch && ch.name) || '';
      $('mpMiniArt').src = (ch && ch.logo) || ''; $('mpMiniArt').hidden = !(ch && ch.logo);
      render(item, ch);
      paintFav();
    }
    sheet.classList.add('open'); sheet.setAttribute('aria-hidden', 'false'); mini.classList.remove('show');
    api.onChange && api.onChange(cur);
  };
  api.minimize = function () { sheet.classList.remove('open'); sheet.setAttribute('aria-hidden', 'true'); if (cur) mini.classList.add('show'); };
  api.close = function () {
    stopMedia(); token++;
    if (blobUrl) { URL.revokeObjectURL(blobUrl); blobUrl = null; }
    screen.innerHTML = ''; cur = null; curCh = null;
    sheet.classList.remove('open'); mini.classList.remove('show');
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
    api.onChange && api.onChange(null);
  };
  api.current = () => cur;
  api.isPlaying = () => !!(media && !media.paused);
  api.toast = toast;
  api.ytId = ytId;
  api.kindOf = kindOf;
  api.refreshFav = paintFav;

  $('mpMin').onclick = api.minimize;
  $('mpClose').onclick = api.close;
  $('mpMp3').addEventListener('click', e => { const b = e.currentTarget; if (b.dataset.convert) { e.preventDefault(); convertToMp3(b); } });
  $('mpFav').onclick = () => { if (cur && api.onFav) { api.onFav(cur); paintFav(); } };
  sheet.addEventListener('click', e => { if (e.target === sheet) api.minimize(); });
  mini.addEventListener('click', e => {
    if (e.target.closest('#mpMiniClose')) { api.close(); return; }
    if (e.target.closest('#mpMiniPlay')) { if (media) toggle(); else if (cur) api.open(cur); return; }
    if (cur) api.open(cur);
  });
  addEventListener('keydown', e => {
    if (!sheet.classList.contains('open')) return;
    if (e.key === 'Escape') api.minimize();
    else if (e.key === ' ' && e.target === document.body) { e.preventDefault(); toggle(); }
  });

  window.MajdPlayer = api;
})();
