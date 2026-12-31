// The parts of the page the stage works with, the size of the window, and what the other files have to know of each other.
import { bench, need } from '../shared.ts';

export const root = document.documentElement;
export const world = need('.world');
export const canvas = need<HTMLCanvasElement>('#world');
/** The box of the sheets. */
export const sheetBox = need('.sheets');
/** "Who does what": its steps, and all skills in them. Each skill has a lamp. */
export const steps = [...document.querySelectorAll<HTMLElement>('.rig ol > li')];
export const names = [...document.querySelectorAll<HTMLElement>('.rig ul > li')];
/** The live examples between the hero and the jobs. */
export const slots = [...document.querySelectorAll<HTMLElement>('.compare .slot')];

/** What only the home page has. The gallery has no hero, switch or jobs. */
export const home = bench && {
  bench,
  hero: need('.hero'), headline: need('.title h1'), lede: need('.lede'), lever: need('#lever'), throwRow: need('.throw'), app: need('#app'),
  openStage: need('.open-stage'), compare: need('.compare'), meet: need('.meet'), name: need('.meet .name'), library: need('.library'),
  install: need('.install'), words: need('.install > .wrap > :first-child'), jobs: need('.jobs'), rig: need('.rig'), jobList: need('.rig ol'), building: need('.building'),
};

export const size = { width: innerWidth, height: innerHeight, small: innerWidth < 1000 };
export function measureWindow() {
  size.width = root.clientWidth;
  size.height = world.clientHeight;
  size.small = size.width < 1000;
}
export const topOf = (e: Element) => e.getBoundingClientRect().top + scrollY;

export const stage = {
  /** No picture: the jobs are a plain list. */
  dark: false,
  /** Seconds the lamps have been swinging. */
  clock: 0,
  /** When something last happened (ms). */
  lively: 0,
  /** Draws the picture, once it is ready, and says whether anything in it had changed. */
  paint: null as (() => boolean) | null,
  /** At which place on the page the picture was last drawn. -1: it has to be drawn anew. */
  painted: -1,
  /** 1 while somebody is at the page, and 0 soon after: how much the lamps are kept swinging. */
  sway: 1,
};
/** Read once at the start of a picture, before anything is written: a reading after that, even of scrollY, would cost the browser a new look
 *  at all styles. measure.ts reads it. */
export const seen = {
  /** How far the page is scrolled (px). */
  scroll: scrollY,
  /** Where the bar with the groups and the screen with the jobs begin on the screen (px). */
  finder: 0, jobs: 0,
  /** The bar with the groups stands under the top bar. */
  stuck: false,
};
