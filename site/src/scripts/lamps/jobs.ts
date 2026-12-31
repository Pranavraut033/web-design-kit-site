// The steps of "Who does what": each title hangs under the lamps of its skills, and is a button that brings the camera there. Under the lit one
// stand its skills, and beside them a page that every skill builds on (components/Building.astro): once the camera is there, they show one after
// the other what they do to it. stops.ts says which step it is, from the visitor's hand.
// Where nothing should move, and without a picture, it is a plain list (jobs.css).
import { calm, need } from '../shared.ts';
import { fieldOfView, places } from './camera.ts';
import { clamp, TAU } from './maths.ts';
import { home, names, root, seen, size, stage, steps } from './page.ts';
import { goOn, goTo, pinned, startStops } from './stops.ts';
import { FIRST, jumpThere, low, measureTour, nearTo, swingOn, tour } from './tour.ts';

export const ACT = 1.2;   // seconds for each skill to show what it does
/** The step whose lamps burn, -1 while the camera is between two. `since`: for how long (seconds). */
export const lit = { step: -1, since: 0 };
/** From where the section fills most of the screen to the end of the page, its lamps are the only ones. */
export const touring = () => !!places && seen.jobs < size.height * 0.35;

const plain = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active), (max-height: 330px)');   // as in jobs.css
const listed = () => stage.dark || plain.matches || root.classList.contains('generic');

interface Step { li: HTMLElement; button: HTMLButtonElement; links: HTMLAnchorElement[]; drawn: string; warm: string }
const parts: Step[] = [];
const skills = names.map(li => need<HTMLAnchorElement>('a', li).hash.replace('#skill-', ''));
const row = home && { slide: need<HTMLInputElement>('.tour-row input'), skip: need<HTMLButtonElement>('.tour-row button') };
let told = '', built = '', turned = '';

/** Puts where the camera stops next into the page. */
function tell() {
  const list = listed(), now = tour.goal + String(list);
  if (!row || now === told) return;
  told = now;
  row.slide.value = String(tour.goal + 1);
  row.slide.setAttribute('aria-valuetext', parts[tour.goal].button.textContent);
  parts.forEach(({ button, links }, i) => {
    button.setAttribute('aria-current', String(i === tour.goal));
    button.disabled = list;   // in a plain list it is only a heading
    for (const e of [button, ...links]) e.tabIndex = list || i === tour.goal ? 0 : -1;   // the Tab key stops at one step, the arrows go on from there
  });
}

/** What the page being built has from all skills up to this one: a class for each, and `now-` for this one if it is at work. */
function build(stop: number, works: boolean) {
  const now = stop + String(works);
  if (!home || now === built) return;
  built = now;
  skills.forEach((skill, i) => {
    home!.building.classList.toggle(skill, i <= stop);
    home!.building.classList.toggle('now-' + skill, works && i === stop);
    names[i].classList.toggle('now', works && i === stop);
  });
  // The light of the lamp of this skill and of the three before it falls on the page
  for (let i = 0; i < 4; i++) home.building.style.setProperty(i ? '--gel-' + i : '--gel', names[stop - i]?.style.getPropertyValue('--gel') ?? 'transparent');
  home.building.style.setProperty('--on', (Math.max(0, stop) / (skills.length - 1)).toFixed(2));
}

/** `moved` runs after every change that the picture has to follow. */
export function startJobs(moved: () => void) {
  if (!home || !row || stage.dark) return;
  for (const li of steps) {
    const name = need('b', li), button = Object.assign(document.createElement('button'), { type: 'button', className: 'name', textContent: name.textContent });
    name.replaceWith(button);
    const i = parts.push({ li, button, links: [...li.querySelectorAll('a')], drawn: '', warm: '' }) - 1;
    button.addEventListener('click', e => {
      goTo(i);
      if (e.detail) button.blur();   // after a mouse the keys belong to the page again: Space on the lit title would press it
    });
    li.addEventListener('focusin', () => {   // not for a mouse: the name would leave before it is let go
      if (!listed() && li.querySelector(':focus-visible') && !(pinned() && i === tour.goal)) goTo(i);
    });
  }
  row.slide.addEventListener('input', () => goTo(Number(row.slide.value) - 1));
  row.slide.addEventListener('mouseup', () => row.slide.blur());   // the same
  row.skip.addEventListener('click', () => {
    const next = need('#support');
    next.tabIndex = -1;
    next.scrollIntoView({ behavior: 'instant' });
    next.focus({ preventScroll: true });
  });
  home.jobList.addEventListener('keydown', e => {
    const by = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
    if (!by || listed()) return;
    e.preventDefault();
    goTo(tour.goal + by);
    parts[tour.goal].button.focus({ preventScroll: true });
  });
  startStops(() => { tell(); moved(); }, listed);
  jumpThere();
  build(-1, false);
  tell();
}

/** One picture further. Says whether the camera is on its way, or a skill still has something to show. */
export function stepJobs(d: number) {
  if (!parts.length || !touring() || listed()) {
    if (!calm.matches && seen.jobs > 0) {
      lit.step = -1;
      jumpThere();
    }
    return false;
  }
  goOn();
  swingOn(d);
  const stop = clamp(Math.round(tour.place), 0, parts.length - 1), on = Math.abs(tour.place - stop) < 0.4 ? stop : -1;
  lit.since = on === lit.step ? lit.since + d : 0;
  lit.step = on;
  return Math.abs(tour.place - tour.goal - tour.lean) > 0.001 || tour.back > 1.001 || on >= 0 && lit.since < ACT * parts[on].links.length;
}
/** At once, for the still picture. */
export function settleJobs() {
  jumpThere();
  Object.assign(lit, { step: touring() ? tour.goal : -1, since: 99 });
}

/** After the window or the look has changed. */
export function placeJobs() {
  if (!home || !parts.length) return;
  const { letters, name, x, row: end } = measureTour(Math.tan(fieldOfView() / 2));
  home.rig.style.setProperty('--letters', letters.toFixed(1) + 'px');
  home.rig.style.setProperty('--name', name.toFixed(1) + 'px');
  home.rig.style.setProperty('--row', end.toFixed(1) + 'px');
  home.rig.style.setProperty('--x', x.toFixed(1) + 'px');
  home.building.classList.toggle('flat', size.width > 0.54 * home.rig.offsetHeight);
  tell();
  if (!listed()) return;
  home.jobList.style.transform = '';
  for (const p of parts) {
    p.drawn = p.warm = '';
    p.button.removeAttribute('style');
  }
}

/** Where a title hangs on the screen (px), how large, how far it is turned away and how much it leans (radians); how hot its lamp is. */
export interface Hanging { step: number; x: number; y: number; size: number; turned: number; lean: number; heat: number; share: number }
/** Puts the titles under their lamps, as the picture that was just drawn has them. */
export function drawJobs(hanging: Hanging[]) {
  if (listed() || !home || !parts.length) return;
  home.jobList.style.transform = `translateY(${seen.jobs.toFixed(1)}px)`;   // the scripts move it, not the page, so it comes along with the picture
  const top = seen.jobs, shown = new Map(hanging.map(h => [h.step, h]));
  // The page turns a little with the camera, and has all that the steps before did. The skills of this one follow while the camera is there.
  const stop = clamp(Math.round(tour.place), 0, parts.length - 1), turn = `perspective(1500px) rotateX(2deg) rotateY(${(6 + 5 * Math.sin(TAU * (tour.place - stop))).toFixed(2)}deg)`;
  if (turn !== turned) home.building.style.transform = turned = turn;
  const act = stop === lit.step ? Math.min(parts[stop].links.length - 1, Math.floor(lit.since / ACT)) : -1;
  build(FIRST[stop] + act, act >= 0);
  const far = low() ? 0.9 : 9;   // in a low window the page stands where the small ones would
  parts.forEach((p, i) => {
    const off = Math.abs(i - tour.place), h = shown.get(i), there = h && h.turned > 0.15 ? clamp((h.share - 0.9) / 0.1) * clamp((far - off) / 0.5) : 0;
    const drawn = h && there
      ? `translate(${h.x.toFixed(2)}px, ${(h.y - top).toFixed(2)}px) rotate(${h.lean.toFixed(4)}rad) scale(${(h.size * h.turned).toFixed(4)}, ${h.size.toFixed(4)}) translate(-50%, -50%)`
      : '';
    if (drawn !== p.drawn) {
      p.drawn = p.button.style.transform = drawn;
      p.button.style.opacity = there.toFixed(3);
    }
    const warm = (h ? Math.max(h.heat ** 1.5, clamp(1.25 * nearTo(i))) : 0).toFixed(2);   // it does not wait for its lamp to be hot
    if (warm !== p.warm) p.button.style.setProperty('--warm', p.warm = warm);
    p.li.classList.toggle('here', i === lit.step && there > 0.5);
  });
}
/** The words that stand in front of the picture, for the shader that holds the light down there. */
export const wordsNow = (): Element[] => !home || !touring() ? [] : listed() ? [home.jobList] : lit.step < 0 ? [] : [...parts[lit.step].li.children];
