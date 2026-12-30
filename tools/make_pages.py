#!/usr/bin/env python3
"""ينشئ صفحتي المسلسل (المشغل والتفاصيل) من قوقل شيت.

يكفي صف في ورقة data: العمود A اسم المسلسل، والعمود B رابط الصفحة المطلوب، مثل
https://almajddrama.giize.com/Majdkids/New-Series/
الصفحات المكتوبة يدويًا لا تُلمس؛ يُحدَّث فقط ما أنشأه هذا الملف.
"""
import datetime, html, json, pathlib, re, urllib.parse, urllib.request
from xml.sax.saxutils import escape as xml_escape

SHEET_ID = "1rL5l72HK8KccymCdpfQE1eITLv-d-MNl0I-fIcpNgPA"
ROOT = pathlib.Path(__file__).resolve().parent.parent
TPL = ROOT / "tools" / "templates"
MARK = "<!-- majd:auto -->"
CHANNELS = {"almajdgeneral": ("AlmajdGeneral", "general", "قناة المجد العامة"),
            "majdkids": ("Majdkids", "kids", "قناة مجد للأطفال"),
            "masah": ("Masah", "masah", "قناة ماسة المجد")}
LINK = re.compile(r"^https?://almajddrama\.giize\.com/(AlmajdGeneral|Majdkids|Masah)/([A-Za-z0-9_-]+)/?(?:index(?:\.html)?)?$", re.I)


# القالب بألوان الأطفال (الأخضر)، وتُبدَّل حسب القناة
GREEN = ("#3fae5a", "#7fd194", "#2a7d3f", "#52c26f", "#2a8f46", "63,174,90")
COLORS = {"masah": ("#d4793a", "#e9a06a", "#a95a26", "#e08a4a", "#b9652c", "212,121,58"),
          "general": ("#2f8fe0", "#7cbcf2", "#1d64a8", "#45a3f2", "#1f6fc0", "47,143,224")}


def recolor(page, logo):
    for old, new in zip(GREEN, COLORS.get(logo, GREEN)):
        page = page.replace(old, new)
    if logo == "masah":  # شعار ماسة عريض، بنفس حجم بقية صفحات القناة
        page = page.replace('style="height:48px;margin:-10px 0"', 'style="height:22px"')
    return page


def sheet(tab):
    url = (f"https://docs.google.com/spreadsheets/d/{SHEET_ID}/gviz/tq?tqx=out:json&headers=0&sheet="
           + urllib.parse.quote(tab))
    text = urllib.request.urlopen(url, timeout=60).read().decode("utf-8")
    table = json.loads(text[text.index("{"):text.rindex("}") + 1])["table"]
    def val(c):
        if not c or c.get("v") is None:
            return ""
        return (c["v"] if isinstance(c["v"], str) else str(c.get("f") or c["v"])).strip()
    return [[val(c) for c in r["c"]] + [""] * 6 for r in table["rows"]]


def player_src(value):
    m = re.match(r"^#?(\d+)(?:\.0)?$", value) or re.search(r"Player(?:\.html)?\?(?:[^#]*&)?id=(\d+)", value, re.I)
    return f"https://almajddrama.giize.com/Player.html?id={m.group(1)}&amp;view=standalone" if m else ""


def fill(text, **values):
    for key, value in values.items():
        text = text.replace("{{%s}}" % key, value)
    return text


def parts_html(rows):
    rows = rows or [["", "الشارة", "", "", "", ""]]
    audio = (TPL / "audio.html").read_text(encoding="utf-8")
    labels = [html.escape(r[1] or f"الشارة {i + 1}") for i, r in enumerate(rows)]
    out = ""
    if len(rows) > 1:
        out += '  <nav class="parts-nav" role="tablist" aria-label="الشارات">\n' + "".join(
            f'    <button role="tab" aria-selected="{"true" if i == 0 else "false"}" aria-controls="p{i}" data-part="p{i}">{t}</button>\n'
            for i, t in enumerate(labels)) + "  </nav>\n"
    for i, (row, label) in enumerate(zip(rows, labels)):
        out += (f'\n  <section class="part" id="p{i}" role="tabpanel"{" hidden" if i else ""}>\n'
                + fill(audio, LABEL=label, SRC=player_src(row[3])) + "  </section>\n")
    return out


def write(path, text):
    """يكتب الملف إذا كان جديدًا، أو من إنشائنا وتغير."""
    if path.exists():
        old = path.read_text(encoding="utf-8")
        if MARK not in old or old == text:
            return False
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return True


def from_player(name, players):
    """بدون صفوف في Operator: نأخذ أرقام المشغل من ورقة Player حسب اسم المسلسل."""
    ids = [r[0] for r in players if r[2] == name and player_src(r[0])]
    labels = ["شارة البداية", "شارة النهاية"] if len(ids) == 2 else []
    return [[name, labels[i] if labels else "", "", n] for i, n in enumerate(ids)]


def build(data, operator, root=ROOT, players=()):
    changed, done = [], set()
    for row in data:
        name, link = row[0], row[1]
        m = LINK.match(link)
        if not (name and m):
            continue
        folder, logo, channel = CHANNELS[m.group(1).lower()]
        slug = m.group(2)
        base = root / folder
        if base.is_dir():  # نفس المجلد بحروف مختلفة
            slug = next((p.name for p in base.iterdir() if p.name.lower() == slug.lower()), slug)
        path = f"{folder}/{slug}"
        if path.lower() in done:
            continue
        done.add(path.lower())
        safe = html.escape(name)
        common = dict(NAME=safe, PATH=path, LOGO=logo, CHANNEL=channel)
        rows = [r for r in operator if r[0] == name] or from_player(name, players)
        for file, extra in (("index.html", {"PARTS": parts_html(rows)}), ("details.html", {})):
            page = fill((TPL / file).read_text(encoding="utf-8"), **common, **extra)
            page = recolor(page.replace("<head>", "<head>\n" + MARK, 1), logo)
            if write(root / path / file, page):
                changed.append(f"{path}/{file}")
    return changed

def sync_existing(file, rows):
    """يحدّث روابط الشارات (الصوت واليوتيوب) في صفحة قديمة مكتوبة يدويًا دون لمس تصميمها.
    يطابق الأجزاء بالترتيب، ولا يعمل إذا اختلف عدد الأجزاء في الصفحة عن عدد الصفوف في الشيت."""
    text = file.read_text(encoding="utf-8")
    audio = list(re.finditer(r"Player\.html\?id=(\d+)", text))
    if not audio:
        return False
    if len(audio) != len(rows):
        return "mismatch"  # عدد الشارات تغيّر في الشيت: نعيد بناء الصفحة من القالب
    embeds = list(re.finditer(r"youtube\.com/embed/([A-Za-z0-9_-]+)", text))
    edits = []
    for i, (m, row) in enumerate(zip(audio, rows)):
        src = re.search(r"\d+", player_src(row[3]) or "")
        if src and src.group(0) != m.group(1):
            edits.append((m.start(1), m.end(1), src.group(0)))
    if len(embeds) == len(rows):
        for m, row in zip(embeds, rows):
            vid = re.search(r"youtu\.be/([A-Za-z0-9_-]+)", row[2] or "")
            if vid and vid.group(1) != m.group(1):
                edits.append((m.start(1), m.end(1), vid.group(1)))
    if not edits:
        return False
    for start, end, value in sorted(edits, reverse=True):
        text = text[:start] + value + text[end:]
    file.write_text(text, encoding="utf-8")
    return True


def regen_index(file, name, path, rows, logo, channel):
    """يعيد بناء صفحة المشغل من القالب حسب صفوف الشيت، ويترك صفحة التفاصيل كما هي."""
    common = dict(NAME=html.escape(name), PATH=path, LOGO=logo, CHANNEL=channel)
    page = fill((TPL / "index.html").read_text(encoding="utf-8"), **common, PARTS=parts_html(rows))
    page = recolor(page.replace("<head>", "<head>\n" + MARK, 1), logo)
    file.write_text(page, encoding="utf-8")
    print("✓ إعادة بناء", f"{path}/index.html")


def ensure_series_metadata(file, rel):
    """Add missing canonical and description tags without changing page content."""
    if not rel.startswith(("AlmajdGeneral/", "Majdkids/", "Masah/")):
        return
    source = file.read_text(encoding="utf-8")
    robots = re.search(r"""<meta\b(?=[^>]*\bname=["']robots["'])(?=[^>]*\bcontent=["']([^"']*)["'])[^>]*>""", source, re.I)
    if robots and "noindex" in robots.group(1).lower():
        return
    if rel.lower().endswith("/index.html"):
        route = rel[:-len("index.html")]
    elif rel.lower().endswith("/details.html"):
        route = rel[:-len("details.html")] + "details"
    else:
        route = rel
    canonical = "https://almajddrama.giize.com/" + urllib.parse.quote(route, safe="/-_.~")
    additions = []
    if not re.search(r"""<link\b[^>]*\brel=["']canonical["']""", source, re.I):
        additions.append(f'<link rel="canonical" href="{html.escape(canonical, quote=True)}">')
    if not re.search(r"""<meta\b[^>]*\bname=["']description["']""", source, re.I):
        title_match = re.search(r"<title[^>]*>(.*?)</title>", source, re.I | re.S)
        title = html.unescape(re.sub(r"<[^>]+>", "", title_match.group(1))).strip() if title_match else ""
        if rel.lower().endswith("/details.html"):
            name = title.split("|", 1)[-1].strip() if "|" in title else title
            description = f"معلومات وتفاصيل مسلسل {name}، بما في ذلك الوصف وفريق العمل وروابط المشاهدة."
        else:
            name = title or "دراما المجد"
            description = f"شارات مسلسل {name} الصوتية والمرئية على موقع شارات دراما المجد."
        additions.append(f'<meta name="description" content="{html.escape(description, quote=True)}">')
    if additions:
        title_end = re.search(r"</title\s*>", source, re.I)
        insert_at = title_end.end() if title_end else re.search(r"<head\b[^>]*>", source, re.I).end()
        source = source[:insert_at] + "\n" + "\n".join(additions) + source[insert_at:]
        file.write_text(source, encoding="utf-8")

def write_sitemap():
    """Keep the public sitemap synchronized with every published HTML page."""
    base = "https://almajddrama.giize.com/"
    urls = {base}
    for file in ROOT.rglob("*.html"):
        rel = file.relative_to(ROOT).as_posix()
        if rel.startswith("tools/") or re.fullmatch(r"google[^/]*\.html", rel, re.I):
            continue
        ensure_series_metadata(file, rel)
        source = file.read_text(encoding="utf-8")
        robots = re.search(r"""<meta\b(?=[^>]*\bname=["\']robots["\'])(?=[^>]*\bcontent=["\']([^"\']*)["\'])[^>]*>""", source, re.I)
        if robots and "noindex" in robots.group(1).lower():
            continue
        if rel.lower() == "index.html":
            path = ""
        elif rel.lower().endswith("/index.html"):
            path = rel[:-len("index.html")]
        elif rel.lower().endswith("/details.html"):
            path = rel[:-len("details.html")] + "details"
        else:
            path = rel
        urls.add(base + urllib.parse.quote(path, safe="/-_.~"))
    today = datetime.date.today().isoformat()
    entries = [
        f"  <url><loc>{xml_escape(url)}</loc><lastmod>{today}</lastmod></url>"
        for url in sorted(urls)
    ]
    content = ('<?xml version="1.0" encoding="UTF-8"?>\n'
               '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
               + "\n".join(entries) + '\n</urlset>\n')
    target = ROOT / "sitemap.xml"
    if not target.exists() or target.read_text(encoding="utf-8") != content:
        target.write_text(content, encoding="utf-8")
        print("✓ sitemap.xml")


if __name__ == "__main__":
    data, operator = sheet("data"), sheet("Operator")
    for item in build(data, operator, players=sheet("Player")):
        print("✓", item)
    for row in data:
        m = LINK.match(row[1]) if row[0] else None
        if not m:
            continue
        folder = CHANNELS[m.group(1).lower()][0]
        base = ROOT / folder
        slug = next((p.name for p in base.iterdir() if p.name.lower() == m.group(2).lower()), m.group(2)) if base.is_dir() else m.group(2)
        file = base / slug / "index.html"
        if not file.exists() or MARK in file.read_text(encoding="utf-8"):
            continue
        rows = [r for r in operator if r[0] == row[0]]
        if not rows:
            continue
        result = sync_existing(file, rows)
        if result == "mismatch":
            _, logo, channel = CHANNELS[m.group(1).lower()]
            regen_index(file, row[0], f"{folder}/{slug}", rows, logo, channel)
        elif result:
            print("✓ تحديث روابط", f"{folder}/{slug}/index.html")
    write_sitemap()
