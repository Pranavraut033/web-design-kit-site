# Facts behind the native app guides

28 December 2026. Collected for `skills/ui-builder/references/`: `native-apps.md`, `native-apple.md`, `native-android.md`, `native-cross.md`,
`native-windows-linux.md`, and for the stack table in `skills/ui-interactions/SKILL.md`.

`facts.json` holds every fact with its page and the verdict of a second check that opened the page again.
Read the verdict together with the fact: where it says `corrected`, the note is right and the fact is not.

One note is wrong itself. `cross-rn-scheme` says `null` gives the colour scheme back to the system in React Native 0.82 to 0.84, as the
documentation does. The source code of those versions wants `'unspecified'`; `null` is right up to 0.81.

| Verdict | Count |
|---|---|
| confirmed | 91 |
| corrected | 46 |
| wrong | 1 |

## What this does not show

- **Nothing was built or run.** Everything comes from documentation, release notes and source code. Test projects were left for later.
- The lists of search text are our own idea of what drift looks like, not from the platforms.
- Not found on any official page: a spacing scale from Apple or Material, reduced motion in .NET MAUI outside Android, contrast themes in .NET MAUI, a standard toast on Apple systems.
- Not looked for: badge, toast and empty state in WPF; bundling a font in a GTK app.

A last check compared the finished pages with these facts and the official pages again. It found 52 places where the wording said too much, dropped a limit or
would not have worked. All were changed.
