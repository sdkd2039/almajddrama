// ربط صفحات المسلسلات والتفاصيل بقوقل شيت: ورقة Operator لصفحة المشغل، وورقة details لصفحة التفاصيل.
// - خلية فاضية  = تبقى الصفحة كما هي
// - رابط أو بيانات = تظهر بدل الموجود
// - «قريبًا» أو أي عبارة في خانة الفيديو أو الصوت = صندوق «قريباً» مثل صفحة غريق أول ما أضيفت
// - «قريبًا» في خانات التفاصيل = تنشال الخانة ويظهر صندوق واحد فقط (ولأي عبارة ثانية ابدأها بنجمة *)
// - أزرار المنصات (هادف، يوتيوب...) = تظهر بالرابط فقط، وأي كلام غير الرابط يخفي الزر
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
  // لا نعرض نسخة محلية قديمة؛ عند تعذر الشبكة تبقى بيانات الصفحة الأصلية.

  var COLS = isDetails
    ? { title: 'المسلسل', poster: 'البوستر', desc: 'الوصف', writer: 'الكاتب', director: 'المخرج', year: 'سنة العرض', genre: 'التصنيف', episodes: 'عدد الحلقات', cast: 'الممثلين', promo: 'البرومو', watch: 'مشاهدة الحلقات', clips: 'المقتطفات', hadif: 'هادف', notice: 'تنبيه' }
    : { name: 'المسلسل', label: 'الشارة', video: 'الفيديو', audio: 'الصوت', details: 'التفاصيل', notice: 'تنبيه' };

  /* ===== أدوات ===== */
  function norm(s) { return String(s == null ? '' : s).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim(); }
  function loose(s) { return norm(s).replace(/[\u064b-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase(); }
  // «ج1-3» و«ج3-1» نفس الاسم (الفرق من اتجاه الكتابة فقط)
  function sameName(a, b) { function f(s) { return loose(s).replace(/(\d)-(\d)/g, function (m, x, y) { return x < y ? x + '-' + y : y + '-' + x; }); } return f(a) === f(b); }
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

  /* ===== «قريباً» بنفس شكل صفحة غريق أول ما أضيفت ===== */
  // لون كل قناة: ماسة برتقالي، الأطفال أخضر، العامة أزرق
  var TONE = { masah: ['#e08a4a', '#b9652c', '212,121,58'], majdkids: ['#52c26f', '#2a8f46', '63,174,90'], almajdgeneral: ['#45a3f2', '#1f6fc0', '47,143,224'] }[here[1].toLowerCase()];
  var CSS =
    '.soon-box{width:100%;min-height:220px;box-sizing:border-box;border-radius:14px;background:var(--bg,rgba(255,255,255,.03));border:1px dashed var(--card-edge,rgba(148,163,184,.35));display:flex;align-items:center;justify-content:center}' +
    '.yt .soon-box{position:absolute;inset:0;min-height:0;height:100%}' +
    '.soon-msg{display:flex;flex-direction:column;align-items:center;gap:12px;color:var(--muted,#94a3b8);font-size:1.05rem;line-height:1.7;text-align:center;padding:20px;overflow-wrap:anywhere}' +
    '.soon-badge{color:#fff8ef;background:linear-gradient(135deg,' + TONE[0] + ',' + TONE[1] + ');padding:6px 22px;border-radius:999px;font-size:1.25rem;box-shadow:0 4px 14px rgba(0,0,0,.28);animation:msBreathe 3s ease-in-out infinite}' +
    'a.soon-badge{text-decoration:none;animation:none}' +
    '@media (max-width:1023px){.part .soon-box{border-radius:0;border-left:0;border-right:0}}' +
    '.ms-notice{width:fit-content;max-width:calc(100% - 28px);box-sizing:border-box;margin:0 auto 16px;padding:8px 20px;border-radius:16px;font-size:1rem;line-height:1.6;text-align:center;color:#fff;border:1px solid rgba(' + TONE[2] + ',.5);background:rgba(' + TONE[2] + ',.14)}' +
    '.ms-off{display:none!important}.audio-box.ms-wait .audio-frame,.audio-box.ms-wait .expand-btn,.yt.ms-wait iframe,.yt.ms-wait video{display:none!important}' +
    '@keyframes msBreathe{0%,100%{opacity:.6}50%{opacity:1}}' +
    '@media (prefers-reduced-motion:reduce){.soon-badge{animation:none!important}}';
  function css() {
    if (document.getElementById('ms-css')) return;
    var s = el('style'); s.id = 'ms-css'; s.textContent = CSS; document.head.appendChild(s);
  }
  // «قريبًا» وحدها تأخذ الجملة المعتادة، وأي عبارة ثانية تظهر كما هي
  function soonBox(text, usual, link) {
    css();
    var box = el('div', 'soon-box'), msg = el('div', 'soon-msg'), badge = el(link ? 'a' : 'span', 'soon-badge', link ? text : 'قريباً');
    if (link) { badge.href = link; badge.target = '_blank'; badge.rel = 'noopener noreferrer'; }
    msg.appendChild(badge);
    if (!link) msg.appendChild(el('span', '', /^(قريبا?|soon)[!.…]*$/.test(loose(text)) ? usual : text));
    box.appendChild(msg);
    return box;
  }
  function clear(root) { all('.soon-box', root).forEach(function (n) { n.remove(); }); }

  /* ===== ربط الصفوف بالاسم المطابق فقط لمنع انتقال بيانات مسلسل لآخر ===== */
  function pair(rows, names, field) {
    var out = names.map(function () { return null; });
    rows.forEach(function (r) {
      for (var i = 0; i < names.length; i++) {
        if (!out[i] && norm(r[field]) && sameName(names[i], r[field])) {
          out[i] = r;
          break;
        }
      }
    });
    return out;
  }
  // خانة مشتركة بين صفوف المسلسل: يكفي تغييرها في صف واحد
  function shared(rows, field, current) {
    var vals = rows.map(function (r) { return norm(r[field]); }).filter(Boolean);
    return vals.filter(function (v) { return !sameName(v, current || ''); })[0] || vals[0] || '';
  }
  function notice(rows, before) {
    var old = document.querySelector('.ms-notice'); if (old) old.remove();
    var v = shared(rows, 'notice');
    if (!v || isHide(v) || !before) return;
    css();
    before.parentNode.insertBefore(el('div', 'ms-notice', soonText(v)), before);
  }

  /* ===== صفحة المشغل ===== */
  function operator() {
    var head = document.querySelector('.page-head');
    var btn = document.querySelector('.details-btn'), btnHref = btn ? btn.getAttribute('href') : '';
    // الهوية المرجعية مأخوذة من عنوان الصفحة نفسها، وليس من صفوف الشيت.
    var pageSeriesName = norm((head && head.querySelector('h1') || {}).textContent);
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
    // نفرّغ إطار الصوت من رقم الشارة الثابت في الصفحة، حتى لا يشتغل مشغل مسلسل آخر قبل وصول بيانات الشيت
    slots.forEach(function (s) { if (s.frame && s.frame.getAttribute('src')) s.frame.removeAttribute('src'); });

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
      var label = el('div', 'label'); label.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4a2.5 2.5 0 0 0-1.8 1.8C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8c.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8zM10 15V9l5.2 3L10 15z"/></svg>شارة الفيديو';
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
      s.yt.appendChild(isUrl(v) ? soonBox('مشاهدة الفيديو', '', v) : soonBox(soonText(v), 'شارة الفيديو ستُضاف قريباً'));
    }
    function applyAudio(s, v) {
      v = norm(v);
      var hide = isHide(v), d = digits(v);
      var id = (d.match(/^#?(\d+)(?:\.0)?$/) || d.match(/Player(?:\.html)?\?(?:[^#]*&)?id=(\d+)/i) || [])[1];
      clear(s.box); s.box.classList.toggle('ms-off', hide);
      if (s.audioLabel && s.audioLabel.classList.contains('label')) s.audioLabel.classList.toggle('ms-off', hide);
      if (hide) css();
      var src = id ? s.audio.replace(/([?&]id=)[^&]*/, '$1' + id) : isUrl(v) ? v : '';
      s.box.classList.toggle('ms-wait', !hide && !src);
      setSrc(s.frame, hide ? '' : src);
      if (!hide && !src) s.box.appendChild(soonBox(soonText(v), 'الشارة الصوتية ستُضاف قريباً'));
    }

    return function (rows) {
      // لا تسمح لأي صف من مسلسل آخر بتغيير مشغل هذه الصفحة حتى لو تشابهت تسمية الشارة.
      rows = rows.filter(function (r) {
        return pageSeriesName && sameName(r.name, pageSeriesName);
      });
      if (head) {
        var d = asUrl(shared(rows, 'details', btnHref));
        if (!btn && isUrl(d)) {
          btn = el('a', 'details-btn', 'تفاصيل المسلسل'); btn.target = '_top'; head.appendChild(btn);
        }
        if (btn) {
          btn.classList.toggle('ms-off', isHide(d) || (!!d && !isUrl(d)) || (!d && !btnHref));
          if (isUrl(d)) btn.href = d; else if (btnHref) btn.href = btnHref;
          if (btn.classList.contains('ms-off')) css();
        }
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
      box.textContent = v;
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
      names.forEach(function (n) { list.appendChild(el('span', 'actor-tag', n)); });
    }
    function poster(c, v) {
      v = norm(v); var box = c.querySelector('.poster-box'); if (!v || !box) return;
      if (isHide(v)) { box.remove(); return; }
      var img = box.querySelector('img');
      if (!isUrl(v) && /\.(jpe?g|png|webp|gif|avif)$/i.test(v)) { var wv = v.replace(/\.(jpe?g|png)$/i, '.webp'); if (v.charAt(0) !== '/' && window.MAJD_WEBP && window.MAJD_WEBP.has(wv)) v = wv; v = v.charAt(0) === '/' ? v : '/assets/series/' + encodeURIComponent(v); }
      if (isUrl(v) || v.charAt(0) === '/') {
        v = v.replace(/^https?:\/\/almajddrama\.giize\.com\//i, '/');
        if (!img) { img = el('img'); box.appendChild(img); }
        if (new URL(v, location.href).href !== img.src) img.src = v;
      }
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
          var links = v.split(/\s*\|\s*|\s+(?=https?:)/).map(asUrl);
          // ما كل مسلسل متوفر على هادف أو يوتيوب: بدون رابط ما يظهر زر، ولا «قريبًا»
          if (!isUrl(links[0])) { have.forEach(function (a) { a.remove(); }); return; }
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
        // أي خانات مكتوب فيها «قريبًا» تنشال، ويظهر مكانها كلها صندوق واحد
        var wait = '', f = {};
        ['desc', 'poster', 'writer', 'director', 'year', 'genre', 'episodes', 'cast'].forEach(function (k) {
          var v = norm(r[k]);
          if (isSoon(v) || (k === 'poster' && v && !isHide(v) && !isUrl(v) && !/^\/|\.(jpe?g|png|webp|gif|avif)$/i.test(v))) { wait = wait || soonText(v); v = 'إخفاء'; }
          else v = r[k];
          f[k] = v;
        });
        ['promo', 'watch', 'clips', 'hadif', 'notice'].forEach(function (k) { f[k] = r[k]; });
        r = f;
        poster(c, r.poster);
        var desc = c.querySelector('.description-box'), dv = norm(r.desc);
        if (desc && dv) {
          if (isHide(dv)) desc.parentNode.remove();
          else if (norm(desc.textContent) !== dv) { desc.textContent = String(r.desc).trim(); desc.style.whiteSpace = 'pre-line'; }
        }
        people(c, r.writer, r.director);
        simple(c, r.year, /^سنه العرض/, 'fa-calendar-days', 'سنة العرض');
        simple(c, r.genre, /^التصنيف/, 'fa-layer-group', 'التصنيف');
        simple(c, r.episodes, /^عدد الحلقات/, 'fa-list-ol', 'عدد الحلقات', true);
        cast(c, r.cast);
        buttons(c, r);
        var home = c.querySelector('.details-box');
        if (wait && home) home.insertBefore(soonBox(wait, 'بيانات المسلسل ستُضاف قريباً'), home.firstChild);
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
  function json(text) { return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); }
  function samePage(link) {
    var m; try { m = decodeURIComponent(link).match(PAGE); } catch (e) { m = String(link).match(PAGE); }
    return !!m && (m[1] + '/' + m[2]).trim().toLowerCase() === key;
  }
  // names: أسماء المسلسل المقبولة (من ورقة data، أو عناوين الصفحة نفسها)
  function parse(text, names) {
    var j = json(text);
    if (!j.table) return [];
    var at = {};
    var fields = Object.keys(COLS), rows = j.table.rows;
    // اسم ورقة غير موجود يرجّع أول ورقة، وأعمدتها أقل
    if (j.table.cols.length < fields.length - 2) return [];
    // قوقل يحذف صف العناوين إذا كان عليه فلتر: الأصل ترتيب الأعمدة، وصف العناوين يصححه إن وُجد
    // لو بقي في details عمود الرابط القديم بعد الاسم نتجاوزه
    var skip = isDetails && rows.some(function (r) { return r.c[1] && /\/details\/?$/.test(String(r.c[1].v)); }) ? 1 : 0;
    fields.forEach(function (f, i) { at[f] = i ? i + skip : 0; });
    rows.some(function (r) {
      var found = {}, n = 0;
      r.c.forEach(function (c, i) {
        for (var f in COLS) if (c && found[f] === undefined && loose(c.v) === loose(COLS[f])) { found[f] = i; n++; }
      });
      if (n < 4) return false;
      at = found; return true;
    });
    return rows.map(function (r) {
      var o = {};
      for (var f in at) { var c = r.c[at[f]]; o[f] = !c || c.v == null ? '' : String(typeof c.v === 'string' ? c.v : c.f || c.v); }
      return o;
    }).filter(function (o) {
      return names.some(function (n) { return sameName(n, isDetails ? o.title : o.name); });
    });
  }

  // عند تبديل الشارة لا نعيد تحميل إطار الصوت؛ نطلب إيقافه فقط ونحتفظ بحالته وبياناته.
  (function installAudioFramePauseBridge() {
    var proto = window.HTMLIFrameElement && HTMLIFrameElement.prototype;
    if (!proto || proto.__majdPauseBridge) return;
    var original = proto.setAttribute;
    proto.setAttribute = function (name, value) {
      if (String(name).toLowerCase() === 'src' && this.classList && this.classList.contains('audio-frame')) {
        var current = this.getAttribute('src');
        if (current && current === String(value)) {
          try { if (this.contentWindow) this.contentWindow.postMessage({ type: 'MAJD_PLAYER_PAUSE' }, location.origin); } catch (e) {}
          return;
        }
      }
      return original.apply(this, arguments);
    };
    try { Object.defineProperty(proto, '__majdPauseBridge', { value: true }); } catch (e) { proto.__majdPauseBridge = true; }
  })();

  var apply = null, shown = '[]';
  function show(rows) {
    var s = JSON.stringify(rows);
    if (s === shown) return;
    if (!apply) apply = isDetails ? details() : operator();
    shown = s; apply(rows);
  }
  // لا نطبّق بيانات مخزنة من زيارة سابقة؛ ننتظر مطابقة الصفوف الحديثة من الشيت.

  var requestController = new AbortController();
  window.addEventListener('pagehide', function () { requestController.abort(); }, { once: true });
  function get(tab, headers, tq) {
    var url = 'https://docs.google.com/spreadsheets/d/' + SHEET_ID + '/gviz/tq?tqx=out:json&headers=' + headers + '&sheet=' + encodeURIComponent(tab) + '&tq=' + encodeURIComponent(tq);
    return fetch(url, { cache: 'no-store', signal: requestController.signal }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); });
  }
  var mine = "lower(B) contains '" + key.replace(/['"\\]/g, '') + "'";
  // الورقتان ما فيهما روابط الصفحات: نعرف اسم المسلسل من رابطه في ورقة data
  function pageNames() {
    var titles = all('.page-head h1, .series-title').map(function (h) { return norm(h.textContent); });
    return get('data', 0, 'select A,B where ' + mine).then(function (t) {
      return json(t).table.rows.filter(function (r) { return r.c[0] && r.c[1] && samePage(String(r.c[1].v)); }).map(function (r) { return norm(r.c[0].v); });
    }).catch(function () { return []; }).then(function (n) { return n.concat(titles).filter(Boolean); });
  }
  var pageTitle = norm((document.querySelector('.page-head h1, .series-title') || {}).textContent);
  var load = isDetails
    ? pageNames().then(function (n) {
        // صفحات التفاصيل تحتاج رابط الصفحة من ورقة data لتحديد الاسم الصحيح.
        var words = n.map(function (x) { return x.split(' ')[0].replace(/['"\\]/g, ''); }).filter(function (w, i, a) { return w && a.indexOf(w) === i; });
        return get(sheet, 0, 'select * where ' + words.concat(COLS.title).map(function (w) { return "A contains '" + w + "'"; }).join(' or ')).then(function (t) { return parse(t, n); });
      })
    : (pageTitle
        ? get(sheet, 0, 'select *').then(function (t) { return parse(t, [pageTitle]); })
        : Promise.resolve([]));
  load
    .then(function (rows) {
      show(rows);
    })
    .catch(function (e) { if (window.console) console.warn('Sheet sync:', e); });
})();
