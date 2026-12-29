// The words on screen, as boxes in units of the screen's height, for the shader that holds the light down there.
import { firstWords } from '../headings.ts';
import { wordsNow } from '../jobs.ts';
import { home, seen, size } from '../page.ts';

const MAX = 10;
/** Middle and half size of each box. */
export const pools = new Float32Array(MAX * 4);
const SPOKEN = '.lede, .throw, .made-up, .compare h2, .compare .picks, .pair > p, .compare .note, .meet h2, .words, .ask, '
  + '.install > .wrap > :first-child, .rig h3, .tour-row > *, .foot';
let spoken: NodeListOf<Element> | undefined;
let count = 0;

function add(left: number, top: number, right: number, bottom: number) {
  const H = size.height;
  if (count >= MAX || right <= left || bottom <= 0 || top >= H) return;
  const at = 4 * count++;
  pools[at] = (left + right) / 2 / H;
  pools[at + 1] = (top + bottom) / 2 / H;
  pools[at + 2] = (right - left) / 2 / H;
  pools[at + 3] = (bottom - top) / 2 / H;
}

export function findWords() {
  if (!home) {                                             // in the gallery words pass everywhere, and the picture is not to change with them
    const half = size.width / size.height / 2;
    pools.set([half, 0.5, half, 0.5]);
    return;
  }
  spoken ??= document.querySelectorAll(SPOKEN);
  pools.fill(0);
  count = 0;
  if (seen.scroll < size.height) {                         // the headline line by line, so the light between the lines stays
    const lines = new Map<number, [left: number, top: number, right: number, bottom: number]>();
    for (const word of firstWords) {
      const b = word.getBoundingClientRect(), row = word.offsetTop, line = lines.get(row);
      if (!line) { lines.set(row, [b.left, b.top, b.right, b.bottom]); continue; }
      line[0] = Math.min(line[0], b.left);
      line[1] = Math.min(line[1], b.top);
      line[2] = Math.max(line[2], b.right);
      line[3] = Math.max(line[3], b.bottom);
    }
    lines.forEach(q => add(q[0], q[1] + 8, q[2] - 8, q[3] - 8));
  }
  for (const e of [...wordsNow(), ...spoken]) {
    const b = e.getBoundingClientRect();
    if (b.width) add(b.left, b.top, b.right, b.bottom);
  }
}
