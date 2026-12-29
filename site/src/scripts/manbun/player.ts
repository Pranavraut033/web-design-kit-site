// An act is a generator. It yields seconds to wait, or a question to wait for. Dropping it is all it takes to break it off.
import { feet, go, state } from './body.ts';
import { sheets, type Kind } from './sheets.ts';
import { add } from './sums.ts';

export type Act = Generator<number | (() => boolean), void, void>;
export const play = {
  act: null as Act | null,
  /** The first letter has been seen to, or the visitor was quicker. */
  asked: false,
  /** The page that is being judged. */
  asking: null as Kind | null,
  /** The act has come to the pose that tells it. */
  told: false,
};
let wait: number | (() => boolean) = 0;

export function start(act: Act) {
  for (const m of feet) {
    if (m.mode !== 'touch') continue;
    const p = add(m.p, m.v, 0.06);
    go(m, () => p, 0.3);   // whatever the foot was on may move away now
  }
  for (const p of sheets) {
    if (p.state === 'tip') p.push = 0.5;
    else if (p.state !== 'fall') p.state = 'up';
  }
  Object.assign(play, { act, told: false, asking: null });
  wait = 0;
  state.free = false;
}
export function stepAct(h: number) {
  if (!play.act || (typeof wait === 'function' ? !wait() : (wait -= h) > 0)) return;
  const next = play.act.next();
  if (next.done) play.act = null;
  else wait = next.value;
}
