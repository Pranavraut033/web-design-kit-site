// Manbun on the home page, watched and used in Chrome. cd site && npm run build && npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { noPicture, open, phone } from './chrome.mjs';

const UP = '.meet .name svg:last-of-type g[style*=pointer-events]';   // the whole of Manbun, once it is in front of the letters
const LINES = { generic: /^Purple to blue/, care: /^Only a bakery/ };
const meet = async (options, before) => {
  const page = await open('', options, before);
  await page.evaluate(() => document.querySelector('.meet').scrollIntoView({ behavior: 'instant' }));
  await page.locator('.meet.alive').waitFor();
  return page;
};
const arrived = page => page.locator(UP + ' path[d]').first().waitFor({ state: 'attached', timeout: 20000 });
const says = (page, kind) => page.waitForFunction(line => new RegExp(line).test(document.querySelector('.said').textContent), LINES[kind].source, { timeout: 15000 });
/** How often the drawing changes in so many ms. */
const changes = (page, ms) => page.evaluate(ms => new Promise(done => {
  let n = 0; const o = new MutationObserver(list => { n += list.length; }); o.observe(document.querySelector('.meet .name'), { subtree: true, childList: true, attributes: true });
  setTimeout(() => { o.disconnect(); done(n); }, ms);
}), ms);
/** Where the drawn lines of Manbun are, without the forms that are cut off by a clip. */
const outline = page => page.evaluate(up => {
  const all = [...document.querySelector(up).querySelectorAll('path[fill="#2B1022"], path[stroke="#2B1022"]')].filter(p => !p.closest('[clip-path]') && p.getAttribute('d')).map(p => p.getBoundingClientRect());
  return { left: Math.min(...all.map(b => b.left)), right: Math.max(...all.map(b => b.right)), top: Math.min(...all.map(b => b.top)), bar: document.querySelector('.pegbar').getBoundingClientRect().bottom, sideways: document.documentElement.scrollWidth - innerWidth };
}, UP);

test('it is loaded only when its section comes near, and the heading reads as one text', async () => {
  const page = await open(), loaded = () => page.evaluate(() => performance.getEntriesByType('resource').some(r => /_astro\/manbun.*\.js/.test(r.name)));
  assert.equal(await loaded(), false);
  assert.equal(await page.locator('.ask').isVisible(), false, 'buttons that do nothing yet');
  await page.evaluate(() => document.querySelector('.meet').scrollIntoView({ behavior: 'instant' })); await arrived(page);
  assert.equal(await loaded(), true);
  assert.equal(await page.getByRole('heading', { name: 'Meet Manbun', exact: true, level: 2 }).count(), 1);
  assert.equal(await page.locator('#meet-h').evaluate(h => h.textContent.trim()), 'Meet Manbun');
  assert.deepEqual(page.faults, []);
});

test('it stands on its name on every width: nothing off the screen or under the bar', async () => {
  await Promise.all([320, 390, 768, 1024, 1280, 1920].map(async width => {
    const page = await meet({ viewport: { width, height: width < 500 ? 760 : 900 } }); await arrived(page); await page.locator('[data-show=generic]').click();
    for (let n = 0; n < 24; n++) {
      const at = await outline(page);
      assert.ok(at.left >= 0 && at.right <= width && at.sideways <= 0 && at.top >= at.bar, `${width} ${JSON.stringify(at)}`); await page.waitForTimeout(400);
    }
    assert.deepEqual(page.faults, []);
  }));
});

test('a short screen holds the name, the head, the pressed button and the spoken line at once', async () => {
  await Promise.all([[390, 664], [900, 620], [1280, 720]].map(async ([width, height]) => {
    const page = await meet({ viewport: { width, height } }); await arrived(page);
    const place = await page.evaluate(() => scrollY); await page.locator('[data-show=generic]').click();
    await says(page, 'generic'); const at = await outline(page), words = await page.locator('.said').evaluate(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().bottom; });
    assert.equal(await page.evaluate(() => scrollY), place, 'the button was not in view');
    assert.ok(at.top >= at.bar && words <= height, `${width} ${JSON.stringify({ at, words })}`);
  }));
});

test('nothing of it is drawn before its name is in view', async () => {
  const page = await open('', { viewport: { width: 390, height: 664 } });
  await page.evaluate(() => scrollTo({ top: document.querySelector('.meet .name').getBoundingClientRect().top + scrollY - innerHeight - 20, behavior: 'instant' }));
  await page.locator('.meet.alive').waitFor(); await page.waitForTimeout(1500);
  assert.equal(await page.locator('.meet .name svg path[d]:not([d=""])').evaluateAll(all => all.filter(p => { const b = p.getBoundingClientRect(); return b.width && !p.closest('defs, clipPath, mask'); }).length), 0);
});

test('both buttons work by mouse, finger and keyboard, also in the middle of an act', async () => {
  await Promise.all([{}, phone].map(async options => {
    const page = await meet(options), press = kind => { const b = page.locator(`[data-show=${kind}]`); return options === phone ? b.tap() : b.click(); };
    await press('generic'); await says(page, 'generic');   // while it is still climbing
    await page.waitForTimeout(1500); await page.locator('[data-show=care]').focus(); await page.keyboard.press('Enter');
    assert.equal(await page.locator('.said').textContent(), ''); await says(page, 'care');
    await page.waitForTimeout(700); await page.locator('[data-show=generic]').focus(); await page.keyboard.press('Space'); await says(page, 'generic');
    await page.waitForTimeout(700); await press('care'); await says(page, 'care'); assert.deepEqual(page.faults, []);
  }));
});

test('"Sit still" stops it, also while the page is scrolled, and "Carry on" goes on', async () => {
  const page = await meet(); await page.waitForTimeout(3000);
  await page.getByRole('button', { name: 'Sit still' }).click(); await page.waitForTimeout(6500); assert.equal(await changes(page, 1500), 0);
  const [moved] = await Promise.all([changes(page, 1000), page.mouse.move(400, 500).then(() => page.mouse.wheel(0, 200))]); assert.equal(moved, 0, 'the light moved');
  await page.getByRole('button', { name: 'Carry on' }).click(); await page.waitForTimeout(300); assert.ok(await changes(page, 500) > 50); await arrived(page);
});

test('with reduced motion it simply sits there and a page is judged at once', async () => {
  const page = await meet({ reducedMotion: 'reduce' }); await arrived(page); assert.equal(await page.locator('.quiet').isVisible(), false);
  await page.waitForTimeout(500); assert.equal(await changes(page, 800), 0);
  for (const kind of ['care', 'generic']) { await page.locator(`[data-show=${kind}]`).click(); await says(page, kind); await page.waitForTimeout(300); assert.equal(await changes(page, 500), 0); }
  assert.deepEqual(page.faults, []);
});

test('without scripts and on paper there is a still picture, without WebGL it is all there', async () => {
  const plain = await open('', { javaScriptEnabled: false }), still = plain.locator('.meet .still'); await still.scrollIntoViewIfNeeded();
  assert.ok(await still.isVisible() && !await plain.locator('.ask').isVisible());
  const paper = await open(); await paper.emulateMedia({ media: 'print' }); assert.ok(await paper.locator('.meet .still').isVisible());
  await paper.emulateMedia({ media: 'screen' }); assert.equal(await paper.locator('.meet .still').isVisible(), false);
  const dark = await meet({}, noPicture); await arrived(dark); await dark.locator('[data-show=care]').click(); await says(dark, 'care'); assert.deepEqual(dark.faults, []);
});

test('the generic look: it shuts its eyes until that is over', async () => {
  const page = await open(); await page.locator('.title h1 em').click(); await page.locator('html.generic').waitFor();
  await page.evaluate(() => document.querySelector('.meet').scrollIntoView({ behavior: 'instant' })); await arrived(page);
  /** How far the lids cover the eyes, 0 to 1. */
  const shut = () => page.evaluate(up => Math.min(...[...document.querySelectorAll(`${up} path[fill="#EBB07C"]`)].map(lid => { const eye = lid.parentNode.firstChild.getBoundingClientRect(); return (lid.getBoundingClientRect().bottom - eye.top) / eye.height; })), UP);
  // Shut four looks in a row, so not a blink. A slow computer plays all of it more slowly.
  let times = 0; for (const end = Date.now() + 30000; times < 4 && Date.now() < end; await page.waitForTimeout(500)) times = await shut() > 0.85 ? times + 1 : 0;
  assert.equal(times, 4, 'an eye is open');
  await page.waitForTimeout(2000); assert.ok(await shut() > 0.85, 'it looks again');
  await page.keyboard.press('Escape');
  let looks = false; for (const end = Date.now() + 12000; !looks && Date.now() < end; await page.waitForTimeout(150)) looks = await shut() < 0.7;
  assert.ok(looks, 'it still does not look'); assert.deepEqual(page.faults, []);
});
