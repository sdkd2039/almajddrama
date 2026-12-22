// ورقة Table: A1 العنوان والتاريخ | B1 رابط المنشور (هذا اللي تغيّره) | C1 الصورة | D1 رابط تطبيق الويب (ينحط مرة وحدة)
// الموقع يطلب المنشور من هنا مباشرة وقت ما الزائر يفتح الجدول، والورقة نسخة احتياطية
function updateTelegram(e) {
  if (e && e.range && (e.range.getSheet().getName() !== 'Table' || e.range.getRow() > 1 || e.range.getColumn() > 2)) return;
  readTelegram_(true);
}

function tgLink_(sh) {
  var m = sh.getRange('A1:B1').getDisplayValues()[0].join(' ').match(/t\.me\/(?:s\/)?(\w+\/\d+)/);
  return m ? m[1] : '';
}

function readTelegram_(fresh) {
  var cache = CacheService.getScriptCache(), book = null, id = fresh ? '' : cache.get('tg:id');
  var sheet = function () { return book || (book = SpreadsheetApp.getActive().getSheetByName('Table')); };
  // الرابط محفوظ 15 ثانية لتسريع الرد، وتغييره في B1 يحدّثه فوراً
  if (!id) { id = tgLink_(sheet()); if (id) cache.put('tg:id', id, 15); }
  if (!id) return { ok: false };
  var saved = !fresh && cache.get('tg:' + id);
  if (saved) return JSON.parse(saved);
  // حد قوقل 20 ألف قراءة يومياً: القراءة سريعة، وتهدأ لحالها إذا قرب الحد
  var day = 'tg:n' + new Date().toISOString().slice(0, 10), count = Number(cache.get(day) || 0) + 1;
  cache.put(day, String(count), 21600);
  // الرقم المتغير في آخر الرابط يمنع قوقل وتليجرام من إرجاع نسخة قديمة
  var h = UrlFetchApp.fetch('https://t.me/' + id + '?embed=1&_=' + Date.now(), { muteHttpExceptions: true }).getContentText();
  var one = function (re) { return (h.match(re) || [])[1] || ''; };
  var image = one(/(?:photo_wrap|video_thumb)[^>]*background-image:url\('([^']+)/);
  var lines = one(/js-message_text"[^>]*>([\s\S]*?)<\/div>/).replace(/<br[^>]*>/g, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').split('\n').map(function (x) { return x.trim(); }).filter(String);
  // سطر «تشاهدون» والتاريخ فقط، بدون أسماء المسلسلات
  var text = lines.filter(function (x) { return /تشاهدون/.test(x); })[0] || lines[0] || '';
  if (!image && !text && !/message_error/.test(h)) throw new Error('Telegram did not answer');
  var out = { ok: true, link: 'https://t.me/' + id, text: text, image: image }, json = JSON.stringify(out);
  cache.put('tg:' + id, json, count > 15000 ? 30 : count > 10000 ? 5 : 1);
  // الورقة تنكتب فقط إذا تغيّر شيء، ولو تغيّر الرابط أثناء القراءة ما نكتب فوقه
  if (fresh || cache.get('tg:last') !== json) {
    var now = sheet().getRange('A1:C1').getDisplayValues()[0];
    if (tgLink_(sheet()) === id) {
      if (now[0] !== text || now[1] !== out.link || now[2] !== image) sheet().getRange('A1:C1').setNumberFormat('@').setValues([[text, out.link, image]]);
      cache.put('tg:last', json, 21600);
    }
  }
  return out;
}

// يرد على الموقع فقط، وأي طلب ثاني يروح للكود الموجود قبله في المشروع إن وُجد
var tgOldGet_ = typeof doGet === 'function' ? doGet : null;
doGet = function (e) {
  if (tgOldGet_ && !(e && e.parameter && e.parameter.schedule)) return tgOldGet_(e);
  var out;
  try { out = readTelegram_(false); } catch (err) { out = { ok: false }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
};

// تُشغَّل مرة وحدة
function startTelegram() {
  updateTelegram();
  ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'updateTelegram'; }).forEach(function (t) { ScriptApp.deleteTrigger(t); });
  // النسخة الاحتياطية في الورقة
  ScriptApp.newTrigger('updateTelegram').timeBased().everyMinutes(1).create();
  ScriptApp.newTrigger('updateTelegram').forSpreadsheet(SpreadsheetApp.getActive()).onEdit().create();
}
