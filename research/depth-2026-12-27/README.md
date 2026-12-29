# Round 3: depth, light and curves (2026-12-27)

Sketches on the real home page. Nothing here is part of the site. Open `index.html#1`, `#2` or `#3` on the local server; `#0` is the page today.

Asked for after round 2 was turned down: no sliding along straight lines; sine and exponential curves, 3D, glow, light and fog.
All three say "many people make what one cannot". The switch is one worker against the team.

| | What it is | Weak spots |
|---|---|---|
| 1 The whole crew has a lamp | A stage. Fifteen lamps warm up over 3D interface parts | Heaviest to draw; cards often three across |
| 2 Fifteen strands | Fifteen strands twist into one rope that runs through the page | Brown, not the site's blue; longest page |
| 3 Everyone pull | Fifteen people lift a flat check into a lit dome | Dome partly dark behind the hero words; people hidden for a moment late in the jobs |

Pick: 3. It shows people doing the work, "Generic" is literally a flat grid, and it keeps the site's blue.

`space.js` holds the shared WebGL2 and card code, `BRIEF.md` the builders' brief. Each sketch was built, reviewed from recordings by someone else, then fixed.

Known faults in `space.js`, each worked around inside the sketches (fix before any reuse):
- `Arc.lay` limits the swing on one side only, so neighbouring cards can overlap.
- `Arc.place` snaps a card flat in one step on focus, and uses one lens for the whole list, so far cards sit too high.
- `World.set` sends any list of 16 numbers as a matrix.

Measured in Chrome on an M1 Pro: median 16.7 ms a frame in all three, desktop and phone size.
Not checked: a real phone, Safari, Firefox, a slow computer, a screen reader.

These sketches load the home page from before the move to Astro. It left the repository on 2026-12-29, so to open them check out commit `9aaebb9`.
