// Fifteen lamps on the cable: their colours, and which of them burn at which place on the page.
import { calm } from '../shared.ts';
import { cues, places } from './camera.ts';
import { lit, settleJobs, touring } from './jobs.ts';
import { lever, unlit } from './lever.ts';
import type { Vec3 } from './maths.ts';
import { names, seen, stage } from './page.ts';
import { nameOf, tour as at } from './tour.ts';

export const N = 15;

interface Lamp {
  /** The colour in the frame. */
  gel: Vec3;
  /** Where on the pieces it points. */
  aim: Vec3;
  /** How hard. */
  power: number;
}
/** A colour as light: 0 to 1 each. */
const gelOf = (hex: string): Vec3 => {
  const part = (i: number) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 3.1;
  return [part(1), part(3), part(5)];
};
const lamp = (hex: string, aim: Vec3, power: number): Lamp => ({ gel: gelOf(hex), aim, power });
// Warm from the left, cool from the right, gold last.
export const LAMPS = [
  lamp('#fff0dc', [-0.9, 1.6, 0.4], 1.0), lamp('#ffd08a', [-1.6, 0.7, 0.6], 0.9), lamp('#ff9a6b', [0.2, 2.0, -0.4], 0.95),
  lamp('#ffe2bd', [-2.4, 0.2, 1.4], 0.7), lamp('#ffb347', [-0.7, 2.4, -0.3], 1.1), lamp('#7db4ff', [0.5, 1.2, -0.5], 1.4),
  lamp('#e8f2ff', [-0.2, 0.9, 0.2], 1.0), lamp('#ff8a4a', [1.0, 2.2, -0.2], 1.2), lamp('#ffc48c', [0.3, 0.4, 1.0], 1.0),
  lamp('#fff6ea', [-1.2, 1.2, 0.2], 0.9), lamp('#6fc3ff', [1.5, 1.6, -0.4], 1.3), lamp('#9fe0d6', [2.6, 0.3, 1.0], 0.7),
  lamp('#4d8dff', [0.8, 0.8, 0.4], 1.5), lamp('#dbe9ff', [-0.4, 1.7, 0.4], 0.9), lamp('#ffcf5c', [0.6, 1.4, 0.5], 1.3),
];
const ORDER = [7, 5, 0, 12, 14, 8, 2, 10, 4, 1, 13, 6, 3, 9, 11];   // who switches on first

export const heat = new Float32Array(N);   // how hot each filament is
export const goal = new Float32Array(N);   // how hot it is to become
/** work: the grey work light. knob: the toggle among the pieces, -1 off and 1 on. */
export const house = { work: 1, knob: 1 };
/** Where each lamp is on the screen, as last drawn. */
export const onScreen: [x: number, y: number, d: number][] = [];

export function colourNames() {
  names.forEach((name, i) => name.style.setProperty('--gel', `rgb(${LAMPS[i % N].gel.map(v => Math.round(v ** 0.45 * 255)).join(' ')})`));
}

/** A cold filament flares, falls back and comes up, quickly: somebody is waiting for it. By seconds since it was switched on. */
const catching = (t: number) => t < 0.07 ? 0.9 : t < 0.12 ? 0.3 : 1;

/** Says for every lamp how bright it should be now. */
export function setGoals() {
  const y = seen.scroll, dull = unlit(), tour = touring();
  // Each part of the home page has lamps that lead. In the gallery they all burn the same and never change while it is scrolled.
  const cue = cues.findLast(c => y > c.from)?.lamps;
  for (let i = 0; i < N; i++) {
    if (tour) {   // the lamps the camera has been at stay on, and at the last one all of them burn
      const name = nameOf(i, N);
      goal[i] = name === lit.name ? catching(lit.since) : lit.name === names.length - 1 || name >= 0 && name < at.place - 0.3 ? 0.78 : 0;
    }
    else {
      const leads = !cue || cue.includes(i);
      const on = !dull && (calm.matches || stage.clock - lever.turned > 0.45 * (0.12 + 0.115 * ORDER.indexOf(i)));
      goal[i] = on ? !places ? 0.8 : leads ? 1 : 0.55 : 0;
    }
  }
  if (!stage.paint) goal.fill(0);   // they warm up in front of the visitor
}

/** Every lamp is at once as bright as it should be. */
export function settleLamps() {
  settleJobs();
  setGoals();
  heat.set(goal);
  house.work = Number(unlit());
  house.knob = unlit() ? -1 : 1;
}
