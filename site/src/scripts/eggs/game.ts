// The rules of the game: an egg is found, runs, ends, and the note at the edge of the page tells of it. A counter keeps score.
// The count lives in this Set and nowhere else, as the privacy notice promises.
import { need } from '../shared.ts';
import { focused, giveBack, remember } from './focus.ts';
import { putAway, staying } from './staying.ts';

export interface Run {
  undo?: () => void;
  ms?: number;             // after how long it ends by itself
  line?: string;           // an extra line for the note
}
export interface Egg {
  id: string;              // the sheet it lives in
  name: string;
  hint: string;
  quiet?: boolean;         // tells of itself, later
  delay?: number;          // ms before it runs
  stopLabel?: string;      // it stays until it is stopped, and this is what stopping is called
  awayLabel?: string;      // it leaves something on the page, and this is what putting that away is called
  /** How it is noticed: a state of the demo ... */
  hit?: (demo: Document) => unknown;
  /** ... or its own listener. */
  wire?: (demo: Document, go: () => void) => void;
  run: (own: HTMLElement, egg: Egg) => Run;   // own: its sheet
}

const NOTE_MS = 8000;
type Timer = ReturnType<typeof setTimeout> | undefined;

let eggs: Egg[] = [];
const found = new Set<Egg>();
let running: { egg: Egg; undo: () => void; timer: Timer } | null = null, told: Egg | null = null, noteTimer: Timer;
const note = () => need('#note'), noteText = () => need('#note p'), noteCount = () => need('#note-count'), noteStop = () => need('#note-stop');
/** The dialog that covers the page when the lights are out. */
export const lightsOut = () => need<HTMLDialogElement>('#off');

export const isRunning = (egg?: Egg) => running !== null && (!egg || running.egg === egg);
/** Something is moving on the page that ends by itself. */
export const isPlaying = () => running?.timer !== undefined;

export function fire(egg: Egg, own: HTMLElement) {
  found.add(egg);
  score();
  if (isRunning(egg)) return;
  stop();
  const { undo, ms, line } = egg.run(own, egg);
  if (undo) running = { egg, undo, timer: ms ? setTimeout(stop, ms) : undefined };
  if (!egg.quiet) tell(egg, line);
}
/** The one way out, for the end of the time, Escape, the note's button and a next egg. */
export function stop() {
  const had = focused();
  if (running) {
    const { undo, timer } = running;
    running = null;
    clearTimeout(timer); undo();
  }
  noteStop().hidden = !told || !staying.has(told.id);
  giveBack(had);
}
// Ended by the visitor, so the note goes too.
function dismiss() { stop(); hush(); }

export function tell(egg: Egg, line?: string) {
  told = egg;
  remember();
  noteText().textContent = `${found.size} of ${eggs.length}: ${egg.name}${line ? '. ' + line : ''}`;
  noteStop().textContent = egg.stopLabel ?? egg.awayLabel ?? 'Stop';
  noteStop().hidden = !running && !staying.has(egg.id); noteCount().hidden = false;
  note().classList.add('on');
  clearTimeout(noteTimer);
  if (!egg.stopLabel) noteTimer = setTimeout(leave, NOTE_MS);   // the purple page keeps its way back in sight
}
function leave() {
  if (note().matches(':hover, :focus-within')) noteTimer = setTimeout(leave, NOTE_MS); else hush();
}
function hush() {
  const had = focused();
  clearTimeout(noteTimer);
  note().classList.remove('on'); noteText().textContent = '';
  noteStop().hidden = noteCount().hidden = true;
  giveBack(had);
}

function score() {
  const n = found.size, all = n === eggs.length, hints = need('#eggs-hints');
  need('#eggs-count').textContent = `${n} of ${eggs.length} found`;
  need('#eggs-say').textContent = all ? 'You tried everything. This is what you found.' : n ? 'Hints for the rest' : 'Some demos do more than they show. Find one and you get hints for the rest.';
  hints.hidden = !n;
  need('ul', hints).replaceChildren(...eggs.map(egg => {
    const li = document.createElement('li');
    li.textContent = found.has(egg) ? egg.name : egg.hint;
    li.classList.toggle('got', found.has(egg));
    return li;
  }));
}

export const onEscape = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) dismiss(); };

/** Starts counting. box: the place of the count on the page. */
export function startGame(all: Egg[], box: HTMLDetailsElement) {
  eggs = all;
  noteStop().addEventListener('click', () => { if (told) putAway(told.id); dismiss(); });
  noteCount().addEventListener('click', () => {
    box.open = true;
    need('summary', box).focus({ preventScroll: true });
    if (!running) hush();
  });
  const off = lightsOut();
  off.addEventListener('click', () => off.close());
  // An address ending in #eggs opens the list, a click beside it and Escape close it
  const named = () => { if (location.hash === '#eggs') box.open = true; };
  addEventListener('hashchange', named);
  addEventListener('click', e => { if (!box.contains(e.target as Node) && e.target !== noteCount()) box.open = false; });
  addEventListener('blur', () => { if (document.activeElement instanceof HTMLIFrameElement) box.open = false; });   // a press inside a demo
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && !e.defaultPrevented && box.open && !running) {
      if (box.contains(document.activeElement)) need('summary', box).focus();
      box.open = false;
      return;
    }
    if (e.key === 'Escape' && !e.defaultPrevented && !running) [...staying.keys()].forEach(putAway);   // not from inside a demo, which may use the key itself
    onEscape(e);
  });
  score();
  box.hidden = false;
  named();
}
