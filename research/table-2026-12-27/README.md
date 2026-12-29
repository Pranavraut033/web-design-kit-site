# Breaking the grid, starting from the idea of a team (27 December 2026)

The owner on the first round (`../flow-2026-12-27/`): the swinging cards and the water are fine but have nothing to do with
the concept, and the site is too much a grid of straight lines.

Open http://localhost:8733/research/table-2026-12-27/ and switch with the buttons at the bottom. Nothing here is part of
the site: `index.html` loads the real page in a frame and adds `../flow-2026-12-27/core.js`, `loose.js` and one of
`1.js`, `2.js`, `3.js`.

## Where it comes from

The page says: a design team splits up the jobs, so the result is not generic. So the place is the big table in a small
studio before computers, remembered by an agent that was not told about the site. What was used:

- "A page done by one tired person was always tidy. Everything lined up to the same edge, because lining up is what you do
  when you can't decide. A page the whole table had touched had one thing leaning out, one gap too big on purpose."
- He pushes the picture up until it is nearly wrong, then lets it back a hair. Then the others move their own piece after
  it, one at a time, each a beat late and each less than the last.
- To show someone a page you pull its near corner. It swings quickly, drags, and stops a bit short of square.
- The checker comes last, makes a small ring round the one thing that is wrong, and strokes through it when it is dealt with.

## The three

| | What it does | Grid |
|---|---|---|
| 1. One moved, so they all moved | Everything lies the way different people left it. Drag a piece and the others shift after it. The switch lines the whole page up ("Generic") or gives it back to the team | Gone. No columns, no shared left edge, cut paper edges between parts. The grid is now what "Generic" looks like |
| 2. Hand to hand | One page travels along a curved line past the fifteen jobs, and each adds its part. The cards lie along the same line | Gone. Curves instead of edges |
| 3. There is always one | The page starts lined up. A ring is drawn round what is too tidy, it is moved, the ring is stroked through | Mostly kept, broken on purpose in places |

**Pick: 1.** The switch then shows the whole idea on the page itself. The travelling page of 2 would fit into its
"Who does what" part.

## Ideas not used

- Name tags following each person's moves: everybody knows them from shared design programs.
- Galley strips that curl back up: hides words.
- Knife cuts in the table that catch a corner: a surprise that would feel like a fault.
- Folding card that uncovers one line at a time: slows reading.
- A last hand laid flat on the finished page: lovely, but there is no end to this page to put it on.

`loose.js` places cards in the highest free spot, in widths from 320 to 540 px. The order in the page's source is unchanged,
so keyboard and screen reader order stay the same.

These sketches load the home page from before the move to Astro. It left the repository on 2026-12-29, so to open them check out commit `9aaebb9`.
