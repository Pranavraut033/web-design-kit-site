// The clock: one call for each picture of the screen. Some seconds after the last input, once nothing moves any more, it stops until the next.
// The browser stops it in a hidden tab too.
import { calm } from '../shared.ts';
import { greet, lay, noteView } from './cards.ts';
import { drawJobs, stepJobs, touring } from './jobs.ts';
import { goal, heat, setGoals, settleLamps } from './lamps.ts';
import { lever } from './lever.ts';
import { clamp, near } from './maths.ts';
import { follow, look, measure } from './measure.ts';
import { pace, tryAgain, watchFrame } from './pace.ts';
import { names, root, seen, size, stage, world } from './page.ts';
import { noteScroll, step, stepLamps } from './physics.ts';
import { hanging } from './picture/beams.ts';
import { swayAnew, swaySlots } from './slots.ts';
import { pinned } from './stops.ts';
import { drawMarker, moveMarker, stepMarker } from './tabs-marker.ts';
import { tour } from './tour.ts';

const STEP = 1 / 120;
const FULL_MS = 14;     // about 60 pictures a second, also on a faster screen
const IDLE_MS = 30;     // half of that once nothing has moved for REST_MS
const REST_MS = 2000;
const STILL = 20;       // pictures in a row in which nothing moved, and it stops

let last = 0, rest = 0, pictured = 0, crawl = 0, quiet = 0, ticking = false, due = false;

function frame(now: number) {
  if (calm.matches) { ticking = false; settle(); return; }   // here too: Chrome does not always send the change event
  const gap = now - last, frameTime = clamp(gap / 1000, 0.001, 0.05);
  last = now;
  rest += frameTime;
  const resting = now - stage.lively > REST_MS;
  stage.sway += (Number(!resting) - stage.sway) * near(frameTime, resting ? 0.7 : 0.3);
  look();
  if (stepJobs(frameTime)) stage.lively = now;
  setGoals();
  while (rest >= STEP) {
    rest -= STEP;
    step(STEP, frameTime);
    stepMarker(STEP);
    stepLamps(STEP);
  }
  noteScroll();
  greet();
  swaySlots();
  const moved = [drawMarker()];
  follow();
  if (stage.paint) {
    crawl = gap < 200 ? 0 : crawl + 1;
    if (crawl > 5) goDark();                                 // far too slow for any size
  }
  if (stage.paint && !covered()) moved.push(picture(now, gap, resting, stage.paint));
  quiet = resting && !moved.includes(true) ? quiet + 1 : 0;
  ticking = quiet < STILL;
  if (ticking) requestAnimationFrame(frame);
  else tryAgain();
}
/** An example shown big, or lights out, covers all of it. */
const covered = () => !!document.querySelector('dialog:modal') || getComputedStyle(world).visibility !== 'visible';

/** Draws the picture when it is due, and says whether anything in it had changed. */
function picture(now: number, gap: number, resting: boolean, paint: () => boolean) {
  const warming = heat.some((h, i) => Math.abs(h - goal[i]) > 0.02), idle = resting && !warming;
  const due = now - pictured > (idle ? IDLE_MS : FULL_MS) - 1 && (!pace.frozen || warming || touring() || seen.scroll !== stage.painted);
  let changed = false;
  if (due) {
    pictured = now;
    stage.painted = seen.scroll;
    changed = paint();
    drawJobs(hanging);   // from the same picture, so a name never trembles against its lamp
  }
  watchFrame(gap, idle || due && !changed);   // a slow frame without a new picture says nothing about the picture
  return changed;
}

/** Reduced motion: no clock. One finished picture after everything that changes the place or the light. */
export function still() {
  if (due) return;
  due = true;
  requestAnimationFrame(() => {
    due = false;
    noteView();
    look();
    settleLamps();
    follow();
    stage.paint?.();
  });
}

/** Starts the clock or keeps it going, or with reduced motion makes the one picture. */
export function go() {
  stage.lively = performance.now();
  if (calm.matches) still();
  else if (!ticking) {
    ticking = true;
    quiet = 0;
    requestAnimationFrame(now => { last = now; frame(now); });
  }
}
/** Somebody is at the page. With reduced motion that alone changes nothing. */
export const wake = () => { if (!calm.matches) go(); };

/** Reduced motion was switched on or off: the lamps stay as they are, only the moving begins or ends. */
export function settle() {
  lever.turned = stage.clock - 9;
  measure();
  swayAnew();
  moveMarker(true);
  go();
}

/** The picture is lost, or could not be made: the page goes on without it, and what is on the screen stays there. */
export function goDark() {
  const middle = document.elementFromPoint(size.width / 2, size.height / 2), top = middle?.getBoundingClientRect().top ?? 0;
  const skill = pinned() ? names[tour.goal] : null;
  stage.dark = true;
  stage.paint = null;
  root.classList.add('nolight');
  measure();
  lay();
  look();
  follow();
  setGoals();
  if (skill) skill.scrollIntoView({ block: 'center', behavior: 'instant' });
  else if (middle) scrollBy({ top: middle.getBoundingClientRect().top - top, behavior: 'instant' });
}
