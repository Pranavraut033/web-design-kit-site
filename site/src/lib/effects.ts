// The large effects on /effects, in this order. To add one: a line here. Its name and size come from scenes/<id>/entry.md, its pictures and its demo from the same folder, its films (wide and tall, each with its first picture) from src/films/.
// Node built-ins only, because src/publish.ts and its test read this file with plain Node.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileAt, TEXTS } from './entries.ts';

/** How it lies on a wide screen: over the full width with the words under or over it, beside the words, or upright beside them. */
export type Shape = 'words-under' | 'words-over' | 'right' | 'left' | 'upright';
interface Line { id: string; shape: Shape; does: string; best: string; alt: string }
const LIST: Line[] = [
  {
    id: 'dust-in-light', shape: 'words-under',
    does: 'Sweep through the light and the dust swirls. Tap the flour for a puff.',
    best: 'a bakery, a workshop or a museum.',
    alt: "Early sun falls through a tall window onto a baker's bench with flour, a rolling pin and a bowl of dough. Dust hangs in the light.",
  },
  {
    id: 'turn-the-object', shape: 'right',
    does: 'Drag the jug, let it spin, try another glaze.',
    best: 'one thing people would pick up in a shop.',
    alt: 'A dark glazed stoneware jug with a handle stands on an oak table.',
  },
  {
    id: 'fall-and-pile', shape: 'left',
    does: 'Stack the blocks, throw them or knock the pile over.',
    best: 'toys, stones, sweets and fruit.',
    alt: 'Painted and plain wooden toy blocks lie in a loose pile on a table in low afternoon sun.',
  },
  {
    id: 'hang-and-swing', shape: 'words-over',
    does: 'Brush along the row, or pull one aside and let go.',
    best: 'a kitchen, a workshop, keys or jewellery.',
    alt: 'A whisk, a ladle, a copper saucepan, a wooden spoon, a skimmer, a small pan and a copper cup hang from an iron rail on a green kitchen wall.',
  },
  {
    id: 'touch-the-water', shape: 'upright',
    does: 'Tap for a ring, or draw a finger through the water.',
    best: 'a garden, a bath house, a hotel or skin care.',
    alt: 'An old granite trough full of clear water, with pebbles on the bottom, rings on the surface and a bronze spout above it.',
  },
  {
    id: 'sun-on-the-wall', shape: 'left',
    does: 'Drag across the wall and the sun moves through the day.',
    best: 'a room to rent, an architect, windows or paint.',
    alt: 'A nearly empty room with one wooden chair. Sun from a window lies across the wall and the floor.',
  },
  {
    id: 'picture-of-grains', shape: 'words-under',
    does: 'Draw through the sand, then let the picture find itself again.',
    best: 'a maker, a museum or a craft with one strong shape.',
    alt: 'Coloured sand in a shallow tray shows a dark jug on a table, in low light from the left.',
  },
  {
    id: 'comes-apart', shape: 'right',
    does: 'Drag to unscrew it. Tap a part to read what it is for.',
    best: 'a tool, a lamp or a pan that can be repaired.',
    alt: 'An old aluminium stovetop coffee maker hangs taken apart over a worn kitchen table: water chamber, funnel, rubber ring, filter plate and upper pot.',
  },
];

export interface Effect extends Line { name: string; size: string }
export const STILLS = ['still-wide.webp', 'still-tall.webp'];

export const EFFECTS: Effect[] = LIST.map(line => {
  const file = (name: string) => name === 'entry.md' ? join(TEXTS, 'scenes', line.id, name) : fileAt(`scenes/${line.id}/${name}`);
  const missing = ['entry.md', 'demo.html', ...STILLS].filter(name => !existsSync(file(name)));
  if (missing.length) throw new Error(`site/src/lib/effects.ts lists ${line.id}, but scenes/${line.id} has no ${missing.join(', ')}`);
  const entry = readFileSync(file('entry.md'), 'utf8');
  const name = entry.match(/^name:\s*(.+?)\s*$/m)?.[1], size = entry.match(/^weight:\s*about ([\d.]+ [KM]B)\b/m)?.[1];
  if (!name || !size) throw new Error(`scenes/${line.id}/entry.md needs a name and a weight that starts with "about" and a number of KB or MB`);
  return { ...line, name, size };
});
if (new Set(EFFECTS.map(e => e.id)).size < EFFECTS.length) throw new Error('site/src/lib/effects.ts lists an effect twice');
