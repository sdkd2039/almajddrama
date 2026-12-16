// صوتيات المجد — تشغيل ملفات Google Drive داخل مشغل الموقع.
// Google Drive يمنع تشغيل ملفاته مباشرة في المواقع، فهذا السكربت يجيب الملف ويرجعه للمشغل.
// ملف مستقل داخل مشروع «دراما المجد»: يستقبل الطلبات اللي فيها ?sound= فقط، ويرجّع الباقي لنفس الكود السابق.
// الأمان: يرجّع فقط ملفات الصوت والفيديو المشاركة أصلًا "لأي شخص لديه الرابط"، ولا يلمس أي ملف خاص.
var SD_MAX = 30 * 1024 * 1024;   // أقصى حجم للملف (30 ميجا)

var sdPrevGet_ = typeof doGet === "function" ? doGet : null;

doGet = function (e) {
  if (e && e.parameter && e.parameter.sound) return sdGet_(String(e.parameter.sound));
  return sdPrevGet_ ? sdPrevGet_(e) : sdReply_({ ok: true });
};

function sdReply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function sdGet_(id) {
  if (!/^[\w-]{20,80}$/.test(id)) return sdReply_({ ok: false, error: "bad id" });
  try {
    var file = DriveApp.getFileById(id);
    var access = file.getSharingAccess();
    if (access !== DriveApp.Access.ANYONE_WITH_LINK && access !== DriveApp.Access.ANYONE) return sdReply_({ ok: false, error: "private" });
    var mime = file.getMimeType();
    if (!/^(audio|video)\//.test(mime)) return sdReply_({ ok: false, error: "type" });
    if (file.getSize() > SD_MAX) return sdReply_({ ok: false, error: "size" });
    return sdReply_({ ok: true, mime: mime, name: file.getName(), data: Utilities.base64Encode(file.getBlob().getBytes()) });
  } catch (err) {
    return sdReply_({ ok: false, error: "not found" });
  }
}
