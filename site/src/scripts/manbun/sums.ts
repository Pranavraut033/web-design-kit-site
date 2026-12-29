// Small sums for Manbun. Units everywhere: 1 is one unit of the drawing, x to the right, y UP from the baseline of the word, z towards the visitor.
import { clamp, mix, unit, type Vec3 } from '../lamps/maths.ts';

export const RAD = Math.PI / 180;
/** Starts and ends at rest. */
export const glide = (s: number) => s * s * s * (s * (s * 6 - 15) + 10);
export const n1 = (v: number) => v.toFixed(1);
export const blend = (a: Vec3, b: Vec3, k: number) => `rgb(${a.map((v, i) => mix(v, b[i], k).toFixed(0)).join()})`;
export const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const between = (a: number, b: number) => a + Math.random() * (b - a);
export const one = <T>(list: T[]) => list[Math.random() * list.length | 0];

/** Direction a turned towards direction b, by no more than `most`: joints swing, they never flip. */
export function turn(a: Vec3, b: Vec3, most: number): Vec3 {
  const c = clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1);
  if (Math.acos(c) <= most) return b;
  let w = add(b, a, -c), n = Math.hypot(...w);
  if (n < 1e-3) {
    w = [-a[1], a[0], 0];
    n = Math.hypot(...w) || 1;
  }
  const k = Math.cos(most);
  return add([a[0] * k, a[1] * k, a[2] * k], w, Math.sin(most) / n);
}

/** What the sum of two bones remembers: to which side the joint went last. */
export interface Limb { side?: Vec3; curl?: number }

/**
 * Two bones from a to c. `bend` turns the direction from a to c into the side the joint goes to. Gives the joint and where the end
 * really is.
 */
export function bones(a: Vec3, c: Vec3, l1: number, l2: number, bend: (d: Vec3) => Vec3, who: Limb, h: number): [Vec3, Vec3] {
  let d = add(c, a, -1);
  const n = Math.hypot(...d) || 1e-6, most = l1 + l2, soft = most * (who.curl === undefined ? 0.985 : 0.88);
  const far = n < soft ? n : soft + (most * 0.985 - soft) * (1 - Math.exp((soft - n) / (most * 0.12))), long = Math.max(far, Math.abs(l1 - l2) + 4);
  d = [d[0] / n, d[1] / n, d[2] / n];
  const along = (l1 * l1 - l2 * l2 + long * long) / (2 * long), out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  // A joint swings round to its new side, also when hand and shoulder nearly meet and the side is hard to tell.
  const flat = (v: Vec3) => unit(add(v, d, -(v[0] * d[0] + v[1] * d[1] + v[2] * d[2]))), to = flat(bend(d)), was = who.side && flat(who.side);
  who.side = was ? turn(was, to, h * Math.min(9, 0.3 + 12 * Math.hypot(...add(to, was, -1)))) : to;
  return [add(add(a, d, along), who.side, out), add(a, d, long)];
}

/** A closed soft form through the middles between its points. */
export function blob(q: [number, number][]) {
  const middles = q.map((p, i) => {
    const n = q[(i + 1) % q.length];
    return `${n1((p[0] + n[0]) / 2)} ${n1((p[1] + n[1]) / 2)}`;
  });
  return `M${middles[0]}` + middles.map((_, i) => {
    const k = (i + 1) % q.length;
    return `Q${n1(q[k][0])} ${n1(q[k][1])} ${middles[k]}`;
  }).join('') + 'Z';
}

/** A limb: discs along the bones and the strips between them, so it keeps its shape from every side. `cut` leaves the root open. */
export function limb(points: Vec3[], widths: number[], more = 0, cut = 0, dx = 0, dy = 0) {
  let s = '';
  points.forEach((p, i) => {
    const R = widths[i] + more, x = p[0] + dx, y = -p[1] + dy;
    if (!cut || i) s += `M${n1(x - R)} ${n1(y)}a${n1(R)} ${n1(R)} 0 1 0 ${n1(2 * R)} 0a${n1(R)} ${n1(R)} 0 1 0 ${n1(-2 * R)} 0Z`;
    const q = points[i + 1];
    if (!q) return;
    const bx = q[0] + dx, by = -q[1] + dy, rb = widths[i + 1] + more, k = i ? 0 : cut;
    const ax = mix(x, bx, k), ay = mix(y, by, k), ra = mix(R, rb, k), l = Math.hypot(bx - ax, by - ay);
    if (l < 0.5) return;
    const nx = -(by - ay) / l, ny = (bx - ax) / l;
    s += `M${n1(ax + nx * ra)} ${n1(ay + ny * ra)}L${n1(bx + nx * rb)} ${n1(by + ny * rb)}`
      + `L${n1(bx - nx * rb)} ${n1(by - ny * rb)}L${n1(ax - nx * ra)} ${n1(ay - ny * ra)}Z`;
  });
  return s;
}
