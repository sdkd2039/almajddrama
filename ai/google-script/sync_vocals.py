#!/usr/bin/env python3
"""ينسخ صوتيات الشارات إلى المستودع: الأصلية (من file.garden) و«صوت المنشد فقط» (بدون مؤثرات، من Google Drive).
الأصلية تنحفظ كما هي في ai/originals/<المفتاح>.<الامتداد>، ونفس المفتاح لنسختها بدون مؤثرات في ai/vocals.

يقرأ روابط الشارات من ورقة Player، ويحسب مفتاح كل شارة (SHA-256 لرابطها بعد فك الترميز)،
ثم يطلب الملف الجاهز من سكربت «دراما المجد» (vocals.gs) ويحفظه في ai/vocals/<المفتاح>.mp3.
الملفات الموجودة من قبل يتخطاها، والشارات اللي ما لها نسخة في Drive بعد يتركها لمرة جاية.
"""
import base64, hashlib, json, os, subprocess, sys, tempfile, time, urllib.parse, urllib.request

SHEET_ID = "1rL5l72HK8KccymCdpfQE1eITLv-d-MNl0I-fIcpNgPA"
SCRIPT = "https://script.google.com/macros/s/AKfycbwICLaPDdzAjkIl2pkq6J0XNJsG0AxhJCIZ2bxmH52M183oBLrfWvOz_erx_m9YZ3lt/exec"
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "vocals")
ORIG = os.path.join(ROOT, "originals")
MAX_FILE = 95 * 1024 * 1024  # GitHub يرفض أي ملف فوق 100 ميقا
BITRATE = os.environ.get("VOCAL_BITRATE", "96k")


def get(url, timeout=120):
    req = urllib.request.Request(url, headers={"User-Agent": "almajddrama-sync"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def sheet_urls():
    raw = get(f"https://docs.google.com/spreadsheets/d/{SHEET_ID}/gviz/tq?tqx=out:json&headers=0&sheet=Player").decode()
    rows = json.loads(raw[raw.index("{"):raw.rindex("}") + 1])["table"]["rows"]
    urls = []
    for r in rows:
        c = r.get("c") or []
        v = (c[4] or {}).get("v") if len(c) > 4 and c[4] else None
        if v and str(v).strip().startswith("https://file.garden/"):
            urls.append(str(v).strip())
    return list(dict.fromkeys(urls))


def key(u):
    return hashlib.sha256(urllib.parse.unquote(u).encode("utf-8")).hexdigest()


def copy_original(u, k):
    """ينسخ الملف الأصلي كما هو بدون أي تحويل. يرجّع True إذا انضاف جديد."""
    ext = (os.path.splitext(urllib.parse.urlparse(u).path)[1] or ".mp3").lower()
    dst = os.path.join(ORIG, k + ext)
    if os.path.exists(dst):
        return False
    data = None
    for attempt in range(3):
        try:
            data = get(u, timeout=300); break
        except Exception:
            if attempt == 2: raise
            time.sleep(5)
    if len(data) > MAX_FILE:
        raise ValueError(f"الملف أكبر من 95 ميقا ({len(data) // 1048576} ميقا)")
    open(dst + ".part", "wb").write(data)
    os.replace(dst + ".part", dst)
    return True


def size_mb(d):
    return sum(os.path.getsize(os.path.join(d, f)) for f in os.listdir(d)) / 1048576


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(ORIG, exist_ok=True)
    o_added = o_failed = 0
    urls = sheet_urls()
    print(f"الشارات في الورقة: {len(urls)}")
    added = present = missing = failed = 0
    index = {}
    for u in urls:
        k = key(u)
        name = urllib.parse.unquote(u).split("/")[-1]
        index[k] = name
        try:
            if copy_original(u, k):
                o_added += 1; print(f"🎵 أصلية: {name}")
        except Exception as e:
            o_failed += 1; print(f"⚠️ أصلية {name}: {e}", file=sys.stderr)
        dst = os.path.join(OUT, k + ".mp3")
        if os.path.exists(dst):
            present += 1; continue
        try:
            r = None
            for attempt in range(3):
                try:
                    r = json.loads(get(f"{SCRIPT}?vocal={k}&data=1", timeout=180)); break
                except Exception:
                    if attempt == 2: raise
                    time.sleep(5)
            if not (r and r.get("ok") and r.get("data")):
                missing += 1; continue
            with tempfile.TemporaryDirectory() as tmp:
                wav = os.path.join(tmp, "v.wav")
                open(wav, "wb").write(base64.b64decode(r["data"]))
                subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-codec:a", "libmp3lame",
                                "-b:a", BITRATE, dst + ".part.mp3"], check=True)
            os.replace(dst + ".part.mp3", dst)
            added += 1
            print(f"✅ {name}")
        except Exception as e:
            failed += 1
            print(f"⚠️ {name}: {e}", file=sys.stderr)
    # فهرس يربط كل مفتاح باسم الشارة (للرجوع له فقط، الموقع ما يحتاجه)
    for d in (OUT, ORIG):
        with open(os.path.join(d, "index.json"), "w", encoding="utf-8") as f:
            json.dump(dict(sorted(index.items())), f, ensure_ascii=False, indent=1)
    print(f"\nالأصلية — جديدة: {o_added} · تعذّرت: {o_failed} · الحجم: {size_mb(ORIG):.0f} ميقا")
    print(f"بدون مؤثرات — جديدة: {added} · موجودة: {present} · ما لها نسخة في Drive بعد: {missing} · تعذّرت: {failed} · الحجم: {size_mb(OUT):.0f} ميقا")
    if (failed + o_failed) and not (added + present + o_added):
        sys.exit(1)


if __name__ == "__main__":
    main()
