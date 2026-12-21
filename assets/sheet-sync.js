// ربط صفحات المسلسلات والتفاصيل بقوقل شيت: ورقة Operator لصفحة المشغل، وورقة details لصفحة التفاصيل.
// - خلية فاضية  = تبقى الصفحة كما هي
// - رابط أو بيانات = تظهر بدل الموجود
// - «قريبًا» أو أي عبارة في خانة رابط = بطاقة «قريبًا» متحركة بنفس العبارة
// - في خانات النص: ابدأ العبارة بنجمة * لتظهر بشكل «قريبًا» (العبارات المعروفة مثل «قريبًا للإضافة» ما تحتاج نجمة)
// - «إخفاء» = يختفي العنصر
// إذا تعطل قوقل شيت أو انحذف صف، تظهر الصفحة ببياناتها الأصلية.
(function () {
  'use strict';
  var SHEET_ID = '1rL5l72HK8KccymCdpfQE1eITLv-d-MNl0I-fIcpNgPA';
  var path;
  try { path = decodeURIComponent(location.pathname); } catch (e) { path = location.pathname; }
  var PAGE = /(AlmajdGeneral|Majdkids|Masah)\/([^\/?#]+)/i;
  var here = path.match(PAGE);
  if (!here) return;
  var key = (here[1] + '/' + here[2]).toLowerCase();
  var isDetails = !!document.querySelector('.cinema-card');
  var sheet = isDetails ? 'details' : 'Operator';
  var CACHE = 'majd_sheet_' + sheet + '_' + key;

  var COLS = isDetails
    ? { link: 'الرابط', title: 'العنوان', poster: 'البوستر', desc: 'الوصف', writer: 'الكاتب', director: 'المخرج', year: 'سنة العرض', genre: 'التصنيف', episodes: 'عدد الحلقات', cast: 'الممثلين', promo: 'البرومو', watch: 'مشاهدة الحلقات', clips: 'المقتطفات', hadif: 'هادف', notice: 'تنبيه' }
    : { link: 'الرابط', name: 'المسلسل', label: 'الشارة', video: 'الفيديو', audio: 'الصوت', details: 'التفاصيل', notice: 'تنبيه' };

  /* ===== أدوات ===== */
  function norm(s) { return String(s == null ? '' : s).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim(); }
  function loose(s) { return norm(s).replace(/[\u064b-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase(); }
  function digits(s) { return s.replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }); }
  function isHide(v) { return /^(اخفاء|مخفي|hide)$/.test(loose(v)); }
  function isUrl(v) { return /^https?:\/\/\S+$/i.test(v); }
  function asUrl(v) { v = norm(v); return /^(www\.|youtu\.be\/|youtube\.com\/|m\.youtube\.com\/)/i.test(v) ? 'https://' + v : v; }
  function isSoon(v) {
    if (/^\*/.test(v)) return true;
    return v.length <= 60 && /^(قريبا?( |$|[!.،…])|سيتم |سوف |ستضاف|سيضاف|يضاف |تضاف |جاري |ترقب|بانتظار |في انتظار |انتظرونا|لاحقا|تحت (الاضافه|التجهيز|التحديث|الانشاء)|غير متوفر|لا يوجد|soon)/.test(loose(v));
  }
  function soonText(v) { return norm(v).replace(/^\*\s*/, ''); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function all(q, root) { return [].slice.call((root || document).querySelectorAll(q)); }

  /* ===== بطاقات «قريبًا» ===== */
  var CSS =
    '.ms-soon{--ms:212,121,58;--ms2:#e9a06a;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;overflow:hidden;box-sizing:border-box;width:100%;padding:16px;text-align:center;color:#fff;font-family:inherit;background:radial-gradient(circle at 50% 42%,rgba(var(--ms),.20),transparent 62%),#0c0d10}' +
    '.cinema-card .ms-soon,.cinema-card .ms-chip,.cinema-card .ms-ghost,.ms-notice.ms-blue{--ms:56,189,248;--ms2:#7dd3fc}' +
    '.yt .ms-soon{position:absolute;inset:0;height:100%}' +
    '.audio-box .ms-soon{min-height:190px;border-radius:14px;border:1px solid var(--card-edge,#41464e)}' +
    '.poster-box .ms-soon{aspect-ratio:16/10}' +
    '.ms-text{position:relative;z-index:1;font-size:clamp(1.05rem,4.6vw,1.5rem);line-height:1.6;max-width:90%;overflow-wrap:anywhere}' +
    /* عدّاد بداية الأفلام */
    '.ms-reel{position:relative;width:clamp(84px,24vw,132px);aspect-ratio:1;border-radius:50%;overflow:hidden;border:2px solid rgba(var(--ms),.85);box-shadow:0 0 0 6px rgba(var(--ms),.10),0 0 34px rgba(var(--ms),.28);flex-shrink:0}' +
    '.ms-reel::before{content:"";position:absolute;inset:0;background:conic-gradient(rgba(var(--ms),.62),rgba(var(--ms),.04) 78%,transparent);animation:msSpin 3s linear infinite}' +
    '.ms-reel::after{content:"";position:absolute;inset:0;background:linear-gradient(rgba(255,255,255,.28),rgba(255,255,255,.28)) 50%/100% 1px no-repeat,linear-gradient(rgba(255,255,255,.28),rgba(255,255,255,.28)) 50%/1px 100% no-repeat}' +
    '.ms-reel i{position:absolute;inset:17%;border-radius:50%;border:1px solid rgba(255,255,255,.4);z-index:1}' +
    '.ms-reel svg{position:absolute;inset:0;margin:auto;width:34%;height:34%;z-index:2;color:#fff;filter:drop-shadow(0 2px 6px rgba(0,0,0,.6))}' +
    /* موجة صوت هادئة */
    '.ms-wave{display:flex;align-items:center;gap:5px;height:58px;direction:ltr}' +
    '.ms-wave b{width:5px;height:100%;border-radius:4px;background:linear-gradient(var(--ms2),rgba(var(--ms),.75));transform:scaleY(.2);animation:msWave 1.5s ease-in-out infinite alternate}' +
    /* نص «قريبًا» داخل خانات التفاصيل */
    '.ms-chip{--ms:212,121,58;--ms2:#e9a06a;display:inline-flex;align-items:center;gap:8px;padding:4px 12px;border-radius:999px;border:1px dashed rgba(var(--ms),.55);background:linear-gradient(100deg,rgba(var(--ms),.07) 35%,rgba(var(--ms),.30) 50%,rgba(var(--ms),.07) 65%) 0/250% 100%;color:#fff;animation:msShine 3.2s linear infinite}' +
    '.ms-chip::before,.ms-notice::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--ms2);flex-shrink:0;animation:msPulse 1.6s ease-in-out infinite}' +
    '.ms-lines{display:block;margin-top:12px}.ms-lines u{display:block;height:9px;margin-top:9px;border-radius:6px;background:rgba(255,255,255,.08)}.ms-lines u:last-child{width:58%}' +
    /* زر «قريبًا» */
    '.ms-ghost{--ms:212,121,58;--ms2:#e9a06a;display:flex;align-items:center;justify-content:center;gap:10px;width:100%;box-sizing:border-box;padding:11px 18px;border-radius:12px;font-size:.95rem;color:#fff;border:1px dashed rgba(var(--ms),.6);background:rgba(var(--ms),.08);cursor:default}' +
    '.ms-ghost svg{width:18px;height:18px;color:var(--ms2);flex-shrink:0}.page-head .ms-ghost{display:inline-flex;width:auto;border-radius:999px;padding:9px 20px;font-size:1rem}' +
    '.ms-open{position:relative;z-index:1;color:#fff;text-decoration:none;padding:9px 24px;border-radius:999px;border:1px solid rgba(var(--ms),.8);background:rgba(var(--ms),.25)}' +
    /* شريط التنبيه */
    '.ms-notice{--ms:212,121,58;--ms2:#e9a06a;display:flex;align-items:center;justify-content:center;gap:10px;width:fit-content;max-width:calc(100% - 28px);box-sizing:border-box;margin:0 auto 16px;padding:9px 20px;border-radius:16px;font-size:1rem;line-height:1.6;text-align:center;color:#fff;border:1px solid rgba(var(--ms),.5);background:rgba(var(--ms),.14)}' +
    '.ms-off{display:none!important}.audio-box.ms-wait .audio-frame,.audio-box.ms-wait .expand-btn,.yt.ms-wait iframe,.yt.ms-wait video{display:none!important}' +
    '@keyframes msSpin{to{transform:rotate(360deg)}}@keyframes msWave{to{transform:scaleY(1)}}@keyframes msPulse{50%{opacity:.25;transform:scale(.7)}}@keyframes msShine{from{background-position:120% 0}to{background-position:-60% 0}}' +
    '@media (prefers-reduced-motion:reduce){.ms-soon *,.ms-reel::before,.ms-chip,.ms-chip::before,.ms-notice::before{animation:none!important}.ms-wave b{transform:scaleY(.6)}}';
  function css() {
    if (document.getElementById('ms-css')) return;
    var s = el('style'); s.id = 'ms-css'; s.textContent = CSS; document.head.appendChild(s);
  }
  var CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  var PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
  function reelCard(text, link) {
    css();
    var c = el('div', 'ms-soon'), r = el('div', 'ms-reel');
    r.setAttribute('aria-hidden', 'true'); r.innerHTML = '<i></i>' + PLAY; c.appendChild(r);
    if (link) { var a = el('a', 'ms-open', text); a.href = link; a.target = '_blank'; a.rel = 'noopener noreferrer'; c.appendChild(a); }
    else c.appendChild(el('div', 'ms-text', text));
    return c;
  }
  function waveCard(text) {
    css();
    var c = el('div', 'ms-soon'), w = el('div', 'ms-wave');
    w.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 17; i++) { var b = el('b'); b.style.animationDelay = (-(i * 0.37) % 1.5) + 's'; b.style.animationDuration = (1 + (i * 7 % 5) / 6) + 's'; w.appendChild(b); }
    c.appendChild(w); c.appendChild(el('div', 'ms-text', text));
    return c;
  }
  function chip(text) { css(); return el('span', 'ms-chip', text); }
  function ghost(text) { css(); var g = el('span', 'ms-ghost'); g.innerHTML = CLOCK; g.appendChild(el('span', '', text)); return g; }
  function clear(root) { all('.ms-soon,.ms-ghost', root).forEach(function (n) { n.remove(); }); }

  /* ===== توزيع الصفوف: بالاسم أولاً، ثم الباقي بالترتيب ===== */
  function pair(rows, names, field) {
    var out = names.map(function () { return null; });
    var left = rows.filter(function (r) {
      for (var i = 0; i < names.length; i++) if (!out[i] && loose(r[field]) && loose(names[i]) === loose(r[field])) { out[i] = r; return false; }
      return true;
    });
    if (rows.length === names.length) out.forEach(function (r, i) { if (!r) out[i] = left.shift(); });
    return out;
  }
  // خانة مشتركة بين صفوف المسلسل: يكفي تغييرها في صف واحد
  function shared(rows, field, current) {
    var vals = rows.map(function (r) { return norm(r[field]); }).filter(Boolean);
    return vals.filter(function (v) { return loose(v) !== loose(current || ''); })[0] || vals[0] || '';
  }
  function notice(rows, before) {
    var old = document.querySelector('.ms-notice'); if (old) old.remove();
    var v = shared(rows, 'notice');
    if (!v || isHide(v) || !before) return;
    css();
    before.parentNode.insertBefore(el('div', 'ms-notice' + (isDetails ? ' ms-blue' : ''), soonText(v)), before);
  }

  /* ===== صفحة المشغل ===== */
  function operator() {
    var h1 = document.querySelector('.page-head h1'), head = document.querySelector('.page-head');
    var h1Html = h1 ? h1.innerHTML : '', h1Text = norm(h1 && h1.textContent), docTitle = document.title;
    var btn = document.querySelector('.details-btn'), btnHref = btn ? btn.getAttribute('href') : '';
    var slots = all('.audio-box').map(function (box) {
      var part = box.closest('.part'), shara = box.closest('.shara'), root = shara || part || box.parentNode;
      var tab = part && document.querySelector('.parts-nav button[data-part="' + part.id + '"]');
      var seg = shara && document.querySelector('.seg button[data-shara="' + shara.id + '"]');
      var frame = box.querySelector('.audio-frame'), yt = root.querySelector('.yt');
      return {
        box: box, frame: frame, audio: frame.getAttribute('src') || '', audioLabel: box.previousElementSibling,
        yt: yt, ytFrame: yt && yt.querySelector('iframe'), video: yt ? yt.querySelector('iframe').getAttribute('src') : '',
        tab: seg ? null : tab, tabText: tab ? norm(tab.textContent) : '',
        name: [tab && norm(tab.textContent), seg && norm(seg.textContent)].filter(Boolean).join(' · ') || 'الشارة'
      };
    });

    function videoId(u) {
      var m = u.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|shorts\/|live\/|v\/|watch\?(?:[^#]*&)?v=))([\w-]{11})/i);
      return m && m[1];
    }
    function ytSrc(u) {
      var id = videoId(u), list = (u.match(/[?&]list=([\w-]+)/) || [])[1], t = (u.match(/[?&](?:t|start)=(\d+)/) || [])[1];
      var tail = 'rel=0&modestbranding=1&playsinline=1&enablejsapi=1';
      if (id) return 'https://www.youtube.com/embed/' + id + '?' + tail + (t ? '&start=' + t : '');
      if (list && /youtu/i.test(u)) return 'https://www.youtube.com/embed/videoseries?list=' + list + '&' + tail;
      return '';
    }
    function setSrc(frame, src) { if (src) { if (frame.getAttribute('src') !== src) frame.setAttribute('src', src); } else frame.removeAttribute('src'); }

    // الصفحات اللي ما فيها فيديو: نجهز له مكان أول ما ينكتب في الشيت
    function ensureVideo(s) {
      if (s.yt) return;
      var label = el('div', 'label'); label.textContent = 'شارة الفيديو';
      var yt = el('div', 'yt'), f = el('iframe', 'yt-frame');
      f.title = 'شارة الفيديو — ' + s.name;
      f.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
      f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin'); f.setAttribute('allowfullscreen', '');
      yt.appendChild(f);
      var at = s.audioLabel && s.audioLabel.classList.contains('label') ? s.audioLabel : s.box;
      at.parentNode.insertBefore(label, at); at.parentNode.insertBefore(yt, at);
      s.yt = yt; s.ytFrame = f; s.added = true;
    }
    function applyVideo(s, v) {
      v = asUrl(v);
      if (v && !isHide(v)) ensureVideo(s);
      if (!s.yt) return;
      var hide = isHide(v) || !!(s.added && !v), label = s.yt.previousElementSibling;
      clear(s.yt); all('video', s.yt).forEach(function (x) { x.remove(); });
      s.yt.classList.toggle('ms-off', hide);
      if (label && label.classList.contains('label')) label.classList.toggle('ms-off', hide);
      if (hide) css();
      var src = !v ? s.video : ytSrc(v);
      if (videoId(s.video) && videoId(v) === videoId(s.video) && !/[?&](t|start)=/.test(v)) src = s.video;
      s.yt.classList.toggle('ms-wait', !hide && !src);
      setSrc(s.ytFrame, hide ? '' : src);
      if (hide || src) return;
      if (isUrl(v) && /\.(mp4|webm|m4v|mov)(\?|$)/i.test(v)) {
        s.yt.classList.remove('ms-wait'); css(); s.ytFrame.classList.add('ms-off');
        var vid = el('video'); vid.controls = true; vid.preload = 'metadata'; vid.src = v; vid.setAttribute('playsinline', '');
        vid.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; s.yt.appendChild(vid); return;
      }
      s.yt.appendChild(isUrl(v) ? reelCard('مشاهدة الفيديو', v) : reelCard(soonText(v)));
    }
    function applyAudio(s, v) {
      v = norm(v);
      var hide = isHide(v), d = digits(v);
      var id = (d.match(/^#?(\d+)(?:\.0)?$/) || d.match(/Player(?:\.html)?\?(?:[^#]*&)?id=(\d+)/i) || [])[1];
      clear(s.box); s.box.classList.toggle('ms-off', hide);
      if (s.audioLabel && s.audioLabel.classList.contains('label')) s.audioLabel.classList.toggle('ms-off', hide);
      if (hide) css();
      var src = !v || (isUrl(v) && !id) ? s.audio : id ? s.audio.replace(/([?&]id=)[^&]*/, '$1' + id) : '';
      s.box.classList.toggle('ms-wait', !hide && !src);
      setSrc(s.frame, hide ? '' : src);
      if (!hide && !src) s.box.appendChild(waveCard(soonText(v)));
    }

    return function (rows) {
      var name = shared(rows, 'name', h1Text);
      if (h1) {
        if (name && loose(name) !== loose(h1Text)) { h1.textContent = name; document.title = name; }
        else { h1.innerHTML = h1Html; document.title = docTitle; }
      }
      if (head) {
        var d = asUrl(shared(rows, 'details', btnHref));
        clear(head);
        if (!btn && isUrl(d)) {
          btn = el('a', 'details-btn', 'تفاصيل المسلسل'); btn.target = '_top'; head.appendChild(btn);
        }
        if (btn) {
          btn.classList.toggle('ms-off', isHide(d) || (!!d && !isUrl(d)) || (!d && !btnHref));
          if (isUrl(d)) btn.href = d; else if (btnHref) btn.href = btnHref;
          if (btn.classList.contains('ms-off')) css();
        }
        if (d && !isUrl(d) && !isHide(d)) head.appendChild(ghost(soonText(d)));
      }
      pair(rows, slots.map(function (s) { return s.name; }), 'label').forEach(function (r, i) {
        var s = slots[i]; r = r || {};
        s.ytFrame && s.ytFrame.classList.remove('ms-off');
        applyVideo(s, norm(r.video)); applyAudio(s, r.audio);
        if (s.tab) { var t = norm(r.label); s.tab.textContent = t && t.indexOf('·') < 0 && loose(t) !== loose(s.tabText) ? t : s.tabText; }
      });
      notice(rows, document.querySelector('.parts-nav') || document.querySelector('.part'));
    };
  }

  /* ===== صفحة التفاصيل ===== */
  function details() {
    var cards = all('.cinema-card').map(function (c) { return { node: c, html: c.innerHTML, name: norm((c.querySelector('.series-title') || {}).textContent) }; });
    var docTitle = document.title, dirty = false;
    // الأسماء تتلون عند الضغط حتى بعد تحديثها من الشيت
    document.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('.actor-tag');
      if (t && dirty) t.classList.toggle('is-selected');
    });

    function card(c, re) { return all('.info-card', c).filter(function (x) { return re.test(loose((x.querySelector('.info-label') || {}).textContent)); })[0]; }
    function setLabel(k, icon, text) {
      var l = k.querySelector('.info-label'); l.textContent = '';
      l.appendChild(el('i', 'fa-solid ' + icon)); l.appendChild(document.createTextNode(' ' + text + ':'));
    }
    function newCard(c, icon, label, before, full) {
      var k = el('div', 'info-card' + (full ? ' full-width' : ''));
      k.appendChild(el('span', 'info-label')); k.appendChild(el('span', 'info-value')); setLabel(k, icon, label);
      var grid = c.querySelector('.info-grid'); if (!grid) return null;
      grid.insertBefore(k, before && before.parentNode === grid ? before : null);
      return k;
    }
    function fill(box, v) {
      if (norm(box.textContent) === norm(v)) return;
      box.textContent = '';
      if (isSoon(v)) box.appendChild(chip(soonText(v))); else box.textContent = v;
    }
    function people(c, w, d) {
      w = norm(w); d = norm(d);
      var both = card(c, /الكاتب والمخرج/), wc = both || card(c, /^(الكاتب|الكتاب)/), dc = both || card(c, /المخرج/);
      var first = c.querySelector('.info-card');
      if (both) {
        var cur = norm(both.querySelector('.info-value').textContent);
        w = w || cur; d = d || cur;
        if (w === d) { if (isHide(w)) both.remove(); else fill(both.querySelector('.info-value'), w); return; }
        setLabel(both, 'fa-pen-nib', 'الكاتب'); dc = null; first = both.nextElementSibling;
      } else if (w && w === d && !isSoon(w) && !isHide(w) && !wc && !dc) {
        fill(newCard(c, 'fa-film', 'الكاتب والمخرج', first, true).querySelector('.info-value'), w); return;
      }
      function one(k, v, icon, single, many) {
        if (!v) return k;
        if (isHide(v)) { if (k) k.remove(); return null; }
        var m = v.match(/^((?:ال)?(?:كاتب|كتّ?اب|مخرج)\S*)\s*[:：]\s*(.+)$/), label = m && m[1]; if (m) v = m[2];
        if (!k) { k = newCard(c, icon, label || (/[،,]/.test(v) ? many : single), first, true); if (!k) return null; }
        else if (label || norm(k.querySelector('.info-value').textContent) !== v) setLabel(k, icon, label || (/[،,]/.test(v) ? many : single));
        fill(k.querySelector('.info-value'), v); return k;
      }
      var k = one(wc, w, 'fa-pen-nib', 'الكاتب', 'الكتّاب');
      if (k) first = k.nextElementSibling;
      one(dc, d, 'fa-clapperboard', 'المخرج', 'المخرجون');
    }
    function simple(c, v, re, icon, label, full) {
      v = norm(v); if (!v) return;
      var k = card(c, re);
      if (isHide(v)) { if (k) k.remove(); return; }
      if (!k) k = newCard(c, icon, label, card(c, /^الممثل/) || card(c, /^القناه/), full);
      if (k) fill(k.querySelector('.info-value'), v);
    }
    function cast(c, v) {
      if (!norm(v)) return;
      var k = card(c, /^الممثل/);
      if (isHide(v)) { if (k) k.remove(); return; }
      var names = String(v).split(/[،,\n]/).map(norm).filter(Boolean);
      if (!k) {
        k = newCard(c, 'fa-users', 'الممثلين', card(c, /^القناه/), true); if (!k) return;
        k.classList.add('vertical-layout'); k.querySelector('.info-value').remove(); k.appendChild(el('div', 'cast-list'));
      }
      var list = k.querySelector('.cast-list');
      if (!list) return;
      if (all('.actor-tag', list).map(function (t) { return norm(t.textContent); }).join('،') === names.join('،')) return;
      list.textContent = '';
      if (isSoon(norm(v))) list.appendChild(chip(soonText(v)));
      else names.forEach(function (n) { list.appendChild(el('span', 'actor-tag', n)); });
    }
    function poster(c, v) {
      v = norm(v); var box = c.querySelector('.poster-box'); if (!v || !box) return;
      if (isHide(v)) { box.remove(); return; }
      var img = box.querySelector('img');
      if (!isUrl(v) && /\.(jpe?g|png|webp|gif|avif)$/i.test(v)) v = v.charAt(0) === '/' ? v : '/assets/series/' + encodeURIComponent(v);
      if (isUrl(v) || v.charAt(0) === '/') {
        v = v.replace(/^https?:\/\/almajddrama\.giize\.com\//i, '/');
        if (!img) { img = el('img'); box.appendChild(img); }
        if (new URL(v, location.href).href !== img.src) img.src = v;
        return;
      }
      box.textContent = ''; box.appendChild(reelCard(soonText(v)));
    }
    var KINDS = {
      promo: { is: function (a) { return /برومو/.test(a.textContent); }, text: 'برومو المسلسل' },
      watch: { is: function (a) { return !a.classList.contains('btn-hadif') && !/برومو|مقتطف/.test(a.textContent); }, text: 'لمشاهدة الحلقات' },
      clips: { is: function (a) { return /مقتطف/.test(a.textContent); }, text: 'لمشاهدة المقتطفات' },
      hadif: { is: function (a) { return a.classList.contains('btn-hadif'); }, text: 'للمشاهدة عبر' }
    };
    function button(kind, href) {
      var a = el('a', 'watch-btn ' + (kind === 'hadif' ? 'btn-hadif' : 'btn-promo'));
      a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.appendChild(el('span', '', KINDS[kind].text));
      if (kind === 'hadif') { var i = el('img', 'hadif-logo'); i.src = '/assets/hadif-logo.png'; i.alt = 'تطبيق هادف'; a.appendChild(i); }
      return a;
    }
    function buttons(c, r) {
      all('.action-buttons', c).forEach(function (box) {
        var stack = box.querySelector('.yt-stack');
        ['promo', 'watch', 'clips', 'hadif'].forEach(function (kind) {
          var v = norm(r[kind]); if (!v) return;
          var have = all('a.watch-btn', box).filter(KINDS[kind].is), home = kind !== 'hadif' && stack ? stack : box;
          var before = have[0] || (kind === 'promo' ? home.firstChild : home === box && kind !== 'hadif' ? box.querySelector('.btn-hadif') : null);
          if (isHide(v)) { have.forEach(function (a) { a.remove(); }); return; }
          var links = v.split(/\s*\|\s*|\s+(?=https?:)/).map(asUrl);
          if (!isUrl(links[0])) {
            (before ? before.parentNode : home).insertBefore(ghost(soonText(v)), before);
            have.forEach(function (a) { a.remove(); }); return;
          }
          var last = null;
          links.filter(isUrl).forEach(function (u, i) {
            if (have[i]) { if (have[i].getAttribute('href') !== u) have[i].setAttribute('href', u); last = have[i]; return; }
            var a = button(kind, u);
            if (last) last.parentNode.insertBefore(a, last.nextSibling);
            else if (before) before.parentNode.insertBefore(a, before); else home.appendChild(a);
            if (!stack && kind !== 'hadif' && /youtu/i.test(u)) a.appendChild(el('i', 'fa-brands fa-youtube'));
            last = a;
          });
        });
        if (stack && !stack.children.length) box.querySelector('.yt-group').remove();
      });
    }

    return function (rows) {
      if (dirty) cards.forEach(function (c) { c.node.innerHTML = c.html; });
      document.title = docTitle;
      pair(rows, cards.map(function (c) { return c.name; }), 'title').forEach(function (r, i) {
        if (!r) return;
        var c = cards[i].node, t = norm(r.title), h = c.querySelector('.series-title');
        if (h && t && t !== cards[i].name) { h.textContent = t; if (cards.length === 1) document.title = 'تفاصيل المسلسل | ' + t; }
        poster(c, r.poster);
        var desc = c.querySelector('.description-box'), dv = norm(r.desc);
        if (desc && dv) {
          if (isHide(dv)) desc.parentNode.remove();
          else if (isSoon(dv)) { desc.textContent = ''; desc.appendChild(chip(soonText(dv))); var l = el('span', 'ms-lines'); l.innerHTML = '<u></u><u></u><u></u>'; desc.appendChild(l); }
          else if (norm(desc.textContent) !== dv) { desc.textContent = String(r.desc).trim(); desc.style.whiteSpace = 'pre-line'; }
        }
        people(c, r.writer, r.director);
        simple(c, r.year, /^سنه العرض/, 'fa-calendar-days', 'سنة العرض');
        simple(c, r.genre, /^التصنيف/, 'fa-layer-group', 'التصنيف');
        simple(c, r.episodes, /^عدد الحلقات/, 'fa-list-ol', 'عدد الحلقات', true);
        cast(c, r.cast);
        buttons(c, r);
      });
      notice(rows, document.querySelector('.parts-wrapper'));
      if (cards.some(function (c) { return c.node.innerHTML !== c.html; })) {
        // نسخ جديدة بدون مستمعات الصفحة القديمة حتى ما يتكرر التفاعل
        all('.actor-tag').forEach(function (t) { t.replaceWith(t.cloneNode(true)); });
        dirty = true;
      }
    };
  }

  /* ===== القراءة من قوقل شيت ===== */
  function parse(text) {
    var j = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    if (!j.table) return [];
    var at = {};
    j.table.cols.forEach(function (c, i) {
      for (var f in COLS) if (at[f] === undefined && loose(c.label) === loose(COLS[f])) at[f] = i;
    });
    if (at.link === undefined) return [];
    return j.table.rows.map(function (r) {
      var o = {};
      for (var f in at) { var c = r.c[at[f]]; o[f] = !c || c.v == null ? '' : String(typeof c.v === 'string' ? c.v : c.f || c.v); }
      return o;
    }).filter(function (o) {
      var m; try { m = decodeURIComponent(o.link).match(PAGE); } catch (e) { m = o.link.match(PAGE); }
      return m && (m[1] + '/' + m[2]).trim().toLowerCase() === key;
    });
  }

  var apply = null, shown = '[]';
  function show(rows) {
    var s = JSON.stringify(rows);
    if (s === shown) return;
    if (!apply) apply = isDetails ? details() : operator();
    shown = s; apply(rows);
  }
  // آخر نسخة محفوظة تظهر فورًا، ثم تتحدث من الشيت
  try { var saved = localStorage.getItem(CACHE); if (saved) show(JSON.parse(saved)); } catch (e) {}

  var tq = "select * where lower(A) contains '" + key.replace(/['"\\]/g, '') + "'";
  var url = 'https://docs.google.com/spreadsheets/d/' + SHEET_ID + '/gviz/tq?tqx=out:json&headers=1&sheet=' + encodeURIComponent(sheet) + '&tq=' + encodeURIComponent(tq);
  fetch(url, { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(function (t) {
      var rows = parse(t);
      try { if (rows.length) localStorage.setItem(CACHE, JSON.stringify(rows)); else localStorage.removeItem(CACHE); } catch (e) {}
      show(rows);
    })
    .catch(function (e) { if (window.console) console.warn('Sheet sync:', e); });
})();
