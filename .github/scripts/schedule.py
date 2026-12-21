"""يقرأ صورة ونص منشور الجدول اليومي من تيليجرام ويحفظها في مجلد out."""
import hashlib, html, json, os, pathlib, re, sys, urllib.request

POST = os.environ.get("POST", "Almajddrama/340")


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()


def parse(page):
    photo = ""
    for tag in re.findall(r'<a\b[^>]*tgme_widget_message_photo_wrap[^>]*>', page):
        m = re.search(r"background-image:\s*url\(\s*['\"]?(https?://[^'\")]+)", html.unescape(tag))
        if m:
            photo = m[1]
            break
    text = re.search(r'<div class="tgme_widget_message_text[^>]*>(.*?)</div>', page, re.S)
    body = re.sub(r"<br\s*/?>", "\n", text[1]) if text else ""
    body = html.unescape(re.sub(r"<[^>]+>", "", body))
    return photo, "\n".join(x.strip() for x in body.splitlines() if x.strip())


def kind(img):
    if img[:3] == b"\xff\xd8\xff":
        return "jpg"
    if img[:8] == b"\x89PNG\r\n\x1a\n":
        return "png"
    if img[8:12] == b"WEBP":
        return "webp"


def main():
    photo, text = parse(get(f"https://t.me/{POST}?embed=1&mode=tme").decode("utf-8", "replace"))
    if not photo:
        sys.exit("ما لقيت صورة في المنشور؛ تبقى النسخة السابقة كما هي")
    img = get(photo)
    ext = kind(img)
    if not ext:
        sys.exit("الملف المستلم ليس صورة")
    out = pathlib.Path("out")
    out.mkdir(exist_ok=True)
    name = f"schedule-{hashlib.sha256(img).hexdigest()[:12]}.{ext}"
    (out / name).write_bytes(img)
    data = {"link": f"https://t.me/{POST}", "image": name, "text": text}
    (out / "schedule.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(data, len(img))


if __name__ == "__main__":
    main()
