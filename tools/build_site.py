#!/usr/bin/env python3
"""Write dist/: only the files that go online. Refuses to finish while something unfit to publish is in it.
Run tools/build_index.py first. Legal pages come from the repo root. imprint.html and impressum.html are git-ignored, so a new
clone or worktree lacks them: copy them in from the main checkout, or this ends with NOT READY and exit code 1. dist/ is written
even then, so chain the upload with && and never with a semicolon."""
import re
import shutil
import sys
from html import escape
from build_index import LEGAL_PAGES, ROOT, SITE_NAME, SITE_URL, STAGES, read_entry

DIST = ROOT / "dist"
FILES = ["index.html", "interactions.html", "about.html", "how-it-was-built.html", "site/site.css", "site/site.js", "site/lamps.css", "site/lamps.js", "site/favicon.svg", "site/share.png"]
FILES += sorted(str(p.relative_to(ROOT)) for p in (ROOT / "site/compare").glob("*.jpg"))
GOOGLE = "google658aa5d76adc1c75"  # Search Console ownership file; must stay online
CF_TOKEN = "5ded706c02b84825b2edd5e02b144238"  # Cloudflare Web Analytics site token (public, from its code snippet)
LEGAL = [p for _, p in LEGAL_PAGES] + ["datenschutz.html", "impressum.html"]

# Demos sit in frames on our own pages, so framing is allowed for this site only.
HEADERS = """/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: geolocation=(), camera=(), microphone=()
  Content-Security-Policy: frame-ancestors 'self'
  Strict-Transport-Security: max-age=300

https://ui-interactions.pages.dev/*
  X-Robots-Tag: noindex

https://:version.ui-interactions.pages.dev/*
  X-Robots-Tag: noindex
"""
NOT_FOUND = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Page not found | {SITE_NAME}</title>
<link rel="icon" href="/site/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/site/site.css"></head>
<body><main class="wrap pagehead"><h1>Page not found</h1><p><a href="/interactions">All interactions</a></p></main></body></html>
"""

# Counts visits. Only on the full pages: in the demos it would count every frame as a page view.
COUNTER = """<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "%s"}'></script>\n</body>"""

# Added to each demo when it is published: a tab icon, and links home for people who open a demo on its own.
ICON = '<link rel="icon" href="../../site/favicon.svg" type="image/svg+xml">\n</head>'
HOME = """<script>if (top === self) document.body.insertAdjacentHTML('afterbegin', '<div style="padding:12px;text-align:center;font:13px/2 system-ui,sans-serif">'
  + ['<a href="../../interactions"', '<a href="../../privacy"', '<a href="../../imprint"'].map((a, i) => a + ' style="color:inherit;padding:0 8px">' + ['All interactions', 'Privacy', 'Imprint'][i] + '</a>').join(' ') + '</div>');</script>
</body>"""


def published(demo):
    """The demo as it goes online: working notes out, icon and links in."""
    text = re.sub(r"<!--\s*ponytail:.*?-->\n?", "", demo.read_text(), flags=re.S)
    assert text.count("</head>") == 1 and text.count("</body>") == 1, demo
    about = f'<meta name="description" content="{escape(read_entry(demo.parent)["what"])} Live demo.">\n' \
            f'<link rel="canonical" href="{SITE_URL}entries/{demo.parent.name}/demo">\n'
    text = text.replace("</title>", f": live demo | {SITE_NAME}</title>", 1)
    return text.replace("</head>", about + ICON).replace("</body>", HOME)


# The privacy notice says this site stores nothing in the browser, so an example page forgets everything when it is closed.
FORGET = """<meta name="robots" content="noindex">
<script>for (const s of ['localStorage', 'sessionStorage']) Object.defineProperty(window, s, { value: { getItem: () => null, setItem() { throw new Error('not stored') }, removeItem() {}, clear() {} } });</script>
"""


def example(page, key):
    """An example page as it goes online: a banner with the way back when it is opened on its own, and no storage. The file itself is not changed."""
    text, home = page.read_text(), "../" * len(page.relative_to(ROOT).parent.parts)
    assert text.count("<head>") == 1 and len(re.findall(r"<body[^>]*>", text)) == 1, page
    link = lambda href, name: f'<a href="{href}" style="color:inherit;padding:6px 0">{name}</a>'
    sides = [f'<b aria-current="page" style="padding:6px 12px;border-radius:4px;background:#F0C25A;color:#1A1206">{name}</b>' if (ROOT / path) in (page, page.parent) else link(home + path, name)
             for name, path in STAGES[key][1].items()]
    banner = (f'<div id="wdk-banner" style="display:flex;flex-wrap:wrap;align-items:center;gap:4px 20px;justify-content:center;padding:8px 16px;background:#174A7E;color:#fff;font:600 15px/1.6 system-ui,sans-serif">'
              f'{link(home, "Back to " + SITE_NAME)}{"".join(sides)}<span style="font-weight:400">An example, kept as it was built.</span>{link(home + "privacy", "Privacy")}{link(home + "imprint", "Imprint")}</div>'
              "<script>if (top !== self) document.getElementById('wdk-banner').remove()</script>")
    text = re.sub(r"<body[^>]*>", lambda m: m.group(0) + "\n" + banner, text)
    # The pages built without the kit ask Google for fonts. The published copy uses the same files from fonts/examples/.
    text = re.sub(r'<link[^>]*fonts\.googleapis\.com/css[^>]*>', f'<link rel="stylesheet" href="{home}fonts/examples/{key}.css">', text)
    text = re.sub(r'<link[^>]*fonts\.(?:googleapis|gstatic)\.com[^>]*>\n?', "", text)
    return text.replace("<head>", "<head>\n" + FORGET)


def publish_example(path, key):
    source = ROOT / path
    for f in sorted(source.rglob("*")) if source.is_dir() else [source]:
        if f.is_dir() or f.suffix == ".md" or f.name == ".DS_Store":
            continue
        out = DIST / f.relative_to(ROOT)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(example(f, key)) if f.suffix == ".html" else shutil.copy2(f, out)


def problems():
    out = []
    if not SITE_URL:
        out.append("SITE_URL is empty in tools/build_index.py")
    if not CF_TOKEN:
        out.append("CF_TOKEN is empty, visits would not be counted")
    for p in LEGAL:
        if not (DIST / p).exists():
            out.append(f"{p} is missing")
    for f in DIST.rglob("*"):
        if f.suffix not in {".html", ".css", ".js", ".txt", ".xml"} or "vendor" in f.parts:
            continue
        text = f.read_text()
        for word in (r"\[NEEDS:", r"DRAFT: needs legal review", r"\{\{[A-Z_]+\}\}", r"localhost", r"ponytail", r"/Users/", r"/private/tmp", r"fonts\.(googleapis|gstatic)\.com"):
            if re.search(word, text):
                out.append(f"{f.relative_to(DIST)} contains {word}")
        if f.suffix == ".html":
            for page, part in re.findall(r'\shref="([a-z-]*)#([^"]+)"', text) if f.parent == DIST else []:   # a link to a place on one of our pages
                there = f if not page else DIST / (page + ".html")
                if there.exists() and f' id="{part}"' not in there.read_text():
                    out.append(f"{f.name} links to a missing place {page}#{part}")
            for ref in re.findall(r'(?:src|href)="([^"#]+)', text):
                if re.match(r"[a-z]+:", ref):
                    continue
                path = ref.split("?")[0].split("#")[0]
                target = DIST / path.lstrip("/") if path.startswith("/") else f.parent / path
                if not (target.exists() or target.with_suffix(".html").exists()):
                    out.append(f"{f.relative_to(DIST)} links to missing {ref}")
    return out


def main():
    shutil.rmtree(DIST, ignore_errors=True)
    for name in FILES + [GOOGLE + ".html"] + [p for p in LEGAL if (ROOT / p).exists()]:
        (DIST / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / name, DIST / name)
    for folder in ("fonts", "vendor"):
        shutil.copytree(ROOT / folder, DIST / folder, ignore=shutil.ignore_patterns("README.md", ".DS_Store"))
    for demo in (ROOT / "entries").glob("*/demo.html"):
        (DIST / "entries" / demo.parent.name).mkdir(parents=True)
        (DIST / "entries" / demo.parent.name / "demo.html").write_text(published(demo))
    for key, (_, sides) in STAGES.items():
        for path in sides.values():
            publish_example(path, key)
    (DIST / "_headers").write_text(HEADERS)
    # Google checks the exact .html address, which Pages would otherwise redirect.
    (DIST / "_redirects").write_text(f"/{GOOGLE}.html /{GOOGLE} 200\n")
    (DIST / "404.html").write_text(NOT_FOUND)
    pages = ["", "interactions", "about", "how-it-was-built"]
    (DIST / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {SITE_URL}sitemap.xml\n")
    (DIST / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                      + "".join(f"  <url><loc>{SITE_URL}{p}</loc></url>\n" for p in pages) + "</urlset>\n")
    # Cloudflare Pages serves about.html at /about and redirects the long form, so link to the short form directly.
    for page in DIST.glob("*.html"):
        text = page.read_text().replace('href="index.html"', 'href="./"')
        if page.name in FILES + LEGAL:
            text = text.replace("</body>", COUNTER % CF_TOKEN)
        page.write_text(re.sub(r'((?:href|src)="(?![a-z]+:)[^"?#]+)\.html(?=["?#])', r'\1', text))
    files = [f for f in DIST.rglob("*") if f.is_file()]
    print(f"dist/: {len(files)} files, {sum(f.stat().st_size for f in files) / 1e6:.1f} MB")
    bad = problems()
    for b in bad:
        print("NOT READY:", b)
    sys.exit(bool(bad))


if __name__ == "__main__":
    main()
