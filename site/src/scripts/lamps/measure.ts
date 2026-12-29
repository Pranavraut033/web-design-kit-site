// Everything that hangs from the size of the window and from where things stand on the page.
import { bar, finderEl } from '../shared.ts';
import { hangCable } from './cable.ts';
import { readPlaces } from './camera.ts';
import { bendHeadings } from './headings.ts';
import { hangHeroPieces } from './hero.ts';
import { placeJobs } from './jobs.ts';
import { home, measureWindow, seen, stage } from './page.ts';
import { findWords } from './picture/words.ts';
import { measureStops } from './stops.ts';

export function measure() {
  measureWindow();
  stage.painted = -1;
  readPlaces();
  look();
  hangHeroPieces();
  hangCable();
  bendHeadings();
  placeJobs();
  measureStops();
}

/** Reads what the next picture needs to know of the page. */
export function look() {
  seen.scroll = scrollY;
  seen.finder = finderEl?.getBoundingClientRect().top ?? 0;
  seen.stuck = !!finderEl && seen.finder <= bar.offsetHeight + 30;
  seen.jobs = home?.rig.getBoundingClientRect().top ?? 0;
  findWords();
}

/** What goes along with the page besides the sheets: the bar with the groups. */
export function follow() {
  finderEl?.classList.toggle('stuck', seen.stuck);
}
