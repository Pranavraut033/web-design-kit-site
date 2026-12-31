// How it comes apart. One number, u, says how far: 0 is screwed tight, FREE is where the thread lets go, 1 is all apart. Millimetres, seconds, radians.
import { PITCH, TURNS, HINGE, ease, mix } from './shapes.js';

export const STEP = 1 / 240, FREE = 0.5;                  // half of the way is thread, half is lifting
export const APART = { funnel: 77, ring: 93, plate: 105, pot: 142 };   // how high each part hangs above its place in the closed pot
const LEAVES = { ring: 24, plate: 42, funnel: 30 };       // height of the upper pot when each one parts from it, or starts to follow
const HAND = 1500, HOLD = 62;                             // how firmly the hand holds on, and how much it steadies
export const PACE = { drag: [1.8, 0.3], slide: [1.45, 0.24] };   // fastest it can be taken along: turns a second in the thread, metres a second when it is lifted
const TIGHT = 42, TIGHT_OVER = 0.02, THREAD_RUB = 7, LIFT_RUB = 1.6, AIR = 3.2;   // what the thread and the lifting take from the movement
const QUICK = { pot: 21, plate: 34, ring: 31, funnel: 25 };   // how readily each part answers: light ones a hair sooner
const TURN_RUB = 2.4, TURN_AIR = 1.1;                     // the whole thing, when it is turned to look round it
const PICK = 9;                                           // a chosen part coming forward
const { max, min, abs, sign, PI, sin, cos, hypot } = Math;
export const CLOSED = -40 * PI / 180, OPEN = CLOSED + TURNS * 2 * PI;     // where the handle points, seen from above

const land = (x) => { x = min(1, max(0, x)); const a = 0.62, v = 2 / (1 + a); return x < a ? v * x : 1 - v * (1 - x) ** 2 / (2 * (1 - a)); };  // even, then coming softly to a stop
const leave = (z, at, end) => { if (z <= at) return z; const x = (z - at) / (APART.pot - at), k = (APART.pot - at) / (end - at); return at + (end - at) * (1 - (1 - x) ** min(k, 2.2)); };
const STEEP = APART.pot * 2 / 1.62 / (1 - FREE);          // most millimetres the pot rises for each whole way
export function wanted(u) { const z = APART.pot * land((u - FREE) / (1 - FREE)), f = min(1, max(0, (z - LEAVES.funnel) / (APART.pot - LEAVES.funnel)));
  return { pot: z, plate: leave(z, LEAVES.plate, APART.plate), ring: leave(z, LEAVES.ring, APART.ring), funnel: APART.funnel * (f * f * (3 - 2 * f) * 0.6 + 0.4 * (1 - (1 - f) ** 1.6)) }; }
export const VALVE = -128 * PI / 180;                     // where the valve looks: a little to the window, a little to the visitor
export const angle = (u) => TURNS * 2 * PI * min(1, max(0, u) / FREE);

// the chosen part: which body, how far forward, how far up, how much it leans to the visitor, and how far the lid opens
export const FORWARD = {
  lid: { body: 4, z: 44, y: 12, lean: 0.42, lid: 1.56 }, pot: { body: 4, z: 46, y: 15, lean: 0.62, lid: 1.6 }, handle: { body: 4, z: 40, y: 6, lean: 0.12, lid: 0 },
  plate: { body: 3, z: 46, y: 5, lean: 0.52, lid: 0 }, ring: { body: 2, z: 46, y: -3, lean: 0.34, lid: 0 }, funnel: { body: 1, z: 40, y: 3, lean: 0.15, lid: 0 },
  chamber: { body: 0, z: 36, y: 7, lean: 0.12, lid: 0 }, valve: { body: 0, z: 34, y: 4, lean: 0.05, lid: 0 },
};
const NAMES = ['pot', 'plate', 'ring', 'funnel'], PIVOT = [36, 45, 73.8, 76.7, 100];    // height each body leans about

export function world(u = 1) {
  const w = { u, v: 0, hand: null, give: 0, h: {}, hv: {}, yaw: 0, yv: 0, yawTo: null, f: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], fv: Array(10).fill(0), chosen: null, last: null, time: 0 };
  // f: for each of the five bodies how far it has come forward (0 to 4), then forward, up, lean and lid of the one in front (5 to 8)
  settle(w); return w;
}
const goal = (w) => { const c = w.chosen && FORWARD[w.chosen], k = ease(0.9, 0.99, w.u) , f = Array(10).fill(0); if (c) { f[c.body] = k; } const s = c ?? (w.last && FORWARD[w.last]); if (s) { f[5] = s.z; f[6] = s.y; f[7] = s.lean; f[8] = c ? s.lid * k : 0; } return f; };
// a part on the far side is turned to the visitor by the shortest way; one that can be seen already stays as it is
const SIDE = { handle: [4, 1, -0.6], valve: [0, 1, 0.3] };   // which body, its own x axis, how far it may look away
export function inView(w, n) { const s = SIDE[n]; if (!s) return null; const from = w.yawTo ?? w.yaw, looks = (yaw) => { const S = state(w); S[6] = yaw; return places(S)[s[0]].R[6] * s[1]; };
  for (let k = 0; k <= 12; k++) for (const way of [1, -1]) { const yaw = from + way * k * PI / 12; if (looks(yaw) > s[2]) return k ? yaw : null; } return null; }
export function settle(w) { // at once to where everything ends up
  if (w.hand != null) w.u = min(1, max(0, w.hand)); const t = wanted(w.u); for (const n of NAMES) { w.h[n] = t[n]; w.hv[n] = 0; }
  if (w.yawTo != null) w.yaw = w.yawTo; w.yawTo = null; w.v = w.yv = w.give = 0; const g = goal(w); w.f = g; w.fv.fill(0); w.old = state(w); return w;
}
export const state = (w) => [w.u, w.give, w.h.pot, w.h.plate, w.h.ring, w.h.funnel, w.yaw, ...w.f];

export function step(w) {
  const d = STEP; w.old = state(w); w.time += d;
  { // the hand turns or lifts through its own firmness; the thread sticks first, then gives
    const at = w.u < FREE, held = w.hand != null, stiff = at && !(held && w.hand < w.u) ? TIGHT * Math.exp(-w.u / TIGHT_OVER) : 0, rub = (at ? THREAD_RUB : LIFT_RUB) + stiff, pace = w.pace ?? PACE.drag;
    const most = (at ? pace[0] * FREE / TURNS : pace[1] * 1000 / STEEP) * HOLD + rub, pull = held ? max(-most, min(most, (w.firm ?? 1) * HAND * (w.hand - w.u))) : 0;
    if (w.v === 0 && abs(pull) <= rub * (stiff > 1 ? 1.25 : 1)) w.give += ((held ? pull / (TIGHT * 1.25) : 0) * 0.02 - w.give) * min(1, d * 40);  // the rubber ring gives a little before the thread does
    else {
      w.give += -w.give * min(1, d * 30);
      let v = w.v + (pull - (held ? HOLD : AIR) * w.v) * d; const r = rub * d; v = abs(v) <= r && abs(pull) <= rub ? 0 : v - sign(v || pull) * min(r, abs(v)); w.v = v; w.u += v * d;
    }
    if (held && w.hand <= 0 && w.u < 0.002 && abs(w.v) < 0.02) w.u = w.v = 0;   // the last degree: screwed tight
    if (w.u <= 0) { w.u = 0; if (w.v < 0) w.v = 0; } if (w.u >= 1) { w.u = 1; if (w.v > 0) w.v = 0; }
  }
  const t = wanted(w.u); for (const n of NAMES) { const k = QUICK[n], a = k * k * (t[n] - w.h[n]) - 2 * k * w.hv[n]; w.hv[n] += a * d; w.h[n] += w.hv[n] * d; }
  // nothing gets past its neighbour: what is carried goes with what carries it, and stops dead when it is seated
  { const h = w.h, v = w.hv, stop = (n, top, tv) => { if (h[n] > top) { h[n] = top; v[n] = min(v[n], tv); } if (h[n] < 0) { h[n] = 0; v[n] = max(0, v[n]); } }; if (w.u < FREE && h.pot < 0.4) { h.pot = max(0, h.pot - 6 * d); } stop('pot', 1e9, 0); stop('plate', h.pot, v.pot); stop('ring', h.plate, v.plate); stop('funnel', h.ring, v.ring); }
  if (w.yawTo != null) { const k = w.yawK ?? 11, a = k * k * (w.yawTo - w.yaw) - 2 * k * w.yv; w.yv += a * d; w.yaw += w.yv * d; }
  else if (w.yv) { const v = w.yv - w.yv * TURN_AIR * d; w.yv = abs(v) <= TURN_RUB * d ? 0 : v - sign(v) * TURN_RUB * d; w.yaw += w.yv * d; }
  const g = goal(w), front = w.f.slice(0, 5).some((v) => v > 0.02); if (w.chosen) w.last = w.chosen;
  for (let i = 0; i < 9; i++) { if (i > 4 && i < 8 && !front) { w.f[i] = g[i]; w.fv[i] = 0; continue; } const a = PICK * PICK * (g[i] - w.f[i]) - 2 * PICK * w.fv[i]; w.fv[i] += a * d; w.f[i] += w.fv[i] * d; }
  for (let i = 0; i < 5; i++) if (abs(w.f[i] - g[i]) < 2e-4 && abs(w.fv[i]) < 1e-3) { w.f[i] = g[i]; w.fv[i] = 0; }
}
export function quiet(w) {
  if (w.v || (w.yv && w.yawTo == null) || abs(w.give) > 1e-4 && w.hand == null) return false; if (w.yawTo != null && (abs(w.yawTo - w.yaw) > 1e-4 || abs(w.yv) > 1e-3)) return false;
  if (w.hand != null && abs(w.hand - w.u) * HAND * (w.firm ?? 1) > (w.u < FREE ? THREAD_RUB + (w.hand > w.u ? 1 : 0) * TIGHT * 1.3 * Math.exp(-w.u / TIGHT_OVER) : LIFT_RUB) + 0.5) return false;
  const t = wanted(w.u), g = goal(w); return NAMES.every((n) => abs(t[n] - w.h[n]) < 0.01 && abs(w.hv[n]) < 0.05) && [0, 1, 2, 3, 4, 8].every((i) => abs(g[i] - w.f[i]) < 1e-3 && abs(w.fv[i]) < 4e-3);
}

// where every body is, for a state between two steps: rows of a turn and a shift, millimetres
export function places(s) {
  const [u, give, pot, plate, ring, funnel, yaw] = s, f = s.slice(7), a = angle(u), lift = PITCH * a / (2 * PI), turn = CLOSED + a + give + yaw, h = [0, funnel, ring + lift, plate + lift, pot + lift];
  const out = h.map((y, i) => { const k = f[i], c = PIVOT[i], q = k * f[7], cq = cos(q), sq = sin(q), t = i === 0 ? yaw + VALVE : i === 1 ? yaw + 0.4 : turn, ct = cos(t), st = sin(t);
    // turn about its own axis first, then lean towards the visitor
    const R = [ct, 0, st, sq * st, cq, -sq * ct, -cq * st, sq, cq * ct]; return { R, t: [0, y + c - cq * c + k * f[6], k * f[5] - sq * c] }; });
  { const b = out[4], q = -f[8], c = cos(q), n = sin(q), [x, y] = HINGE, L = [c, -n, 0, n, c, 0, 0, 0, 1], o = [x - c * x + n * y, y - n * x - c * y, 0]; out.push({ R: mul(b.R, L), t: o.map((_, i) => b.R[i * 3] * o[0] + b.R[i * 3 + 1] * o[1] + b.R[i * 3 + 2] * o[2] + b.t[i]) }); }
  return out;
}
const mul = (A, B) => { const o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]); return o; };
export const blend = (w, k) => { const s = state(w); return s.map((v, i) => mix(w.old[i], v, k)); };
