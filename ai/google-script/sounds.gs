// صوتيات المجد: يشغّل ملفات Google Drive داخل مشغل الموقع.
// مشروع مستقل مربوط بجدول «صوتيات المجد» ومنشور كتطبيق ويب (أي شخص).
// يرجع فقط ملفات الصوت والفيديو المشاركة لأي شخص لديه الرابط، ولا يلمس أي ملف خاص.
var SD_MAX = 30 * 1024 * 1024;

function doGet(e) {
  var id = e && e.parameter && e.parameter.sound ? String(e.parameter.sound) : "";
  if (!id) return sdReply_({ ok: true, service: "almajd-sounds" });
  if (!/^[\w-]{20,80}$/.test(id)) return sdReply_({ ok: false });
  try {
    var file = DriveApp.getFileById(id);
    var access = file.getSharingAccess();
    if (access !== DriveApp.Access.ANYONE_WITH_LINK && access !== DriveApp.Access.ANYONE) return sdReply_({ ok: false, error: "private" });
    var mime = file.getMimeType();
    if (!/^(audio|video)\//.test(mime)) return sdReply_({ ok: false, error: "type" });
    if (file.getSize() > SD_MAX) return sdReply_({ ok: false, error: "size" });
    return sdReply_({ ok: true, mime: mime, name: file.getName(), data: Utilities.base64Encode(file.getBlob().getBytes()) });
  } catch (err) {
    return sdReply_({ ok: false });
  }
}

function sdReply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
