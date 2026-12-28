Audited: the notes page (size: one page), 1280 and 390 wide, by using it, recording it, reading its code and measuring. Nothing was changed.

The page is in good shape. Most of what follows shows up only when you are quick, when a save fails, or when the list is long.

**1. When a save fails, it says "Saving…" for ever, even after later saves work.** A failed delete is worse: it says "Note deleted" although the note was not deleted.
- Where: `save()` and `deleteNote()`, app.js:70 and 237
- Change: end every save in saved or failed. On failure keep the text, show "Could not save. Try again." with a button where "Saving…" stands, and clear it when a later save works. If a delete fails, put the note back and say so.
- Library: none needed
- Proof: measured. I made saving fail: still "Saving…" after 5 s, and still there 2 s after a save that worked. With a failing delete, "Note deleted" stayed up.

**2. Close the page right after typing and the last words are not saved, with no warning.** Saving waits 0.6 s after the last letter and then takes 0.4 s.
- Where: `saveSoon()`, app.js:64
- Change: send what is waiting as soon as the page is hidden, and let the browser ask before closing only while something is unsaved.
- Library: none needed
- Proof: measured. Right after typing, the server did not have the text, and a reload went through without a question. This page's server is a pretend one that forgets everything on reload, so this matters once a real one is behind it.

**3. A double click does a second thing you did not ask for.** On Delete it removes two notes. On the pin it also pins the note above. On a phone, the second tap on Delete lands on New note and opens an empty one.
- Where: the click handlers for the list, New and Delete, app.js:297, 306 and 346
- Change: ignore a second press that comes within about 300 ms of a delete, a pin or a change of screen. Two slower presses still count.
- Library: none needed
- Proof: measured. Double click on Delete: 9 notes became 7. Double click on the library note's pin: the soup note was pinned too. On the phone, taps 120 ms apart opened a new note.

**4. Notes jump to another place in the list, or out of sight.** Type one letter in an old note and its row leaps to the top while the list stays where it was, so the highlighted row is gone. Pin a note low in a long list and the whole list jumps up. A deleted row vanishes and the rest snap up.
- Where: `renderList()`, app.js:146, which rebuilds every row on each change
- Change: keep one element per note. Slide a moved row to its new place in about 250 ms, and fade a deleted row for 150 ms before closing the gap. While someone types, move the row once and keep it in view. After a pin by mouse, leave the list where it is.
- Library: [layout-animation](https://webdesignkit.pranavraut.dev/#layout-animation) (its 400 ms is long for daily use, so about 250) and [list-insert-remove](https://webdesignkit.pranavraut.dev/#list-insert-remove) (REMOVE_MS 250)
- Proof: measured in a 420 px high window. After one letter the open row was about 200 px above the visible list. After a pin the list went from 408 to 39 px scrolled. Deleting moved the next row 63 px in one frame.

**5. A long note loses your place.** Look at another note and come back, or click the note that is already open, and you are at the top again.
- Where: `renderEditor()`, app.js:187
- Change: remember the scroll position of each note. Do nothing when the open note is clicked again.
- Library: none needed
- Proof: measured with a 120-line note: scrolled to 1500 px, then 0 in both cases.

**6. "New note" wipes your search without a word.** Search for "soup", press New note, change your mind, and the search is gone.
- Where: the New handler, app.js:308
- Change: keep the search and show the new note above the results. The smaller version: put the search back if the new note is left empty.
- Library: none needed
- Proof: measured. The search was "soup" before, empty after New, and still empty after deleting the new note.

**7. On a phone, the first letter you type makes the note jump up.** The long "Edited 26 November 2026 at 00:16" wraps to three lines, then becomes the one-line "Saving…".
- Where: `#status`, style.css:104, and the date in app.js:87
- Change: use a short date on phones ("Edited 26 Nov") and keep it on one line.
- Library: none needed
- Proof: measured at 390 wide. The title moved from 89 to 72 px from the top.

**8. Without a mouse, Undo is hard to reach.** After deleting by keyboard it takes 20 presses of Tab, and the message leaves after 10 seconds. Cmd+Z does nothing.
- Where: `showToast()`, app.js:276
- Change: let Cmd+Z or Ctrl+Z bring the note back while the message is up, except when the cursor is in a text field.
- Library: none needed
- Proof: measured: 20 Tabs, and still 8 notes after Cmd+Z.

**9. Holding a note in the list shows nothing.** Every other button moves slightly when pressed, but the rows, the most used control, do not.
- Where: `.open:active`, style.css:80, which switches the press look off
- Change: a slightly darker row background while held. No shrinking on rows this wide.
- Library: none needed
- Proof: measured with a mouse: the row's colour is the same pointed at and held.

Left out: four small ones. Hover colours that switch in one step, the Undo message disappearing without a fade, that message covering a row at the bottom of the phone list, and a note leaving the search results while you rename it.

**Leave alone**
- Deleting at once with Undo instead of "Are you sure?". Undo brought back both notes after a double delete, and by its code it waits while you point at it.
- An untouched new note that leaves no trace, and the code that stops New from making two.
- The phone's Back, which returns to the list at the same place.
- After a delete by keyboard, focus goes to the next note.
- The loading placeholders and the short rise of the Undo message. There is no movement to take out.

**Not checked:** a real phone and its on-screen keyboard, Safari and Firefox, dark mode, the reduced-motion setting in use, a list that fails to load, an empty list, and hundreds of notes.

**Which of these should I fix: all nine, or only some numbers?**
