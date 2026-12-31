// Titles, descriptions and the facts for search engines (JSON-LD) of the full pages.
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { EFFECTS } from './effects.ts';
import { fileAt, ROOT, TEXTS, type Group, type Sheet } from './entries.ts';
import { JOBS } from './jobs.ts';
import { AUTHOR, AUTHOR_GITHUB, AUTHOR_URL, SITE_NAME, SITE_URL, type Path } from './settings.ts';

/** From the session logs, 21 to 29 December 2026. The date stands on the page "How it was built". */
export const AGENTS = 655, DAYS = 9;

/** The day the content last changed, not the day of the build; code in lib/ and scripts/ does not count. It comes from file times, which git does not keep: a new clone shows the day it was made. */
export function lastChanged(): Date {
  const times = [join(TEXTS, 'entries'), fileAt('entries'), ...['pages', 'layouts', 'components'].map(name => join(ROOT, 'site/src', name))].flatMap(folder =>
    readdirSync(folder, { withFileTypes: true, recursive: true }).filter(f => f.isFile() && !f.name.startsWith('.')).map(f => statSync(join(f.parentPath, f.name)).mtimeMs));
  return new Date(times.reduce((a, b) => Math.max(a, b)));
}

export interface Seo { title: string; description: string; url: string; facts: object }

export function seo(path: Path, groups: Group<Sheet>[]): Seo {
  const sheets = groups.flatMap(g => g.items), total = sheets.length, url = SITE_URL + path, changed = lastChanged();
  const day = [changed.getFullYear(), changed.getMonth() + 1, changed.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const base = {
    '@context': 'https://schema.org', inLanguage: 'en', dateModified: day,
    author: { '@type': 'Person', name: AUTHOR, url: AUTHOR_URL, sameAs: [AUTHOR_GITHUB] },
  };
  switch (path) {
    case '': {
      const title = `Stop your agent from making generic UI | ${SITE_NAME}`;
      const description = `${JOBS.length} skills that give a coding agent the work a design team does, from brand to final check. Includes ${total} UI interactions with live demos.`;
      return { title, description, url, facts: [
        // The WebSite block tells Google which site name to show in results.
        { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, alternateName: 'UI Interactions', url: SITE_URL },
        { ...base, '@type': 'WebPage', name: title, description, url },
      ] };
    }
    case 'interactions': {
      const title = `${total} UI interactions with live demos | ${SITE_NAME}`;
      const description = `Try ${total} UI interactions in the browser: buttons, scrolling, gestures, menus and transitions. Each one has a name, when to use it and where it comes from.`;
      return { title, description, url, facts: {
        ...base, '@type': 'CollectionPage', name: title, alternateName: 'UI Interactions', description, url,
        mainEntity: { '@type': 'ItemList', numberOfItems: total, itemListElement: sheets.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.name, url: `${url}#${s.id}` })) },
      } };
    }
    case 'effects': {
      const title = `${EFFECTS.length} large motion effects to try | ${SITE_NAME}`;
      const description = `Try ${EFFECTS.length} large motion effects in the browser: dust in sunlight, falling blocks, swinging pans, water and more. Each one says what it fits and how much it loads.`;
      return { title, description, url, facts: {
        ...base, '@type': 'CollectionPage', name: title, description, url,
        mainEntity: { '@type': 'ItemList', numberOfItems: EFFECTS.length, itemListElement: EFFECTS.map((e, i) => ({ '@type': 'ListItem', position: i + 1, name: e.name, url: `${url}#${e.id}` })) },
      } };
    }
    case 'about': {
      const title = `About ${SITE_NAME} | ${AUTHOR}`;
      const description = `Why coding agents make generic UI, what each skill in ${SITE_NAME} does about it, and where the ${total} UI interactions come from.`;
      return { title, description, url, facts: { ...base, '@type': 'AboutPage', name: title, description, url } };
    }
    case 'how-it-was-built': {
      const title = `How ${SITE_NAME} was built with a team of agents | ${AUTHOR}`;
      const description = `${total} interactions, ${AGENTS} agents and ${DAYS} days: how each demo is made, what went wrong, and how the kit was tested.`;
      return { title, description, url, facts: { ...base, '@type': 'Article', headline: `How ${SITE_NAME} was built`, description, url } };
    }
  }
}
