# Putting Manbun on the home page
An earlier version was tried on the built page at 1280 and 390 by changing it in the browser only; nothing in `site/` was touched. The present version has run on `index.html` in this folder only: try it on the built page again.
1. **Script**: ship `manbun.js` (built from `manbun.src.js` with `node tools/build.mjs`). Load it after `lamps.js`, which rebuilds the h2 into `.bend` spans.
2. **Markup** in `.meet`: move the h2 out of `.words`, to be the first child of the section. After `.words` add `.ask` and `.art` from `index.html` (two buttons, `p.said[role=status]`, the "Sit still" button, the two sample pages). The buttons keep `hidden` until the script runs.
3. **Keep `#manbun`**: `lamps.js` measures it without a check and aims the lamps at it. Leave it empty and lay it over the seat (CSS below).
4. **CSS** (button and `.said` looks: take them from `index.html`):
```css
.meet { grid-template-columns: 1fr 1fr; align-items: start; padding-top: 300px; }  /* room for a standing Manbun */
.meet h2 { grid-column: 1 / -1; margin: 0; font-size: min(11.9vw, 152px); line-height: .92; letter-spacing: -.045em; font-weight: 800; white-space: nowrap; }
.meet .manbun { position: absolute; z-index: -1; left: min(70.6vw, 900px); top: 130px; width: 200px; height: 300px; }
.meet .art { display: none; }
@media (max-width: 800px) { .meet { padding-top: 180px; } .meet h2 { font-size: min(23vw - 14px, 150px); white-space: normal; }
  .meet .words, .meet .ask { grid-column: 1 / -1; } .meet .manbun { left: 62vw; top: 90px; width: 130px; height: 220px; } }
```
5. **Calls**: `Manbun(document.querySelector('#meet-h .bend:last-child'), { pages: { generic: svgElement, care: svgElement }, say: (kind) => {} })`, then `show('generic' | 'care')`, `rest(true | false)`, `light(...)`, `stop()`. Copy the small script at the end of `index.html`, without `debug`, `act` and `first`. The two buttons are actions, not switches: no `aria-pressed`. Without `pages`, `show()` does nothing.
6. **Light**: no element on the page gives the direction, the lamps are drawn on the canvas. By eye the big lamp hangs upper left at 1280: keep the default. Below 1000 px the light comes from above, a little right: `light({ x: 0.35, y: -0.94 })`. For an exact value `lamps.js` would have to hand out the screen place of a lamp (its `screen[i]`); x and y point from Manbun to the lamp, y down.
7. **Size**: 152 px as in the chosen sketch is an assumption, not confirmed; the page has 64 px today. Every act also runs at 64 px, but there Manbun is much bigger than the letters; reserve 340 px above the word.
8. **Known**: where "Meet" stands on a line above, Manbun arrives at the last letter and only b and u slip, so "Meet" stays free. Only "Show a generic page" brings the body in front of the t for some seconds. On a phone the tipped page brushes the right end of the first text lines while it fades. Reading upside down needs about 130 px free beside the word at 152 px type, otherwise it is left out. A change of size keeps Manbun in place while the type is about 127 px or larger; below that Manbun fades and is back on the seat, with the page that was showing. The page itself must keep clipping sideways overflow, as it does today (measured 0 px).
9. **Test**: `node tools/check.mjs` (no browser, about a minute: feet, ankles, jumps, waiting times, a click while a page is judged, share of stillness), `node tools/browser.mjs <folder>` (Chrome), `node tools/strip.mjs` for strips; then by hand: Safari, Firefox, a real phone, a screen reader, the page's day and generic looks, printing.
10. `manbun.svg` is the still pose for print or no JavaScript, `small.svg` the small mark (unchanged, same face). If the heading font changes, run `tools/measure-tops.mjs` and update `TOPS`.
