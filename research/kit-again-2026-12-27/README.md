# The three older examples, made again with the current kit

27 December 2026. Pagewell, Stackpilot and Evenly, their prices and their data are made up. The pages are in `examples/<name>/after/`.
The pages without the kit are unchanged, from `research/skill-test-2026-12-25/round-2/` (1x, 2y, 3x).

| | Without the kit | With the kit |
|---|---|---|
| Model | Claude Sonnet 5.6 | Claude Sonnet 5.6 |
| Prompt, file and font rules | The same | The same |
| Agents per page | One | Three: one who only remembers a real place (`memories.md`), one who sketches and builds, one who uses the page and repairs it |
| Skills | None | Pagewell and Stackpilot: `marketing-website` steps 1 to 7 and 12. Evenly, an app screen: `look-outside`, `brand-first-design`, `ui-builder`, `ui-interactions`. All: `fix-the-feel` |
| Runs | One | One. Decided beforehand |

The people who remember were chosen by the session in charge, not by the builder. The builders were told to keep open questions
off the page. The sketches are in the `*-sketches` folders. They load fonts from Google and are not published.

## What the judges said

One Claude Opus 5.6 judge per product used three unlabelled pages: without the kit, the earlier kit (round 3) and the current kit.

| | 1 | 2 | 3 | Understood soonest | Most machine-made |
|---|---|---|---|---|---|
| Cloud bill | Current kit | Earlier kit | Without | Without, by a hair | Without |
| Book club | Earlier kit | Current kit | Without | Earlier kit | Without |
| Habits | Earlier kit | Current kit | Without | Without, slightly | Without |

Every gap was "slightly".

Faults found in the new pages:

- **Cloud bill:** the disc needs decoding and looks draggable but is not; the header covers the top of the big "29" at the very end; a yellow band behind the text looks accidental.
- **Book club:** the three nights are months apart; "Settled" appears with 4 of 6 able to come; the curtain, sun and candle do not react; the lower half is ordinary.
- **Habits:** a swipe up from an empty square ticked the habit and did not scroll (serious); past days cannot be corrected and habits cannot be added; after rubbing out by keyboard, Tab does not go to Undo.

## Changed afterwards

- **Habits:** a finger moving mostly up or down on a square now scrolls. A slanted or sideways stroke still draws, and a tap still ticks.
- **Cloud bill:** the trial button led to an address that does not exist. It now opens `start.html`, which says this is only an example.
- **Habits:** the licence file of its font was added.
- **The pages without the kit** are untouched in the repository. The published copies load the same fonts from `fonts/examples/` and not from Google.

`fix-the-feel` had missed the swipe. It now has a rule for it, tested by `tests/fix-the-feel/finger-scroll.test.mjs`.

## Limits

One judge per product, of the same family as the builders. The kit's pages took far more work. Desktop Chrome with simulated touch only.
