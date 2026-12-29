// Makes site/share.png (1200x630) from the first screen of index.html, with its stage. Run after tools/build_index.py: node tools/share_image.mjs
// Needs Chrome and the Playwright copy that gdpr-audit installs. Then look at the picture: nothing checks it for you.
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(homedir() + '/.cache/gdpr-audit/node_modules/')('playwright');
const at = path => new URL('../' + path, import.meta.url);
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce', colorScheme: 'light' });
  await page.route('http*://**', r => r.abort());
  // In place before lamps.js measures the words, because the pieces hang where the words leave room.
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: `
    .pegbar nav, .actions, .say, .app-foot, .made-up, .slate, .lede p + p { display: none !important; }
    .pegbar { height: 72px; background: none; } .pegbar .brand { font-size: 32px; gap: 12px; } .pegbar .brand img { width: 42px; height: 42px; }
    .pegbar .wrap, .hero > .wrap { max-width: none; padding-inline: 52px; }
    .title { grid-template-columns: minmax(0, 1fr) 400px; min-height: 558px; } .title h1 { margin-top: 88px; font-size: 104px; }
    .lede { visibility: hidden; width: 470px; height: 100px; margin-top: -170px; }
    .bench { margin-top: 70px; } .throw { gap: 0; } .throw > span { font-size: 22px; white-space: nowrap; } .bench .room { height: auto; }` }))));
  await page.goto(at('index.html').href);
  await page.locator('.world.on').waitFor({ timeout: 20000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: fileURLToPath(at('site/share.png')) });
} finally { await browser.close(); }
