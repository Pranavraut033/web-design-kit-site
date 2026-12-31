// The things in the room, in metres: x to the right, y up, z towards the visitor. The far wall is z = 0.
import * as THREE from 'three';

export const ROOM = { l: -1.95, r: 1.75, h: 2.7, f: 5.2 };
export const WIN = { z0: 0.6, z1: 2.1, y0: 0.75, y1: 2.2, deep: 0.28, sash: 0.17, thick: 0.045, cols: 3, rows: 3, bar: 0.0135, edge: 0.045 };
export const CHAIR = { x: -0.5, z: 0.5, turn: 0.62 };
export const RAIL = { y: 1.62, h: 0.075, d: 0.02 };

const V = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 11; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

// a round bar along a curve; r(t) gives its radius. uv: metres along, metres around, so wood grain keeps its size
export function bar(points, r, n = 22, m = 16, flat = 1) {
  const c = new THREE.CatmullRomCurve3(points), P = [], U = [], I = [], len = c.getLength(), up = V(0.13, 0.31, 0.94), rows = n + 7, off = rnd() * 9;
  for (let i = 0; i < rows; i++) {
    // three extra rings at each end round the edge off
    const e = Math.min(i, rows - 1 - i), low = i < rows / 2, k = e < 4 ? e / 3 : 1, a = k * Math.PI / 2, rr = 0.004;
    const t = e < 4 ? (low ? 0 : 1) + (low ? 1 : -1) * rr * (1 - Math.cos(a)) / len * 0.999 : (i - 3) / (rows - 7);
    const p = c.getPoint(t), d = c.getTangent(t), s = V(0, 0, 0).crossVectors(up, d).normalize(), q = V(0, 0, 0).crossVectors(d, s);
    const R = e < 4 ? r(t) - rr + rr * Math.sin(a) : r(t);
    for (let j = 0; j <= m; j++) { const w = j / m * Math.PI * 2, x = Math.cos(w) * R, y = Math.sin(w) * R * flat; P.push(p.x + s.x * x + q.x * y, p.y + s.y * x + q.y * y, p.z + s.z * x + q.z * y); U.push(t * len + off, w * r(t) + off * 3.7); }
  }
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  for (const [ring, dir] of [[0, -1], [rows - 1, 1]]) { const p = c.getPoint(ring ? 1 : 0), k = P.length / 3; P.push(p.x, p.y, p.z); U.push(off, off * 3.7); for (let j = 0; j < m; j++) { const a = ring * (m + 1) + j; dir > 0 ? I.push(k, a, a + 1) : I.push(k, a + 1, a); } }
  return finish(P, U, I, m + 1, rows);
}
function finish(P, U, I, ring = 0, rows = 0) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const n = g.attributes.normal; // the seam where a ring closes: one shared direction
  for (let i = 0; ring && i < rows; i++) { const a = i * ring, b = a + ring - 1, v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }
  return g;
}
// a flat board pushed along a curve: section is a rounded rectangle, height and lift change along the way
function board(at, thick, height, lift, n = 40, long = false) { // long: sawn straight at the ends, for rails that run from wall to wall
  const up = V(0, 1, 0);
  const S = [], r = Math.min(thick, 0.02) * 0.42, P = [], U = [], I = [], off = 5 + rnd() * 9;
  const corner = (cx, cy, a) => { for (let k = 0; k <= 4; k++) S.push([cx, cy, Math.cos(a + k * Math.PI / 8), Math.sin(a + k * Math.PI / 8)]); };
  const flat = (cx, cy) => S.push([cx, cy, 0, 0]);
  corner(1, 1, 0); corner(-1, 1, Math.PI / 2); flat(-1, 0.33); flat(-1, -0.33); corner(-1, -1, Math.PI); corner(1, -1, Math.PI * 1.5); flat(1, -0.33); flat(1, 0.33);
  const m = S.length;
  for (let i = 0; i <= n; i++) {
    const t = i / n, e = Math.min(i, n - i), k = e < 4 && !long ? Math.sqrt(1 - (1 - e / 4) ** 2) : 1, p = at(t), q = at(Math.min(1, t + 0.01)), o = at(Math.max(0, t - 0.01)), d = V(q.x - o.x, q.y - o.y, q.z - o.z).normalize(), s = V(0, 0, 0).crossVectors(d, up).normalize();
    const h = height(t) / 2, w = thick / 2;
    for (const [x, y, nx, ny] of [...S, S[0]]) { const X = nx || ny ? x * (w - r) + nx * r : x * w, Y = nx || ny ? y * (h - r) + ny * r : y * h; P.push(p.x + s.x * X * (0.55 + 0.45 * k) + up.x * (Y * (0.86 + 0.14 * k) + lift(t)), p.y + s.y * X * (0.55 + 0.45 * k) + up.y * (Y * (0.86 + 0.14 * k) + lift(t)), p.z + s.z * X * (0.55 + 0.45 * k) + up.z * (Y * (0.86 + 0.14 * k) + lift(t))); U.push(t * 0.42 * n / 40 + off, Y + X * 0.7 + off * 2.3); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  for (const end of [0, n]) { const p = at(end / n), k = P.length / 3; P.push(p.x + up.x * lift(end / n), p.y + up.y * lift(end / n), p.z + up.z * lift(end / n)); U.push(off, off); for (let j = 0; j < m; j++) { const a = end * (m + 1) + j; end ? I.push(k, a + 1, a) : I.push(k, a, a + 1); } }
  return finish(P, U, I, m + 1, n + 1);
}
export function merge(list) {
  let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; }
  const out = { position: new Float32Array(nv * 3), normal: new Float32Array(nv * 3), uv: new Float32Array(nv * 2) }, index = new Uint32Array(ni); let v = 0, i = 0;
  for (const g of list) { for (const k in out) out[k].set(g.attributes[k].array, v * out[k].length / nv); for (const a of g.index.array) index[i++] = a + v; v += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); for (const k in out) g.setAttribute(k, new THREE.BufferAttribute(out[k], k === 'uv' ? 2 : 3)); g.setIndex(new THREE.BufferAttribute(index, 1)); return g;
}

// A country kitchen chair: dished seat, turned legs, five sticks and a bent top rail. Returns the mesh and simple stand-ins (rods and boxes) for tracing soft light.
export function chair() {
  const parts = [], rods = [], boxes = [], SEAT = 0.45;
  // seat: rings from the middle of the dish, over the rounded edge, to the middle underneath
  { const P = [], U = [], I = [], m = 72, rim = (a) => { const c = Math.cos(a), s = Math.sin(a), e = 2 / 3.4; const x = Math.sign(c) * Math.abs(c) ** e, z = Math.sign(s) * Math.abs(s) ** e; return [x * (0.206 + 0.016 * z), z * 0.2 + (z > 0 ? 0.012 * (1 - x * x) : 0)]; };
    const rings = [[0.02, 0], [0.18, 0], [0.34, 0], [0.5, 0], [0.64, 0], [0.76, 0], [0.86, 0], [0.93, 0], [0.965, 0.0012], [0.985, 0.0045], [0.997, 0.0095], [1, 0.016], [0.992, 0.024], [0.97, 0.031], [0.94, 0.035], [0.8, 0.036], [0.4, 0.036], [0.02, 0.036]];
    rings.forEach(([k, down], i) => { for (let j = 0; j <= m; j++) { const a = j / m * Math.PI * 2, [x, z] = rim(a), X = x * k, Z = z * k;
      const dish = i < 9 ? 0.0135 * Math.max(0, 1 - ((X / 0.175) ** 2 + ((Z + 0.02) / 0.155) ** 2)) ** 0.8 * (1 - 0.45 * Math.exp(-((X / 0.05) ** 2)) * THREE.MathUtils.smoothstep(Z, 0.02, 0.16)) : 0;
      P.push(X, SEAT - down - dish, Z); U.push(X + 3.1, Z + down + 7.7); } });
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    for (const [ring, f] of [[0, 1], [rings.length - 1, 0]]) { const k = P.length / 3; P.push(0, SEAT - (f ? 0.0135 : 0.036), 0); U.push(3.1, 7.7); for (let j = 0; j < m; j++) { const a = ring * (m + 1) + j; f ? I.push(k, a + 1, a) : I.push(k, a, a + 1); } }
    parts.push(finish(P, U, I, m + 1, rings.length)); boxes.push([V(0, SEAT - 0.021, 0), V(0.198, 0.012, 0.192), 0]); }
  const line = (a, b, ...more) => [a, ...more, b], mix = (a, b, t) => a.clone().lerp(b, t);
  const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const top = V(sx * 0.142, SEAT - 0.03, sz * 0.135), foot = V(sx * (sz > 0 ? 0.196 : 0.186), 0, sz * (sz > 0 ? 0.186 : 0.222)); legs.push([top, foot]);
    const turned = (t) => 0.0125 + 0.0062 * Math.exp(-(((t - 0.5) / 0.23) ** 2)) - 0.0016 * t + 0.0016 * (Math.exp(-(((t - 0.155) / 0.012) ** 2)) + Math.exp(-(((t - 0.19) / 0.012) ** 2)) + Math.exp(-(((t - 0.84) / 0.012) ** 2)));
    parts.push(bar(line(top, foot, mix(top, foot, 0.5)), turned, 36)); rods.push([top, foot.clone(), 0.0128]);
  }
  const rung = (a, b, r) => { parts.push(bar(line(a, b, mix(a, b, 0.5)), (t) => r * (0.72 + 0.42 * Math.exp(-(((t - 0.5) / 0.27) ** 2))), 24)); rods.push([a, b, r * 0.85]); };
  const L = mix(legs[0][0], legs[0][1], 0.6), l = mix(legs[2][0], legs[2][1], 0.6), Q = mix(legs[1][0], legs[1][1], 0.6), q = mix(legs[3][0], legs[3][1], 0.6);
  rung(L, l, 0.0125); rung(Q, q, 0.0125); rung(mix(L, l, 0.5), mix(Q, q, 0.5), 0.0118);
  // back: the sticks lean, the top rail is steamed round a former
  const top = 0.86, arc = (t) => { const x = (t - 0.5) * 0.45; return V(x, top + 0.02, -0.268 + 0.052 * (x / 0.225) ** 2); };
  for (let i = 0; i < 7; i++) {
    const u = i / 6, end = i === 0 || i === 6, x0 = (u - 0.5) * 0.325, foot = V(x0, SEAT - 0.012, -0.158 + 0.03 * (2 * u - 1) ** 2 * 0.6), head = arc(0.5 + (u - 0.5) * 0.86).setY(top + (end ? 0.02 : 0)), mid = mix(foot, head, 0.42).add(V(0, 0, 0.006 + 0.002 * rnd()));
    const r = end ? 0.0105 : 0.0062; parts.push(bar(line(foot, head, mid), (t) => r * (0.94 + 0.32 * Math.exp(-(((t - 0.33) / 0.2) ** 2)) - 0.14 * t), 20, end ? 14 : 10));
    rods.push([foot, mid, r], [mid.clone(), head, r]);
  }
  parts.push(board(arc, 0.0165, (t) => 0.062 + 0.02 * Math.sin(Math.PI * t) ** 0.7, (t) => 0.006 * Math.sin(Math.PI * t), 44));
  for (let i = 0; i < 4; i++) { const a = arc(i / 4), b = arc((i + 1) / 4), c = mix(a, b, 0.5); boxes.push([c.setY(top + 0.024), V(a.distanceTo(b) / 2, 0.034, 0.0065), -Math.atan2(b.z - a.z, b.x - a.x)]); }
  const g = merge(parts), M = new THREE.Matrix4().makeRotationY(CHAIR.turn).setPosition(CHAIR.x, 0, CHAIR.z); g.applyMatrix4(M);
  for (const r of rods) { r[0].applyMatrix4(M); r[1].applyMatrix4(M); }
  for (const b of boxes) { b[0].applyMatrix4(M); b[2] += CHAIR.turn; }
  return { geometry: g, rods, boxes };
}
// a peg rail along the far wall
export function rail() {
  const parts = [], rods = [], { y, h, d } = RAIL, long = ROOM.r - ROOM.l;
  parts.push(board((t) => V(ROOM.l + 0.0 + t * long, y, d / 2 + 0.0005), d, () => h, () => 0, 74, true));
  for (let i = 0; i < 8; i++) { const x = ROOM.l + 0.27 + i * 0.46 + (rnd() - 0.5) * 0.006, a = V(x, y - 0.002, d - 0.004), b = V(x + (rnd() - 0.5) * 0.004, y + 0.017 + rnd() * 0.004, d + 0.092);
    parts.push(bar([a, a.clone().lerp(b, 0.5), b], (t) => 0.0082 - 0.0014 * Math.exp(-(((t - 0.62) / 0.16) ** 2)) + 0.0058 * THREE.MathUtils.smoothstep(t, 0.78, 0.93), 16, 12)); rods.push([a, b, 0.0082]); }
  return { geometry: merge(parts), rods };
}
export function skirting() {
  const h = 0.135, d = 0.018, parts = [];
  parts.push(board((t) => V(ROOM.l + t * (ROOM.r - ROOM.l), h / 2, d / 2 + 0.0005), d, () => h, () => 0, 50, true));
  parts.push(board((t) => V(ROOM.l + d / 2 + 0.0005, h / 2, 4.2 - t * 4.2), d, () => h, () => 0, 34, true));
  parts.push(board((t) => V(ROOM.r - d / 2 - 0.0005, h / 2, t * 4.2), d, () => h, () => 0, 34, true));
  return merge(parts);
}
