// What Manbun can do with its body: hold a hand somewhere, stand up, walk, sit down, climb up from behind the letters.
import { clamp, mix, type Vec3 } from '../lamps/maths.ts';
import { bun, feet, go, hands, J, me, near, S, set, solve, state, STIFF_HIP, STIFF_LEAN, type Foot, type Grip, type Hand, type Look } from './body.ts';
import { TALL } from './figure.ts';
import { ground, hold, land, lastLetter, letters, spot, tallest } from './letters.ts';
import type { Act } from './player.ts';
import { add, one } from './sums.ts';

// ---------- Faces ----------
export const calm = { lidN: 0, lidF: 0, brN: 0, brF: 0, frown: 0, mouth: -0.4, smirk: 0, roll: 0 };
export const dry = { ...calm, brN: 0.9, brF: -0.5, frown: 0.4, lidF: 3, lidN: 1, mouth: -0.8 };
export const upright = { tall: TALL, lean: 3, bend: 0, tilt: 0, twist: 0 };
/** Straight ahead, over the page. */
export const ahead = (): Look => [J.eyes[0] + Math.sign(J.f[0] || 1) * 300, J.eyes[1] - 40];

// ---------- Hands ----------
/** N is the hand nearer to the visitor, F the far one. A number is the hand itself. */
type Which = 'N' | 'F' | number;
export const pick = (w: Which) => w === 'N' ? near() : w === 'F' ? 1 - near() : w;
const sideOf = (i: number) => i ? -1 : 1;

export function hand(w: Which, goal: () => Vec3, { top = false, ...g }: Partial<Grip> & { top?: boolean } = {}, dur = 0.55, arc?: Hand['arc']) {
  const m = hands[pick(w)];
  m.top = top;
  m.g = { curl: 0.35, fold: 0, thumb: 0, bend: 0, out: 0, abs: null, ...g };
  m.tap = null;
  go(m, goal, dur, arc);
  return m;
}
/** A place seen from the shoulder: so far forward, up, and out to the side. */
export const fromShoulder = (i: number, forward: number, up: number, out: number) => (): Vec3 =>
  add(add([J.sh[i][0], J.sh[i][1] + up, J.sh[i][2]], J.f, forward), J.l, sideOf(i) * out);
/** Hangs down, and swings against the leg of its side. */
export function hang(w: Which, dur = 0.7) {
  const i = pick(w), raised = J.wrist.length > 0 && J.wrist[i][1] > J.sh[i][1] - 60;
  hand(i, () => {
    const step = state.seated ? 0 : clamp((feet[i].p[0] - S.px.v) * Math.sign(J.f[0] || 1), -60, 60) * -1.05;
    return add(add([J.sh[i][0], J.sh[i][1] - 117 + Math.abs(step) * 0.22, J.sh[i][2]], J.f, 6 + step), J.l, sideOf(i) * 9);
  }, { curl: 0.42, bend: 10 }, dur, raised ? [J.s * 40, 0] : undefined);
}
export const chin = (dur = 0.7, arc?: Hand['arc']) =>
  hand('N', () => [J.neck[0] + J.s * 15, J.neck[1] - 21, 20], { curl: 0.66, fold: 1, abs: 99 }, dur, arc);
export function onKnee(w: Which, dur = 0.7) {
  const i = pick(w);
  hand(i, () => add(J.knee[i], [J.f[0] * -19, 23, J.f[2] * 6]), { curl: 0.45, abs: -56, thumb: 0.1 }, dur);
}
/** In front of the belly, out of the way of a rising knee. */
export const lap = (w: Which, dur: number) => hand(w, () => [J.P[0] + J.s * 66, J.P[1] + 40, -20], { curl: 0.45, abs: -40 }, dur);
export function onHip(w: Which, dur = 0.6) {
  const i = pick(w);
  hand(i, () => add(add(add(J.P, J.l, sideOf(i) * 30), J.f, -15), [0, 20, 0]), { curl: 0.55, abs: -48, out: 0.3 }, dur);
}
export const behindBack = (w: Which, dur = 0.7) => hand(w, () => add(add(J.P, J.f, -40), [0, 34, 0]), { curl: 0.7, bend: -50 }, dur);
/** Down on the letter behind the seat, to lean on. */
export const lean = (w: Which, top: number, dur: number) => hand(w, () => [S.px.v - 34, top + 9, 20], { curl: 0.1, abs: -96, out: 0.25 }, dur);

// ---------- Feet and weight ----------
/** One step: the foot goes to the nearest place that carries it. Gives back where that is. */
export function plant(m: Foot, x: number, dur = 0.44, yaw = state.face * 66, lift = 0, from?: number) {
  const to = hold(x, from), was = m.p[1], top = tallest(m.p[0], to.at) + 9;
  Object.assign(m, { lev0: m.mode === 'plant' ? m.lev : to.y, mode: 'plant', l: to.l, lev: to.y, landed: false, stride: clamp(Math.abs(to.at - m.p[0]) / 70), yaw1: yaw });
  go(m, () => spot(to.l, to.x, to.y), state.behind ? dur : Math.max(dur, Math.abs(was - to.y) / 230), [0, Math.max(12, lift, Math.min(top - Math.max(was, to.y), 60))]);
  m.ease = to.y > was + 8 ? [0.2, 1, 0, 0.7] : to.y < was - 8 ? [0, 0.8, 0.3, 1] : undefined;   // up a step first, down it last
  return to.at;
}
/** Hangs from the seat. `far`: how much further out. */
export const dangle = (i: number, far = 0) => (): Vec3 => {
  const f = J.f[0], { swing } = feet[i];
  return [J.hip[i][0] + f * (82 + 16 + far * 5) + f * swing * 50, J.hip[i][1] - 98 + Math.abs(swing) * 9 - far * 3, 0];
};
function dangleFrom(m: Foot, far: number, dur: number, arc: Foot['arc']) {
  Object.assign(m, { mode: 'hang', gh: -4, yaw1: 58 });
  go(m, dangle(m.i, far), dur, arc);
}

export const midfeet = () => (feet[0].goal()[0] + feet[1].goal()[0]) / 2;
export const shift = (to: number, dur: number, soft?: boolean) => { state.ramp = { from: S.px.goal, to, t: 0, dur, soft }; };

/** From the seat, from behind the letters, or with a foot in the air. */
export function* standUp(): Act {
  if (state.behind) yield* climb();
  if (state.seated) {
    state.ramp = null;
    state.free = false;
    const n = near(), f = 1 - n, { seat } = land, top = ground(seat), then = state.gaze;
    // A hand on the letter behind, one foot up onto the edge, then the other; the weight goes over them, then it rises.
    state.gaze = () => [seat + 130, top + 40];
    for (const m of feet) m.swing = 0;
    set({ lean: 26, bend: 6, twist: 0, yaw: 56, ...calm });
    lean(n, top, 0.4);
    lap(f, 0.4);
    yield 0.08;
    shift(seat - 60, 0.4, true);   // the hips make room first, so that no foot has to pass through them
    S.py.goal = top + 40;
    yield 0.16;
    for (const [i, to] of [[f, seat + 8], [n, seat - 6]]) {
      if (feet[i].mode === 'plant') continue;
      plant(feet[i], to, 0.4, 58);
      feet[i].arc = [4, 20];
      yield 0.3;
    }
    yield 0.06;
    shift(midfeet() - 14, 0.42, true);
    S.py.goal = top + 46;
    set({ lean: 44 });
    yield 0.2;
    state.seated = false;
    riseFrom(S.py.speed);
    yield 0.16;
    set({ lean: 2 });
    hang(n, 0.6);
    hang(f, 0.6);
    state.gaze = then;
    yield 0.26;
  }
  S.lean.stiff = STIFF_LEAN;
  S.py.stiff = STIFF_HIP;
  for (const m of feet) m.swing = 0;
  for (const m of feet) {
    if (m.mode === 'plant') continue;
    plant(m, S.px.v + state.face * (m.i === near() ? -14 : 16), 0.36);
    yield 0.36;
  }
}
/** The height of the hip is from now on counted from the lower foot. */
function riseFrom(speed: number) {
  S.tall.v = S.py.v - Math.min(feet[0].lev, feet[1].lev);
  S.tall.speed = speed;
  set({ tall: TALL });
}

/** The body comes to rest where it is, from any pose: half up or half down it sits, a foot in the air is put down, a wide step is closed. */
export function* settle(): Act {
  if (state.seated) {
    yield* sit();
    seatPose();
    return;
  }
  yield* standUp();
  yield () => feet.every(m => m.t === 1);
  const [a, b] = feet.map(m => m.goal()[0]);
  if (Math.abs(a - b) > 40) {
    const m = feet[Math.abs(a - S.px.v) > Math.abs(b - S.px.v) ? 0 : 1], x = feet[1 - m.i].goal()[0];
    shift(x, 0.3, true);
    yield 0.16;
    plant(m, x + Math.sign(m.p[0] - x) * 28, 0.38);
    yield 0.3;
  }
  shift(midfeet(), 0.35, true);
  set({ ...upright, yaw: state.face * 50 });
  hang(0);
  hang(1);
  yield 0.3;
}

/** `backing`: up to this far it goes backwards. A step or two back is fine, a whole walk is done forwards. */
export function* walk(to: number, facing?: number, hurry = 1, backing = 190): Act {
  if (state.behind || state.seated || feet.some(m => m.mode !== 'plant')) yield* standUp();
  const x = clamp(to, land.least, land.most), d = Math.sign(x - midfeet()) || 1, far = Math.abs(x - midfeet());
  const face = facing ?? (far > 26 ? d : state.face);
  if (face !== d && far > backing) {
    yield* walk(x, d, hurry);
    yield* walk(x, face, hurry);
    return;
  }
  const turning = face !== state.face;
  state.face = face;
  if (far < 14 && !turning) return;
  set(upright);
  hang(0, 0.6);
  hang(1, 0.6);
  if (turning) {
    state.gaze = () => [S.px.v + state.face * 260, J.eyes[1] - 60];
    set({ twist: face * 16 });
    yield 0.16;
    set({ yaw: face * 30 });
  } else set({ yaw: face * 60 });
  let m = feet[0].goal()[0] * d < feet[1].goal()[0] * d ? feet[0] : feet[1];
  const first = feet[1 - m.i].goal()[0];
  shift(mix(S.px.goal, first, 0.75), 0.2, true);   // the weight goes onto the other foot before this one can leave
  set({ tilt: 0 });
  yield 0.17;
  for (let left = 2, k = 1; left && k <= 30; k++) {
    const stance = feet[1 - m.i], sx = stance.goal()[0], need = (x + d * 15 - sx) * d;
    let at = sx + d * Math.min(82, Math.max(50, need / Math.ceil(need / 82)));
    if (left < 2) {
      at = x - d * 15;
      left = 0;
    } else if (need <= 88) {
      at = sx + d * Math.max(26, need);
      left = 1;
    }
    const step = Math.abs(hold(at, sx).y - m.lev) > 12, dur = ((step ? 0.56 : 0.45) + (turning && k < 2 ? 0.05 : 0)) * hurry;
    const got = plant(m, at, dur, undefined, 0, sx);
    set({ yaw: state.face * (left ? 60 : 50), lean: left ? 3 * d * state.face : 1 });
    if (k > 1) set({ twist: 0 });
    else state.gaze = () => [S.px.v + state.face * 240, J.eyes[1] - 90];
    if (left) shift((got + sx) / 2 + d * 5, dur);
    else shift((got + sx) / 2, dur * 0.95);
    yield dur * 0.94;
    m = stance;
  }
  set({ lean: 2, twist: 0 });
  yield 0.12;
}

export function* sit(): Act {
  const { seat } = land, top = ground(seat);
  if (state.seated) {
    S.py.goal = top + 25;
    for (const m of feet) {
      if (m.mode === 'hang') continue;
      dangleFrom(m, m.i === near() ? 0 : 1, 0.5, [26, 24]);
      yield 0.3;
    }
    shift(seat - 3, 0.5, true);
    return;
  }
  yield* walk(seat - 2, 1);
  // Bends the knees, a hand finds the letter behind, then one leg goes over the edge and the other follows.
  state.face = 1;
  const n = near();
  state.gaze = () => [seat + 120, top - 60];
  set({ yaw: 56, lean: 36, bend: 7, tall: 120 });
  shift(seat - 48, 0.6, true);
  lap(1 - n, 0.6);
  yield 0.3;
  lean(n, top, 0.45);
  yield 0.12;
  state.seated = true;
  S.py.goal = top + 27;
  S.py.stiff = 9;
  yield 0.42;
  const first = feet[0].goal()[0] > feet[1].goal()[0] ? 0 : 1;
  for (const i of [first, 1 - first]) {
    if (i !== first) shift(seat - 3, 0.6, true);
    dangleFrom(feet[i], i === near() ? 0 : 1, 0.56, [8, 34]);
    yield 0.32;
  }
  set({ lean: 18 });
  S.py.goal = top + 25;
  S.py.stiff = 13;
  yield 0.34;
}
/** Two looks for each way to sit; one of each pair is the sidelong look of the first sketch. */
export const ponder: (() => Look)[] = [() => [J.eyes[0] + 300, J.eyes[1] - 90, -0.9], () => [J.eyes[0] + 190, J.eyes[1] - 170]];
const guard: (() => Look)[] = [() => [J.eyes[0] - 260, J.eyes[1] - 170], () => [J.eyes[0] - 220, J.eyes[1] - 60, 0.9]];
/** Chin in hand with the elbow on the knee and the ankles crossed, or (alert) both hands down and an eye on the heading. */
export function seatPose(alert = false, look?: () => Look, arc?: Hand['arc']) {
  set({ yaw: alert ? 40 : 50, lean: alert ? 16 : 32, bend: alert ? 3 : 10, twist: 0, tilt: 0, ...calm });
  if (alert) onKnee('N', 0.8);
  else chin(0.8, arc);
  onKnee('F', 0.7);
  state.gaze = look ?? one(alert ? guard : ponder);
  if (!state.seated) return;
  for (const m of feet) if (m.mode === 'hang') go(m, dangle(m.i, m.i === near() ? alert ? 0 : 3 : alert ? 1 : -3), 0.9);
}

/**
 * Up from behind the first n in about two seconds, before anybody has scrolled on: both hands over the edge, one look at the visitor, up.
 * Nothing is done twice when this is broken off and taken up again. `peek`: only as far as the eyes.
 */
export function* climb(peek = false): Act {
  const l = land.above ? lastLetter() : letters[2], half = (l.r - l.l) / 2, middle = l.l + half, x = l.x + middle;
  const wide = Math.min(Math.max(30, half - 15), half - 3), top = l.top(middle);
  const grip = (i: number) => (): Vec3 => {
    const u = middle + sideOf(i) * wide, p = spot(l, u, l.top(u));
    return [p[0], p[1] + 5, 12];
  };
  if (state.climbed < 1) {
    waitBelow(x, top, grip);
    state.climbed = 1;
  }
  let was = state.clock;
  while (hands.some(m => m.rise < 1)) {   // the second hand sets off when the first is half way
    const h = (state.clock - was) / 0.24;
    was = state.clock;
    if (hands[1].rise > 0.5) hands[0].rise = Math.min(1, hands[0].rise + h);
    hands[1].rise = Math.min(1, hands[1].rise + h);
    yield 0;
  }
  /** Is this part of the way still to be gone? */
  const next = (n: number) => state.climbed < n && !!(state.climbed = n);
  if (next(7) || peek) {
    l.vd += 30;
    S.py.stiff = 15;
    set({ py: top - 120, brN: 0.6, brF: 0.2 });
    state.gaze = me;
    yield peek ? 0.9 : 0.42;
    if (peek) return;
  }
  state.gaze = () => [x + 60, top + 60];
  S.py.stiff = 13;
  set({ py: top + 26, lean: 26, ...calm, frown: 0.7, mouth: -0.9 });
  for (const m of hands) m.g.out = 0.7;
  if (next(9)) yield 0.24;
  set({ px: x - 6, yaw: 34 });
  if (next(10)) {
    plant(feet[1], x - 14, 0.36, 40, 34);
    feet[1].arc = [-10, 26];
    yield 0.24;
  }
  S.py.goal = top + 48;
  if (next(11)) {
    plant(feet[0], x + 24, 0.36, 40, 34);
    feet[0].arc = [10, 30];
    yield 0.32;
  }
  yield () => feet.every(m => m.t > 0.9);
  set({ px: midfeet(), shade: 1 });
  S.py.stiff = STIFF_HIP;
  riseFrom(0);
  state.behind = false;
  set({ ...calm, lean: 3 });
  hang(0, 0.45);
  hang(1, 0.45);
  yield 0.3;
}
/** Out of sight below the edge, the hands ready to come over it. */
function waitBelow(x: number, top: number, grip: (i: number) => () => Vec3) {
  set({ px: x, py: top - 290, yaw: 0.6, lean: 0, hy: -0.5, tall: 150, lidN: -1, lidF: -1 });
  for (const s of [S.px, S.py, S.yaw, S.hy]) {
    s.v = s.goal;
    s.speed = 0;
  }
  feet.forEach((m, i) => {
    const yaw = i ? 12 : -12;
    Object.assign(m, { mode: 'hang', t: 1, goal: () => [J.hip[i][0], J.hip[i][1] - 168, 0], gh: 40, yaw, yaw0: yaw, yaw1: yaw });
  });
  hands.forEach((m, i) => {
    hand(i, grip(i), { curl: 0.35, abs: -90 });
    Object.assign(m, { p: grip(i)(), v: [0, 0, 0], t: 1, ang: -90, rise: 0, edge: top });
  });
  solve();
  bun.known = false;
}
