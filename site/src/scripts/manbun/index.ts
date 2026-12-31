// Brings Manbun into the "Meet Manbun" section of the home page: its word, its buttons, the lamp of the scene and the generic look.
// lamps/index.ts loads this when the section comes near. Everything else in this folder knows nothing of the page.
import { calm, need } from '../shared.ts';
import { TO_KEY } from '../lamps/key.ts';
import { root } from '../lamps/page.ts';
import { openManbun, rest, show, turnGeneric } from './clock.ts';
import type { Kind } from './sheets.ts';

const LINES: Record<Kind, string> = { generic: 'Purple to blue. Any name fits on it, so no name does.', care: 'Only a bakery could use this one. Leave it alone.' };
const section = need('.meet'), said = need('.said', section), quiet = need('.quiet', section), quietName = need('span', quiet);
const page = (kind: Kind) => need<HTMLTemplateElement>(`#page-${kind}`, section).content.firstElementChild ?? section;
const isGeneric = () => root.classList.contains('generic');

openManbun(need('.name', section), {
  pages: { generic: page('generic'), care: page('care') },
  say: kind => { said.textContent = LINES[kind]; },
  /** The key light falls on Manbun as on everything else. The generic look has only a flat light from above. */
  light: () => isGeneric() ? { x: 0, y: -1, warmth: 0, level: 0.6 } : { ...TO_KEY, warmth: 0.35, level: 1 },
});
for (const button of section.querySelectorAll<HTMLElement>('[data-show]')) {
  const kind = button.dataset.show === 'care' ? 'care' : 'generic';
  button.prepend(page(kind).cloneNode(true));   // a small picture of the page tells the two buttons apart
  button.addEventListener('click', () => {
    said.textContent = '';
    show(kind);
  });
}
quiet.addEventListener('click', () => {
  const on = quietName.textContent === 'Sit still';
  quietName.textContent = on ? 'Carry on' : 'Sit still';
  quiet.classList.toggle('resting', on);
  rest(on);
});
const offerQuiet = () => { quiet.hidden = calm.matches; };   // without motion there is nothing to stop
offerQuiet();
calm.addEventListener('change', offerQuiet);
new MutationObserver(() => turnGeneric(isGeneric())).observe(root, { attributeFilter: ['class'] });
turnGeneric(isGeneric());
section.classList.add('alive');
