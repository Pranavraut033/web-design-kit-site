// The sheets. In the gallery they lie in columns: each one under the column that ends highest, so nothing is left empty and the order stays
// sensible. How many columns there are and how wide they are is in styles/laid.css. They lie still, and come in quietly the first time.
import { calm, sections, sheets } from '../shared.ts';
import { wake } from './clock.ts';
import { clamp } from './maths.ts';
import { home, root, sheetBox, size, topOf } from './page.ts';
import { holdStop, pinned } from './stops.ts';

const START_PX = [0, 16, 40];       // the columns do not begin level
// A column that would end early gets a little more between its sheets, so that all end about level: at most this much each time and in all,
// or the sheets would leave the order of their numbers.
const LOOSER_PX = 24, LOOSER_ALL_PX = 480;
const FAST_PX = 90;                 // the page went further than this since the last picture: nobody waits for a sheet to come in

/** column, and its upper edge and height in the box (px). */
interface Place { column: number; y: number; h: number }
const places = new Map<HTMLElement, Place>();   // of the sheets and the names of groups that are shown
const waiting = new Set(sheets);                // those that have not been on the screen yet

let asked = false, key = '', width = 0, base = 0;   // base: where the box begins on the page; at home, what follows the first screen
const view = { from: 0, screen: 0 };                // what part of the page was on the screen before the window changed
let kept: HTMLElement | undefined;                  // held when the window last changed
let drawn = -1;                                     // the place on the page at the last picture
let looser: number[] = [];                          // by column (px). Kept while the same sheets are shown: one that opens moves only those under it

/** The sheet that has to stay where it is on the screen while others change: of those in view the one in use, or else the one nearest the middle. */
function holding(from: number, screen: number, turned: boolean) {
  if (base > from + screen * 0.5) return;               // coming from above nothing needs holding, and it would stop a smooth scroll
  const inView = [...places].filter(([, p]) => base + p.y < from + screen && base + p.y + p.h > from).map(([e]) => e);
  const used = inView.find(e => e.contains(document.activeElement)) || inView.find(e => e.matches(':hover'));
  if (used || base > from && !turned) return used;      // with the start of the gallery on the screen, the start stands still
  if (turned && kept && inView.includes(kept)) return kept;   // turned back: the same one, not its neighbour
  const off = (e: HTMLElement) => { const { y, h } = places.get(e)!; return Math.abs(base + y + h / 2 - from - screen / 2); };
  return inView.sort((a, b) => off(a) - off(b))[0];
}

/** Lays all sheets out. `changed`: others are shown than before. */
export function lay(changed = false) {
  asked = false;
  // After the window has changed its width, the browser has already moved the page: what counts is what was on the screen before.
  const across = (home ? root : sheetBox).clientWidth, turned = !!width && width !== across;
  const from = turned ? view.from : scrollY, screen = turned ? view.screen : size.height;
  const held = changed || home && !turned || pinned() ? undefined : holding(from, screen, turned), old = held && { base, ...places.get(held)! };
  width = across;
  if (home) {   // there the styles do it, and only a turned phone needs to know where things are
    base = topOf(home.compare);
    for (const e of [home.compare, home.meet, ...sheets, home.words, home.jobs]) places.set(e, { column: 0, y: topOf(e) - base, h: e.offsetHeight });
  } else layColumns(changed, turned);

  const to = held && places.get(held);
  if (to && old) {
    if (turned) {
      kept = held;
      const into = from + screen / 2 - old.base - old.y, inside = clamp(into, 0, old.h);
      scrollTo({ top: base + to.y + inside / old.h * to.h + into - inside - innerHeight / 2, behavior: 'instant' });   // its same part is in the middle
    } else if (base + to.y !== old.base + old.y) scrollBy({ top: base + to.y - old.base - old.y, behavior: 'instant' });
  }
  holdStop();
  greet();
  wake();
}

/** `anew`: the sheets may change columns, else only move up or down in their own. */
function layColumns(anew: boolean, turned: boolean) {
  sheetBox.classList.add('laid');
  const flat = sheetBox.classList.contains('flat'), style = getComputedStyle(sheetBox), gap = parseFloat(style.getPropertyValue('--gap'));
  const ends = START_PX.slice(0, Number(style.getPropertyValue('--columns')));
  const shown = sections.filter(s => !s.hidden).flatMap(section => [...section.querySelectorAll<HTMLElement>(flat ? '.sheet' : '.label, .sheet')]).filter(e => !e.hidden);
  const now = [ends.length, flat, ...shown.map(e => e.id)].join(), same = !anew && now === key;
  key = now;

  // All heights are read, then all places written: reading in between would lay the page out each time.
  const heights = shown.map(e => e.offsetHeight), lanes = ends.map((): number[] => []);
  let under: number | undefined;                         // the first sheet of a group stands under the name of the group
  shown.forEach((e, i) => {
    const column = (same ? places.get(e)?.column : under) ?? ends.indexOf(Math.min(...ends));
    under = e.matches('.label') ? column : undefined;
    lanes[column].push(i);
    ends[column] += heights[i] + gap;
  });
  const end = Math.max(0, ...ends);
  if (!same || turned) looser = lanes.map((lane, c) => Math.min(LOOSER_PX, Math.min(LOOSER_ALL_PX, end - ends[c]) / lane.length));
  places.clear();
  lanes.forEach((lane, column) => {
    let y = START_PX[column];
    for (const i of lane) {
      const e = shown[i], h = heights[i];
      places.set(e, { column, y, h });
      e.style.setProperty('--column', String(column));
      e.style.top = y + 'px';
      y += h + gap + looser[column];
    }
  });
  sheetBox.style.height = end + 'px';
  base = topOf(sheetBox);
}

export function layAgain() {
  if (asked) return;
  asked = true;
  requestAnimationFrame(() => lay());
}

/** The sheets that are on the screen for the first time come in, one a touch after the other. After a jump they are simply there. */
export function greet() {
  const from = scrollY, slow = Math.abs(from - drawn) < FAST_PX;
  let n = 0;
  drawn = from;
  noteView();
  for (const sheet of waiting) {
    const place = places.get(sheet);
    if (!place || base + place.y > from + size.height || base + place.y + place.h < from) continue;
    waiting.delete(sheet);
    if (slow && !calm.matches) {
      sheet.animate({ opacity: [0, 1], translate: ['0 14px', '0 0'] }, { duration: 350, delay: n++ * 45, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'backwards' });
    }
  }
}

/** Remembers what is on the screen, for the layout after the window has changed. */
export function noteView() {
  if (root.clientWidth !== size.width) return;         // it has changed, and nothing is measured anew yet
  view.from = scrollY;
  view.screen = size.height;
}
