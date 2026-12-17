#!/usr/bin/env python3
"""ينسخ ملفات «صوت المنشد فقط» (بدون مؤثرات) من Google Drive إلى المستودع.

يقرأ روابط الشارات من ورقة Player، ويحسب مفتاح كل شارة (SHA-256 لرابطها بعد فك الترميز)،
ثم يطلب الملف الجاهز من سكربت «دراما المجد» (vocals.gs) ويحفظه في ai/vocals/<المفتاح>.mp3.
الملفات الموجودة من قبل يتخطاها، والشارات اللي ما لها نسخة في Drive بعد يتركها لمرة جاية.
"""
import base64, hashlib, json, os, subprocess, sys, tempfile, time, urllib.parse, urllib.request

SHEET_ID = "1rL5l72HK8KccymCdpfQE1eITLv-d-MNl0I-fIcpNgPA"
SCRIPT = "https://script.google.com/macros/s/AKfycbwICLaPDdzAjkIl2pkq6J0XNJsG0AxhJCIZ2bxmH52M183oBLrfWvOz_erx_m9YZ3lt/exec"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "vocals")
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


def main():
    os.makedirs(OUT, exist_ok=True)
    urls = sheet_urls()
    print(f"الشارات في الورقة: {len(urls)}")
    added = present = missing = failed = 0
    index = {}
    for u in urls:
        k = key(u)
        name = urllib.parse.unquote(u).split("/")[-1]
        dst = os.path.join(OUT, k + ".mp3")
        if os.path.exists(dst):
            present += 1; index[k] = name; continue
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
            added += 1; index[k] = name
            print(f"✅ {name}")
        except Exception as e:
            failed += 1
            print(f"⚠️ {name}: {e}", file=sys.stderr)
    # فهرس يربط كل ملف باسم الشارة الأصلية (للرجوع له فقط، الموقع ما يحتاجه)
    with open(os.path.join(OUT, "index.json"), "w", encoding="utf-8") as f:
        json.dump(dict(sorted(index.items())), f, ensure_ascii=False, indent=1)
    print(f"\nجديدة: {added} · موجودة: {present} · ما لها نسخة في Drive بعد: {missing} · تعذّرت: {failed}")
    if failed and not added and not present:
        sys.exit(1)


if __name__ == "__main__":
    main()
