# Brief for the third round (27 December 2026)

Site: a showcase for Web Design Kit. Headline: "Stop your agent from making generic UI." The kit gives a coding agent the
jobs a design team would split up (Brief, Idea, Look, Words, Pictures, Build, Tidy, Motion, Feel, Access, Speed, Found,
Privacy, Check, Launch: the fifteen in `.jobs ol`), plus 219 live interaction demos in cards. The owner's goal in his words:
"stop your agent from producing generic ui and build that feel more like build by a team".

## What the owner has said (keep to all of it)

- Latest, about round two (tilted paper, a winding line, red rings): "none, your just move around the element in a liner axis.
  we expont and curves like sinefunction and also maybe we caan use 3d elements to give glow lighting and fog and so on".
  So: motion on curves (sine, cosine, exponential), real 3D depth, glow, lighting, fog. A thing sliding from A to B, or a flat
  tilt, is what he rejected.
- Round one (cards swinging in a draught, water): fine, "but they're not related to the concept", and the site is "too
  grid-like, with everything in a grid and straight lines".
- "the site still too rigid and there is no fluidity or motion". "the animation in hero is sloppy and jittery" (an old
  hero). "the hero looks like one huge card" (rejected). A flip book felt forced (removed).
- Other people's sites are inspiration only, never a source. Ideas come from the real world. No paid or outside services.
- Judge motion from recordings read frame by frame, not from one screenshot.

## Hard rules

- Plain WebGL2 and CSS. No library, no download, no request to another host, nothing stored in the browser.
- Do not edit anything outside your own file `N.js`. `space.js`, `index.html`, the site and `../flow-2026-12-27/` are shared:
  if one has a bug that blocks you, work around it in your file and report it. Commit nothing. Start no server (it already runs).
- All words, links, prices and buttons stay ordinary page text in the page's own order. The scene is `aria-hidden`.
- Text stays readable at the brightest moment: 4.5:1, or 3:1 for large text. Shade the ground under text; keep bright parts away.
- A card that is being used lies flat and still (Arc does this). Never move what a hand is about to press.
- The hero must show headline, lede, both buttons, the lever and the bakery app within 1280x860. Hero controls keep working.
- Scrolling stays the visitor's own: no hijack, no snapping. Phone (390 px): no sideways overflow, a finger can scroll.
- Reduced motion: `calm.matches` is true, World draws single still frames; the page must still look finished.
- WebGL missing: `World.failed` is true and World.start does nothing; the page must be readable on a dark ground.
- 60 frames a second on this M1 Pro at 1280x860 without World lowering its picture scale (it prints the scale; keep it at 1).
  That is about 8 ms of drawing. Prefer meshes plus analytic fog and light; keep any ray marching short and dithered.
- Nothing gets a name tag, a cursor with a name, particles for their own sake, a purple gradient, or generic floating spheres.

## The base (read `space.js` fully first)

`index.html#N` loads the real `/index.html` in a frame and adds `../flow-2026-12-27/core.js`, `space.js`, `N.js` as classic scripts.
- `World.start({ step(d,t), glow, cut, expo, scale }, s => {...draw into the bound HDR target...})`; `s` = `{t,w,h,aspect,scroll,pointer}`,
  scroll in screens. Output linear light; bright values above `cut` glow. Helpers: `program, set, tex, target, into, quad, M.lens/look/mul`.
  Physics belongs in `step` (fixed 120 Hz).
- `Arc.start({ wave, length, swing, sink, turn, fog })` places the cards on a sine and carries them on curves through fog as you scroll.
- The page behind is dark in both colour schemes now, so page text outside cards (`.compare`, `.galleryhead`, `.label`, `#eggs`,
  `#tried`, `.support`, `.foot`, `.finder`) needs light ink from your CSS, and section backgrounds (`.board`, `.hero`, `.install`, `.finder`)
  need to let the scene through where that helps. Cards and the app keep their own light ground. Top bar and tab row stay solid enough to read.
- The lever: `#bench` has class `plain` when it stands at "Generic". It swings there by itself once after 3.5 s if untouched. If nobody
  touched it, put it back with `bench.querySelector('[data-side="1"]').click()` once the bench has left the screen, so the rest of
  the page is seen with the kit. When the visitor chose Generic, keep it: the scene must show what one person alone gives.
- Brand: blue #174A7E family, brass #F0C25A for "press me", Bricolage Grotesque (`var(--sans)`), IBM Plex Mono. Other colours may come
  from the scene's own light, chosen with care.

## The page must stop being a grid

Not only a picture behind the old layout. Headline, lede, app, compare, install, the fifteen jobs and the gallery each need a place
of their own that follows the scene's curves, with varied size and depth. Section edges are not flat lines. Headings may bend along a
sine by placing words or letters (keep the text readable to a screen reader). The fifteen jobs must be part of the scene's story, not a list
with a line under each.

## Curves, in numbers

- Anything that swells, warms, cools, settles or fades: exponential, `1 - exp(-t/tau)`, with a different tau up and down.
- Anything that sways or travels: sums of two or three sines whose lengths do not divide evenly.
- Paths: position from sine and cosine of the scroll, so that things swing round, come nearer and recede.
- Fog: `1 - exp(-(d*k)^2)`. Light falls off with distance; warm near, blue and dim far.

## Recording tool

`node /private/tmp/claude-501/s/697270985366/scratchpad/look.mjs N <prefix> '<steps json>' [--size 390x844 --touch] [--reduced] [--dark] [--noweb]`
Usage is in its first lines. Each run must end within a minute; use a separate prefix in the scratchpad folder. Read the strips as images.
Other builders share the graphics chip, so a single slow frame in a run is not proof; a median above 17 ms is.
