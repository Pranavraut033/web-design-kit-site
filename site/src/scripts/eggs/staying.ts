// What an egg leaves on the page until it is put away, whatever other eggs do meanwhile: the bin and the cat, by the id of their egg.
import { calm } from '../shared.ts';
import { focused, giveBack } from './focus.ts';

const SINK_MS = 150;
export const staying = new Map<string, HTMLButtonElement>();

export function stay(id: string, className: string, label: string, art: Iterable<Node>, onClick: () => void): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button'; el.className = className; el.setAttribute('aria-label', label);
  el.append(...art);
  el.addEventListener('click', onClick);
  document.body.append(el);
  staying.set(id, el);
  return el;
}
export function putAway(id: string) {
  const el = staying.get(id), had = focused();
  if (!el) return;
  staying.delete(id);
  sink(el);
  giveBack(had);
}
// Sinks the cat or the bin out of the window.
function sink(el: HTMLElement) {
  el.inert = true;
  el.animate(calm.matches ? { opacity: [1, 0] } : { translate: el.matches('.scared') ? '0 100vh' : ['0 0', '0 100%'] }, { duration: SINK_MS, fill: 'forwards' });   // a scared cat falls on from where it is
  setTimeout(() => el.remove(), SINK_MS);          // not onfinish, which waits while the browser tab is hidden
}
/** The elements of a piece of HTML, for the drawings. */
export const drawing = (html: string) => document.createRange().createContextualFragment(html).children;
