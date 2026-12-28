# Facts behind the platform guides

28 December 2026. These facts were collected for the guides that load by device:

- `skills/fix-the-feel/references/`: `touch.md`, `keyboard-and-mouse.md`, `touch-and-mouse.md`, `mac-trackpad.md`, `desktop-systems.md`
- `skills/a11y-audit/references/`: `phone-apps.md`, `desktop-apps.md`

`facts.json` holds every fact with its page, how to test it, and the verdict of a second check that opened the page again.
Read the verdict together with the fact: where it says `corrected`, the note is right and the fact is not.

| Verdict | Count |
|---|---|
| confirmed | 211 |
| corrected | 99 |
| wrong | 1 |

The usual correction was a suggestion reported as a rule, or a number without its limits.

## What this does not show

- **Nothing was tried on a device.** No phone, trackpad, touch screen, Windows or Linux machine was used. Everything comes from documentation, studies,
  bug trackers and source code. Test builds with the guides were left for later.
- Several KDE and GNOME defaults come from source code, because no guide states them.
- Some Windows rules come from Microsoft's older guide, which newer pages contradict in places.
- The studies on how people hold and tap phones are from 2006 to 2014, with small groups or older phones.
