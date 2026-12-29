// The solid things, corner by corner. For each corner: position, normal, matrix index, colour index.
import { TAU, type Vec3 } from '../maths.ts';

export const NUM = 8;   // numbers for each corner
export const STEEL = 4;
/** What moves by itself on a piece has a matrix of its own, after those of the pieces. */
export const LINES = 6, LABEL = 9, HANDLE = 10, FILL = 11;
export const FILL_LONG = 1.9;
const IVORY = 0, BRASS = 1, BLUE = 2, CLAY = 3, CAN = 5;
/** The first corner of a thing, and how many it has. */
type Range = [first: number, count: number];
/** Position and normal of a corner. */
type Corner = [x: number, y: number, z: number, nx: number, ny: number, nz: number];

interface SlabOptions {
  at?: Vec3;
  matrix?: number;
  colour?: number;
  /** Steps in each rounded corner. */
  fine?: number;
  tilt?: number;
}
const O: Vec3 = [0, 0, 0];

export function makeSolids() {
  const data: number[] = [];

  /** A slab with rounded corners (one radius each) and a rounded edge, in the middle of its own space. */
  function slab(w: number, h: number, d: number, radius: number | number[], edge: number, options: SlabOptions = {}) {
    const { at = O, matrix = 0, colour = IVORY, fine = 9, tilt = 0 } = options;
    const radii = Array.isArray(radius) ? radius : [radius, radius, radius, radius], bends = fine > 4 ? 6 : 3, cos = Math.cos(tilt),
      sin = Math.sin(tilt);
    // The outline: the middle of the corner's circle, the direction out of it, its radius.
    const outline: [x: number, y: number, nx: number, ny: number, r: number][] = [];
    [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], q) => {
      for (let j = 0; j <= fine; j++) {
        const a = (q + j / fine) * TAU / 4;
        outline.push([sx * (w / 2 - radii[q]), sy * (h / 2 - radii[q]), Math.cos(a), Math.sin(a), radii[q]]);
      }
    });
    const rings: Corner[][] = [];
    for (const side of [1, -1]) for (let j = 0; j <= bends; j++) {
      const f = (side > 0 ? j : bends - j) / bends * TAU / 4, off = edge * (1 - Math.sin(f));
      rings.push(outline.map(([x, y, nx, ny, r]) =>
        [x + nx * (r - off), y + ny * (r - off), side * (d / 2 - edge * (1 - Math.cos(f))), nx * Math.sin(f), ny * Math.sin(f),
          side * Math.cos(f)]));
    }
    const put = (v: Corner) => data.push(
      v[0] + at[0], v[1] * cos - v[2] * sin + at[1], v[1] * sin + v[2] * cos + at[2], v[3], v[4] * cos - v[5] * sin,
        v[4] * sin + v[5] * cos, matrix, colour);
    const n = outline.length;
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) {
      const k = (j + 1) % n, a = rings[i][j], b = rings[i][k], e = rings[i + 1][j], f = rings[i + 1][k];
      [a, e, b, b, e, f].forEach(put);
    }
    for (const [ring, side] of [[rings[0], 1], [rings[rings.length - 1], -1]] as const) for (let j = 0; j < n; j++) {
      const a = ring[j], b = ring[(j + 1) % n], middle: Corner = [0, 0, side * d / 2, 0, 0, side];
      (side > 0 ? [middle, a, b] : [middle, b, a]).forEach(put);
    }
  }

  /** A shape turned on a lathe, from pairs of place and radius. */
  function lathe(profile: [z: number, r: number][], matrix: number, colour: number, segments = 28) {
    for (let i = 0; i < profile.length - 1; i++) {
      const [z0, r0] = profile[i], [z1, r1] = profile[i + 1], length = Math.hypot(z1 - z0, r1 - r0) || 1, nr = (z1 - z0) / length,
        nz = -(r1 - r0) / length;
      const put = (k: number, z: number, r: number) => {
        const a = k / segments * TAU, x = Math.cos(a), y = Math.sin(a);
        data.push(x * r, y * r, z, x * nr, y * nr, nz, matrix, colour);
      };
      for (let j = 0; j < segments; j++) {
        put(j, z0, r0); put(j, z1, r1); put(j + 1, z0, r0);
        put(j + 1, z0, r0); put(j, z1, r1); put(j + 1, z1, r1);
      }
    }
  }

  const part = (make: () => void): Range => {
    const first = data.length / NUM;
    make();
    return [first, data.length / NUM - first];
  };

  // What the crew builds: a card, a button, a toggle with its knob, a slider and a speech panel
  const pieces = part(() => {
    slab(3.5, 2.4, 0.3, 0.34, 0.1, { matrix: 0, colour: IVORY, fine: 12 });
    slab(2.2, 0.8, 0.42, 0.4, 0.15, { matrix: 1, colour: BRASS, fine: 16 });
    slab(1.06, 0.15, 0.12, 0.075, 0.045, { matrix: LABEL, colour: IVORY, fine: 10 });
    slab(2.0, 0.98, 0.36, 0.49, 0.13, { matrix: 2, colour: CLAY, fine: 16 });
    slab(0.78, 0.78, 0.34, 0.39, 0.13, { at: [0, 0, 0.26], matrix: 3, colour: IVORY, fine: 18 });
    slab(3.0, 0.2, 0.2, 0.1, 0.09, { matrix: 4, colour: STEEL, fine: 10 });
    slab(FILL_LONG, 0.22, 0.22, 0.11, 0.1, { at: [FILL_LONG / 2, 0, 0], matrix: FILL, colour: BRASS, fine: 10 });
    slab(0.56, 0.56, 0.4, 0.28, 0.12, { matrix: HANDLE, colour: IVORY, fine: 18 });
    slab(2.1, 1.3, 0.32, [0.4, 0.4, 0.07, 0.4], 0.07, { matrix: 5, colour: BLUE, fine: 12 });
    [1.3, 1.5, 0.8].forEach((w, i) => slab(w, 0.12, 0.08, 0.06, 0.03, { at: [w / 2, 0, 0], matrix: LINES + i, colour: IVORY, fine: 6 }));
  });
  // One lamp with its two flaps, then the fork that holds it, then its glass
  const can = part(() => {
    lathe([[-0.36, 0], [-0.36, 0.1], [-0.3, 0.15], [-0.22, 0.155], [-0.215, 0.14], [-0.17, 0.14], [-0.165, 0.16], [-0.02, 0.165],
      [0.12, 0.19], [0.13, 0.215], [0.19, 0.215], [0.19, 0.18], [0.11, 0.175]], 0, CAN);
    for (const s of [1, -1]) slab(0.36, 0.2, 0.012, 0.03, 0.004, { at: [0, 0.28 * s, 0.27], colour: CAN, fine: 2, tilt: 0.9 * s });
  });
  const fork = part(() => {
    const bars = [[0.03, 0.42, 0.05, 0.235, 0.15], [0.03, 0.42, 0.05, -0.235, 0.15], [0.5, 0.03, 0.05, 0, 0.36],
      [0.09, 0.14, 0.12, 0, 0.45]];
    for (const [w, h, d, x, y] of bars) {
      slab(w, h, d, 0.01, 0.006, { at: [x, y, 0], colour: STEEL, fine: 2 });
    }
  });
  const glass = part(() => {
    for (let j = 0; j < 32; j++) {
      data.push(0, 0, 0.16, 0, 0, 1, 0, 0);
      for (const k of [j, j + 1]) {
        const x = Math.cos(k / 32 * TAU), y = Math.sin(k / 32 * TAU);
        data.push(x * 0.18, y * 0.18, 0.13, x, y, 1, 0, 0);
      }
    }
  });
  return { corners: new Float32Array(data), pieces, can, fork, glass };
}

/** A wide curved wall of cloth; the shader gives it its folds. */
export function makeDrape() {
  const data: number[] = [], U = 420, V = 10;
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) {
    for (const [x, y] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) data.push((i + x) / U * 2 - 1, (j + y) / V);
  }
  return new Float32Array(data);
}
