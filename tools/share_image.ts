// Makes site/share.png (1200x630) from the first screen of the built home page, with its stage: npm run build in site/, then
// node tools/share_image.ts (with a path behind it, it writes there instead). Then look at the picture: nothing checks it for you.
// Needs Chrome and the Playwright copy that gdpr-audit installs.
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { extname, join } from 'node:path';

interface Route { request(): { url(): string }; fulfill(answer: { path: string }): Promise<void>; abort(): Promise<void> }
const { chromium } = createRequire(homedir() + '/.cache/gdpr-audit/node_modules/')('playwright');
const SITE = join(import.meta.dirname, '../site'), HOME = 'http://site.test/';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce', colorScheme: 'light' });
  // The files come straight from the build, and nothing is asked of any other host.
  await page.route('**', (route: Route) => {
    const url = new URL(route.request().url()), path = url.pathname.replace(/\/$/, '/index');
    return url.origin + '/' === HOME ? route.fulfill({ path: join(SITE, 'dist', extname(path) ? path : path + '.html') }) : route.abort();
  });
  // In place before the stage measures the words, because the pieces hang where the words leave room.
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: `
    .pegbar nav, .actions, .app-foot, .made-up { display: none !important; }
    .pegbar .brand::after { display: none; }
    .pegbar { height: 72px; background: none; } .pegbar .brand { font-size: 32px; gap: 12px; } .pegbar .brand img { width: 42px; height: 42px; }
    .pegbar .wrap, .hero > .wrap { max-width: none; padding-inline: 52px; }
    .title { grid-template-columns: minmax(0, 1fr) 400px; min-height: 558px; } .title h1 { margin-top: 88px; font-size: 104px; }
    .lede { visibility: hidden; width: 470px; height: 100px; margin-top: -170px; }
    .bench { margin-top: 70px; } .throw { gap: 0; } .throw > span { font-size: 22px; white-space: nowrap; } .bench .room { height: auto; }` }))));
  await page.goto(HOME);
  await page.locator('.world.on').waitFor({ timeout: 20000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: process.argv[2] ?? join(SITE, 'share.png') });
} finally { await browser.close(); }
