// All eggs. An egg stops working if its demo is reworded: the demos know nothing about it. tools/check_entries.py guards that wording.
import { calm, finderEl, frames, sheets } from '../shared.ts';
import { seen, setGeneric } from '../frames.ts';
import { CAT } from './cat.ts';
import { keepFocus } from './focus.ts';
import { fire, isRunning, lightsOut, stop, tell, type Egg, type Run } from './game.ts';
import { drawing, stay, staying } from './staying.ts';

const ALARM_SETTLE_MS = 700, ALARM_AHEAD_MS = 600000;   // the wheel must rest; an alarm further off than this never rings
const ALARM_LATE_MS = 120000;                      // the minute may pass while someone is still turning the wheel
const DAY_MS = 86400000;
const BIN_MS = 4300, BIN_SPREAD_MS = 500;          // one trip into the bin and back; the farthest piece leaves this much later
const DIM: [PropertyIndexedKeyframes, number] = [{ opacity: 0.4, offset: 0.5 }, 1200];   // what happens instead with reduced motion

const textOf = (d: Document | null | undefined, selector: string) => d?.querySelector(selector)?.textContent ?? '';
const onScreen = (el: Element) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.bottom > 0 && r.top < innerHeight; };
const undoing = (plays: Animation[]) => () => plays.forEach(a => a.cancel());

// Plays one animation on the sheets on screen, except the demo's own. With reduced motion they all just dim once.
function sheetsPlay(own: HTMLElement, keys: PropertyIndexedKeyframes, timing: (x: number) => KeyframeAnimationOptions): Run {
  let on = sheets.filter(s => s !== own && onScreen(s));
  if (!on.length) on = [own];
  const plays = on.map(s => calm.matches ? s.animate(...DIM)
    : s.animate(keys, timing(Math.max(0, s.getBoundingClientRect().left / innerWidth))));   // 0 at the left edge, 1 at the right
  return { ms: Math.max(...plays.map(a => Number(a.effect?.getComputedTiming().endTime ?? 0))), undo: undoing(plays) };
}

const LIGHTS_OUT: Egg = {
  id: 'slide-to-confirm', name: 'Lights out', hint: 'One slider says exactly what it does. Believe it.', quiet: true, delay: 450,   // time to read "Powered off"
  hit: d => d.querySelector('#track.done'),
  run(_own, egg) {
    const y = scrollY, refocus = keepFocus(), off = lightsOut();
    off.onclose = () => {
      scrollTo({ top: y, behavior: 'instant' }); refocus();
      if (isRunning(egg)) stop();
      if (!isRunning()) tell(egg);                 // the note cannot be seen while the dialog covers everything
    };
    off.showModal();
    return { undo: () => off.close() };
  },
};

const BIN_ART = '<svg viewBox="0 0 80 100" aria-hidden="true"><path class="fur" d="M14 30h52l-6 66H20z"/><path class="line" d="M30 44l3 38M40 44v38M50 44l-3 38"/><path class="fur lid" d="M8 30v-8h22v-7h20v7h22v8z"/></svg>';
const PIECES = '.pegbar > .wrap, .finder .wrap, .galleryhead, .eggs, #tried, #gallery .label, .sheet, #support, .foot';
const IN_THE_BIN: Egg = {
  id: 'hold-to-confirm', name: 'In the bin', hint: 'One button makes sure you mean it. Mean it.', delay: 450,   // time to read "Deleted"
  hit: d => textOf(d, '#label') === 'Deleted',
  awayLabel: 'Put it away',
  run(own, egg) {
    const bin = staying.get(egg.id) ?? stay(egg.id, 'bin', 'Throw the page in the bin again', drawing(BIN_ART), () => fire(egg, own));
    const parts = [...document.querySelectorAll(PIECES)].filter(onScreen);
    if (calm.matches) return { ms: DIM[1], undo: undoing(parts.map(el => el.animate(...DIM))) };
    // Every piece of the page on screen shrinks into the bin, stays there for two seconds and comes back out.
    const size = bin.offsetWidth, to = { x: bin.offsetLeft + size / 2, y: innerHeight - size };
    const pieces = parts.map(el => {
      const r = el.getBoundingClientRect(), x = to.x - r.left - r.width / 2, y = to.y - r.top - r.height / 2;
      return { el, x, y, far: Math.hypot(x, y), scale: size * 0.5 / Math.max(r.width, r.height) };
    });
    // A sheet at the edge of the window flies through the middle of it. Its demo must not load on that trip, or the page comes back longer.
    const unloaded = frames.filter(f => !f.src && parts.some(el => el.contains(f)));
    unloaded.forEach(f => seen.unobserve(f));
    const farthest = Math.max(...pieces.map(p => p.far));
    const plays = pieces.flatMap(({ el, x, y, far, scale }, i) => {
      const turn = i % 2 ? 1 : -1, timing = { duration: BIN_MS, delay: far / farthest * BIN_SPREAD_MS };
      const air = `translate(${x * 0.35}px, ${y * 0.35 - 60}px) rotate(${turn * 10}deg) scale(${Math.max(scale, 0.45)})`;
      const inside = `translate(${x}px, ${y}px) rotate(${turn * 50}deg) scale(${scale})`;
      return [el.animate([
        { transform: 'none', easing: 'ease-out' }, { offset: 0.1, transform: air, easing: 'ease-in' }, { offset: 0.2, transform: inside },
        { offset: 0.71, transform: inside, easing: 'ease-out' }, { offset: 0.84, transform: air, easing: 'ease-in-out' }, { offset: 1, transform: 'none' },
      ], { ...timing, composite: 'add' }), el.animate({ opacity: [1, 0, 0, 1], offset: [0.2, 0.21, 0.7, 0.71] }, timing)];
    });
    const ms = BIN_MS + BIN_SPREAD_MS, lid = bin.querySelector('.lid');
    if (lid) plays.push(lid.animate({ rotate: ['0deg', '-70deg', '-70deg', '0deg', '0deg', '-70deg', '-70deg', '0deg'], offset: [0, 0.06, 0.3, 0.34, 0.58, 0.62, 0.9, 0.95] }, ms));
    return { ms, undo() { undoing(plays)(); unloaded.forEach(f => seen.observe(f)); } };
  },
};

const CLEAN_SWEEP: Egg = {
  id: 'dust-delete', name: 'Clean sweep', hint: 'Leave no message behind.',
  hit: d => textOf(d, '#status') === 'All deleted',
  run: own => sheetsPlay(own, { opacity: [0, 0], offset: [0.25, 0.7] }, x => ({ duration: 2000, delay: 700 + x * 400 })),
};

const TEN_GONE: Egg = {
  id: 'edit-mode-jiggle', name: 'Ten gone', hint: 'What does a page do when there is nothing left to edit?',
  hit: d => d.querySelector('#phone.editing') && !d.querySelector('.slot'),
  run: own => sheetsPlay(own, { rotate: ['-0.4deg', '0.4deg'] }, () => ({ duration: 180, iterations: 22, direction: 'alternate', delay: Math.random() * 180 })),
};

const ENCORE: Egg = {
  id: 'applause-button', name: 'Encore', hint: 'Nobody ever claps fifty times.',
  hit: d => textOf(d, '#status') === 'You gave 50 of 50',
  run: own => ({ line: 'Thank you. That was all fifty.', ...sheetsPlay(own,
    { transform: ['none', 'perspective(1600px) translateY(50%) rotateX(-10deg) translateY(-50%)', 'none'], easing: 'ease-in-out', composite: 'add' },
    x => ({ duration: 1000, delay: x * 600 })) }),
};

const WAKE_UP: Egg = {
  id: 'wheel-picker', name: 'Wake-up call', hint: 'The alarm clock knows what time it is, all 24 hours of it.',
  wire(d, go) {
    const out = d.querySelector('#out');
    if (!out) return;
    let ring: ReturnType<typeof setTimeout> | undefined;
    const due = () => document.hidden ? document.addEventListener('visibilitychange', due, { once: true }) : go();   // rings when someone is there
    new MutationObserver(() => {
      clearTimeout(ring);
      const time = out.textContent.match(/(\d\d):(\d\d)/);
      if (!time) return;
      let ms = new Date().setHours(Number(time[1]), Number(time[2]), 0, 0) - Date.now();
      if (ms <= -ALARM_LATE_MS) ms += DAY_MS;            // already past, so it means tomorrow
      if (ms < ALARM_AHEAD_MS) ring = setTimeout(due, Math.max(ALARM_SETTLE_MS, ms));
    }).observe(out, { childList: true });
  },
  run(own) {
    const shake = [0, -3, 3, -3, 3, -3, 3, 0, 0, 0, -3, 3, -3, 3, -3, 3, 0].map(x => `translateX(${x}px)`);
    const plays = [own, ...finderEl?.firstElementChild ? [finderEl.firstElementChild] : []].flatMap(el => calm.matches ? [] : el.animate({ transform: shake }, { duration: 1500, composite: 'add' }));
    const time = textOf(own.querySelector('iframe')?.contentDocument, '#out').replace('Alarm ', '');
    const now = new Date().toTimeString().slice(0, 5) === time;
    return { line: `It ${now ? 'is' : 'was'} ${time}. Your alarm works.`, ms: 1500, undo: undoing(plays) };
  },
};

/** Lives in the search, not in a sheet. */
export const GENERIC: Egg = {
  id: 'generic', name: 'Generic UI', hint: 'The home page warns you about something. Search for it.', stopLabel: 'Put it back',
  run() {
    setGeneric(true);
    return { undo: () => setGeneric(false) };      // stays until it is stopped
  },
};

export const EGGS = [LIGHTS_OUT, IN_THE_BIN, CLEAN_SWEEP, CAT, TEN_GONE, ENCORE, WAKE_UP, GENERIC];
