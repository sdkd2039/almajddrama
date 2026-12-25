// لوحة «مسلسل جديد» خلف المشغل: تظهر للإدارة فقط، وتضيفه للشيت مباشرة.
(function () {
  'use strict';
  if (window.self !== window.top) return;
  var ADD_URL = 'https://script.google.com/macros/s/AKfycbw_RRC1LGTzjPIiW0CJaPXexovi5ff87FSfiLXRWvKtp8xvDXL2CiGlqEmu83Ws226Q/exec';
  var DETAILS = [['desc', 'الوصف'], ['writer', 'الكاتب'], ['director', 'المخرج'], ['year', 'سنة العرض'], ['genre', 'التصنيف'],
    ['episodes', 'عدد الحلقات'], ['cast', 'الممثلين'], ['promo', 'البرومو', true], ['watch', 'مشاهدة الحلقات', true],
    ['clips', 'المقتطفات', true], ['hadif', 'هادف', true], ['notice', 'تنبيه']];
  function input(name, label, url) {
    var box = name === 'desc' || name === 'cast';
    return '<label>' + label + (box ? '<textarea rows="3" data-f="' + name + '"></textarea>' : '<input data-f="' + name + '"' + (url ? ' dir="ltr"' : '') + '>') + '</label>';
  }
  var css = document.createElement('style');
  css.textContent =
    '.as-open{position:absolute;left:0;top:0;width:52px;height:52px;border:0;border-radius:14px;background:#d4793a;color:#fff;font:inherit;font-size:1.6rem;cursor:pointer}' +
    '.players-search-wrap.has-add .players-search{width:calc(100% - 60px);height:52px}.players-search-wrap.has-add .players-search-icon{top:26px}' +
    '.as-panel{position:fixed;inset:0;z-index:9999;overflow:auto;background:#141414;color:#f2f2f2;transform:perspective(1200px) rotateY(-90deg);transform-origin:left center;visibility:hidden;transition:transform .5s,visibility .5s;direction:rtl}' +
    '.as-panel.on{transform:none;visibility:visible}' +
    '.as-panel div.as-in{max-width:460px;margin:auto;padding:16px 16px 40px}' +
    '.as-panel label{display:block;margin:0 0 12px;color:#b6bcc6}' +
    '.as-panel h3{color:#e9a06a;font-size:1rem}.as-panel summary{margin:0 0 14px;cursor:pointer;color:#e9a06a}' +
    '.as-panel textarea,.as-panel input,.as-panel select{display:block;box-sizing:border-box;width:100%;margin-top:6px;padding:12px;border-radius:10px;border:1px solid #444a54;background:#1d2025;color:#fff;font:inherit;font-size:16px}' +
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
    '<label>رابط البوستر<input data-f="poster" dir="ltr" type="url"></label>' +
    '<h3>شارة البداية</h3>' + input('audio', 'رابط الصوت', true) + input('video', 'رابط الفيديو', true) +
    '<h3>شارة النهاية (إن وجدت)</h3>' + input('audio2', 'رابط الصوت', true) + input('video2', 'رابط الفيديو', true) +
    '<details><summary>تفاصيل المسلسل (اختياري)</summary>' +
    DETAILS.map(function (x) { return input(x[0], x[1], x[2]); }).join('') + '</details>' +
    '<button type="button" data-add>أضف للشيت مباشرة</button><p data-f="msg" role="status"></p>' +
    '</div>';
  document.body.append(panel);

  function field(n) { return panel.querySelector('[data-f="' + n + '"]'); }
  function val(n) { return field(n).value.replace(/[\t\r\n]+/g, ' ').trim(); }
  function payload(token) {
    var parts = [{ label: 'شارة البداية', audio: val('audio'), video: val('video') }];
    if (val('audio2') || val('video2')) parts.push({ label: 'شارة النهاية', audio: val('audio2'), video: val('video2') });
    // الترتيب هنا هو ترتيب أعمدة ورقة details
    var details = { 'المسلسل': val('name'), 'البوستر': val('poster') };
    DETAILS.forEach(function (x) { details[x[1]] = field(x[0]).value.trim(); });
    return { addSeries: true, token: token, name: val('name'), slug: val('slug'), poster: val('poster'),
      channel: field('ch').value.split('|')[2], parts: parts, details: details };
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
    fetch(ADD_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload(token)) })
      .then(function (r) { return r.json(); })
      .then(function (r) {
        // الرد المعتمد من ملف addseries فيه message؛ غيره يعني أن السكربت لم يُحدَّث
        if (r.message) say(r.message + (r.ok && r.v !== 2 ? ' ⚠️ السكربت قديم: ما انحفظت التفاصيل والفيديو.' : ''));
        else say('ما انضاف: سكربت الشيت يحتاج ملف addseries أولًا.');
      })
      .catch(function () { say('ما تأكدت من الإضافة. راجع الشيت قبل المحاولة مرة ثانية.'); })
      .then(function () { add.disabled = false; });
  };
  open.onclick = function () { panel.classList.add('on'); };
  panel.querySelector('.as-back').onclick = function () { panel.classList.remove('on'); };
  // الزر جنب خانة البحث، ويظهر للإدارة فقط
  setInterval(function () {
    var admin = false; try { admin = !!MAJD_IS_ADMIN; } catch (e) {}
    var wrap = document.querySelector('.players-search-wrap');
    if (wrap && open.parentNode !== wrap) wrap.appendChild(open);
    if (wrap) wrap.classList.toggle('has-add', admin);
    open.hidden = !admin;
    if (!admin) panel.classList.remove('on');
  }, 500);
})();
