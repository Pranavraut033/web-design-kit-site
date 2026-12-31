// Makes kit/.github/banner.webp, the picture at the top of the plugin's README: the stage behind the built gallery, the name, and Manbun with
// one look at it. npm run build in site/, then node tools/banner.ts. Then look at the picture: nothing checks it for you.
// Needs Chrome, the Playwright copy that gdpr-audit installs, and cwebp.
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { extname, join } from 'node:path';

interface Route { request(): { url(): string }; fulfill(answer: { path: string }): Promise<void>; abort(): Promise<void> }
const { chromium } = createRequire(homedir() + '/.cache/gdpr-audit/node_modules/')('playwright');
const ROOT = join(import.meta.dirname, '../..'), HOME = 'http://site.test/', OUT = process.argv[2] ?? join(ROOT, 'kit/.github/banner.webp');
const manbun = readFileSync(join(ROOT, 'site/src/pictures/manbun.svg'), 'utf8');
const card = `<div class="banner"><p class="name"><span>Web</span> <span>Design</span><br><span>Kit</span></p><p class="says">Pickiest in the room.</p>${manbun}</div>
<style>
  body > :not(.banner, .world), .world ~ :not(.banner) { visibility: hidden !important; }
  .banner { position: fixed; inset: 0; z-index: 99; overflow: hidden; color: #fff; background: linear-gradient(90deg, rgb(5 13 24 / .3), rgb(5 13 24 / .1) 60%, transparent); }
  .banner p { position: absolute; left: 60px; margin: 0; }
  .banner .name { top: 74px; font-size: 144px; line-height: .87; letter-spacing: -.045em; font-weight: 800; }
  .banner span { display: inline-block; } .banner span:first-of-type { rotate: -3deg; } .banner span:last-of-type { rotate: 5deg; translate: -4px 2px; }
  .banner .says { top: 350px; font-size: 48px; line-height: 1; letter-spacing: -.02em; font-weight: 700; color: var(--color-brass); }
  .banner svg { position: absolute; right: 44px; top: 16px; height: 850px; overflow: visible; }
</style>`;
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 440 }, deviceScaleFactor: 2, reducedMotion: 'reduce', colorScheme: 'dark' });
  // The files come straight from the build, and nothing is asked of any other host.
  await page.route('**', (route: Route) => {
    const url = new URL(route.request().url()), path = url.pathname.replace(/\/$/, '/index');
    return url.origin + '/' === HOME ? route.fulfill({ path: join(ROOT, 'site/dist', extname(path) ? path : path + '.html') }) : route.abort();
  });
  await page.goto(HOME + 'interactions');   // the one stage without the big pieces in the middle
  await page.locator('.world.on').waitFor({ timeout: 20000 });
  await page.evaluate((html: string) => document.body.insertAdjacentHTML('beforeend', html), card);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: OUT + '.png' });
  execFileSync('cwebp', ['-quiet', '-q', '86', OUT + '.png', '-o', OUT]);
} finally { await browser.close(); rmSync(OUT + '.png', { force: true }); }
