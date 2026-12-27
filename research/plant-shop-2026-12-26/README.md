# The plant shop, with and without the kit

The home page's before and after. The shop, the prices and the care figures are made up.

**The prompt, the same for both:** "Make me a website for Windowsill, a small shop that sells houseplants by post. People should
find a plant that will live in their home, and order it." Both also got the same rules: one file, no libraries, images or outside
requests, no invented customers, a demonstration order only.

| | `examples/plant-shop/before/` | `examples/plant-shop/after/` |
|---|---|---|
| Model | Claude Opus 5.6 | Claude Opus 5.6 |
| Set-up | Empty folder, no skills, plugins or notes; tools to read and write files | The kit's skills from this repository, steps 1 to 7 and 12 of `marketing-website` |
| Extra help | None. It said itself that it had not seen the page in a browser | Began from the sketch `look-outside` had recommended (`research/look-outside-2026-12-26/plant-shop.html`), reused its drawing code, and used and filmed its own page before finishing |
| Built | Once | Once |

Neither page was edited afterwards. The published copies get a line saying they are examples, and remember nothing in the browser.

## What the judges said

Two Claude Opus judges used both pages, called P and Q, without being told which was which. All of it is in `verdicts.json`.

- **Preferred:** the kit's page, twice, both times "slightly".
- **Clearer at first sight:** the page without the kit, twice.
- **Looks more like other machine-made pages:** the page without the kit, twice.
- **Remembered:** the fern dying and the lily getting up again; from the other page, the window changing with the direction it faces.
- **Against the kit's page:** it asks about watering first and about light only further down, and shows no plant sizes.
- **Against the other page:** the Remove button in the box is visibly broken, there is no undo, and the main button is cut off at 1280 x 800.

## The first try, not counted

The first page without the kit was built inside this project (`first-try-without-the-kit.html`). That agent was shown the list of
installed skills, including the description of `look-outside`, and the owner's request for a before and after. It was also told to
film its page and fix it. So it was not a plain request. Two judges preferred the kit's page to it as well, slightly.
The rule for the second try was set before it ran: one run, used whatever it looked like.

## Limits

One product, one page each, two judges of the same kind of model as the builders. The kit's page took far more work. Tried only in
desktop Chrome with simulated touch.
