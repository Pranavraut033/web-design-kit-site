// The names in "Who does what": each hangs under its lamp, and is a button that brings the camera there. The lit one opens its skill.
// Beside them stands a page that every skill builds on (components/Building.astro). stops.ts says which skill it is, from the visitor's hand.
// Where nothing should move, and without a picture, it is a plain list (jobs.css).
import { calm, need } from '../shared.ts';
import { fieldOfView, places } from './camera.ts';
import { clamp, TAU } from './maths.ts';
import { home, names, root, seen, size, stage } from './page.ts';
import { goOn, goTo, pinned, startStops } from './stops.ts';
import { jumpThere, low, measureTour, nearTo, swingOn, tour } from './tour.ts';

/** The lamp that burns, -1 while the camera is between two. `since`: for how long (seconds). */
export const lit = { name: -1, since: 0 };
/** From where the section fills most of the screen to the end of the page, its lamps are the only ones. */
export const touring = () => !!places && seen.jobs < size.height * 0.35;

const plain = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active), (max-height: 330px)');   // as in jobs.css
const listed = () => stage.dark || plain.matches || root.classList.contains('generic');

interface Name { li: HTMLElement; button: HTMLButtonElement; link: HTMLAnchorElement; skill: string; drawn: string; warm: string }
const parts: Name[] = [];
const row = home && { slide: need<HTMLInputElement>('.tour-row input'), skip: need<HTMLButtonElement>('.tour-row button') };
let told = '', built = -1, turned = '';

/** Puts where the camera stops next into the page. */
function tell() {
  const list = listed(), now = tour.goal + String(list);
  if (!row || now === told) return;
  told = now;
  row.slide.value = String(tour.goal + 1);
  row.slide.setAttribute('aria-valuetext', parts[tour.goal].button.textContent);
  parts.forEach(({ button, link }, i) => {
    button.setAttribute('aria-current', String(i === tour.goal));
    button.ariaLabel = i === tour.goal ? `${button.textContent}: ${link.textContent}` : null;
    button.tabIndex = list || i === tour.goal ? 0 : -1;   // one stop for the Tab key, the arrows go on from there
    link.tabIndex = button.tabIndex;
  });
}

/** What the page being built has from all skills up to this one: a class for each, and `now-` for the one that is at work. */
function build(stop: number) {
  if (!home || stop === built) return;
  built = stop;
  parts.forEach(({ skill }, i) => {
    home!.building.classList.toggle(skill, i <= stop);
    home!.building.classList.toggle('now-' + skill, i === stop);
  });
  // The light of this lamp and of the three before it falls on the page
  for (let i = 0; i < 4; i++) home.building.style.setProperty(i ? '--gel-' + i : '--gel', names[stop - i]?.style.getPropertyValue('--gel') ?? 'transparent');
  home.building.style.setProperty('--on', (stop / (parts.length - 1)).toFixed(2));
}

/** `moved` runs after every change that the picture has to follow. */
export function startJobs(moved: () => void) {
  if (!home || !row || stage.dark) return;
  for (const li of names) {
    const name = need('b', li), button = Object.assign(document.createElement('button'), { type: 'button', className: 'name', textContent: name.textContent });
    name.replaceWith(button);
    const link = need<HTMLAnchorElement>('a', li), i = parts.push({ li, button, link, skill: link.hash.replace('#skill-', ''), drawn: '', warm: '' }) - 1;
    button.addEventListener('click', e => {
      if (i === tour.goal) return link.click();
      goTo(i);
      if (e.detail) button.blur();   // after a mouse the keys belong to the page again: Space on the lit name would open it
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
  build(tour.goal);
  tell();
}

/** One picture further. Says whether the camera is on its way. */
export function stepJobs(d: number) {
  if (!parts.length || !touring() || listed()) {
    if (!calm.matches && seen.jobs > 0) {
      lit.name = -1;
      jumpThere();
    }
    return false;
  }
  goOn();
  swingOn(d);
  const stop = clamp(Math.round(tour.place), 0, parts.length - 1), on = Math.abs(tour.place - stop) < 0.4 ? stop : -1;
  lit.since = on === lit.name ? lit.since + d : 0;
  lit.name = on;
  return Math.abs(tour.place - tour.goal - tour.lean) > 0.001 || tour.back > 1.001;
}
/** At once, for the still picture. */
export function settleJobs() {
  jumpThere();
  Object.assign(lit, { name: touring() ? tour.goal : -1, since: 9 });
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

/** Where a name hangs on the screen (px), how large, how far it is turned away and how much it leans (radians); how hot its lamp is. */
export interface Hanging { name: number; x: number; y: number; size: number; turned: number; lean: number; heat: number; share: number }
/** Puts the names under their lamps, as the picture that was just drawn has them. */
export function drawJobs(hanging: Hanging[]) {
  if (listed() || !home || !parts.length) return;
  home.jobList.style.transform = `translateY(${seen.jobs.toFixed(1)}px)`;   // the scripts move it, not the page, so it comes along with the picture
  const top = seen.jobs, shown = new Map(hanging.map(h => [h.name, h]));
  // The page turns a little with the camera, and has at once what the skill does that the camera is nearest to.
  const stop = clamp(Math.round(tour.place), 0, parts.length - 1), turn = `perspective(1500px) rotateX(2deg) rotateY(${(6 + 5 * Math.sin(TAU * (tour.place - stop))).toFixed(2)}deg)`;
  if (turn !== turned) home.building.style.transform = turned = turn;
  build(stop);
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
    p.li.classList.toggle('here', i === lit.name && there > 0.5);
  });
}
/** The words that stand in front of the picture, for the shader that holds the light down there. */
export const wordsNow = (): Element[] => !home || !touring() ? [] : listed() ? [home.jobList] : lit.name < 0 ? [] : [...parts[lit.name].li.children];
