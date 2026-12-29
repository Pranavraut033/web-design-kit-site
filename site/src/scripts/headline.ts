// Three words over the demos of the home page that do what they say. This is pointer play on top of plain text;
// nothing here is needed to use the page, so there is no keyboard version. With reduced motion only the press dims.
import { calm, need } from './shared.ts';
import { setGeneric } from './frames.ts';

const RUBBER_PX = 140;       // how far a dragged word can stretch before it resists hard
const LEAN = 0.22;           // share of the pointer's offset that the hover word follows

const rest = (w: HTMLElement) => { w.classList.remove('live', 'down'); w.style.transform = ''; };

const PLAY: Record<string, (w: HTMLElement) => void> = {
  press(w) {
    w.addEventListener('pointerdown', e => {
      w.classList.add('down');
      if (calm.matches) return;
      const r = w.getBoundingClientRect(), ring = document.createElement('i');
      ring.className = 'ring'; ring.style.left = e.clientX - r.left + 'px'; ring.style.top = e.clientY - r.top + 'px';
      ring.addEventListener('animationend', () => ring.remove()); w.append(ring);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => w.addEventListener(t, () => rest(w)));
  },
  drag(w) {
    let from: { x: number; y: number } | null = null;
    const rubber = (d: number) => d / (1 + Math.abs(d) / RUBBER_PX);   // the further the pull, the less the word follows
    w.addEventListener('pointerdown', e => { if (e.button !== 0 || calm.matches) return; from = { x: e.clientX, y: e.clientY }; w.setPointerCapture(e.pointerId); w.classList.add('live'); });
    w.addEventListener('pointermove', e => {
      if (!from) return;
      const x = rubber(e.clientX - from.x), y = rubber(e.clientY - from.y);
      w.style.transform = `translate(${x}px, ${y}px) rotate(${x * 0.04}deg)`;
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => w.addEventListener(t, () => { from = null; rest(w); }));
  },
  hover(w) {
    w.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || calm.matches) return;
      const r = w.getBoundingClientRect();
      w.classList.add('live');
      w.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * LEAN}px, ${(e.clientY - r.top - r.height / 2) * LEAN}px)`;
    });
    w.addEventListener('pointerleave', () => rest(w));
  },
};
export function startWords() {
  document.querySelectorAll<HTMLElement>('.word').forEach(w => PLAY[w.dataset.word ?? '']?.(w));
}

/** A click on "generic UI." in the headline gives the page that look, until the next click, Escape or the button. */
export function startGenericLook() {
  const warning = document.querySelector('.title h1 em');
  if (!warning) return;
  const note = need('#note'), text = need('p', note), back = need('#note-stop');
  const look = (on: boolean) => {
    if (back === document.activeElement) need('#main').focus({ preventScroll: true });
    setGeneric(on);
    note.classList.toggle('on', on); back.hidden = !on; text.textContent = on ? 'Generic UI' : '';
  };
  warning.addEventListener('click', () => { if (getSelection()?.isCollapsed ?? true) look(!!back.hidden); });   // not while someone is selecting the headline
  back.addEventListener('click', () => look(false));
  addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && !back.hidden) look(false); });
}
