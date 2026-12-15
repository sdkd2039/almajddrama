/**
 * دراما المجد AI — مخزن «صوت المنشد فقط» على Google Drive.
 * أول زائر يعزل الشارة يرفع النسخة هنا، وبعدها كل الزوار يسمعونها مباشرة بدون تحميل ولا انتظار.
 * النشر: Deploy ← New deployment ← Web app ← Execute as: Me ← Who has access: Anyone.
 */
const FOLDER_NAME = "دراما المجد AI - صوت المنشد";
const MAX_BYTES = 20 * 1024 * 1024;

function folder_() {
  const it = DriveApp.getFoldersByName(FOLDER_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME);
}

function sha256Hex_(text) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8)
    .map(function (b) { return ((b + 256) % 256).toString(16).padStart(2, "0"); })
    .join("");
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function find_(key) {
  const it = folder_().getFilesByName(key + ".wav");
  return it.hasNext() ? it.next() : null;
}

function link_(file) {
  return "https://drive.google.com/uc?export=download&id=" + file.getId();
}

// البحث: ?key=<sha256 لرابط الشارة>
function doGet(e) {
  const key = String((e && e.parameter && e.parameter.key) || "");
  if (!/^[0-9a-f]{64}$/.test(key)) return reply_({ ok: true, service: "دراما المجد AI" });
  const file = find_(key);
  return reply_(file ? { ok: true, url: link_(file) } : { ok: false });
}

// الحفظ: { key, src, data: base64 WAV } — نقبل شارات file.garden فقط، وأول نسخة تُحفظ ولا تُستبدل
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const body = JSON.parse(e.postData.contents);
    const src = String(body.src || ""), key = String(body.key || "");
    if (!/^https:\/\/file\.garden\//.test(src) || sha256Hex_(src) !== key) return reply_({ ok: false, error: "bad source" });

    const existing = find_(key);
    if (existing) return reply_({ ok: true, url: link_(existing) });

    const bytes = Utilities.base64Decode(String(body.data || ""));
    if (bytes.length < 44 || bytes.length > MAX_BYTES) return reply_({ ok: false, error: "size" });
    const tag = function (i) { return String.fromCharCode.apply(null, bytes.slice(i, i + 4).map(function (x) { return (x + 256) % 256; })); };
    if (tag(0) !== "RIFF" || tag(8) !== "WAVE") return reply_({ ok: false, error: "not wav" });

    const file = folder_().createFile(Utilities.newBlob(bytes, "audio/wav", key + ".wav"));
    file.setDescription(src);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return reply_({ ok: true, url: link_(file) });
  } catch (err) {
    return reply_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
