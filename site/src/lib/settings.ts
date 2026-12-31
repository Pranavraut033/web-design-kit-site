// The owner's settings: names, addresses and what the pages are called.
export const AUTHOR = 'Pranav Raut';
export const AUTHOR_URL = 'https://www.pranavraut.dev/';
export const AUTHOR_GITHUB = 'https://github.com/Pranavraut033';
export const SITE_NAME = 'Web Design Kit';   // the gallery inside it is called "UI Interactions"
export const SITE_URL = 'https://webdesignkit.pranavraut.dev/';
export const SUPPORT = { 'Sponsor on GitHub': 'https://github.com/sponsors/Pranavraut033', 'Support on Ko-fi': 'https://ko-fi.com/pranavraut' };
export const KIT_REPO = 'Pranavraut033/web-design-kit';
export const KIT_URL = `https://github.com/${KIT_REPO}`;
export const DEMOS_URL = 'https://github.com/Pranavraut033/web-design-kit-site/tree/main/demos';   // the code of the demos, in the repository of this website

export const PAGES = { interactions: 'Interactions', effects: 'Effects', about: 'About', 'how-it-was-built': 'How it was built' };   // the menu, the same on every page, in this order
export type Path = '' | keyof typeof PAGES;   // '' is the home page
export const LEGAL_PAGES = ['privacy', 'datenschutz', 'imprint', 'impressum'];

export const HOME_SHEETS = ['lanyard-badge', 'reactive-mascot', 'hold-to-confirm', 'jelly-toggle'];   // on the home page: one to drag, one that watches the pointer, one to hold, one to tap
export const SAMPLE_SHEET = 'swipe-actions';   // on the About page: it has a badge, a source link and a demo that reads at once

export const GOOGLE_FILE = 'google658aa5d76adc1c75';   // Search Console ownership file; must stay online
export const COUNTER_TOKEN = '5ded706c02b84825b2edd5e02b144238';   // Cloudflare Web Analytics site token (public, from its code snippet)
