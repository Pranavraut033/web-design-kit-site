# Demo spec

One interaction has two halves: its text, `entry.md`, in the plugin (`kit/skills/ui-interactions/library/entries/<id>/`, its spec is the `SPEC.md` in that library), and its demo, `entries/<id>/demo.html`, in this folder. The gold example is `entries/hold-to-confirm/`. Check with `python3 site/tools/check_demos.py <id>...`. Then add the id to `site/tools/search-words.json` with the everyday words people would type for it, objects included, no brand names (the search forgives typos itself). Nothing warns about a missing id: the entry is then found only by the words on its card. The colours of the badges come from `site/tools/brand-colours.json`, each with the page it was read on.

## demo.html

- **One file, nothing loaded.** No libraries, fonts, images or URLs. Inline `<style>` and `<script>`.
- **Page skeleton:** copy the `<head>` meta tags, the `:root` colour variables (light and dark) and the `main` / `.stage` / `.hint` layout from the gold demo unchanged. Only the stage content and the script differ.
- **Pointer events only** (`pointerdown`, `pointermove`, `pointerup`, `pointercancel`), so mouse, touch and pen all work. No `touchstart`, no `mousedown`. Pure CSS `:hover` / `:active` is fine for hover effects. Set `touch-action` on anything dragged.
- **Tunable numbers are constants at the top of the script** (or CSS custom properties at the top of the style), each with a unit in its name: `HOLD_MS`, `STIFFNESS`, `MAX_STRETCH`.
- **Gesture-tracked motion follows the finger 1:1 while held and is interruptible:** grabbing mid-animation takes over from the current position. Use a `requestAnimationFrame` loop or a spring step, not a CSS transition, for anything dragged.
- **Spring:** use this step, semi-implicit Euler, where `x` is position, `v` velocity, `target` the rest position and `dt` seconds (clamp `dt` to 0.032):
  `v += (-STIFFNESS * (x - target) - DAMPING * v) * dt; x += v * dt;`
  Stop when `|x - target| < 0.01` and `|v| < 0.01`.
- **Reduced motion:** honour `@media (prefers-reduced-motion: reduce)` and, in script, `matchMedia('(prefers-reduced-motion: reduce)').matches`. Replace movement with an instant change or a fade of 150 ms or less. Progress that carries information (a fill, a bar) stays.
- **Keyboard:** if the real control is focusable (button, toggle, slider, tabs), it works with the keyboard and shows a focus ring. Use real `<button>` elements or the right `role` and `aria-` state. Where Enter moves the focus or closes the control, ignore repeats (`e.key === 'Enter' && e.repeat`): a held key otherwise also presses whatever gets the focus next. Test by holding Enter, not only tapping it.
- **Never trap the page's scroll.** On `wheel`, call `preventDefault()` only while the demo can still move in that direction; at either end let the page scroll on. No `overscroll-behavior: contain` on a vertical scroller unless that is the interaction shown. Test it in the gallery with the pointer over the card, both ways: a demo opened alone hides this fault.
- **Light and dark** through the colour variables only. No hard-coded colours outside `:root`.
- **`.hint` line** under the stage says how to try it, in a few words ("Press and hold", "Drag down past the top").
- **First line of the file** is `<!-- ponytail: ... -->` naming what the demo simplifies compared with the real platform behaviour, or `<!-- ponytail: none -->`.
- No console output, no errors, nothing outside the stage moves.

## Material entries and the Material Web library

An entry whose interaction is a Material component (ripple, switch, slider, tabs, text field, FAB) uses the real component from Google's Material Web library, so the demo shows the official behaviour and not an imitation.

- The library is stored in the project as `vendor/material-web.js` (see `vendor/README.md` for version and licence). Nothing is loaded from another site.
- Load it with exactly this line, and no other external file: `<script type="module" src="../../vendor/material-web.js"></script>`
- Use the `md-*` elements for the control. Write custom code only for what the library does not do, and name that in the top `ponytail:` comment.
- Map the theme so the page colours carry through: set `--md-sys-color-primary: var(--accent)`, `--md-sys-color-on-primary: var(--on-accent)`, `--md-sys-color-surface: var(--surface)`, `--md-sys-color-on-surface: var(--text)`, `--md-sys-color-on-surface-variant: var(--muted)`, `--md-sys-color-outline: var(--line)`, `--md-sys-color-surface-container-highest: var(--track)` and `--md-ref-typeface-plain` / `--md-ref-typeface-brand` to the system font stack, on `:root`.
- All other demo rules still apply. Entries that are not Material components stay one self-contained file with no library.
