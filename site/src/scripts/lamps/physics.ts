// What swings and warms up, in fixed steps: the lamps on their hooks, the filaments, and the smoothed mouse.
import { touring } from './jobs.ts';
import { heat, goal, house, N, onScreen } from './lamps.ts';
import { unlit } from './lever.ts';
import { clamp, mix, near } from './maths.ts';
import { home, seen, size, stage } from './page.ts';
import { nameOf } from './tour.ts';

/** The mouse, -1 to 1 across the window, smoothed. It runs after the real one (toX, toY). */
export const pointer = { x: 0, y: 0, vx: 0, vy: 0, toX: 0, toY: 0, inside: false };
/** How far each lamp hangs out of line (radians), and how fast it swings. */
export const swing = Array.from({ length: N }, () => ({ x: 0, z: 0, vx: 0, vz: 0 }));

let gust = 0;                          // how fast the page is being scrolled, smoothed
let before = seen.scroll;                  // where the page was a picture ago
const trail = new Float32Array(64);    // the last half second of gust; lamps further along hear of it later
let tail = 0;
const had = new Float32Array(N);         // which name each lamp had in "Who does what"

/** How much a lamp gives way to the hand. Where names hang under them to be clicked, only a little. */
const give = () => touring() ? 0.12 : 1;

export const noteScroll = () => { before = seen.scroll; };

/** `d`: the length of this step, `frameTime`: of the whole picture, both in seconds. */
export function step(d: number, frameTime: number) {
  stage.clock += d;
  gust += ((touring() ? 0 : clamp((seen.scroll - before) / frameTime, -2600, 2600)) - gust) * near(d, 0.07);   // a wheel comes in jumps, a hand does not. Pinned, the page goes in steps that nobody sees
  tail = (tail + 1) & 63;
  trail[tail] = gust;
  const k = near(d, 0.18), { x, y } = pointer;
  pointer.x += (pointer.toX - x) * k;
  pointer.y += (pointer.toY - y) * k;
  pointer.vx = (pointer.x - x) / d;
  pointer.vy = (pointer.y - y) / d;
}

export function stepLamps(d: number) {
  const { clock, sway } = stage, off = unlit(), drag = mix(2.2, 0.62, sway);   // left alone, they come to rest
  const tour = touring(), up = tour ? 0.08 : 0.34, down = tour ? 0.8 : 0.62;
  for (let i = 0; i < N; i++) {
    const name = nameOf(i, N);
    if (tour && name !== had[i]) heat[i] = goal[i];        // it has gone round to the other end, out of sight: another lamp
    had[i] = name;
    heat[i] += (goal[i] - heat[i]) * near(d, goal[i] > heat[i] ? up : down);
    if (Math.abs(goal[i] - heat[i]) < 0.002) heat[i] = goal[i];   // arrived: no more pictures for what nobody can see
    if (!home) continue;                                   // over the gallery they hang still
    const s = swing[i], w = 2.3 + 0.37 * Math.sin(i * 5.1), at = onScreen[i];
    const push = trail[(tail - Math.round(i * 2.4) + 64) & 63] * 0.00022;
    const ax = -w * w * s.x - drag * s.vx + sway * 0.05 * Math.sin(clock * 0.83 + i);
    const az = -w * w * s.z - drag * s.vz + push + sway * 0.06 * Math.sin(clock * 0.61 + i * 1.7);
    if (at && pointer.inside) {
      const dx = (pointer.toX + 1) / 2 * size.width - at[0], dy = (1 - pointer.toY) / 2 * size.height - at[1],
        close = Math.exp(-(dx ** 2 + dy ** 2) / 2600);
      s.vx += pointer.vx * close * d * 16 * give();
      s.vz += pointer.vy * close * d * 16 * give();
    }
    s.vx = clamp(s.vx + ax * d, -1.6, 1.6);
    s.vz = clamp(s.vz + az * d, -1.6, 1.6);
    s.x += s.vx * d;
    s.z += s.vz * d;
  }
  house.work += (Number(off) - house.work) * near(d, off ? 0.1 : 0.3);
  if (Math.abs(Number(off) - house.work) < 0.002) house.work = Number(off);
  house.knob += ((off ? -1 : 1) - house.knob) * near(d, 0.16);
}

/** The knock of the switch goes through the cable. */
export function knock() {
  swing.forEach((s, i) => {
    s.vx += i % 2 ? 0.5 : -0.4;
    s.vz += 0.35 * Math.sin(i * 2.3);
  });
}

/** A press on the page sets the lamps close to it swinging. */
export function poke(x: number, y: number) {
  onScreen.forEach((at, i) => {
    const close = Math.exp(-((x - at[0]) ** 2 + (y - at[1]) ** 2) / 5000);
    swing[i].vx += 1.4 * give() * close * (x < at[0] ? -1 : 1);
    swing[i].vz += 1.4 * give() * close;
  });
}
