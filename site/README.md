# The website

https://webdesignkit.pranavraut.dev, built with Astro, TypeScript and Tailwind. A static site: no server, no accounts, nothing stored in the browser.

## Work on it

Needs Node 22.23 or newer. All commands run in this folder.

| Command | What it does |
|---|---|
| `npm ci` | installs what is in `package-lock.json` |
| `npm run dev` | the site at http://localhost:4323, with the demos and examples |
| `npm run build` | checks the types, writes `dist/`, then looks for anything unfit to publish and fails if it finds some. Its three warnings about fonts are fine: they are copied in afterwards |
| `npm test` | uses the built site in Chrome, two files at a time, so build first. Needs Chrome and the Playwright copy in `~/.cache/gdpr-audit` |

**A new clone cannot build yet.** `imprint.html` and `impressum.html` hold a private address and are not in the repository.
Bring both into `src/legal/` by hand: only the words inside the page, without a head or a title. Git ignores them there.

### One change, from start to end

To change the line "Pickiest in the room.":

1. `npm run dev`, then open http://localhost:4323.
2. Find the words: `grep -rn "Pickiest" src`. They are in `src/components/Meet.astro`. Change them and save: the page shows it at once.
3. Look at the page wide, as narrow as a phone, and in dark and light.
4. `npm run build && npm test`. If a test looks for the old words, change them there too.
5. Publish, as described at the end.

## Where things are

- `src/pages/`: one file per page. `src/layouts/`: the frame around them. `src/components/`: repeated or large parts.
- `src/lib/settings.ts`: names, addresses, links. `examples.ts`: the live before-and-after pages. `seo.ts`: titles and descriptions.
- `src/lib/entries.ts`: reads the texts of the interactions and the group order from the plugin (`../kit`), the demos from `../demos/entries`, search words and brand colours.
- `src/lib/effects.ts`: the large effects on `/effects`, a list of folders in `../demos/scenes` with the words for visitors. To add one, add a line; its name and size are read from its `entry.md` in the plugin (`../kit/skills/ui-interactions/library/scenes/<id>/`). The build stops when a folder, a picture or a file that a demo loads is missing.
  `components/Effect.astro` is one of them on the page (`shape` says how it lies on a wide screen), `scripts/effects.ts` the view that "Open" shows: one frame at a time, taken away on closing. It knows from the classes `ready` and `flat` in the demo how far that is, and from a mark that `src/publish.ts` adds when a file did not arrive.
  `src/publish.ts` follows what each demo loads and publishes only that, the two pictures and the licences of the libraries. After a change in what a demo loads, start `npm run dev` again.
- `src/lib/looks.ts`: the demos on `/effects` that are made with a library, from the folders in `../demos/looks`. They are not counted among the large effects. `components/Look.astro` is one of them on the page, `src/looks/` holds a wide and a tall still picture of each (take them again when a demo changes).
  The library, `@paper-design/shaders`, comes from npm with an exact version; `../kit/scripts/libraries.json` says which one the kit last checked, so raise both together. `src/publish.ts` publishes it at `looks/lib/paper-shaders/` with its `LICENSE` and `NOTICE`, which Apache-2.0 asks for. It must not lie in a folder called `node_modules`: Cloudflare's upload leaves that out. The same file adds a small script to these demos that sets `ready` or `flat`, because they only show or hide their controls.
- `src/films/`: a wide and a tall film of each large effect, and its first picture, which stands there until the film plays. They are recordings of the demos, so record again when a demo changes: with `npm run dev` running, in an empty folder, `node <this folder>/tools/films/rec.mjs <id> <wide|tall>`, then `node <this folder>/tools/films/enc.mjs <id> <wide|tall> <quality, about 26>`; make the `.webp` from the `.png` it writes (`cwebp`). `tools/films/hands.mjs` says what the hand does. Needs ffmpeg.
- `src/styles/`: `tokens.css` holds Tailwind and every colour, size and curve; the dark and the generic look only swap them. An element's look at rest is in its classes.
  Colours that are not in `tokens.css`: the drawings in `Bench.astro` and `Lever.astro`, the light of each lamp (`scripts/lamps/lamps.ts`), and the banner on the example pages (`publish.ts`), because those pages do not load these styles.
  The other files hold what classes cannot say: states, drawn parts, print. Rules there stand outside Tailwind's layers, so they win over a class (except in an `@layer`).
  `site.css` is for every page, with `article.css` for the pages to read, the ticket and the footer; `stage.css` adds the dark stage of the home page and the gallery, `effects.css` belongs to `/effects`. The class `hover-tap:` is a hover that also stays after a tap.
- `src/scripts/`: behaviour. `site.ts` starts the page's own parts, `lamps/index.ts` starts the stage after it, and `shared.ts` is all that the two share.
- The light on the cards: one hidden light, high up at the left, the same on every page and never moving. `--shadow-card` in `tokens.css` is the shadow it gives every card, `scripts/lamps/key.ts` says where it stands in the picture. Buttons and other controls are flat.
- The picture is drawn only while something in it changes, or while "Who does what" goes from one step to the next or a skill still shows what it does. Two seconds after the last input the lamps settle, and `lamps/clock.ts` stops until the next input (`wake`). Over the gallery nothing moves at all.
- The cards of the gallery lie in columns, each one under the column that ends highest, with a little more room in the shorter ones, so that they end about level (`scripts/lamps/cards.ts`). They keep the edges of the menu, like every page, and the menu stays above the groups. How many columns there are is in `styles/laid.css`. A card comes in quietly the first time it is on the screen (`greet`), also the four on the home page, and then lies still.
  Each card keeps room for its demo before that is loaded, so nothing moves while somebody scrolls: `src/lib/demo-heights.json`. After a demo was added or changed, build, run `HEIGHTS=write node --test tests/demo-heights.test.mjs`, and build again.
- The big pieces behind the home page leave with the first screen and come back beside "Install the kit", and stay until "Who does what" fills the screen (`lifted` in `lamps/camera.ts`, `touring` in `lamps/jobs.ts`). There are none over the gallery.
- Every tab, choice, tag and badge has round ends: `--radius-pill` in `tokens.css`. Buttons have `--radius-control`.
- The switch in the first screen goes over to "Generic" once by itself and comes back two seconds later. Thrown by a visitor it stays, until they have scrolled a short way on (`GONE` in `scripts/bench.ts`). So the page below is never grey.
- "Who does what": the skills are in `src/lib/jobs.ts`, the one list that every page takes names and numbers from. A new skill in the plugin needs a line there, or the build stops. They stand in steps (`STEPS`) of up to four skills, because the stage has room for four; the build stops at a fifth. It stays on the screen while the visitor scrolls, with a stop at every step: one movement of the wheel, finger or keys is one step (`scripts/lamps/stops.ts`). The title of a step hangs under the lamps of its skills. Once the camera is there, its skills take turns by themselves (`ACT` in `scripts/lamps/jobs.ts`: seconds for each): the lamp and the line of the one at work light up, and it adds its part to a made-up bakery page (`components/Building.astro`, `styles/building.css`, where the folder names of the skills are the classes). A click on a name goes there, a click on the lit one opens its skill on the About page.
  `scripts/lamps/tour.ts` is the arc they hang on and the swing of the camera (how close, how fast), `scripts/lamps/jobs.ts` the titles as buttons, the turns of the skills and their light.
  There are fifteen lamps for any number of names: those behind the camera go ahead of it. Without motion, without the picture or in a very low window (heavy zoom) it is a plain list (`styles/jobs.css`).
- Manbun: the section is `components/Meet.astro` with `styles/meet.css`, the character is `scripts/manbun/`. It loads on the home page only, when its section comes near.
  `index.ts` there is the only file that knows the page: the two buttons, the spoken lines, the light and the generic look. `life.ts` holds what Manbun does unasked, `asked.ts` what it does with the pages, `sheets.ts` those two pages.
  It takes its light from `lamps/key.ts`. `pictures/manbun.svg` stands there without scripts and on paper.
- The welcome: the links in the profiles of the 8-bit channels end in `?from=instagram` or `?from=youtube`. Who comes that way sees an 8-bit Manbun on the first screen of the home page for a second, who is then drawn anew as the smooth one and stays (`scripts/welcome.ts`, `styles/welcome.css`). Not with reduced motion, and for everybody else neither its script nor its pictures are loaded, only the few lines of styles.
  `pictures/manbun-8bit.png` was made from `manbun.svg`: after a change there, make it again.
- The live examples (`scripts/live-examples.ts`) lay their page out as on a laptop 1280 px wide and show it smaller, in a frame of 16 to 10 that fits into one screen.
- The wall of films on the home page: a film that is pointed at straightens and opens to 18:9 with its wide film, which loads only then (`styles/wall.css`, end of `scripts/films.ts`).
- "The kit on its own site" on "How it was built" shows the home page itself (`src/pages/home-now.astro`), so it is never out of date. The two older versions beside it are copies in `../demos/examples/kit-site/`.
- `src/publish.ts`: demos, examples, fonts, host settings, the visitor counter and the check at the end of a build.
- `share.png`, `favicon.svg`, `compare/`: published as `/site/...`, because other sites link to them there.
- `tests/`: the tests. `gallery`, `tour` and `lamps` test the stage and share `shared.mjs`. `open()` in `chrome.mjs` waits until the page has settled, so do not add a pause after it. `tools/share_image.ts` takes the share picture.

Three traps:
- The build folds `animation-timeline: scroll()` into the `animation` shorthand when that holds only plain values, and Chrome ignores the result. It works in `npm run dev` and not in the built site. A variable in the shorthand prevents it (`.to-top` in `styles/article.css`), so look at scroll-driven effects in a build.
- Something in 3D at the distance of the eye (`translateZ` as large as `perspective`) is endlessly high for the browser and makes the page longer, at some window sizes only. `overflow-y: clip` on a parent stops that (`styles/wall.css`).
- An element that gets `display: none` while the page scrolls smoothly can stop the scroll. Hide it with `visibility`.

To run all tests faster, build once and run the test files side by side in the five groups of `.github/workflows/test.yml`, not more than two or three at a time: much in them is timed, and a busy computer fails them. Run what failed once more on its own before you believe it.

The gallery has no hero, no steps and no Manbun, but runs the same `scripts/lamps/`. A number that is not one there makes the page give up its picture without an error (`nolight` on `<html>`), so open `/interactions` too after a change to the lamps.

A test fails and you doubt it is your change? Run it on the last commit: `git worktree add --detach <empty folder> HEAD`, link `site/node_modules` into it, copy `site/src/legal/im*.html` there (they are not in the repository), `npx astro build`, then run the test here with `SITE_DIST=<that folder>/site/dist`. Take the worktree away afterwards, it has the address in it.

The install prompt is in `components/Prompt.astro` (first screen and "Install the kit") and in the plugin's `README.md` (`../kit/README.md`). Change both: a test compares them.

Run one build at a time in this folder. Two at once break each other, also with an `--outDir` of their own: they share `.astro/`.

The "updated" date and the `?v=` numbers come from file times, which git does not keep: a new clone shows the day it was made. `python3 tools/git_times.py` gives a new clone the times of the last commits (once more with `kit` behind it for the plugin).

## What it needs to stay online

- The address: `pranavraut.dev` has to be renewed. Open question for the owner: where is it registered, when does it run out, and does it renew by itself?
- The host: a Cloudflare Pages project named `ui-interactions`. The code: a public GitHub repository. Open question for the owner: which accounts are they, and who else can get in?
- What it costs: not written down here yet. Open question for the owner.
- The tools it is built with (`package.json`): nobody updates them yet. The published site keeps working without that.
  `npm audit` on 2026-12-28 named five: `css-select` and `domutils` (high), `astro`, `svgo` and `css-what` (moderate). They run while building, not on the published site.
  Do not run `npm audit fix --force`: on that day it would have gone back to Astro 5.15.9, two major versions older. Update Astro as usual, then build and test.

## Publish from GitHub

`.github/workflows/test.yml` tests every push. On `main` it then builds the site again with the real imprint and publishes it, but only if every test passed. Then it checks that the live home page is the new one.

- It is on while the repository variable `PUBLISH_SITE` is `on`. **While it is on, a push to `main` is a publish.** To stop it: `gh variable set PUBLISH_SITE --body off`.
- Its secrets are in the GitHub environment `website`, which only `main` may use: `CLOUDFLARE_API_TOKEN` (may edit Cloudflare Pages, nothing else), `CLOUDFLARE_ACCOUNT_ID`, `IMPRINT_HTML` and `IMPRESSUM_HTML`.
- **After a change in `imprint.html` or `impressum.html`, set that secret again**, or the old words stay online: `gh secret set IMPRINT_HTML --env website < src/legal/imprint.html`.
- To go back: Cloudflare, Workers & Pages, `ui-interactions`, Deployments, the menu of an older one, Rollback. Then undo the change on `main` too, or the next push publishes it again.

## Publish by hand

The site links to files of the kit on GitHub. If the kit changed (`hooks/`, `commands/`, `.claude-plugin/`, `skills/`), push that to `main` first, or those links lead nowhere.

1. `npm run build && npm test`. Go on only if both pass.
2. Open the built site and look at it: `npx astro preview --port 4324 --ignore-lock`.
3. From an empty folder, so that nothing else is picked up:
   `npx wrangler pages deploy <this folder>/dist --project-name ui-interactions --branch main`
4. Open the live site, the link "the rules page", one demo, one large effect, `/imprint` and an address that does not exist.
