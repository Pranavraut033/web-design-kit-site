#!/usr/bin/env python3
"""Check the demos in demos/entries/ against demos/SPEC.md, and that each has its entry in the plugin and the other way round.

    python3 site/tools/check_demos.py            # every folder in demos/entries/
    python3 site/tools/check_demos.py ripple ... # only these ids

Prints one PASS or FAIL line per demo; exits 1 if any fail. Text checks only: whether a demo looks or feels right is checked
by opening it in a browser.
"""
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parents[2]
ROOT, KIT = HERE / "demos/entries", HERE / "kit/skills/ui-interactions/library/entries"

# The page's Easter eggs (site/src/scripts/eggs/) watch these demos from outside. Change a text here and there together.
EGGS = {
    "slide-to-confirm": ['id="track"', "track.classList.add('done')"],
    "hold-to-confirm": ['id="label"', "label.textContent = 'Deleted'"],
    "dust-delete": ['id="status"', "'All deleted'"],
    "completion-easter-egg": ['id="cat"'],
    "edit-mode-jiggle": ['id="phone"', "phone.classList.toggle('editing'", "'slot'"],
    "applause-button": ['id="status"', "'You gave ' + count + ' of ' + MAX_CLAPS", "MAX_CLAPS = 50"],
    "wheel-picker": ['id="out"', "'Alarm ' + pad("],
}


def check(entry_id):
    errs = []
    md, html = KIT / entry_id / "entry.md", ROOT / entry_id / "demo.html"
    if not md.is_file():
        errs.append("the plugin has no entry.md for it")
    if not html.is_file():
        errs.append("demo.html missing")
    if errs:
        return errs
    found = re.search(r"^driver:\s*(\S+)", md.read_text(encoding="utf-8"), re.M)
    meta = {"driver": found and found.group(1)}

    demo = html.read_text(encoding="utf-8")
    if not demo.lstrip().startswith("<!-- ponytail:"):
        errs.append("demo: first line must be <!-- ponytail: ... -->")
    if re.search(r"https?://(?!www\.w3\.org/)", demo):
        errs.append("demo: contains a URL (must load nothing)")
    # The one allowed external file: the local Material Web bundle, for Material entries (see SPEC.md).
    vendored = demo.replace('<script type="module" src="../../vendor/material-web.js"></script>', "")
    if re.search(r"<script[^>]*\ssrc=|@import|<link[^>]*\shref=", vendored, re.I):
        errs.append("demo: loads an external file")
    if re.search(r"touchstart|touchmove|touchend|mousedown|mouseup|mousemove", demo):
        errs.append("demo: uses touch/mouse events (pointer events only)")
    for text in EGGS.get(entry_id, []):
        if text not in demo:
            errs.append(f"demo: {text} is gone, so its Easter egg in site/src/scripts/eggs/ no longer works")
    if "prefers-reduced-motion" not in demo:
        errs.append("demo: no prefers-reduced-motion handling")
    if "prefers-color-scheme" not in demo:
        errs.append("demo: no prefers-color-scheme (dark mode) handling")
    if 'class="hint"' not in demo:
        errs.append("demo: no .hint line")
    if "console." in demo:
        errs.append("demo: console output left in")
    # A Material Web control handles its own input and motion, so the hand-written rules do not apply to it.
    library = "vendor/material-web.js" in demo and re.search(r"<md-[a-z-]+", demo)
    if not library and meta.get("driver") != "self-playing" and not re.search(
            r"pointer(down|up|move|enter|leave|cancel)|:hover|:active", demo):
        errs.append("demo: no pointer events or :hover/:active")
    if meta.get("driver") == "gesture-tracked":
        if not library and "requestAnimationFrame" not in demo:
            errs.append("demo: gesture-tracked but no requestAnimationFrame loop")
        if "touch-action" not in demo:
            errs.append("demo: gesture-tracked but no touch-action")
    return errs


def main():
    ids = sys.argv[1:] or sorted({p.name for base in (ROOT, KIT) for p in base.iterdir() if p.is_dir()})
    failed = 0
    for entry_id in ids:
        errs = check(entry_id)
        if errs:
            failed += 1
            print(f"FAIL {entry_id}")
            for e in errs:
                print(f"     - {e}")
        else:
            print(f"PASS {entry_id}")
    print(f"{len(ids) - failed}/{len(ids)} passed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
