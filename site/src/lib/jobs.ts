// The one list of the kit's skills, in the order marketing-website calls them. Every page and description takes its names and its count from here.
// "Who does what" shows them in steps of up to four.
// Not for the browser: it reads the folders, so that a build stops when the two differ.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './entries.ts';

export interface Job { name: string; does: string; skill: string }   // the short name for a lamp, what it does, its folder in skills/
/** One step of "Who does what" on the home page: skills that belong together. */
export interface Step { title: string; jobs: Job[] }
export const STEPS: Step[] = [
  { title: 'Plan', jobs: [
    { name: 'Lead', does: 'Runs the other skills in order and checks the finished page', skill: 'marketing-website' },
    { name: 'Brief', does: 'Picks two or three sites you like to steer by', skill: 'reference-sites' },
    { name: 'Idea', does: 'Something from the real world, pitched as sketches', skill: 'look-outside' },
    { name: 'Look', does: 'Palette and type from research', skill: 'brand-first-design' },
  ] },
  { title: 'Content', jobs: [
    { name: 'Words', does: 'Headline and section copy', skill: 'page-copy' },
    { name: 'Pictures', does: 'Images, share image, icons', skill: 'site-media' },
    { name: 'Mockups', does: 'Drawn options to choose from before any code', skill: 'design-mockups' },
    { name: 'Forms', does: 'Prices, questions, sign-up and buy buttons', skill: 'conversion-blocks' },
  ] },
  { title: 'Polish', jobs: [
    { name: 'Tidy', does: 'Tokens, components, every state', skill: 'ui-builder' },
    { name: 'Motion', does: 'Interactions from this collection', skill: 'ui-interactions' },
    { name: 'Audit', does: 'Uses the finished page and fixes how it responds', skill: 'auditor' },
    { name: 'Access', does: 'Keyboard, contrast, screen reader', skill: 'a11y-audit' },
  ] },
  { title: 'Reach', jobs: [
    { name: 'Speed', does: 'Loading measured in a browser', skill: 'page-speed' },
    { name: 'Found', does: 'Search and AI answer engines', skill: 'rank-and-cite' },
    { name: 'Counting', does: 'Visits counted with as little data as possible, or not at all', skill: 'privacy-analytics' },
  ] },
  { title: 'Go live', jobs: [
    { name: 'Privacy', does: 'Scan for trackers and cookies', skill: 'gdpr-audit' },
    { name: 'Legal', does: 'Drafts an imprint and a privacy notice for sites run from Germany', skill: 'legal-pages-de' },
    { name: 'Launch', does: 'Host, domain, live checks', skill: 'site-launch' },
  ] },
];
export const JOBS = STEPS.flatMap(s => s.jobs);

const listed = JOBS.map(j => j.skill), folders = readdirSync(join(ROOT, 'skills')).filter(name => existsSync(join(ROOT, 'skills', name, 'SKILL.md')));
const wrong = [
  ...STEPS.filter(s => s.jobs.length > 4).map(s => `"${s.title}" has more than four skills, and the stage has room for four`),
  ...folders.filter(name => !listed.includes(name)).map(name => `skills/${name} is not in the list`),
  ...listed.filter((name, i) => !folders.includes(name) || listed.indexOf(name) !== i).map(name => `${name} is in the list twice or has no skills/${name}/SKILL.md`),
];
if (wrong.length) throw new Error(`site/src/lib/jobs.ts and the folders in skills/ differ: ${wrong.join('; ')}`);
