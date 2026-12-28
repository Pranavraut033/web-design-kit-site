Audited: the whole site, 5 pages plus the "not found" page, in Chrome at 1280 and 390 wide. I used it, read its code and measured it.
I took the "whole app" size: one of each kind of control on every page, then deep on the main path (home, cakes, order form). Nothing was changed.
The order form sends nothing, so I filled it in and submitted it with test details.

1. **Choosing a second cake throws the first one away.** Order Quarkkuchen, go back to "Kuchen", order Mohnkuchen: the form now has only the Mohnkuchen. The day and the name are gone too. A reload empties the form as well.
   - Where: `src/scripts/order-form.ts`, "Coming from a cake on another page"
   - Change: keep the quantities and the day while the tab is open (`sessionStorage`), and add the new cake to them. Then take `?kuchen=` out of the address, or a cake set back to 0 returns on reload. Clear it all once a real order has gone out.
   - Needs your say: the privacy page promises that entries are "nicht gespeichert". That sentence must change with this. I would not keep name and email.
   - Library: none needed
   - Proof: measured. 1 Quarkkuchen, day and name filled in; afterwards Quarkkuchen 0, Mohnkuchen 1, day and name empty.

2. **Typing "2" as the quantity can order 20 cakes.** The 0 stays in the field. Click left of it and type 2: it says 20, for 520 €. Click right of it: it says "02".
   - Where: the quantity fields in `src/pages/vorbestellen.astro`, `order-form.ts`
   - Change: select the number when the field is clicked or tapped, so typing replaces it. Show "2", not "02", on leaving.
   - Library: none needed
   - Proof: measured with Mohnkuchen at five click positions: 20 twice, 02 three times. I tried the change in the open page only: 2 each time.

3. **On a phone, tapping a cake on the home page throws you back to the top.** The list you just tapped slides away, and the order button ends up below the screen. It also happens with a mouse in a low window.
   - Where: `src/components/CakePicker.astro`. All four hidden radio buttons sit at the top of the block, and the browser scrolls to the one you chose.
   - Change: place each hidden radio button in the row of its own label.
   - Library: none needed
   - Proof: measured and seen (recording `taptop`). Scrolled down 300 px, back at 0 within about a quarter of a second; the button is at 1047 px on an 844 px screen. With the change tried in the open page, it stayed put.

4. **On a phone, an order without a cake jumps up the page and doesn't show why.** The four quantity fields turn red. The sentence "Bitte mindestens einen Kuchen wählen" is just below the screen, before any keyboard opens.
   - Where: `#cakes-error` in `src/pages/vorbestellen.astro`
   - Change: put the sentence between the heading "Welche Kuchen, und wie viele?" and the list.
   - Library: none needed
   - Proof: measured. The sentence is at 896 px on an 844 px screen, the heading is in view.

5. **Typing the date on a keyboard brings up an error before you have finished.** After the first digit of the year, red text says "Das ist zu kurzfristig". It goes away with the last digit.
   - Where: the `change` listener in `order-form.ts`
   - Change: don't judge a year below 1000 until the person leaves the field. Keep the instant answer for a day picked in the calendar.
   - Library: none needed
   - Proof: measured. The error stood there for three of the four year digits, on a day that was fine.

6. **Choosing a day pushes the rest of the form down.** Name, email and the button drop when the opening hours appear, and drop further if there was an error before.
   - Where: `#date-info` and `#date-error`
   - Change: give both messages one shared place, two lines high, that is always there. Only one of them is ever needed.
   - Library: none needed
   - Proof: measured at both widths. 56 px down for a good day, 84 px after an error was corrected.

7. **A corrected email still says it is wrong.** The red text and border stay until you leave the field. The name field does the same.
   - Where: the `input` listener in `order-form.ts`
   - Change: when a field already shows an error, check it on every key and clear the error as soon as it is right. Never show a new error while typing.
   - Library: none needed
   - Proof: measured. The text was still there 1 second after a complete address, and went on Tab.

8. **On the home page at desktop width, the order button changes sides for Nusstorte.** For three cakes it is on the right. For Nusstorte it jumps to the far left and one line down, and the picture shifts too.
   - Where: `.angabe` in `CakePicker.astro`. The longer allergen list doesn't fit beside the button.
   - Change: always put the button on its own line under the allergens, on the left.
   - Library: none needed
   - Proof: measured. The button goes from 343 to 96 px across and 44 px down; the picture moves 22 px.

9. **With the keyboard, taking the last cake off loses your place.** The minus button switches itself off while you are on it, so the focus ring is gone and Enter does nothing.
   - Where: `refresh()` in `order-form.ts`
   - Change: mark it with `aria-disabled` and ignore the press, instead of `disabled`. Keep the grey look.
   - Library: none needed
   - Proof: measured. Focus fell back to the page. In Chrome the next Tab still goes to the right field, so this is a small one.

10. **The cake rows on the home page don't react while you press them.** The order buttons and plus and minus do.
    - Where: `.sorte` in `CakePicker.astro`
    - Change: a darker background while held, for example `active:bg-nacht/20`. No shrinking, because these are wide rows.
    - Library: none needed. I read `press-scale`, and it advises against itself for wide rows.
    - Proof: measured. Pointed at and held have the same colour.

**Left out:** two small ones. Enter in a quantity field checks the whole form at once, and the menu underline appears without a fade.

**Leave alone**
- The turning cake. It takes 0.8 seconds, but name, price and button change at once, so nobody waits for it. For people who asked for less motion it is switched off (read in code).
- Plus and minus count every quick press: ten taps gave ten cakes.
- The answer after "Anfrage prüfen" says plainly that nothing was sent, appears in view, and goes away when the order changes.
- Going to "Datenschutz" and back with the browser keeps the quantities and the name.
- A swipe that starts on a cake row or a plus button scrolls the page and changes nothing.

**One thing that is not about behaviour:** the form suggests 1 January as the earliest pickup day. Your README already lists missing holidays as open.

**Assumed, not confirmed:** the whole site was meant, not only the order form, and you wanted suggestions, not fixes.

**Not checked:** a real phone and its keyboard, the phone's own calendar, Safari, Firefox, a screen reader. Sending, slow sending and failed sending don't exist yet, so they need their own check once the form is connected. Imprint, privacy and "not found" only got the quick pass.

**Which of these should I apply: all ten, or only some numbers?** I would start with 1 to 4.
