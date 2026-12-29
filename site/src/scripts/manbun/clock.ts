// Manbun, the pickiest in the room, lives on a heading. This is its clock, the size of the word and the visitor; the acts are in the files beside it.
import { feet, hands, J, reach, S, set, settleSprings, solve, state } from './body.ts';
import { judge, poked } from './asked.ts';
import { draw, lamp } from './draw.ts';
import { figure, frontGroup } from './layers.ts';
import { cutWord, ground, land, letters, measureWord } from './letters.ts';
import { after, coverEyes, life, stay } from './life.ts';
import { dangle, ponder, seatPose } from './moves.ts';
import { play, start } from './player.ts';
import { clearSheets, useArt, type Kind } from './sheets.ts';
import { tick } from './tick.ts';

const STEP = 1 / 240;
const still = matchMedia('(prefers-reduced-motion: reduce)');
let word: HTMLElement;
/** What Manbun is given by the page. */
interface Around {
  /** Drawings of the two pages. */
  pages: Record<Kind, Element>;
  /** Runs when Manbun has seen one of them. */
  say(kind: Kind): void;
  /** The light of now. x and y: the way to it, y down, together 1 long. */
  light(): typeof lamp;
}
let around: Around;
/** Out of motion's way: set by the event alone, a list that is also read every frame can miss its own. */
let calm = still.matches;
let seen = false, begun = false;
/** A page asked for before Manbun was in view. */
let early: Kind | null = null;
let frame = 0, then = 0;
/** After this it sits still for good, and nothing is left to draw. */
let restsAt = 0;

/** One picture, in the light of this moment. */
function picture() {
  Object.assign(lamp, around.light());
  draw();
}
function loop(now: number) {
  frame = 0;
  const gap = Math.min(0.05, then ? (now - then) / 1000 : 1 / 60), n = Math.ceil(gap / STEP - 1e-6);
  then = now;
  for (let i = 0; i < n; i++) tick(gap / n);
  picture();
  if (state.quiet && !play.act && state.clock > restsAt) {
    then = 0;
    return;
  }
  if (play.act) restsAt = state.clock + 2.5;
  wake();
}
function wake() {
  if (begun && seen && !document.hidden && !calm) frame ||= requestAnimationFrame(loop);
  else {
    cancelAnimationFrame(frame);
    frame = then = 0;
  }
}

/** Runs f without breath, blinks and glances. */
function quietly(f: () => void) {
  const was = state.quiet;
  state.quiet = true;
  state.blink = 0;
  f();
  state.quiet = was;
}
/** Without motion the act is played to the pose that tells it before anything is drawn. */
function showPose(kind: Kind) {
  clearSheets();
  start(judge(kind, around.say));
  quietly(() => {
    for (let n = 0; n < 9600 && play.act && !play.told; n++) tick(STEP);
    play.act = null;
    for (let n = 0; n < 480; n++) tick(STEP);
  });
  picture();
}
/** Simply there, on the seat. */
function skipArrival() {
  quietly(() => {
    play.act = state.ramp = null;
    Object.assign(state, { free: false, behind: false, climbed: 4, seated: true, face: 1 });
    set({ px: land.seat - 3, py: ground(land.seat) + 25, yaw: 50, shade: 1 });
    settleSprings();
    solve();
    feet.forEach((m, i) => {
      Object.assign(m, { mode: 'hang', gh: -4, h: -4, yaw: 58, yaw0: 58, yaw1: 58, goal: dangle(i, i ? 0 : 1), t: 1, v0: [0, 0, 0] });
      m.p = m.goal();
    });
    reach();
    seatPose(false, ponder[0]);
    if (state.generic) coverEyes();
    settleSprings();
    for (const m of hands) Object.assign(m, { t: 1, v0: [0, 0, 0] });
    for (let n = 0; n < 500; n++) tick(STEP);
  });
}

function begin() {
  figure.style.cursor = calm ? '' : 'pointer';
  if (calm) {
    const { asking } = play;
    clearSheets();
    for (const l of letters) l.ga = l.a = l.va = 0;
    skipArrival();
    picture();
    if (asking) show(asking);
  } else if (!play.act) start(after());
  wake();
}
/** A new size: large type keeps its place in units and simply goes on. Small type has other proportions, so Manbun fades out and is on the seat. */
function resize() {
  const { em, px, wide } = land;
  measureWord();
  if (!begun || (Math.abs(em - land.em) < 0.5 && px === land.px && Math.abs(wide - land.wide) < 1)) return;
  for (const l of letters) l.drawn = null;
  if (Math.abs(em - land.em) >= 0.5) {
    const { asking } = play;
    clearSheets();
    for (const l of letters) l.ga = 0;
    skipArrival();
    if (!calm) {
      start(after());
      frontGroup.animate([{ opacity: 0 }, { opacity: 1 }], 350);
    }
    if (asking) show(asking);
  }
  if (J.knee.length) picture();
  wake();
}

function clicked() {
  if (calm || state.behind) return;
  state.glance = state.clock + (play.asking ? 1 : 2);
  if (play.asking) {   // while a page is judged only the brow answers: what was asked for goes on
    S.brN.speed += 40;
    if (Math.random() < 0.5) state.blink = state.clock + 0.25;
  } else start(poked());
  wake();
}
function pointed(e: PointerEvent) {
  const m = e.pointerType !== 'touch' && (frontGroup as SVGGraphicsElement).getScreenCTM();
  if (!m) return;
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  state.pointer = [p.x, -p.y];
  if (state.clock > state.heed + 3) state.heed = state.clock + 1.1;
}

/** Shows Manbun a page. */
export function show(kind: Kind) {
  if (!begun) {
    early = kind;
    return;
  }
  if (calm) showPose(kind);
  else start(judge(kind, around.say));
  play.asking = kind;
  wake();
}
/** Sit still, or carry on. */
export function rest(on: boolean) {
  Object.assign(state, { quiet: on, free: false });
  if (calm || !begun) return;
  if (on) for (const l of letters) l.ga = 0;
  start(on ? stay() : life());
  restsAt = state.clock + 2.5;
  wake();
}

/** The page has taken on the generic look, or lost it. */
export function turnGeneric(on: boolean) {
  if (on === state.generic) return;
  state.generic = on;
  if (!begun) return;
  if (calm) begin();
  else if (!state.quiet && !play.asking) start(after());
  wake();
}

/** Puts Manbun on a word. */
export function openManbun(on: HTMLElement, by: Around) {
  word = on;
  around = by;
  useArt(by.pages);
  cutWord(word);
  measureWord();
  const arrival = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting || begun) return;
    begun = true;
    arrival.disconnect();
    solve();
    begin();
    if (early) show(early);
  }, { threshold: 0.25 });
  // Manbun stands far above the word, so the acts go on until the head has left the window too.
  const view = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    wake();
  }, { rootMargin: '0px 0px 350px 0px' });
  document.fonts.ready.then(() => {
    resize();
    arrival.observe(word);
    view.observe(word);
    new ResizeObserver(resize).observe(word);
  });
  addEventListener('pointermove', pointed, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { state.pointer = null; });
  figure.addEventListener('click', clicked);
  document.addEventListener('visibilitychange', wake);
  still.addEventListener('change', e => {
    calm = e.matches;
    if (begun) begin();
  });
}
