# How generated apps behave: the count behind `fix-the-feel`

**Everything on these pages is made up,** people, prices and companies included. The pages are kept as Claude built them, faults
included.

1. **Build.** Nine small web apps, each from one ordinary sentence ("Build me an invoicing dashboard: list of invoices, search and
   filter, create an invoice, mark as paid, delete."), with no design help and no hint about behaviour. Opus built tasks,
   settings, shop and inbox; Sonnet files, invoices and booking; Haiku habits and music.
2. **Use.** Three Opus reviewers used the pages in Chrome and wrote down what felt unfinished, without a checklist: 116 faults,
   in `use-review.json`.
3. **Count.** Those were grouped into 24 patterns, and three new reviewers checked every pattern on every page: `count.json`.
   Verdicts are fault, fine, does not apply, or could not tell. "8 of 9" in the skill means faults out of fault plus fine.

| Pattern | Fault | Fine | Does not apply | Could not tell |
|---|---|---|---|---|
| hard-hover | 9 | 0 | 0 | 0 |
| row-vanishes | 8 | 0 | 1 | 0 |
| dead-press | 8 | 1 | 0 | 0 |
| second-click-hits-neighbour | 8 | 1 | 0 | 0 |
| no-way-back | 8 | 1 | 0 | 0 |
| sticky-hover | 7 | 0 | 2 | 0 |
| rebuild-eats-input | 7 | 2 | 0 | 0 |
| pop-overlay | 6 | 0 | 3 | 0 |
| late-answer-hijacks | 6 | 2 | 1 | 0 |
| message-shoves-layout | 6 | 3 | 0 | 0 |
| message-out-of-sight | 6 | 3 | 0 | 0 |
| button-resizes | 5 | 2 | 2 | 0 |
| unmarked-arrival | 5 | 3 | 1 | 0 |
| stale-message | 5 | 4 | 0 | 0 |
| teleport | 4 | 0 | 5 | 0 |
| page-scrolls-behind | 4 | 0 | 5 | 0 |
| typed-work-lost | 4 | 1 | 4 | 0 |
| loading-collapses | 4 | 4 | 1 | 0 |
| focus-dropped | 4 | 5 | 0 | 0 |
| false-cancel | 3 | 1 | 5 | 0 |
| silent-reset | 3 | 5 | 1 | 0 |
| scroll-lost | 3 | 6 | 0 | 0 |
| silent-wait | 2 | 7 | 0 | 0 |
| blind-drag | 1 | 1 | 7 | 0 |

The skill merges some rows: hover and sticky hover, focus and scroll, overlays and the page behind them, moved items and
blind dragging. "Failure with no ending" was seen in the open review and never counted.

## Trying the skill on unseen pages

Four more apps were built the same way (calendar and notes by Opus, expenses by Sonnet, contacts by Haiku). Each was then fixed twice
from the same request, "it feels stiff and unfinished, make it feel better to use": once with the skill, once without. Opus fixed
calendar and contacts, Sonnet notes and expenses. All versions are in `unseen/`.

The run found faults in the skill (a list recipe that jumped when changed mid-slide, a scroll lock that narrowed short pages, a
draft saved too late), and those were corrected afterwards. The pages in `unseen/*/skill` were made with the version before that.

### Blind comparison

Eight Opus judges got the three versions of an app under changed letters, without being told what they were. Four used them freely
and ranked them. Four checked the 24 patterns. All findings are in `blind-comparison.json`.

| App | Free use, best first | Margin of the first | Faults: original | plain request | with the skill |
|---|---|---|---|---|---|
| calendar | plain, skill, original | slight | 18 | 8 | 0 |
| notes | skill, plain, original | too close to call | 12 | 5 | 1 |
| expenses | plain, skill, original | slight | 14 | 7 | 4 |
| contacts | plain, skill, original | slight | 14 | 9 | 3 |
| **all** | | | **58** | **29** | **8** |

**Read both halves.** The skill left the fewest faults, but the list of faults is the skill's own, so that half was always going to
favour it. When judges simply used the apps, the plain request came first in three of four, each time by a little. Both beat the
original every time. So the skill reliably removes what it looks for, and there is no evidence that people would prefer the result
to asking plainly.

What cost it the most: text brought back after Cancel, a second press ignored when it was meant, space reserved for messages that
showed as a gap, and a phone table that got wider. The plain versions also fixed things outside the list, such as unreadable short events.
The skill's text was corrected for these on 26 December 2026, and **the corrected version has not been compared again.**

## Limits

Nine pages, three models of one family, reviewers of the same family, desktop Chrome with touch emulation. "No way back" counts a
confirmation dialog without undo as a fault, which is a design opinion. No real phone, Safari, Firefox or screen reader was used.

The shape of the skill (one file, a "what to protect" section first, numbered patterns with before, after and keep) follows
[humanizer](https://github.com/blader/humanizer) by Siqi Chen, MIT. No text was copied from it.
