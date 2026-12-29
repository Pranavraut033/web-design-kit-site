// The bench (home page): the switch turns the small app under it from generic to made with care. Both sides share the orders.
import { bar, calm, need } from './shared.ts';
import { startLever } from './lever.ts';

const SAVE_MS = 900, SAVED_MS = 1600, UNDO_MS = 6000, LEAVE_MS = 150, CLOSE_MS = 200, ROW = '52px';   // ROW: the height of .app li
const DOUBLE_MS = 300;                             // two clicks closer together than this are one double click
const SHOW_MS = 3500, BACK_MS = 2000, BUSY_MS = 1000;   // in sight this long before the switch goes over by itself; so long it stays there; wait again while someone points at it
const GONE = 0.15;                                 // thrown to generic, it goes back after this much of a screen of scrolling
type Timer = ReturnType<typeof setTimeout> | undefined;

export function startBench(bench: HTMLElement) {
  const lever = need('#lever'), app = need('#app'), say = need('#bench-say');
  const made = () => !bench.classList.contains('plain');
  const tell = (text: string) => { say.textContent = text; };
  const orders = startOrders(made, tell), save = startSave(made, tell);

  let thrownAt = 0, showing = false, returning: Timer;
  const flip = startLever(lever, on => {
    if (on === made()) return;
    thrownAt = scrollY;
    clearTimeout(returning);                       // thrown by a hand since then: it stays where the visitor wants it
    if (showing && !on) returning = setTimeout(() => flip(1), BACK_MS);
    showing = false;
    app.classList.add('cut'); bench.classList.toggle('plain', !on); void app.offsetWidth; app.classList.remove('cut');   // like a lamp: everything changes at once
    lever.setAttribute('aria-checked', String(on));
    orders.settle(); save.idle();
    tell('');
    if (!calm.matches) app.animate({ translate: ['0 0', `${on ? 3 : -3}px 0`, '0 0'] }, 110);   // the knock of the switch
    back();                                        // it was scrolled away in the middle of the throw
  });
  bench.querySelectorAll<HTMLElement>('[data-side]').forEach(s => s.addEventListener('click', () => flip(Number(s.dataset.side))));
  if (!calm.matches) showOnce(bench, lever, () => { if (made()) { showing = true; flip(-1); } });
  // The page below is never seen generic: the switch goes back by itself once the visitor has scrolled on.
  const back = () => {
    if (!made() && (scrollY - thrownAt > innerHeight * GONE || lever.getBoundingClientRect().bottom < bar.offsetHeight)) flip(1);
  };
  addEventListener('scroll', back, { passive: true });
}

// Left alone, it goes over to the generic side and back once, so a visitor sees both. Any touch or key in the bench keeps it theirs.
function showOnce(bench: HTMLElement, lever: HTMLElement, goOver: () => void) {
  let timer: Timer;
  const show = () => {
    if (document.hidden || bench.matches(':hover')) { timer = setTimeout(show, BUSY_MS); return; }
    stop(); goOver();
  };
  const seen = new IntersectionObserver(([e]) => { clearTimeout(timer); if (e.isIntersecting) timer = setTimeout(show, SHOW_MS); }, { threshold: 1 });
  const stop = () => { clearTimeout(timer); seen.disconnect(); };
  ['pointerdown', 'keydown', 'focusin'].forEach(type => bench.addEventListener(type, stop, { once: true }));
  seen.observe(lever);
}

type Tell = (text: string) => void;

// The list: removing, undoing and adding. settle() makes the last removal final.
function startOrders(made: () => boolean, tell: Tell) {
  const list = need('#app-list'), sum = need('#app-sum'), add = need('#app-add');
  const undo = need('#app-undo'), undoText = need('span', undo), undoButton = need('button', undo);
  const orders = [...list.querySelectorAll<HTMLElement>(':scope > li')];

  // One more waits to be added, and it belongs in the middle of the list.
  const extra = orders[2].cloneNode(true) as HTMLElement;
  extra.dataset.at = '2';
  need('time', extra).textContent = '10:00'; need('b', extra).textContent = 'Seeded loaf'; need('i', extra).textContent = 'Lev';
  need<SVGElement>('use', extra).setAttribute('href', '#seeded');
  need('button', extra).setAttribute('aria-label', 'Remove seeded loaf, Lev');
  orders.splice(2, 0, extra);

  const here = (li: HTMLElement) => li.isConnected && !li.inert;
  const total = () => { sum.textContent = String(orders.filter(here).length); };
  const place = (li: HTMLElement) => list.insertBefore(li, orders.slice(orders.indexOf(li) + 1).find(o => o.isConnected) ?? null);
  const open = (li: HTMLElement) => { if (!calm.matches) li.animate([{ height: 0, opacity: 0 }, { height: ROW, opacity: 1 }], { duration: CLOSE_MS, easing: 'ease-out' }); };
  const nextTo = (li: HTMLElement) => (orders.slice(orders.indexOf(li)).find(here) ?? orders.findLast(here))?.querySelector('button') ?? add;

  // One removed order can be put back.
  let removed: HTMLElement | null = null, timer: Timer, removedAt = 0;
  function settle() {
    const had = undo.contains(document.activeElement);
    clearTimeout(timer); removed = null; undo.hidden = true;
    if (had) add.focus({ preventScroll: true });
  }
  list.addEventListener('click', e => {
    const li = e.target instanceof Element && e.target.closest('button')?.closest('li');
    if (!li || li.inert) return;
    if (!made()) {
      const to = nextTo(orders[orders.indexOf(li) + 1] ?? li);
      li.remove(); total(); if (!e.detail && to.isConnected) to.focus({ preventScroll: true });   // the keyboard keeps its place on both sides
      return tell('Gone. Hope that was the right one.');
    }
    if (e.detail > 1 && e.timeStamp - removedAt < DOUBLE_MS) return;   // the second half of a double click would take the next order too
    removedAt = e.timeStamp;
    li.inert = true; total();
    nextTo(li).focus({ preventScroll: true });
    undoText.textContent = 'Removed.'; undo.hidden = false; removed = li;
    clearTimeout(timer); timer = setTimeout(settle, UNDO_MS);
    if (calm.matches) { li.remove(); li.inert = false; }
    else {
      li.animate({ opacity: [1, 0] }, { duration: LEAVE_MS, fill: 'forwards' });
      setTimeout(() => { if (li.inert) li.animate([{ height: ROW }, { height: 0 }], { duration: CLOSE_MS, easing: 'ease-out', fill: 'forwards' }); }, LEAVE_MS);
      setTimeout(() => { if (!li.inert) return; li.getAnimations().forEach(a => a.cancel()); li.remove(); li.inert = false; }, LEAVE_MS + CLOSE_MS);   // cancel first: out of the page they cannot be found
    }
    tell('Wrong one? You have six seconds to change your mind.');
  });
  undoButton.addEventListener('click', () => {
    const li = removed;
    if (!li) return;
    li.getAnimations().forEach(a => a.cancel()); li.inert = false;
    if (!li.isConnected) { place(li); open(li); }
    need('button', li).focus({ preventScroll: true });
    settle(); total();
    tell('And it is back, like nothing happened.');
  });
  add.addEventListener('click', () => {
    const li = orders.find(o => !o.isConnected && o !== removed) ?? orders.find(o => !o.isConnected);
    if (!li) return tell('That is everyone for Saturday.');
    if (li === removed) settle();
    place(li); total(); li.classList.remove('new');
    if (made()) { open(li); li.classList.add('new'); tell('There it is, right where it belongs.'); }
    else tell('It is in there somewhere. Did you see where?');
  });
  return { settle };
}

// The save button. idle() takes back whatever it says.
function startSave(made: () => boolean, tell: Tell) {
  const save = need('#app-save'), done = need('#app-done');
  let timer: Timer;
  const idle = () => { clearTimeout(timer); save.dataset.state = 'idle'; save.removeAttribute('aria-busy'); done.hidden = true; };
  save.addEventListener('click', () => {
    if (save.dataset.state === 'busy') return;
    const kit = made();
    clearTimeout(timer); save.dataset.state = 'busy'; save.setAttribute('aria-busy', 'true');
    tell('Saving\u2026');
    timer = setTimeout(() => {
      save.dataset.state = 'done'; save.removeAttribute('aria-busy');
      if (kit) { tell('Saved. It tells you, then gets out of your way.'); timer = setTimeout(idle, SAVED_MS); }
      else { done.hidden = false; tell('Saved, but it pushed your list down to say so. And it is still there.'); }
    }, SAVE_MS);
  });
  return { idle };
}
