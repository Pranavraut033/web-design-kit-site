// How they swing. Every thing is a rigid body held at one point, the hook, with the weight, balance and inertia of its drawn shape.
// Three ways to turn: along the wall (t), away from it (p) and about its own length (s). No pictures in here, so it can be tested alone.
export const G = 9.81, STEP = 1 / 480;
export const TUNE = {              // set by eye, except where a source is given
  GRIP: 0.62, WIRE: 0.0022,         // friction of iron on iron, and the hook wire it acts on (metres)
  TWIST_GRIP: 0.0009,              // the same for twisting: a smaller lever, so twist settles last
  TWIST_SLOW: 0.02,                // light narrow things would spin like a top; the hook's hold on them is counted as extra width (metres)
  DRY: 0.004,                      // the little that is lost in every swing whatever its size
  ROUNDS: 5,                       // times each knock is worked out again in a step, so that a push gets through the whole row
  BOUNCE: 0.22, WALL_BOUNCE: 0.15, SLIDE: 0.15,
  HAND: 1.5, HAND_MAX: 2.2,        // brushing past: newtons for each metre a second, and at most
  PULL: 1200, PULL_MAX: 20,        // holding on: newtons a metre, and at most
  KNOCK: 0.13,                    // a tap, newton seconds
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function invert([[a, b, c], [d, e, f], [g, h, i]]) { const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C; return [[A, c * h - b * i, b * f - c * e], [B, a * i - c * g, c * d - a * f], [C, b * g - a * h, a * e - b * d]].map((r) => r.map((v) => v / D)); }
const mul = (m, v) => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);

export function world(things, places, hookZ) {
  const all = things.map((o, i) => {
    const size = Math.max(...o.solid.flatMap((f) => [f.a, f.b].map((p) => Math.hypot(...p) + f.r)));
    let air = 0; for (const { a, b, r, h } of o.solid) { const l0 = Math.max(0, -Math.max(a[1], b[1]) - r), l1 = -Math.min(a[1], b[1]) + r; air += 0.5 * 1.2 * 1.1 * 2 * h * (l1 ** 4 - l0 ** 4) / 4; }
    o.inertia[1][1] += o.mass * TUNE.TWIST_SLOW ** 2;
    return { ...o, n: i, size, x: places[i], d: -o.com[1], inv: invert(o.inertia), air, q: [0, 0, 0], w: [0, 0, 0], old: [0, 0, 0], before: [0, 0, 0], R: null, asleep: true, still: 0, knock: 0 };
  });
  const w = { all, hookZ, hand: null, held: null, draught: null, time: 0, jam: 0 };
  for (const o of all) pose(o);
  return w;
}
// turning: about the wall's normal, then tipping, then twisting
export function matrix([p, s, t]) { const cp = Math.cos(p), sp = Math.sin(p), cs = Math.cos(s), ss = Math.sin(s), c = Math.cos(t), n = Math.sin(t); return [c * cs - n * sp * ss, -n * cp, c * ss + n * sp * cs, n * cs + c * sp * ss, c * cp, n * ss - c * sp * cs, -cp * ss, sp, cp * cs]; }
function pose(o) { o.R = matrix(o.q); }
export const spin = (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];
export const unspin = (R, v) => [R[0] * v[0] + R[3] * v[1] + R[6] * v[2], R[1] * v[0] + R[4] * v[1] + R[7] * v[2], R[2] * v[0] + R[5] * v[1] + R[8] * v[2]];
const toBody = (o, v) => { const c = Math.cos(o.q[2]), n = Math.sin(o.q[2]); return [c * v[0] + n * v[1], -n * v[0] + c * v[1], v[2]]; };
const toWorld = (o, v) => { const c = Math.cos(o.q[2]), n = Math.sin(o.q[2]); return [c * v[0] - n * v[1], n * v[0] + c * v[1], v[2]]; };
export const speedAt = (o, r, w = o.w) => cross(toWorld(o, w), r);
export function push(o, r, j) { const dw = mul(o.inv, toBody(o, cross(r, j))); for (let k = 0; k < 3; k++) o.w[k] += dw[k]; wake(o); }
const give = (o, r, n) => { const c = toBody(o, cross(r, n)), v = mul(o.inv, c); return c[0] * v[0] + c[1] * v[1] + c[2] * v[2]; };
const wake = (o) => { o.asleep = false; o.still = 0; };

function step(w, sound) {
  const T = TUNE;
  w.time += STEP;
  for (const o of w.all) { o.old = o.q.slice(); o.before = o.w.slice(); }
  // the draught: one soft push of air that travels along the row
  if (w.draught) { const at = w.draught.x += w.draught.v * STEP; for (const o of w.all) { const f = Math.exp(-(((at - o.x) / 0.07) ** 2)); if (f > 0.05) { push(o, [0, -o.d, 0], [f * w.draught.f * o.breeze * STEP, 0, f * w.draught.f * o.breeze * 0.25 * STEP]); } } if (at > w.draught.end) w.draught = null; }
  // the hand
  const h = w.hand?.(w.time);
  if (h && w.held) {
    // a thing on a hook can only go round it: the hand turns it until the place it holds lies on the line from the hook to the pointer
    const { o, at, z } = w.held, [x, y, out] = spin(o.R, at), arm = Math.max(0.02, Math.hypot(x, y)), r = [x, y, 0], dx = h.x - o.x;
    if (Math.hypot(dx, h.y) > 0.03) w.held.goal = clamp(Math.atan2(dx, -h.y), -1.35, 1.35);
    const most = w.held.most = (w.held.most ?? T.PULL_MAX) * 0.95 + 0.05 * T.PULL_MAX * clamp(1.25 - w.jam / 0.004, 0.05, 1); // the hand gives way when the row is jammed and nothing can get out of its way
    const weight = o.mass * G * o.d * Math.sin(o.q[2]) * Math.cos(o.q[0]) / arm;
    hold(o, r, [-y / arm, x / arm, 0], ((w.held.goal ?? Math.atan2(x, -y)) - Math.atan2(x, -y)) * arm, weight, most); hold(o, r, [0, 0, 1], 0.012 + z - out, 0, most);
    o.w[1] -= (o.w[1] * 40 + o.q[1] * 400) * STEP; // fingers keep it from turning
  } else if (h && Math.hypot(h.vx, h.vy) > 0.02) {
    for (const o of w.all) { if (!inside(o, h.x, h.y, 0.006)) continue; const r = [(h.x - o.x) * 0.3, h.y, 0.004], v = speedAt(o, r), f = [(h.vx - v[0]) * T.HAND, (h.vy - v[1]) * T.HAND * 0.3, 0], l = Math.hypot(...f), s = Math.min(1, T.HAND_MAX / (l || 1)) * STEP; push(o, r, [f[0] * s, f[1] * s, -0.12 * l * s]); }
  }
  for (const o of w.all) { // speeds first, then the knocks, and only then does anything move
    if (o.asleep) continue;
    const [p, s, t] = o.q, mg = o.mass * G, I = o.inertia, a = o.w;
    const pull = [-mg * o.d * Math.cos(t) * Math.sin(p) - o.mass * o.d * o.d * a[2] * a[2] * Math.sin(p) * Math.cos(p) - o.air * 3 * Math.abs(a[0]) * a[0], -mg * o.twist * Math.sin(s), -mg * o.d * Math.sin(t) * Math.cos(p) - o.air * Math.abs(a[2]) * a[2]];
    for (let k = 0; k < 3; k++) pull[k] -= 2 * T.DRY * a[k] * Math.sqrt(I[k][k] * mg * (k === 1 ? o.twist : o.d)) * (k === 1 ? 9 : 1);
    const d = mul(o.inv, pull);
    const grip = [T.GRIP * T.WIRE * 1.6, T.TWIST_GRIP * T.GRIP, T.GRIP * T.WIRE * (o.grip ?? 1)];
    for (let k = 0; k < 3; k++) { // dry friction: takes a fixed bite out of the speed, and holds when the pull is smaller than the grip
      let v = a[k] + d[k] * STEP; const bite = grip[k] * mg / I[k][k] * STEP; v = Math.abs(v) <= bite ? 0 : v - Math.sign(v) * bite; a[k] = v;
    }
  }
  w.jam = 0;
  for (let round = 0; round < T.ROUNDS; round++) {
    for (let i = 0; i + 1 < w.all.length; i++) for (let j = i + 1; j < w.all.length; j++) w.jam = Math.max(w.jam, touch(w.all[i], w.all[j], round, sound));
    for (const o of w.all) if (!o.asleep) for (const p of o.probes) { // the wall
      const r = spin(o.R, p), z = w.hookZ + r[2]; if (z > 0.0008) continue;
      const v = speedAt(o, r), e = give(o, r, [0, 0, 1]), bounce = v[2] < -0.05 && !round ? T.WALL_BOUNCE : 0; let J = 0;
      if (v[2] < 0) { J = -(1 + bounce) * v[2] / e; push(o, r, [0, 0, J]); const l = Math.hypot(v[0], v[1]); if (l > 1e-4) { const n = [-v[0] / l, -v[1] / l, 0]; push(o, r, n.map((q) => q * Math.min(T.SLIDE * J, l / give(o, r, n)))); } }
      if (z < 0) shift(o, r, [0, 0, 1], -z * 0.5 / e);
    }
  }
  for (const o of w.all) {
    if (o.asleep) continue; const a = o.w;
    for (let k = 0; k < 3; k++) o.q[k] += a[k] * STEP;
    for (const [k, l] of [[0, 0.6], [1, 1.1], [2, 1.45]]) if (Math.abs(o.q[k]) > l) { o.q[k] = Math.sign(o.q[k]) * l; a[k] *= -0.2; } // as far as the hook lets it go
    o.still = a.every((v) => v === 0) ? o.still + STEP : 0; if (o.still > 0.25 && w.held?.o !== o) { o.asleep = true; a.fill(0); }
    pose(o);
  }
  for (const o of w.all) if (![...o.q, ...o.w].every(Number.isFinite)) { o.q = [0, 0, 0]; o.w = [0, 0, 0]; o.old = [0, 0, 0]; pose(o); } // should never happen; if it does, one thing hangs straight again instead of all being lost
}
// a firm spring worked out for the end of the step, so that it never overshoots, however light the thing is
function hold(o, r, n, off, more, most) {
  const e = give(o, r, n), a = speedAt(o, r), v = a[0] * n[0] + a[1] * n[1] + a[2] * n[2], k = TUNE.PULL, c = 2 * Math.sqrt(k / e);
  const f = clamp((k * (off - v * STEP) - c * v) / (1 + e * STEP * (c + k * STEP)) + more, -most, most) * STEP; push(o, r, n.map((q) => q * f));
}
function shift(o, r, n, l) { const d = mul(o.inv, toBody(o, cross(r, n))); for (let k = 0; k < 3; k++) o.q[k] += d[k] * l; pose(o); wake(o); }
const place = (o, v) => { const r = spin(o.R, v); r[0] += o.x; return r; };

// nearest points of two short lines, seen from the front
function nearest(a, b, c, d) {
  const u = [b[0] - a[0], b[1] - a[1]], v = [d[0] - c[0], d[1] - c[1]], r = [a[0] - c[0], a[1] - c[1]], A = u[0] ** 2 + u[1] ** 2, E = v[0] ** 2 + v[1] ** 2, F = v[0] * r[0] + v[1] * r[1], C = u[0] * r[0] + u[1] * r[1], B = u[0] * v[0] + u[1] * v[1]; let s = 0, t = 0;
  if (A < 1e-9) t = E < 1e-9 ? 0 : clamp(F / E, 0, 1); else if (E < 1e-9) s = clamp(-C / A, 0, 1);
  else { const D = A * E - B * B; s = D > 1e-12 ? clamp((B * F - C * E) / D, 0, 1) : 0; t = (B * s + F) / E; if (t < 0) { t = 0; s = clamp(-C / A, 0, 1); } else if (t > 1) { t = 1; s = clamp((B - C) / A, 0, 1); } }
  return [s, t];
}
const on = (a, b, s) => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * s);
// Two things whose outlines meet, as the visitor sees them, always knock sideways, and each stays on its own side. Letting thin ones slip by in front of
// each other was tried: it looked as if they went through each other, and a few got stuck behind a pan.
function* pairs(A, B) {
  const turn = (A.q[2] + B.q[2]) / 2, ex = Math.cos(turn), ey = Math.sin(turn); // from the left one to the right one, square to how they hang
  for (const f of A.solid) for (const g of B.solid) {
    const fa = place(A, f.a), fb = place(A, f.b), ga = place(B, g.a), gb = place(B, g.b), [s, t] = nearest(fa, fb, ga, gb), p = on(fa, fb, s), q = on(ga, gb, t), l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    let nx = l > 1e-6 ? (q[0] - p[0]) / l : ex, ny = l > 1e-6 ? (q[1] - p[1]) / l : ey; const back = nx * ex + ny * ey, wrong = back < -0.2; if (wrong) { nx -= 2 * back * ex; ny -= 2 * back * ey; }
    yield { deep: wrong ? f.r + g.r + l : f.r + g.r - l, n: [nx, ny, 0], r: f.r, p, z: (Math.max(p[2] - f.h, q[2] - g.h) + Math.min(p[2] + f.h, q[2] + g.h)) / 2 };
  }
}
function touch(A, B, round, sound) { // gives back how deep they are in each other
  let most = 0; if ((A.asleep && B.asleep) || B.x - A.x > A.size + B.size) return most;
  for (const { deep, n, r, p, z } of pairs(A, B)) {
    if (deep < -0.03) continue; most = Math.max(most, deep);
    const e = Math.max(0, r - Math.max(0, deep) / 2), at = [p[0] + n[0] * e, p[1] + n[1] * e], ra = [at[0] - A.x, at[1], 0], rb = [at[0] - B.x, at[1], 0];
    const a = speedAt(A, ra), b = speedAt(B, rb), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = u[0] * n[0] + u[1] * n[1], a0 = speedAt(A, ra, A.before), b0 = speedAt(B, rb, B.before), v0 = (b0[0] - a0[0]) * n[0] + (b0[1] - a0[1]) * n[1], hit = v0 < -0.04 && !round; // a knock is what they brought along, not the push of a hand in this very step
    if (hit) ra[2] = rb[2] = z * 0.14; // a knock turns them a little; rounded sides send most of it through the middle. Leaning on each other does not
    const ea = give(A, ra, n), eb = give(B, rb, n);
    if (v < 0 && deep > v * STEP) { // also when they would meet within this step, or a fast thing would sink in first
      const J = -(v + (hit ? TUNE.BOUNCE * v0 : 0)) / (ea + eb); push(A, ra, n.map((k) => -k * J)); push(B, rb, n.map((k) => k * J));
      const c = [u[0] - v * n[0], u[1] - v * n[1], u[2]], m = Math.hypot(...c); // rubbing along each other
      if (m > 1e-4) { const d = c.map((k) => k / m), K = Math.min(TUNE.SLIDE * J, m / (give(A, ra, d) + give(B, rb, d))); push(A, ra, d.map((k) => k * K)); push(B, rb, d.map((k) => -k * K)); }
      if (!round) sound?.(A, B, J);
    }
    if (deep > 0.0002) { const c = 0.4 * Math.min(0.004, deep - 0.0002) / (ea + eb); shift(A, ra, n, -c); shift(B, rb, n, c); }
  }
  return most;
}
export const depth = (A, B) => Math.max(0, ...[...pairs(A, B)].map((c) => c.deep)); // how far one outline lies over the other

// how far a point of the picture is from a thing, less than nought when on it, and how far in front of the hook it was met. `slope`: how the line of sight leans
export function far(o, x, y, slope = [0, 0]) { let best = [Infinity, 0]; for (const f of o.solid) { const a = place(o, f.a), b = place(o, f.b), z = (a[2] + b[2]) / 2 + f.h, X = x + slope[0] * z, Y = y + slope[1] * z, u = [b[0] - a[0], b[1] - a[1]], l = u[0] ** 2 + u[1] ** 2, s = l < 1e-9 ? 0 : clamp(((X - a[0]) * u[0] + (Y - a[1]) * u[1]) / l, 0, 1), d = Math.hypot(X - a[0] - u[0] * s, Y - a[1] - u[1] * s) - f.r; if (d < best[0]) best = [d, z]; } return best; }
export const inside = (o, x, y, more = 0) => far(o, x, y)[0] < more;

export function knock(w, o, x, y) { // a tap: away from the side that was hit, and a little towards the wall
  const local = unspin(o.R, [x - o.x, y, 0]), side = Math.abs(local[0]) < 0.004 ? (o.last = -(o.last ?? -1)) : -Math.sign(local[0]);
  const y0 = Math.min(y, -0.03), m = o.inertia[2][2] / Math.max(0.01, y0 * y0), J = TUNE.KNOCK * Math.min(2.4, (m / 0.35) ** 0.7); // a finger gives a light thing less, because it gets out of the way
  push(o, [0, y0, 0.004], [side * J, 0, 0]); push(o, [(x - o.x) * 0.12, y0, 0], [0, 0, -0.2 * J]);
}
export const draught = (w) => { for (const o of w.all) o.breeze = o.mass * o.d / (0.05 + 0.25 * o.d) * (0.55 + 0.45 * Math.min(1, 0.2 / o.mass)); w.draught = { x: w.all[0].x - 0.25, end: w.all.at(-1).x + 0.25, v: 0.62, f: 0.42 }; for (const o of w.all) wake(o); };
export const quiet = (w) => !w.draught && !w.held && w.all.every((o) => o.asleep);
export const rest = (w) => { w.draught = w.held = null; for (const o of w.all) { o.q = [0, 0, 0]; o.w = [0, 0, 0]; o.old = [0, 0, 0]; o.asleep = true; pose(o); } };
export { step };
// one thing is held aside in a still picture: the others make room, nothing moves by itself
export function makeRoom(w, held) {
  const goal = held.q[2]; for (const o of w.all) { o.w = [0, 0, 0]; o.q = [0, 0, 0]; pose(o); o.asleep = false; }
  for (let r = 1; r <= 60; r++) { // brought there little by little, so that nothing is jumped over
    for (let i = 0; i + 1 < w.all.length; i++) for (let j = i + 1; j < w.all.length; j++) touch(w.all[i], w.all[j], 1);
    held.q = [0, 0, goal * Math.min(1, r / 45)]; for (const o of w.all) { o.w = [0, 0, 0]; o.q[1] *= 0.5; o.q[0] *= 0.5; pose(o); }
  }
  for (const o of w.all) { o.old = o.q.slice(); o.asleep = true; }
}
