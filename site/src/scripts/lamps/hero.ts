// The first picture: the pieces hang in the gap between the words and the app, one below the other along a sine.
// The install prompt is wider than the words: it does not count, the pieces hang behind it. Measured on the page, so it fits any width.
import { need } from '../shared.ts';
import { shots, viewOf, type View } from './camera.ts';
import { firstWords } from './headings.ts';
import type { Vec3 } from './maths.ts';
import { home, size } from './page.ts';

/** turn: round, forward, sideways. */
export interface Hung { at: Vec3; turn: Vec3; size: number }
/** By number of the piece: panel, button, toggle, (its knob has no place of its own), slider, speech panel. Empty in the gallery. */
export const heroPlaces: (Hung | undefined)[] = [];
/** The same beside "Install the kit". Empty on a small window too. */
export const installPlaces: (Hung | undefined)[] = [];
const WIDE = [3.5, 2.2, 2, 1, 3, 2.1], TALL = [2.4, 0.8, 0.98, 1, 0.56, 1.3];

const boxOf = (e: Element) => {
  const b = e.getBoundingClientRect();
  return { left: b.left, right: b.right, top: b.top + scrollY, bottom: b.bottom + scrollY };
};

/** Piece i, `w` pixels wide on the screen, `d` away from the eye. */
const hangs = (places: (Hung | undefined)[], view: View) => (i: number, x: number, y: number, w: number, d: number, turn: Vec3) => {
  const scale = w / size.width * 2 * d * view.tan * view.aspect / WIDE[i], at = view.at(x, y, d);
  at[1] = Math.max(at[1], TALL[i] * scale / 2 + 0.03);   // never sunk into the boards
  places[i] = { at, turn, size: scale };
};

export function hangPieces() {
  if (!home) return;
  hangHero(home);
  installPlaces.length = 0;
  const shot = shots.findLast(s => !s.lifted && !s.hero && !s.rigged);
  if (size.small || !shot) return;
  // Between the words and the edge that the menu ends at, so none is cut off by the window
  const H = size.height, left = boxOf(home.words).right + 32, right = size.width / 2 + Math.min(size.width / 2, 620) - 24, w = right - left, hang = hangs(installPlaces, viewOf(shot));
  hang(5, left + w * 0.24, H * 0.3, w * 0.42, 9.2, [-0.3, -0.04, -0.07]);
  hang(2, right - w * 0.18, H * 0.25, w * 0.32, 9.2, [-0.5, -0.06, 0.1]);
  hang(0, left + w * 0.6, H * 0.5, w * 0.62, 11.4, [-0.2, -0.08, -0.03]);
  hang(4, right - w * 0.29, H * 0.66, w * 0.5, 8.8, [-0.34, -0.1, 0.06]);
  hang(1, left + w * 0.26, H * 0.79, w * 0.4, 8.4, [-0.24, -0.12, 0.05]);
}

function hangHero(home: NonNullable<typeof import('./page.ts').home>) {
  const { width: W, height: H } = size, hang = hangs(heroPlaces, viewOf(shots[0]));
  const words = { ...boxOf(home.lede), right: boxOf(need('p', home.lede)).right }, top = boxOf(home.headline).top, row = boxOf(home.throwRow);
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
  hang(0, x + gap * 0.02, y + H * 0.18, gap * 1.2, 11.4, [0.24, -0.1, -0.035]);
  hang(2, x - gap * 0.08, y + H * 0.02, gap * 0.46, 8.9, [0.24, -0.14, 0.1]);
  hang(4, x + gap * 0.12, y + H * 0.295, gap * 0.8, 8.7, [0.12, -0.12, -0.07]);
  hang(1, x + gap * 0.42, Math.min(H - 84, y + H * 0.4), gap * 0.56, 8.3, [0.2, -0.12, 0.05]);
}
