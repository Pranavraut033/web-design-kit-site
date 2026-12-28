# Web design kit

**Pickiest in the room.** If it could be anyone's page, it isn't finished.

Eighteen skills that stop a coding agent from making generic UI, by Pranav Raut. They cover the jobs
a design team splits up: brand, words, components, motion, accessibility, speed and launch. The
motion comes from a collection of 219 UI interactions (microinteractions) kept here too. Each
interaction has an agreed name, a short written entry with its numbers, and a demo you can
press, drag and hover.

## The skills

Call `/marketing-website` and it runs the others in order. Add `--fast` for a quick first
version that lists the passes it skipped. Each skill also works on its own.

| Step | Skill | What it does |
|---|---|---|
| all | `marketing-website` | The conductor: brief, reference sites, one signature moment, then the skills below in order, then a browser check |
| 1 | `reference-sites` | Keeps your library of reference sites and picks ones that fit a brief |
| 1 | `look-outside` | Finds ideas in the real world (light, wind, dust, how a record slows down) and pitches a few live sketches for you to try before anything is built |
| 2 | `brand-first-design` | Researches a theme, palette and type for the product |
| 3 | `page-copy` | Headline, section copy, button and form text, as a draft for approval |
| 4 | `site-media` | Screenshots, hero image or video, share image, favicons, sounds, each with a licence line |
| 5 | `design-mockups` | Optional: draws two or three directions in Claude Design or Google Stitch for you to choose from before code |
| 5 | `conversion-blocks` | Pricing, FAQ, sign-up and contact forms, buy button, testimonials |
| 6 | `ui-builder` | Tokens, reusable components, every state, on the web and in native apps |
| 7 | `ui-interactions` | Picks motion by name from the 219 entries and builds it in your stack, with larger moving scenes to start from (dust in light, sun crossing a wall, water that ripples, a picture made of sand, a product that comes apart, things that swing, fall or turn in the hand) |
| 7 | `auditor` | Checks one page, one flow or a whole app in use and suggests changes with proof, or fixes them when asked: dead buttons, rows that vanish, lost clicks and typing, no undo, too much movement. 21 patterns with a before and an after, counted on real pages. Also for phone and desktop apps, with notes for 13 frameworks |
| 8 | `a11y-audit` | Keyboard, names, contrast, zoom, motion, mapped to WCAG 2.2. One method for websites, phone apps and desktop apps, with a guide for each |
| 9 | `page-speed` | Measures loading, fixes the heaviest things, shows before and after |
| 10 | `rank-and-cite` | Makes the page easy for Google and AI answer engines to find and quote; sets up Search Console, and Cloudflare's visit counter on Cloudflare sites |
| 11 | `privacy-analytics` | Whether and how to count visits with the least data |
| 11 | `gdpr-audit` | Scans for GDPR and cookie issues, reports, fixes only on your go |
| 11 | `legal-pages-de` | Drafts an imprint and privacy notice for a site run from Germany, for legal review |
| 13 | `site-launch` | Host, deploy, domain, HTTPS, checks on the live address |

### Manbun, the part that is always on

Ponytail has the lazy developer. This kit has Manbun, the picky designer. In Claude Code, Manbun's one short page of design rules
(`hooks/always-on.md`) loads by itself when a session starts, so nobody has to call a skill for the basics. It also tells the agent which skill to open for a bigger job. It also picks the guides that
fit the device: finger, keyboard and mouse, both at once, Mac trackpad, the differences between Mac, Windows and Linux, and 13 app
frameworks (`skills/auditor/references/`). Claude Code may ask before it reads the kit's folder: say yes. It stays out of projects that have code but no
screens. Other agents: paste that page into your project's rules file. Say "stop manbun" to
turn it off for the conversation.

Every skill stops for your yes before it spends money, adds an outside service, deploys, or
replaces your words. None of them will say a site is compliant, accessible or award-winning.

## What is here

| Folder | What it holds |
|---|---|
| `entries/<id>/` | `entry.md` (what it is, when to use it, numbers, reduced-motion version) and `demo.html` (one self-contained file) |
| `index.html` | The showcase page with every demo, built from the entries |
| `skills/` | The eighteen skills, one folder each |
| `hooks/` | Manbun: the always-on page and the small script that loads it |
| `tests/gdpr-audit/` | Tests and evals for the GDPR scanner |
| `tests/auditor/` | Tests for the list recipe, the page recorder, the press check and the finger rule in `auditor` |
| `research/interaction-count-2026-12-26/` | The pages and counts behind `auditor`, called `fix-the-feel` until 29 December 2026 |
| `research/interaction-audit-2026-12-28/` | Reading code against looking: twelve audits of three pages with known faults, and what each way missed |
| `research/look-outside-2026-12-26/` | Four pitch pages made with `look-outside`, to open and try, and what the tests did not show |
| `research/desktop-app-2026-12-27/` | Mac apps made without and with a `desktop-app` skill, every fault found, and what the test did not show. The skill became `auditor/references/apps.md` |
| `research/app-frameworks-2026-12-28/` | The platform and framework facts behind that file, each with its official page |
| `research/platform-guides-2026-12-28/` | The facts behind the touch, desktop, trackpad and accessibility guides, each with its page and what the check corrected |
| `research/native-ui-2026-12-28/` | The facts behind `ui-builder`'s pages for native apps, each with its page and what the check corrected |
| `research/always-on-2026-12-28/` | Pages made with and without the always-on page, side by side, and what the test did not show |
| `research/master-list.md` | The wider list of 353 interactions and 17 principles, built or not, with a source where one was found |
| `examples/` | Example pages shown live on the site: the plant shop with and without the kit, this site's home page before and after, and the book club, cloud bill and habit pages made with the kit |
| `research/kit-again-2026-12-27/` | How those last three were made, the sketches, what the judges said and what was changed afterwards |
| `research/plant-shop-2026-12-26/` | How that example was made, and what the judges said |
| `research/site-rebuild-2026-12-26/` | The kit run on this site's own home page: the ideas, the judges' notes and the faults they found |
| `site/`, `tools/` | The page template and the scripts that build and check everything |
| `vendor/` | Google's Material Web library (Apache-2.0), used only by six Material demos |

Entries are tagged `official` (documented by a platform such as Material, Apple or the web
platform), `standard` (widely used, no single owner) or `award` (the kind seen on sites featured
on Awwwards; this project is not featured on Awwwards and is not connected to it).

## See the demos

All of them are online at https://webdesignkit.pranavraut.dev/. To run them on your own machine:

```bash
python3 -m http.server 8733
```

Then open `http://localhost:8733/`. Any static file server works.

## Install the skills

**Let your agent do it.** Paste this into it:

```text
Install Web Design Kit for me. It is a set of design skills for coding agents: https://github.com/Pranavraut033/web-design-kit

If you are Claude Code, run these two commands:
claude plugin marketplace add Pranavraut033/web-design-kit
claude plugin install web-design-kit@web-design-kit

If you are another agent, clone the repository into a folder I will keep, then link every folder inside its skills folder into the place you load skills from. Keep the clone: one skill reads its demos from it.

Change nothing else. When you are done, list the skills you can see and tell me if I need to restart you.
```

`ui-interactions` reads entries from this repository, so keep the clone.

**Claude Code, as a plugin:**

```
/plugin marketplace add Pranavraut033/web-design-kit
/plugin install web-design-kit@web-design-kit
```

Then type `/web-design-kit:manbun` and say what you want. It knows every skill in the kit and opens the right one.

**Any agent that reads skill folders:** clone the repo and link or copy the folders under
`skills/` into the agent's skills folder.

```bash
git clone https://github.com/Pranavraut033/web-design-kit.git
```

## Add or change an entry

1. Follow `SPEC.md` for the entry and demo format.
2. Check: `python3 tools/check_entries.py`
3. Rebuild the page and the skill catalogue: `python3 tools/build_index.py` and `python3 tools/build_skill.py`

The imprint is only on the website, so its link does not open in a clone. `tools/build_site.py` is
for publishing the owner's site and needs that page.

All entries are still marked `draft`: the numbers come from the listed sources where there is
one, and the feel of each demo has not had a final review.

## Licence

MIT, see `LICENSE`. You may use, change and share it, also in paid work, as long as the licence text stays with it.

These parts belong to others and keep their own licence:

- `fonts/`: Bricolage Grotesque and IBM Plex Mono, SIL Open Font License (texts in the folder)
- `vendor/material-web.js`: Google's Material Web under Apache-2.0, with parts of Lit under BSD-3-Clause (texts in the folder)
- `skills/gdpr-audit/data`: the [Open Cookie Database](https://github.com/jkwakman/Open-Cookie-Database), Apache-2.0 (text in the folder)

Company names in the entries belong to their owners.
