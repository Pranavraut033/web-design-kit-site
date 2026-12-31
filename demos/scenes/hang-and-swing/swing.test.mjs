// node swing.test.mjs : periods against the formula, a brush along the row, hard pulls in every direction, and a true stop
import assert from 'node:assert/strict';
import { build } from './shapes.js';
import * as SW from './swing.js';
const names = ['whisk', 'ladle', 'saucepan', 'spoon', 'skimmer', 'milkpan', 'cup'], places = [-0.455, -0.35, -0.18, -0.022, 0.112, 0.27, 0.408];
const set = names.map(build), row = () => SW.world(set.map((o) => ({ ...o, inertia: o.inertia.map((r) => [...r]) })), places, 0.074);
for (const n of names) {
  const w = SW.world([build(n)], [0], 0.074), o = w.all[0], cross = []; o.q[2] = 0.35; o.asleep = false;
  for (let i = 0, last = 1; i < 4 / SW.STEP; i++) { SW.step(w); if (last < 0 && o.q[2] >= 0) cross.push(w.time); last = o.q[2]; }
  const want = 2 * Math.PI * Math.sqrt(o.inertia[2][2] / o.mass / SW.G / o.d) * (1 + 0.35 ** 2 / 16);
  assert(Math.abs(cross[1] - cross[0] - want) / want < 0.02, `${n}: ${cross[1] - cross[0]} s, formula ${want} s`);
}
const w = row(); let deep = 0;
w.hand = (t) => t < 1 ? { x: -0.6 + 1.2 * t, y: -0.22, vx: 1.2, vy: 0 } : null;
for (let i = 0; i < 40 / SW.STEP; i++) { SW.step(w); for (let k = 0; k < 6; k++) deep = Math.max(deep, SW.depth(w.all[k], w.all[k + 1])); }
assert(deep < 0.001, `things sink ${deep * 1000} mm into each other`);
assert(SW.quiet(w) && w.all.every((o) => o.w.every((v) => v === 0)), 'still moving after 40 s');
// pull each one far, high and fast, let go, and see that all are still there, on their own sides and not stuck in each other
for (let i = 0; i < 7; i++) for (const X of [-0.6, -0.3, 0.3, 0.6]) for (const Y of [0.05, -0.02, -0.15, -0.3]) {
  const w = row(), o = w.all[i]; w.held = { o, at: [0, -o.d, 0], z: 0 }; o.asleep = false;
  w.hand = (t) => { const u = Math.min(1, t / 0.4); return { x: o.x + X * u, y: -o.d + (Y + o.d) * u, vx: 0, vy: 0 }; };
  const what = `${names[i]} pulled to ${X}, ${Y}`; let long = 0;
  for (let k = 0; k < 4 / SW.STEP; k++) {
    if (k === Math.round(1 / SW.STEP)) w.held = null; SW.step(w);
    assert(w.all.every((q) => [...q.q, ...q.w].every(Number.isFinite)), `${what}: lost`);
    if (k % 8 === 0) { let d = 0; for (let a = 0; a < 7; a++) for (let b = a + 1; b < 7; b++) d = Math.max(d, SW.depth(w.all[a], w.all[b])); long = d > 0.004 ? long + 8 * SW.STEP : 0; assert(d < 0.02 && long < 0.1, `${what}: ${d * 1000} mm into each other for ${long} s`); }
  }
}
console.log('ok');
