// Reads the interactions from the repository: entries/*/entry.md, the group order in research/master-list.md, the search words and
// the brand colours. Node built-ins and removable types only, because tools/build_skill.ts imports this file with plain Node.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

const isRepo = (folder: string) => existsSync(join(folder, 'research/master-list.md')) && existsSync(join(folder, 'entries'));

// Astro bundles this file into its output folder, which can be anywhere, so the working folder is the second place to start from.
function findRepo(): string {
  for (const start of [import.meta.dirname, process.cwd()]) {
    for (let folder = start; folder; folder = dirname(folder)) {
      if (isRepo(folder)) return folder;
      if (folder === dirname(folder)) break;
    }
  }
  throw new Error('entries/ and research/master-list.md not found: run this inside the repository');
}
export const ROOT = findRepo();
// Git on Windows can check files out with \r\n, which the patterns below do not know.
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8').replaceAll('\r\n', '\n');

interface Starter { label: string; name: string; url: string }
export interface Entry {
  id: string; name: string; also: string; component: string; behaviour: string; driver: string; platform: string; tier: string;
  what: string; use: string; avoid: string; first: Starter[]; sources: string[]; origins: string[];
}

const SHORT = 70;   // a first sentence shorter than this does not explain an interaction, so the card adds the next
const STARTED = [['originated', 'Originally from'], ['popularised', 'Made popular by']];   // entry.md key and its badge label

// Who documents an interaction, read from its source links. The first match wins.
const ORIGINS = [
  ['m3.material.io', 'Material 3'], ['m2.material.io', 'Material 2'], ['material.io', 'Material'],
  ['material-components', 'Material 3'], ['developer.android.com', 'Android'],
  ['developer.apple.com', 'Apple'], ['support.apple.com', 'Apple'],
  ['fluent2.microsoft.design', 'Microsoft Fluent'], ['learn.microsoft.com', 'Microsoft'],
  ['developer.mozilla.org', 'Web platform'], ['web.dev', 'Web platform'], ['w3.org', 'Web platform'],
  ['developer.chrome.com', 'Web platform'], ['nngroup.com', 'Nielsen Norman Group'],
];
const originsOf = (sources: string[]) => [...new Set(sources.flatMap(url => ORIGINS.find(([part]) => url.includes(part))?.[1] ?? []))];

const oneLine = (text: string) => text.trim().split(/\s+/).join(' ');

/** One entry.md. Throws when it is only half written. */
export function readEntry(id: string): Entry {
  const text = read(`entries/${id}/entry.md`);
  const field = (key: string) => text.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'))?.[1].trim() ?? '';
  // The whole text under one "## " heading, on one line.
  const section = (title: string) => oneLine(text.match(new RegExp(`^## ${title}\\n+([\\s\\S]*?)(?=\\n## |(?![\\s\\S]))`, 'm'))?.[1] ?? '');

  const underFirstHeading = text.split('\n## ')[1]?.replace(/^.*\n/, '').trim();
  if (!underFirstHeading) throw new Error(`entries/${id}/entry.md has no text under its first heading`);
  const sentences = underFirstHeading.split('\n\n')[0].replaceAll('\n', ' ').split(/(?<=[.!?])\s+/);
  let what = sentences.shift() ?? '';
  while (what.length < SHORT && sentences.length) what += ' ' + sentences.shift();

  const sources = field('sources').split(/,\s+(?=https:\/\/)/).filter(url => url.startsWith('https://'));
  const first = STARTED.flatMap(([key, label]) => {
    const value = field(key), cut = value.indexOf('=');
    return cut < 0 ? [] : [{ label, name: value.slice(0, cut), url: value.slice(cut + 1) }];
  });
  return {
    id, first, sources, what, name: field('name'), also: field('also_called'), component: field('component'), behaviour: field('behaviour'),
    driver: field('driver'), platform: field('platform'), tier: field('tier'), origins: originsOf(sources),
    use: section('When to use'), avoid: section('When not to use'),
  };
}

/** The folders under entries/ that hold this file, in order. */
export const entryIds = (file: 'entry.md' | 'demo.html') =>
  readdirSync(join(ROOT, 'entries')).filter(id => existsSync(join(ROOT, 'entries', id, file))).sort();

export interface Group<T> { title: string; items: T[] }

/** Puts entries into the groups and the order of the master list's headings. Those it does not name come last, under "More". */
export function inGroups<T extends { id: string }>(entries: T[]): Group<T>[] {
  const left = new Map(entries.map(e => [e.id, e])), groups: Group<T>[] = [];
  for (const line of read('research/master-list.md').split('\n')) {
    if (line.startsWith('## ')) { groups.push({ title: line.slice(3).trim(), items: [] }); continue; }
    const entry = left.get(line.match(/^\| ([a-z0-9-]+) \| /)?.[1] ?? '');
    if (entry && groups.length) { groups[groups.length - 1].items.push(entry); left.delete(entry.id); }
  }
  groups.push({ title: 'More', items: [...left.values()] });
  return groups.filter(g => g.items.length);
}

export interface Sheet extends Entry { number: number; group: string; words: string; demoChanged: number; demoHeight?: number; focusable: boolean }

// Whether a demo holds anything to focus. The frame of one that does not would be an invisible Tab stop.
const FOCUSABLE = /<(button|a |input|select|textarea|summary|md-)|tabindex|tabIndex|contenteditable|createElement\(.button/;

/** What the gallery shows: every entry with a demo, numbered in the order of the groups. */
export function gallery(): Group<Sheet>[] {
  const words: Record<string, string> = JSON.parse(read('tools/search-words.json'));   // entry id: words people type for it
  const heights: Record<string, number> = JSON.parse(read('site/src/lib/demo-heights.json'));   // px, measured by tests/site/demo-heights.test.mjs. One that is missing gets its height once it is loaded
  const withDemo = new Set(entryIds('demo.html'));
  const entries = entryIds('entry.md').filter(id => withDemo.has(id)).flatMap(id => {
    try { return [readEntry(id)]; } catch (error) { console.warn(`skipped ${id}: ${error}`); return []; }
  });
  let number = 0;
  return inGroups(entries).map(({ title, items }) => ({
    title,
    items: items.map(entry => {
      const demo = `entries/${entry.id}/demo.html`;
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
const BRANDS: Record<string, [string, string]> = JSON.parse(read('tools/brand-colours.json'));

/** A brand's colour, and white on it if that is readable (4.5:1), else near-black. */
export function brandColours(name: string): { colour: string; ink: string } | undefined {
  const colour = BRANDS[name]?.[0];
  if (!colour) return undefined;
  const [r, g, b] = [1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16) / 255).map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return { colour, ink: 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) >= 4.5 ? '#fff' : '#111' };
}

/** Places that were on the home page until 28 December 2026. Links to them are sent on to the gallery, so the home page must not use these ids. */
export const movedIds = (groups: Group<Sheet>[]) => [...groups.flatMap(g => g.items.map(s => s.id)), ...groups.map(g => slug(g.title)), 'eggs', 'gallery'];
