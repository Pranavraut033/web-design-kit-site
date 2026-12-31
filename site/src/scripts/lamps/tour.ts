// "Who does what": the cable with a lamp for each skill, and the camera that swings along it from step to step, a few skills at once. The cable is an arc round the middle of the
// stage, the camera stands outside it and looks in. The lamps of the step it is at come down and forward, larger than the others, and so does its title.
// No page in here.
import { clamp, mix, near, type Vec3 } from './maths.ts';
import { names, size, steps } from './page.ts';

const COUNT = names.length;
/** How many skills each step has. */
export const SIZES = steps.map(step => step.querySelectorAll('li').length);
/** The first skill of each step, and the middle of all its skills. */
export const FIRST = SIZES.map((_, i) => SIZES.slice(0, i).reduce((a, b) => a + b, 0));
export const MIDDLE = SIZES.map((n, i) => FIRST[i] + (n - 1) / 2);
/** Of a skill. -1 for a lamp that has none. */
export const stepOf = (name: number) => name < 0 || name >= COUNT ? -1 : FIRST.findLastIndex(first => first <= name);
/** Where on the row of lamps the middle of a step is, or a place between two steps. */
export function lampAt(place: number) {
  const i = clamp(Math.floor(place), 0, Math.max(0, MIDDLE.length - 2));
  const at = MIDDLE[i] ?? 0;   // the gallery has no steps
  return mix(at, MIDDLE[i + 1] ?? at, place - i);
}
const GAP = 0.35;                              // from lamp to lamp
const TURN = 1.1 / Math.max(1, COUNT - 1);     // the same as an angle. All of them stay in front of the open side of the curtain
const RADIUS = GAP / TURN, HEIGHT = 3.3;
const SMALL = 0.21, LARGE = 0.38;              // a lamp in the row, and those the camera is at. Their hooks grow with them
const DROP = 0.1;                              // how far a title hangs under its lamp in the row
const QUIET = 0.24;                            // how large its letters are there, next to those of the lit one
const HOOK = 0.43, EYE = 0.06;                 // the eye is a little lower than the lit name, and sees into the lamp
const QUICK = 12, FASTEST = 9;                // of the swing: one step further takes about 0.4 seconds. FASTEST: steps in a second, on a long way
const BESIDE = 0.765;                          // where the lit name is across a wide window: the page stands on its left, under the lamps that are on already

/** `place`: which step the camera is at, 2.5 is half way between two. `goal`: at which it stops next. `lean`: how far the visitor's hand has
 *  pulled it on from there, -1 to 1. `back`: how far it has drawn back, 1 is close. */
export const tour = { place: 0, speed: 0, goal: 0, lean: 0, back: 1 };

/** One picture further. It never overshoots and keeps its speed when the goal changes on the way. */
export function swingOn(d: number) {
  const to = tour.goal + tour.lean, off = tour.place - to, c = tour.speed + QUICK * off, fade = Math.exp(-QUICK * d);
  const speed = clamp((tour.speed - QUICK * c * d) * fade, -FASTEST, FASTEST);
  tour.place = Math.abs(speed) === FASTEST ? tour.place + speed * d : to + (off + c * d) * fade;
  tour.speed = speed;
  // It draws back while it is on a long way. Not so far that the end of the curtain shows.
  tour.back += (Math.min(1.3, 1 + 0.12 * Math.log2(1 + (speed / 4) ** 2)) - tour.back) * near(d, 0.14);
}
export function jumpThere() {
  tour.place = tour.goal;
  tour.speed = tour.lean = 0;
  tour.back = 1;
}

export const angleOf = (place: number) => (place - (COUNT - 1) / 2) * TURN;
const heightAt = (place: number) => HEIGHT + 0.012 * Math.sin(place * 1.9);
export function cableAt(place: number): Vec3 {
  const a = angleOf(place);
  return [Math.sin(a) * RADIUS, heightAt(place), Math.cos(a) * RADIUS];
}

/** Fifteen lamps are enough for any number of names: those far behind the camera go ahead of it. Which name lamp `i` of `n` has now. Before the
 *  first and after the last name the row goes on with lamps that have none. At the first step they hang in the order they have on the other cables,
 *  so none has to pass another on the way there. */
export function nameOf(i: number, n: number) {
  const first = Math.round(lampAt(tour.place)) - (n >> 1), start = Math.round(lampAt(0)) - (n >> 1);
  return first + (((i + start - first) % n) + n) % n;
}
/** How near the camera is to a step: 1 at it, 0 at the next one. */
export const nearTo = (step: number) => clamp(1 - Math.abs(step - tour.place)) ** 2.5;
/** How large the lamps of a step are, how far its title hangs under them, how large that is next to --letters. */
export function hangs(step: number, tan: number) {
  const k = nearTo(step);
  return { scale: mix(SMALL, LARGE, k), drop: mix(DROP, measureTour(tan).drop, k), letters: mix(QUIET, 1, k) };
}

/** The page being built stands beside the words, else under them (building.css asks the same). */
export const beside = () => size.width * 10 > size.height * 11;
/** So low that it takes the whole height, and only the lit name has room. */
export const low = () => beside() && size.height <= 500;

/** What the page has to know of it, for this window (px): how large the lit letters are, where their middle is, and where the row of small names ends. */
export function measureTour(tan: number) {
  const { width: W, height: H } = size, wide = beside(), gap = wide ? Math.min(0.1 * W, 0.2 * H) : 0.25 * W, unit = gap / GAP;
  const letters = wide ? Math.min(0.074 * W, (low() ? 0.17 : 0.13) * H) : Math.min(0.19 * W, 0.1 * H), top = wide ? 60 : 94;   // the cable, on a narrow window under the heading
  const drop = 0.32 * LARGE + 0.42 * letters / unit;   // under the lamp's flap
  return {
    letters, drop, x: W * (wide ? BESIDE : 0.5), name: top + unit * (HOOK * LARGE + drop), row: top + unit * (HOOK * SMALL + DROP + 0.05) + letters * QUIET * 0.7,
    near: H / (2 * tan * unit),
  };
}

/** Where the camera stands. */
export function tourView(tan: number, still: boolean) {
  const { width: W, height: H, small } = size, { x, name, drop, near: close } = measureTour(tan);
  return {
    angle: angleOf(lampAt(tour.place)), far: RADIUS + close * tour.back, up: heightAt(lampAt(tour.place)) - HOOK * LARGE - drop - EYE,
    slideX: still ? small ? 0.3 : 0.5 : 2 * x / W - 1, slideY: 1 - 2 * name / H - EYE / (close * tan),
  };
}
