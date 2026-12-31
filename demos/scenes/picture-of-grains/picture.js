// Turns any picture into places for grains: which cell, how deep down, which colour of sand.
import { CELL, KIN, random } from './sand.js';

// the sands in the box, as light they throw back (linear)
export const SANDS = [
  ['basalt', 0.016, 0.016, 0.018], ['umber', 0.062, 0.030, 0.016], ['rust', 0.21, 0.060, 0.022], ['copper', 0.46, 0.17, 0.060], ['ochre', 0.52, 0.32, 0.13],
  ['quartz', 0.70, 0.58, 0.40], ['marble', 0.86, 0.84, 0.79], ['slate', 0.13, 0.155, 0.17], ['ash', 0.40, 0.43, 0.41],
];
const M = SANDS.length;
const STRAYS = 0.012;                       // share of grains lying about on the tray
const EDGE_MM = 13;                         // the picture thins out over this width
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

// any image, canvas or bitmap, down to numbers
export function read(image, wide = 240) {
  const c = document.createElement('canvas'); c.width = wide; c.height = Math.round(wide * image.height / image.width);
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(image, 0, 0, c.width, c.height);
  return { w: c.width, h: c.height, data: g.getImageData(0, 0, c.width, c.height).data };
}

function noise(seed) { const r = random(seed), t = Float32Array.from({ length: 4096 }, r); return (x, y) => { const X = Math.floor(x), Y = Math.floor(y), s = (v) => v * v * (3 - 2 * v), u = s(x - X), v = s(y - Y), f = (a, b) => t[((a & 63) + (b & 63) * 64)]; return (f(X, Y) * (1 - u) + f(X + 1, Y) * u) * (1 - v) + (f(X, Y + 1) * (1 - u) + f(X + 1, Y + 1) * u) * v; }; }

// rect: middle and half size of the picture on the tray, mm. pics: what read() gives. All pictures use the same grains, so they share one supply.
export function plan(pics, tray, rect, count) {
  const kins = [], rnd = random(11), { nx, nz } = tray, shapes = pics.map((p, n) => shape(p, n)), want = shapes.map(fill);
  const need = new Float64Array(M); for (let k = 0; k < M; k++) for (const w of want) need[k] = Math.max(need[k], w[k]); let all = need.reduce((a, b) => a + b, 0);
  const supply = new Int32Array(M); let given = 0; for (let k = 0; k < M; k++) given += supply[k] = Math.floor((need[k] + 40) / (all + 40 * M) * count); supply[5] += count - given;
  // Each part lies as deep as its own sands last: a little thinner where the dark ones are short, thicker where there are pale ones to spare. Otherwise pale sand would hide under a dark jug
  for (let round = 0; round < 2; round++) shapes.forEach((s, n) => { const has = [0, 0, 0], asks = [1, 1, 1]; for (let k = 0; k < M; k++) { has[KIN[k]] += supply[k]; asks[KIN[k]] += want[n][k]; }
    const next = shape(pics[n], n, s.scale.map((v, g) => Math.min(2, Math.max(0.6, v * has[g] / asks[g])))); shapes[n] = next; want[n] = fill(next); });
  return shapes.map((s) => finish(s, supply.slice()));

  function shape(pic, n, scale = [1, 1, 1]) {
    const kinOf = kins[n] ??= Uint8Array.from({ length: nx * nz }, (_, c) => kin(pic, c)); // how many grains lie on each cell
    const edge = noise(31 + n), lump = noise(77 + n), deep = new Float32Array(nx * nz); let sum = 0;
    for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
      const X = (x + 0.5) * CELL - rect.x, Z = (z + 0.5) * CELL - rect.z, r = 16, qx = Math.max(0, Math.abs(X) - rect.w + r), qz = Math.max(0, Math.abs(Z) - rect.h + r), in_ = r - Math.hypot(qx, qz) + (edge(x / 30, z / 30) - 0.5) * 9 + (edge(x / 9, z / 9) - 0.5) * 6 + (edge(x / 3, z / 3) - 0.5) * 5;
      const e = Math.min(1, Math.max(0, in_ / EDGE_MM)); deep[x + z * nx] = e ** 0.8 * (0.3 + 1.0 * lump(x / 30, z / 30) + 0.6 * lump(x / 13 + 9, z / 13)) * alpha(pic, X, Z) * scale[kinOf[x + z * nx]]; sum += deep[x + z * nx];
    }
    const lay = Math.round(count * (1 - STRAYS)), k = lay / sum, many = new Uint8Array(nx * nz); let put = 0, rest = 0;
    for (let c = 0; c < many.length; c++) { const v = deep[c] * k + rest, m = deep[c] * k < 0.02 ? 0 : Math.max(0, Math.round(v + (deep[c] * k < 1.5 ? rnd() - 0.5 : 0))); rest = Math.max(-1, Math.min(1, v - m)); many[c] = m; put += m; }
    while (put < count) { // strays: thick near the edge, thin further out, in little drifts and not evenly
      const side = rnd() * (rect.w + rect.h) * 2, far = -Math.log(rnd() + 1e-6) * 13 - 4, wide = side < rect.w * 2, u = wide ? side - rect.w : (side - rect.w * 2) % (rect.h * 2) - rect.h, k = rnd() < 0.5 ? -1 : 1, slip = 1 + far * 0.5 / (wide ? rect.w : rect.h);
      const x = rect.x + (wide ? u * slip : k * (rect.w + far)), z = rect.z + (wide ? k * (rect.h + far) : u * slip), c = (x / CELL | 0) + nx * (z / CELL | 0);
      if (x > 1 && z > 1 && x < (nx - 1) * CELL && z < (nz - 1) * CELL && rnd() < (lump(x / 11 + 40, z / 11) * lump(x / 4, z / 4 + 30)) ** 1.6 * 3) { many[c]++; put++; } }
    while (put > count) { const c = rnd() * many.length | 0; if (many[c] > 1) { many[c]--; put--; } }
    return { pic, many, scale };
  }
  function spot(pic, X, Z) { const u = Math.min(1, Math.max(0, (X / rect.w + 1) / 2)), v = Math.min(1, Math.max(0, (Z / rect.h + 1) / 2)), a = Math.min(1, rect.w / rect.h * pic.h / pic.w), b = Math.min(1, rect.h / rect.w * pic.w / pic.h); // fills the patch, like background-size: cover
    return 4 * (Math.min(pic.w - 1, (0.5 + (u - 0.5) * a) * pic.w | 0) + pic.w * Math.min(pic.h - 1, (0.5 + (v - 0.5) * b) * pic.h | 0)); }
  function alpha(pic, X, Z) { return pic.data[spot(pic, X, Z) + 3] / 255; }
  function goal(pic, c, out) { const o = spot(pic, (c % nx + 0.5) * CELL - rect.x, ((c / nx | 0) + 0.5) * CELL - rect.z); for (let k = 0; k < 3; k++) out[k] = lin(pic.data[o + k] / 255); }
  function kin(pic, c) { const t = [0, 0, 0]; goal(pic, c, t); let best = 1e9, k0 = 0; for (let k = 0; k < M; k++) { const S = SANDS[k], v = (S[1] - t[0]) ** 2 + (S[2] - t[1]) ** 2 + (S[3] - t[2]) ** 2; if (v < best) { best = v; k0 = k; } } return KIN[k0]; }
  // One layer of the picture: every place gets the sand that comes nearest, and what it is off by goes to its neighbours. A sand that would run out gets dearer until there is enough.
  function layer(s, rank, left, out) {
    const price = new Float64Array(M), used = new Int32Array(M), err = [new Float32Array((nx + 2) * 3), new Float32Array((nx + 2) * 3)], t = [0, 0, 0];
    for (let round = 0; round < (left ? (rank < 2 ? 14 : 5) : 1); round++) {
      used.fill(0); err[0].fill(0); err[1].fill(0);
      for (let z = 0; z < nz; z++) { const A = err[z & 1], B = err[1 - (z & 1)]; B.fill(0); const way = z & 1 ? -1 : 1;
        for (let q = 0; q < nx; q++) { const x = way > 0 ? q : nx - 1 - q, c = x + z * nx; if (s.many[c] <= rank) continue; goal(s.pic, c, t); let best = 1e9, k0 = 0; const e = (x + 1) * 3;
          for (let i = 0; i < 3; i++) t[i] += Math.max(-0.35, Math.min(0.35, A[e + i])) + (rnd() - 0.5) * 0.02;
          for (let k = 0; k < M; k++) { const S = SANDS[k], v = (S[1] - t[0]) ** 2 * 0.8 + (S[2] - t[1]) ** 2 * 1.4 + (S[3] - t[2]) ** 2 * 0.5 + price[k]; if (v < best) { best = v; k0 = k; } }
          used[k0]++; if (out) out[c] = k0;
          for (let i = 0; i < 3; i++) { const v = t[i] - SANDS[k0][1 + i]; A[e + way * 3 + i] += v * 0.4375; B[e - way * 3 + i] += v * 0.1875; B[e + i] += v * 0.3125; B[e + way * 3 + i] += v * 0.0625; } } }
      if (!left) break; let over = 0; for (let k = 0; k < M; k++) { const f = used[k] / Math.max(1, left[k]); if (f > 1) over = Math.max(over, f); price[k] = Math.max(0, price[k] + 0.012 * (f - 0.97)); } if (over <= 1) break;
    }
    return used;
  }
  function fill(s) { const all = new Int32Array(M), deepest = s.many.reduce((a, b) => Math.max(a, b), 0); for (let rank = 0; rank < deepest; rank++) layer(s, rank, null, null).forEach((v, k) => { all[k] += v; }); return all; } // all the way down: under a dark jug the sand is dark too
  function finish(s, left) {
    const x = new Float32Array(count), z = new Float32Array(count), colour = new Uint8Array(count), lay = new Uint8Array(count), t = [0, 0, 0], got = [], deepest = s.many.reduce((a, b) => Math.max(a, b), 0); let n = 0;
    for (let rank = 0; rank < deepest; rank++) { const o = new Int8Array(nx * nz).fill(-1); layer(s, rank, left, o); got.push(o); const order = shuffled(o.length); for (const c of order) if (o[c] >= 0) { if (left[o[c]] > 0) left[o[c]]--; else o[c] = -2; } }
    // where a sand has run out, the nearest one that is left
    const order = shuffled(nx * nz);
    const pick = (c) => { goal(s.pic, c, t); let best = 1e9, k0 = 0; for (let k = 0; k < M; k++) if (left[k] > 0) { const S = SANDS[k], v = Math.abs(S[1] - t[0]) + Math.abs(S[2] - t[1]) + Math.abs(S[3] - t[2]) + rnd() * 0.6; if (v < best) { best = v; k0 = k; } } left[k0]--; return k0; };
    const start = new Int32Array(nx * nz + 1); for (let c = 0; c < nx * nz; c++) start[c + 1] = start[c] + s.many[c]; // neighbours get neighbouring numbers: the processor finds them faster
    for (const c of order) for (let rank = 0; rank < s.many[c]; rank++) { const g = got[rank]?.[c] ?? -1; n = start[c] + rank; put(c, s.many[c] - 1 - rank, g >= 0 ? g : pick(c)); }
    function put(c, l, k) { x[n] = (c % nx + 0.5 + (rnd() - 0.5) * 0.96) * CELL; z[n] = ((c / nx | 0) + 0.5 + (rnd() - 0.5) * 0.96) * CELL; lay[n] = l; colour[n] = k; }
    return { x, z, colour, layer: lay };
  }
  function shuffled(n) { const a = Int32Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0, v = a[i]; a[i] = a[j]; a[j] = v; } return a; }
}
