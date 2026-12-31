// The end of every page: nothing below the footer, and the way back up. cd site && npm run build && npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { open, phone } from './chrome.mjs';

const end = page => page.evaluate(async () => { for (let i = 0; i < 4; i++) { scrollTo({ top: 1e9, behavior: 'instant' }); await new Promise(r => setTimeout(r, 400)); } });
const seen = page => page.locator('.to-top').evaluate(b => b.checkVisibility({ visibilityProperty: true, opacityProperty: true }));

for (const [name, options] of Object.entries({ wide: { viewport: { width: 2000, height: 800 } }, laptop: { viewport: { width: 1440, height: 900 } }, phone }))
  test(`the page ends with its footer, and "Back to top" leads up: ${name}`, async () => {
    for (const path of ['', 'interactions', 'effects', 'about', 'how-it-was-built', 'privacy']) {
      const page = await open(path, options);
      assert.equal(await seen(page), false, `${path}: not on the first screen`);
      await end(page);
      const at = await page.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(), b = r('.to-top'); return { below: document.documentElement.scrollHeight - scrollY - r('#foot').bottom, in: b.top >= 0 && b.bottom <= innerHeight && b.right <= innerWidth && b.right > innerWidth - 40, over: [...document.querySelectorAll('#foot p, #foot a, #support a')].some(x => { const f = x.getBoundingClientRect(); return f.left < b.right && f.right > b.left && f.top < b.bottom && f.bottom > b.top; }) }; });
      assert.ok(at.below <= 64, `${path}: ${at.below} px under the footer`); assert.ok(at.in && !at.over && await seen(page), path + JSON.stringify(at));
      await page.locator('.to-top').click();
      await page.waitForFunction(() => scrollY === 0, null, { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(400); assert.equal(await page.evaluate(() => scrollY), 0, path); assert.deepEqual(page.faults, []);
      await page.close();
    }
  });

test('"Back to top" makes room for "Who does what"', async () => {
  const page = await open('', { viewport: { width: 1440, height: 900 } });
  const to = q => page.evaluate(q => { const r = document.querySelector(q).getBoundingClientRect(); scrollTo({ top: scrollY + r.top + r.height / 2 - innerHeight / 2, behavior: 'instant' }); }, q);
  await to('.jobs'); await page.waitForTimeout(800); assert.equal(await seen(page), false);
  await to('#support'); await page.waitForTimeout(800); assert.equal(await seen(page), true);
});
