// ورقة Table: A1 العنوان | B1 رابط المنشور (هذا اللي تغيّره) | C1 الصورة
// يشتغل لحاله أول ما يتغير الرابط، وكل دقيقة عشان يلحق تعديل المنشور نفسه
function updateTelegram(e) {
if (e && e.range && (e.range.getSheet().getName() !== 'Table' || e.range.getRow() > 1 || e.range.getColumn() > 2)) return;
const sh = SpreadsheetApp.getActive().getSheetByName('Table'), m = sh.getRange('A1:B1').getDisplayValues()[0].join(' ').match(/t\.me\/(?:s\/)?(\w+\/\d+)/);
if (!m) return;
const h = UrlFetchApp.fetch('https://t.me/' + m[1] + '?embed=1', {muteHttpExceptions: true}).getContentText();
const one = re => (h.match(re) || [])[1] || '';
const image = one(/(?:photo_wrap|video_thumb)[^>]*background-image:url\('([^']+)/);
const lines = one(/js-message_text"[^>]*>([\s\S]*?)<\/div>/).replace(/<br[^>]*>/g, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').split('\n').map(x => x.trim()).filter(x => x);
if (!image && !/message_error/.test(h)) throw new Error('No image in the post');
sh.getRange('A1:C1').setNumberFormat('@').setValues([[image ? lines.find(x => /تشاهدون/.test(x)) || lines[0] || '' : '', 'https://t.me/' + m[1], image]]);
}
// تُشغَّل مرة وحدة
function startTelegram() {
updateTelegram();
ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'updateTelegram').forEach(t => ScriptApp.deleteTrigger(t));
ScriptApp.newTrigger('updateTelegram').timeBased().everyMinutes(1).create();
ScriptApp.newTrigger('updateTelegram').forSpreadsheet(SpreadsheetApp.getActive()).onEdit().create();
}
