// The welcome for people from the 8-bit channels (site/src/scripts/welcome.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { open, phone } from './chrome.mjs';

const pictures = page => page.locator('.welcome img').count();

for (const [name, options, seat] of [['wide', {}, '.prompt'], ['phone', phone, 'h1 em .bend:last-child']]) test(`from a profile link, ${name}: the 8-bit Manbun turns into the smooth one and stays, in nobody's way`, async () => {
  const page = await open('?from=instagram&igsh=x', options);
  await page.waitForSelector(`${seat} > .welcome`);
  await page.waitForFunction(() => document.querySelectorAll('.welcome img').length === 1);
  const { shown, clicks, hits } = await page.evaluate(() => {
    const box = document.querySelector('.welcome'), r = box.getBoundingClientRect(), hit = e => { const q = e.getBoundingClientRect(); return q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top; };
    return { shown: box.firstElementChild.naturalWidth > 0 && r.right <= innerWidth, clicks: getComputedStyle(box).pointerEvents, hits: hit(document.querySelector('.lede > p')) };
  });
  assert.deepEqual({ shown, clicks, hits }, { shown: true, clicks: 'none', hits: false });
  assert.deepEqual(page.faults, []);
});

test('everyone else, and anyone who wants less motion, gets the usual page', async () => {
  for (const [path, options] of [['', {}], ['?from=elsewhere', {}], ['?from=youtube', { reducedMotion: 'reduce' }]]) {
    const page = await open(path, options), asked = await page.evaluate(() => performance.getEntriesByType('resource').some(r => /welcome/.test(r.name)));
    assert.equal(await pictures(page), 0, path);
    assert.equal(asked, false, `${path} loads nothing of it`);
    await page.close();
  }
});
