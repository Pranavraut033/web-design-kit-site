// Which sheets are shown: the tab chosen, the words typed and the place in the address.
import { arrange, bringSheet, frames, gallery, isTab, landing, sections, SETTLED_MS, sheets, tabs } from './shared.ts';
import { fit } from './frames.ts';
import { search } from './search.ts';

/** The search box, in the top bar of the gallery only. */
export const q = document.querySelector<HTMLInputElement>('#q');
const qStatus = document.getElementById('q-status'), none = document.getElementById('none');
let tab = 'all';

/** Tabs: "all" shows every section, any other shows one. The choice lives in the URL hash. Without a name the tab stays. */
export function show(name?: string, pressed = false): void {
  if (name !== undefined) tab = isTab(name) ? name : 'all';
  tabs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === tab)));
  const { words, found: matches, close } = search(q?.value ?? '');
  let found = 0;
  sheets.forEach(s => { s.hidden = !matches.has(s); });
  document.querySelector('.sheets')?.classList.toggle('flat', words.length > 0);   // matches from all groups side by side
  sections.forEach(s => {
    const shown = s.querySelectorAll('.sheet:not([hidden])').length;
    s.hidden = !shown || (tab !== 'all' && s.dataset.section !== tab);
    if (!s.hidden) found += shown;
  });
  if (q && !found && tab !== 'all' && words.length && pressed) { q.value = ''; return show(undefined, true); }   // a pressed group wins over a search with no match in it
  if (!found && tab !== 'all' && sheets.some(s => !s.hidden)) return show('all');               // typing: the matches are in other groups
  const inUrl = location.hash.slice(1);                                // keep a group named in the address in step with the tab shown
  if (inUrl !== tab && (isTab(inUrl) || pressed)) history.replaceState(null, '', tab === 'all' ? location.pathname : '#' + tab);
  const nothing = none && !none.hidden;
  if (none) none.hidden = found > 0;
  if (qStatus) qStatus.textContent = !words.length || !found ? '' : close ? `Nothing matches exactly. Closest: ${found} for \u201c${words.join(' ')}\u201d`
    : `${found} ${found === 1 ? 'interaction' : 'interactions'} for \u201c${q?.value.trim()}\u201d`;
  frames.forEach(fit);  // frames that loaded while hidden
  arrange();
  if (nothing && found) gallery?.scrollIntoView({ behavior: 'instant' });   // the browser would hold on to the page's end, the only thing that was there
}

// Goes to the place in the address.
function route(first: boolean) {
  const target = location.hash.slice(1), el = landing();
  if (el?.classList.contains('sheet')) { if (q) q.value = ''; show('all'); }   // a linked sheet must not be filtered away
  else if (isTab(target) || first) show(isTab(target) ? target : 'all');
  if (!el) return;
  // A sheet: jump there at once, and again when the page has settled, since a long smooth scroll would load demos that move the layout.
  const jump = () => el.classList.contains('sheet') ? bringSheet(el) : el.scrollIntoView({ behavior: 'instant' });
  const jumpTwice = () => { jump(); setTimeout(jump, SETTLED_MS); };
  if (first) { jump(); addEventListener('load', jumpTwice, { once: true }); }
  else if (el === gallery || el.closest('.sheets, .support, .foot') || (document.querySelector('.sheets')?.getBoundingClientRect().top ?? 0) < 0) jumpTwice();   // to or from anywhere past the first sheet
  else el.scrollIntoView();
}
export function startRoute() {
  route(true);
  addEventListener('hashchange', () => route(false));
}
