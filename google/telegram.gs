// رابط منشور الجدول في ورقة Table خانة A1، والسكربت يحط جنبه: B1 الصورة | C1 العنوان
// يشتغل لحاله أول ما يتغير الرابط، وكل 10 دقائق عشان يلحق تعديل المنشور نفسه
function updateTelegram(e) {
if (e && e.range && (e.range.getSheet().getName() !== 'Table' || e.range.getRow() > 1 || e.range.getColumn() > 1)) return;
const sh = SpreadsheetApp.getActive().getSheetByName('Table'), m = sh.getRange('A1').getDisplayValue().match(/t\.me\/(?:s\/)?(\w+\/\d+)/);
if (!m) return;
const h = UrlFetchApp.fetch('https://t.me/' + m[1] + '?embed=1', {muteHttpExceptions: true}).getContentText();
const one = re => (h.match(re) || [])[1] || '';
const image = one(/(?:photo_wrap|video_thumb)[^>]*background-image:url\('([^']+)/);
const lines = one(/js-message_text"[^>]*>([\s\S]*?)<\/div>/).replace(/<br[^>]*>/g, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').split('\n').map(x => x.trim()).filter(x => x);
if (!image && !/message_error/.test(h)) throw new Error('No image in the post');
sh.getRange('B1:C1').setNumberFormat('@').setValues([[image, image ? lines.find(x => /تشاهدون/.test(x)) || lines[0] || '' : '']]);
}
// تُشغَّل مرة وحدة
function startTelegram() {
updateTelegram();
ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'updateTelegram').forEach(t => ScriptApp.deleteTrigger(t));
ScriptApp.newTrigger('updateTelegram').timeBased().everyMinutes(10).create();
ScriptApp.newTrigger('updateTelegram').forSpreadsheet(SpreadsheetApp.getActive()).onEdit().create();
}
