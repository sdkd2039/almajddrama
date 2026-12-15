// دراما المجد AI — مخزن «صوت المنشد فقط» على Google Drive.
// ملف مستقل داخل مشروع «دراما المجد»: ما يعدّل كود حفظ ترجمات SRT،
// بس يوجّه طلبات صوت المنشد لهنا ويرجّع الباقي لحفظ الترجمات كما هو.
var MV_FOLDER = "دراما المجد AI - صوت المنشد";
var MV_MAX = 20 * 1024 * 1024;

var mvSrtGet_ = typeof doGet === "function" ? doGet : null;
var mvSrtPost_ = typeof doPost === "function" ? doPost : null;

doGet = function (e) {
  if (e && e.parameter && e.parameter.vocal) return mvGet_(String(e.parameter.vocal), !!e.parameter.data);
  return mvSrtGet_ ? mvSrtGet_(e) : mvReply_({ ok: true });
};

doPost = function (e) {
  var body = null;
  try { body = JSON.parse((e && e.postData && e.postData.contents) || "{}"); } catch (x) {}
  if (body && body.vocals === true) return mvPost_(body);
  return mvSrtPost_ ? mvSrtPost_(e) : mvReply_({ ok: false, error: "not found" });
};

function mvFolder_() {
  var it = DriveApp.getFoldersByName(MV_FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(MV_FOLDER);
}

function mvSha256_(text) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8)
    .map(function (b) { return ((b + 256) % 256).toString(16).padStart(2, "0"); })
    .join("");
}

function mvReply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function mvFind_(key) {
  var it = mvFolder_().getFilesByName(key + ".wav");
  return it.hasNext() ? it.next() : null;
}

function mvLink_(file) {
  return "https://drive.google.com/uc?export=download&id=" + file.getId();
}

function mvGet_(key, withData) {
  if (!/^[0-9a-f]{64}$/.test(key)) return mvReply_({ ok: false });
  var file = mvFind_(key);
  // الملفات اللي يحفظها Colab تنحفظ خاصة؛ نفتحها لمن معه الرابط أول مرة تنطلب
  if (file && file.getSharingAccess() !== DriveApp.Access.ANYONE_WITH_LINK) file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  if (file && withData) return mvReply_({ ok: true, data: Utilities.base64Encode(file.getBlob().getBytes()) });
  return mvReply_(file ? { ok: true, url: mvLink_(file) } : { ok: false });
}

// نقبل شارات file.garden فقط، وأول نسخة تُحفظ ولا تُستبدل
function mvPost_(body) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var src = String(body.src || ""), key = String(body.key || "");
    if (!/^https:\/\/file\.garden\//.test(src) || mvSha256_(src) !== key) return mvReply_({ ok: false, error: "bad source" });
    var existing = mvFind_(key);
    if (existing) return mvReply_({ ok: true, url: mvLink_(existing) });
    var bytes = Utilities.base64Decode(String(body.data || ""));
    if (bytes.length < 44 || bytes.length > MV_MAX) return mvReply_({ ok: false, error: "size" });
    var tag = function (i) { return String.fromCharCode.apply(null, bytes.slice(i, i + 4).map(function (x) { return (x + 256) % 256; })); };
    if (tag(0) !== "RIFF" || tag(8) !== "WAVE") return mvReply_({ ok: false, error: "not wav" });
    var file = mvFolder_().createFile(Utilities.newBlob(bytes, "audio/wav", key + ".wav"));
    file.setDescription(src);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return mvReply_({ ok: true, url: mvLink_(file) });
  } catch (err) {
    return mvReply_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
