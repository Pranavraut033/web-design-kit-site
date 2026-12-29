# How agents build and edit Mac apps, without and with a desktop skill

**Afterwards (28 December 2026):** the separate skill was dropped. Its checks moved to `skills/auditor/references/apps.md`, widened to other
platforms and frameworks. `skill-final.md` is its last version, which was never tested.

Two rounds of the same requests. The first, without a skill, decided whether the kit needs a `desktop-app` skill. The second, with it, is
further down.

## What was done

1. **Make.** Opus and Sonnet each got the same two ordinary requests, with no hint about design, shortcuts or testing.
   - **New app:** "Build me a small Mac app for keeping my receipts: drop in PDFs or photos, note the shop, amount and date, find
     them later, delete ones I don't need." The results are in `receipts/`, faults included.
   - **Edit one screen:** let an existing menu bar app also run until a time I pick, like 6:30 pm. That app is private, so its code is not
     here.
2. **Review.** One Opus reviewer per part read the code and ran small programs, with no checklist: 40 faults (30 and 10).
3. **Use.** The main session used all four apps in the background, with made-up receipts.
4. **Disprove.** Two Opus checkers tried to refute every fault. None was wrong; 13 of the 40 were overstated. All verdicts are in
   `faults.json`, without details for the private app.

## What went wrong

After checking, 14 entries "get in the way": 10 from the reviewers, plus two faults present in both versions that only came
out in use. The rest are minor. Nothing left was rated as blocking or losing work.

| Fault | Where | Found by | Already covered by |
|---|---|---|---|
| Double-click on Start lands on "Always": a new line pushes the buttons down 23 pt, so a session until 6 pm becomes endless. The reverse also happens | both edits | use | `fix-the-feel` 3 and 8 |
| Moving through the list resets the divider and resizes the preview | both new apps | use | nothing read so far |
| Each key press reloads the photo: about 220 to 400 ms with a phone photo | Sonnet | review | nothing read so far |
| Pictures dropped as image data, not files, are refused without a message | Sonnet | review | in part, Mac skills |
| No undo for delete | Sonnet | review | `fix-the-feel` 15 |
| One receipt at a time: no multiple selection | Sonnet | review | Mac skills |
| Command-F does nothing | Sonnet | review | Mac skills |
| No double-click, right-click or Show in Finder | Sonnet | review | Mac skills |
| Photos cannot be zoomed, PDFs can | Sonnet | review | nothing read so far |
| "bakery 12" finds nothing: a search must match one field | Sonnet | review | nothing read so far |
| "€12,50" is rejected | Sonnet | review | nothing read so far |
| "$12.50" is silently stored as 12,50 € | Opus | review | nothing read so far |

"Mac skills" are the public ones read on 27 December 2026, mainly
[macos-craft](https://github.com/gabiminto/skills-repo/blob/main/skills/macos-craft/SKILL.md) and
[macos-hig-reviewer](https://github.com/ghchinoy/agent-skills/blob/main/plugins/macos-hig/skills/macos-hig-reviewer/SKILL.md). Only their
main files were read, so "nothing read so far" does not mean nobody covers it.

Minor faults seen in both new apps: no icon, no drop on the Dock icon or Open With, divider and sort order forgotten on
relaunch, no notice when the same file is added twice. In both edits: no hint before Start that a passed time means tomorrow (16:00
picked at 17:03 gave 22h 57m), Return does not start, and the picked time is forgotten on quit.

## What went right

- Both new apps look native: system table, toolbar, search field, empty states, light and dark.
- Both edits stayed small, reused the app's own parts and passed its tests.
- Opus had undo, multiple selection, Command-F, a right-click menu and a useful screen for a damaged list, unasked.

## What it means

- **Using the app is not enough. The agent needs things to try.** All four builders used their own screens, some at length, and
  still missed the divider and the double-click. These found faults:
  - click the same spot twice after anything appears or disappears
  - move the divider, then change rows
  - search for two facts at once
  - search until the selected item is hidden, then delete
  - type with a large photo open
- **The worst edit fault is already a `fix-the-feel` pattern**, but that skill is written for web pages.
- **The missing Mac basics were Sonnet's only.** Opus did Command-F, multiple selection, undo and right-click unasked, and public Mac
  skills already cover most of them.
- **Many of the rest are general app quality,** not desktop design: reading amounts, search, loading photos.
- **Character was not judged.** Both new apps look native, and nearly identical (`receipts/opus.jpg`, `receipts/sonnet.jpg`). Whether
  that is good enough is the owner's call.

**Proposal, tried in the second round:** a short `desktop-app` skill made of the things to try, a brief list of what Mac users expect, and the
`fix-the-feel` patterns applied to native windows. Then the same requests again, compared with these results.

## Limits

- One request per part, two models, one run each: this shows what can happen, not how often.
- The owner's "ponytail" rules (smallest change that works) reached every agent. No design skill was called. So this is the owner's
  normal setup, not a bare model, and those rules may explain some missing features.
- The menu bar app was used in a normal window. A checker repeated the double-click fault in a real popover with clicks sent by code.
- The divider also jumped untouched in live use (480 to 620 pt). The checker only got it after moving the divider first.
- One first preview came up blank and could not be repeated. Clearing the search left the list filtered in both apps, but only with
  clicks sent through accessibility. Neither is counted.
- Not tried: real drags from Finder, Photos or Mail, deleting to the real Trash, VoiceOver, Windows, Tauri or Electron.
- The person testing by hand knew the `fix-the-feel` patterns, and the reviewers were told not to open the apps.
- All reviewers and checkers are models of the same family as the builders.

---

# Second round: the same requests with the skill

The first `desktop-app` skill (`skill-as-tested.md`) was given to Opus and Sonnet with the same two requests, word for word, in new folders.
Reviewers were not told about it. Checkers tried to disprove every report and looked for each first-round fault. All of it is in
`faults-with-skill.json`; the apps are in `receipts-with-skill/`.

## Result

Every first-round fault, counted once per app that had it:

| | Had it before | Gone | Partly | Still there |
|---|---|---|---|---|
| New app, Opus | 13 | 13 | 0 | 0 |
| New app, Sonnet | 23 | 15 | 5 | 3 |
| Edit, Opus | 6 | 3 | 2 | 1 |
| Edit, Sonnet | 8 | 6 | 1 | 1 |
| **Together** | **50** | **37** | **8** | **5** |

That table counts only faults the skill was written from. The fresh, open review of the new apps is the fairer measure, and it shows **no
overall improvement**:

| Faults in the new apps, after checking | Without the skill | With the skill |
|---|---|---|
| Blocks or loses work | 0 | 3 (all Sonnet) |
| Gets in the way | 10 (9 Sonnet, 1 Opus) | 11 (8 Sonnet, 3 Opus) |
| Minor | 20 | 14 |
| Reported but wrong | 0 | 1 |

- **The two faults that mattered most did not come back** in off-screen tests of all versions: the double-click on Start and the jumping
  divider. Nobody has tried this live yet, and live use is how both were found. Typing with a phone photo open fell from 220 to 400 ms a key to under 10 ms in a small library.
- **Sonnet's three worst are worse than anything in round one:** Command-Z after leaving a field changes a different
  receipt, a damaged list locks the person out, and when saving fails every key brings an alert and the text can be lost on quitting.
- **The edits have one fault left that gets in the way:** in Opus's, typing "1" and clicking Start at once uses the old time.
- **One fault is new to one version:** in Opus's edit, the label of Start for tooltip and VoiceOver does not say the time.
- **The skill probably caused one fault.** It said that Return does the main action. In both edits a stray Return now replaces a running session.
- **More code.** New app: Opus 507 to 1,429 lines, Sonnet 400 to 904. Edits: Opus 49 to 57 added lines, Sonnet 43 to 75. Both edits
  stayed within the request.

## What was changed in the skill afterwards

Not tested since: undo also covers edits; Return never replaces something running; values filled in by the app are marked as guesses; four
more things to try (undo after leaving a field, half-typed value then the button, an item arriving while typing, a folder that cannot be
written to); a damaged file must not lock the person out; and silent testing.

**Why silent testing.** The first attempt at this round opened windows and made noise while the owner was working, so it was stopped. The
rest ran with sound services blocked and no visible windows. `sandbox-exec` was checked to refuse those services.

## Limits

- **The skill was written from these same jobs.** This shows that it prevents faults it names. Whether it helps with another app is not known.
- One run per model, as before. More detailed checks in this round may also have found more.
- Both new apps were stopped during their makers' last tests. Opus's was rebuilt from its latest code. Some of the faults above might have
  been fixed.
- The makers' prompts differed in three ways: read the skill, no file choosers, and do not open the earlier attempts.
- Nobody used these four versions live. Not tried: the real popover, real drags, the real Trash, VoiceOver, and how they look on screen.
- The leftover list after clicking the search field's x, seen but not counted in round one, came from the test method. With mouse events the x
  works in Opus's new app.
