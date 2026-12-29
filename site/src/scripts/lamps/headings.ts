// Big headings ride a wave, word by word.
// Not the one Manbun works on: its letters are the ground there.
// The words stay one text for a screen reader. The headline has its spans in the template, so it does not wrap anew.
import { home, size } from './page.ts';

interface Bent { heading: HTMLElement; words: HTMLElement[] }

const HEADINGS = ['.title h1', '.galleryhead', '#compare-h', '#library-h', '#install-h', '.rig h3'];
const bent: Bent[] = [];
/** The words of the first heading: the headline, or in the gallery the one over it. */
export let firstWords: HTMLElement[] = [];

export function splitHeadings() {
  for (const selector of HEADINGS) {
    const heading = document.querySelector<HTMLElement>(selector);
    if (!heading) continue;
    if (heading !== home?.headline) {
      heading.classList.add('shade');
      heading.replaceChildren(...heading.textContent.trim().split(/\s+/).flatMap((word, i) =>
        [i ? ' ' : '', Object.assign(document.createElement('span'), { className: 'bend', textContent: word })]));
    }
    const words = [...heading.querySelectorAll<HTMLElement>('.bend')];
    words.forEach((word, i) => word.style.setProperty('--late', i * 0.13 + 's'));
    bent.push({ heading, words });
  }
  firstWords = bent[0].words;
}

export function bendHeadings() {
  for (const { heading, words } of bent) {
    const fontSize = parseFloat(getComputedStyle(heading).fontSize), long = fontSize * 6.2, high = fontSize * (size.width < 360 ? 0.05 : 0.13);   // there a word may have a line to itself, and must not hang into the next
    const places = words.map(word => [word.offsetLeft + word.offsetWidth / 2, word.offsetTop]);
    words.forEach((word, i) => {
      const [x, y] = places[i], a = x / long * Math.PI * 2 + y / fontSize * 0.55;
      const lift = (high * Math.sin(a)).toFixed(1), turn = (Math.atan(high * Math.cos(a) * 6.283 / long) * 57.3).toFixed(2);
      word.style.transform = `translateY(${lift}px) rotate(${turn}deg)`;
    });
  }
}
