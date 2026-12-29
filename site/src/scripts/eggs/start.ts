// Easter eggs (gallery only): used for real, some demos spill over onto the whole page. The page watches the demos from outside.
import { frames } from '../shared.ts';
import { show } from '../gallery.ts';
import { watchMoves } from './cat.ts';
import { remember } from './focus.ts';
import { fire, onEscape, startGame } from './game.ts';
import { EGGS, GENERIC } from './list.ts';

export function startEggs(box: HTMLDetailsElement, q: HTMLInputElement) {
  addEventListener('focusin', remember, true);
  watchMoves();
  startGame(EGGS, box);
  frames.forEach(f => f.addEventListener('load', () => watchDemo(f)));
  q.addEventListener('input', () => {
    if (q.value.trim().toLowerCase() !== 'generic ui') return;
    q.value = ''; show();                            // no sheet matches these words, so bring them all back
    scrollTo({ top: 0, behavior: 'instant' });
    fire(GENERIC, q);
  });
}

function watchDemo(f: HTMLIFrameElement) {
  const d = f.contentDocument, own = f.closest<HTMLElement>('.sheet');
  if (!own || !d?.querySelector('main')) return;
  f.contentWindow?.addEventListener('keydown', onEscape);   // keys and pointer moves inside a demo stay in its frame
  f.contentWindow?.addEventListener('focusin', remember, true);
  watchMoves(f);
  const egg = EGGS.find(e => e.id === own.id);
  if (!egg) return;
  const go = () => fire(egg, own), { hit } = egg;
  egg.wire?.(d, go);
  if (!hit) return;
  let was = !!hit(d);
  new MutationObserver(() => {
    const is = !!hit(d);
    if (is && !was) setTimeout(go, egg.delay ?? 0);
    was = is;
  }).observe(d.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
}
