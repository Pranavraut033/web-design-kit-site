// The word: its letters are boxes that can tilt and give, and they are the ground Manbun stands on.
import { clamp, type Vec3 } from '../lamps/maths.ts';
import { TOPS } from './figure.ts';
import { back, backGroup, front, frontGroup, skyline } from './layers.ts';
import { n1, RAD } from './sums.ts';

export interface Letter {
  ch: string; el: HTMLElement;
  /** Its place in the word, its width, and where its ink begins and ends. */
  x: number; wide: number; l: number; r: number;
  /** How high its ink is, so far from its left edge. */
  top(x: number): number;
  /** The tilt (degrees), its speed, its goal, and the stiffness and damping on the way there. */
  a: number; va: number; ga: number; w: number; z: number;
  /** How far it gives under a weight, its speed and its goal. */
  dip: number; vd: number; gd: number;
  drawn: string | null;
}
export let letters: Letter[] = [];
export const lastLetter = () => letters[letters.length - 1];

export const land = {
  /** Pixels in a unit, and units in the size of the type. */
  px: 1, em: 200,
  wide: 0,
  /** The baseline (px). */
  base: 0,
  /** Where Manbun sits: the end of the last letter. */
  seat: 0,
  /** How far Manbun may go to the left and to the right, so that the head stays on the screen. */
  least: 34, most: 0,
  /** From where on Manbun hides nothing of the line above, when there is one. */
  open: 0, above: false,
};
let word: HTMLElement;
/** The height of the ground, every 2 units. */
let heights: number[] = [];
const probe = document.createElement('span');
probe.style.cssText = 'display:inline-block;width:0;height:0';

/** Cuts the word into letters. They are the only copy of the text; its heading carries the whole name as a label, so that it is read as one. */
export function cutWord(e: HTMLElement) {
  word = e;
  letters = [...word.textContent.trim()].map(ch => {
    const el = Object.assign(document.createElement('span'), { textContent: ch });
    el.style.display = 'inline-block';
    return { ch, el, x: 0, wide: 0, l: 0, r: 0, top: () => 0, a: 0, va: 0, ga: 0, w: 9, z: 0.5, dip: 0, vd: 0, gd: 0, drawn: null };
  });
  word.replaceChildren(...letters.map(l => l.el), back, front);
}

export function measureWord() {
  const size = parseFloat(getComputedStyle(word).fontSize), px = land.px = Math.max(size * 0.0044, 0.56), em = land.em = size / px;
  word.append(probe);
  land.base = probe.offsetTop + probe.offsetHeight;
  probe.remove();
  for (const l of letters) {
    l.x = l.el.offsetLeft / px;
    l.wide = l.el.offsetWidth / px;
    const tops = (TOPS[l.ch] ?? TOPS.n).split(' ').map(v => Number(v) * em / 100);
    l.top = x => tops[clamp(x / em * 40 | 0, 0, tops.length - 1)] || 0;
    const ink = tops.map((v, i) => v > em * 0.25 ? i : -1).filter(i => i >= 0);
    l.l = ink[0] * em / 40;
    l.r = (ink[ink.length - 1] + 1) * em / 40;
  }
  const last = lastLetter(), wide = land.wide = last.x + last.wide;
  heights = [];
  for (let x = 0; x < wide; x += 2) heights.push(Math.max(0, ...letters.map(l => x >= l.x && x < l.x + l.wide ? l.top(x - l.x) : 0)));
  land.seat = last.x + last.r - 19;
  for (const e of [back, front]) e.style.top = land.base + 'px';
  for (const e of [backGroup, frontGroup]) e.setAttribute('transform', `scale(${px})`);
  // What is behind the word shows only above its skyline. The gaps between the letters are bridged: nothing is seen through them.
  const over = (list: number[], f: (...near: number[]) => number) => list.map((_, i) => f(...list.slice(Math.max(0, i - 7), i + 8)));
  const sky = over(over(heights, Math.max), Math.min).reverse();
  skyline.setAttribute('d', `M-4e3 -4e3H5e3V${-heights[0]}` + sky.map((v, i) => `L${(sky.length - 1 - i) * 2} ${n1(3 - v)}`).join('') + 'L-4e3 0Z');

  const box = word.getBoundingClientRect(), page = document.documentElement.clientWidth;
  land.least = Math.max(34, 112 - box.left / px);
  land.most = Math.min(wide - 16, (page - box.left) / px - 88);
  const before = document.createRange();
  before.setStart(word.closest('h2') ?? word, 0);
  before.setEndBefore(word);
  const b = before.getBoundingClientRect();
  land.above = b.width > 0 && b.bottom < box.bottom - size / 2;
  land.open = land.above ? Math.max(land.least, (b.right - box.left) / px + 58) : land.least;
}
/** The room to the right of the word, in units. */
export const roomBeside = () => (document.documentElement.clientWidth - word.getBoundingClientRect().right) / land.px;

export const ground = (x: number) => heights[x / 2 | 0] || 0;
export function tallest(a: number, b: number) {
  let most = 0;
  for (let x = Math.min(a, b); x <= Math.max(a, b); x += 2) most = Math.max(most, ground(x));
  return most;
}
/** A place on a letter follows that letter when it tilts or gives. */
export function spot(l: Letter, x: number, y: number): Vec3 {
  const pivot = l.a > 0 ? l.r : l.l, s = Math.sin(l.a * RAD), c = Math.cos(l.a * RAD), dx = x - pivot;
  return [l.x + pivot + dx * c + y * s, y * c - dx * s - l.dip, 0];
}
interface Hold { l: Letter; x: number; y: number; at: number }
/** The nearest place that carries a whole foot: flat enough, solid in the middle, and not more than a step from the other foot. */
export function hold(x: number, from = x): Hold {
  let best: Hold | null = null, least = 1e9;
  for (let c = Math.max(14, x - 46); c <= Math.min(land.wide - 14, x + 46); c += 2) {
    const l = letters.find(q => c >= q.x + q.l && c <= q.x + q.r);
    if (!l) continue;
    const top = tallest(c - 11, c + 13);
    let on = 0;
    for (let q = c - 12; q <= c + 14; q += 2) on += Number(ground(q) > top - 7);
    const cost = Math.abs(c - x) + Math.max(0, Math.abs(c - from) - 90) * 8 + (14 - on) * 5 + (ground(c) < top - 4 ? 40 : 0);
    if (cost < least) {
      least = cost;
      best = { l, x: c - l.x, y: top, at: c };
    }
  }
  const { seat } = land, last = lastLetter();
  return best ?? { l: last, x: seat - last.x, y: ground(seat), at: seat };
}

/** The tilt has weight, and a letter gives a little under a foot. */
export function stepLetters(h: number) {
  for (const l of letters) {
    l.va += (l.w * l.w * (l.ga - l.a) - 2 * l.z * l.w * l.va) * h;
    l.a += l.va * h;
    l.vd += (500 * (l.gd - l.dip) - 22 * l.vd) * h;
    l.dip += l.vd * h;
  }
}
export function drawLetters() {
  for (const l of letters) {
    const turned = Math.abs(l.a) < 0.004 && Math.abs(l.dip) < 0.02 ? '' : `translateY(${(l.dip * land.px).toFixed(2)}px) rotate(${l.a.toFixed(3)}deg)`;
    if (l.drawn === turned) continue;
    l.el.style.transformOrigin = `${n1((l.a > 0 ? l.r : l.l) * land.px)}px ${n1(land.base - l.el.offsetTop)}px`;
    l.el.style.transform = l.drawn = turned;
  }
}
