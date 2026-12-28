# The always-on page: pages made with and without it

The page was named Manbun after this test. 28 December 2026. Three ordinary requests that never mention design (`build-one.sh`), each built twice with
`hooks/always-on.md` loaded and twice without. Both sides had the same skills installed and the same model, Claude Sonnet 5.6.
The makers could not open a browser. One Claude Opus 5.6 judge per request used the four unlabelled pages (`verdicts.json`, letters in `key.json`).

| Six pages each | Without | With |
|---|---|---|
| Cream background | 6 | 0 |
| "Looks made for this", out of 5, average | 1.8 | 3.8 |
| Easy to use, out of 5, average | 3.3 | 3.7 |
| Statements nobody had given, such as opening hours | 28 | 10 |
| Serious faults | 8 | 2 |
| Annoying / minor faults | 14 / 16 | 10 / 20 |
| Opened `marketing-website` for the shop site | 0 of 2 | 2 of 2 |
| Time and cost per page, average | 33 s, $0.14 | 53 s, $0.19 |

Best page in all three requests: one made with it. Second place: with it twice, without it once.
The two serious faults with it: a language button that blanked the whole page, and a form that stayed on screen after sign-up.

## Changed afterwards

Rules added for both faults, for guesses hidden in code comments, and for hard offset shadows. Six new pages made with the changed
version (`sheet-new.png`) had no cream background and no invented opening hours, and neither serious fault came back. They were
checked by script and by eye, not by the judges. `marketing-website` was opened in one of two. One headline touches the edge of the window.

## Limits

Small sample, one model for building, judges from the same family, desktop Chrome only. The rules name a cream background, so its
absence shows that the page is read, not that the design is good.
