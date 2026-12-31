// The large effects: "Open" runs one in a full view, over its still picture. Closing takes the frame away, so nothing keeps running.
import { holdFilms, startFilms } from './films.ts';
import { need } from './shared.ts';

const LONG_MS = 20_000;   // still nothing after this: say so, but go on waiting

export function startEffects() {
  startFilms();
  const view = document.querySelector<HTMLDialogElement>('#live');
  if (!view) return;
  const name = need('#live-name', view), box = need('.live-view', view), says = need('[role=status]', view);
  let opener: HTMLButtonElement | undefined, end = () => {}, leaving = false;
  const mark = () => history.pushState({ effect: true }, '');   // so that a phone's Back closes the effect and not the page

  // The picture for the shape of this view, wide or upright. On the page the same effect can lie the other way.
  function stillFor(address: string) {
    const still = document.createElement('picture'), tall = document.createElement('source'), shown = opener?.parentElement?.querySelector('img');
    if (!shown) return;
    const img = shown.cloneNode() as HTMLImageElement, file = (shape: string) => address.replace(/demo$/, `still-${shape}.webp`);
    tall.media = '(max-aspect-ratio: 1/1)'; tall.srcset = file('tall');
    img.addEventListener('error', () => { tall.remove(); img.src = shown.currentSrc; }, { once: true });   // offline: the one the page has
    img.loading = 'eager'; img.src = file('wide');
    still.append(tall, img);
    return still;
  }

  function run(address: string, size: string) {
    const frame = document.createElement('iframe'), still = stillFor(address);
    const late = setTimeout(() => { says.textContent = 'Still loading. You can wait, or close it and come back later.'; }, LONG_MS);
    const watch = new MutationObserver(look);
    const stop = () => { clearTimeout(late); watch.disconnect(); };
    const fail = () => { stop(); frame.remove(); says.textContent = 'This effect cannot run here, so you see the still picture. Your browser may have 3D graphics turned off, or a file did not load.'; };
    // The effects say how far they are with a class on their page or its main part. The empty mark comes from src/publish.ts.
    function look() {
      const page = frame.contentDocument;
      if (frame.classList.contains('ready')) { if (page?.querySelector('[data-missing]')) fail(); return; }   // a file it asks for later; the rest it tells itself
      if (!page?.querySelector('main canvas, html[data-look]') || page.querySelector('html.flat, main.flat, [data-flat], [data-missing]')) return fail();
      if (!page.querySelector('html.ready, main.ready')) return;
      clearTimeout(late); frame.inert = false; frame.classList.add('ready'); says.textContent = '';
    }
    frame.title = name.textContent ?? ''; frame.src = address; frame.inert = true;
    frame.addEventListener('load', () => {
      const page = frame.contentDocument;
      if (!page) return fail();   // the browser's own error page, which cannot be read
      frame.contentWindow?.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented) view?.close(); });
      watch.observe(page.documentElement, { subtree: true, attributes: true, attributeFilter: ['class', 'data-flat', 'data-missing'] });
      look();
    });
    says.textContent = `Loading, about ${size}`;
    box.prepend(...still ? [still, frame] : [frame]);
    end = () => { stop(); still?.remove(); frame.remove(); says.textContent = ''; };
  }

  document.querySelectorAll<HTMLButtonElement>('[data-effect]').forEach(button => {
    button.hidden = false;
    button.parentElement?.addEventListener('click', () => {
      if (view.open) return;
      opener = button; name.textContent = button.closest('section')?.querySelector('h2, h3')?.textContent ?? '';
      end();   // its close is told a moment late, so the last one can still be there
      if (!leaving && !history.state?.effect) mark();
      view.showModal(); holdFilms(true);
      run(button.dataset.effect ?? '', button.dataset.size ?? '');
    });
  });
  if (history.state?.effect) { leaving = true; history.back(); }   // reloaded while one was open: take its extra step back, or Back seems to do nothing
  need('button', view).addEventListener('click', () => view.close());
  addEventListener('popstate', () => {
    if (!leaving) return view.close();
    leaving = false;
    if (view.open) mark();   // opened again before the way back was done
  });
  view.addEventListener('close', () => {   // every way out comes through here
    if (view.open) return;   // open again already
    end(); holdFilms(false); opener?.focus({ preventScroll: true });
    if (!leaving && history.state?.effect) { leaving = true; history.back(); }
  });
}
