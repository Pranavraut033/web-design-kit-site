// What Manbun does when nobody asks: mostly it sits still. A long rest, one small thing, a long rest, and now and then a letter slips.
import { mix, type Vec3 } from '../lamps/maths.ts';
import { bun, feet, J, near, S, set, state, STIFF_LEAN } from './body.ts';
import { ground, land, letters, roomBeside } from './letters.ts';
import { crooked, fix, loosen } from './fix.ts';
import { ahead, behindBack, calm, climb, dry, hand, hang, lean, onHip, onKnee, seatPose, settle, sit, standUp, walk } from './moves.ts';
import { play, type Act } from './player.ts';
import { between, glide, one } from './sums.ts';

/** The place at the bun where a hand takes hold, `apart` from its middle. */
export const atBun = (apart: () => number) => (): Vec3 => J.head(mix(125, 178, J.hk) + apart() * J.s * J.hs, mix(22, 52, J.hk), bun.x, bun.y);
/** The way a hand goes to the bun: behind the head, not in front of the face. */
export const roundHead = (): [number, number] => [-J.s * 55, 8];

export const habits = {
  /** The fingers on the letter beside the seat. */
  *drum(): Act {
    const { seat } = land, top = ground(seat), m = hand(near(), () => [seat - 46, top + 15, 20], { curl: 0.15, abs: 180, out: 0.3 }, 0.6);
    yield 0.75;
    for (let r = 2 + (Math.random() * 2 | 0); r--;) {
      for (const k of [3, 2, 1, 0]) {
        m.tap = [0, 1, 2, 3].map(n => n === k ? -1 : 0);
        yield 0.1;
      }
      m.tap = null;
      yield between(0.3, 0.8);
    }
  },
  *foot(): Act {
    const m = feet[near()], long = (between(2, 5) | 0) * 1.3, began = state.clock;
    for (let t = 0; t < long; t = state.clock - began) {
      m.swing = Math.sin(t * Math.PI * 2 / 1.3) * 0.5 * Math.min(1, t, long - t);
      yield 0;
    }
    m.swing = 0;
  },
  /** Both hands go up behind the head, take hold and pull; the bun gives only as much as they pull. */
  *retie(): Act {
    let pull = 0;
    const round = roundHead();
    set({ lean: 12, bend: 2, hp: 0.6, lidN: 6, lidF: 6 });
    state.gaze = null;
    hand('N', atBun(() => 22 + pull), { curl: 0.85, abs: 120, out: 1, top: true }, 0.85, round);
    hand('F', atBun(() => -(22 + pull)), { curl: 0.85, abs: 60, out: 1 }, 0.85, round);
    yield 1;
    for (const [tight, seconds] of [[1, 0.3], [0, 0.28], [1, 0.42], [0, 0.3]]) {
      set({ squash: tight * 0.12, roll: tight * 5 });
      const began = state.clock, was = pull;
      while (state.clock - began < seconds) {
        pull = mix(was, tight * 13, glide((state.clock - began) / seconds));
        yield 0;
      }
    }
    set({ squash: 0, roll: 0, hp: 0, lidN: 0, lidF: 0 });
    seatPose(false, undefined, round);
    yield 0.9;
  },
  /** Folds over the knees and reads the text below upside down, the head past the last letter. */
  *read(): Act {
    if (roomBeside() < 190) return;
    S.lean.stiff = 5;
    lean(near(), ground(land.seat), 0.6);
    onKnee('F', 0.6);
    state.gaze = null;
    set({ lean: 88, bend: 14, yaw: 56, hy: 0.95, hp: 0, ...dry, ex: -0.6, ey: -0.6 });
    yield 0.5;
    set({ roll: 96 });
    yield 1.5;
    for (let r = 4, x = 0.6; r--;) {
      x = -x;
      set({ ex: x });
      yield between(0.4, 0.75);
    }
    set({ brN: 1.2, lidN: -2 });
    yield 0.7;
    set({ ...calm, lean: 32 });
    yield 0.9;
    S.lean.stiff = STIFF_LEAN;
    seatPose();
    yield 0.6;
  },
  /** An inspection: some way along or to the far end, a look back, and home. */
  *stroll(): Act {
    state.gaze = () => [60, J.eyes[1] - 120];
    yield 0.4;
    yield* walk(Math.max(land.open, between(letters[0].x + letters[0].r - 26, land.seat - 200)), -1);
    behindBack('N');
    behindBack('F');
    set({ lean: 8, ...dry });
    state.gaze = () => [J.eyes[0] - 200, J.eyes[1] - 250];
    yield 1.5;
    set(calm);
    hang('N');
    hang('F');
    yield 0.6;
    yield* walk(S.px.v + 60, 1);
    yield* settle();
    state.gaze = () => [J.eyes[0] + 300, J.eyes[1] - 120];
    onHip('N');
    yield 1.5;
  },
};

function* rest(seconds: number): Act {
  seatPose(Math.random() < 0.65);
  state.free = true;
  yield seconds;
  state.free = false;
}

/** Eyes shut, and a hand in front of them. */
export function coverEyes() {
  set({ lidN: 14, lidF: 14, frown: 0.8, mouth: -1, brN: -0.3, brF: -0.5 });
  hand('N', () => J.head(mix(100, 78, J.hk), 132), { curl: 0, abs: 128, top: true }, 0.5, [J.s * 30, 0]);
}
/** The generic look: one glance is enough. Manbun does not want to see it, until it is over. */
function* refuse(): Act {
  state.gaze = ahead;
  set({ ...dry, brN: 1.3 });
  yield 0.9;
  set(calm);
  yield* sit();
  seatPose();
  yield 0.7;
  coverEyes();
  yield () => !state.generic;
}

let last: keyof typeof habits | null = null, due = 0;
export function* life(): Act {
  if (state.behind) yield* standUp();
  if (state.generic) yield* refuse();
  if (!play.asked && !crooked()) {
    state.gaze = ahead;
    yield between(1, 1.6);
    loosen();
  }
  play.asked = true;
  for (;;) {
    const l = crooked();
    if (l) {
      yield* fix(l);
      due = state.clock + between(75, 125);
    }
    yield* sit();
    seatPose();
    yield 0.9;
    yield* rest(Math.random() < 0.15 ? 35 : between(16, 30));
    if (state.clock > due) {
      loosen();
      due = state.clock + 60;
      yield between(0.35, 0.8);
      continue;
    }
    const choice: (keyof typeof habits)[] = Math.random() < 0.12 ? ['stroll', 'read'] : ['drum', 'foot', 'retie', 'foot'];
    last = one(choice.filter(k => k !== last));
    yield* habits[last]();
  }
}
/** Back to whatever it was that Manbun is to do. */
export function* after(): Act {
  if (!state.quiet) {
    yield* life();
    return;
  }
  yield* sit();
  seatPose();
  yield 1.2;
}
/** "Sit still": comes to rest on the spot, or stays where only the eyes look over the word. */
export function* stay(): Act {
  if (state.behind && state.climbed < 7) {
    yield* climb(true);
    return;
  }
  yield* settle();
  if (!state.seated) {
    if (S.px.v < land.open - 30) {
      yield* walk(land.open, 1);
      yield* settle();
    }
    behindBack('N');
    behindBack('F');
  }
  yield 1;
}
