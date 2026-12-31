// The films of the large effects, on /effects and on the wall of the home page. A film is asked for when it comes near the screen and plays only in view.
// With reduced motion or a data saver nothing loads until "Play".
import { calm } from './shared.ts';

const NEAR = '300px', OPENS_MS = 120;
let held = false, update = () => {};
/** An open effect stops the films behind it. */
export function holdFilms(on: boolean) { held = on; update(); }

export function startFilms() {
  const films = [...document.querySelectorAll<HTMLVideoElement>('video.film')], buttons = document.querySelectorAll<HTMLButtonElement>('[data-films]');
  if (!films.length || !buttons.length) return;
  const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  let playing = !calm.matches && !saving;
  const near = new Set<Element>(), seen = new Set<Element>(), asked = new Set<Element>();

  // Fetched whole and not streamed: Safari refuses a film from a host that does not send it in parts.
  async function load(film: HTMLVideoElement) {
    asked.add(film);
    try {
      const answer = await fetch(film.dataset[matchMedia('(max-width: 720px)').matches ? 'tallSrc' : 'src'] ?? '');
      if (!answer.ok) throw new Error(answer.statusText);
      film.src = URL.createObjectURL(await answer.blob());
      update();
    } catch { film.remove(); }   // the still stays
  }
  update = () => {
    for (const button of buttons) button.textContent = playing ? 'Pause' : 'Play';
    for (const film of films) {
      if (playing && !held && near.has(film) && !asked.has(film)) void load(film);
      if (!film.src) continue;
      if (!playing || held || !seen.has(film)) film.pause();
      else if (film.paused) film.play().catch((e: DOMException) => { if (e.name === 'NotAllowedError' && playing) { playing = false; update(); } });   // a phone that saves its battery: offer Play
    }
  };
  const watch = (now: Set<Element>, rootMargin: string) => {
    const eye = new IntersectionObserver(all => { for (const { target, isIntersecting } of all) now[isIntersecting ? 'add' : 'delete'](target); update(); }, { rootMargin });
    films.forEach(film => { if (!film.closest('.wide')) eye.observe(film); });
  };
  for (const film of films) {
    film.muted = true;
    film.addEventListener('playing', () => film.classList.add('on'), { once: true });
    film.addEventListener('error', () => film.remove());
  }
  // On the wall of the home page: the wide film of a panel loads and plays only while the panel is open. A pointer that crosses the wall opens none.
  for (const link of document.querySelectorAll<HTMLElement>('.wall-ring a')) {
    const wide = link.querySelector('.wide video');
    let wait = 0;
    const turn = (on: boolean) => {
      link.classList.toggle('open', on);
      if (wide) { for (const now of [near, seen]) now[on ? 'add' : 'delete'](wide); update(); }
    };
    link.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') wait = window.setTimeout(turn, OPENS_MS, true); });
    link.addEventListener('pointerleave', () => { clearTimeout(wait); turn(link.matches(':focus-visible')); });
    link.addEventListener('focus', () => { if (link.matches(':focus-visible')) turn(true); });
    link.addEventListener('blur', () => turn(false));
  }
  for (const button of buttons) {
    button.addEventListener('click', e => { e.stopPropagation(); playing = !playing; update(); });   // a click on the picture round it opens the effect
    button.hidden = false;
  }
  calm.addEventListener('change', () => { playing = !calm.matches; update(); });
  watch(near, NEAR); watch(seen, '0px');
}
