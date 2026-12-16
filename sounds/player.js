/* مشغل صوتيات المجد — يعرض الشارة كفيديو (يوتيوب أو ملف MP4) مع أزرار تحميل الفيديو والصوت.
   الاستخدام: MajdPlayer.open({title, video, mp4, mp3}, {name, c}) */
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
.mp-actions{display:grid;grid-template-columns:1fr 1fr auto;gap:8px;margin-top:12px}
.mp-actions a,.mp-actions button{display:flex;align-items:center;justify-content:center;gap:8px;min-height:50px;padding:0 12px;border-radius:14px;font-size:.95rem;border:1px solid var(--line);background:var(--panel-2);color:var(--text)}
.mp-actions .v{background:var(--pc);border-color:var(--pc);color:#fff}
.mp-actions .a i{color:var(--pc)}
.mp-actions .off{display:none}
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
      <a class="v" id="mpMp4" download><i class="fa-solid fa-download"></i> تحميل الفيديو</a>
      <a class="a" id="mpMp3" download><i class="fa-solid fa-music"></i> تحميل الصوت</a>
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
  function direct(url) {
    const m = String(url || '').match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=)([\w-]+)/);
    return m ? 'https://drive.google.com/uc?export=download&id=' + m[1] : (url || '');
  }
  function setDl(a, url, name) {
    url = direct(url);
    if (url) { a.href = url; a.setAttribute('download', name); a.classList.remove('off'); }
    else { a.removeAttribute('href'); a.classList.add('off'); }
  }
  function toast(t) { const el = $('mpToast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 1800); }
  function paintFav() { const on = !!(cur && api.isFav(cur)); const b = $('mpFav'); b.classList.toggle('on', on); b.innerHTML = `<i class="fa-${on ? 'solid' : 'regular'} fa-heart"></i>`; }

  function render(item) {
    const id = ytId(item.video);
    const file = !id && (item.video || item.mp4);
    if (id) {
      screen.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title=""></iframe>`;
      screen.querySelector('iframe').title = item.title || 'فيديو';
    } else if (file) {
      screen.innerHTML = '<video controls playsinline autoplay preload="metadata"></video>';
      screen.querySelector('video').src = direct(file);
    } else if (item.mp3) {
      screen.innerHTML = '<video controls playsinline autoplay preload="metadata"></video>';
      screen.querySelector('video').src = direct(item.mp3);
    } else {
      screen.innerHTML = '<div class="mp-none">لا يوجد رابط فيديو لهذه الشارة بعد</div>';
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
      const base = (item.title || 'شارة').replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '-');
      setDl($('mpMp4'), item.mp4 || (!ytId(item.video) ? item.video : ''), base + '.mp4');
      setDl($('mpMp3'), item.mp3, base + '.mp3');
      render(item);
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
  api.refreshFav = paintFav;

  $('mpMin').onclick = api.minimize;
  $('mpClose').onclick = api.close;
  $('mpFav').onclick = () => { if (cur && api.onFav) { api.onFav(cur); paintFav(); } };
  sheet.addEventListener('click', e => { if (e.target === sheet) api.minimize(); });
  mini.addEventListener('click', e => { if (e.target.closest('#mpMiniClose')) { api.close(); return; } if (cur) api.open(cur); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && sheet.classList.contains('open')) api.minimize(); });

  window.MajdPlayer = api;
})();
