// The gallery, and its sheets on the home page, used in Chrome. cd site && npm run build && npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { noPicture, open, phone } from './chrome.mjs';
import { GALLERY, lying, overlaps } from './shared.mjs';

for (const [width, options] of [[390, phone], [1280, {}], [1920, { viewport: { width: 1920, height: 1080 } }]]) {
  test(`no sheet lies on another and nothing sticks out sideways: ${width}`, async () => {
    const page = await open(GALLERY, options), all = await lying(page);
    assert.ok(all.length > 200); assert.deepEqual(overlaps(all), []);
    assert.ok(all.every(s => s.x >= 0 && s.r <= width), 'a sheet sticks out');
    assert.equal(await page.evaluate(() => { scrollTo(500, 0); return scrollX; }), 0);
    await page.locator('.tabs button[data-tab=scroll]').click(); await page.waitForTimeout(600);
    assert.deepEqual(overlaps(await lying(page)), []);
    await page.fill('#q', 'swipe'); await page.waitForTimeout(600);
    assert.deepEqual(overlaps(await lying(page)), [], 'a sheet that does not match is still there'); assert.deepEqual(page.faults, []);
    const first = await open('', options), four = await lying(first);
    assert.equal(four.length, 4); assert.deepEqual(overlaps(four), []); assert.ok(four.every(s => s.x >= 0 && s.r <= width), 'a sheet on the home page sticks out');
    assert.equal(await first.evaluate(() => { scrollTo(500, 0); return scrollX; }), 0); assert.deepEqual(first.faults, []);
  });
}

for (const [name, options, before] of [['WebGL', {}, noPicture], ['JavaScript', { javaScriptEnabled: false }]]) {
  test(`headline, jobs and a sheet can be seen without ${name}`, async () => {
    for (const [path, parts] of [['', ['.title h1', '.meet h2', '.library .sheet >> nth=3', '.jobs ul li >> nth=0', '.jobs ul li >> nth=-1']], [GALLERY, ['h1', '#ripple']]]) {
    const page = await open(path, options, before);
    for (const q of parts) {
      const it = page.locator(q); await it.scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
      const box = await it.boundingBox(), seen = await it.evaluate(e => { let o = 1; for (; e; e = e.parentElement) o *= getComputedStyle(e).opacity; return o; });
      assert.ok(box && box.width > 10 && box.x > -5 && seen > 0.3, `${q} ${JSON.stringify(box)} ${seen}`);
    }
    assert.deepEqual(page.faults, []);
    }
  });
}

test('a link to a sheet shows its title below the bar', async () => {
  for (const options of [{}, phone]) {
    const page = await open(GALLERY + '#ripple', options);
    const check = async id => { const [title, bars] = await page.evaluate(i => [document.querySelector(`#${i} header`).getBoundingClientRect().top, Math.max(...['.finder', '.pegbar'].map(q => document.querySelector(q).getBoundingClientRect().bottom))], id); assert.ok(title >= bars && title < bars + 120, `${id} ${title} ${bars}`); };
    await check('ripple');
    await page.evaluate(() => { location.hash = '#wheel-picker'; }); await page.waitForTimeout(1200); await check('wheel-picker');
    await page.goBack(); await page.waitForTimeout(1200); await check('ripple');
  }
});

test('the generic egg and high contrast hide the stage, not the jobs and the sheets', async () => {
  const flat = await open(GALLERY), plain = await open(GALLERY, { forcedColors: 'active' }), first = await open(), firstPlain = await open('', { forcedColors: 'active' });
  await first.locator('.title h1 em').click(); await first.locator('html.generic').waitFor({ timeout: 5000 });
  await flat.fill('#q', 'generic ui'); await flat.press('#q', 'Enter'); await flat.locator('html.generic').waitFor({ timeout: 5000 }); await flat.fill('#q', '');
  for (const [pages, place, what] of [[[first, firstPlain], '.jobs', '.rig ol'], [[first, firstPlain], '.sheets', '.sheet'], [[flat, plain], '.sheets', '#ripple']]) for (const page of pages) {
    await page.evaluate(q => scrollTo({ top: document.querySelector(q).getBoundingClientRect().top + scrollY - 40, behavior: 'instant' }), place); await page.waitForTimeout(700);
    assert.ok(await page.evaluate(q => +getComputedStyle(document.querySelector(q)).opacity, what) > 0.8, what);
  }
  await first.keyboard.press('Escape'); assert.equal(await first.locator('html.generic').count(), 0);
});

test('an egg that throws the sheets about puts them back', async () => {
  const page = await open(GALLERY + '#hold-to-confirm');
  const drawn = () => page.evaluate(() => [...document.querySelectorAll('.sheet')].filter(s => { const r = s.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }).map(s => { const r = s.getBoundingClientRect(); return [s.id, Math.round(r.left), Math.round(r.top), Math.round(r.width), +(+getComputedStyle(s).opacity).toFixed(1)].join(); }));
  await page.waitForTimeout(1500);
  const frame = page.frameLocator('#hold-to-confirm iframe'), before = await drawn();
  const hold = await frame.locator('button').first().boundingBox();
  await page.mouse.move(hold.x + hold.width / 2, hold.y + hold.height / 2); await page.mouse.down();
  await page.locator('.bin').waitFor({ timeout: 8000 }); await page.mouse.up();
  await page.waitForTimeout(700); assert.notDeepEqual(await drawn(), before, 'nothing was thrown');
  await page.waitForTimeout(8000); const after = await drawn(), numbers = all => all.flatMap(s => s.split(',').slice(1).map(Number)), was = numbers(before);
  assert.equal(after.length, before.length); assert.ok(numbers(after).every((n, i) => Math.abs(n - was[i]) <= 1), after.join(' '));
});

test('emptying a search that found nothing stays at the gallery', async () => {
  for (const how of ['Escape', 'button', 'select all']) {
    const page = await open(GALLERY);
    await page.fill('#q', 'xqzzv'); await page.waitForTimeout(500);
    if (how === 'button') await page.locator('#q-clear').click(); else if (how === 'select all') { await page.press('#q', 'ControlOrMeta+a'); await page.press('#q', 'Backspace'); } else await page.press('#q', 'Escape');
    await page.waitForTimeout(800);
    const top = await page.evaluate(() => document.querySelector('#gallery').getBoundingClientRect().top);
    assert.ok(Math.abs(top) < 860, `${how}: ${top}`);
  }
});

test('the page stands still after a group is chosen', async () => {
  const page = await open(GALLERY);
  await page.evaluate(() => document.querySelectorAll('.sheet')[30].scrollIntoView({ behavior: 'instant', block: 'center' })); await page.waitForTimeout(400);
  for (const group of ['scroll', 'press-and-touch-feedback', 'controls', 'all']) {
    await page.locator(`.tabs button[data-tab=${group}]`).click();
    const seen = await page.evaluate(async () => { const all = new Set(), start = performance.now(); while (performance.now() - start < 1000) { all.add(Math.round(scrollY)); await new Promise(requestAnimationFrame); } return [...all]; });
    assert.equal(seen.length, 1, `${group}: ${seen}`);
  }
});

test('a sheet of the gallery comes in once, quietly, lies still after it, and is there at once after a jump or with reduced motion', async () => {
  const coming = page => page.evaluate(() => [...document.querySelectorAll('.sheet')].filter(s => s.getAnimations().length).map(s => s.id));
  const page = await open(GALLERY); await page.waitForTimeout(500); assert.deepEqual(await coming(page), []);
  const watch = () => page.evaluate(async () => { const all = new Set(), from = scrollY; for (let i = 1; i <= 60; i++) { scrollTo({ top: from + i * 20 * window.way, behavior: 'instant' }); await new Promise(requestAnimationFrame); document.querySelectorAll('.sheet').forEach(s => s.getAnimations().length && all.add(s.id)); } return [...all]; });
  await page.evaluate(() => { window.way = 1; }); const first = await watch(); assert.ok(first.length > 1, first.join()); await page.waitForTimeout(600);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.sheet')].filter(s => s.style.transform && s.style.transform !== 'none' || +getComputedStyle(s).opacity !== 1).map(s => s.id)), []);
  await page.evaluate(() => { window.way = -1; }); assert.deepEqual(await watch(), [], 'they come in again on the way back');
  await page.evaluate(async () => { scrollTo({ top: 9000, behavior: 'instant' }); for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame); }); assert.deepEqual(await coming(page), [], 'nothing waits after a jump');
  const calm = await open(GALLERY, { reducedMotion: 'reduce' }); await calm.evaluate(() => scrollTo({ top: 300, behavior: 'instant' })); assert.deepEqual(await coming(calm), []);
});

test('on the home page the way to all interactions stands below the cards beside it, and leaves no hole', async () => {
  for (const options of [{}, phone, { viewport: { width: 1440, height: 900 } }, { viewport: { width: 1920, height: 950 } }]) {
    const page = await open('', options), sheets = await lying(page);
    const [words, link] = await page.evaluate(() => ['.library .words', '.library .words:has(a.btn)'].map(q => { const e = document.querySelector(q); let x = 0, y = 0; for (let a = e; a; a = a.offsetParent) { x += a.offsetLeft; y += a.offsetTop; } return { id: q, x, y, r: x + e.offsetWidth, b: y + e.offsetHeight }; }));
    assert.deepEqual(overlaps([...sheets, words]), []); assert.ok(sheets[0].y - words.b < 60); assert.deepEqual(overlaps([...sheets, link]), []);
    if (!options.isMobile) { const above = Math.max(sheets[0].b, sheets[1].b), end = sheets[3].b; assert.ok(link.y >= above && link.y - above < 160 && link.b <= end && end - link.b < 160, [above, link.y, link.b, end].join()); }
  }
});

test('the gallery lies in full columns: no hole between two sheets, in the order of the numbers, and a demo that loads moves nothing', async () => {
  for (const [width, columns] of [[390, 1], [768, 2], [1440, 3], [1920, 3]]) {
    const page = await open(GALLERY, width === 390 ? phone : { viewport: { width, height: 900 } });
    const look = () => page.evaluate(() => [...document.querySelectorAll('.laid :is(.label, .sheet)')].filter(e => !e.hidden && e.offsetHeight).map(e => ({ x: e.offsetLeft, y: e.offsetTop, h: e.offsetHeight, sheet: e.matches('.sheet') })));
    const all = await look(), gap = width < 1130 ? 20 : 24, lanes = Map.groupBy(all, e => e.x); assert.equal(lanes.size, columns);
    for (const lane of lanes.values()) lane.slice(1).forEach((e, i) => { const between = e.y - lane[i].y - lane[i].h; assert.ok(between > gap - 1 && between < gap + 25, `${width}: ${JSON.stringify([lane[i], e])}`); });
    const tops = all.filter(e => e.sheet).map(e => e.y); tops.slice(1).forEach((y, i) => assert.ok(y > tops[i] - (columns > 2 ? 300 : 600), `${width}: sheet ${i + 2} stands far above the one before it`));
    const ends = [...lanes.values()].map(l => l.at(-1).y + l.at(-1).h); assert.ok(Math.max(...ends) - Math.min(...ends) < (columns > 2 ? 60 : 300), ends.join());
    assert.ok(await page.evaluate(() => { const left = q => document.querySelector(q).getBoundingClientRect().left; return Math.abs(left('.label') - left('h1')) < 1 && Math.abs(left('.label') - left('#support')) < 1; }), 'title, cards and ticket share one edge');
    for (let y = 0; y < 5000; y += 400) { await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y); await page.waitForTimeout(150); }
    await page.waitForTimeout(600); assert.ok(await page.evaluate(() => [...document.querySelectorAll('iframe[src]')].length) > 5); assert.deepEqual(await look(), all, 'a demo has moved something'); assert.deepEqual(page.faults, []);
  }
});

test('a button does not slip away from the mouse near the upper and the lower edge of the screen', async () => {
  await Promise.all([[2, 0.12], [2, 0.93], [3, 0.12], [3, 0.93]].map(async ([n, part]) => {   // Hold to confirm and the toggle
    const page = await open(), sheet = page.locator('.library .sheet').nth(n), button = sheet.frameLocator('iframe').locator('button, input, [role=switch]').first();
    await sheet.scrollIntoViewIfNeeded(); await button.waitFor(); await page.waitForTimeout(700);
    const middle = await button.evaluate(e => { const inside = e.getBoundingClientRect(); let y = inside.top + inside.height / 2; for (let a = frameElement; a; a = a.offsetParent) y += a.offsetTop; return y; });
    await page.mouse.move(5, 400); await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), middle - 860 * part); await page.waitForTimeout(900);
    const at = await button.boundingBox(), x = at.x + at.width / 2, y = at.y + at.height / 2;
    for (let i = 0; i <= 12; i++) { await page.mouse.move(x - 300 + 25 * i, y); await page.waitForTimeout(18); }
    await page.waitForTimeout(400); const now = await button.boundingBox();
    assert.ok(x > now.x + 4 && x < now.x + now.width - 4 && y > now.y + 4 && y < now.y + now.height - 4, `${n} at ${part}: ${x} ${y} ${JSON.stringify(now)}`);
  }));
});

test('no card on the screen jumps while somebody scrolls down the gallery', async () => {
  const page = await open(GALLERY, { viewport: { width: 1440, height: 900 } });
  await page.mouse.move(3, 450);
  await page.evaluate(() => {
    window.jumps = []; let last; const all = [...document.querySelectorAll('.sheet')].slice(0, 60);
    requestAnimationFrame(function look() {
      const now = new Map(all.map(s => { const r = s.getBoundingClientRect(); return [s, [r.top, r.bottom, +s.style.opacity, scrollY]]; }));
      if (last) now.forEach(([top, bottom, seen, y], s) => { const [was, , , from] = last.get(s), by = top - was, own = by + y - from; if (seen > 0.5 && bottom > 80 && top < innerHeight - 40 && Math.min(Math.abs(by), Math.abs(own)) > 30)   // neither still nor going along with the page
           jumps.push(`${s.id} ${Math.round(by)}`); });
      last = now; requestAnimationFrame(look);
    });
  });
  for (let i = 0; i < 600; i++) await page.mouse.wheel(0, 12);
  assert.ok(await page.evaluate(() => scrollY) > 5000); assert.deepEqual(await page.evaluate(() => jumps), []);
});

test('the page moves once while somebody types a search, and Cmd+K does not move it', async () => {
  for (const options of [{}, phone]) {
    const page = await open(GALLERY, options);
    await page.evaluate(() => scrollTo({ top: 9000, behavior: 'instant' })); await page.waitForTimeout(700);
    const from = await page.evaluate(() => scrollY); await page.keyboard.press('ControlOrMeta+k'); await page.waitForTimeout(600);
    assert.equal(await page.evaluate(() => scrollY), from);
    await page.evaluate(() => { window.places = [scrollY]; requestAnimationFrame(function look() { if (places.at(-1) !== scrollY) places.push(scrollY); requestAnimationFrame(look); }); });
    await page.keyboard.type('wheel', { delay: 150 }); await page.waitForTimeout(600);
    const places = await page.evaluate(() => window.places); assert.ok(places.length <= 2, places.join(' '));
    const [top, bars] = await page.evaluate(() => [document.querySelector('#gallery').getBoundingClientRect().top, document.querySelector('.finder').getBoundingClientRect().bottom]);
    assert.ok(top >= bars - 1 && top < bars + 60, `${top} ${bars}`);
  }
});

test('a phone that is turned shows the same card, and again when it is turned back', async () => {
  const inView = page => page.evaluate(() => [...document.querySelectorAll('.sheet')].filter(s => { const r = s.getBoundingClientRect(); return r.width && r.top < innerHeight && r.bottom > 48; }).map(s => s.querySelector('h3').textContent));
  await Promise.all([GALLERY, ''].flatMap(path => ['no-preference', 'reduce'].map(async reducedMotion => {
    const page = await open(path, { ...phone, reducedMotion });
    await page.evaluate(home => { const s = document.querySelectorAll('.sheet')[home ? 0 : 60], r = s.getBoundingClientRect(); scrollTo({ top: r.top + scrollY + r.height / 2 - innerHeight / 2, behavior: 'instant' }); }, !path); await page.waitForTimeout(1200);
    const card = await page.evaluate(() => document.elementsFromPoint(innerWidth / 2, innerHeight / 2).find(e => e.closest('.sheet')).closest('.sheet').querySelector('h3').textContent);
    for (const viewport of [{ width: 844, height: 390 }, phone.viewport]) {
      await page.setViewportSize(viewport); await page.waitForTimeout(1300);
      const now = await inView(page); assert.ok(now.includes(card), `${path || 'home'} ${reducedMotion} ${viewport.width}: ${card} is not among ${now}`);
    }
  })));
});

test('the names on the origin labels can be read in both schemes, and high contrast has a ground behind the bars', async () => {
  for (const colorScheme of ['dark', 'light']) {
    const page = await open(GALLERY, { colorScheme });
    const weak = await page.evaluate(() => {
      const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), part = v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      const light = c => { pen.fillStyle = c; pen.fillRect(0, 0, 1, 1); const [r, g, b] = pen.getImageData(0, 0, 1, 1).data; return 0.2126 * part(r) + 0.7152 * part(g) + 0.0722 * part(b) + 0.05; };
      return [...document.querySelectorAll('.tag > *')].filter(e => { const s = getComputedStyle(e), a = light(s.color), b = light(s.backgroundColor); return Math.max(a, b) / Math.min(a, b) < 4.5; }).map(e => e.textContent);
    });
    assert.deepEqual(weak, [], colorScheme);
  }
  const plain = await open(GALLERY, { forcedColors: 'active' }); await plain.evaluate(() => scrollTo({ top: 2000, behavior: 'instant' })); await plain.waitForTimeout(700);
  for (const bar of ['.pegbar', '.finder']) assert.doesNotMatch(await plain.evaluate(q => getComputedStyle(document.querySelector(q)).backgroundColor, bar), /, 0\)$/, bar);
});
