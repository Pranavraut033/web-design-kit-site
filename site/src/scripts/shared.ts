// What the page's own script (site.ts) and the stage (lamps/index.ts) share. The stage takes everything from here and nothing from site.ts.
// Order: site.ts runs first, to the end (Page.astro puts it first), then the stage. So the page has already gone to the place
// in its address when the stage lays the sheets out, and the stage has to go there once more: landing() and bringSheet().

/** A part that the markup always brings along. Stops with a clear message instead of failing somewhere later. */
export function need<T extends Element = HTMLElement>(selector: string, within: ParentNode = document): T {
  const el = within.querySelector<T>(selector);
  if (!el) throw new Error(`The page has no ${selector}`);
  return el;
}

/** The sheets of the gallery, and the four on the home page. Not the sample on the About page, which lies outside .sheets. */
export const sheets = [...document.querySelectorAll<HTMLElement>('.sheets .sheet')];
export const sections = [...document.querySelectorAll<HTMLElement>('[data-section]')];
/** The frames of all demos, the sample on the About page too. */
export const frames = [...document.querySelectorAll<HTMLIFrameElement>('.sheet iframe')];
export const tabs = [...document.querySelectorAll<HTMLButtonElement>('.tabs button')];
export const gallery = document.getElementById('gallery');            // gallery only
export const finderEl = document.querySelector<HTMLElement>('.finder');   // gallery only: the bar with the groups
export const bench = document.getElementById('bench');                // home page only
export const bar = need('.pegbar');                                   // on every page that loads these scripts
export const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** After this the page has stopped moving, so a jump is made once more. */
export const SETTLED_MS = 400;

let layOut: (() => void) | undefined;
/** The stage puts its layout here. */
export const setArrange = (f: () => void) => { layOut = f; };
/** Runs after every change of the sheets shown. Does nothing until the stage is there. */
export const arrange = () => layOut?.();

/** Brings a sheet's top just under the bars. Taken from the layout, because a sheet can be drawn tilted and further away than it stands. */
export function bringSheet(sheet: HTMLElement) {
  let top = 0;
  for (let el: Element | null = sheet; el instanceof HTMLElement; el = el.offsetParent) top += el.offsetTop;
  scrollTo({ top: top - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop), behavior: 'instant' });
}

export const isTab = (name: string | undefined) => tabs.some(b => b.dataset.tab === name);
/** What the hash in the address brings into view. It can name a tab (#controls), a single sheet (#ripple) or a page section (#support). */
export function landing(): HTMLElement | null {
  const target = location.hash.slice(1);
  return isTab(target) ? gallery : target ? document.getElementById(target) : null;
}
