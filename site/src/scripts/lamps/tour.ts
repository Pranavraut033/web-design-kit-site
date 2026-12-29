// "Who does what": the cable with a lamp for each skill, and the camera that swings along it. The cable is an arc round the middle of the
// stage, the camera stands outside it and looks in. The lamp it is at comes down and forward, larger than the others, and so does its name.
// No page in here.
import { clamp, mix, near, type Vec3 } from './maths.ts';
import { names, size } from './page.ts';

const COUNT = names.length;
const GAP = 0.35;                              // from lamp to lamp
const TURN = 1.1 / Math.max(1, COUNT - 1);     // the same as an angle. All of them stay in front of the open side of the curtain
const RADIUS = GAP / TURN, HEIGHT = 3.3;
const SMALL = 0.21, LARGE = 0.38;              // a lamp in the row, and the one the camera is at. Their hooks grow with them
const DROP = 0.1;                              // how far a name hangs under its lamp in the row
const QUIET = 0.24;                            // how large its letters are there, next to those of the lit one
const HOOK = 0.43, EYE = 0.06;                 // the eye is a little lower than the lit name, and sees into the lamp
const QUICK = 12, FASTEST = 14;                // of the swing: one lamp further takes about 0.4 seconds. FASTEST: lamps in a second, on a long way
const BESIDE = 0.765;                          // where the lit name is across a wide window: the page stands on its left, under the lamps that are on already

/** `place`: which lamp the camera is at, 2.5 is half way between two. `goal`: at which it stops next. `lean`: how far the visitor's hand has
 *  pulled it on from there, -1 to 1. `back`: how far it has drawn back, 1 is close. */
export const tour = { place: 0, speed: 0, goal: 0, lean: 0, back: 1 };

/** One picture further. It never overshoots and keeps its speed when the goal changes on the way. */
export function swingOn(d: number) {
  const to = tour.goal + tour.lean, off = tour.place - to, c = tour.speed + QUICK * off, fade = Math.exp(-QUICK * d);
  const speed = clamp((tour.speed - QUICK * c * d) * fade, -FASTEST, FASTEST);
  tour.place = Math.abs(speed) === FASTEST ? tour.place + speed * d : to + (off + c * d) * fade;
  tour.speed = speed;
  // It draws back while it is on a long way. Not so far that the end of the curtain shows.
  tour.back += (Math.min(1.3, 1 + 0.12 * Math.log2(1 + (speed / 5) ** 2)) - tour.back) * near(d, 0.14);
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
 *  first and after the last name the row goes on with lamps that have none. */
export function nameOf(i: number, n: number) {
  const first = Math.round(tour.place) - (n >> 1);
  return first + (((i - first) % n) + n) % n;
}
/** How near the camera is to a lamp: 1 at it, 0 at the next one. */
export const nearTo = (name: number) => clamp(1 - Math.abs(name - tour.place)) ** 2.5;
/** How large a lamp is, how far its name hangs under it, how large that is next to --letters. */
export function hangs(name: number, tan: number) {
  const k = nearTo(name);
  return { scale: mix(SMALL, LARGE, k), drop: mix(DROP, measureTour(tan).drop, k), letters: mix(QUIET, 1, k) };
}

/** The page being built stands beside the words, else under them (building.css asks the same). */
export const beside = () => size.width * 10 > size.height * 11;
/** So low that it takes the whole height, and only the lit name has room. */
export const low = () => beside() && size.height <= 500;

/** What the page has to know of it, for this window (px): how large the lit letters are, where their middle is, and where the row of small names ends. */
export function measureTour(tan: number) {
  const { width: W, height: H } = size, wide = beside(), gap = wide ? Math.min(0.15 * W, 0.3 * H) : 0.3 * W, unit = gap / GAP;
  const letters = wide ? Math.min(0.088 * W, (low() ? 0.19 : 0.155) * H) : Math.min(0.2 * W, 0.12 * H), top = wide ? 60 : 94;   // the cable, on a narrow window under the heading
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
    angle: angleOf(tour.place), far: RADIUS + close * tour.back, up: heightAt(tour.place) - HOOK * LARGE - drop - EYE,
    slideX: still ? small ? 0.3 : 0.5 : 2 * x / W - 1, slideY: 1 - 2 * name / H - EYE / (close * tan),
  };
}
