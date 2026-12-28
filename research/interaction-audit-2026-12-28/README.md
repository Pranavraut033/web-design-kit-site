# Auditing microinteractions: read the code, look, or both?

28 December 2026. Test for the owner's question about an auditor skill, made while the skill was still called `fix-the-feel`. The pages, people and
products are made up. `pages/A`, `B` and `C` are copies from `research/skill-test-2026-12-25/round-2` (3y, 3x, 2x) with faults added on purpose:
never use them as examples of good work.

## The test

1. **Answer key.** One Opus agent per page used the page and read its code, wrote down the real faults, then added 6 planted faults and 3
   decoys (things that look wrong and are fine). Each item was proved by driving the page. 51 faults (33 real, 18 planted), 9 decoys: `keys/`.
2. **Audits.** Twelve fresh Opus agents, one page and one method each, no sight of the key. All read `fix-the-feel/SKILL.md` first: `reports/`.
3. **Scoring.** One other Opus agent per page compared the four reports with the key, with evidence and method removed, and drove the page
   for every claim that was not in the key: `scores/`.

| Method | Page A | Page B | Page C |
|---|---|---|---|
| Code only | M | H | T |
| Still pictures only | K | N | J |
| Recording only (frames and `--track`), no code | R | Q | G |
| Code first, then driving | P | L | S |

## Result

| | Code only | Stills only | Recording only | Code, then driving |
|---|---|---|---|---|
| Key faults found, of 51 | 43 | 25 | 34 | 42 |
| of the 17 that matter most | 17 | 12 | 15 | 17 |
| of the 33 real ones | 25 | 13 | 20 | 24 |
| of the 18 planted ones | 18 | 12 | 14 | 18 |
| True faults not in the key (15 in all) | 4 | 7 | 7 | 4 |
| Wrong claims, decoys reported | 0 | 0 | 0 | 0 |
| Tokens per page, thousands | 83 to 98 | 105 to 179 | 178 to 240 | 99 to 120 |
| Minutes per page | 1.3 to 2 | 5 to 17 | 6 to 14 | 3.5 to 5.5 |

What it says:

- **Reading code sees more motion than expected.** On these pages it found every important fault, also ones that only exist over time.
- **Driving after reading added proof, not finds.** It found nothing in the key that code alone had missed. It did turn "should" into
  numbers: L measured the row at 47.8 px, then 75.5 px in the next frame.
- **Using the page without having read the code finds other things.** 11 of the 15 faults missing from the key were missed by code only:
  the Add button pushed out of view, a table that jumps, headlines on top of each other while the page opens, typing lost after a double click.
  Whoever knows the code looks where the code points.
- **Stills miss half,** mostly movement, second clicks and slow or missing transitions.
- Nobody found A7, A12, B7, B8, C6, C10 or C13. All seven are of low or medium weight, and several need an odd
  act: an arrow key in the first row, a press on the very edge, a page left open past midnight. Every method leaves something.
- **Best pair on paper:** code plus an independent recording, 44 of 51 and 9 of the 15 others. That pair was added up from two reports, not
  run as one audit.

Correction to the starting idea ("code finds the candidates, driving proves them"): use it first, without reading; then read; then prove.

## Three small tools, tried

- `tools/press.mjs` presses one of each kind of control and samples its look on every frame. On the nine pages of
  `research/interaction-count-2026-12-26` it agreed with the hand count for all nine, on "dead press" and on hover without easing: 262
  controls, 55 kinds, 39 seconds, no model tokens (`scores/press-nine-pages.json`). On pages A, B and C it caught the three faults of this sort.
  Weak points: it saw first screens only, no dialogs; sorting by colour split one calendar into 10 kinds; its "none" also covers text links, which is fine.
- `tools/map.mjs` follows links and counts kinds of control over a whole site. A bakery trial: 9 addresses, 154 controls, 14 kinds, 15 s. This
  project's own site: 12 of 234 addresses, 1,140 controls, 66 kinds, 56 s. It counted one screen several times when only the part after
  `?` differed: the real tool must join those. It reads links only, so screens behind buttons or a sign-in are missed.
- `tools/stills.mjs` made the still pictures: one shot 300 ms after each step.

## Phone app recording: tried and failed

`simctl io ... recordVideo` exists, and Android has `adb shell screenrecord`. Two tries with a throwaway iPhone simulator gave no usable film: the first
recorder ignored the stop signal, the second simulator did not start in 80 seconds while the disk was full. Both simulators were deleted. So:
**not proven here.** Neither tool taps; tapping needs the project's own UI tests or a person.

## Limits

- Three small pages (about 17 to 32 KB of hand-written code), one run per method, one family of models as maker, auditor and judge. One or two
  finds either way is luck: 43 against 42 is a tie.
- **The key favours code.** Its makers read the code. The 15 extra faults show the same bias from the other side.
- **A large app was not tested.** There, code is spread over many files and libraries, and reading all of it is not possible. Expect code-only to
  do worse; by how much is unknown. Nor was a flow or a whole app audited, only the map and the press check.
- Q briefly saw part of L's command line in a process list. The saved files of the picture and recording auditors contain no reading of the
  page's code; their commands were not checked further.
- Chrome on one Mac, phone emulated. No real phone, Safari or Firefox. Cheaper models were not tried.

## Overlap

| Part of an audit | Already in `fix-the-feel` | In `ui-interactions` | Missing |
|---|---|---|---|
| What counts as a fault | 21 patterns, device guides, app checks | ten motion rules | "too much motion" as a fault of its own |
| How to look | use before reading, `record.mjs`, `--track` | - | press check per kind of control, map of screens |
| Review without changing | one table row: "Change nothing" | - | ranked report, proof per finding, leave alone, not checked |
| Size | page, screen, component | one screen | flow, whole app, what was skipped |
| What to use instead | a demo id per pattern | the 219 entries and numbers | numbers next to each finding |
| Adding something new to a flat screen | no | step 1, three to five proposals | - |

Of the 51 faults, the auditors who had read only this skill found up to 43. A second skill would need the same patterns, guides and recorder.

## What was proposed (built on 29 December 2026 as `skills/auditor`)

- `skills/fix-the-feel/references/audit.md`: the three sizes, order of work, report form. Loaded only for a review.
- `skills/fix-the-feel/scripts/press.mjs` and a map script, from the drafts here, with tests in `tests/fix-the-feel/`.
- `SKILL.md`: two lines near the top that point to `audit.md`; the body is already about 5,500 tokens, so nothing longer goes in. Its description has 78 characters left:
  words such as "audit", "flow" and "whole app" must replace others.
- One line each in `ui-interactions` step 1, `commands/manbun.md` and `hooks/always-on.md`. The count of 18 skills stays.
- Then a test on a larger real app before anyone claims it works on one.

## Two trials of the finished skill, 29 December 2026

Fresh Opus agents, one run each, before the last script fixes. Reports as the user would get them: `trials/`.

| Job | Findings | Proof | Tokens | Time |
|---|---|---|---|---|
| One page: a notes app | 9, 4 small ones left out | all measured | 135,000 | 5 min |
| Whole app: a bakery site of 5 pages | 10, 2 left out | all measured | 152,000 | 7 min |

Nobody else checked these findings, and there is no key, so what they missed is unknown. Both agents read some code before using the page,
against the guide: one opened the markup, the other had to check that a form sends nothing. The guide now allows that one look.
They also found faults in the scripts, fixed since and covered by tests: `press.mjs` could miss a one-step hover on a busy computer, skipped hidden
radio buttons and misjudged list rows; `record.mjs` covered the picture with its caption and lost everything when a step failed.
`tools/press.mjs` and `tools/map.mjs` here are the first drafts; the real one is `skills/auditor/scripts/press.mjs`.
A bakery of five pages is small. A large app has still not been tried.
