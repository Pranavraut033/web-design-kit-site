#!/bin/sh
# Makes ../manbun.js (what a page loads) from ../manbun.src.js (what you edit). Needs terser: TERSER=/path/to/terser sh build.sh
set -e
cd "$(dirname "$0")/.."
small=$("${TERSER:-terser}" manbun.src.js -c passes=2 -m)
printf '/* Built from manbun.src.js by tools/build.sh. window.Manbun(wordElement, { pages: { generic, care }, say }) -> { show, light, rest, stop } */\n%s\n' "$small" > manbun.js
wc -c manbun.js
