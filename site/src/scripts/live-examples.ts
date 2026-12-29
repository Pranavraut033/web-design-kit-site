// Live examples: whole pages in a frame, with a switch between them (the switch itself is CSS).
// A page in a frame would catch the wheel of everybody who only scrolls past. So it scrolls only while it is in use or shown big.
import { calm, need } from './shared.ts';
import { windowOf } from './frames.ts';

const WIPE_MS = 280, GROW_MS = 260, EASE = 'cubic-bezier(0.2, 0, 0, 1)';
const LAPTOP_PX = 1120, PHONE_PX = 390, SMALL_PX = 900;

export function startLiveExamples() {
  document.querySelectorAll<HTMLDialogElement>('.stage').forEach(startStage);
}

const withoutIndex = (path: string) => path.replace(/index\.html$/, '');
const startOf = (f: HTMLIFrameElement) => new URL(f.getAttribute('src') ?? '', document.baseURI);
// A link inside can lead away from the example; then the bar offers the way back to its start. Another site cannot be read at all.
function away(f: HTMLIFrameElement): boolean {
  const at = f.contentDocument?.location;
  return !at || (at.href !== 'about:blank' && withoutIndex(at.pathname) !== withoutIndex(startOf(f).pathname));
}

function startStage(stage: HTMLDialogElement) {
  const slot = stage.parentElement;
  if (!slot) return;
  const grow = need('.grow', stage), hint = need('.hint', stage), again = need('.again', stage), view = need('.stage-view', stage);
  const frames = [...stage.querySelectorAll('iframe')], sides = [...stage.querySelectorAll<HTMLInputElement>('.flip input')];
  const big = () => stage.matches(':modal');
  let inUse = false, closing = false, places: number[] = [], shown = sides.findIndex(s => s.checked);
  const sync = () => {
    stage.classList.toggle('in-use', inUse); hint.textContent = big() ? stage.ariaLabel : 'Live page. Click it to use it.';
    grow.innerHTML = big() ? 'Back<span> to the page</span>' : '<span>Open bigger</span><b>Bigger</b>';
    frames.forEach(f => {
      const page = f.contentDocument?.documentElement;
      if (page) { page.style.overflow = inUse || big() ? '' : 'hidden'; page.style.scrollbarWidth = big() ? '' : 'none'; }
    });
    again.hidden = !away(frames[shown]);
  };
  const use = (on: boolean) => { if (on !== inUse) { inUse = on; sync(); } };
  again.addEventListener('click', () => { frames[shown].contentWindow?.location.replace(startOf(frames[shown]).href); grow.focus({ preventScroll: true }); });

  // The bigger view grows out of the place in the page and goes back into it.
  const from = () => { const s = slot.getBoundingClientRect(); return `inset(${Math.max(0, s.top)}px ${Math.max(0, innerWidth - s.right)}px ${Math.max(0, innerHeight - s.bottom)}px ${Math.max(0, s.left)}px)`; };
  const move = (a: string, b: string) => stage.animate({ clipPath: [a, b] }, { duration: calm.matches ? 0 : GROW_MS, easing: EASE });
  function open() {
    stage.removeAttribute('open'); stage.showModal();       // the same element, so the page inside keeps its state
    move(from(), 'inset(0)'); sync(); grow.focus();
  }
  function close() {
    if (closing) return;
    closing = true; places = frames.map(f => f.contentWindow?.scrollY ?? 0);
    move('inset(0)', from()).onfinish = () => { if (big()) stage.close(); };
  }
  stage.addEventListener('cancel', e => { e.preventDefault(); close(); });
  stage.addEventListener('close', () => {
    stage.setAttribute('open', ''); closing = inUse = false; sync(); grow.focus({ preventScroll: true });
    frames.forEach((f, i) => f.contentWindow?.scrollTo({ top: places[i], behavior: 'instant' }));      // a page that was not drawn for a moment loses its place
  });
  grow.addEventListener('click', () => { if (closing) return; if (big()) close(); else open(); });

  sides.forEach((side, i) => side.addEventListener('change', () => {
    if (!calm.matches) frames[i].animate({ clipPath: [i > shown ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)', 'inset(0)'] }, { duration: WIPE_MS, easing: EASE });
    shown = i; sync();
  }));
  // On a wide screen the page is laid out as on a small laptop and shown smaller, and on a small one as on a phone, so it keeps the look it was made with.
  new ResizeObserver(([{ contentRect: { width } }]) => {
    if (width) view.style.setProperty('--fit', String(Math.min(1, width / (innerWidth >= SMALL_PX ? LAPTOP_PX : PHONE_PX))));
  }).observe(view);

  const ready = (f: HTMLIFrameElement) => {
    const page = windowOf(f), doc = f.contentDocument;
    if (!page || !doc) return sync();                        // it went to another site
    // A finger that only swipes past also fires pointerdown, so a touch counts from the finished tap.
    page.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') use(true); }, true);
    ['click', 'keydown'].forEach(t => page.addEventListener(t, () => use(true), true));
    page.addEventListener('keydown', e => { if (e.key === 'Escape' && big() && !e.defaultPrevented && !doc.querySelector('dialog[open]')) { e.preventDefault(); close(); } });
    keepJumpsInside(page, big);
    sync();
  };
  frames.forEach(f => {
    f.addEventListener('load', () => ready(f));
    if (f.contentDocument && f.contentDocument.URL !== 'about:blank' && f.contentDocument.readyState === 'complete') ready(f);
  });
  stage.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') use(false); });
  document.addEventListener('pointerdown', e => { if (!(e.target instanceof Node && stage.contains(e.target))) use(false); });
  grow.hidden = false; sync();
}

// The browser would scroll this page too when something inside jumps to a part of its own page. Scroll only the inside.
function keepJumpsInside(page: NonNullable<ReturnType<typeof windowOf>>, big: () => boolean) {
  const doc = page.document, native = page.Element.prototype.scrollIntoView;
  const gap = (el: Element, name: 'scrollPaddingTop' | 'scrollMarginTop') => parseFloat(page.getComputedStyle(el)[name]) || 0;
  const bring = (part: Element) => page.scrollTo({ top: part.getBoundingClientRect().top + page.scrollY - gap(doc.documentElement, 'scrollPaddingTop') - gap(part, 'scrollMarginTop') });
  page.Element.prototype.scrollIntoView = function (options) { if (big()) native.call(this, options); else bring(this); };
  page.addEventListener('click', e => {
    const link = e.target instanceof page.Element && e.target.closest<HTMLAnchorElement>('a[href*="#"]');   // page.Element: the target belongs to the page inside
    if (!link || e.defaultPrevented || link.target || link.href.split('#')[0] !== page.location.href.split('#')[0]) return;
    const part = link.hash.length > 1 ? doc.getElementById(decodeURIComponent(link.hash.slice(1))) : doc.documentElement;
    if (!part) return;
    e.preventDefault();
    bring(part); page.history.replaceState(null, '', link.hash || '#'); part.focus({ preventScroll: true });
  });
}
