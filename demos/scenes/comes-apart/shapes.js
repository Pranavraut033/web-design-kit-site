// The coffee maker, built from numbers. Everything here is in millimetres in the closed pot, y up from the table; scene.js scales to metres.
// Ring 50 x 65, plate 57, height 160 and base 83 to 90 are the usual sizes of a three-cup pot. The rest is by eye, made to fit.
export const PITCH = 4, TURNS = 1.2;                    // the thread: rise per turn, and how far until it lets go
export const MAT = { cast: 0, turned: 1, inside: 2, pressed: 3, plate: 4, rubber: 5, bakelite: 6, brass: 7, steel: 8, coffee: 9, cup: 10 };
export const BODY = { chamber: 0, funnel: 1, ring: 2, plate: 3, pot: 4, lid: 5 };
export const HINGE = [46.6, 139.6];                     // the pin the lid turns on, x and y
const { hypot, sin, cos, abs, max, min, PI, sqrt, atan2, floor, tan } = Math;
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
let coarse = 1; export const simple = (f, k = 3) => { coarse = k; try { return f(); } finally { coarse = 1; } };   // a plainer copy, for shadows

// ---------- the thread: one ridge that climbs once round per PITCH ----------
export const THREAD = { m0: 60.7, mTurns: 2.2, mLow: 33.75, mHigh: 35, f0: 62.8, fTurns: 1.7, fCrest: 34, fRoot: 35.4 };
const ridge = (d) => { d = abs(d); return 1 - ease(0.42, 1.32, d); };          // 1 on the crest, 0 in the groove; d is the distance from the middle of the ridge
const runOut = (t, n) => ease(0, 0.09, t) * ease(n, n - 0.09, t);             // the ends of a thread fade
function coil(theta, y, y0, turns) { // height of the ridge at this place; the ridge rises against theta, which makes it a right-hand thread
  const a = ((-theta / (2 * PI)) % 1 + 1) % 1; let h = 0;
  for (let k = 0; k <= turns; k++) { const t = a + k; if (t <= turns) h = max(h, ridge(y - y0 - PITCH * t) * runOut(t, turns)); }
  return h;
}
export const male = (th, y) => THREAD.mLow + (THREAD.mHigh - THREAD.mLow) * coil(th, y, THREAD.m0, THREAD.mTurns);
export const female = (th, y) => THREAD.fRoot - (THREAD.fRoot - THREAD.fCrest) * coil(th, y, THREAD.f0, THREAD.fTurns);

// ---------- outlines: [distance from the axis, height, rounding, corner radius of the eight sides (none: round), material] ----------
const O = 3.2;
const OUT = {
  chamber: [[0, 1.2, 0, 0, 1], [30, 1.2, 0.6, 0, 1], [31, 0, 0.4, 0, 1], [41.4, 0, 1.1, O, 1], [42.5, 3.4, 1.6, O, 0], [36.9, 53.5, 5, O, 0], [36.3, 58.6, 0.9, O, 0], [33.75, 58.6, 0.5, 0, 1], [33.75, 71, 0.55, 0, 1, male], [28.9, 71, 0.5, 0, 1], [28.9, 61.5, 2, 0, 1], [33, 50, 6, 0, 2], [38.2, 6.5, 5, 0, 2], [33, 3.4, 3, 0, 2], [0, 3.2, 0, 0, 2]],
  pot: [[37.3, 59.2, 0.8, O, 0], [36.6, 71.5, 4, O, 0], [35, 77.5, 9, O, 0], [43.6, 138, 0.8, O, 0], [41.5, 138, 0.6, O - 1, 10], [33.6, 87, 7, 9, 10], [30, 84, 4, 0, 10], [0, 84, 0, 0, 10]],
  under: [[5, 90, 0, 0, 2], [5, 82, 1, 0, 2], [26, 76.9, 1, 0, 2], [28.9, 76.7, 0.3, 0, 1], [28.9, 75.8, 0.2, 0, 1], [32.9, 75.8, 0.3, 0, 1], [32.9, 71.4, 0.4, 0, 1], [35.4, 71.4, 0.3, 0, 1], [35.4, 60, 0.6, 0, 1, female], [35.9, 59.2, 0.2, 0, 1], [37.3, 59.2, 0.8, O, 0]],
  column: [[12.5, 84, 3.5, 0, 10], [8.2, 84.2, 4.5, 0, 10], [6.5, 107.55, 0, 0, 10]], columnTop: [[5.6, 119.45, 0, 0, 10], [5.3, 124.2, 2.4, 0, 10], [3.4, 126.5, 1.2, 0, 10], [0, 126.7, 0, 0, 10]],
  columnIn: [[0, 125.2, 0, 0, 10], [4.1, 124.6, 1, 0, 10], [4.4, 119.45, 0, 0, 10]], columnWell: [[5.3, 107.55, 0, 0, 10], [6.2, 95, 0, 0, 10], [0, 95, 0, 0, 10]],
  lid: [[0, 145.7, 0, 0, 10], [10, 145.2, 5, 0, 10], [38.4, 139.2, 0.9, O, 10], [39.1, 136.6, 0.3, O, 10], [40.3, 136.6, 0.3, O, 10], [40.7, 138.3, 0.3, O, 10], [44.2, 138.25, 0.3, O, 1], [44.4, 139.7, 0.5, O, 0], [40.4, 140.6, 2.2, O, 0], [12, 146.6, 5, 9, 0], [5.2, 147.2, 0.5, 0, 0], [0, 147.2, 0, 0, 0]],
  screw: [[0, 143.4, 0, 0, 8], [2.2, 143.6, 1.2, 0, 8], [3.3, 144.6, 0.5, 0, 8], [3.3, 145.4, 0.2, 0, 8], [5.4, 145.4, 0.3, 0, 8], [5.4, 146, 0, 0, 8]],   // holds the knob, seen when the lid is up
  knob: [[4, 147, 0, 0, 6], [4, 149.6, 1.4, 0, 6], [7.4, 151.2, 1.6, 0, 6], [8, 156.8, 2.6, 0, 6], [5, 159.8, 3, 0, 6], [0, 160, 0, 0, 6]],
  funnel: [[4.2, 9, 0.3, 0, 3], [5, 9, 0.3, 0, 3], [5.9, 37, 5, 0, 3], [9, 42.5, 6, 0, 3], [28.3, 47.5, 2.6, 0, 3], [28.3, 71, 0.5, 0, 3], [32.6, 71, 0.38, 0, 3], [32.6, 71.8, 0.38, 0, 3], [27.6, 71.8, 0.9, 0, 3], [27.6, 50, 0.4, 0, 3]],
  tube: [[4.1, 41, 0, 0, 2], [4.1, 9, 0.2, 0, 3], [4.6, 9, 0, 0, 3]],
  coffee: [[27.62, 70, 0.5, 0, 9], [27.1, 70.9, 1, 0, 9], [20, 71.15, 2, 0, 9], [0, 71.2, 0, 0, 9]],
  ring: [[25, 71.8, 0.9, 0, 5], [32.5, 71.8, 1, 0, 5], [32.5, 75.8, 1, 0, 5], [25, 75.8, 0.9, 0, 5], [25, 71.8, 0.9, 0, 5]],
};

// a line with rounded corners, with the true direction of the surface at every point
function path(list, step = 3) {
  step *= coarse; const out = [], n = list.length, loop = list[0][0] === list[n - 1][0] && list[0][1] === list[n - 1][1];
  const seg = (i) => { const a = list[i], b = list[i + 1], l = hypot(b[0] - a[0], b[1] - a[1]); return { d: [(b[0] - a[0]) / l, (b[1] - a[1]) / l], l }; };
  const cut = list.map((p, i) => { const a = i ? seg(i - 1) : loop ? seg(n - 2) : null, b = i < n - 1 ? seg(i) : loop ? seg(0) : null; if (!a || !b || !p[2]) return null;
    const turn = atan2(a.d[0] * b.d[1] - a.d[1] * b.d[0], a.d[0] * b.d[0] + a.d[1] * b.d[1]), t = min(p[2] * abs(tan(turn / 2)), a.l * 0.49, b.l * 0.49); return abs(turn) < 0.01 ? null : { turn, t, R: t / abs(tan(turn / 2)), a, b }; });
  const corner = (p, A) => p[3] || -1;
  const put = (r, y, d, c, m, f) => out.push({ r, y, nr: d[1], ny: -d[0], c, m, f });
  for (let i = 0; i < n; i++) {
    const p = list[i], k = cut[i];
    if (k) { const steps = max(2, Math.ceil((coarse > 1 ? 2 : 5) * abs(k.turn) / 1.2 * (k.R > 3 ? 1.6 : 1))), s = Math.sign(k.turn), a0 = atan2(k.a.d[1], k.a.d[0]), ox = p[0] - k.a.d[0] * k.t - s * k.R * k.a.d[1], oy = p[1] - k.a.d[1] * k.t + s * k.R * k.a.d[0];
      const from = loop && i === 0 ? 0.5 : 0, to = loop && i === n - 1 ? 0.5 : 1;
      for (let j = 0; j <= steps; j++) { const a = a0 + k.turn * mix(from, to, j / steps); put(ox + s * k.R * sin(a), oy - s * k.R * cos(a), [cos(a), sin(a)], corner(p), j < steps / 2 ? p[4] : list[min(n - 1, i + 1)][4], null); } }
    else { if (i) put(p[0], p[1], seg(i - 1).d, corner(p), p[4], null); if (i < n - 1 && (!i || p[2] === 0)) put(p[0], p[1], seg(i).d, corner(p), list[i + 1][4], null); }
    if (i < n - 1) { const { d, l } = seg(i), t0 = k ? k.t : 0, t1 = l - (cut[i + 1]?.t ?? 0), f = list[i + 1][5], q = f ? 0.22 * coarse : step, m = Math.ceil((t1 - t0) / q); // walk along the straight
      for (let j = 1; j < m; j++) { const t = mix(t0, t1, j / m), c = [corner(p), corner(list[i + 1])], w = t / l; put(p[0] + d[0] * t, p[1] + d[1] * t, d, c[0] < 0 && c[1] < 0 ? -1 : mix(c[0] < 0 ? p[0] : c[0], c[1] < 0 ? list[i + 1][0] : c[1], w), list[i + 1][4], f); } }
  }
  return out;
}

const fix = (part) => { const { pos, nor, idx } = part; // every face looks the way its corners do
  for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], u = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]), v = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]), w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if ([0, 1, 2].reduce((s, k) => s + w[k] * (nor[a + k] + nor[b + k] + nor[c + k]), 0) < 0) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } } return part; };

// a shape that goes round: with `sides` flat faces whose corners have the radius in the row, or round where the row says so
function skin(rows, { sides = 8, arc = 14, flat = 10, turn = 0 } = {}) {
  arc = max(2, Math.round(arc / coarse)); flat = max(1, Math.round(flat / coarse)); const cols = [], h = PI / sides;
  for (let s = 0; s < sides; s++) { const mid = turn + (2 * s + 1) * h, K = [cos(mid) / cos(h), sin(mid) / cos(h)], next = turn + (2 * s + 3) * h, L = [cos(next) / cos(h), sin(next) / cos(h)];
    for (let j = 0; j <= arc; j++) { const a = mid - h + 2 * h * j / arc; cols.push({ K, n: [cos(a), sin(a)] }); }
    const a = mid + h; for (let j = 1; j < flat; j++) cols.push({ K: [mix(K[0], L[0], j / flat), mix(K[1], L[1], j / flat)], n: [cos(a), sin(a)] }); }
  cols.push(cols[0]);
  const pos = [], nor = [], tan_ = [], mat = [], idx = [], w = cols.length;
  rows.forEach((q, i) => cols.forEach(({ K, n }, j) => {
    const c = q.c < 0 ? q.r : min(q.r, q.c); let x = (q.r - c) * K[0] + c * n[0], z = (q.r - c) * K[1] + c * n[1], N = [q.nr * n[0], q.ny, q.nr * n[1]];
    if (q.f) { const th = atan2(n[1], n[0]), e = 0.03, R = q.f(th, q.y), ry = (q.f(th, q.y + e) - q.f(th, q.y - e)) / (2 * e), rt = (q.f(th + 0.002, q.y) - q.f(th - 0.002, q.y)) / 0.004 / R, s = Math.sign(q.nr), l = hypot(1, ry, rt); x = R * n[0]; z = R * n[1]; N = [s * (n[0] + rt * n[1]) / l, -s * ry / l, s * (n[1] - rt * n[0]) / l]; }
    pos.push(x, q.y, z); nor.push(...N); tan_.push(-n[1], 0, n[0]); mat.push(q.m);
    if (i && j) { const a = i * w + j; idx.push(a, a - 1, a - w - 1, a, a - w - 1, a - w); }
  }));
  return fix({ pos, nor, tan: tan_, mat, idx });
}

// bend a finished shape; the directions of the surface go with it
function warp(part, f) {
  const { pos, nor, tan } = part, e = 0.02;
  for (let i = 0; i < pos.length; i += 3) { const p = pos.slice(i, i + 3), n = nor.slice(i, i + 3), q = f(p), u0 = abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], k = u0[0] * n[0] + u0[1] * n[1] + u0[2] * n[2]; let u = u0.map((v, j) => v - k * n[j]); const l = hypot(...u); u = u.map((v) => v / l); const v = cross(n, u);
    const at = (d) => { const a = f(p.map((x, j) => x + d[j] * e)), b = f(p.map((x, j) => x - d[j] * e)); return a.map((x, j) => x - b[j]); }; const m = cross(at(u), at(v)), lm = hypot(...m); for (let j = 0; j < 3; j++) { pos[i + j] = q[j]; nor[i + j] = m[j] / lm; } const t = at(tan.slice(i, i + 3)), lt = hypot(...t) || 1; for (let j = 0; j < 3; j++) tan[i + j] = t[j] / lt; }
  return part;
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// the beak: the side opposite the handle is drawn out to a fold near the rim
const beak = ([x, y, z]) => { const up = ease(100, 139, y), a = 15.5 * up ** 1.35 * ease(20, 37, -x), W = 11 + 7 * up, v = max(0, 1 - (sqrt(z * z + 2.2) - 1.48) / W); return [x - a * v * (0.55 + 0.45 * v), y + 2.2 * up * up * ease(28, 50, -x + a * v) * v, z]; };
// slightly uneven, as a casting is; the same on both sides of a wall
const uneven = (k) => ([x, y, z]) => { const a = atan2(z, x), d = 0.16 * sin(3 * a + y * 0.07 + k) + 0.11 * sin(y * 0.19 + 2 * a + k * 2) + 0.07 * sin(5 * a - y * 0.13 + k), r = hypot(x, z) || 1, s = ease(34.5, 37, r) * (1 - 0.8 * ease(6, 1, y)); return [x + x / r * d * s, y, z + z / r * d * s]; };

function place(part, f) { const { pos, nor, tan } = part; for (const [a, k] of [[pos, 1], [nor, 0], [tan, 0]]) for (let i = 0; i < a.length; i += 3) { const q = f(a.slice(i, i + 3), k); for (let j = 0; j < 3; j++) a[i + j] = q[j]; } return fix(part); }

// a sheet with rows of real holes: every hole sits in its own small field, so nothing is painted on
function sieve(rowsOf, lift, thick, hole, mat) {
  const pos = [], nor = [], tan = [], mats = [], idx = [], S = coarse > 3 ? 5 : coarse > 1 ? 8 : 24;
  const top = (r, up) => lift(r) + (up ? thick : 0), slope = (r) => (lift(r + 0.05) - lift(r - 0.05)) / 0.1;
  const add = (x, y, z, n) => { pos.push(x, y, z); const l = hypot(...n); nor.push(...n.map((v) => v / l)); const r = hypot(x, z) || 1; tan.push(-z / r, 0, x / r); mats.push(mat); return pos.length / 3 - 1; };
  for (const [r, half, n, shift] of rowsOf) for (let i = 0; i < n; i++) {
    const a0 = (i + 0.5) / n * 2 * PI + shift, da = PI / n, R = hole / 2, ox = r * cos(a0), oz = r * sin(a0), ids = [];
    for (let j = 0; j <= S; j++) { const t = j / S * 2 * PI, c = cos(t), s = sin(t), q = max(abs(c), abs(s)), er = r + half * c / q, ea = a0 + (r ? da * s / q : 0), dx = c * cos(a0) - s * sin(a0), dz = c * sin(a0) + s * cos(a0), row = [];
      for (const up of [1, 0]) { const sg = up ? 1 : -1, g = slope(r), N = [-g * cos(a0) * sg, sg, -g * sin(a0) * sg], P = (rr) => { const x = ox + dx * rr, z = oz + dz * rr; return [x, z, hypot(x, z)]; };
        const ex = r ? er * cos(ea) : half * c / hypot(c, s) , ez = r ? er * sin(ea) : half * s / hypot(c, s), eg = slope(hypot(ex, ez)), ea2 = atan2(ez, ex), edge = add(ex, top(hypot(ex, ez), up), ez, [-eg * cos(ea2) * sg, sg, -eg * sin(ea2) * sg]);
        const [x1, z1, q1] = P(R + 0.12), [x2, z2, q2] = P(R); row.push(edge, add(x1, top(q1, up), z1, N), add(x2, top(q2, up) - sg * 0.12, z2, [-dx, 0, -dz])); }
      ids.push(row); if (j) { const a = ids[j - 1], b = row; for (const k of [0, 1, 3, 4]) idx.push(a[k], b[k], b[k + 1], a[k], b[k + 1], a[k + 1]); idx.push(a[2], b[2], b[5], a[2], b[5], a[5]); } }
  }
  return fix({ pos, nor, tan, mat: mats, idx });
}
// the middle of the column, with its two openings cut through the wall
function openings(mat) {
  const pos = [], nor = [], tan = [], mats = [], idx = [], S = coarse > 1 ? 16 : 40, M = 6, mid = 113.5, half = 6, wide = 0.46, tall = 4.3, wall = 1.2, radius = (y) => mix(6.5, 5.6, (y - 107.5) / 12);
  const add = (a, y, r, n) => { pos.push(r * cos(a), y, r * sin(a)); nor.push(...n); tan.push(-sin(a), 0, cos(a)); mats.push(mat); return mats.length - 1; };
  for (const side of [-1, 1]) { let before = null; for (let j = 0; j <= S; j++) {
    const t = j / S * 2 * PI, c = cos(t), s = sin(t), q = max(abs(c), abs(s)), row = [];
    for (const inner of [0, 1]) for (let m = 0; m <= M; m++) { const k = m / M, a = side * PI / 2 + mix(wide * c, PI / 2 * c / q, k), y = mid + mix(tall * s, half * s / q, k), g = inner ? -1 : 1; row.push(add(a, y, radius(y) - inner * wall, [g * cos(a), 0.07 * g, g * sin(a)])); }
    for (const inner of [0, 1]) { const a = side * PI / 2 + wide * c, y = mid + tall * s; row.push(add(a, y, radius(y) - inner * wall, [sin(a) * c, -s, -cos(a) * c])); }
    if (before) for (let k = 0; k <= 2 * M + 2; k++) if (k !== M && k !== 2 * M + 1) idx.push(before[k], row[k], row[k + 1], before[k], row[k + 1], before[k + 1]);
    before = row; } }
  return fix({ pos, nor, tan, mat: mats, idx });
}
const HOLES = [[0, 1.6, 1, 0], ...[1, 2, 3, 4, 5, 6].map((k) => [0.1 + 3 * k, 1.5, 6 * k, 0.13 * k * k])], SHEET = 0.8;
const dome = (r) => 75.8 + 1.0 * ease(24.2, 20.8, r);        // the plate is pressed up a little in the middle

// a bar along a line in the x-y plane, w wide and h deep, with rounded edges and ends
function bar(line, mat) {
  const pos = [], nor = [], tan = [], mats = [], idx = [], rows = [], N = line.length, sec = [], A = coarse > 1 ? 2 : 6;
  for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) for (let j = 0; j <= A; j++) { const a = atan2(sy, sx) + (j / A - 0.5) * PI / 2; sec.push([sx, sy, cos(a), sin(a)]); }
  for (let i = 0; i < N; i++) { const a = line[max(0, i - 1)], b = line[min(N - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const ends = i === 0 ? [[-1, 0], [-0.8, 0.6], [-0.5, 0.866], [0, 1]] : i === N - 1 ? [[0, 1], [0.5, 0.866], [0.8, 0.6], [1, 0]] : [[0, 1]]; for (const [s, c] of ends) rows.push({ p: line[i], t, s, c }); }
  const w = sec.length + 1;
  rows.forEach(({ p, t, s, c }, i) => { for (let j = 0; j < w; j++) { const [sx, sy, cx, cy] = sec[j % sec.length], [x, y, W, H, R] = p, q = R * c, a = sx * (W / 2 - R) + cx * q, b = sy * (H / 2 - R) + cy * q, m = [-t[1], t[0]], e = s * R; pos.push(x + m[0] * b + t[0] * e, y + m[1] * b + t[1] * e, a); nor.push(m[0] * cy * c + t[0] * s, m[1] * cy * c + t[1] * s, cx * c); tan.push(t[0], t[1], 0); mats.push(mat); if (i && j) { const k = i * w + j; idx.push(k, k - 1, k - w - 1, k, k - w - 1, k - w); } } });
  for (const [i, s] of [[0, -1], [rows.length - 1, 1]]) { const { p, t } = rows[i], o = pos.length / 3; pos.push(p[0] + t[0] * s * p[4], p[1] + t[1] * s * p[4], 0); nor.push(t[0] * s, t[1] * s, 0); tan.push(0, 0, 1); mats.push(mat); for (let j = 1; j < w; j++) idx.push(o, i * w + j, i * w + j - 1); }
  return fix({ pos, nor, tan, mat: mats, idx });
}
const curve = (P, n) => { const out = []; for (let i = 0; i < P.length - 1; i++) { const a = P[max(0, i - 1)], b = P[i], c = P[i + 1], d = P[min(P.length - 1, i + 2)]; for (let j = 0; j < n; j++) { const t = j / n; out.push(b.map((v, k) => 0.5 * (2 * v + (c[k] - a[k]) * t + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * t * t + (3 * v - a[k] - 3 * c[k] + d[k]) * t ** 3))); } } out.push(P.at(-1)); return out; };
const HANDLE = [[50.5, 131.6, 17, 11, 2.6], [58, 132, 17.4, 11, 2.6], [67, 131.8, 17.6, 11, 2.7], [74.5, 128.6, 17.6, 10.8, 2.8], [77.6, 121, 17.4, 10.5, 2.8], [77.4, 108, 17, 10.2, 2.8], [76, 94, 16.4, 10, 2.8], [74.4, 81.5, 15.6, 9.6, 2.8]];

const rod = (x, y, r, z0, z1, mat, f = 0.35) => place(skin(path([[0, z0, 0, 0, mat], [r, z0, f, 0, mat], [r, z1, f, 0, mat], [0, z1, 0, 0, mat]], 9), { arc: 5 }), (p, k) => [p[0] + k * x, p[2] + k * y, p[1]]);
const box = (x0, x1, y0, y1, z, R, mat) => bar([[x0 + R, (y0 + y1) / 2, 2 * z, y1 - y0, R], [x1 - R, (y0 + y1) / 2, 2 * z, y1 - y0, R]], mat);

// what each of the six loose bodies is made of
export function build() {
  const M = MAT, turned = (name, o) => skin(path(OUT[name]), o), both = (p) => warp(p, beak), V = 38.6;   // V: height of the valve
  const valve = [skin(path([[6, -1, 0, 0, M.brass], [6, 0.7, 0.3, 0, M.brass], [4, 0.7, 0, 0, M.brass]]), { arc: 6 }), skin(path([[4.7, 0.6, 0, 0.35, M.brass], [4.7, 4.6, 0.6, 0.35, M.brass], [2.4, 4.7, 0, 0, M.brass]]), { sides: 6, arc: 4, flat: 4 }), skin(path([[3, 4.6, 0, 0, M.brass], [3, 7, 0.5, 0, M.brass], [1.5, 7, 0.2, 0, M.brass], [1.5, 6.2, 0, 0, M.brass]]), { arc: 6 }), skin(path([[1.15, 6.2, 0, 0, M.steel], [1.15, 7.8, 0.4, 0, M.steel], [0, 7.9, 0, 0, M.steel]]), { arc: 4 })]
    .map((p) => place(p, (q, k) => { const a = 0.112, x = q[1], y = q[0]; return [x * cos(a) - y * sin(a) + k * 38.35, x * sin(a) + y * cos(a) + k * V, q[2]]; }));
  const plate = [sieve(HOLES, dome, SHEET, 1.5, M.plate), skin([19.6, 20.4, 21.2, 22, 22.8, 23.6, 24.4, 26, 27.7].map((r) => ({ r, y: dome(r) + SHEET, nr: -(dome(r + 0.05) - dome(r - 0.05)) / 0.1, ny: 1, c: -1, m: M.plate })).map(unit)), skin([19.6, 20.4, 21.2, 22, 22.8, 23.6, 24.4, 26, 28.1].map((r) => ({ r, y: dome(r), nr: (dome(r + 0.05) - dome(r - 0.05)) / 0.1, ny: -1, c: -1, m: M.plate })).map(unit)), skin(path([[27.5, 75.8, 0, 0, M.plate], [28.5, 75.8, 0.35, 0, M.plate], [28.5, 76.6, 0.35, 0, M.plate], [27.5, 76.6, 0, 0, M.plate]]))];
  return [
    [warp(turned('chamber'), uneven(1)), ...valve],
    [turned('funnel'), turned('tube'), turned('coffee')],
    [turned('ring')],
    plate,
    [warp(both(turned('pot')), uneven(4)), turned('under'), ...['column', 'columnTop', 'columnIn', 'columnWell'].map((n) => turned(n)), openings(M.cup), bar(curve(HANDLE, coarse > 1 ? 2 : 7), M.bakelite), box(40, 53, 126.4, 136.4, 4.4, 1.3, M.cast), rod(53.4, 131.6, 1.9, -8.95, 8.95, M.steel), ...[-1, 1].map((s) => place(box(41, 48.9, 133.6, 142, 1.3, 1.1, M.cast), (p, k) => [p[0], p[1], p[2] + k * s * 6.1])), rod(HINGE[0], HINGE[1], 1.05, -8, 8, M.steel)],
    [both(turned('lid')), turned('screw'), turned('knob'), rod(HINGE[0], HINGE[1], 2.1, -4.5, 4.5, M.cast), box(41, 47, 138.4, 141, 4.3, 0.9, M.cast)],
  ];
}
const unit = (q) => { const l = hypot(q.nr, q.ny); q.nr /= l; q.ny /= l; return q; };

// ---------- how far away each body is, for shadows in joints and for what the metal mirrors ----------
export const GRID = { w: 112, h: 208, step: 0.5, r0: -2, layers: 6 }, LOW = [-6, 4, 24, 26, 56, 76]; // LOW: height at the bottom of each layer
const WALLS = { // solids and hollows as plain outlines; `o` has eight sides, `c` is a round hollow, `b` is a round solid
  chamber: { o: [[0, 0], [41.4, 0], [42.5, 3.4], [36.9, 53.5], [36.3, 58.6], [0, 58.6]], c: [[0, 3.2], [33, 3.4], [38.2, 6.5], [33, 50], [28.9, 61.5], [28.9, 80], [0, 80]], b: [[28.9, 56], [34.4, 56], [34.4, 71], [28.9, 71]] },
  funnel: { b: [[0, 41], [4.1, 41], [4.1, 9], [5, 9], [5.9, 37], [9, 42.5], [28.3, 47.5], [28.3, 71], [32.6, 71], [32.6, 71.8], [27.6, 71.8], [27.6, 71.1], [0, 71.1]] },
  ring: { b: [[25, 71.8], [32.5, 71.8], [32.5, 75.8], [25, 75.8]] },
  plate: { b: [[0, 76.8], [21, 76.8], [24, 75.8], [28.5, 75.8], [28.5, 76.6], [24, 76.6], [21, 77.6], [0, 77.6]] },
  pot: { o: [[0, 59.2], [37.3, 59.2], [36.6, 71.5], [35, 77.5], [43.6, 138], [0, 138]], c: [[0, 40], [35.4, 40], [35.4, 71.4], [32.9, 71.4], [32.9, 75.8], [28.9, 75.8], [28.9, 76.7], [5, 82], [5, 84], [31, 84], [34, 87], [41.5, 138], [41.5, 170], [0, 170]], b: [[0, 82], [5, 82], [28.9, 76.7], [31, 77], [34, 84], [8, 84], [5.6, 119.5], [5.2, 124.4], [3.4, 126.6], [0, 126.7]] },
  lid: { o: [[0, 145.6], [10, 145.2], [38.4, 139.2], [39.1, 136.6], [40.3, 136.6], [40.7, 138.3], [44.2, 138.2], [44.4, 139.7], [40.4, 140.6], [12, 146.6], [0, 147.2]], b: [[0, 146], [4, 146], [4, 149.6], [7.4, 151.2], [8, 156.8], [5, 159.8], [0, 160]] },
};
const poly = (P, x, y) => { if (!P) return 60; let d = 1e9, inside = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[j], [bx, by] = P[i], ex = bx - ax, ey = by - ay, axis = ax === 0 && bx === 0, t = min(1, max(0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey))); if (!axis) d = min(d, hypot(x - ax - ex * t, y - ay - ey * t)); if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside; } return inside ? -d : d; };
export function distance(body, x, y, z, turn = 0) { // the same sum as in the shader, for the check of clearances; mm, in the frame of the body
  const W = Object.values(WALLS)[body], r = hypot(x, z), a = atan2(z, x) - turn, h = PI / 4, f = ((a + h / 2) % h + h) % h - h / 2, o = r * cos(f); return min(max(poly(W.o, o, y), W.c ? -poly(W.c, r, y) : -99), poly(W.b, r, y)); }
export function distances() {
  const { w, h, step, r0 } = GRID, out = new Float32Array(w * h * 4 * 6); let i = 0;
  Object.values(WALLS).forEach((W, k) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const r = abs(r0 + (x + 0.5) * step), q = LOW[k] + (y + 0.5) * step; out[i] = poly(W.o, r, q); out[i + 1] = W.c ? -poly(W.c, r, q) : -60; out[i + 2] = poly(W.b, r, q); } });
  return out;
}
