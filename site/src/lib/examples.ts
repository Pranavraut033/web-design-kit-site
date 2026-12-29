// The live examples. Each side is the page as it was built; an address ending in / is a folder with an index.html,
// one beginning with / is a page of this site as it is now (src/pages/).
// A page shown here is published too (src/publish.ts), so name every page with its key.
const TEST = 'research/skill-test-2026-12-25/round-2/';
const pair = (without: string, withKit: string) => ({ 'Without the kit': without, 'With the kit': withKit });

export interface Example { label: string; sides: Record<string, string> }
export const EXAMPLES = {
  'plant-shop': { label: 'Plant shop', sides: pair('examples/plant-shop/before/', 'examples/plant-shop/after/') },
  pagewell: { label: 'Book club app', sides: pair(TEST + '1x/', 'examples/pagewell/after/') },
  stackpilot: { label: 'Cloud bill tool', sides: pair(TEST + '2y/', 'examples/stackpilot/after/') },
  evenly: { label: 'Habit tracker', sides: pair(TEST + '3x/', 'examples/evenly/after/') },
  sketches: { label: 'Plant shop', sides: { Sketches: 'research/look-outside-2026-12-26/plant-shop.html', ...pair('examples/plant-shop/before/', 'examples/plant-shop/after/') } },
  'kit-site': { label: "This site's home page", sides: { Before: 'examples/kit-site/before/', 'First version': 'examples/kit-site/after/', Now: '/home-now' } },
} satisfies Record<string, Example>;
export type ExampleKey = keyof typeof EXAMPLES;

const SONNET = 'Both pages were built once by Claude Sonnet 5.6, with the same rules about files and fonts. The one with the kit took three agents, the other took one. The product is made up; any match with a real name is chance. ';

/** The home page's examples. The note is HTML. */
export const COMPARE: { key: ExampleKey; prompt: string; note: string }[] = [
  {
    key: 'plant-shop',
    prompt: 'Make me a website for Windowsill, a small shop that sells houseplants by post. People should find a plant that will live in their home, and order it.',
    note: 'Both pages were built once by Claude Opus 5.6 and are shown as they came out. The shop is made up. Two Claude judges used both without knowing which was which. Both slightly preferred the page with the kit, and both found the other one clearer at first sight. <a href="how-it-was-built#shop-h">How the plant shop was made</a>',
  },
  {
    key: 'pagewell',
    prompt: 'Make me a landing page for Pagewell, an app that helps book clubs pick the next book, vote on it and agree a date to meet. It is free. The button should get people to start a club.',
    note: SONNET + 'One Claude judge used both without knowing which was which, and slightly preferred the page with the kit.',
  },
  {
    key: 'stackpilot',
    prompt: 'Make me a landing page for Stackpilot, a tool that watches your cloud bill and tells developers in Slack which change made it go up. 29 USD a month, 14 day trial. The button should start the trial.',
    note: SONNET + 'One Claude judge used both without knowing which was which, and slightly preferred the page with the kit. The page without it was quicker to understand. Afterwards I only gave the trial button a page to open.',
  },
  {
    key: 'evenly',
    prompt: "Make me the dashboard screen of a habit tracking web app called Evenly: today's habits to tick off, streaks, and how the last month went. Use sample data and make it work.",
    note: SONNET + 'One Claude judge used both without knowing which was which, and slightly preferred the page with the kit. The page without it was quicker to understand. Afterwards I fixed one fault the judge found: on a phone, a swipe that began on a square ticked the habit.',
  },
];
