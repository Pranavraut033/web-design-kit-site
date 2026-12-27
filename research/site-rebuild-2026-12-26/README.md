# The kit, run on its own website

> Only this file and `pitch.html` were copied here. The built pages, stills, first films and scripts named below are 21 MB and are in the separate copy where the work was done (branch `claude/site-rebuild-example-9155cc`, not committed). The devlog page shows both versions live, from copies in `examples/kit-site/`.

26 December 2026. The `marketing-website` skill (kit 0.5.0) was run in full mode on this repo's own site, to have an honest before and after. One agent did the work, on Claude Opus 5.6. The owner has approved the switch and the bakery app, not yet the rest. Nothing is published.

## What is here

| Path | What it is |
|---|---|
| `before/`, `after/` | The built pages, with their own CSS and JS. Demos, fonts and `vendor` are links into this repo, so serve the repo root, not this folder. |
| `before-shots/`, `after-shots/` | Stills and films at 1280x800 and 390x844, same steps for both. |
| `film.mjs` | Makes the stills and films. |
| `use-test.mjs` | Uses the rebuilt page like a visitor and reports what fails. |
| `pitch.html` | Four ideas as live sketches. Numbers 2 and 4 were built. |

## The steps in the films

Load and wait. Scroll down, then back up. Type "button that fills while you hold it" in the search box. Hold the button in the first match, "Hold to confirm", until it fires. That also sets off one of the page's hidden jokes, the bin.

```bash
node film.mjs http://127.0.0.1:<port>/index.html <out folder> desktop
```

Use `phone` for the small size. The red ring in the films is the pointer, drawn by the script.

## The idea

The page's job: get visitors to install the kit and try the interactions.

The old page said the kit stops generic UI, and showed pictures of it. The new first screen lets you use it: one small app and a brass switch between "Generic" and "With the kit". Both sides work and share the same orders. The switch holds back, then snaps over by itself.

It came from asking for memories of a real place, a board of handles and switches in an old ironmonger's shop, where people try things before they buy. An agent played the ironmonger and was told nothing about the product, so these are invented memories, not an interview. From the same place: a sheet's number plate turns from dull to bright brass once you have used its demo.

Kept: the existing blue, fonts, icon, share image, owner's sentences, sponsor button, legal links, all 219 demos and all 8 hidden jokes.

Reference sites were starter samples from the kit, not the owner's picks: anime.js (the product runs on the first screen) and Loopsii (short, plain headline). Ideas only, nothing copied. A third, Floema, showed only its cookie banner.

## What the judges said

Two new Claude Opus agents used both versions in a real browser, at both sizes, with mouse, touch, some keyboard and reduced motion. They were told to read no source. The versions were called Oak (before) and Elm (after), and each judge opened them in a different order. Both guessed that Elm was the newer one, because it looks like Oak with more added, so this was not fully blind.

| | Judge 1 | Judge 2 |
|---|---|---|
| Prefers | After, clearly | After, clearly |
| On a phone | After, slightly to clearly | After, slightly to clearly |
| Clearer to a stranger | After | After, slightly |
| Clearer how to install | After | After |
| Looks more like a team made it | After | After |

Why: the switch lets you feel the claim instead of reading it, and the install sentence is visible. What they liked better in the old page: the install box and the gallery are closer to the top (about 1,080px down against 1,640px). Below the install box they found the two nearly the same.

**Faults they found in the new page**

| Fault | Now |
|---|---|
| The worst one: the first press on a demo made a new line appear above it. The button moved 36px away from the pointer and the hold was cancelled | Fixed, the line is there from the start |
| The ring around the search box was almost invisible | Fixed |
| Removing all orders on the good side left a blank box | Fixed, it says so |
| With reduced motion the caption still said "It fades" | Fixed |
| Phone: the Remove buttons touched the prices, "With the kit" broke over two lines | Fixed |
| The note about "the counts" came before any count | Reworded |
| Phone: an empty blue gap under the small app | Left. It keeps the page still when the list grows |
| The switch starts on the good side, and the counts are only on the other | Left, the owner is fine with the switch |
| "Who does what" is 15 bare words, and the page says 18 skills | Left, for the owner |
| Generic side, desktop: Save, then add an order, pushes the buttons below the fold | Left. That side is meant to be bad |

**Faults they found in the old page:** the proof is cut off by the bottom of the first screen, nothing there can be tried, and on a phone the search hint is cut short and the facts box wraps badly.

**Faults in both:** Enter in the search box scrolled past the title of the first match (fixed in the new page). Finishing the hold throws the whole page in a bin, which can alarm people. Searching "swipe actions" does not list the exact name first. Choosing a group from the install box changes the tab but does not scroll to it. The page is very long on a phone.

The films, stills and pages in `after/` were made after these fixes. The judges did not see the fixed page.

## Speed

One machine, local server, 390x844, processor slowed four times, three runs each. Treat it as "about the same, 26 KB heavier", not as a score.

| | Before | After |
|---|---|---|
| Largest paint | 160, 136, 136 ms | 164, 140, 140 ms |
| Layout shift | 0 | 0 |
| Long tasks | 1511, 1427, 1381 ms | 1307, 1542, 1252 ms |
| Requests | 10 | 10 |
| Size | 780 KB | 806 KB |

## Limits

- Checked in desktop Chrome only, with an emulated phone. No real phone, Safari, Firefox or screen reader.
- The judges are AI agents, not customers. Two is a small number. Nothing here shows that more people install the kit.
- The full accessibility, search and privacy passes were not run. Contrast, Tab order, target size, reduced motion, storage and outside requests were checked by script.
- Two of the eight hidden jokes (wheel picker and edit mode) were set off from the test script, not by hand.
- The app in the first screen is made up. Its counts are real and come from `research/interaction-count-2026-12-26`.

## Words for the owner to approve

No existing sentence was rewritten.

| Before | After |
|---|---|
| nothing | Switch labels "Generic" and "With the kit" |
| nothing | The captions beside the switch, and the sample app's own words |
| nothing | "The bakery is made up. The counts on the generic side are real, from nine apps that agents built." |
| nothing | "You have tried 0 of 219. Each one you try gets a bright number plate." |
| Job names only on the About page | The 15 job names also on the home page, under "Who does what" |
| "Web Design Kit" in the small facts row | Left out, the name is in the bar above |
| "Paste this into your coding agent..." inside a fold | Same sentence, always visible |

## Settled

- 27 December: the owner said the switch is fine. It stays as built and starts on "With the kit". Ideas 1 and 3 in `pitch.html` stay sketches.
- 27 December: the owner saw the full list of new words and had two captions changed: "Same app, two ways." (was "Same app, same words.") and "The generic way." (was "Without the kit."). The films were made again after that.
- 27 December: the owner found the example nice but "a little nerdy". The small app went from a ledger (fixed-width numbers, prices, a running total, cold blue-grey) to a bakery list (drawn breads, customer names, warm colours), and the captions now talk like a person. The judges saw the earlier version. The owner tried the new one: "Feels right".

## Open for the owner

- Should the 15 jobs on the home page get their short descriptions from the About page? Clearer, but longer.
- The share image still shows the old look.
- The counts name the research, but do not link to it, as it is not on GitHub yet.
- A display font, or a sound for the switch, would need a download. Neither was added.
- The home page comparison is also being changed in another branch, so `site/template.html`, `site/site.css` and `tools/build_index.py` will conflict.
