// The demos: each one is a page in a frame that takes this page's colours and is sized to its content. Same origin, so its document is readable.
import { frames, sheets } from './shared.ts';

const COLOURS = { '--bg': '--color-surface', '--surface': '--color-surface-2', '--text': '--color-ink', '--muted': '--color-muted', '--line': '--color-line',
  '--accent': '--color-primary', '--on-accent': '--color-on-primary', '--danger': '--color-danger', '--track': '--color-track' };   // the demo's name for each colour, and this page's
const MAX_FRAME_PX = 760;
const root = document.documentElement;

/** The window in a frame, with its own classes: an element in there is no HTMLElement of this page. */
type Inner = Window & typeof globalThis;
export const windowOf = (f: HTMLIFrameElement) => f.contentWindow as Inner | null;

function theme(f: HTMLIFrameElement) {
  const doc = f.contentDocument;
  if (!doc?.documentElement) return;
  const colours = getComputedStyle(root);
  for (const [name, ours] of Object.entries(COLOURS)) doc.documentElement.style.setProperty(name, colours.getPropertyValue(ours).trim());
  const main = doc.querySelector('main');
  if (main) main.style.paddingInline = '0';  // the sheet already gives the margin
}
/** The generic look, on the page and in its demos. */
export function setGeneric(on: boolean) {
  root.classList.toggle('generic', on);
  frames.forEach(theme);
}

export function fit(f: HTMLIFrameElement) {
  const doc = f.contentDocument, main = doc?.querySelector('main');
  if (!doc || !main || !f.offsetParent) return;
  main.style.minHeight = '0';              // measure the content, not the frame it currently fills
  const h = Math.ceil(main.getBoundingClientRect().height);
  main.style.minHeight = '';
  if (h <= 0) return;
  const kept = parseFloat(getComputedStyle(f).getPropertyValue('--demo')) || 0;   // never less than the card has kept free, so that loading moves nothing
  f.style.height = Math.min(MAX_FRAME_PX, Math.max(kept, h)) + 'px';
  doc.documentElement.style.overflow = h <= MAX_FRAME_PX ? 'hidden' : '';   // no inner scrollbar when it all fits
}

/** A demo is loaded only when its sheet is really on screen, so animations that play on open are seen. */
export const seen = new IntersectionObserver(items => items.forEach(({ isIntersecting, target }) => {
  if (isIntersecting && target instanceof HTMLIFrameElement) load(target);
}), { threshold: 0.35 });
function load(f: HTMLIFrameElement) {
  if (!f.src && f.dataset.src) f.src = f.dataset.src;
  seen.unobserve(f);
}

// Used demos: the number plate turns bright, like the brass people keep touching. Kept in the page only, never stored.
function countTried() {
  const count = document.querySelector('#tried b'), used = new Set<Element>();
  if (!count) return;
  frames.forEach(f => f.addEventListener('load', () => ['pointerdown', 'keydown'].forEach(type => f.contentWindow?.addEventListener(type, e => {
    const sheet = f.closest('.sheet');
    if (!sheet || used.has(sheet) || ('key' in e && e.key === 'Tab')) return;
    used.add(sheet); sheet.classList.add('used');
    count.textContent = String(used.size);   // only the number: a line that appears here would push the demo away from the finger
  }, true))));
}

export function startFrames() {
  frames.forEach(f => f.addEventListener('load', () => {
    const inner = windowOf(f), main = f.contentDocument?.querySelector('main');
    if (!inner || !main) return;
    theme(f); fit(f);
    if (main.firstElementChild) new inner.ResizeObserver(() => fit(f)).observe(main.firstElementChild);
  }));
  addEventListener('resize', () => frames.forEach(fit));
  countTried();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => frames.forEach(theme));
  // Only now: until the stage has laid the sheets out, others than those the visitor will see are on the screen.
  document.addEventListener('DOMContentLoaded', () => frames.forEach(f => seen.observe(f)), { once: true });
  // Tab reaches a frame before it is on screen, and an empty frame has nothing to focus, so the next two are loaded ahead.
  document.addEventListener('focusin', e => {
    if (!(e.target instanceof Element)) return;
    const sheet = e.target.closest('.sheet'), open = sheets.filter(s => s.offsetParent), at = open.findIndex(s => s === sheet);
    if (at >= 0 || e.target.closest('.finder, .skip')) open.slice(Math.max(at, 0), at + 3).forEach(s => { const f = s.querySelector('iframe'); if (f) load(f); });
  });
}
