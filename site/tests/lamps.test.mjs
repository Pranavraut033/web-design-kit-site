// The stage at rest, its light, and what each step of "Who does what" shows. cd site && npm run build && npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { noPicture, open, phone } from './chrome.mjs';
import { GALLERY, overlaps, counted, tour, toJobs, slideTo, at, count } from './shared.mjs';

// Not on GitHub: its machines are at times too slow for the full picture, and then the coarser one is right.
test('a screen of 30 pictures a second keeps the full picture', { skip: !!process.env.CI && 'needs a graphics card' }, async () => {
  const page = await open('', {}, () => { const ask = window.requestAnimationFrame.bind(window); let n = 0; const queue = []; const tick = () => { if (++n % 2) queue.splice(0).forEach(f => f(performance.now())); ask(tick); }; ask(tick); window.requestAnimationFrame = f => queue.push(f); });
  const size = () => page.evaluate(() => document.querySelector('#world').width);
  await page.mouse.move(3, 400);
  for (let i = 0; i < 260; i++) { await page.mouse.wheel(0, 30); await page.waitForTimeout(30); }
  assert.equal(await size(), 1152);
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForTimeout(400);
  await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.mouse.wheel(0, 700); await page.waitForTimeout(900);
  assert.deepEqual(page.faults, []);
});

test('the light is hidden, every card has the same shadow away from it, and controls are flat', async () => {
  for (const [path, options] of [[GALLERY, {}], ['', {}], ['', { colorScheme: 'light' }], ['', phone], [GALLERY, {}, noPicture]]) {
    const page = await open(path, options);
    const [cards, flat] = await page.evaluate(() => [[...document.querySelectorAll('.sheet, .app, .compare .stage')].map(e => getComputedStyle(e).boxShadow), [...document.querySelectorAll('.btn, .tabs button, .picks label, .flip label, .grow, .app button, .pill')].filter(e => { const s = getComputedStyle(e); return s.boxShadow !== 'none' || s.backgroundImage !== 'none'; }).map(e => e.className || e.textContent)]);
    assert.equal(new Set(cards).size, 1); const [x, y] = cards[0].match(/-?[\d.]+px/g).map(parseFloat); assert.ok(x > 0 && y > 0, cards[0]);
    assert.deepEqual(flat, []); assert.equal(await page.locator('.key').count(), 0); assert.deepEqual(page.faults, []);
  }
});

test('some seconds after the last input nothing is drawn, the lamps swing again on the next one, and the gallery stays one still picture', async () => {
  for (const [path, options] of [['', {}], ['', phone], [GALLERY, {}]]) {
    const page = await open(path, options, counted), count = () => page.evaluate(() => [pictures, calls]);
    await page.waitForTimeout(18000); const before = await count(); await page.waitForTimeout(2000);
    assert.deepEqual(await count(), before, `${path || 'home'} still draws`); assert.ok(before[0] > 5);
    await page.evaluate(() => scrollBy({ top: 40, behavior: 'instant' })); await page.waitForTimeout(1500); const after = await count();
    if (path) assert.ok(after[0] <= before[0] + 1, `the gallery was drawn again: ${after} ${before}`); /* one: a slow machine tries the full size once more */ else assert.ok(after[0] > before[0] + 10, `${after} ${before}`);   // a movement, not one new picture; a slow machine draws about 17 a second
  }
});

// One size after the other: four stages at once starve each other on a machine without a graphics card.
for (const options of [{}, phone, { ...phone, viewport: { width: 740, height: 360 } }, { viewport: { width: 1920, height: 950 } }]) {
  test(`titles meet nobody, the page being built is all on the screen, and it grows and shrinks with the steps: ${options.viewport ? Object.values(options.viewport).join('x') : 'desktop'}`, async () => {
    const page = await open('', options), all = await count(page), low = options.viewport?.height < 500, built = () => page.evaluate(() => [...document.querySelector('.building').classList].sort().join(' ')), first = [], over = () => page.waitForFunction(() => document.querySelector('.rig .here ul li:last-child.now'), null, { timeout: 12000 });
    for (let i = 0; i < all; i++) {
      await slideTo(page, i); await at(page, i); await over(); first.push(await built());
      const { names } = await tour(page), { wide, high, boxes } = await page.evaluate(() => ({ wide: innerWidth, high: innerHeight, boxes: ['.building .front', '.rig .here ul', '.rig .here .name', '.tour-row input', '.tour-row button'].map(q => { const e = document.querySelector(q), r = e.getBoundingClientRect(); return { id: q, x: r.left, y: r.top, r: r.right, b: r.bottom }; }).filter(b => b.b > b.y) }));
      assert.equal(boxes.length, 5); const size = `${wide}x${high} ${i}`; assert.deepEqual(overlaps(names.map(n => ({ ...n, y: n.y + (n.b - n.y) * 0.2, b: n.b - (n.b - n.y) * 0.2 }))), [], size); assert.deepEqual(overlaps(boxes), [], size);
      assert.ok(boxes.every(b => b.x >= 0 && b.r <= wide && b.y >= 40 && b.b <= high), size + JSON.stringify(boxes)); assert.ok(await page.evaluate(() => document.querySelector('.building').offsetWidth) > 250, size + ' is too small to see what changes');
    }
    assert.equal(new Set(first).size, all, 'every step changes the page');
    for (const i of [all - 2, 0]) { await slideTo(page, i); await at(page, i); await over(); assert.equal(await built(), first[i], 'the same on the way back'); }
    assert.deepEqual(page.faults, []);
  });
}

test('"Who does what" draws nothing while nobody touches it', async () => {
  const page = await open('', {}, counted), pictures = () => page.evaluate(() => window.pictures); await slideTo(page, 2); await at(page, 2);
  await page.waitForTimeout(16000); const rest = await pictures(); await page.waitForTimeout(1500); assert.equal(await pictures(), rest); await at(page, 2);
  await page.mouse.wheel(0, 100); await page.waitForTimeout(600); assert.ok(await pictures() > rest + 10);
});

for (const [name, options, before] of [['reduced motion', { reducedMotion: 'reduce' }], ['high contrast', { forcedColors: 'active' }], ['no WebGL', {}, noPicture], ['no JavaScript', { javaScriptEnabled: false }]]) {
  test(`all jobs can be read at once: ${name}`, async () => {
    for (const size of [{}, phone]) {
      const page = await open('', { ...options, ...size }, before), wide = page.viewportSize().width;
      const items = page.locator('.rig ul li > *, .rig ol > li > :first-child'); assert.equal(await items.count(), 2 * 18 + 5);
      const all = await items.evaluateAll(es => es.map(e => { const r = e.getBoundingClientRect(); let o = 1; for (let x = e; x; x = x.parentElement) o *= getComputedStyle(x).opacity; return { x: r.left, y: r.top, r: r.right, b: r.bottom, id: e.textContent, o }; }));
      assert.deepEqual(overlaps(all), []); assert.ok(all.every(a => a.o === 1 && a.x >= 0 && a.r <= wide && a.b > a.y), JSON.stringify(all.find(a => a.o !== 1 || a.r > wide)));
      assert.deepEqual(page.faults, []);
    }
  });
}

test('with reduced motion the jobs are a list without a long empty way, and without it the section is back at the same step', async () => {
  const page = await open(); await toJobs(page); await at(page, 0); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForTimeout(600);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.rig .name')].filter(e => e.style.transform).length), 0);
  assert.ok(await page.evaluate(() => document.querySelector('.jobs').offsetHeight - document.querySelector('.rig ol').offsetHeight < 120)); assert.equal(await page.locator('.building').isVisible(), false);
  assert.equal(await page.locator('.rig .name:enabled').count(), 0, 'a button that does nothing');
  await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.waitForTimeout(400); await slideTo(page, 3); await at(page, 3);
});
