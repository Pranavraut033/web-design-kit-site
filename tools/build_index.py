#!/usr/bin/env python3
"""Write index.html (what the kit is, four demos) from site/template.html, interactions.html (search, group tabs and every entry's
demo live) from site/interactions.html, about.html (facts, how to read a sheet, the skill, questions) from site/about.html, and
how-it-was-built.html from site/how.html. What the pages share (head, top bar, support card, footer) exists once, in site/parts/.

The four pages are generated but committed. On a merge conflict resolve only the sources (site/, tools/, entries/), take either
side of the pages and run this again. The ?v= numbers and the "updated" date come from file times, which git does not keep, so a
build in another clone or worktree changes hundreds of lines with no change in content: judge a change by its sources."""
import html
import json
import re
from collections import Counter
from datetime import date
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent

# Owner settings. Leave a value empty until it is known; the page copes.
AUTHOR = "Pranav Raut"
AUTHOR_URL = "https://www.pranavraut.dev/"
AUTHOR_GITHUB = "https://github.com/Pranavraut033"
SITE_NAME = "Web Design Kit"  # the gallery inside it is called "UI Interactions"
DONATE_URL = "https://github.com/sponsors/Pranavraut033"    # e.g. a Ko-fi, GitHub Sponsors or PayPal link
SITE_URL = "https://webdesignkit.pranavraut.dev/"      # public address (adds canonical, og:url, share image, sitemap)
LEGAL_PAGES = [("Privacy", "privacy.html"), ("Imprint", "imprint.html")]  # imprint.html is not in the repository; build_site.py refuses to publish without it

SHORT = 70         # a first sentence shorter than this does not explain an interaction, so the card adds the next
STARTED = [("originated", "Originally from"), ("popularised", "Made popular by")]  # entry.md key and its badge label
TIER_LABEL = {"award": "awwwards-style", "product": "from products"}  # shown instead of the raw tier value

# Where an interaction comes from, worked out from its source links. First match wins per link.
ORIGINS = [
    ("m3.material.io", "Material 3"), ("m2.material.io", "Material 2"), ("material.io", "Material"),
    ("material-components", "Material 3"), ("developer.android.com", "Android"),
    ("developer.apple.com", "Apple"), ("support.apple.com", "Apple"),
    ("fluent2.microsoft.design", "Microsoft Fluent"), ("learn.microsoft.com", "Microsoft"),
    ("developer.mozilla.org", "Web platform"), ("web.dev", "Web platform"), ("w3.org", "Web platform"),
    ("developer.chrome.com", "Web platform"), ("nngroup.com", "Nielsen Norman Group"),
]


def origins(sources):
    out = []
    for u in sources:
        label = next((name for key, name in ORIGINS if key in u), "Community")
        if label not in out:
            out.append(label)
    return out or ["Community"]


# Brand colours for the origin badges: name -> [colour, page it was read on]. A name without one gets a neutral badge.
BRANDS = json.loads((ROOT / "tools" / "brand-colours.json").read_text())


def ink(colour):
    """White text on the brand colour if it is readable (4.5:1), else near-black."""
    lin = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
           for c in (int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5))]
    white = 1.05 / (0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2] + 0.05)
    return "#fff" if white >= 4.5 else "#111"


def tag(label, items):
    """A two-part badge, quiet label then name on its own colour. More names follow as whole pills, so the row can wrap."""
    out = []
    for name, url in items:
        colour = BRANDS.get(name, [None])[0]
        style = f' style="--c:{colour};--ink:{ink(colour)}"' if colour else ""
        text = html.escape(name)
        out.append(f'<a{style} href="{html.escape(url)}" target="_blank" rel="noopener noreferrer" aria-label="{label} {text}, open the proof">{text}</a>'
                   if url else f"<b{style}>{text}</b>")
    pills = "".join(f'<span class="tag">{o}</span>' for o in out[1:])
    return f'<div class="from"><span class="tag"><span>{label}</span>{out[0]}</span>{pills}</div>'


def master_sections():
    """Group order and membership, read from the master list's headings."""
    out, cur = [], None
    for line in (ROOT / "research" / "master-list.md").read_text().splitlines():
        if line.startswith("## "):
            cur = (line[3:].strip(), [])
            out.append(cur)
        elif cur and (m := re.match(r"\| ([a-z0-9-]+) \| ", line)):
            cur[1].append(m.group(1))
    return out


def read_entry(folder):
    text = (folder / "entry.md").read_text()

    def field(key):
        m = re.search(rf"^{key}:\s*(.+)$", text, re.M)
        return m.group(1).strip() if m else ""

    body = text.split("\n## ", 2)[1].split("\n", 1)[1].strip()  # text under the first heading
    sentences = re.split(r"(?<=[.!?])\s+", body.split("\n\n")[0].replace("\n", " "))
    first = sentences.pop(0)
    while len(first) < SHORT and sentences:
        first += " " + sentences.pop(0)
    def section(title):  # whole text under one "## " heading, on one line
        m = re.search(rf"^## {title}\n+(.*?)(?=\n## |\Z)", text, re.M | re.S)
        return " ".join(m.group(1).split()) if m else ""

    sources = [s for s in re.split(r",\s+(?=https://)", field("sources")) if s.startswith("https://")]
    first_by = [(label, *field(key).split("=", 1)) for key, label in STARTED if "=" in field(key)]
    return {"id": folder.name, "first": first_by, "name": field("name"), "tier": field("tier"), "what": first, "also": field("also_called"),
            "sources": sources, "origins": [o for o in origins(sources) if o != "Community"],
            "use": section("When to use"), "avoid": section("When not to use")}


HOME = ["hold-to-confirm", "lanyard-badge", "jelly-toggle", "reactive-mascot"]   # the sheets on the home page: one to hold, one to drag, one to tap, one that watches the pointer
SAMPLE = "swipe-actions"   # the sheet shown on the About page: it has a badge, a source link and a demo that reads at once
SEARCH_WORDS = json.loads((ROOT / "tools/search-words.json").read_text())   # entry id: words people type for it


def card(e, n, group, home=False):
    """One sheet. On the home page it has no id, so that old links to it still go to the gallery, and its name leads there."""
    # data-q is what the gallery search looks through: name, other names, description, origins, brands, tier and group.
    # data-k holds related everyday words that are not printed on the card.
    q = html.escape(" ".join([e["name"], e["also"], e["what"], *e["origins"], *(b for _, b, _ in e["first"]), TIER_LABEL.get(e["tier"], e["tier"]), group]).lower())
    i, name, what = html.escape(e["id"]), html.escape(e["name"]), html.escape(e["what"])
    if e["sources"]:
        hosts = [urlparse(u).netloc.removeprefix("www.") for u in e["sources"]]
        links = " ".join(  # two pages on one site are numbered, so their links can be told apart
            f'<a href="{html.escape(u)}" target="_blank" rel="noopener noreferrer">'
            f'{html.escape(h)}{f" ({hosts[:k + 1].count(h)})" if hosts.count(h) > 1 else ""}</a>' for k, (u, h) in enumerate(zip(e["sources"], hosts)))
        src = f'<span class="src"><span>Source</span> {links}</span>'
    else:
        src = '<span class="src none">No source yet</span>'
    chips = "".join(tag(label, [(who, url)]) for label, who, url in e["first"])
    # Whoever started it is not named a second time for documenting it (Material Design covers Material 2 and 3).
    who = {w.split()[0].replace("Windows", "Microsoft") for _, w, _ in e["first"]}
    docs = [(o, "") for o in e["origins"] if o.split()[0] not in who]
    if docs:
        chips += tag("Documented by", docs)
    chips = chips or '<div class="from"><span class="tag common"><b>Common pattern</b></span></div>'
    demo = ROOT / "entries" / e["id"] / "demo.html"
    # A demo with nothing to focus would be an invisible Tab stop.
    still = "" if re.search(r"<(button|a |input|select|textarea|summary|md-)|tabindex|tabIndex|contenteditable|createElement\(.button", demo.read_text()) else ' tabindex="-1"'
    at, title = ("", f'<a href="interactions.html#{i}">{name}</a>') if home else (f' id="{i}"', name)
    return f"""      <article class="sheet"{at} data-q="{q}" data-k="{html.escape(SEARCH_WORDS.get(e["id"], ""))}">
        <header><span class="no">{n:03d}</span><h3>{title}</h3><span class="badge">{TIER_LABEL.get(e['tier'], html.escape(e['tier']))}</span></header>
        <p>{what}</p>
        <div class="demo"><iframe data-src="entries/{i}/demo.html?v={int(demo.stat().st_mtime)}" title="{name} demo"{still}></iframe></div>
        {chips}
        <details class="fit"><summary>Best for, not for</summary>
          <dl><dt>Best for</dt><dd>{html.escape(e["use"])}</dd><dt>Not for</dt><dd>{html.escape(e["avoid"])}</dd></dl>
        </details>
        <footer><a class="open" href="entries/{i}/demo.html" aria-label="Open demo: {name}, on its own">Open demo</a>{src}</footer>
      </article>"""


def slug(t):
    return re.sub(r"[^a-z]+", "-", t.lower()).strip("-")


# The devlog's older pairs: the same one-line prompt given twice to the same model. Pictures: site/compare/<name>-without.jpg and -with.jpg.
# The live examples. Each side is the page as it was built; a path ending in / is a folder with an index.html.
# A page shown here is published too (tools/build_site.py), so name every page with its key.
TEST = "research/skill-test-2026-12-25/"
KIT = ("Without the kit", "With the kit")
SONNET = "Both pages were built once by Claude Sonnet 5.6, with the same rules about files and fonts. The one with the kit took three agents, the other took one. The product is made up; any match with a real name is chance. "
STAGES = {
    "plant-shop": ("Plant shop", dict(zip(KIT, ("examples/plant-shop/before/", "examples/plant-shop/after/")))),
    "pagewell": ("Book club app", dict(zip(KIT, (TEST + "round-2/1x/", "examples/pagewell/after/")))),
    "stackpilot": ("Cloud bill tool", dict(zip(KIT, (TEST + "round-2/2y/", "examples/stackpilot/after/")))),
    "evenly": ("Habit tracker", dict(zip(KIT, (TEST + "round-2/3x/", "examples/evenly/after/")))),
    "sketches": ("Plant shop", {"Sketches": "research/look-outside-2026-12-26/plant-shop.html", KIT[0]: "examples/plant-shop/before/", KIT[1]: "examples/plant-shop/after/"}),
    "kit-site": ("This site's home page", {"Before": "examples/kit-site/before/", "After": "examples/kit-site/after/"}),
}
# The home page's examples: key, prompt, note (HTML).
COMPARE = [
    ("plant-shop", "Make me a website for Windowsill, a small shop that sells houseplants by post. People should find a plant that will live in their home, and order it.",
     "Both pages were built once by Claude Opus 5.6 and are shown as they came out. The shop is made up. Two Claude judges used both without knowing which was which. Both slightly preferred the page with the kit, and both found the other one clearer at first sight. <a href=\"how-it-was-built.html#shop-h\">How the plant shop was made</a>"),
    ("pagewell", "Make me a landing page for Pagewell, an app that helps book clubs pick the next book, vote on it and agree a date to meet. It is free. The button should get people to start a club.",
     SONNET + "One Claude judge used both without knowing which was which, and slightly preferred the page with the kit."),
    ("stackpilot", "Make me a landing page for Stackpilot, a tool that watches your cloud bill and tells developers in Slack which change made it go up. 29 USD a month, 14 day trial. The button should start the trial.",
     SONNET + "One Claude judge used both without knowing which was which, and slightly preferred the page with the kit. The page without it was quicker to understand. Afterwards I only gave the trial button a page to open."),
    ("evenly", "Make me the dashboard screen of a habit tracking web app called Evenly: today's habits to tick off, streaks, and how the last month went. Use sample data and make it work.",
     SONNET + "One Claude judge used both without knowing which was which, and slightly preferred the page with the kit. The page without it was quicker to understand. Afterwards I fixed one fault the judge found: on a phone, a swipe that began on a square ticked the habit."),
]


# The install box on the home page. Set KIT_PUBLIC to True on the day the repository opens; until then the page says so.
KIT_REPO = "Pranavraut033/web-design-kit"
KIT_PUBLIC = True
INSTALL_PROMPT = f"""Install Web Design Kit for me. It is a set of design skills for coding agents: https://github.com/{KIT_REPO}

If you are Claude Code, run these two commands:
claude plugin marketplace add {KIT_REPO}
claude plugin install web-design-kit@web-design-kit

If you are another agent, clone the repository into a folder I will keep, then link every folder inside its skills folder into the place you load skills from. Keep the clone: one skill reads its demos from it.

Change nothing else. When you are done, list the skills you can see and tell me if I need to restart you."""


def stage(key, start=-1):
    """Live pages in one frame, with a switch between them. site.js adds the bigger view and keeps the page's own scrolling free."""
    label, sides = STAGES[key]
    first = list(sides)[start]
    flip = "".join(f'<label><input type="radio" name="stage-{key}"{" checked" if side == first else ""}>{side}</label>' for side in sides)
    frames = "".join(f'<iframe loading="lazy" src="{path}" title="{html.escape(label)}, {side.lower()}"></iframe>' for side, path in sides.items())
    return (f'<div class="slot"><dialog class="stage" open aria-label="{html.escape(label)}, live example"><div class="stage-bar">'
            f'<fieldset class="flip"><legend class="sr">Which page to show</legend>{flip}</fieldset>'
            f'<p class="hint">Live page. Click it to use it.</p><button class="again" type="button" hidden>Start again</button><button class="grow" type="button" hidden></button></div>'
            f'<div class="stage-view">{frames}</div></dialog></div>')


def compare():
    picks = "".join(f'<label><input type="radio" name="pick" id="pick-{k}"{" checked" if k == 1 else ""}>{STAGES[key][0]}</label>' for k, (key, _, _) in enumerate(COMPARE, 1))
    pairs = [f'<div class="pair"><p>The prompt: <q>{html.escape(prompt)}</q></p>{stage(key)}<p class="note">{note}</p></div>' for key, prompt, note in COMPARE]
    return f'<fieldset class="picks"><legend class="sr">Example</legend>{picks}</fieldset>\n' + "\n".join(pairs)


PAGES = {"interactions.html": "All interactions", "about.html": "About", "how-it-was-built.html": "How it was built"}   # the top bar, in this order


def nav(out, phone):
    """The links of the top bar to the other pages. A phone shows only the first ones."""
    links = [(f'href="{page}"', name) for page, name in PAGES.items() if page != out]
    links.append((f'href="{html.escape(DONATE_URL)}" target="_blank" rel="noopener noreferrer"' if DONATE_URL else 'href="#support"', "Support this work"))
    wide = ["" if k < phone else 'class="wide" ' for k in range(len(links))]
    return "\n".join(f"      <a {w}{to}>{name}</a>" for w, (to, name) in zip(wide, links))


def forward(ids):
    """Until 28 December 2026 the sheets were on the home page. Links to them from then go on to the gallery before the home page is seen."""
    return f"""<script data-href="interactions.html">
(() => {{
  const to = document.currentScript.dataset.href, moved = new Set('{" ".join(ids)}'.split(' '));
  const go = () => {{ if (moved.has(location.hash.slice(1))) {{ location.replace(to + location.search + location.hash); return true; }} }};
  if (go()) document.documentElement.style.visibility = 'hidden';
  addEventListener('hashchange', go);
}})();
</script>
"""


def main():
    entries = {}
    for f in sorted((ROOT / "entries").iterdir()):
        if (f / "entry.md").exists() and (f / "demo.html").exists():
            try:
                entries[f.name] = read_entry(f)
            except (IndexError, AttributeError):  # half-written entry
                print(f"skipped {f.name}: entry.md not readable")
    groups = [(t, [entries.pop(i) for i in ids if i in entries]) for t, ids in master_sections()]
    if entries:
        groups.append(("More", list(entries.values())))
    groups = [g for g in groups if g[1]]
    flat = [e for _, es in groups for e in es]
    total = len(flat)

    tabs = [f'      <button type="button" data-tab="all" aria-pressed="true">All <span>{total}</span></button>']
    tabs += [f'      <button type="button" data-tab="{slug(t)}" aria-pressed="false">{html.escape(t)} <span>{len(es)}</span></button>'
             for t, es in groups]
    n, sections, at_home = 0, [], {}
    for t, es in groups:
        cards = []
        for e in es:
            n += 1
            cards.append(card(e, n, t))
            if e["id"] in HOME:
                at_home[e["id"]] = card(e, n, t, home=True)
            if e["id"] == SAMPLE:
                sample = cards[-1]
        sections.append(f"""  <section data-section="{slug(t)}" aria-labelledby="g-{slug(t)}">
    <h2 class="label" id="g-{slug(t)}">{html.escape(t)}</h2>
    <div class="grid">
{chr(10).join(cards)}
    </div>
  </section>""")

    counts = Counter(o for e in flat for o in e["origins"])
    named = [f"{c} from {o}" for o, c in counts.most_common()]
    origin_sentence = ("Each sheet is labelled with who documents it. Counted by source link, that is " + ", ".join(named[:-1])
                       + f" and {named[-1]}; one interaction can have several labels.") if len(named) > 1 else ""

    title = f"Stop your agent from making generic UI | {SITE_NAME}"
    description = ("Eighteen skills that give a coding agent the work a design team does, from brand to final check. "
                   f"Includes {total} UI interactions with live demos.")
    g_title = f"{total} UI interactions with live demos | {SITE_NAME}"
    g_description = (f"Try {total} UI interactions in the browser: buttons, scrolling, gestures, menus and transitions. "
                     "Each one has a name, when to use it and where it comes from.")
    g_url = SITE_URL + "interactions" if SITE_URL else ""
    a_title = f"About {SITE_NAME} | {AUTHOR}"
    a_description = ("Why coding agents make generic UI, what each skill in Web Design Kit does about it, "
                     f"and where the {total} UI interactions come from.")
    a_url = SITE_URL + "about" if SITE_URL else ""
    h_title = f"How {SITE_NAME} was built with a team of agents | {AUTHOR}"
    h_description = (f"{total} interactions, 220 agents and about 8 hours of work: how each demo is made, "
                     "what went wrong, and how the kit was tested.")
    h_url = SITE_URL + "how-it-was-built" if SITE_URL else ""
    # The day the content last changed, not the day of the build.
    content = [*(ROOT / "entries").glob("*/*.*"), *(ROOT / "site").glob("*.html"), *(ROOT / "site/parts").glob("*.html")]
    today = date.fromtimestamp(max(f.stat().st_mtime for f in content))
    base = {"@context": "https://schema.org", "inLanguage": "en", "dateModified": today.isoformat(),
            "author": {"@type": "Person", "name": AUTHOR, "url": AUTHOR_URL, "sameAs": [AUTHOR_GITHUB]}}
    # The WebSite block tells Google which site name to show in results.
    site = {"@context": "https://schema.org", "@type": "WebSite", "name": SITE_NAME, "alternateName": "UI Interactions", "url": SITE_URL}
    jsonld = {**base, "@type": "WebPage", "name": title, "description": description, **({"url": SITE_URL} if SITE_URL else {})}
    g_jsonld = {**base, "@type": "CollectionPage", "name": g_title, "alternateName": "UI Interactions", "description": g_description, **({"url": g_url} if g_url else {}),
              "mainEntity": {"@type": "ItemList", "numberOfItems": total, "itemListElement": [
                  {"@type": "ListItem", "position": k, "name": e["name"],
                   **({"url": f"{g_url}#{e['id']}"} if g_url else {})} for k, e in enumerate(flat, 1)]}}
    a_jsonld = {**base, "@type": "AboutPage", "name": a_title, "description": a_description, **({"url": a_url} if a_url else {})}
    h_jsonld = {**base, "@type": "Article", "headline": f"How {SITE_NAME} was built", "description": h_description, **({"url": h_url} if h_url else {})}
    dump = lambda o: json.dumps(o, ensure_ascii=False).replace("</", "<\\/")
    share = (f'<meta property="og:image" content="{SITE_URL}site/share.png">\n<meta property="og:image:width" content="1200">\n'
             f'<meta property="og:image:height" content="630">\n<meta property="og:image:alt" content="Stop your agent from making generic UI.">\n'
             f'<meta property="og:site_name" content="{SITE_NAME}">\n<meta name="robots" content="max-image-preview:large">\n<meta name="twitter:card" content="summary_large_image">\n')
    canon = lambda url: (f'<link rel="canonical" href="{url}">\n<meta property="og:url" content="{url}">\n{share}' if url
                         else '<meta name="twitter:card" content="summary">\n')
    donate_block = (f'<a class="btn primary" href="{html.escape(DONATE_URL)}" target="_blank" rel="noopener noreferrer">Sponsor on GitHub</a>'
                    if DONATE_URL else '<span class="badge">Donation link coming soon</span>')
    legal = " ".join(f'<a href="{p}">{n}</a>' for n, p in LEGAL_PAGES)
    fill = {
        "AUTHOR": html.escape(AUTHOR),
        "TOTAL": str(total), "SITE_NAME": SITE_NAME, "SKILLS": str(len(list((ROOT / "skills").glob("*/SKILL.md")))), "COMPARE": compare(), "SHOP": stage("sketches", 0), "OWN_SITE": stage("kit-site"), "KIT_REPO": KIT_REPO, "INSTALL_PROMPT": html.escape(INSTALL_PROMPT),
        "KIT_NOTE": "" if KIT_PUBLIC else "<p class=\"soon\">The kit is not public yet, so this will not work until its repository opens.</p>\n        ", "GROUPS": str(len(groups)), "SOURCED": str(sum(bool(e["sources"]) for e in flat)),
        "UPDATED": f"{today.day} {today:%b %Y}", "YEAR": str(today.year),
        "TABS": "\n".join(tabs), "SECTIONS": "\n".join(sections), "SAMPLE_SHEET": sample, "HOME_SHEETS": "\n".join(at_home[i] for i in HOME), "ORIGIN_SENTENCE": html.escape(origin_sentence),
        "BUILD": str(int(sum((ROOT / "site" / f).stat().st_mtime for f in ("site.js", "site.css", "lamps.js", "lamps.css")))),  # cache buster
        "DONATE_BLOCK": donate_block, "LEGAL_LINKS": f"<span>{legal}</span>" if legal else "",
    }
    def render(path, values):
        return re.sub(r"\{\{([A-Z_]+)\}\}", lambda m: values[m.group(1)], (ROOT / "site" / path).read_text())

    moved = [e["id"] for e in flat] + [slug(t) for t, _ in groups] + ["eggs", "gallery"]
    # template, page, how many links of the top bar a phone shows, title, description, address, facts for search engines, first lines of the head
    for template, out, phone, *about, facts, first in (
        ("template.html", "index.html", 2, title, description, SITE_URL, [site, jsonld], forward(moved)),
        ("interactions.html", "interactions.html", 1, g_title, g_description, g_url, g_jsonld, ""),
        ("about.html", "about.html", 1, a_title, a_description, a_url, a_jsonld, ""),
        ("how.html", "how-it-was-built.html", 1, h_title, h_description, h_url, h_jsonld, ""),
    ):
        other = "about.html" if out == "how-it-was-built.html" else "how-it-was-built.html"
        own = {**fill, "TITLE": html.escape(about[0]), "DESCRIPTION": html.escape(about[1]), "CANONICAL": canon(about[2]), "JSONLD": dump(facts), "FIRST": first,
               "NAV": nav(out, phone), "SEARCH": render("parts/search.html", fill) if out == "interactions.html" else "",
               "HOME_IS_HERE": ' aria-current="page"' if out == "index.html" else "", "OTHER_PAGE": f'<a href="{other}">{PAGES[other]}</a>'}
        own |= {part.upper(): render(f"parts/{part}.html", own) for part in ("head", "bar", "support", "foot")}
        page = render(template, own)
        if out == "index.html":
            here = set(re.findall(r'\sid="([^"]+)"', page)) & set(moved)
            assert not here, f"the home page uses ids that it sends on to the gallery: {here}"
        (ROOT / out).write_text(page)
    print(f"index.html, interactions.html, about.html and how-it-was-built.html: {total} entries in {len(groups)} groups, {fill['SOURCED']} with a source")
    if not DONATE_URL:
        print("note: DONATE_URL is empty, the donate button only scrolls to the support box")
    if not SITE_URL:
        print("note: SITE_URL is empty, no canonical link or og:url written")


if __name__ == "__main__":
    main()
