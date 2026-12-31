// Where everything solid stands.
import type { Shot } from '../camera.ts';
import { heroPlaces, installPlaces, type Hung } from '../hero.ts';
import { house } from '../lamps.ts';
import { ease, mix, mix3, type Vec3 } from '../maths.ts';
import { multiply, pose } from './matrix.ts';
import { FILL, FILL_LONG, HANDLE, LABEL, LINES } from './solids.ts';

/** The first matrix of each kind: the pieces begin at 0, then the lamps, their forks, and what stands where it was made. */
export const CANS = 16, FORKS = 32, FIXED = 47;
export const bodies = new Float32Array(48 * 16);
bodies.set(pose([0, 0, 0], [0, 0, 0]), FIXED * 16);

/** A point on a piece. */
export function spotOn(piece: number, x: number, y: number): Vec3 {
  const m = piece * 16;
  const part = (j: number) => bodies[m + j] * x + bodies[m + 4 + j] * y + bodies[m + 12 + j];
  return [part(0), part(1), part(2)];
}

const BUTTON = 1, TOGGLE = 2, KNOB = 3, SLIDER = 4, PANEL = 5;
const VALUE = 0.42;   // of the slider
/** Where each piece stands once the page has left the first screen, on a small window. A wide one: installPlaces. */
const PIECES: (Hung | null)[] = [
  { at: [0.35, 1.5, -1.0], turn: [0.16, -0.08, -0.05], size: 1 },
  { at: [-1.15, 0.42, 1.25], turn: [0.34, -0.12, 0.03], size: 1 },
  { at: [2.3, 2.62, -0.2], turn: [-0.3, -0.06, 0.13], size: 0.95 },
  null,   // the knob of the toggle goes with it
  { at: [1.75, 0.5, 1.5], turn: [-0.24, -0.14, 0.1], size: 0.88 },
  { at: [-2.0, 2.72, -0.1], turn: [0.36, -0.04, -0.07], size: 1 },
];

export function setPieces(shot: Shot) {
  const inHero = ease(shot.hero), lift = Math.sin(inHero * Math.PI);
  PIECES.forEach((small, i) => {
    if (!small) return;
    const piece = installPlaces[i] || small;
    const hero = heroPlaces[i] || piece, at = mix3(piece.at, hero.at, inHero), scale = mix(piece.size, hero.size, inHero);
    at[0] += lift * (i % 2 ? 0.5 : -0.5);
    at[1] += lift * 0.35 + 9 * ease(shot.lifted);
    at[2] += lift * 0.5;
    bodies.set(pose(at, mix3(piece.turn, hero.turn, inHero), [scale, scale, scale]), i * 16);
  });
  bodies.set(multiply(bodies.subarray(TOGGLE * 16, KNOB * 16), pose([house.knob * 0.51, 0, 0], [0, 0, 0])), KNOB * 16);

  for (const [i, y] of [0.28, 0, -0.28].entries()) fix(LINES + i, PANEL, [-0.75, y, 0.17]);
  fix(LABEL, BUTTON, [0, 0, 0.23]);
  fix(HANDLE, SLIDER, [VALUE, 0, 0.06]);
  fix(FILL, SLIDER, [-1.51, 0, 0.012], [(VALUE + 1.48) / FILL_LONG, 1, 1]);
}
/** Fixes a small part to its piece. */
function fix(part: number, piece: number, at: Vec3, size?: Vec3) {
  bodies.set(multiply(bodies.subarray(piece * 16, piece * 16 + 16), pose(at, [0, 0, 0], size)), part * 16);
}

const stood = new Float32Array(CANS * 16);   // what the lamps last looked at
/** Whether a piece stands elsewhere than when this last said yes. */
export function hasMoved() {
  let moved = false;
  for (let i = 0; !moved && i < stood.length; i++) moved = Math.abs(stood[i] - bodies[i]) > 0.003;
  if (moved) stood.set(bodies.subarray(0, stood.length));
  return moved;
}
