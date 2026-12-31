// The things on the rail, built from numbers. Metres. Each one hangs from its own origin: the top of the hook's wire. y is up, z comes out of the wall.
import { ExtrudeGeometry, Path, Shape, Vector2 } from 'three';

export const MAT = { copper: 0, iron: 1, steel: 2, wood: 3, leather: 4, inside: 5, brass: 6, spun: 7, hammered: 8 };
const WEIGHT = [8900, 7600, 7850, 690, 900, 7850, 8500, 8900, 8900]; // kg per cubic metre
let coarse = 1; // the soft shadows are cast by a simpler copy
const { hypot, sin, cos, abs, max, min, PI, sqrt } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const ease = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k / 4; };

// ---------- builders: each gives a closed solid, so that weight and balance can be worked out from the drawn shape ----------
function finish(part) { // turn faces outward
  if (volume(part) < 0) for (let i = 0; i < part.idx.length; i += 3) { const a = part.idx[i]; part.idx[i] = part.idx[i + 1]; part.idx[i + 1] = a; }
  return part;
}
function volume({ pos, idx }) {
  let v = 0;
  for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3]; v += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) + pos[a + 1] * (pos[b + 2] * pos[c] - pos[b] * pos[c + 2]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]); }
  return v / 6;
}
const arc = (r, z, R, a0, a1, n = 7) => Array.from({ length: n + 1 }, (_, i) => { const a = mix(a0, a1, i / n); return [r + R * cos(a), z + R * sin(a)]; });

// a turned shape: profile is a list of [distance from the axis, place along it]; `out` says which way the outside lies
function turned(profile, mats, { axis = 'z', at = [0, 0, 0], seg = 96, round = 0 } = {}) {
  seg = Math.round(seg / coarse);
  { const list = [], which = []; profile.forEach((p, i) => { if (i) { const q = profile[i - 1], k = Math.ceil(hypot(p[0] - q[0], p[1] - q[1]) / 0.011 / coarse); for (let j = 1; j < k; j++) { list.push([mix(q[0], p[0], j / k), mix(q[1], p[1], j / k)]); which.push(i); } } list.push(p); which.push(i); }); profile = list; if (typeof mats !== 'number') { const m = mats; mats = (i, r, z) => m(which[i], r, z); } } // short steps: the soft light is worked out at the corners
  const pos = [], nor = [], tan = [], mat = [], idx = [], n = profile.length;
  const slope = (i) => { const a = profile[max(0, i - 1)], b = profile[i], c = profile[min(n - 1, i + 1)]; const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], lu = hypot(...u) || 1, lv = hypot(...v) || 1; return [u[0] / lu + v[0] / lv, u[1] / lu + v[1] / lv]; };
  let area = 0; for (let i = 0; i < n - 1; i++) area += (profile[i][0] + profile[i + 1][0]) * (profile[i + 1][1] - profile[i][1]);
  const side = area > 0 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const [r, z] = profile[i], s = slope(i), l = hypot(...s) || 1, nr = side * s[1] / l, nz = -side * s[0] / l;
    for (let j = 0; j <= seg; j++) {
      const a = j / seg * 2 * PI, c = cos(a), d = sin(a), k = r * (1 + round * cos(2 * a + 0.7)); // nothing beaten by hand is quite round
      if (axis === 'z') { pos.push(at[0] + k * c, at[1] + k * d, at[2] + z); nor.push(nr * c, nr * d, nz); tan.push(-d, c, 0); }
      else { pos.push(at[0] + k * c, at[1] + z, at[2] + k * d); nor.push(nr * c, nz, nr * d); tan.push(-d, 0, c); }
      mat.push(typeof mats === 'number' ? mats : mats(i, r, z));
      if (i && j) { const q = i * (seg + 1) + j; idx.push(q, q - 1, q - seg - 2, q, q - seg - 2, q - seg - 1); }
    }
  }
  return finish({ pos, nor, tan, mat, idx });
}

// wire or cord along a line of points
function wire(points, r, mat, { seg = 10, closed = false, flat = 1 } = {}) {
  seg = max(5, Math.round(seg / coarse));
  const pos = [], nor = [], tan = [], mats = [], idx = [], n = points.length; let u = null;
  const pt = (i) => points[closed ? (i + n) % n : min(n - 1, max(0, i))];
  const rows = closed ? n + 1 : n;
  for (let i = 0; i < rows; i++) {
    const a = pt(i - 1), b = pt(i + 1), p = pt(i); let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(...t); t = t.map((v) => v / l);
    if (!u) u = abs(t[2]) < 0.8 ? [0, 0, 1] : [1, 0, 0];
    let k = u[0] * t[0] + u[1] * t[1] + u[2] * t[2]; u = u.map((v, j) => v - k * t[j]); l = hypot(...u); u = u.map((v) => v / l);
    const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    const end = closed ? 1 : (i === 0 || i === n - 1) ? 0.001 : (i === 1 || i === n - 2) ? 0.75 : 1; // rounded ends
    for (let j = 0; j <= seg; j++) {
      const c = cos(j / seg * 2 * PI), d = sin(j / seg * 2 * PI), R = r * end;
      const e = [0, 1, 2].map((q) => c * u[q] * flat + d * w[q]); const m = [0, 1, 2].map((q) => c * u[q] / flat + d * w[q]), lm = hypot(...m);
      const nn = end < 0.5 ? t.map((v) => (i ? v : -v)) : m.map((v) => v / lm);
      pos.push(p[0] + e[0] * R, p[1] + e[1] * R, p[2] + e[2] * R); nor.push(...nn); tan.push(...t); mats.push(mat);
      if (i && j) { const q = i * (seg + 1) + j; idx.push(q, q - 1, q - seg - 2, q, q - seg - 2, q - seg - 1); }
    }
  }
  return finish({ pos, nor, tan, mat: mats, idx });
}

// anything forged or carved: a distance function turned into a skin
function carved(f, [x0, x1, y0, y1, z0, z1], [cx, cy, cz], mat) {
  const big = coarse > 1 ? 2.2 : 1; cx *= big; cy *= big * 1.45; cz *= coarse > 1 ? 1.5 : 1;
  const nx = Math.ceil((x1 - x0) / cx) + 1, ny = Math.ceil((y1 - y0) / cy) + 1, nz = Math.ceil((z1 - z0) / cz) + 1, val = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[at(i, j, k)] = f(x0 + i * cx, y0 + j * cy, z0 + k * cz);
  const cell = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], tan = [], mats = [], idx = [], e = 1e-4;
  const grad = (x, y, z) => { const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]; return g.map((v) => v / 2 / e); };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, p = [0, 0, 0]; const v = (a, b, c) => val[at(i + a, j + b, k + c)];
    for (let q = 0; q < 12; q++) { const ax = q >> 2, s = q & 1, t = (q >> 1) & 1, A = [0, 0, 0]; A[(ax + 1) % 3] = s; A[(ax + 2) % 3] = t; const B = [...A]; B[ax] = 1; const a = v(...A), b = v(...B); if (a < 0 === b < 0) continue; const w = a / (a - b); n++; for (let d = 0; d < 3; d++) p[d] += mix(A[d], B[d], w); }
    if (!n) continue;
    p = [x0 + (i + p[0] / n) * cx, y0 + (j + p[1] / n) * cy, z0 + (k + p[2] / n) * cz];
    let g; for (let q = 0; q < 3; q++) { g = grad(...p); const l2 = g[0] ** 2 + g[1] ** 2 + g[2] ** 2 || 1, d = max(-cx, min(cx, f(...p))) * 0.9; p = p.map((c, a) => c - g[a] * d / l2); }
    g = grad(...p); const l = hypot(...g) || 1; cell[at(i, j, k)] = pos.length / 3; pos.push(...p); nor.push(g[0] / l, g[1] / l, g[2] / l); tan.push(0, 1, 0); mats.push(mat);
  }
  const quad = (a, b, c, d, flip) => { if (min(a, b, c, d) < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = val[at(i, j, k)] < 0, c = (a, b, d) => cell[at(i + a, j + b, k + d)];
    if (s !== val[at(i + 1, j, k)] < 0) quad(c(0, -1, -1), c(0, 0, -1), c(0, 0, 0), c(0, -1, 0), !s);
    if (s !== val[at(i, j + 1, k)] < 0) quad(c(-1, 0, -1), c(-1, 0, 0), c(0, 0, 0), c(0, 0, -1), !s);
    if (s !== val[at(i, j, k + 1)] < 0) quad(c(-1, -1, 0), c(0, -1, 0), c(0, 0, 0), c(-1, 0, 0), !s);
  }
  return finish({ pos, nor, tan, mat: mats, idx });
}
// a strap: an outline in x and y, bent along z, with rounded edges
const strap = (outline, half, bend, round) => (x, y, z) => { const a = outline(x, y) + round, b = abs(z - bend(y)) - half(y) + round; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - round; };
const bar = (x, y, w, y0, y1) => max(abs(x) - w, y0 - y, y - y1);

// a plate with holes, bevelled, then dished
function pierced(R, holes, thick, bev, dish, mat, [cx, cy, cz]) {
  const s = new Shape(Array.from({ length: 100 }, (_, i) => new Vector2((R - bev) * cos(i / 50 * PI), (R - bev) * sin(i / 50 * PI))));
  for (const [x, y, r] of holes) { const h = new Path(); h.absarc(x, y, r + bev, 0, 2 * PI, true); s.holes.push(h); }
  const g = new ExtrudeGeometry(s, { depth: thick - 2 * bev, bevelEnabled: coarse === 1, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: coarse > 1 ? 2 : 8 });
  const p = g.attributes.position.array, n = p.length / 3, face = [], near = new Map(), key = (i) => `${Math.round(p[i * 3] * 2e6)},${Math.round(p[i * 3 + 1] * 2e6)},${Math.round(p[i * 3 + 2] * 2e6)}`;
  for (let i = 0; i < n; i += 3) { const [a, b, c] = [i * 3, i * 3 + 3, i * 3 + 6], u = [0, 1, 2].map((k) => p[b + k] - p[a + k]), v = [0, 1, 2].map((k) => p[c + k] - p[a + k]); const m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...m) || 1; face.push(m.map((q) => q / l)); for (let k = 0; k < 3; k++) { const q = key(i + k); near.has(q) ? near.get(q).push(i / 3) : near.set(q, [i / 3]); } }
  const pos = [], nor = [], tan = [], mats = [], idx = [];
  for (let i = 0; i < n; i++) {
    const f = face[(i / 3) | 0]; let m = [0, 0, 0]; for (const q of near.get(key(i))) { const h = face[q]; if (f[0] * h[0] + f[1] * h[1] + f[2] * h[2] > 0.55) m = m.map((v, k) => v + h[k]); }
    if (abs(f[2]) > 0.99) m = f; // the flat faces stay flat
    const x = p[i * 3], y = p[i * 3 + 1], r2 = (x * x + y * y) / R / R, z = dish * r2 * (0.55 + 0.45 * r2), k = dish * (1.1 + 1.8 * r2) / R / R; m = [m[0] - k * x * m[2], m[1] - k * y * m[2], m[2]]; const l = hypot(...m), t = hypot(x, y) || 1;
    pos.push(cx + x, cy + y, cz + p[i * 3 + 2] + z); nor.push(m[0] / l, m[1] / l, m[2] / l); tan.push(-y / t, x / t, 0); mats.push(mat); idx.push(i);
  }
  return finish({ pos, nor, tan, mat: mats, idx });
}

const potProfile = (R, t, open, floor, corner, lip) => { // from the middle of the floor outside, up over the rim, to the middle inside
  const s = Math.sign(floor - open), F = (z) => z * s, o = F(open), f = F(floor), list = [];
  list.push([0, f + 0.0007], [R * 0.3, f + 0.0006], [R * 0.6, f + 0.0003], [R - corner - 0.002, f], ...arc(R - corner, f - corner, corner, PI / 2, 0, 10), [R, f - corner - 0.002], [R + lip * 0.1, mix(f, o, 0.5)], [R + lip * 0.3, o + 0.008]);
  if (lip) list.push([R + lip * 0.55, o + 0.004], ...arc(R + lip - t * 0.5, o + t * 0.55, t * 0.55, 0.3, -PI, 9)); else list.push(...arc(R - t / 2, o + t / 2, t / 2, 0, -PI, 9));
  list.push([R - t, o + 0.006], [R - t, mix(f, o, 0.5)], [R - t, f - corner - 0.002], ...arc(R - corner, f - corner, corner - t, 0, PI / 2, 10), [R - corner - 0.002, f - t], [R * 0.6, f - t], [0, f - t]);
  return list.map(([r, z]) => [r, z * s]);
};
const rivet = (x, y, z, r, h, axis, mat) => turned([[0, h], [r * 0.45, h * 0.93], [r * 0.8, h * 0.62], [r, h * 0.15], [r, -h * 0.6], [0, -h * 0.6]], mat, { axis, at: [x, y, z], seg: 18 });

// ---------- the things ----------
// solid: balls and capsules for knocking, [x0, y0, x1, y1, radius, z from, z to]. twist: how strongly the hook holds it square, as a lever in metres
const make = {
  whisk() {
    const parts = [], y0 = -0.128;
    parts.push(wire(Array.from({ length: 28 }, (_, i) => { const a = i / 28 * 2 * PI; return [0.0095 * sin(a), -0.0085 + 0.0095 * cos(a) , 0]; }).map(([x, y, z]) => [x, y + 0.0002, z]), 0.0013, MAT.steel, { closed: true, seg: 10 }));
    parts.push(turned([[0, -0.0155], [0.003, -0.0158], [0.0052, -0.018], [0.0062, -0.023], [0.0066, -0.05], [0.0074, -0.085], [0.0073, -0.112], [0.0068, y0 + 0.004], [0.0064, y0], [0.0052, y0 - 0.0012], [0, y0 - 0.0012]], MAT.steel, { axis: 'y', seg: 40 })); parts.at(-1).share = 0.4; // the handle is a tube
    const N = 6;
    for (let k = 0; k < N; k++) {
      const a = (k + 0.31) / N * PI, W = 0.0315 * (1 + 0.05 * sin(k * 2.7)), H = 0.166 * (1 + 0.022 * sin(k * 4.1)), pts = [];
for (let i = -40; i <= 40; i++) { const f = (1 - abs(i) / 40) * PI, u = PI * (f / PI) ** 1.32; pts.push([Math.sign(i) * (0.0046 * (1 - ease(0, 1.2, f)) + W * sin(u) ** 1.15 * (i ? 1 : 0)) * cos(a), y0 + 0.003 - H * (1 - cos(f)) / 2, Math.sign(i) * (0.0046 * (1 - ease(0, 1.2, f)) + W * sin(u) ** 1.15 * (i ? 1 : 0)) * sin(a)]); }
      // even steps along the wire, so that the bottom of the loop is round
      const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + hypot(...pts[i].map((v, d) => v - pts[i - 1][d]))); const even = []; let j = 0; for (let i = 0; i <= 60; i++) { const g = i / 60 * len.at(-1); while (j < len.length - 2 && len[j + 1] < g) j++; const f = (g - len[j]) / (len[j + 1] - len[j] || 1); even.push(pts[j].map((v, d) => mix(v, pts[j + 1][d], f))); }
      parts.push(wire(even, 0.00085, MAT.steel, { seg: 8 }));
    }
    return { name: 'whisk', parts, twist: 0.0035, solid: [[0, -0.02, 0, -0.13, 0.0072, -0.007, 0.007], [0, -0.215, 0, -0.255, 0.032, -0.03, 0.03]], blob: [0, -0.23, 0, 0.032, 0.065, 0.032], shape: 1 };
  },
  ladle() {
    const L = 0.262, r = 0.0445, dep = 0.037, t = 0.0011, parts = [], cz = r + 0.0004;
    // an oval slot near the top, a waist, and a foot that follows the back of the bowl
    const w = (y) => mix(mix(0.0098, 0.0062, ease(-0.012, -0.075, y)), 0.0088, ease(-0.12, -L, y));
    const outline = (x, y) => { let d = max(abs(x) - w(y), -(y + L + 0.02)); d = max(d, hypot(x, y + 0.0045) - 0.0098 - max(0, -(y + 0.0045)) * 9); const h = hypot(x, max(0, abs(y + 0.0068) - 0.0036)) - 0.0033; return max(d, -h); };
    const bend = (y) => 0.0006 + 0.0035 * ease(-0.2, -0.1, y) * (1 - ease(-0.1, -0.03, y)) + (y < -L ? (1 - sqrt(max(0, 1 - ((y + L) / 0.05) ** 2))) * 0.045 : 0);
    parts.push(carved(strap(outline, () => 0.0011, bend, 0.0008), [-0.013, 0.013, -L - 0.024, 0.008, -0.004, 0.018], [0.0008, 0.0025, 0.00055], MAT.steel));
    const bowl = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * PI / 2; bowl.push([r * sin(a) ** 0.96, -dep * cos(a) ** 0.94]); } const inn = bowl.map(([x, y]) => [max(0, x - t * (x / r)), y + t * min(1, 1.2 - x / r)]).reverse();
    parts.push(turned([...bowl, [r + 0.0009, 0.0006], [r + 0.0011, 0.0014], [r + 0.0004, 0.002], [r - 0.0006, 0.0015], ...inn.slice(1)], MAT.steel, { axis: 'y', at: [0, -L, cz], seg: 84 }));
    for (const y of [-0.0065, -0.0145]) parts.push(rivet(0, -L + y, 0.0034 + (y < -0.01 ? 0.0012 : 0), 0.0021, 0.001, 'z', MAT.steel));
    return { name: 'ladle', parts, twist: 0.007, solid: [[0, -0.01, 0, -L, 0.008, -0.003, 0.006], [0, -L - 0.006, 0, -L - 0.006, 0.0452, 0, 0.09]], blob: [0, -L - 0.013, cz, 0.044, 0.026, 0.044], shape: 2 };
  },
  saucepan() {
    const H = 0.205, R = 0.084, yc = -H - R, parts = [], open = -0.022, floor = 0.066, t = 0.0019;
    parts.push(turned(potProfile(R, t, open, floor, 0.009, 0), (i, r, z) => i < 10 ? MAT.spun : i < 26 ? MAT.copper : MAT.inside, { at: [0, yc, 0], seg: 128, round: 0.0012 }));
    const w = (y) => mix(mix(0.0112, 0.0068, ease(-0.02, -0.085, y)), 0.0105, ease(-0.1, -H + 0.012, y));
    const outline = (x, y) => { let d = bar(x, y, w(y), -H - 0.001, -0.0095); d = smin(d, hypot(x, y + 0.0095) - 0.0158, 0.012); return max(d, 0.0088 - hypot(x * 1.04, y + 0.0095 - (x * x) * 6)); };
    const bend = (y) => 0.004 - 0.004 * ease(-0.2, -0.13, y) + 0.0065 * ease(-0.2, -0.13, y) * (1 - ease(-0.12, -0.03, y));
    const arm = strap(outline, (y) => mix(0.0027, 0.0036, ease(-0.05, -H, y)), bend, 0.0018);
    const plate = (x, y, z) => { const q = hypot(x, y - yc), e = max(abs(x) - 0.026 + abs(z - 0.004) * 0.25, abs(z - 0.004) - 0.0165) + 0.004, k = abs(q - R - 0.0016) - 0.0004; return hypot(max(e, 0), max(k, 0)) + min(max(e, k), 0) - 0.0012 + max(0, yc + R * 0.5 - y) * 9; };
    parts.push(carved((x, y, z) => smin(arm(x, y, z), plate(x, y, z), 0.011), [-0.031, 0.031, -H - 0.01, 0.0085, -0.016, 0.025], [0.0013, 0.0022, 0.001], MAT.iron));
    for (const [x, z] of [[-0.0165, 0.004], [0.0165, 0.004], [0, -0.0075]]) { const q = sqrt((R + 0.0025) ** 2 - x * x); parts.push(rivet(x, yc + q, z, 0.0036, 0.0019, 'y', MAT.copper)); }
    return { name: 'copper saucepan', parts, twist: 0.004, solid: [[0, -0.01, 0, -H, 0.0085, -0.004, 0.01], [0, yc, 0, yc, R, open, floor]], blob: [0, yc, 0.022, R, R, 0.045], shape: 3 };
  },
  spoon() {
    const top = -0.062, parts = [], L = 0.285;
    const f = (x, y, z) => {
      const s = (top - y) / L, half = mix(0.0058, 0.0049, ease(0, 0.35, s)) + 0.0018 * ease(0.5, 0.72, s), th = mix(0.0046, 0.0052, s);
      const X = x - 0.0011 * sin(s * 5), Z = z - 0.0012 * sin(s * 3.1);
      let d = max((hypot(X / half, Z / th) - 1) * min(half, th), (y - top) * 0.9 - 0.0016 + 0.0016 * (X / half) ** 2 * 2.2, top - L + 0.03 - y);
      const by = y - (top - L + 0.036), e = hypot(X / (0.0272 - by * 0.07), by / 0.0425, Z / 0.0088); d = smin(d, (e - 1) * 0.0088, 0.011);
      const c = hypot(X / 0.0222, (by + 0.0005) / 0.0365, (Z - 0.0088) / 0.0105); d = -smin(-d, (c - 1) * 0.0105, 0.0018);
      return max(d, 0.0024 - hypot(X, y - top + 0.0085));
    };
    parts.push(carved(f, [-0.031, 0.031, top - L - 0.01, top + 0.004, -0.012, 0.012], [0.0013, 0.0021, 0.0011], MAT.wood));
    // a leather thong through the hole, over the hook, knotted
    const h = top - 0.0085, pts = []; const N = 60;
    for (let i = 0; i < N; i++) { const a = i / N * 2 * PI, q = (1 - cos(a)) / 2, y = mix(0.0013, h, q); const w = 0.0039 * sin(a) * (1 - 0.35 * q) + 0.0012 * sin(a) * sin(q * 6); pts.push([w + 0.0004 * sin(a * 5), y, 0.0072 * sin(q * PI * 0.5) ** 6 * Math.sign(sin(a) || 1) * (q > 0.985 ? (1 - q) / 0.015 : 1) + 0.0003 * sin(a * 3)]); }
    parts.push(wire(pts, 0.00135, MAT.leather, { closed: true, seg: 10, flat: 1.25 }));
    parts.push(carved((x, y, z) => smin(hypot(x, (y - h - 0.0115) * 0.85, z - 0.0052) - 0.0031, hypot(hypot(x + 0.0004, y - h - 0.0112) - 0.0021, z - 0.0066) - 0.0013, 0.0008), [-0.006, 0.006, h + 0.004, h + 0.019, -0.001, 0.0105], [0.0007, 0.0007, 0.0007], MAT.leather));
    return { name: 'wooden spoon', parts, twist: 0.0065, solid: [[0, top, 0, top - L + 0.05, 0.0062, -0.005, 0.006], [0, top - L + 0.05, 0, top - L + 0.025, 0.0268, -0.008, 0.008]], blob: [0, top - L + 0.036, 0, 0.027, 0.042, 0.009], shape: 4 };
  },
  skimmer() {
    const H = 0.292, R = 0.056, yc = -H - R + 0.006, parts = [], holes = [[0, 0, 0.0026]];
    for (let k = 1; k < 5; k++) for (let i = 0; i < 6 * k; i++) { const a = (i / (6 * k) + k * 0.037) * 2 * PI; holes.push([0.0108 * k * cos(a), 0.0108 * k * sin(a), 0.0026]); }
    parts.push(pierced(R, holes, 0.0013, 0.0003, 0.009, MAT.steel, [0, yc, -0.0095]));
    const w = (y) => mix(mix(0.0086, 0.0056, ease(-0.015, -0.09, y)), 0.0098, ease(-0.17, -H, y));
    const outline = (x, y) => { let d = bar(x, y, w(y), -H - 0.004, -0.006); d = smin(d, hypot(x, y + 0.0042) - 0.0092, 0.004); d = smin(d, max(abs(x) - 0.0135 , abs(y + H + 0.002) - 0.006), 0.012); return max(d, 0.0046 - hypot(x, y + 0.0046)); };
    const bend = (y) => 0.0022 + 0.004 * ease(-H, -0.2, y) * (1 - ease(-0.17, -0.05, y)) - 0.0022 * ease(-0.05, 0, y);
    parts.push(carved(strap(outline, () => 0.00125, bend, 0.0008), [-0.02, 0.02, -H - 0.012, 0.0075, -0.004, 0.0095], [0.0008, 0.0025, 0.00055], MAT.steel));
    for (const x of [-0.0075, 0.0075]) parts.push(rivet(x, -H - 0.001, 0.0034, 0.0025, 0.0014, 'z', MAT.steel));
    return { name: 'skimmer', parts, twist: 0.004, solid: [[0, -0.01, 0, -H, 0.0075, -0.002, 0.007], [0, yc, 0, yc, R, -0.0095, 0.002]], blob: [0, yc, -0.004, R, R, 0.007], shape: 5 };
  },
  milkpan() {
    const H = 0.15, R = 0.058, yc = -H - R, parts = [], open = 0.017, floor = -0.047, t = 0.0012;
    parts.push(turned(potProfile(R, t, open, floor, 0.012, 0.0022), (i) => i < 26 ? MAT.steel : MAT.inside, { at: [0, yc, 0], seg: 104, round: 0.0008 }));
    const w = (y) => mix(mix(0.0098, 0.0072, ease(-0.015, -0.06, y)), 0.0092, ease(-0.08, -H, y));
    const outline = (x, y) => { let d = bar(x, y, w(y), -H + 0.004, -0.006); d = smin(d, hypot(x, y + 0.0065) - 0.0112, 0.006); return max(d, 0.0064 - hypot(x * 1.25, max(0, abs(y + 0.0085) - 0.002) + 0.0001)); };
    const bend = (y) => -0.001 + 0.001 * ease(-0.15, -0.1, y) + 0.004 * ease(-0.15, -0.1, y) * (1 - ease(-0.09, -0.02, y));
    const arm = strap(outline, () => 0.0016, bend, 0.0011);
    const plate = (x, y, z) => { const q = hypot(x, y - yc), e = max(abs(x) - 0.017, abs(z + 0.004) - 0.012) + 0.004, k = abs(q - R - 0.0012) - 0.0003; return hypot(max(e, 0), max(k, 0)) + min(max(e, k), 0) - 0.0009 + max(0, yc + R * 0.5 - y) * 9; };
    parts.push(carved((x, y, z) => smin(arm(x, y, z), plate(x, y, z), 0.007), [-0.022, 0.022, -H - 0.006, 0.0075, -0.02, 0.012], [0.0009, 0.0022, 0.0007], MAT.steel));
    for (const x of [-0.0095, 0.0095]) { const q = sqrt((R - t) ** 2 - x * x); parts.push(rivet(x, yc + q, -0.0085, 0.0031, -0.0016, 'y', MAT.steel)); }
    return { name: 'small steel pan', parts, twist: 0.004, solid: [[0, -0.01, 0, -H, 0.0085, -0.003, 0.006], [0, yc, 0, yc, R + 0.0022, floor, open]], blob: [0, yc, -0.015, R, R, 0.033], cup: [yc, R - t, open, floor + t], shape: 6 };
  },
  cup() {
    const H = 0.082, R = 0.0375, yc = -H - R, parts = [], open = 0.012, floor = -0.038, t = 0.0013;
    parts.push(turned(potProfile(R, t, open, floor, 0.006, 0.0008), (i) => i < 26 ? MAT.hammered : MAT.inside, { at: [0, yc, 0], seg: 84, round: 0.002 }));
    const w = (y) => mix(0.0088, 0.0066, ease(-0.012, -0.05, y));
    const outline = (x, y) => { let d = bar(x, y, w(y), -H + 0.003, -0.004); d = smin(d, hypot(x, y + 0.0048) - 0.0098, 0.004); return max(d, 0.0052 - hypot(x, y + 0.0052)); };
    const bend = (y) => 0.0025 * ease(-0.08, -0.05, y) * (1 - ease(-0.045, -0.01, y));
    const arm = strap(outline, () => 0.0015, bend, 0.001);
    const plate = (x, y, z) => { const q = hypot(x, y - yc), e = max(abs(x) - 0.0115, abs(z + 0.003) - 0.009) + 0.003, k = abs(q - R - 0.001) - 0.0003; return hypot(max(e, 0), max(k, 0)) + min(max(e, k), 0) - 0.0008 + max(0, yc + R * 0.5 - y) * 9; };
    parts.push(carved((x, y, z) => smin(arm(x, y, z), plate(x, y, z), 0.005), [-0.016, 0.016, -H - 0.004, 0.0065, -0.015, 0.009], [0.001, 0.0018, 0.0008], MAT.brass));
    for (const x of [-0.006, 0.006]) { const q = sqrt((R - t) ** 2 - x * x); parts.push(rivet(x, yc + q, -0.003, 0.0022, -0.0012, 'y', MAT.brass)); }
    return { name: 'copper cup', parts, twist: 0.0035, solid: [[0, -0.008, 0, -H, 0.0078, -0.003, 0.005], [0, yc, 0, yc, R + 0.0008, floor, open]], blob: [0, yc, -0.013, R, R, 0.025], cup: [yc, R - t, open, floor + t], shape: 7 };
  },
};

// weight, balance point and resistance to turning about the hook, from the solids themselves
function weigh(parts) {
  let m = 0; const c = [0, 0, 0], S = [0, 0, 0, 0, 0, 0]; // xx yy zz xy yz zx
  for (const { pos, idx, mat, share = 1 } of parts) {
    const w = WEIGHT[mat[0]] * share;
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, d] = [0, 1, 2].map((k) => idx[i + k] * 3), A = [pos[a], pos[a + 1], pos[a + 2]], B = [pos[b], pos[b + 1], pos[b + 2]], C = [pos[d], pos[d + 1], pos[d + 2]];
      const v = w * (A[0] * (B[1] * C[2] - B[2] * C[1]) + A[1] * (B[2] * C[0] - B[0] * C[2]) + A[2] * (B[0] * C[1] - B[1] * C[0])) / 6;
      m += v; for (let k = 0; k < 3; k++) c[k] += v * (A[k] + B[k] + C[k]) / 4;
      const q = (k, l) => v / 20 * ((A[k] + B[k] + C[k]) * (A[l] + B[l] + C[l]) + A[k] * A[l] + B[k] * B[l] + C[k] * C[l]);
      [q(0, 0), q(1, 1), q(2, 2), q(0, 1), q(1, 2), q(2, 0)].forEach((e, k) => { S[k] += e; });
    }
  }
  return { mass: m, com: c.map((v) => v / m), inertia: [[S[1] + S[2], -S[3], -S[5]], [-S[3], S[0] + S[2], -S[4]], [-S[5], -S[4], S[0] + S[1]]] };
}

// let it hang: turn the whole shape until its weight is straight under the hook
export function simple(f) { coarse = 3.4; const it = f(); coarse = 1; return it; }
export function build(name) {
  const it = make[name](); const { com } = weigh(it.parts), tip = Math.atan2(com[2], -com[1]), lean = Math.atan2(com[0], hypot(com[1], com[2]));
  const ct = cos(tip), st = sin(tip), cl = cos(lean), sl = sin(lean);
  const turn = ([x, y, z]) => { const Y = y * ct - z * st, Z = y * st + z * ct; return [x * cl + Y * sl, -x * sl + Y * cl, Z]; };
  it.low = Infinity; const far = Array.from({ length: 24 }, () => [Infinity]);
  for (const p of it.parts) {
    p.local = p.pos.slice(); // the pattern of the material stays with the thing
    for (const k of ['pos', 'nor', 'tan']) for (let i = 0; i < p[k].length; i += 3) { const v = turn([p[k][i], p[k][i + 1], p[k][i + 2]]); p[k][i] = v[0]; p[k][i + 1] = v[1]; p[k][i + 2] = v[2]; }
    for (let i = 0; i < p.pos.length; i += 3) { const [x, y, z] = [p.pos[i], p.pos[i + 1], p.pos[i + 2]], s = min(7, Math.floor(-y / 0.05)); if (s < 0) continue; for (let d = -1; d < 2; d++) { const k = s * 3 + d + 1, v = z + d * 0.4 * x + 0.08 * y; if (v < far[k][0]) far[k] = [v, x, y, z]; } }
  }
  Object.assign(it, weigh(it.parts), { tip, turn, probes: far.filter((f) => f.length > 1).map((f) => f.slice(1)) });
  it.solid = it.solid.map(([x0, y0, x1, y1, r, z0, z1]) => { const m = (z0 + z1) / 2; return { a: turn([x0, y0, m]), b: turn([x1, y1, m]), r, h: (z1 - z0) / 2 }; });
  it.frame = [ct, st];
  return it;
}
export const hook = (barR, r, depth) => { // an S of thick wire: over the bar, down in front, and a small cup below that carries the thing
  const pts = [], R = barR + r, top = depth; // the bar's middle lies `top` above the wire's upper face
  for (let i = 0; i <= 18; i += coarse > 1 ? 3 : 1) { const a = mix(-0.75, PI, i / 18); pts.push([0, top + R * sin(a), -R * cos(a)]); }
  const c = 0.0088, y0 = c - r; // middle of the lower cup
  for (let i = 1; i < 12; i += coarse > 1 ? 3 : 1) { const t = i / 12, e = t * t * (3 - 2 * t); pts.push([0, mix(top, y0 + 0.004, t), mix(R, -c, e)]); }
  for (let i = 0; i <= 20; i += coarse > 1 ? 4 : 1) { const a = mix(PI, 2 * PI + 0.42, i / 20); pts.push([0, y0 + c * sin(a), c * cos(a)]); }
  return wire(pts, r, MAT.iron, { seg: 14 });
};
export { turned, wire, carved, rivet, arc, strap, ease };
