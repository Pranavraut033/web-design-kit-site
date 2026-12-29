# Making the home page less stiff (27 December 2026)

Three sketches that run on the real home page. Open http://localhost:8733/research/flow-2026-12-27/ and switch with
the buttons at the bottom ("Now" is the page as it is). Nothing here is part of the site: `index.html` loads the real
page in a frame and adds `core.js` plus one of `1.js`, `2.js`, `3.js`.

## What was stiff

Seen by recording the page and reading the frames:

- Scrolling moves everything as one board. Nothing is late, nothing gives.
- Changing the group swaps every card within one frame.
- Outside the first screen, almost nothing answers the mouse until you are inside a demo.

## The three

| | Memory | What moves |
|---|---|---|
| 1. Someone opened the door | Print workshop: the door opens, the nearest sheet lifts, the lift goes down the line. Dry sheets swing in behind someone walking past. Low winter sun through the window | Cards hang from pegs and swing with scrolling, a passing mouse and a rare gust. A new group is hung one by one. Window light with the sheets' shadows in the first screen |
| 2. Put your hand in the water | River ferry: step into one moored boat and the others nod in turn. The net of light under the stage tears and knits again. A rope takes up its slack first | The blue is water that answers mouse, lever and scroll. Cards follow the scroll late, column by column. Pressing one makes its neighbours nod |
| 3. Let it ride down on the air | Laying a sheet of paper: near edge first, the rest floats and slides a hair to the right | Each card is laid down once when you reach it, and again when you pick a group. The rest stays still |

All three share the marker behind the chosen group, which is pulled across: front first, back after.

**Pick: 1.** It is the only one where scrolling, the mouse and changing the group all have the same cause, and it does that
on the whole card wall, not only on the blue. 2 is the most striking first screen but the heaviest. 3 is the safe one.
The water of 2 could replace the window light of 1 later.

## Ideas not used

- A dip worn into the table that a pencil always rolls into: nice for one object, does nothing for a page.
- A press wheel that coasts and comes back an inch: a gadget, and scrolling must stay the visitor's own.
- A wet patch drying from the edge: too slow to notice.
- Reeds that show a gust before it arrives: good, but needs scenery the page does not have.
- A bell cord swinging in a shrinking circle: one more thing to look at, not flow.
- Fog closing behind you: hides words.
- A stick in the current as a gauge: a progress bar in costume.
- Sheets gliding to their new place on a group change (built, then removed): the browser froze for a quarter second and
  showed old and new cards on top of each other.

## Checked (Chrome on this Mac, 1280 x 800 and a 390 px touch emulation)

- Recorded and read as frames: first screen and lever, scroll and stop, mouse passing, group change.
- The card being pressed did not move. In 2 its neighbours moved up to 7 px, in 1 and 3 not visibly.
- Cards and the small app come back to rest. In 1 a gust passes every 8 to 15 seconds, and in 2 the app keeps bobbing
  by about a pixel.
- Search, ⌘K, Enter to the first match, group buttons and links to one card work. No page errors, no sideways
  overflow, no request to another host.
- Reduced motion: nothing in the cards or the small app moves, and the light and water are drawn once.
- Small text in the first screen against the brightest light: at least 4.5 : 1 in the frames measured. The brass headline
  is large text and stays above 3 : 1.
- Frames while scrolling the cards, each version alone, three runs: half took 17 ms or less, and so did 95 in 100, for all
  three and for the page as it is. The longest was 33 ms, which the page as it is also has. With several browsers running
  at once there were single frames of 200 to 480 ms.

## Not checked

A real phone, a slow computer, Safari and Firefox, a screen reader. The sketches are not tuned for slow machines.

These sketches load the home page from before the move to Astro. It left the repository on 2026-12-29, so to open them check out commit `9aaebb9`.
