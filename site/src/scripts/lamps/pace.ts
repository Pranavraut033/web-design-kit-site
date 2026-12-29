// Watches how fast the pictures come. A slower machine gets a coarser picture, not a slower page.
// When even that is too much, the picture moves only with the page and the lever.
import { stage } from './page.ts';

const WATCHED = 50;            // frames that are looked at together
const SOME = 14;               // so many of them may be slow

export const pace = {
  /** The picture is this part of its full size. */
  share: 1,
  frozen: false,
  /** The screen or the processor sets the pace, not the size of the picture. */
  moot: false,
};
let slow = 0, count = -30;
const gaps: number[] = [];
let was = 0, good = 1;         // how long a frame took before the last step that helped, at the size `good`
let vain = 0;                  // steps since then that did not help
let again = true;

/**
 * The frames have been watched. A coarser picture must make them shorter, or it is taken back: a screen of 30 pictures a second
 * looks slow too. A frame is as long as the one that decides whether they count as slow: a few very late ones, as while the page loads, say
 * nothing about the size of the picture.
 */
function judge() {
  const long = gaps.sort((a, b) => a - b)[WATCHED - SOME - 1];
  if (slow <= SOME) was = vain = 0;
  else if (was && long > was * 0.92 && ++vain > 1) {
    pace.share = good;
    pace.moot = true;
    pace.frozen = long > 42;
    stage.painted = -1;        // a frozen picture is drawn once more, in its size
  } else {
    if (!was || long <= was * 0.92) { was = long; good = pace.share; vain = 0; }
    if (pace.share > 0.5) pace.share *= 0.8; else pace.frozen = true;
  }
}

export function watchFrame(gap: number, idle: boolean) {
  if (idle || pace.frozen || pace.moot) slow = count = gaps.length = 0;
  else if (gap < 200 && ++count > 0) {
    gaps.push(gap);
    slow += Number(gap > 24);
    if (count >= WATCHED) { judge(); slow = count = gaps.length = 0; }
  }
}

/** It may have been a passing load: one more try, after a rest. */
export function tryAgain() {
  if (!again || (pace.share === 1 && !pace.frozen)) return;
  again = pace.frozen = pace.moot = false;
  pace.share = 1;
  was = vain = 0;
}
