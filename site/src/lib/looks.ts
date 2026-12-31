// The demos on /effects that are made with a library, in this order. They are not counted among the large effects. To add one: a line here, and two pictures in src/looks/.
// Its name comes from looks/<id>/entry.md. The library comes from npm (package.json) and is published with the site, with its licence (src/publish.ts).
// Node built-ins only, because src/publish.ts and its test read this file with plain Node.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, TEXTS } from './entries.ts';

interface Line { id: string; does: string; best: string; alt: string; size: string }   // size: what the browser fetches when it is opened
const LIST: Line[] = [
  {
    id: 'melting-type', size: '170 KB',
    does: 'Hold the letter and it melts. Let go and it sets.',
    best: 'a foundry, a jeweller or a mark with one strong shape.',
    alt: 'A large ampersand of polished, half-molten metal on a dark green ground.',
  },
  {
    id: 'print-dots', size: '280 KB',
    does: 'Drag the loupe over the photo and see the four inks print one after another.',
    best: 'a printer, a newspaper or a poster shop.',
    alt: 'A printed photo of coloured toy blocks. Under a round loupe it falls apart into cyan, yellow and black dots.',
  },
  {
    id: 'steeping-tea', size: '200 KB',
    does: 'Choose the minutes, then stir the water.',
    best: 'tea, dye, ink or perfume.',
    alt: 'Hibiscus red hangs in water and thins out to pale pink.',
  },
];

export interface Look extends Line { name: string }
export const LOOKS: Look[] = LIST.map(line => {
  const file = join(TEXTS, 'looks', line.id, 'entry.md'), name = existsSync(file) && readFileSync(file, 'utf8').match(/^name:\s*(.+?)\s*$/m)?.[1];
  const missing = ['wide', 'tall'].filter(shape => !existsSync(join(ROOT, lookStill(line.id, shape))));
  if (!name || missing.length) throw new Error(`site/src/lib/looks.ts lists ${line.id}, but ${name ? `its ${missing.join(' and ')} picture is missing in site/src/looks` : `looks/${line.id}/entry.md has no name`}`);
  return { ...line, name };
});
export function lookStill(id: string, shape: string) { return `site/src/looks/${id}-${shape}.webp`; }
