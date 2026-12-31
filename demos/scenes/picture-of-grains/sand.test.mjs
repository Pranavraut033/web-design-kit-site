// node sand.test.mjs   Counts every grain and measures the heap, the furrow and the way home. It takes about a minute.
import assert from 'node:assert/strict';
import { makeSand, CELL, KIN, STEP } from './sand.js';
import { plan } from './picture.js';

const W = 262, D = 236, N = 240000;
const image = (f) => { const w = 120, h = 108, data = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set([...f(x / w, y / h), 255], 4 * (x + y * w)); return { w, h, data }; };
const round = (x, y, r) => (u, v) => Math.hypot(u - x, (v - y) * 0.9) < r;
const jug = round(0.5, 0.5, 0.25), pan = round(0.6, 0.4, 0.25);
const A = image((x, y) => (jug(x, y) ? [40, 25, 20] : y < 0.6 ? [190, 195, 195] : [190, 145, 95])), B = image((x, y) => (pan(x, y) ? [200, 110, 60] : [205, 200, 185]));

function all(s, when) { // each grain is in exactly one stack or in the air, inside the tray, with sound numbers
  const met = new Uint8Array(s.count); let lying = 0;
  for (let c = 0; c < s.top.length; c++) for (let i = s.top[c]; i >= 0; i = s.below[i]) { assert.equal(met[i], 0, `${when}: grain ${i} lies twice`); met[i] = 1; lying++; assert.equal(s.cellOf[i], c); }
  assert.equal(lying + s.air, s.count, `${when}: grains lost or made`);
  for (let i = 0; i < s.count; i++) assert.ok(s.x1[i] >= 0 && s.x1[i] <= s.w && s.z1[i] >= 0 && s.z1[i] <= s.d && s.y1[i] >= 0 && s.y1[i] < 60, `${when}: grain ${i} is outside`);
}
let small; const mirror = (m) => { const n = 20000, o = { x: new Float32Array(n), z: new Float32Array(n), colour: new Uint8Array(n), layer: new Uint8Array(n), deep: new Uint8Array(n) }; for (let i = 0; i < n; i++) { o.x[i] = (i % 200 + 0.5) * 1.3; o.z[i] = ((i / 200 | 0) + 0.5) * 2.3; o.colour[i] = (i % 200 < 100) === !m ? 1 : 4; } return o; };
const rest = (s) => { let n = 0; while (!s.still() && n++ < 2600) s.step(); assert.ok(s.still(), 'comes to rest'); return n * STEP; };

{ // a heap poured on one spot
  const n = 40000, s = makeSand(160, 160, n), slot = { x: new Float32Array(n), z: new Float32Array(n), colour: new Uint8Array(n), layer: new Uint8Array(n) };
  for (let i = 0; i < n; i++) { const a = i * 2.39996, r = 14 * Math.sqrt(i / n); slot.x[i] = 80 + r * Math.cos(a); slot.z[i] = 80 + r * Math.sin(a); }
  s.place(slot); s.calm(); const t = rest(s); all(s, 'heap'); const ring = [], many = [];
  for (let c = 0; c < s.height.length; c++) { const r = Math.round(Math.hypot((c % s.nx + 0.5) * CELL - 80, ((c / s.nx | 0) + 0.5) * CELL - 80)); ring[r] = (ring[r] || 0) + s.height[c]; many[r] = (many[r] || 0) + 1; }
  const h = ring.map((v, r) => v / many[r]), top = h[2], a = h.findIndex((v) => v < top * 0.75), b = h.findIndex((v) => v < top * 0.25), angle = Math.atan((h[a] - h[b]) / (b - a)) * 180 / Math.PI;
  console.log(`heap: ${top.toFixed(1)} mm high, slope ${angle.toFixed(1)} degrees, still after ${t.toFixed(1)} s`); assert.ok(angle > 28 && angle < 36);
}

const s = makeSand(W, D, N); let plans = plan([A, B], s, { x: W / 2, z: D / 2, w: 98, h: 88 }, N); const count = (c) => { const u = new Int32Array(9); for (const k of c) u[k]++; return u.join(); };
assert.equal(count(plans[0].colour), count(plans[1].colour), 'both pictures use the same grains'); s.colour.set(plans[0].colour); const colours = s.colour.slice();
plans = plans.map((p) => s.settle(p)); s.place(plans[0]); all(s, 'start');
const shows = (p) => { // how much of what is seen has the colour the picture asks for there
  const want = new Int16Array(s.top.length).fill(-1); for (let i = 0; i < N; i++) { const c = (p.x[i] / CELL | 0) + s.nx * (p.z[i] / CELL | 0); if (!p.deep[i] && (want[c] < 0 || p.layer[i] > want[c] >> 8)) want[c] = p.layer[i] << 8 | p.colour[i]; }
  let ok = 0, n = 0; for (let c = 0; c < want.length; c++) if (want[c] >= 0) { n++; if (s.top[c] >= 0 && s.colour[s.top[c]] === (want[c] & 255)) ok++; } return ok / n; };

s.press(50, 118); for (let k = 1; k <= 100; k++) { s.follow(50 + k * 1.6, 118, STEP); s.step(); } s.release(); const slow = rest(s); all(s, 'slow stroke');
{ const mid = 118 / CELL | 0, h = []; for (let z = -28; z <= 28; z++) { let v = 0; for (let x = 100; x < 280; x++) v += s.height[x + (mid + z) * s.nx]; h.push(v / 180); }
  const floor = h[28], bank = Math.max(...h.slice(0, 28)), bed = (h[0] + h[1] + h[2]) / 3; console.log(`furrow: ${floor.toFixed(2)} mm left in the middle, bed ${bed.toFixed(1)} mm, banks ${bank.toFixed(1)} mm, still ${slow.toFixed(2)} s after the hand`); assert.ok(floor < 0.3 && bank > bed * 1.15); }

const old = s.x1.slice(); s.press(60, 60); for (let k = 1; k <= 14; k++) { s.follow(60 + k * 10, 60, STEP); s.step(); } s.release(); let far = 0; for (let i = 0; i < N; i++) if (s.x1[i] > 212 && old[i] < 200) far++; rest(s); all(s, 'quick stroke'); console.log(`quick stroke: ${far} grains thrown more than 12 mm ahead of the finger`); assert.ok(far > 20);

for (const v of [67, 150, 300, 600, 900, 1500]) for (const every of [0.008, 0.033]) { // while the finger moves, and with pointer events that come seldom
  s.place(plans[0]); s.press(50, 118); const n = Math.round(160 / v / every); let high = 0, spare = 0;
  for (let k = 1; k <= n; k++) { s.follow(50 + 160 * k / n, 118, 160 / v / n); spare += every; while (spare > STEP) { s.step(); spare -= STEP; for (const h of s.height) if (h > high) high = h; } }
  s.release(); rest(s); let lane = 0, many = 0, bridge = 0; for (let x = 60; x < 195; x += CELL) { let row = 0; for (let q = -3; q <= 3; q++) row += s.height[(x / CELL | 0) + s.nx * ((118 / CELL | 0) + q)] / 7; lane += row; many++; bridge = Math.max(bridge, row); }
  console.log(`stroke ${v} mm/s, an event every ${every * 1000} ms: highest during it ${high.toFixed(1)} mm, left in the lane ${(lane / many).toFixed(3)}, highest bridge ${bridge.toFixed(2)}`); assert.ok(high < 7 && lane / many < 0.06 && bridge < 0.6); }
{ s.place(plans[0]); for (let k = 0; k < 8; k++) { s.knock(131, 118); rest(s); } let bare = 0, many = 0, pale = 0; for (let z = 98; z < 138; z += CELL) for (let x = 111; x < 151; x += CELL) { const c = (x / CELL | 0) + s.nx * (z / CELL | 0); many++; if (s.top[c] < 0) bare++; else if (KIN[s.colour[s.top[c]]] === 2) pale++; }
  console.log(`eight taps on one spot: ${(bare / many * 100).toFixed(1)}% bare, ${(pale / many * 100).toFixed(1)}% pale in the dark part`); assert.ok(bare / many < 0.08 && pale / many < 0.06); all(s, 'eight taps'); }
{ s.place(plans[0]); for (let k = 0; k < 40; k++) { const o = 20 + (k * 37) % 160; s.press(o, 200 - o * 0.6); for (let j = 1; j <= 20; j++) { s.follow(o + (6 - o) * j / 20, 200 - o * 0.6 + (6 - 200 + o * 0.6) * j / 20, STEP * 2); s.step(); s.step(); } s.release(); } rest(s); const h = s.height.reduce((a, b) => Math.max(a, b), 0); console.log(`forty strokes into one corner: ${h.toFixed(1)} mm high, the rim is 8`); assert.ok(h < 8); all(s, 'corner'); }
{ let wrong = 0; for (let k = 0; k < 300; k++) { const t = k ? small : (small = makeSand(W, D, 20000)); if (!k) t.colour.set(mirror(0).colour); const p = mirror(k & 1); t.place(p); const c = new Map(); for (let i = 0; i < 20000; i++) c.set((p.x[i] / CELL | 0) + t.nx * (p.z[i] / CELL | 0), p.colour[i]); for (let i = 0; i < 20000; i++) if (c.get(t.cellOf[i]) !== t.colour[i]) wrong++; } console.log('300 instant changes, grains left in the old picture:', wrong); assert.equal(wrong, 0); }
s.knock(140, 150); all(s, 'tap, in the air'); let high = 0; for (let i = 0; i < N; i++) high = Math.max(high, s.lift[i]); console.log(`tap: ${s.air} grains jump, the highest ${high.toFixed(1)} mm, still after ${rest(s).toFixed(2)} s`); all(s, 'tap');
s.walk(); const home = rest(s); all(s, 'back'); console.log(`back: ${home.toFixed(1)} s, ${(shows(plans[0]) * 100).toFixed(1)}% of the surface shows its colour`); assert.ok(shows(plans[0]) > 0.85);
for (const n of [1, 0, 1, 0]) { s.walk(plans[n]); const t = rest(s); all(s, 'next'); console.log(`picture ${n + 1}: ${t.toFixed(1)} s, ${(shows(plans[n]) * 100).toFixed(1)}%`); assert.ok(shows(plans[n]) > 0.85); }
for (let k = 0; k < 60; k++) { const r = (n) => Math.abs(Math.sin(k * 12.9898 + n * 78.233) * 43758.5453) % 1; if (k % 7 === 3) s.walk(plans[k & 1]); if (k % 3) { const px = (v) => 6 + v * (W - 12), pz = (v) => 6 + v * (D - 12); s.press(px(r(1)), pz(r(2))); for (let j = 0; j < 12; j++) { s.follow(px(r(3 + j)), pz(r(30 + j)), 0.004 + 0.05 * r(60 + j)); s.step(); } s.release(); } else s.knock(r(5) * W, r(6) * D); for (let j = 0; j < 20; j++) s.step(); }
rest(s); all(s, '60 rough hands'); assert.deepEqual(s.colour, colours, 'no grain changed its colour'); console.log(`highest heap ${s.height.reduce((a, b) => Math.max(a, b), 0).toFixed(1)} mm`); console.log('60 rough strokes and taps, some while the tray shakes: every grain is still there');
