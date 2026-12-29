// The main act: a letter has slipped, and Manbun puts it straight.
import { mix, type Vec3 } from '../lamps/maths.ts';
import { feet, go, J, S, set, state, type Look } from './body.ts';
import { TALL } from './figure.ts';
import { land, lastLetter, letters, spot, tallest, type Letter } from './letters.ts';
import { behindBack, calm, dry, fromShoulder, hand, hang, midfeet, onHip, onKnee, pick, plant, settle, shift, upright, walk } from './moves.ts';
import type { Act } from './player.ts';
import { between, one } from './sums.ts';

export const crooked = () => letters.find(l => Math.abs(l.ga) > 0.5);

interface Way {
  /** 1: from its right. */
  side: number;
  /** How much of its flank can be seen over the neighbour, and whether that is enough to push. If not, its raised corner is pressed. */
  show: number; push: boolean;
  /** Where to stand. */
  post: number;
}
/** On which side can this letter be reached? */
export function wayTo(l: Letter): Way | null {
  const i = letters.indexOf(l);
  let best: Way | null = null;
  for (const side of [1, -1]) {
    const next = letters[i + side];
    if (!next) continue;
    const show = l.top(side > 0 ? l.r - 6 : l.l + 6) - next.top(side > 0 ? next.l + 12 : next.r - 14), push = show > land.em * 0.1;
    const post = l.x + (side > 0 ? l.r : l.l) + side * (push ? 100 : 64);
    if (post < land.open || post > land.most + 12) continue;
    if (!best || show > best.show + land.em * 0.05) best = { side, show, push, post };
  }
  return best;
}
/** Any letter but the last, which carries the seat, and only one with room beside it. */
export function loosen() {
  const l = one(letters.filter(q => q !== lastLetter() && wayTo(q))), way = l && wayTo(l);
  if (way) Object.assign(l, { w: 6, z: 0.4, ga: between(5, 6.8) * (way.push ? way.side : -way.side) });
}

const about = (seconds: number) => seconds * between(0.72, 1.3);
const watch = (l: Letter) => (): Look => spot(l, l.wide / 2, l.top(l.wide / 2));

/** The pushing itself, from one side of one letter. */
class Shove {
  turn: number;
  /** How crooked it was. */
  tilt: number;
  /** Where the foot meets it, in the letter. */
  contact: [number, number];
  foot = feet[0];
  hips = 0;
  constructor(readonly l: Letter, readonly way: Way) {
    const { side, push, show } = way, edge = l.x + (side > 0 ? l.r : l.l);
    this.turn = -side;
    this.tilt = l.ga;
    this.contact = push ? [side > 0 ? l.r : l.l, l.top(side > 0 ? l.r - 6 : l.l + 6) - show * 0.6]
      : [side > 0 ? l.r - 17 : l.l + 17, tallest(edge - 24, edge + 24)];
  }
  /** The foot goes to the letter, or just short of it. The toe cap is 20 in front of the ball of the foot. */
  touch(short: boolean, dur: number) {
    const { side, push } = this.way, [x, y] = this.contact;
    Object.assign(this.foot, { mode: 'touch', gh: short ? -14 : push ? -8 : 0, yaw1: this.turn * 78 });
    go(this.foot, (): Vec3 => {
      const p = spot(this.l, x, y);
      return [p[0] + (push ? side * (short ? 46 : 20) : 0), p[1] + (short ? push ? 8 : 34 : 0), 0];
    }, dur, [0, short ? 24 : 0]);
  }
  /** The weight goes back onto the other foot. */
  *ready(): Act {
    const { side, push } = this.way;
    this.foot = feet[(feet[0].goal()[0] - feet[1].goal()[0]) * this.turn > 0 ? 0 : 1];
    const other = feet[1 - this.foot.i].goal()[0];
    this.hips = push ? other - side * 10 : other + side * 4;
    set({ roll: 0, lean: 4, bend: 0, tall: TALL - 14 });
    shift(this.hips, 0.3, true);
    yield 0.3;
  }
  /** `rest`: the share of the tilt that is left. */
  *shove(rest: number): Act {
    const { l, turn, tilt, way: { push, post } } = this;
    hang('N', 0.45);
    hang('F', 0.45);
    yield* this.ready();
    this.touch(true, 0.42);
    set({ lean: -12, tall: push ? 164 : TALL, yaw: turn * 70, frown: 1.2, mouth: -1, lidN: 4, lidF: 4, brN: 0, brF: -0.4 });
    hand('N', fromShoulder(pick('N'), 38, -58, 10), { curl: 1, bend: 20, out: 0.4 }, 0.5);
    hand('F', fromShoulder(pick('F'), -44, -50, 16), { curl: 0.2, bend: -25, out: 0.5 }, 0.5);
    yield about(0.52);
    this.touch(false, 0.24);
    yield () => this.foot.t === 1;
    Object.assign(l, { w: 13, z: 1 });
    set({ lean: push ? -20 : 15, tall: push ? 156 : TALL - 24 });
    shift(this.hips + turn * (push ? 8 : 12), 0.5, true);
    l.ga = tilt * 0.86;   // it resists
    yield about(0.42);
    l.ga = tilt * 0.93;
    yield 0.16;
    l.ga = tilt * 0.72;
    yield about(0.3);
    Object.assign(l, { w: 11, z: 0.62, ga: tilt * rest });   // it gives
    set({ lean: push ? -4 : 20 });
    shift(S.px.goal + turn * 9, 0.3, true);
    yield 0.42;
    plant(this.foot, post - turn * 4, 0.42);
    set({ ...upright, ...calm, yaw: turn * 56 });
    hang('N', 0.5);
    hang('F', 0.5);
    shift(post, 0.4, true);
    yield 0.46;
    state.gaze = watch(l);
  }
  /** The last bit. */
  *tap(): Act {
    const { l, turn, way: { post } } = this;
    state.gaze = watch(l);
    yield* this.ready();
    this.touch(true, 0.34);
    set({ lean: -6, frown: 0.6 });
    yield 0.38;
    this.touch(false, 0.12);
    yield 0.1;
    Object.assign(l, { w: 17, z: 0.32, ga: 0 });
    l.va -= Math.sign(l.a) * 14;
    yield 0.14;
    plant(this.foot, post - turn * 5, 0.42);
    set({ ...upright, ...calm });
    shift(post, 0.4, true);
    yield about(0.6);
  }
}

let fixes = 0;
/** The whole act once; later one shove and a look, or a second thought on the way home. */
export function* fix(l: Letter): Act {
  const way = wayTo(l);
  if (!way) {
    l.ga = 0;
    return;
  }
  const { side, post } = way, turn = -side, work = new Shove(l, way), { seat } = land;
  const how = !fixes++ ? 'whole' : Math.abs(seat - post) > 150 && Math.random() < 0.5 ? 'back' : 'short';
  state.gaze = watch(l);   // notices it, from the seat
  yield about(0.25);
  set({ ...dry, lean: S.lean.goal - 9 });
  if (state.seated) onKnee('N', 0.5);
  yield about(0.5);
  set(calm);
  yield* walk(post, turn, 0.75);
  state.gaze = watch(l);
  if (how === 'whole' || Math.random() < 0.35) {   // bends down to it
    set({ lean: 40, bend: 7, tall: 158, ...dry });
    shift(midfeet() + side * 14, 0.4, true);
    onKnee('N', 0.5);
    onKnee('F', 0.5);
    yield 0.42;
    set({ roll: turn * -11 });
    yield about(0.4);
  }
  yield* work.shove(how === 'short' ? 0 : 0.22);
  if (how === 'whole') {
    yield* measure(l, way);
    yield* walk(post, turn);
    yield* work.tap();
  } else {
    set({ roll: turn * 12, brN: 0.6 });
    yield about(0.75);
  }
  if (how === 'back') {   // walks off, stops, looks back over the shoulder
    set(calm);
    yield* walk(mix(post, seat, 0.5));
    yield* settle();
    state.gaze = watch(l);
    yield 0.7;
    set(dry);
    yield about(0.6);
    set(calm);
    yield* walk(post, turn, 0.85);
    yield* work.tap();
  }
  set({ ...calm, hp: 0.5, mouth: 0.35, smirk: 0.4, lidN: 3, lidF: 3 });
  behindBack('N', 0.6);
  state.gaze = null;
  yield about(how === 'whole' ? 1 : 0.7);
  set({ ...calm, hp: 0 });
  hang('N');
  hang('F');
  yield 0.3;
}
/** Steps back, tilts the head, takes the measure over the thumb with one eye shut, and is not sure. */
function* measure(l: Letter, { side, post }: Way): Act {
  const turn = -side, back = post + side * 44, there = watch(l);
  if (back > land.open && back < land.most - 18) yield* walk(back, turn);
  state.gaze = there;
  set({ lean: -6, roll: turn * 13, brN: 0.6 });
  yield about(0.6);
  onHip('F');
  hand('N', () => {
    const e = J.eyes, g = there(), far = Math.hypot(g[0] - e[0], g[1] - e[1]) || 1;
    return [e[0] + (g[0] - e[0]) / far * 150 + turn * 8, e[1] + (g[1] - e[1]) / far * 150 - 12, 30];
  }, { curl: 1, thumb: 1, abs: -8 }, 0.6);
  set({ roll: turn * -4, lidF: 14, lidN: 2, brF: -0.6, lean: 8 });
  yield about(1.25);
  set({ ...dry, roll: turn * -10 });
  yield about(0.4);
  hang('N', 0.5);
  hang('F', 0.5);
}
