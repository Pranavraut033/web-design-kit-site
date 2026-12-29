// What Manbun does when the visitor asks: judges a page, or answers a click.
import { feet, go, J, me, near, S, set, state, STIFF_LEAN } from './body.ts';
import { TALL } from './figure.ts';
import { land, lastLetter } from './letters.ts';
import { after, atBun, roundHead } from './life.ts';
import { ahead, calm, chin, climb, dry, fromShoulder, hand, hang, midfeet, onHip, plant, seatPose, settle, shift, sit, upright, walk } from './moves.ts';
import { play, type Act } from './player.ts';
import { lower, onSheet, type Kind, type Sheet } from './sheets.ts';
import { add } from './sums.ts';

const watch = (p: Sheet, x: number, y: number) => () => onSheet(p, p.w * x, p.h * y);

export function* judge(kind: Kind, say: (kind: Kind) => void): Act {
  const p = lower(kind);
  play.asked = true;
  for (const m of feet) m.swing = 0;
  S.lean.stiff = STIFF_LEAN;
  set({ squash: 0 });
  let said = false;
  function* tell(): Act {
    state.gaze = watch(p, 0.5, 0.55);
    yield () => p.y - p.land < 26;
    yield 0.25;
    if (!said) say(kind);
    said = true;
  }
  state.gaze = watch(p, 0.5, 0.4);
  if (!state.behind) set({ ...calm, brN: 0.6, brF: 0.4 });
  if (state.seated) hang('N', 0.4);
  yield 0.3;
  if (state.behind) yield* climb();
  if (!state.seated && S.px.v < p.x - 60) {   // the first look is from where Manbun stands
    yield* walk(S.px.v, 1, 0.8);
    set({ ...dry, lean: 8 });
    yield* tell();
    yield 0.8;
    set(calm);
  }
  if (kind === 'generic') yield* tipOff(p, tell);
  else yield* leaveAlone(p, tell);
  play.asking = null;
  yield* after();
}

function* tipOff(p: Sheet, tell: () => Act): Act {
  const last = lastLetter();
  yield* walk(last.x + last.l - 130, 1, 0.8, 400);
  onHip('F');
  hang('N', 0.5);
  set({ yaw: 54, ...calm });
  yield* tell();
  set({ ...dry, lean: 16, bend: 5 });
  chin(0.6);
  yield 0.5;
  set({ roll: 9 });
  yield 1.1;
  set({ roll: -3, lidN: 6, lidF: 6, lean: -4 });
  yield 0.5;
  state.gaze = me;
  play.told = true;
  yield 0.75;
  // A foot against it, in the upper third
  const m = feet[feet[0].goal()[0] > feet[1].goal()[0] ? 0 : 1], other = feet[1 - m.i];
  const touch = (gap: number, dur: number) => {
    Object.assign(m, { mode: 'touch', gh: -12, yaw1: 78 });
    go(m, () => add(onSheet(p, -20, p.h * 0.62), [-gap, gap * 0.1, 0]), dur, [0, 0]);
  };
  state.gaze = watch(p, 0.5, 0.7);
  hang('N', 0.5);
  shift(other.goal()[0] - 2, 0.32, true);
  set({ ...calm, tall: TALL - 10 });
  yield 0.3;
  touch(30, 0.5);
  set({ lean: -12, yaw: 70 });
  hand('N', fromShoulder(1, 30, -66, 12), { curl: 0.9, bend: 20, out: 0.4 }, 0.5);
  yield 0.55;
  touch(0, 0.16);
  yield 0.16;
  Object.assign(p, { state: 'tip', push: 0.1 });
  set({ lean: -18 });
  yield 0.3;
  p.push = 0.34;
  set({ lean: -12 });
  yield () => p.r > 0.2;
  // It goes by itself
  plant(m, other.goal()[0] + 34, 0.55);
  set({ ...upright, yaw: 56 });
  shift(midfeet(), 0.45, true);
  hang('F', 0.6);
  hang('N', 0.6);
  yield 0.5;
  state.gaze = () => {
    const q = onSheet(p, p.w / 2, 0);
    return [q[0], Math.max(q[1], -300)];
  };
  set({ lean: 12 });
  yield 0.8;
  set({ lean: 2, lidN: 5, lidF: 5, mouth: 0.1 });
  state.gaze = null;
  yield 0.6;
  set(calm);
}

function* leaveAlone(p: Sheet, tell: () => Act): Act {
  const last = lastLetter();
  yield* walk(Math.min(Math.max(p.x + p.w + 40, last.x + last.wide * 0.55), land.seat - 2), -1, 0.8);
  yield* tell();
  set({ ...dry, lean: 20, bend: 6, tall: TALL - 16 });
  chin(0.6);
  onHip('F');
  yield 0.8;
  set({ roll: -9 });
  yield 1.1;
  set({ lean: 34, tall: TALL - 34, lidN: 3, lidF: 3, brN: 0.2, brF: 0.2, roll: -3 });
  state.gaze = watch(p, 0.3, 0.7);
  yield 1.3;
  state.gaze = watch(p, 0.75, 0.4);
  yield 1.1;
  set({ ...calm, brN: 0.4, brF: 0.4, mouth: 0.55, lean: 6, tall: TALL });
  yield 0.6;
  hang('N', 0.5);
  hang('F', 0.5);
  yield* sit();
  seatPose(true);
  set({ mouth: 0.6, lidN: 1.5, lidF: 1.5 });
  state.gaze = watch(p, 0.6, 0.6);
  yield 1.4;
  play.told = true;
  yield 6.5;
  set(calm);
  if (!state.quiet) p.state = 'up';
}

let turn = Math.random() * 4 | 0;
/** Somebody clicked on Manbun. The eyes have answered already; the body settles first. */
export function* poked(): Act {
  yield* settle();
  state.gaze = me;
  yield 0.3;
  const kind = turn++ % 4, n = near();
  /** The hand that answers, well clear of the face. */
  const show = (curl: number, fold: number, abs: number) => {
    set({ lean: Math.min(S.lean.goal, 14) });
    return hand(n, () => [J.neck[0] + J.s * 110, J.neck[1] + 26, 20], { curl, fold, abs }, 0.5, [J.s * 26, -10]);
  };
  if (kind === 0) {   // a long look, a slow blink
    set({ ...dry, brN: 1.3 });
    yield 1.1;
    state.blink = state.clock + 0.3;
    yield 0.7;
  }
  if (kind === 1) {   // off you go
    set(dry);
    const m = show(0.1, 0, 80);
    yield 0.55;
    for (let r = 0; r < 2; r++) {
      m.g.abs = -10;
      yield 0.18;
      m.g.abs = 80;
      yield 0.24;
    }
    state.gaze = ahead;
    yield 0.4;
  }
  if (kind === 2) {   // one finger: not now
    set({ ...dry, lidN: 5, lidF: 5 });
    show(1, 1, 92);
    yield 0.9;
    state.gaze = ahead;
    yield 1;
  }
  if (kind === 3) {   // the bun is still there
    set({ ...dry, brN: 0.9, brF: 0.9, lean: S.lean.goal - 12 });
    state.gaze = ahead;
    yield 0.25;
    hand(n, atBun(() => 24), { curl: 0.4, abs: 110, out: 1, top: true }, 0.55, roundHead());
    yield 0.7;
    set({ squash: 0.1 });
    yield 0.2;
    set({ squash: 0 });
    yield 0.8;
  }
  set(calm);
  if (state.seated) seatPose();
  else {
    set(upright);
    hang(n, 0.5);
  }
  yield 0.5;
  if (state.seated || !state.quiet) yield* after();
}
