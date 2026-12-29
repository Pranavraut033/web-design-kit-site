---
name: desktop-app
description: Build a Mac app, or change one window, screen, popover or section of an existing one, so that it behaves the way Mac users expect. Gives a short list of what they expect without saying so, and a list of specific things to try in the running app, because agents who only "used" their app still missed its worst faults. Use when the user asks for a Mac app, desktop app or menu bar app, wants to add or change something in one, or says that one "doesn't feel like a Mac app", "feels off", "jumps" or "feels unfinished". Written for native Swift (SwiftUI, AppKit); the checks also apply to a web app in a desktop window, such as Tauri or Electron, but were not tested there. Not for websites (marketing-website, fix-the-feel), not for colours and type (brand-first-design), and not for signing, notarising or store releases.
metadata:
  author: Pranav Raut
---

# Desktop app

Agents already make Mac apps that look native. What they miss shows up on the second click, the second search and the
second day. This skill is short on purpose: what to expect, what to try, and how to try it without harm.

## First: new app, or a change to one?

**A change to an existing app.** Do what was asked, with the parts the app already has. The two lists below apply only to
what you add and to what your change moves. Don't add shortcuts, menus or undo elsewhere because a list here
mentions them. If you find an old fault, report it and leave it.

**A new app.** Build the core job first. Then go through both lists. Skip a line that makes no sense for this app, and say so.

In both cases the user's request, their data and the project's own rules outrank this file.

## What Mac users expect

Nobody asks for these. People only notice when they are missing.

- **Find.** Command-F goes to the search field. Several words may match in different fields, in any order.
- **Lists.** Select several rows with Shift and Command. Delete works on all of them. Double-click opens. Right-click offers what
  can be done with that row. If a row stands for a file, that includes Show in Finder.
- **Undo.** Command-Z takes back the last thing the person did, whether a delete or an edit, also after they have left the field. It
  never changes something else instead. What was deleted comes back with everything typed into it, so no "Are you sure?" is needed.
  Keep the question where undo is impossible.
- **Menu bar.** Every main action is also in a menu, with its shortcut. A menu bar app has no such menus; there, Return does the
  main action and Escape closes. Return must not replace something that is already running.
- **Dropping things in.** Accept files, picture data and promised files (what Photos and Mail hand over), on the window and on
  the Dock icon. If something can't be taken, say so. Never refuse in silence.
- **Looking at things.** What can be viewed can be zoomed, photos as well as PDFs.
- **Typing amounts, dates and times.** Accept the ways people write them here and in other countries. Never change the meaning of what was
  typed. If you can't keep it, say so beside the field, and not while they are still typing. Mark a value the app filled in itself,
  such as today's date, as a guess.
- **Tomorrow it is as I left it.** Window size, dividers, column widths, sort order and last choices survive quitting.
- **An icon**, readable in the Dock and in Finder. Light and dark both work.

## Things to try

Do these with the real views, in a silent test program first (see below). "I used it and it worked" is not enough: do each action
and compare it with the fault. Reading the code instead does not count, but say so if that is all you could do.

| Do this | It is a fault if |
|---|---|
| **Click the same spot twice, fast,** on every button that starts, stops, adds or removes something. Repeat with a message showing, and with none | the second click lands on another control, or undoes or replaces what the first one did |
| Watch the whole window while a line, message or button **appears or disappears** | anything the pointer could be on moves |
| **Move the divider,** then go through the rows with the arrow keys, over items of different kinds | the divider or the preview jumps |
| Search for **two facts at once,** from two different fields | an item that has both is not found |
| Select an item, then **search until it is hidden.** Look at the detail side, then press Delete | something you can't see is shown as selected, or gets deleted |
| Open the **largest realistic item** (a 12-megapixel photo, a list of 1,000) and type in every field | letters trail behind the keys |
| **Add the same thing twice,** and add something while a search is on | nothing says so, or the new item is nowhere to be seen |
| **Change a field, leave it,** then press Command-Z. Do it again after a delete | the change stays, or another item changes |
| Type half a value and **press the main button at once** | the old value is used |
| Let a new item **arrive while you are typing** in another one | the cursor moves, or letters land in the wrong item |
| **Delete three rows one after another,** then undo three times | you lose your place, or anything typed is missing |
| Give a value **on the wrong side of now or of zero:** a time that has passed, an empty amount, a foreign one | the app decides what it means without saying so before you commit |
| Do the main task **by keyboard only** | you need the mouse |
| **Quit and reopen** | sizes, sorting or choices are gone |
| Damage the saved file, in your test folder, and start the app | it looks empty, saves over the damaged file, or shuts the person out with no way to go on |
| Make the test folder **read-only,** type, then quit | an alert on every key, or the change is lost without a word |

## Causes worth knowing

- **Divider that jumps.** In SwiftUI, `.id(item.id)` placed directly on a pane of `HSplitView` makes a new pane for every row, and the
  split is laid out again. Put the pane in a container that stays, and the `.id` on what is inside it.
- **Second click on the wrong thing.** Reserve the line's height from the start, or put the message below the buttons. If two buttons swap in
  one place, also ignore the second half of a double click. `NSEvent.clickCount` tells you, but read it only on mouse events.
- **Slow typing.** Loading an image or a PDF inside a view's `body` repeats it on every key press. Load it once per item, off the main
  thread, scaled to the size shown.
- **Lost typing after undo.** Save the edited values with the deleted item, not only the file.

## Trying it without harm or noise

Someone is probably working on this Mac while you test.

- **No sound.** A key press that nothing handles plays the alert sound, and a test sends hundreds. Start every test program and test copy cut off
  from the sound services: `sandbox-exec -p '(version 1)(allow default)(deny mach-lookup (global-name-regex #"^com\.apple\.audio"))' <program>`
- **No windows, no focus.** Test the real view in a small program of your own first: `setActivationPolicy(.prohibited)`, the window never
  ordered to the front, events sent inside that program only. That finds moved buttons, wrong undo and slow typing.
- **Ask before you use the visible app,** and say for how long. If nobody can answer, leave it out and report it as not tried.
- A control that ignores your event may be ignoring the test. Check it a second way before you call it a fault.
- Use made-up items and a separate data folder, for example from a launch argument or an environment variable. Never test on the
  user's own data.
- Don't open a file chooser and don't browse the user's folders. Hand test files to the app through its own code path for drops,
  or a test hook.
- Delete only what you made. If your test puts something in the Trash, name it so that it can be recognised.
- Stop the copy you started by its process id. Another copy may be the user's.
- A popover from the menu bar is hard to reach. Test the same view in your own program, and say that the popover itself was not tried.

## When you are done

Say what you built or changed, then which rows of the table you tried, what each one found, and which you could not try. Name what
you never tested, such as a real drag from Photos, VoiceOver or another screen size. Never say that nothing is left to fix.
