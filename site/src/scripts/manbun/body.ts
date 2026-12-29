// One body with bones of fixed length. The acts only set goals; springs, and feet that stay planted, do the moving,
// so any act can be broken off anywhere.
import { clamp, mix, unit, type Vec3 } from '../lamps/maths.ts';
import { FORE, REACH, SHIN, TALL, THIGH, UPPER } from './figure.ts';
import type { Letter } from './letters.ts';
import { add, bones, glide, RAD, turn, type Limb } from './sums.ts';

/** A place to look at. The third number, if there is one, turns the eyes away from where the head points. */
export type Look = readonly [x: number, y: number, eyes?: number];

/** What the whole of Manbun is up to. */
export const state = {
  /** Seconds it has been moving. */
  clock: 0,
  seated: false,
  /** Still behind the letters, and how far the way up has got. */
  behind: true, climbed: 0,
  /** Which way it goes: 1 is to the right. */
  face: 1,
  /** Asked to sit still. */
  quiet: false,
  /** The page around Manbun has the generic look. */
  generic: false,
  /** At rest: it may follow the mouse. */
  free: false,
  pointer: null as Look | null,
  gaze: null as (() => Look) | null,
  /** Until when it looks at the visitor, and until when it follows the mouse in the middle of an act. */
  glance: 0, heed: 0,
  /** Until when the eyes are shut, and when they shut next. */
  blink: 0, nextBlink: 2,
  breath: 0,
  /** The hip on its way from one place to the next. */
  ramp: null as { from: number; to: number; t: number; dur: number; soft?: boolean } | null,
};

// ---------- Springs ----------
interface Spring { v: number; goal: number; speed: number; stiff: number; damp: number }
const spring = (v: number, stiff: number, damp: number): Spring => ({ v, goal: v, speed: 0, stiff, damp });
/** Eyes lead, the head follows, the trunk comes last. */
export const S = {
  /** The hip, and how high it is above the lower foot. */
  px: spring(0, 20, 1), py: spring(0, 22, 1), tall: spring(TALL, 9, 0.95),
  /** The trunk (degrees). */
  yaw: spring(0, 7.5, 0.95), lean: spring(0, 8.5, 0.82), bend: spring(0, 8, 0.9), tilt: spring(0, 8, 0.8), twist: spring(0, 7, 0.9),
  /** The head: to the side, up and down, and rolled. */
  hy: spring(0, 9, 0.92), hp: spring(0, 10, 0.85), roll: spring(0, 8.5, 0.72),
  /** The eyes, their lids and brows: N is the side near to the visitor, F the far one. */
  ex: spring(0, 30, 1), ey: spring(0, 30, 1), lidN: spring(0, 34, 1), lidF: spring(0, 34, 1), brN: spring(0, 17, 0.75), brF: spring(0, 17, 0.75),
  frown: spring(0, 15, 0.9), mouth: spring(-0.4, 14, 0.9), smirk: spring(0, 14, 0.9),
  /** The bun pressed flat, and how dark the shadow is. */
  squash: spring(0, 20, 0.6), shade: spring(0, 9, 1),
};
export type Name = keyof typeof S;
export const STIFF_LEAN = S.lean.stiff, STIFF_HIP = S.py.stiff;
const STIFF_ROLL = S.roll.stiff;

export function set(goals: Partial<Record<Name, number>>) {
  for (const [name, goal] of Object.entries(goals)) S[name as Name].goal = goal;
}
/** All springs are at once where they want to be. */
export const settleSprings = () => { for (const s of Object.values(S)) { s.v = s.goal; s.speed = 0; } };
export function stepSprings(h: number) {
  const shut = state.clock < state.blink;
  S.roll.stiff = Math.max(Math.abs(S.roll.v), Math.abs(S.roll.goal - S.roll.v)) > 25 ? 3.6 : STIFF_ROLL;   // from upside down the head comes up slowly
  for (const s of Object.values(S)) {
    const goal = shut && (s === S.lidN || s === S.lidF) ? 14 : s.goal;
    s.speed += (s.stiff * s.stiff * (goal - s.v) - 2 * s.damp * s.stiff * s.speed) * h;
    s.v += s.speed * h;
  }
}

// ---------- Feet and hands ----------
/** Travels from the place and speed it has to a goal that may itself move; at the end it sits on it exactly. */
interface Mover extends Limb {
  i: number;
  p: Vec3; v: Vec3; from: Vec3; v0: Vec3;
  goal: () => Vec3;
  /** The share of the way that is done, how long the way takes, and how far it bows out. */
  t: number; dur: number; arc: [x: number, y: number];
  /** Where a foot points (degrees), at the start of the way and at its end. */
  yaw: number; yaw0: number; yaw1: number;
}
const mover = (i: number): Mover => ({ i, p: [0, 0, 0], v: [0, 0, 0], from: [0, 0, 0], v0: [0, 0, 0], goal: () => [0, 0, 0], t: 1, dur: 1, arc: [0, 0], yaw: 0, yaw0: 0, yaw1: 0 });

export interface Foot extends Mover {
  /** plant: on a letter. hang: from the seat. touch: against something that is to move. */
  mode: 'plant' | 'hang' | 'touch';
  /** The heel (degrees up), its speed and goal; how much the toes are up in the air. */
  h: number; vh: number; gh: number; air: number;
  /** While seated: swinging to and fro. */
  swing: number;
  /** The letter it stands on, how high it stood before and stands now, and how long the step is, 0 to 1. */
  l?: Letter; lev0: number; lev: number; stride: number; landed: boolean;
  /** When the step goes sideways and when up, as shares of its time. */
  ease?: [number, number, number, number];
}
export const feet: Foot[] = [0, 1].map(i => ({ ...mover(i), mode: 'hang', h: 0, vh: 0, gh: 0, air: 1, swing: 0, lev0: 0, lev: 0, stride: 0, landed: false }));

export interface Grip {
  /** 1: closed. */
  curl: number;
  /** 1: only the first finger is out. */
  fold: number;
  thumb: number;
  /** Against the forearm (degrees). */
  bend: number;
  /** 1: the elbow points away from the body. */
  out: number;
  /** Its own direction, whatever the forearm does. */
  abs: number | null;
}
const GRIP = ['curl', 'fold', 'thumb', 'bend', 'out'] as const;
export interface Hand extends Mover, Omit<Grip, 'abs'> {
  curl: number;
  ang: number; va: number;
  g: Grip;
  /** In front of the head. */
  top: boolean;
  /** Each finger pressed down, or lifted below 0. */
  tap: number[] | null;
  /** On the way up: how far the hand has come over the edge, and how high that is. */
  rise: number; edge: number;
  /** Where the arm is to reach, and which way its two bones point. */
  q?: Vec3; up?: Vec3; low?: Vec3;
}
export const hands: Hand[] = [0, 1].map(i => ({ ...mover(i), curl: 0.4, fold: 0, thumb: 0, bend: 0, out: 0, ang: -90, va: 0, top: false, tap: null, rise: 0, edge: 0,
  g: { curl: 0.4, fold: 0, thumb: 0, bend: 0, out: 0, abs: null } }));

export function go(m: Mover, goal: () => Vec3, dur: number, arc: Mover['arc'] = [0, 0]) {
  m.from = [...m.p];
  m.yaw0 = m.yaw;
  m.v0 = [clamp(m.v[0], -900, 900), clamp(m.v[1], -900, 900), clamp(m.v[2], -900, 900)];
  m.goal = goal;
  m.t = 0;
  const g = goal();
  m.dur = Math.max(dur, Math.hypot(g[0] - m.p[0], g[1] - m.p[1]) / 480);
  m.arc = arc;
}
export function carry(m: Mover, h: number, ease: Foot['ease'] = [0, 1, 0, 1]) {
  m.t = Math.min(1, m.t + h / m.dur);
  const s = m.t, g = m.goal(), hop = 16 * s * s * (1 - s) * (1 - s), k = m.dur * s * (1 - s) ** 3, was = m.p;
  const share = [glide(clamp((s - ease[0]) / (ease[1] - ease[0]))), glide(clamp((s - ease[2]) / (ease[3] - ease[2]))), glide(s)], arc = [...m.arc, 0];
  const at = (i: number) => mix(m.from[i], g[i], share[i]) + m.v0[i] * k + arc[i] * hop;
  m.p = [at(0), at(1), at(2)];
  m.v = [(m.p[0] - was[0]) / h, (m.p[1] - was[1]) / h, (m.p[2] - was[2]) / h];
}
export function stepGrip(m: Hand, h: number) {
  for (const k of GRIP) m[k] += (m.g[k] - m[k]) * (1 - Math.exp(-h * 13));
}

// ---------- Where every joint is ----------
/** One object for good: many goals read it later, when it has moved on. */
export const J = {
  /** Forward, sideways and up, seen from the trunk. s: -1 to 1, to which side the body faces. */
  f: [0, 0, 1] as Vec3, l: [1, 0, 0] as Vec3, up: [0, 1, 0] as Vec3, s: 0,
  /** Hip and neck; shoulders and hips by side. */
  P: [0, 0, 0] as Vec3, neck: [0, 0, 0] as Vec3, sh: [] as Vec3[], hip: [] as Vec3[],
  /** To which side the head is turned and how far, round which point of its drawing, and how it is rolled. */
  hs: 1, hk: 0, pivot: [0, 0], turn: 0,
  eyes: [0, 0, 0] as Vec3,
  /** Empty until reach() has run. */
  ankle: [] as Vec3[], knee: [] as Vec3[], elbow: [] as Vec3[], wrist: [] as Vec3[],
  /** From a point in the drawing of the head to where it is. */
  head(x: number, y: number, dx = 0, dy = 0): Vec3 {
    const X = J.hs * (x - J.pivot[0]) + dx, Y = -(y - J.pivot[1]) + dy, c = Math.cos(J.turn), s = Math.sin(J.turn);
    return [J.neck[0] + X * c + Y * s, J.neck[1] + Y * c - X * s, 0];
  },
};
export const me = (): Look => [J.eyes[0] + 4, J.eyes[1] - 8];
/** The index of the hand or foot that is nearer to the visitor. */
export const near = () => S.yaw.v > 0 ? 1 : 0;

export function solve() {
  const t = S.yaw.v * RAD, L = S.lean.v * RAD, ts = t + S.twist.v * RAD, across: Vec3 = [Math.cos(ts), 0, -Math.sin(ts)];
  const f: Vec3 = J.f = [Math.sin(t), 0, Math.cos(t)], l: Vec3 = J.l = [Math.cos(t), 0, -Math.sin(t)];
  const up: Vec3 = J.up = [f[0] * Math.sin(L) + l[0] * S.tilt.v / 60, Math.cos(L), f[2] * Math.sin(L)], P: Vec3 = J.P = [S.px.v, S.py.v, 0];
  J.s = clamp(f[0] * 2.2, -1, 1);
  J.neck = add(add(P, up, 90 + state.breath), f, 3);
  J.sh = [1, -1].map(q => add(add(P, up, 74 + state.breath), across, q * 25));
  J.hip = [1, -1].map(q => add(P, l, q * 11));
  const hy = S.hy.v;
  J.hs = hy < 0 ? 1 : -1;
  J.hk = Math.min(1.12, Math.abs(hy));
  J.pivot = [mix(125, 139, J.hk), mix(164, 160, J.hk)];
  J.turn = (S.roll.v + S.hp.v * hy * 13) * RAD;
  J.eyes = J.head(mix(125, 105, J.hk), 100);
}

/** Legs and arms, once the feet and hands are where they should be. */
export function reach(h = 1) {
  const { f, l } = J;
  feet.forEach((m, i) => {
    m.air += (Number(m.mode !== 'touch') - m.air) * (1 - Math.exp(-h * 12));   // toes up in the air lift the heel clear of the ground
    const a = m.h * RAD, ahead = Math.sin(m.yaw * RAD), back = -16 * Math.cos(a) + 17 * Math.sin(a);
    const high = 16 * Math.sin(a) + 17 * Math.cos(a) + (a < 0 ? 14 * Math.sin(-a) * m.air : 0);
    // A knee goes forward under the hip and up in front of it, never the other way.
    const side = (d: Vec3): Vec3 => {
      const o = d[0] * f[0] < -0.4 ? -d[1] : Math.max(-d[1], 0.4);
      return [o * f[0], f[0] * d[0], o * f[2]];
    };
    [J.knee[i], J.ankle[i]] = bones(J.hip[i], [m.p[0] + back * ahead, m.p[1] + high, J.hip[i][2]], THIGH, SHIN, side, m, h);
  });
  hands.forEach((m, i) => {
    const q = i ? -1 : 1, o = 1 - m.out, side = q * (1.35 - o);
    const pole = (d: Vec3): Vec3 => [d[1] * f[0] * o + l[0] * side, -f[0] * d[0] * o - 0.15, d[1] * f[2] * o + l[2] * side];
    const [elbow, wrist] = bones(J.sh[i], m.q ?? m.p, UPPER, FORE, pole, m, h);
    // An arm turns only so fast; the hand comes a moment later rather than the elbow jumping.
    const upper = unit(add(elbow, J.sh[i], -1));
    m.up = m.up ? turn(m.up, upper, h * 8.5) : upper;
    J.elbow[i] = add(J.sh[i], m.up, UPPER);
    const lower = unit(add(wrist, J.elbow[i], -1));
    m.low = m.low ? turn(m.low, lower, h * 9.5) : lower;
    J.wrist[i] = add(J.elbow[i], m.low, FORE);
  });
}

/** Whatever the springs want, a standing leg is not stretched: heel first, then the hip comes down. */
export function keepLegs(planted: Foot[]) {
  for (const m of planted) {
    if (m.t < 1 || state.behind) continue;
    const over = () => {
      const a = m.h * RAD, dx = m.p[0] + (-16 * Math.cos(a) + 17 * Math.sin(a)) * Math.sin(m.yaw * RAD) - J.hip[m.i][0];
      return J.hip[m.i][1] - m.p[1] - 16 * Math.sin(a) - 17 * Math.cos(a) - Math.sqrt(Math.max(0, REACH * REACH - dx * dx));
    };
    let o = over();
    if (o > 0 && m.h < 44 && (S.px.v - m.p[0]) * Math.sin(m.yaw * RAD) > 10) {
      m.h += Math.min(1, o * 1.2);
      o = over();
    }
    if (o > 0) {
      S.py.v -= o;
      S.py.speed = Math.min(S.py.speed, 0);
      solve();
    }
  }
}

/** The bun is a weight on a soft stalk. */
export const bun = { x: 0, y: 0, vx: 0, vy: 0, lastX: 0, lastY: 0, known: false };
export function stepBun(h: number) {
  const b = J.head(mix(125, 185, J.hk), mix(-6, 31, J.hk));
  if (!bun.known) Object.assign(bun, { known: true, lastX: b[0], lastY: b[1] });
  const ax = (b[0] - bun.lastX) / h, ay = (b[1] - bun.lastY) / h;
  bun.lastX = b[0];
  bun.lastY = b[1];
  bun.vx += (-330 * bun.x - 11 * (bun.vx + ax * 0.5) - 5 * ax) * h;
  bun.vy += (-420 * bun.y - 12 * (bun.vy + ay * 0.5) - 5 * ay) * h;
  bun.x = clamp(bun.x + bun.vx * h, -11, 11);
  bun.y = clamp(bun.y + bun.vy * h, -8, 8);
}
