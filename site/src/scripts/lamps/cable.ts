// The cable is worked out in screen pixels for each place, then hung in the space at that point. So a name and its lamp share one curve.
import { shots, viewOf } from './camera.ts';
import { clamp, mix, mix3, type Vec3 } from './maths.ts';
import { names, size } from './page.ts';
import { cableAt } from './tour.ts';

/** On the screen (px), and how far from the eye. */
interface CablePoint { x: number; y: number; d: number }
const HERO = 0, JOBS = 1, GALLERY = 2;
type Place = typeof HERO | typeof GALLERY;

/** So many straight bits make up one row of the cable. */
export const CUTS = 32;   // room for the names, and for the seven lamps before the first and after the last
const BEFORE = (CUTS - names.length + 1) >> 1;   // the cable of the jobs bends at its lamps, and goes on for so many bits before the first
/** Where on a row this place on the cable of the jobs is. */
export const seatOf = (name: number) => (name + BEFORE) / CUTS * 2 - 1;
/** How many lamps hang on each row. */
export const rows = () => size.small ? [5, 5, 5] : [15];
/** A hanging cable: 0 in the middle, 1 at both ends. */
const sag = (u: number) => (Math.cosh(1.6 * u) - 1) / (Math.cosh(1.6) - 1);

/** u: -1 at the left end of the row, 1 at the right. */
function curve(row: number, u: number, place: Place): CablePoint {
  const { width: W, height: H, small } = size, s = sag(u);
  if (place === GALLERY) {   // at the top of the gallery they hang above the heading
    return {
      x: W * (0.5 + 0.62 * u + (small ? (row - 1) * 0.08 : 0)), y: H * (0.055 + 0.05 * row + 0.035 * (1 - s)), d: mix(15, 11, s),
    };
  }
  if (small) return { x: W * (0.5 + (0.5 + row * 0.06) * u), y: 53 + row * 17 + 14 * (1 - s), d: mix(17 - row * 1.2, 10, s) };
  return { x: W * (0.5 + 0.55 * u), y: 47 + H * 0.034 * (1 - s), d: mix(12.6, 5.2, s ** 0.8) };
}

/** On which row lamp i hangs, and where on it. */
export function seat(i: number): [row: number, u: number] {
  const counts = rows();
  let row = 0;
  while (i >= counts[row]) i -= counts[row++];
  return [row, i / (counts[row] - 1) * 2 - 1];
}
let hung: Vec3[][][] = [];   // by place, row and cut
export function hangCable() {
  const drawn = (place: Place) => {
    const view = viewOf(shots.find(s => s.rigged === place) || shots[0]);
    return (row: number, j: number) => {
      const p = curve(row, j / CUTS * 2 - 1, place);
      return view.at(p.x, p.y, p.d);
    };
  };
  hung = [drawn(HERO), (_: number, j: number) => cableAt(j - BEFORE), drawn(GALLERY)]
    .map(point => rows().map((_, row) => Array.from({ length: CUTS + 1 }, (_, j) => point(row, j))));
}
/** A point of the cable on the stage. `rigged` may lie between two places: then the cable is on its way from one to the other. `name`: for
 *  a lamp, whose name it has on the cable of the jobs. */
export function along(row: number, u: number, rigged: number, name?: number): Vec3 {
  // The same bit of the cable at both places, or a lamp would leave it on the way
  const free = clamp((u + 1) / 2) * CUTS, f = name === undefined ? free : mix(free, clamp(name + BEFORE, 0, CUTS), clamp(1 - Math.abs(rigged - JOBS))), j = Math.min(CUTS - 1, Math.trunc(f));
  const on = (place: number) => mix3(hung[place][row][j], hung[place][row][j + 1], f - j);
  const a = Math.trunc(rigged), way = rigged - a;
  return way ? mix3(on(a), on(a + 1), way) : on(a);
}
