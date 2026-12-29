// Column-major 4x4 matrices.
import { cross, dot, minus, unit, type Vec3 } from '../maths.ts';

export function multiply(a: ArrayLike<number>, b: ArrayLike<number>) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return out;
}
export function lens(fieldOfView: number, aspect: number, near: number, far: number) {
  const f = 1 / Math.tan(fieldOfView / 2), n = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * n, -1, 0, 0, 2 * far * near * n, 0]);
}
/** What an eye sees that looks from one point at another. */
export function look(from: Vec3, at: Vec3, up: Vec3 = [0, 1, 0]) {
  const z = unit(minus(from, at)), x = unit(cross(up, z)), y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, from), -dot(y, from), -dot(z, from), 1]);
}
/** Stands at p, turned round, forward and sideways, in this size. */
export function pose(p: Vec3, turn: Vec3, scale: Vec3 = [1, 1, 1]) {
  const a = Math.cos(turn[0]), b = Math.sin(turn[0]), c = Math.cos(turn[1]), d = Math.sin(turn[1]), e = Math.cos(turn[2]),
    f = Math.sin(turn[2]), [sx, sy, sz] = scale;
  return [
    (a * e + b * d * f) * sx, c * f * sx, (-b * e + a * d * f) * sx, 0,
    (-a * f + b * d * e) * sy, c * e * sy, (b * f + a * d * e) * sy, 0,
    b * c * sz, -d * sz, a * c * sz, 0,
    p[0], p[1], p[2], 1,
  ];
}
/** Stands at p with its z axis along d. */
export function facing(p: Vec3, d: Vec3, s: number) {
  const x = unit(cross([0, 1, 0], d)), y = cross(d, x);
  return [x[0] * s, x[1] * s, x[2] * s, 0, y[0] * s, y[1] * s, y[2] * s, 0, d[0] * s, d[1] * s, d[2] * s, 0, p[0], p[1], p[2], 1];
}
