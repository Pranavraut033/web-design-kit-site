// The cat, once it is out. When nothing has moved for a while it falls asleep, in its corner or, every other time, on top of
// the mouse pointer. The next move, scroll or key gives it a fright: it leaps, drops off the screen and climbs back into its corner.
import { calm } from '../shared.ts';
import { windowOf } from '../frames.ts';
import { isPlaying, isRunning, lightsOut, tell, type Egg } from './game.ts';
import { drawing, stay, staying } from './staying.ts';

const PETS = 3;
const NAP_MS = 20000, STIR_PX = 4, AWAY_MS = 1600; // idle time until the cat sleeps; how far the mouse moves before it notices; how long a fright lasts
const EDGE_PX = 8;                                 // kept free between the sleeping cat and the edge of the window
const STARS = 7;
const WRITING = 'input:not([type=checkbox], [type=radio], [type=range]), textarea, select, [contenteditable]';

// The cat curled up. Its eyes are drawn twice, shut for sleeping and wide for a fright.
const LOAF = `<svg class="loaf" viewBox="0 0 112 72" aria-hidden="true"><path class="fur" d="M20 70C14 40 40 26 66 28c28 2 42 20 40 42z"/><path class="line" d="M104 56c2 12-16 13-40 10"/>
    <path class="fur" d="M6 62V34l2-18 13 10h14l13-10 2 18v28a8 8 0 0 1-8 8H14a8 8 0 0 1-8-8z"/><path class="line" d="M24 56q2 2 4 0q2 2 4 0M2 52l10 2M2 60l10-1M54 52l-10 2M54 60l-10-1"/>
    <path class="line shut" d="M15 45q4 4 8 0M33 45q4 4 8 0"/><g class="wide"><circle class="ink" cx="19" cy="44" r="5"/><circle class="ink" cx="37" cy="44" r="5"/></g></svg>
    <span class="zzz" aria-hidden="true"><b>z</b><b>z</b><b>z</b></span>`;

export const CAT: Egg = {
  id: 'completion-easter-egg', name: 'The stray', hint: 'Someone here likes being petted. Once is not enough.',
  wire(d, go) { let pets = 0; d.querySelector('#cat')?.addEventListener('click', () => { if (++pets % PETS === 0) go(); }); },
  awayLabel: 'Send it home',
  run(own, egg) {
    const sitting = own.querySelector('iframe')?.contentDocument?.querySelector('#cat svg');
    if (cat()) purr();                               // petted again in its demo while it is out
    else if (sitting) {
      stay(egg.id, 'stray', 'Pet the cat', [document.importNode(sitting, true), ...drawing(LOAF)],
        () => { purr(); if (!isRunning()) tell(egg, 'Purr.'); });
      stir();
    }
    return {};
  },
};
const cat = () => staying.get(CAT.id);

let mouse: { x: number; y: number; held: boolean; gone?: boolean } | null = null;   // where it was last seen, over a demo too
let nap: ReturnType<typeof setTimeout> | undefined, naps = 0;

function purr() {
  const el = cat();
  if (!el || el.matches('.scared')) return;
  say(el, 'Purr.');
  if (calm.matches || el.getAnimations().length) return;
  el.animate({ scale: ['1 1', '1.05 0.92', '0.97 1.07', '1 1'] }, { duration: 500, easing: 'ease-in-out' });
  for (let i = 0; i < STARS; i++) {
    const star = document.createElement('i'), a = Math.PI * (1 + (i + 0.5) / STARS);   // the upper half of a circle
    el.append(star);
    star.animate({ translate: ['0 0', `${Math.cos(a) * 64}px ${Math.sin(a) * 64}px`], rotate: ['45deg', '225deg'], opacity: [1, 0] }, { duration: 700, easing: 'ease-out' });
    setTimeout(() => star.remove(), 700);
  }
}
function say(el: HTMLElement, text: string) {
  const word = document.createElement('b');
  word.textContent = text; word.setAttribute('aria-hidden', 'true');
  el.querySelector(':scope > b')?.remove();          // petted again before the last one faded
  el.append(word);
  word.animate({ opacity: [0, 1, 1, 0], ...calm.matches ? {} : { translate: ['0 6px', '0 0', '0 -4px', '0 -14px'] } }, 1100);
  setTimeout(() => word.remove(), 1100);
}

function isWriting(): boolean {
  const outer = document.activeElement, inner = outer instanceof HTMLIFrameElement ? outer.contentDocument?.activeElement : null;
  return (inner ?? outer)?.matches(WRITING) ?? false;
}
function doze() {
  const el = cat();
  if (!el) return;
  if (document.hidden || lightsOut().open || isPlaying()) return stir();   // not now, so try again later
  el.classList.add('asleep');
  if (calm.matches || !mouse || mouse.gone || mouse.held || isWriting() || el.matches(':focus-visible')) return;
  const under = document.elementFromPoint(mouse.x, mouse.y);
  if (!under || under.closest('.stray, .bin, #note') || naps++ % 2) return;
  el.classList.add('perched');
  el.style.left = Math.min(Math.max(EDGE_PX, mouse.x - el.offsetWidth / 2), innerWidth - el.offsetWidth - EDGE_PX) + 'px';
  el.style.top = Math.min(Math.max(EDGE_PX, mouse.y - el.offsetHeight / 2), innerHeight - el.offsetHeight - EDGE_PX) + 'px';
}
// Something moved: start waiting again, and scare the cat if it was asleep.
function stir() {
  clearTimeout(nap);
  const el = cat();
  if (!el) return;
  nap = setTimeout(doze, NAP_MS);
  if (!el.matches('.asleep')) return;
  el.classList.remove('asleep');
  const home = () => { el.classList.remove('perched', 'scared'); el.style.left = el.style.top = ''; };
  if (calm.matches) return home();
  el.classList.add('scared');
  const drop = innerHeight - el.getBoundingClientRect().top + 80;
  el.animate([{ translate: '0 0', scale: '1 0.8', easing: 'ease-out' }, { offset: 0.35, translate: '0 -72px', scale: '1 1.15', easing: 'ease-in' }, { translate: `0 ${drop}px`, scale: '1 1' }],
    { duration: 650, fill: 'forwards' });
  setTimeout(() => { if (el.inert) return; el.getAnimations().forEach(a => a.cancel()); home(); }, AWAY_MS);
}

const isPetting = (e: Event) => e.target instanceof Node && !!cat()?.contains(e.target);
function onPointer(e: PointerEvent, f?: HTMLIFrameElement) {
  if (e.pointerType === 'touch') mouse = null;
  else {
    const r = f ? f.getBoundingClientRect() : { left: 0, top: 0 }, x = e.clientX + r.left, y = e.clientY + r.top, held = e.buttons > 0;
    // The browser reports the still mouse again when something appears under it.
    if (e.type === 'pointermove' && mouse && Math.hypot(x - mouse.x, y - mouse.y) < STIR_PX) { mouse.gone = false; mouse.held = held; return; }
    mouse = { x, y, held };
  }
  if (e.type === 'pointermove' || !isPetting(e)) stir();
}
/** Notices every move in this window, or in the demo of a frame: those stay in there. */
export function watchMoves(f?: HTMLIFrameElement) {
  const win = f ? windowOf(f) : window, how = { capture: true, passive: true };
  if (!win) return;
  (['pointermove', 'pointerdown', 'pointerup', 'pointercancel'] as const).forEach(type => win.addEventListener(type, e => onPointer(e, f), how));
  (f ? ['wheel'] : ['wheel', 'scroll', 'resize']).forEach(type => win.addEventListener(type, stir, how));   // some demos scroll by themselves
  win.addEventListener('keydown', e => { if (!isPetting(e) || e.key !== 'Enter' && e.key !== ' ') stir(); }, how);
  win.document.documentElement.addEventListener('pointerleave', () => { if (mouse) mouse.gone = true; });
}
