// Reads the interactions: their texts (entries/*/entry.md) and the group order (master-list.md) from the plugin in kit/, the demos,
// the search words and the brand colours from this repository.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { reader, type Entry, type Group } from '../../../kit/scripts/entries.ts';

export type { Group };

const LIBRARY = 'kit/skills/ui-interactions/library';
const isRepo = (folder: string) => existsSync(join(folder, LIBRARY, 'master-list.md')) && existsSync(join(folder, 'demos/entries'));

// Astro bundles this file into its output folder, which can be anywhere, so the working folder is the second place to start from.
function findRepo(): string {
  for (const start of [import.meta.dirname, process.cwd()]) {
    for (let folder = start; folder; folder = dirname(folder)) {
      if (isRepo(folder)) return folder;
      if (folder === dirname(folder)) break;
    }
  }
  throw new Error('demos/entries/ and the plugin in kit/ not found: run this inside the repository, after git submodule update --init');
}
export const ROOT = findRepo();
/** The plugin, pinned to one commit. */
export const KIT = join(ROOT, 'kit');
/** The text of every entry, scene and look, in the plugin. */
export const TEXTS = join(ROOT, LIBRARY);
/** Where the file with this published address lies. What is in demos/ goes online without that folder's name. */
export const fileAt = (address: string) => join(ROOT, /^(entries|scenes|looks|fonts|vendor|examples)(\/|$)/.test(address) ? 'demos' : '', address);
// Git on Windows can check files out with \r\n, which the patterns below do not know.
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8').replaceAll('\r\n', '\n');

export const { readEntry, inGroups } = reader(TEXTS);

/** The interactions that have this file, in order. */
export const entryIds = (file: 'entry.md' | 'demo.html') => {
  const folder = file === 'entry.md' ? join(TEXTS, 'entries') : fileAt('entries');
  return readdirSync(folder).filter(id => existsSync(join(folder, id, file))).sort();
};

export interface Sheet extends Entry { number: number; group: string; words: string; demoChanged: number; demoHeight?: number; focusable: boolean }

// Whether a demo holds anything to focus. The frame of one that does not would be an invisible Tab stop.
const FOCUSABLE = /<(button|a |input|select|textarea|summary|md-)|tabindex|tabIndex|contenteditable|createElement\(.button/;

/** What the gallery shows: every entry with a demo, numbered in the order of the groups. */
export function gallery(): Group<Sheet>[] {
  const words: Record<string, string> = JSON.parse(read('site/tools/search-words.json'));   // entry id: words people type for it
  const heights: Record<string, number> = JSON.parse(read('site/src/lib/demo-heights.json'));   // px, measured by site/tests/demo-heights.test.mjs. One that is missing gets its height once it is loaded
  const withDemo = new Set(entryIds('demo.html'));
  const entries = entryIds('entry.md').filter(id => withDemo.has(id)).flatMap(id => {
    try { return [readEntry(id)]; } catch (error) { console.warn(`skipped ${id}: ${error}`); return []; }
  });
  let number = 0;
  return inGroups(entries).map(({ title, items }) => ({
    title,
    items: items.map(entry => {
      const demo = `demos/entries/${entry.id}/demo.html`;
      return { ...entry, number: ++number, group: title, words: words[entry.id] ?? '', demoChanged: Math.floor(statSync(join(ROOT, demo)).mtimeMs / 1000), demoHeight: heights[entry.id], focusable: FOCUSABLE.test(read(demo)) };
    }),
  }));
}

/** A sheet that lib/settings.ts names. */
export function sheetCalled(id: string, sheets: Sheet[]): Sheet {
  const sheet = sheets.find(s => s.id === id);
  if (!sheet) throw new Error(`There is no interaction called ${id} (named in lib/settings.ts)`);
  return sheet;
}

/** The part of an address that names a group: "Lists and layout" is #lists-and-layout. */
export const slug = (title: string) => title.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');

// Brand colours for the origin badges: name, then its colour and the page it was read on. A name without one gets a neutral badge.
const BRANDS: Record<string, [string, string]> = JSON.parse(read('site/tools/brand-colours.json'));

/** A brand's colour, and white on it if that is readable (4.5:1), else near-black. */
export function brandColours(name: string): { colour: string; ink: string } | undefined {
  const colour = BRANDS[name]?.[0];
  if (!colour) return undefined;
  const [r, g, b] = [1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16) / 255).map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return { colour, ink: 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) >= 4.5 ? '#fff' : '#111' };
}

/** Places that were on the home page until 28 December 2026. Links to them are sent on to the gallery, so the home page must not use these ids. */
export const movedIds = (groups: Group<Sheet>[]) => [...groups.flatMap(g => g.items.map(s => s.id)), ...groups.map(g => slug(g.title)), 'eggs', 'gallery'];
