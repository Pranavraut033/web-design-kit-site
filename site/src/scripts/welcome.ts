// A welcome for people who come from the 8-bit channels: Manbun drops onto the install prompt, on a phone
// onto the full stop of the headline, looking as it does there, and after a second is drawn anew, line by line, as on this site. site.ts loads this for their links only.
import '../styles/welcome.css';
import pixels from '../pictures/manbun-8bit.png?url';
import smooth from '../pictures/manbun.svg?url';
import { need } from './shared.ts';

const STEP_MS = 1000 / 12, SHOWN_MS = 1000, DROP = 4, LINES = 11;   // the pixel world moves 12 times a second

export async function welcome() {
  const seat = need(matchMedia('(min-width: 441px)').matches ? '.prompt:has(#hero-prompt)' : '.title h1 em .bend:last-child'), box = document.createElement('div');
  const [now, before] = [smooth, pixels].map(src => Object.assign(new Image(), { src, alt: '' }));
  box.className = 'welcome';
  box.setAttribute('aria-hidden', 'true');
  box.append(now, before);
  await Promise.all([now.decode(), before.decode()]);
  seat.append(box);
  box.animate({ translate: ['0 -48px', '0 0'], opacity: [0, 1, 1] }, { duration: DROP * STEP_MS, easing: `steps(${DROP})` });
  const redraw = { delay: SHOWN_MS, duration: LINES * STEP_MS, easing: `steps(${LINES})`, fill: 'both' } as const;
  now.animate({ clipPath: ['inset(0 0 100%)', 'inset(0 0 0)'] }, redraw);
  before.animate({ clipPath: ['inset(0 0 0)', 'inset(100% 0 0)'] }, redraw).onfinish = () => before.remove();
}
