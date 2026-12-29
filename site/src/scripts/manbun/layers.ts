// The two drawings on the word: one behind its letters and one in front of them. Everything of Manbun is in these.
import { NIGHT } from './figure.ts';

const NS = 'http://www.w3.org/2000/svg';
/** Before the names of the clips, so that they are the only ones on the page. */
export const ID = 'manbun-';

export function svg(name: string, attributes: Record<string, string | number> = {}, parent?: Element): SVGElement {
  const e = document.createElementNS(NS, name) as SVGElement;
  for (const [key, value] of Object.entries(attributes)) e.setAttribute(key, String(value));
  parent?.append(e);
  return e;
}

function layer(z: number) {
  const e = svg('svg', { 'aria-hidden': 'true', width: 1, height: 1 });
  e.style.cssText = `position:absolute;left:0;overflow:visible;pointer-events:none;z-index:${z}`;
  return e;
}
export const back = layer(-1), front = layer(1);
export const backGroup = svg('g', {}, back), frontGroup = svg('g', {}, front);
/** The pages on their cables, and Manbun's shadow. */
export const stage = svg('g', {}, frontGroup);
export const defs = svg('defs', {}, frontGroup);
export const clip = (name: string) => svg('path', {}, svg('clipPath', { id: ID + name }, defs));
/** What is above the skyline of the letters. */
export const skyline = clip('hole');
export const behindLetters = svg('g', { 'clip-path': `url(#${ID}hole)` }, backGroup);
export const figure = svg('g', { style: 'pointer-events:auto;cursor:pointer' }, frontGroup);
export const shadow = svg('g', { fill: NIGHT }, stage);
