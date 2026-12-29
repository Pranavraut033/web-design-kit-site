// The first picture: the pieces hang in the gap between the words and the app, one below the other along a sine, each one whole.
// Measured on the page, so it fits any width.
import { shots, viewOf } from './camera.ts';
import { firstWords } from './headings.ts';
import type { Vec3 } from './maths.ts';
import { home, size } from './page.ts';

/** turn: round, forward, sideways. */
export interface Hung { at: Vec3; turn: Vec3; size: number }
/** By number of the piece: panel, button, toggle, (its knob has no place of its own), slider, speech panel. Empty in the gallery. */
export const heroPlaces: (Hung | undefined)[] = [];
const WIDE = [3.5, 2.2, 2, 1, 3, 2.1], TALL = [2.4, 0.8, 0.98, 1, 0.56, 1.3];

const boxOf = (e: Element) => {
  const b = e.getBoundingClientRect();
  return { left: b.left, right: b.right, top: b.top + scrollY, bottom: b.bottom + scrollY };
};

export function hangHeroPieces() {
  if (!home) return;
  const { width: W, height: H } = size, view = viewOf(shots[0]);
  const words = boxOf(home.lede), top = boxOf(home.headline).top, row = boxOf(home.throwRow);
  /** Piece i, `w` pixels wide on the screen, `d` away from the eye. */
  const hang = (i: number, x: number, y: number, w: number, d: number, turn: Vec3) => {
    const scale = w / W * 2 * d * view.tan * view.aspect / WIDE[i], at = view.at(x, y, d);
    at[1] = Math.max(at[1], TALL[i] * scale / 2 + 0.03);   // never sunk into the boards
    heroPlaces[i] = { at, turn, size: scale };
  };
  if (size.small) {
    const x = W - Math.min(74, W * 0.19);
    hang(5, x, top + 12, W * 0.27, 11.6, [-0.3, -0.05, 0.06]);
    hang(2, x + 6, top + 142, W * 0.2, 11, [-0.2, -0.1, -0.1]);
    hang(0, W * 0.5, row.top + 60, W * 0.66, 13.4, [0.1, -0.12, 0.03]);
    hang(1, W * 0.8, row.top - 4, W * 0.3, 11.2, [0.2, -0.1, -0.06]);
    hang(4, W * 0.24, row.bottom - 6, W * 0.4, 11, [0.1, -0.1, 0.08]);
    return;
  }
  const right = boxOf(home.bench).left, gap = right - words.right, x = words.right + gap * 0.5, y = words.top;
  const panelY = y - parseFloat(getComputedStyle(home.headline).fontSize) * 0.98;
  // The panel keeps clear of the line beside it.
  const beside = firstWords.map(boxOf).filter(b => b.bottom > panelY - gap * 0.13 && b.top < panelY + gap * 0.13);
  const past = Math.max(0, ...beside.map(b => b.right)), panelW = Math.min(gap * 0.54, Math.max(gap * 0.36, right - past - 34));
  hang(5, right - 12 - panelW / 2, panelY, panelW, 9.3, [-0.22, -0.02, 0.05]);
  hang(0, x + gap * 0.04, y + H * 0.155, gap * 0.86, 10.8, [0.24, -0.1, -0.035]);
  hang(2, x - gap * 0.12, y + H * 0.06, gap * 0.54, 8.9, [0.24, -0.14, 0.1]);
  hang(4, x + gap * 0.05, y + H * 0.185, gap * 0.72, 8.7, [0.12, -0.12, -0.07]);
  hang(1, x - gap * 0.03, Math.min(H - 84, y + H * 0.31), gap * 0.66, 8.3, [0.2, -0.12, 0.05]);
}
