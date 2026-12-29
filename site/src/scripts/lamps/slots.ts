// How the live examples of the home page go by: out of the depth, turning to face you, flat and still while all of one is on the screen,
// then round and away.
import { calm } from '../shared.ts';
import { near } from './maths.ts';
import { size, slots } from './page.ts';

let drawn = -1;   // the place on the page for which they were last put

function sway(middle: number, h: number) {
  const H = size.height, u = middle / H, slim = size.width < 640, end = Math.sign(u);
  const whole = u < 0 ? 0.54 - 120 / H - h / H / 2 : 0.46 - h / H / 2;   // up to here all of it is on the screen, under the bars
  const away = Math.max(0, Math.abs(u) - Math.max(0.2, h / H / 2 - 0.16, whole));
  if (!away) return 'none';
  const bow = Math.sin(Math.min(1.6, away) * Math.PI * 0.62), sink = Math.exp(Math.min(1.1, away) * 2.2) - 1;
  return `perspective(1300px) translate3d(${(380 * (slim ? 0.08 : 0.13) * bow * bow).toFixed(2)}px, ${(end * sink * 26).toFixed(2)}px, ${(-sink * (slim ? 60 : 130)).toFixed(2)}px)`
    + ` rotateX(${(-end * 16 * near(away, 0.5)).toFixed(2)}deg) rotateY(${((slim ? -12 : -30) * near(away, 0.385)).toFixed(2)}deg) rotateZ(${(end * 3.5 * bow).toFixed(2)}deg)`;
}

export function swaySlots() {
  if (Math.abs(scrollY - drawn) < 0.4) return;
  drawn = scrollY;
  const seen = slots.map(slot => ({ slot, h: slot.offsetHeight, box: slot.parentElement?.getBoundingClientRect() }));   // all is read before anything is written
  for (const { slot, h, box } of seen) {
    if (!h || !box || box.bottom <= -300 || box.top >= size.height + 300) continue;
    slot.style.transform = slot.contains(document.activeElement) ? 'none' : sway(box.bottom - h / 2 - size.height * 0.54, h);   // flat while it is in use
  }
}

/** Reduced motion was switched on or off. */
export function swayAnew() {
  drawn = -1;
  if (calm.matches) slots.forEach(e => { e.style.transform = ''; });
  else swaySlots();
}
