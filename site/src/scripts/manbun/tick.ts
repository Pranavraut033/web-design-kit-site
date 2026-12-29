// One small step of time: letters, pages, eyes and head, trunk, feet, hands, bun, and then the act.
import { clamp, mix } from '../lamps/maths.ts';
import { carry, feet, hands, J, keepLegs, me, reach, S, solve, state, stepBun, stepGrip, stepSprings, type Foot, type Look } from './body.ts';
import { REACH } from './figure.ts';
import { stepLetters } from './letters.ts';
import { stepAct } from './player.ts';
import { stepSheets } from './sheets.ts';
import { add, between, glide, RAD } from './sums.ts';

/** Turns the eyes to a place, and the head as well. */
function aim(p: Look, head: boolean) {
  const dx = (p[0] - J.eyes[0]) / 170, dy = (p[1] - J.eyes[1]) / 230;
  if (head) {   // never quite from the front: this face has a side, the eyes do the rest
    S.hy.goal = (Math.abs(dx) > 0.3 ? Math.sign(dx) : -J.hs) * clamp(Math.abs(dx), 0.42, 1.08);
    S.hp.goal = clamp(-dy, -0.7, 1);
  }
  S.ex.goal = p[2] ?? clamp((dx - S.hy.v) * 1.5 + S.hy.v * 0.62, -1.15, 1.15);
  S.ey.goal = clamp(-dy * 1.3, -1, 1);
}
function lookAbout() {
  const { clock, free, quiet, pointer, ramp } = state;
  const see = pointer && Math.hypot(pointer[0] - J.eyes[0], pointer[1] - J.eyes[1]) < 420 ? pointer : null;
  const look = free && !quiet && see || state.gaze?.();
  if (look) aim(look, true);
  // A short look at the visitor on top of whatever is going on; the head comes along when the feet stand still.
  const quick = clock < state.glance ? me() : !free && !quiet && !state.behind && clock < state.heed && see;
  if (quick) aim(quick, !ramp || ramp.t === 1);
}
function breathe() {
  if (state.quiet) return;
  state.breath = 0.9 * Math.sin(state.clock * 1.7);
  if (state.clock <= state.nextBlink) return;
  state.blink = state.clock + 0.11;
  state.nextBlink = state.clock + (Math.random() < 0.15 ? 0.28 : between(2.2, 6.5));
}

/**
 * The hip goes with the lower foot and never farther than the legs are long. It rises over the standing leg and sinks between two
 * steps; a foot on its way counts only when it is nearly there.
 */
function carryHip(planted: Foot[]) {
  if (state.seated || state.behind || !planted.length) return;
  let y = Math.min(...planted.map(m => mix(m.lev0, m.lev, glide(m.t)))) + S.tall.v;
  for (const m of planted) {
    const dx = m.goal()[0] - 16 * Math.sin(m.yaw1 * RAD) - S.px.v;
    y = Math.min(y, m.lev + 17 + Math.sqrt(Math.max(900, REACH * REACH - dx * dx)) - 2 - dx * dx * 0.003 + 60 * (1 - glide(clamp(m.t * 2 - 1))));
  }
  S.py.goal = y;
}

function stepFoot(m: Foot, h: number) {
  carry(m, h, m.mode === 'plant' ? m.ease : undefined);
  m.yaw = mix(m.yaw0, m.yaw1, glide(m.t));
  const pointing = Math.sin(m.yaw * RAD);
  let heel = m.gh;
  if (m.mode === 'plant') {
    const ahead = (S.px.v - m.p[0]) * Math.sign(pointing || 1);
    if (m.t < 1) heel = m.stride * (m.t < 0.45 ? 34 * Math.sin(m.t / 0.45 * Math.PI) : -13 * Math.sin((m.t - 0.45) / 0.55 * Math.PI));
    else heel = state.seated ? 0 : clamp((ahead - 24) * 0.75, 0, 36);
    if (m.t === 1 && !m.landed) {
      m.landed = true;
      if (m.l) m.l.vd += 34;
    }
  }
  const knee = J.knee[m.i], ankle = J.ankle[m.i];
  m.vh += (900 * (heel - m.h) - 54 * m.vh) * h;
  m.h += m.vh * h;
  // An ankle closes only so far, then the heel comes up.
  const least = knee ? Math.min(66, Math.atan2((knee[0] - ankle[0]) * pointing, knee[1] - ankle[1]) / RAD - 17) : -90;
  if (m.h < least) {
    m.h = least;
    m.vh = Math.max(m.vh, 0);
  }
}

export function tick(h: number) {
  state.clock += h;
  stepLetters(h);
  stepSheets(h);
  const { ramp } = state;
  if (ramp) {
    ramp.t = Math.min(1, ramp.t + h / ramp.dur);
    S.px.goal = mix(ramp.from, ramp.to, ramp.soft ? glide(ramp.t) : ramp.t);
  }
  lookAbout();
  breathe();
  const planted = feet.filter(m => m.mode === 'plant');
  carryHip(planted);
  stepSprings(h);
  for (const m of feet) stepFoot(m, h);
  solve();
  keepLegs(planted);
  hands.forEach((m, i) => {
    carry(m, h);
    const close = (m.p[0] - J.sh[i][0]) ** 2 + (m.p[1] - J.sh[i][1]) ** 2;
    m.q = close < 1296 && !state.behind ? add(m.p, [J.s, 0, 0], 36 - close / 36) : m.p;   // a hand passes in front of its shoulder, not through it
    stepGrip(m, h);
  });
  reach(h);
  // The hand hangs on behind the forearm and swings into place.
  hands.forEach((m, i) => {
    const w = J.wrist[i], e = J.elbow[i], along = Math.atan2(w[1] - e[1], w[0] - e[0]) / RAD, { abs } = m.g;
    const want = abs === null ? along + m.bend * J.s : J.s < 0 ? 180 - abs : abs, d = ((want - m.ang) % 360 + 540) % 360 - 180;
    m.va += (340 * d - 24 * m.va) * h;
    m.ang += m.va * h;
  });
  stepBun(h);
  stepAct(h);
}
