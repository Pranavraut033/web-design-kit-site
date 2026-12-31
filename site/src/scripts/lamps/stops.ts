// How a visitor's hand moves "Who does what". The section is pinned for one stop of the page for each step (a few skills, jobs.css says how far apart).
// A turn of the wheel, a swipe or a key pulls the camera along with it and lets it stop at the next step, never further.
// scroll-snap-stop cannot do that: Chrome passes several stops on one turn of a wheel, and goes back to the old one after a small one.
// While the section is pinned nobody sees where the page itself is, so it only has to be brought to the right stop, without any motion.
import { bar } from '../shared.ts';
import { clamp } from './maths.ts';
import { home, size, steps } from './page.ts';
import { tour } from './tour.ts';

const QUIET_MS = 100;      // so long without input, and the hand has let go
const AGAIN_MS = 250;      // so soon a new flick can follow on the last one
const STEADY_MS = 650;     // a stream that stays as strong goes one further after so long
const SPIN_MS = 340;       // and a wheel with notches, turned on and on, after so long: about as fast as the camera is
const NOTCH_PX = 90;       // one notch of a wheel is a whole step, the finer steps of a trackpad pull
const SLIP_PX = 6;         // less is not meant, unless more follows: a slow notch of a mouse can be only 4 px
const REST_MS = 1500;      // so long it is remembered
const FLOW_MS = 120;       // the wheel's strength is taken over so long: single events are uneven, because the browser puts several into one

const last = steps.length - 1;
let changed = () => {}, listed = () => true;
/** Where the page is: -1 before the section, 0 pinned, 1 after it. */
let side = -1;
let wanted = 0;            // one further than the goal, when somebody was faster than the camera
let hand = false;          // the page moves by a hand, or runs on after it. Not by a link, the bar at the side or Back
let quiet = 0, quietFrame = 0;
let flow = 0, flowed = 0;  // how strong the wheel is now (px), and when it was last turned
let before = 0;            // how far it was turned then (px)
let rest = 0, rested = 0;  // what a movement too small for a step has left (px), and when

/** One movement of the hand. `done`: it has moved the camera on, or only ran in from outside. `leaving`: it goes out of the section. */
interface Turn { way: number; sum: number; done: boolean; leaving: boolean; since: number; most: number; least: number }
let turn: Turn | null = null;

/** Of the section on the page (px): where it is pinned first, and how far apart the stops are. Read anew, because things above it can grow. */
function stops() {
  const box = home!.jobs.getBoundingClientRect();
  return { first: box.top + scrollY, step: (box.height - home!.rig.offsetHeight) / Math.max(1, last) };
}
const bring = () => {
  const { first, step } = stops();
  scrollTo({ top: first + tour.goal * step, behavior: 'instant' });
};
export const pinned = () => side === 0 && !listed();
/** The window or the page above has changed: still at the same step. */
export const holdStop = () => { if (pinned()) bring(); };

/** To this step, from wherever the page is. */
export function goTo(i: number) {
  tour.goal = wanted = clamp(i, 0, last);
  tour.lean = 0;
  turn = null;
  rest = 0;
  side = 0;
  hand = false;
  if (!listed()) bring();
  changed();
}
const ends = (way: number) => way < 0 ? tour.goal === 0 : tour.goal === last;
const there = () => Math.abs(tour.place - tour.goal) < 0.12;
/** One further. While the camera is still on its way, this waits for it to arrive. */
function further(way: number) {
  wanted = clamp(tour.goal + way, 0, last);
  tour.lean = 0;
  if (there() || Math.sign(tour.goal - tour.place) !== way) take();
  changed();
}
function take() {
  if (wanted === tour.goal) return;
  tour.goal = wanted;
  bring();
  changed();
}
/** Once for each picture. */
export const goOn = () => { if (there()) take(); };

function pull(px: number) {
  if (there() || tour.lean) tour.lean = clamp(px / stops().step, -1, 1);
  changed();
}

function letGo() {
  if (finger?.moved) return;   // it rests on the screen
  hand = false;
  if (turn && !turn.done && !turn.leaving) {
    if (Math.abs(turn.sum) > SLIP_PX) further(turn.way);
    else { rest = turn.sum; rested = flowed; }
  }
  tour.lean = 0;
  turn = null;
  if (pinned()) bring();
  changed();
}
function keepOn() {
  clearTimeout(quiet);
  cancelAnimationFrame(quietFrame);
  // The browser brings input once for each picture. On a slow machine that is late, so two pictures without any have to pass as well.
  quiet = window.setTimeout(() => { quietFrame = requestAnimationFrame(() => { quietFrame = requestAnimationFrame(letGo); }); }, QUIET_MS);
}

function wheel(e: WheelEvent) {
  if (listed() || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return;
  const px = e.deltaY * (e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? size.height : 1), way = Math.sign(px), much = Math.abs(px), now = e.timeStamp;
  const faded = turn?.way === way ? flow * Math.exp((flowed - now) / FLOW_MS) : 0;
  // A flick on a trackpad comes in small steps close together that get weaker. A notch is large, and like the one before it.
  const notch = much >= NOTCH_PX && (much === before || now - flowed > 40 && much > before * 0.95);
  const kept = way === Math.sign(rest) && now - rested < REST_MS && much > 1.5 ? rest : 0;   // 1.5: not the last crumbs of a flick
  flow = faded + much;
  flowed = now;
  before = much;
  hand = true;
  keepOn();
  // What runs on after a flick only gets weaker. Stronger again, or about as strong for long, is a new one.
  const age = turn ? now - turn.since : 0;
  if (turn) turn.least = age < AGAIN_MS ? flow : Math.min(turn.least, faded);
  if (!turn || turn.way !== way || turn.done && (age > AGAIN_MS && flow > turn.least * 3 + 20 || age > (notch ? SPIN_MS : STEADY_MS) && flow > turn.most * (notch ? 0.6 : 0.7))) {
    turn = { way, sum: kept, done: side !== 0, leaving: side === 0 && ends(way), since: now, most: 0, least: Infinity };
  }
  rest = 0;
  turn.most = Math.max(turn.most, flow);
  if (side || turn.leaving) return;
  if (e.cancelable) e.preventDefault();
  if (turn.done) return;
  turn.sum += px;
  if (much < NOTCH_PX && Math.abs(turn.sum) < stops().step) pull(turn.sum);
  else {
    Object.assign(turn, { done: true, since: now });
    further(way);
  }
}

const ON = ['ArrowDown', 'ArrowRight', 'PageDown', ' '], BACK = ['ArrowUp', 'ArrowLeft', 'PageUp'];
function key(e: KeyboardEvent) {
  const at = e.target instanceof Element ? e.target : null, way = ON.includes(e.key) ? e.key === ' ' && e.shiftKey ? -1 : 1 : BACK.includes(e.key) ? -1 : 0;
  if (!way || listed() || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || at?.closest('input, textarea, select, [contenteditable], dialog:modal') && !(at === dots && e.key === ' ') || e.key === ' ' && at?.closest('button, summary')) return;
  hand = true;
  keepOn();
  if (side) return;
  if (ends(way) && !(e.repeat && !there())) {
    turn = { way, sum: 0, done: false, leaving: true, since: performance.now(), most: 0, least: 0 };
    return;
  }
  e.preventDefault();
  further(way);
}

/** The row of dots. A finger never reaches the slider itself (jobs.css), or a swipe that begins there would move it to wherever it began. */
const dots = home?.rig.querySelector<HTMLInputElement>('.tour-row input');
const onDots = (x: number, y: number) => {
  const r = dots!.getBoundingClientRect();
  return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
};
function toDot(x: number) {
  const r = dots!.getBoundingClientRect(), half = 7;   // of the large dot
  goTo(Math.round((x - r.left - half) / (r.width - 2 * half) * last));
}
/** `along`: it slides along the row of dots. */
let finger: { x: number; y: number; moved: boolean; px: number; back: boolean; along: boolean } | null = null;
function touch(e: TouchEvent) {
  const [t] = e.touches, zoomed = (visualViewport?.scale ?? 1) > 1.01;
  finger = side || listed() || zoomed || e.touches.length > 1 ? null : { x: t.clientX, y: t.clientY, moved: false, px: 0, back: false, along: false };
  if (finger && turn) letGo();
}
function drag(e: TouchEvent) {
  if (!finger) return;
  const [t] = e.touches, x = finger.x - t.clientX, y = finger.y - t.clientY, px = Math.abs(x) > Math.abs(y) ? x : y;
  if (!finger.moved && Math.abs(px) < 3) return;
  if (!finger.moved && px === x && onDots(finger.x, finger.y)) finger.along = true;
  if (finger.along) {
    if (e.cancelable) e.preventDefault();
    return toDot(t.clientX);
  }
  if (!finger.moved && ends(Math.sign(px))) {   // out of the section: that is the browser's own scrolling
    if (px === y) turn = { way: Math.sign(px), sum: 0, done: false, leaving: true, since: performance.now(), most: 0, least: 0 };
    finger = null;
    return;
  }
  if (e.cancelable) e.preventDefault();
  finger.back = Math.abs(px - finger.px) > 1 ? Math.sign(px - finger.px) !== Math.sign(px) : finger.back;
  finger.px = px;
  finger.moved = true;
  pull(ends(Math.sign(px)) ? 0 : px);
}
function lift() {
  if (finger?.moved) {
    if (finger.back || Math.abs(finger.px) < SLIP_PX) tour.lean = 0;
    else further(Math.sign(finger.px));
    keepOn();
  }
  finger = null;
}

function scrolled() {
  if (listed() || innerWidth !== seenWidth || innerHeight !== seenHeight) return;   // a new window size: measure() brings it back to its stop
  const { first, step } = stops(), y = scrollY - first, now = y < -1 ? -1 : y > step * last + 1 ? 1 : 0;
  if (hand) keepOn();
  if (turn?.leaving && Math.sign(y - tour.goal * step) === turn.way) { side = now; return; }
  if (now && !(hand && now === -side)) {   // a hand that is so quick that it would jump over the whole section stands at its nearest end
    side = now;
    tour.goal = wanted = now < 0 ? 0 : last;
    tour.lean = 0;
    changed();
    return;
  }
  if (hand) {   // it came in from outside, or runs on: it stands at the first step it meets
    if (side && turn) Object.assign(turn, { done: true, leaving: false, since: performance.now(), most: 0, least: Infinity });
    side = 0;
    if (Math.abs(y - tour.goal * step) > 1) bring();
    return;
  }
  side = 0;
  if (Math.abs(y - tour.goal * step) <= step / 2) return keepOn();
  tour.goal = wanted = Math.round(y / step);
  keepOn();
  changed();
}
let seenWidth = innerWidth, seenHeight = innerHeight;
/** After the window has changed. */
export function measureStops() {
  seenWidth = innerWidth;
  seenHeight = innerHeight;
  holdStop();
}

/** `moved` runs after every change that the picture has to follow, `plain` says whether the steps are a plain list. */
export function startStops(moved: () => void, plain: () => boolean) {
  if (!home) return;
  changed = moved;
  listed = plain;
  const free = () => { hand = false; };
  home.jobs.addEventListener('wheel', wheel, { passive: false });
  bar.addEventListener('wheel', wheel, { passive: false });   // it lies over the section
  addEventListener('wheel', e => { if (![home!.jobs, bar].some(part => part.contains(e.target as Node))) wheel(e); }, { passive: true });
  addEventListener('keydown', key);
  home.rig.addEventListener('click', e => { if (e.target !== dots && !listed() && e.detail && !(e.target as Element).closest('button, a') && onDots(e.clientX, e.clientY)) toDot(e.clientX); });
  home.rig.addEventListener('touchstart', touch, { passive: true });
  home.rig.addEventListener('touchmove', drag, { passive: false });
  home.rig.addEventListener('touchend', lift, { passive: true });
  home.rig.addEventListener('touchcancel', lift, { passive: true });
  addEventListener('touchmove', () => { hand = true; keepOn(); }, { passive: true });
  for (const type of ['click', 'hashchange', 'popstate']) addEventListener(type, free, { capture: true });
  new IntersectionObserver(([e]) => document.documentElement.classList.toggle('touring', e.isIntersecting && !listed()), { rootMargin: '-90% 0px 0px' }).observe(home.jobs);   // it reaches the bottom of the window: hides "Back to top"
  addEventListener('scroll', scrolled, { passive: true });
  scrolled();
}
