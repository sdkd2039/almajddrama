// لوحة «مسلسل جديد» خلف المشغل: تظهر للإدارة فقط، وتجهّز سطري Player و data للصقهما في الشيت.
(function () {
  'use strict';
  if (window.self !== window.top) return;
  var SHEET = 'https://docs.google.com/spreadsheets/d/1rL5l72HK8KccymCdpfQE1eITLv-d-MNl0I-fIcpNgPA/gviz/tq?tqx=out:json&headers=0&sheet=Player&tq=select%20A';
  var css = document.createElement('style');
  css.textContent =
    '.as-open{position:fixed;left:0;top:45%;z-index:9998;border:0;border-radius:0 14px 14px 0;padding:14px 10px;background:#d4793a;color:#fff;font:inherit;font-size:1.3rem;box-shadow:0 4px 14px rgba(0,0,0,.4)}' +
    '.as-panel{position:fixed;inset:0;z-index:9999;overflow:auto;background:#141414;color:#f2f2f2;transform:perspective(1200px) rotateY(-90deg);transform-origin:left center;visibility:hidden;transition:transform .5s,visibility .5s;direction:rtl}' +
    '.as-panel.on{transform:none;visibility:visible}' +
    '.as-panel div.as-in{max-width:460px;margin:auto;padding:16px 16px 40px}' +
    '.as-panel label{display:block;margin:0 0 12px;color:#b6bcc6}' +
    '.as-panel input,.as-panel select{display:block;box-sizing:border-box;width:100%;margin-top:6px;padding:12px;border-radius:10px;border:1px solid #444a54;background:#1d2025;color:#fff;font:inherit;font-size:16px}' +
    '.as-panel button{width:100%;padding:13px;margin:0 0 10px;border:0;border-radius:12px;background:#d4793a;color:#fff;font:inherit;font-size:1.05rem}' +
    '.as-panel button:disabled{opacity:.4}.as-panel button.as-back{background:#2b2e33}' +
    '.as-panel h2{text-align:center;color:#e9a06a}.as-panel p{color:#b6bcc6;line-height:1.7}' +
    '@media (prefers-reduced-motion:reduce){.as-panel{transition:none}}';
  document.head.appendChild(css);

  var open = document.createElement('button');
  open.type = 'button'; open.className = 'as-open'; open.textContent = '＋'; open.title = 'مسلسل جديد'; open.hidden = true;
  var panel = document.createElement('section');
  panel.className = 'as-panel';
  panel.innerHTML =
    '<div class="as-in"><button type="button" class="as-back">↩ رجوع للمشغل</button><h2>مسلسل جديد</h2>' +
    '<label>اسم المسلسل<input data-f="name"></label>' +
    '<label>اسم الصفحة بالإنجليزي (بدون مسافات)<input data-f="slug" dir="ltr"></label>' +
    '<label>القناة<select data-f="ch"><option value="Masah|قناة ماسة|masah">ماسة</option><option value="Majdkids|قناة مجد للأطفال|kids">الأطفال</option><option value="AlmajdGeneral|قناة المجد العامة|general">العامة</option></select></label>' +
    '<label>رقم المشغل<input data-f="num" dir="ltr" inputmode="numeric"></label>' +
    '<label>رابط الصوت<input data-f="audio" dir="ltr" type="url"></label>' +
    '<label>رابط البوستر<input data-f="poster" dir="ltr" type="url"></label>' +
    '<button type="button" data-add>أضف للشيت مباشرة</button><p data-f="msg" role="status"></p>' +
    '<button type="button" data-b="player">١. نسخ سطر Player</button>' +
    '<button type="button" data-b="data">٢. نسخ سطر data</button>' +
    '<p data-f="hint"></p></div>';
  document.body.append(open, panel);

  function field(n) { return panel.querySelector('[data-f="' + n + '"]'); }
  function val(n) { return field(n).value.replace(/[\t\r\n]+/g, ' ').trim(); }
  var buttons = [].slice.call(panel.querySelectorAll('[data-b]')), rows = {};
  function update() {
    var c = field('ch').value.split('|'), slug = val('slug'), ok = /^[A-Za-z0-9_-]+$/.test(slug);
    var link = ok ? 'https://almajddrama.giize.com/' + c[0] + '/' + slug + '/' : '';
    rows.player = [val('num'), val('poster'), val('name'), c[1], val('audio')].join('\t');
    rows.data = [val('name'), link, val('poster')].join('\t');
    buttons[0].disabled = !(val('name') && /^\d+$/.test(val('num')) && val('audio'));
    buttons[1].disabled = !(val('name') && link);
    field('hint').textContent = 'الصق كل سطر في أول خانة فاضية بالعمود A من تبويبه. وسطر data الصقه أيضًا في تبويب ' + c[2] + '.';
  }
  buttons.forEach(function (b) {
    b.onclick = function () {
      var t = b.textContent;
      navigator.clipboard.writeText(rows[b.dataset.b]).then(function () {
        b.textContent = 'تم النسخ ✓'; setTimeout(function () { b.textContent = t; }, 1500);
      });
    };
  });
  // رقم المشغل التالي من الشيت (ويمكن تعديله)
  function suggest() {
    fetch(SHEET, { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (t) {
      var list = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)).table.rows;
      var max = list.reduce(function (m, r) { var n = Number(r.c[0] && r.c[0].v); return n > m ? n : m; }, 0);
      if (max && !field('num').value) { field('num').value = max + 1; update(); }
    }).catch(function () {});
  }
  // نفس رمز الإدارة وسكربت الحفظ المستخدمين في المشغل
  var add = panel.querySelector('[data-add]');
  add.onclick = function () {
    var say = function (t) { field('msg').textContent = t; };
    if (!(val('name') && val('audio') && /^[A-Za-z0-9_-]+$/.test(val('slug')))) return say('أكمل الاسم واسم الصفحة ورابط الصوت.');
    var token = '';
    try { token = majdAdminSaved().sheetToken; } catch (e) {}
    if (!token) return say('سجّل دخول الإدارة من جديد.');
    add.disabled = true; say('جاري الإضافة...');
    fetch(SRT_SAVE_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({
      addSeries: true, token: token, name: val('name'), slug: val('slug'), poster: val('poster'), audio1: val('audio'), channel: field('ch').value.split('|')[2] }) })
      .then(function (r) { return r.json(); })
      .then(function (r) {
        // الرد المعتمد من ملف addseries فيه message؛ غيره يعني أن السكربت لم يُحدَّث
        if (r.message) { say(r.message); if (r.ok) { field('num').value = ''; suggest(); } }
        else say('ما انضاف: سكربت الشيت يحتاج ملف addseries أولًا.');
      })
      .catch(function () { say('ما تأكدت من الإضافة. راجع الشيت قبل المحاولة مرة ثانية.'); })
      .then(function () { add.disabled = false; });
  };
  panel.addEventListener('input', update);
  open.onclick = function () { panel.classList.add('on'); suggest(); };
  panel.querySelector('.as-back').onclick = function () { panel.classList.remove('on'); };
  update();
  setInterval(function () {
    var admin = false; try { admin = !!MAJD_IS_ADMIN; } catch (e) {}
    open.hidden = !admin;
    if (!admin) panel.classList.remove('on');
  }, 800);
})();
