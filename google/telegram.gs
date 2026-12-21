// يقرأ قناة t.me/Almajddrama كاملة ويحط منشوراتها في ورقة Telegram (الأحدث فوق)
// A رابط المنشور | B الصورة | C النص | D التاريخ
function updateTelegram() {
const ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName('Telegram') || ss.insertSheet('Telegram', ss.getNumSheets());
const get = u => UrlFetchApp.fetch(u, {muteHttpExceptions: true}).getContentText(), num = r => +r[0].split('/').pop();
const clean = t => t.replace(/<br[^>]*>/g, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();
const one = (p, re) => (p.match(re) || [])[1] || '';
const read = h => h.split('data-post="').slice(1).map(p => ['https://t.me/' + p.split('"')[0], one(p, /(?:photo_wrap|video_thumb)[^>]*background-image:url\('([^']+)/), clean(one(p, /js-message_text"[^>]*>([\s\S]*?)<\/div>/)), one(p, /<time[^>]*datetime="([^"]+)/)]);
const fresh = read(get('https://t.me/s/Almajddrama'));
if (!fresh.length) throw new Error('Telegram did not answer');
const first = Math.min(...fresh.map(num)), last = sh.getLastRow(), old = last ? sh.getRange(1, 1, last, 4).getDisplayValues() : [];
let rows = fresh.concat(old.filter(r => /t\.me\/\w+\/\d+$/.test(r[0]) && num(r) < first)).sort((a, b) => num(b) - num(a)).slice(0, 100);
const i = rows.findIndex(r => /تشاهدون/.test(r[2]));
if (i >= 0 && num(rows[i]) < first) { const h = get(rows[i][0] + '?embed=1'), r = read(h)[0]; if (r) rows[i] = r; else if (/message_error/.test(h)) rows.splice(i, 1); }
sh.getRange(1, 1, rows.length, 4).setNumberFormat('@').setValues(rows);
if (last > rows.length) sh.getRange(rows.length + 1, 1, last - rows.length, 4).clearContent();
}
// شغّلها مرة وحدة: تعبّي الورقة وتخلي التحديث كل 10 دقائق
function startTelegram() {
updateTelegram();
ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'updateTelegram').forEach(t => ScriptApp.deleteTrigger(t));
ScriptApp.newTrigger('updateTelegram').timeBased().everyMinutes(10).create();
}
