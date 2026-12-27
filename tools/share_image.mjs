// Makes site/share.png (1200x630) from the first screen of index.html. Run after tools/build_index.py: node tools/share_image.mjs
// Needs Chrome and the Playwright copy that gdpr-audit installs. Then look at the picture: nothing checks it for you.
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(homedir() + '/.cache/gdpr-audit/node_modules/')('playwright');
const at = path => new URL('../' + path, import.meta.url);
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce', colorScheme: 'light' });
await page.route('http*://**', r => r.abort());
await page.goto(at('index.html').href);
await page.addStyleTag({ content: `
  .pegbar nav, .pegbar .count, .pegbar label, .pegbar form, .pegbar input, .pegbar kbd, .actions, .say, .app-foot, .made-up, .lede p + p { display: none !important; }
  .pegbar .brand { font-size: 24px; } .pegbar .brand img { width: 34px; height: 34px; }
  .hero { min-height: 630px; } .hero > .wrap { padding-block: 24px 0; }
  .title { gap: 26px 56px; } .title h1 { font-size: 104px; }
  .lede { padding-top: 16px; } .lede p { font-size: 27px; line-height: 1.4; color: var(--on-board); }
  .throw span { font-size: 24px; } .room { height: auto; }` });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(400);
await page.screenshot({ path: fileURLToPath(at('site/share.png')) });
await browser.close();
