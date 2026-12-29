// The cable and all wires, built anew for each picture.
import { CUTS, along, rows } from '../cable.ts';
import { tourShare, type Shot } from '../camera.ts';
import { clamp, cross, mix, TAU, unit, type Vec3 } from '../maths.ts';
import { size } from '../page.ts';
import { spotOn } from './bodies.ts';
import { NUM, STEEL } from './solids.ts';

export const ropes = new Float32Array(3 * 64 * 36 * NUM);
/** How many numbers of `ropes` are in use. */
export let ropesEnd = 0;

function put(c: Vec3, nx: number, ny: number, nz: number, r: number) {
  ropes[ropesEnd++] = c[0] + nx * r;
  ropes[ropesEnd++] = c[1] + ny * r;
  ropes[ropesEnd++] = c[2] + nz * r;
  ropes[ropesEnd++] = nx;
  ropes[ropesEnd++] = ny;
  ropes[ropesEnd++] = nz;
  ropes[ropesEnd++] = 0;
  ropes[ropesEnd++] = STEEL;
}
/** A piece of rope with six sides. */
function tube(a: Vec3, b: Vec3, r: number) {
  const d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), x = unit(cross([0, 1, 0.01], d)), y = cross(d, x);
  for (let j = 0; j < 6; j++) {
    const c0 = Math.cos(j / 6 * TAU), s0 = Math.sin(j / 6 * TAU), c1 = Math.cos((j + 1) / 6 * TAU), s1 = Math.sin((j + 1) / 6 * TAU);
    const px = x[0] * c0 + y[0] * s0, py = x[1] * c0 + y[1] * s0, pz = x[2] * c0 + y[2] * s0;
    const qx = x[0] * c1 + y[0] * s1, qy = x[1] * c1 + y[1] * s1, qz = x[2] * c1 + y[2] * s1;
    put(a, px, py, pz, r); put(b, px, py, pz, r); put(a, qx, qy, qz, r);
    put(a, qx, qy, qz, r); put(b, px, py, pz, r); put(b, qx, qy, qz, r);
  }
}
/** A wire from a point up out of the picture. */
const wireUp = (from: Vec3, r: number) => tube(from, [from[0], 11, from[2]], r);

// Whatever hangs in the air has two wires: piece, half the distance between them, height, and their middle.
const HANGING = [{ piece: 5, half: 0.72, y: 0.64, x: 0 }, { piece: 2, half: 0.36, y: 0.47, x: -0.3 },
  { piece: 4, half: 1.25, y: 0.09, x: 0 }];
const SLIDER = 4;

/** The cable, and the wires of whatever hangs in the air: panel, toggle, slider. */
export function buildRopes(shot: Shot) {
  ropesEnd = 0;
  for (let row = 0, count = rows().length; row < count; row++) {
    let a = along(row, -1, shot.rigged);
    for (let j = 1; j <= CUTS; j++) {
      const b = along(row, j / CUTS * 2 - 1, shot.rigged);
      tube(a, b, mix(0.032, 0.008, tourShare(shot)));
      a = b;
    }
  }
  for (const { piece, half, x, y } of HANGING) {
    if (piece === SLIDER && size.small) continue;
    const r = 0.0065 * (piece === SLIDER ? clamp(1 - 3 * shot.hero) : 1);
    wireUp(spotOn(piece, x - half, y), r);
    wireUp(spotOn(piece, x + half, y), r);
  }
}
