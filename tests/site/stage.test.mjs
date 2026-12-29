// The live examples on the home page, used in Chrome. cd site && npm run build && npm test
// Requests to other hosts are blocked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { browser, home, phone } from './chrome.mjs';

// The page inside has loaded and is not one that the visitor left the example for. A busy computer takes longer than any fixed wait.
const ready = (page, slot) => page.waitForFunction(n => {
  const stage = document.querySelectorAll('.stage')[n], frame = [...stage.querySelectorAll('iframe')].find(f => getComputedStyle(f).visibility === 'visible');
  return frame.contentDocument.URL !== 'about:blank' && frame.contentDocument.readyState === 'complete' && stage.querySelector('.again').hidden;
}, slot);
const open = async (options, path = '', slot = 0) => {
  const page = await browser.newPage(options);
  await page.route(u => u.hostname !== '127.0.0.1', r => r.abort());
  await page.goto(home + path);
  await page.locator('.slot').nth(slot).evaluate(x => x.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await ready(page, slot); await page.waitForTimeout(1200);
  return page;
};
const state = (page, slot = 0) => page.evaluate(n => {
  const stage = document.querySelectorAll('.stage')[n], frame = [...stage.querySelectorAll('iframe')].find(f => getComputedStyle(f).visibility === 'visible');
  return { y: Math.round(scrollY), big: stage.matches(':modal'), open: stage.open, side: frame.title.split(', ').pop(), inside: Math.round(frame.contentWindow.scrollY), at: frame.contentWindow.location.pathname, again: !stage.querySelector('.again').hidden };
}, slot);
const desk = { viewport: { width: 1280, height: 800 } };

test('switch, bigger view and back', async () => {
  const page = await open(desk), stage = page.locator('.stage').first(), grow = stage.locator('.grow');
  assert.equal((await state(page)).side, 'with the kit');
  await stage.getByText('Without the kit').click(); await page.waitForTimeout(350);
  assert.equal((await state(page)).side, 'without the kit');
  await page.evaluate(() => document.querySelector('.stage iframe').contentWindow.scrollTo({ top: 300, behavior: 'instant' }));
  const before = await state(page);
  await grow.click(); await page.waitForTimeout(350); assert.ok((await state(page)).big);
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.waitForTimeout(600);
  assert.deepEqual(await state(page), before, 'two quick Escapes come back to the same place, inside and outside');
  const press = () => grow.evaluate(b => b.click());   // Playwright's own click would wait until the animation is over
  await press(); await page.waitForTimeout(350); await press(); await page.waitForTimeout(100); await press(); await page.waitForTimeout(700);
  assert.deepEqual(await state(page), before, 'a second press while it closes changes nothing');
});

test('heading, prompt and the whole live page are on the screen at once, for every example', async () => {
  for (const options of [{ viewport: { width: 1440, height: 900 } }, { viewport: { width: 1280, height: 720 } }, { viewport: { width: 1920, height: 950 } }, phone, { ...phone, viewport: { width: 844, height: 390 } }]) {
    const page = await open(options), { width, height } = options.viewport;
    for (let n = 0; n < 4; n++) {
      const at = await page.evaluate(async n => {
        document.querySelectorAll('.picks input')[n].click(); document.querySelector('#compare-h').scrollIntoView({ behavior: 'instant' });
        const pair = document.querySelectorAll('.pair')[n], slot = pair.querySelector('.slot'), view = pair.querySelector('.stage-view');
        for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 100)); if (/^(none)?$/.test(slot.style.transform) && view.style.getPropertyValue('--fit')) break; }   // it has turned to face the visitor
        const box = e => e.getBoundingClientRect();
        return { bar: box(document.querySelector('.pegbar')).bottom, head: box(document.querySelector('#compare-h')).top, prompt: box(pair.querySelector('q')).bottom, page: box(slot).bottom, turned: slot.style.transform, high: view.offsetHeight, inside: view.querySelector('iframe').offsetWidth, fit: +view.style.getPropertyValue('--fit'), details: box(pair.querySelector('.note')).height };
      }, n);
      assert.ok(at.head >= at.bar && at.prompt < height && at.page <= height && at.high > (height < 480 ? 240 : 370) && at.details > 0, `${width} example ${n + 1} ${JSON.stringify(at)}`);
      assert.ok(width < 1000 ? at.inside < 500 : at.inside >= 1119 && at.fit > 0.75, `${width}: laid out ${at.inside} wide, shown at ${at.fit}`);   // as on a laptop, and large enough to read
    }
    await page.close();
  }
});

test('scrolling past is free, and links inside do not move the page', async () => {
  const page = await open(desk), box = await page.locator('.stage-view').first().boundingBox(), y = (await state(page)).y;
  await page.mouse.move(box.x + box.width / 2, box.y + 300); await page.mouse.wheel(0, 100); await page.waitForTimeout(400);
  const s = await state(page); assert.ok(s.y > y && s.inside === 0);
  await page.frameLocator('.stage iframe >> nth=1').getByRole('link', { name: 'Plants', exact: true }).evaluate(a => a.click()); await page.waitForTimeout(900);
  const after = await state(page); assert.ok(after.y === s.y && after.inside > 0, JSON.stringify([s, after]));
});

test('a finger that swipes past moves the page; after a tap it moves the example', async () => {
  const page = await open(phone), cdp = await page.context().newCDPSession(page), box = await page.locator('.stage-view').first().boundingBox();
  const swipe = async () => { await cdp.send('Input.synthesizeScrollGesture', { x: 195, y: Math.round(box.y + box.height / 2), yDistance: -150, gestureSourceType: 'touch' }); await page.waitForTimeout(300); };
  const a = await state(page); await swipe(); const b = await state(page);
  assert.ok(b.y > a.y && b.inside === 0, JSON.stringify([a, b]));
  await page.touchscreen.tap(60, Math.round(box.y + 60)); await page.waitForTimeout(200); await swipe(); const c = await state(page);
  assert.ok(c.y === b.y && c.inside > 0, JSON.stringify([b, c]));
});

test('an example that was left can be started again', async () => {
  const page = await open(desk, 'how-it-was-built.html', 1);
  const first = await state(page, 1); assert.equal(first.again, false);
  assert.equal(await page.frameLocator('.stage >> nth=1 >> iframe >> nth=2').locator('h1').innerText(), await (await open()).locator('h1').innerText(), 'not the home page of today');
  await page.frameLocator('.stage >> nth=1 >> iframe >> nth=2').locator('a.brand').first().click(); await page.locator('.stage').nth(1).locator('.again').waitFor();
  const left = await state(page, 1); assert.ok(left.again && left.at !== first.at, JSON.stringify(left));
  await page.locator('.stage').nth(1).locator('.again').click(); await ready(page, 1);
  const back = await state(page, 1); assert.ok(!back.again && back.at === first.at, JSON.stringify(back));
});
