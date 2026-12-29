// Where each lamp hangs, where it points and how it burns, for one picture. Fills the numbers the shaders read.
import { along, seat } from '../cable.ts';
import { manbunSpot, tourShare, type Shot, type View } from '../camera.ts';
import type { Hanging } from '../jobs.ts';
import { KEY_AT } from '../key.ts';
import { heat, house, LAMPS, N, onScreen } from '../lamps.ts';
import { clamp, ease, minus, mix, mix3, unit, type Vec3 } from '../maths.ts';
import { size } from '../page.ts';
import { swing } from '../physics.ts';
import { angleOf, beside, hangs, measureTour, nameOf, tour as tourAt } from '../tour.ts';
import { bodies, CANS, FORKS, spotOn } from './bodies.ts';
import { facing, lens, look, multiply } from './matrix.ts';

/** For the fifteen lamps and the key light: the way into its picture of distances, then place, direction and colour; at last the camera and the mood. */
export const lights = new Float32Array(16 * 16 + 48 * 4 + 20);
const PLACES = 256, DIRECTIONS = 320, COLOURS = 384, CAMERA = 448;
/** What shines in the glass of each lamp. */
export const glowing = new Float32Array(64);
/** The names under the lamps, for the page. Empty where nobody sees them. */
export const hanging: Hanging[] = [];

const FOR = [4, 2, 5, 5, 0, 5, 0, 2, 0, 4, 5, 4, 0, 5, 1];   // which piece each lamp was hung for
const WARM: Vec3 = [1, 0.7, 0.36], GREY: Vec3 = [0.5, 0.5, 0.5];

/** From where each lamp last looked, and at which arrangement of the things. */
export const seenBy = Array.from({ length: 16 }, () => ({ camera: new Float32Array(16), round: -1 }));
const KEY = 15, KEY_POWER = 180;
let round = 0;

interface Beam {
  at: Vec3; direction: Vec3; colour: Vec3;
  /** Half its angle (radians). */
  half: number;
  /** How strongly the haze shows it. */
  haze: number;
}

/** Slow to warm, slower to die; red goes first and leaves last, because colour and light both come from its heat. */
const filament = (h: number): Vec3 => {
  const b = h ** 2.6;
  return [b * (0.25 + 0.75 * h ** 0.4), b * h ** 1.5, b * h ** 3.2];
};
const put = (at: number, v: Vec3, w: number) => {
  lights[at] = v[0];
  lights[at + 1] = v[1];
  lights[at + 2] = v[2];
  lights[at + 3] = w;
};
export const differs = (a: Float32Array, b: Float32Array, by: number) => {
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > by) return true;
  return false;
};

/** The key light shines all round. It looks at the pieces, so that they throw shadows. */
function keyBeam(): Beam {
  const power = KEY_POWER * mix(1, 0.4, house.work), tone = mix3(WARM, GREY, house.work);
  return { at: KEY_AT, direction: unit(minus([0, 1.4, 0], KEY_AT)), colour: [tone[0] * power, tone[1] * power, tone[2] * power], half: 0.36, haze: 0 };
}

/** One of the fifteen on the cable. */
function cableBeam(i: number, shot: Shot, view: View): Beam {
  const { eye, right } = view, tour = tourShare(shot), name = nameOf(i, N);
  const onJobs = clamp(shot.rigged), roam = Math.max(0, shot.rigged - 1), [row, u] = seat(i), side = Math.abs(u);
  const lamp = LAMPS[i], s = swing[i], h = heat[i], light = filament(h);
  const { scale: own, drop, letters } = hangs(name, view.tan), at1 = clamp(1.6 - Math.abs(name - tourAt.place) * 1.6);   // 1 for the lamp the camera is at
  const scale = mix(size.small ? mix(0.74, 0.62, onJobs) : mix(1, 0.92, onJobs), own, tour), hook = 0.43 * scale;
  const cable = along(row, u, shot.rigged, name), piece = spotOn(FOR[i], 0, 0);
  const at: Vec3 = [cable[0] + Math.sin(s.z) * hook * right[0], cable[1] - hook * Math.cos(s.z) * Math.cos(s.x),
    cable[2] + Math.sin(s.x) * hook];

  let aim = mix3([piece[0] + 0.35 * Math.sin(i * 2.1), piece[1] + 0.15 + 0.25 * Math.sin(i * 1.3), piece[2]], lamp.aim,
    ease(shot.lifted));   // once the pieces are gone, at where they stood
  if (shot.meet) aim = mix3(aim, [manbunSpot[0] + 0.5 * Math.sin(i * 2.1), manbunSpot[1] + 0.5 * Math.sin(i * 1.3), manbunSpot[2]],
    shot.meet);
  if (tour) {   // the one the camera is at on the page that is being built, the others on the boards where it stands
    const wide = beside(), page = view.at(size.width * (wide ? 0.32 : 0.5), size.height * (wide ? 0.58 : 0.7), view.to(at)[2]);
    aim = mix3(aim, mix3([at[0] * 0.5, 0, at[2] * 0.5], page, at1), tour);
    const under: Vec3 = [at[0] + Math.sin(s.z) * drop * right[0], at[1] - drop * Math.cos(s.z), at[2] + Math.sin(s.z) * drop * right[2]], [x, y, d] = view.to(under);
    hanging.push({ name, x, y, size: letters * measureTour(view.tan).near / d, turned: Math.cos(angleOf(name) - shot.angle), lean: -s.z, heat: h, share: tour });
  }
  // over the gallery all of them point behind the cards
  if (roam) aim = mix3(aim, [6 * Math.sin(i * 1.9), 0.4 + 0.8 * Math.sin(i), -2.4 + 1.6 * Math.cos(i * 1.3)], roam);
  const straight = unit(minus(aim, at)), direction = unit([straight[0] + s.z * 0.9 * right[0], straight[1], straight[2] + s.x * 0.9]);

  const power = (j: 0 | 1 | 2) => light[j] * lamp.gel[j] * lamp.power * mix(32, 44, side) * mix(1, 0.68, onJobs) * mix(1, mix(0.8, 0.14, at1), tour);   // on something so close, little is enough
  for (const j of [0, 1, 2] as const) glowing[i * 4 + j] = light[j] * mix(1, lamp.gel[j], 0.7) * 5.5 + (j ? 0 : 0.6 * h * (1 - h));
  const toEye = unit(minus(eye, at));
  bodies.set(facing(at, unit(mix3(direction, toEye, mix((size.small ? 0.5 : 0.2) * onJobs, 0.62, tour))), scale), (CANS + i) * 16);
  bodies.set(facing(at, unit([direction[0], 0, direction[2]]), scale), (FORKS + i) * 16);
  return {
    at, direction, colour: [power(0), power(1), power(2)],
    half: mix(mix(0.15, 0.34, u * u) + 0.02 * Math.sin(i * 2.7) + 0.02 * roam, mix(0.24, 0.22 + 0.2 * h, at1), tour),   // it opens as it warms
    haze: mix(mix(1, mix(0.16, 0.3, onJobs) + 0.5 * roam, side), 1, tour),
  };
}

/**
 * Sets all lamps. `moved`: something solid stands elsewhere. Gives back the lamps whose view has to be drawn anew.
 */
export function setLights(shot: Shot, view: View, moved: boolean) {
  const lookAgain: number[] = [];
  let total = 0;
  hanging.length = 0;
  if (moved) round++;
  for (let i = 0; i < 16; i++) {
    const beam = i === KEY ? keyBeam() : cableBeam(i, shot, view);
    const { at, direction: d, colour: c, half } = beam;
    if (i !== KEY) {
      total += heat[i] ** 2.6 / N;
      onScreen[i] = view.to(at);
    }
    const seen = seenBy[i], ahead: Vec3 = [at[0] + d[0], at[1] + d[1], at[2] + d[2]];
    const now = multiply(lens(half * 2.4, 1, 0.5, 26), look(at, ahead, Math.abs(d[1]) > 0.97 ? [0, 0, 1] : [0, 1, 0]));
    if (c[0] + c[1] + c[2] > 0.02 && (seen.round !== round || differs(now, seen.camera, 0.002))) {
      seen.camera = now;
      seen.round = round;
      lookAgain.push(i);
    }
    const tile = [0.125, 0, 0, 0, 0, 0.125, 0, 0, 0, 0, 0.5, 0, ((i & 3) + 0.5) / 4, ((i >> 2) + 0.5) / 4, 0.5, 1];
    lights.set(multiply(tile, seen.camera), i * 16);
    // No edge for the key light: every direction is well inside.
    put(PLACES + i * 4, at, i === KEY ? -3 : Math.cos(half * 1.12));
    put(DIRECTIONS + i * 4, d, i === KEY ? -2 : Math.cos(half * 0.62));
    put(COLOURS + i * 4, c, beam.haze);
  }
  const { small } = size, haze = mix(small ? 0.1 : 0.13, small ? 0.075 : 0.105, Math.max(0, shot.rigged - 1));
  put(CAMERA, view.eye, 0);
  put(CAMERA + 4, view.forward, 0);
  put(CAMERA + 8, view.right, 0);
  put(CAMERA + 12, [view.tan, view.aspect, shot.slideX], shot.slideY);
  put(CAMERA + 16, [house.work, 0.14 * (1 - house.work) + 0.86 * total, 0], haze);
  return lookAgain;
}
