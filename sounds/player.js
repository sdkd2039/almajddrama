/* مشغل صوتيات المجد — يعرض الشارة كفيديو (يوتيوب أو ملف MP4) مع أزرار تحميل الفيديو والصوت.
   الاستخدام: MajdPlayer.open({title, video, file}, {name, c, logo})
   video = رابط يوتيوب (اختياري) · file = ملف MP4 أو MP3
   ملف MP4 ← تحميل MP4 + MP3 (يُستخرج الصوت داخل المتصفح) · ملف MP3 ← تحميل MP3 فقط */
(function () {
  const css = `
.mp-sheet{position:fixed;inset:0;z-index:20;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.6);opacity:0;pointer-events:none;transition:opacity .25s}
.mp-sheet.open{opacity:1;pointer-events:auto}
.mp-box{width:100%;max-width:640px;max-height:94vh;overflow:auto;background:var(--panel);border-radius:24px 24px 0 0;padding:10px 14px 22px;transform:translateY(40px);transition:transform .25s}
.mp-sheet.open .mp-box{transform:none}
@media(min-width:700px){.mp-sheet{align-items:center}.mp-box{border-radius:24px}}
.mp-grab{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px}
.mp-grab h3{flex:1;font-size:1.1rem;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mp-screen{position:relative;aspect-ratio:16/9;border-radius:16px;overflow:hidden;background:#000}
.mp-screen video,.mp-screen iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#000}
.mp-none{position:absolute;inset:0;display:grid;place-items:center;color:#aaa;font-size:.9rem;text-align:center;padding:20px}
.mp-actions{display:flex;gap:8px;margin-top:12px}
.mp-actions a,.mp-actions button.dl{flex:1}
.mp-actions a,.mp-actions button{display:flex;align-items:center;justify-content:center;gap:8px;min-height:50px;padding:0 12px;border-radius:14px;font-size:.95rem;border:1px solid var(--line);background:var(--panel-2);color:var(--text)}
.mp-actions .v{background:var(--pc);border-color:var(--pc);color:#fff}
.mp-actions .a i{color:var(--pc)}
.mp-actions .off{display:none!important}
.mp-actions .busy{opacity:.7;pointer-events:none}
.mp-actions .fav{width:50px;padding:0;color:var(--muted)}
.mp-actions .fav.on{color:#f43f5e}
.mp-mini{position:fixed;inset:auto 10px 10px 10px;z-index:15;max-width:640px;margin:0 auto;display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:18px;background:var(--panel);border:1px solid var(--line);box-shadow:0 10px 30px rgba(0,0,0,.25);transform:translateY(140%);transition:transform .3s;cursor:pointer}
.mp-mini.show{transform:none}
.mp-mini .art{flex:none;width:44px;height:44px;border-radius:12px;background:var(--pc);display:grid;place-items:center;color:#fff}
.mp-mini b{flex:1;font-size:.95rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mp-mini button{flex:none;width:42px;height:42px;border-radius:50%;font-size:1rem;color:var(--muted)}
.mp-toast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:30;background:#111;color:#fff;padding:9px 16px;border-radius:999px;font-size:.85rem;opacity:0;transition:opacity .2s;pointer-events:none}
.mp-toast.show{opacity:1}`;
  document.head.insertAdjacentHTML('beforeend', '<style>' + css + '</style>');
  document.body.insertAdjacentHTML('beforeend', `
<div class="mp-sheet" id="mpSheet" aria-hidden="true">
  <div class="mp-box" role="dialog" aria-label="مشغل الشارة">
    <div class="mp-grab">
      <button class="icon-btn" id="mpMin" aria-label="تصغير"><i class="fa-solid fa-chevron-down"></i></button>
      <h3 id="mpTitle"></h3>
      <button class="icon-btn" id="mpClose" aria-label="إغلاق"><i class="fa-solid fa-xmark"></i></button>
    </div>
    <div class="mp-screen" id="mpScreen"></div>
    <div class="mp-actions">
      <a class="v" id="mpMp4" download><i class="fa-solid fa-download"></i> تحميل MP4</a>
      <a class="a" id="mpMp3" download><i class="fa-solid fa-music"></i> <span>تحميل MP3</span></a>
      <button class="fav" id="mpFav" aria-label="المفضلة"><i class="fa-regular fa-heart"></i></button>
    </div>
  </div>
</div>
<div class="mp-mini" id="mpMini">
  <span class="art"><i class="fa-solid fa-film"></i></span><b id="mpMiniTitle"></b>
  <button id="mpMiniClose" aria-label="إغلاق"><i class="fa-solid fa-xmark"></i></button>
</div>
<div class="mp-toast" id="mpToast"></div>`);

  const $ = id => document.getElementById(id);
  const sheet = $('mpSheet'), mini = $('mpMini'), screen = $('mpScreen');
  let cur = null;
  const api = { onFav: null, isFav: () => false, onChange: null };

  // استخراج رقم فيديو يوتيوب من أي صيغة رابط
  function ytId(url) {
    const m = String(url || '').match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/);
    return m ? m[1] : null;
  }
  // تحويل رابط مشاركة Google Drive إلى رابط تحميل مباشر
  function driveId(url) { const m = String(url || '').match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=)([\w-]+)/); return m ? m[1] : null; }
  function direct(url) {
    const m = String(url || '').match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=)([\w-]+)/);
    return m ? 'https://drive.google.com/uc?export=download&id=' + m[1] : (url || '');
  }
  const AUDIO_EXT = /\.(mp3|m4a|aac|wav|ogg|oga|opus)(?:[?#]|$)/i;
  const VIDEO_EXT = /\.(mp4|m4v|webm|mov)(?:[?#]|$)/i;
  const safeName = t => (t || 'شارة').replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '-');
  // kind: 'video' | 'audio' | null (غير معروف حتى يُحمَّل الملف)
  function kindOf(url) { return AUDIO_EXT.test(url) ? 'audio' : VIDEO_EXT.test(url) ? 'video' : null; }

  function setButtons(kind) {
    const mp4 = $('mpMp4'), mp3 = $('mpMp3'), file = direct(cur && cur.file);
    const name = safeName(cur && cur.title);
    mp3.querySelector('span').textContent = 'تحميل MP3';
    mp3.classList.remove('busy');
    if (!file) { mp4.classList.add('off'); mp3.classList.add('off'); return; }
    mp3.classList.remove('off');
    if (kind === 'unknown') {   // نوع غير معروف: زر تحميل واحد للملف كما هو
      mp4.classList.add('off'); mp4.removeAttribute('href');
      mp3.href = file; mp3.removeAttribute('download'); mp3.target = '_blank'; delete mp3.dataset.convert;
      mp3.querySelector('span').textContent = 'تحميل الملف'; return;
    }
    mp3.removeAttribute('target');
    if (kind === 'video') {
      mp4.href = file; mp4.setAttribute('download', name + '.mp4'); mp4.classList.remove('off');
      mp3.href = '#'; mp3.removeAttribute('download'); mp3.dataset.convert = '1';   // يُستخرج الصوت عند الضغط
    } else {
      mp4.classList.add('off'); mp4.removeAttribute('href');
      mp3.href = file; mp3.setAttribute('download', name + '.mp3'); delete mp3.dataset.convert;
    }
  }

  /* استخراج الصوت من MP4 وتحويله إلى MP3 داخل المتصفح */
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
    const label = btn.querySelector('span'), item = cur;
    const say = t => { if (cur === item) label.textContent = t; };
    btn.classList.add('busy');
    try {
      say('جاري التجهيز...');
      const [res] = await Promise.all([fetch(direct(item.file)), loadLame()]);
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
      toast('تعذر استخراج الصوت من هذا الرابط');
    } finally {
      btn.classList.remove('busy'); say('تحميل MP3');
    }
  }
  function toast(t) { const el = $('mpToast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 1800); }
  function paintFav() { const on = !!(cur && api.isFav(cur)); const b = $('mpFav'); b.classList.toggle('on', on); b.innerHTML = `<i class="fa-${on ? 'solid' : 'regular'} fa-heart"></i>`; }

  function render(item, ch) {
    const id = ytId(item.video);
    const file = direct(item.file);
    if (id) {
      screen.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
      screen.querySelector('iframe').title = item.title || 'فيديو';
    } else if (file) {
      screen.innerHTML = '<video controls playsinline autoplay preload="metadata"></video>';
      const v = screen.querySelector('video');
      if (ch && ch.logo) v.poster = ch.logo;
      v.src = file;
      // إذا رفض Google Drive التشغيل المباشر نعرض مشغّل Drive نفسه
      const dId = driveId(item.file);
      if (dId) v.addEventListener('error', () => {
        if (cur !== item) return;
        screen.innerHTML = `<iframe src="https://drive.google.com/file/d/${dId}/preview" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
        setButtons('unknown');
      }, { once: true });
    } else {
      screen.innerHTML = '<div class="mp-none">لا يوجد رابط لهذه الشارة بعد</div>';
    }
    // نوع الملف: من امتداده، وإن لم يُعرف (مثل روابط Drive) نكتشفه بعد تحميل بياناته
    const known = kindOf(item.file || '');
    setButtons(known || 'audio');
    if (!known && file) {
      const probe = screen.querySelector('video') || document.createElement('video');
      if (!probe.src) { probe.preload = 'metadata'; probe.muted = true; probe.src = file; }
      probe.addEventListener('loadedmetadata', () => { if (cur === item) setButtons(probe.videoWidth > 0 ? 'video' : 'audio'); }, { once: true });
    }
  }
  function pauseAll() {
    const v = screen.querySelector('video'); if (v) v.pause();
    const f = screen.querySelector('iframe'); if (f) f.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":""}', '*');
  }

  api.open = function (item, ch) {
    if (!cur || cur !== item) {
      cur = item;
      document.documentElement.style.setProperty('--pc', (ch && ch.c) || '#18a558');
      $('mpTitle').textContent = item.title || '';
      $('mpMiniTitle').textContent = item.title || '';
      render(item, ch);
      paintFav();
    }
    sheet.classList.add('open'); sheet.setAttribute('aria-hidden', 'false'); mini.classList.remove('show');
    api.onChange && api.onChange(cur);
  };
  api.minimize = function () { sheet.classList.remove('open'); sheet.setAttribute('aria-hidden', 'true'); if (cur) mini.classList.add('show'); };
  api.close = function () { pauseAll(); screen.innerHTML = ''; cur = null; sheet.classList.remove('open'); mini.classList.remove('show'); api.onChange && api.onChange(null); };
  api.current = () => cur;
  api.toast = toast;
  api.ytId = ytId;
  api.kindOf = kindOf;
  api.refreshFav = paintFav;

  $('mpMin').onclick = api.minimize;
  $('mpClose').onclick = api.close;
  $('mpMp3').addEventListener('click', e => { const b = e.currentTarget; if (b.dataset.convert) { e.preventDefault(); convertToMp3(b); } });
  $('mpFav').onclick = () => { if (cur && api.onFav) { api.onFav(cur); paintFav(); } };
  sheet.addEventListener('click', e => { if (e.target === sheet) api.minimize(); });
  mini.addEventListener('click', e => { if (e.target.closest('#mpMiniClose')) { api.close(); return; } if (cur) api.open(cur); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && sheet.classList.contains('open')) api.minimize(); });

  window.MajdPlayer = api;
})();
