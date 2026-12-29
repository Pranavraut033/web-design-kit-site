// The row of groups. It is wider than most windows. The arrows are for the mouse; Tab and swiping reach every group without them.
import { bar, calm, finderEl, gallery, tabs } from './shared.ts';
import { show } from './gallery.ts';

const SIDES = [{ side: 'l', way: -0.7, path: 'M10 3 5 8l5 5' }, { side: 'r', way: 0.7, path: 'M6 3l5 5-5 5' }];   // way: share of the row that one press moves
const ROOM_PX = 100;   // kept free beside a group reached with Tab, so that the next one shows

export function startTabRow() {
  const row = document.querySelector<HTMLElement>('.tabs .wrap'), box = row?.parentElement;
  if (!row || !box) return;
  const slide = (left: number) => row.scrollBy({ left, behavior: calm.matches ? 'instant' : 'smooth' });
  const edges = () => {
    box.classList.toggle('more-l', row.scrollLeft > 4);
    box.classList.toggle('more-r', row.scrollLeft + row.clientWidth < row.scrollWidth - 4);
  };
  SIDES.forEach(({ side, way, path }) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'move ' + side; b.tabIndex = -1; b.setAttribute('aria-hidden', 'true');
    b.innerHTML = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
    b.addEventListener('click', () => slide(way * row.clientWidth));
    row.after(b);
  });
  row.addEventListener('scroll', edges, { passive: true });
  row.addEventListener('focusin', e => {
    if (!(e.target instanceof Element)) return;
    const a = e.target.getBoundingClientRect(), w = row.getBoundingClientRect();
    if (a.left < w.left + ROOM_PX) slide(a.left - w.left - ROOM_PX); else if (a.right > w.right - ROOM_PX) slide(a.right - w.right + ROOM_PX);
  });
  new ResizeObserver(edges).observe(row);
  edges();
  tabs.forEach(b => b.addEventListener('click', () => {
    show(b.dataset.tab, true);
    if (finderEl && finderEl.getBoundingClientRect().top <= bar.offsetHeight) gallery?.scrollIntoView({ behavior: 'instant' });
  }));
}
