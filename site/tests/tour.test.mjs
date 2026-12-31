// Going through "Who does what" on the home page: wheel, finger, keys and links. cd site && npm run build && npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { open, phone } from './chrome.mjs';
import { tour, toJobs, arrived, slideTo, at, record, route, count, flick } from './shared.mjs';

test('the unseen job names do not catch clicks further up the page', async () => {
  for (const options of [{}, phone]) {
    const page = await open('', options);
    const caught = await page.evaluate(async () => {
      const out = new Set(), end = document.querySelector('.jobs').getBoundingClientRect().top + scrollY - innerHeight;
      for (let y = 0; y < end; y += 80) {
        scrollTo({ top: y, behavior: 'instant' }); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        for (const e of document.querySelectorAll('.hero, .compare, .meet, .library, .install > .wrap > :first-child') ) for (const c of e.querySelectorAll('a, button, label, summary, iframe')) {
          const r = c.getBoundingClientRect(); if (r.width && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.rig')) out.add(c.className || c.textContent);
        }
      }
      return [...out];
    });
    assert.deepEqual(caught, []);
  }
});

test('scrolling stops at every step, forwards and backwards, and the page is free before and after', async () => {
  await Promise.all([{}, phone].map(async options => {
    const page = await open('', options), all = await count(page), there = [...Array(all).keys()], touch = options.isMobile && await page.context().newCDPSession(page);
    const on = way => touch ? flick(touch, way * -260, 3000) : page.mouse.wheel(0, way * 120);
    await page.mouse.move(300, 400); await toJobs(page, -0.3); await page.waitForTimeout(400); await record(page);
    for (let i = 0; i < all + 8 && !(i > all && (await route(page)).at(-1) === 'out'); i++) { await on(1); await page.waitForTimeout(650); }
    assert.deepEqual((await route(page)).filter((r, i, a) => r !== a[i - 1]), ['out', ...there, 'out']);
    await page.evaluate(() => { route.splice(0, Infinity, 'out'); });
    for (let i = 0; i < all + 8 && !(i > all && (await route(page)).at(-1) === 'out'); i++) { await on(-1); await page.waitForTimeout(650); }
    assert.deepEqual((await route(page)).filter((r, i, a) => r !== a[i - 1]), ['out', ...there.toReversed(), 'out']); assert.deepEqual(page.faults, []);
  }));
});

test('one movement goes one step further, however strong it is, and a tiny one stays', async () => {
  const page = await open(), hold = await open('', phone), touch = await hold.context().newCDPSession(hold); await page.mouse.move(300, 400);
  // A trackpad: quickly stronger, then it runs out for a second or two
  const swipe = async (peak, ms) => { const all = [], start = Date.now(); for (let i = 0; i * 16 < ms; i++) { while (Date.now() - start < i * 16) await page.waitForTimeout(1); all.push(page.mouse.wheel(0, Math.sign(peak) * Math.max(1, Math.abs(i < 4 ? peak * (i + 1) / 4 : peak * Math.exp((4 - i) * 80 / ms))))); } await Promise.all(all); };
  const press = key => async () => { await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press(key); };
  for (const [p, name, move, to] of [[page, 'small swipe', () => swipe(12, 500), 3], [page, 'swipe', () => swipe(60, 1200), 3], [page, 'hard swipe', () => swipe(180, 1500), 3], [page, 'swipe back', () => swipe(-60, 1200), 1],
    [page, 'notch', () => page.mouse.wheel(0, 100), 3], [page, 'huge turn', () => page.mouse.wheel(0, 3000), 3], [page, 'huge turn back', () => page.mouse.wheel(0, -3000), 1], [page, 'a touch of the wheel', () => page.mouse.wheel(0, 3), 2],
    ...[['PageDown', 3], ['Space', 3], ['ArrowDown', 3], ['PageUp', 1], ['Shift+Space', 1], ['ArrowUp', 1]].map(([key, to]) => [page, key, press(key), to]),
    ...[[-60, 400, 3], [-450, 800, 3], [-450, 8000, 3], [400, 5000, 1]].map(([by, speed, to]) => [hold, `finger ${by} at ${speed}`, () => flick(touch, by, speed), to])]) {
    await slideTo(p, 2); await at(p, 2); await record(p); await move(); await p.waitForTimeout(700); assert.deepEqual(await route(p), to === 2 ? [2] : [2, to], name); await at(p, to);
  }
  await page.waitForTimeout(3000); await at(page, 1); assert.deepEqual([...page.faults, ...hold.faults], []);
});

test('a wheel answers slow notches and quick ones, on every step in turn, also over the menu', async () => {
  const page = await open(), last = await count(page) - 1, spin = async (px, ms, times) => { for (let i = 0; i < times; i++) { page.mouse.wheel(0, px); await page.waitForTimeout(ms); } await page.waitForTimeout(900); };
  await page.mouse.move(300, 400);
  await slideTo(page, 0); await at(page, 0); await record(page); await spin(4, 300, 5); const slow = await route(page); assert.deepEqual(slow, slow.map((_, i) => i)); assert.ok(slow.length > 2, 'stuck: ' + slow);
  await slideTo(page, 0); await at(page, 0); await record(page); await spin(120, 60, 24); const quick = (await route(page)).filter(r => r !== 'out'); assert.deepEqual(quick, quick.map((_, i) => i)); assert.ok(quick.length > 3, 'slow: ' + quick);
  await page.mouse.move(300, 20); assert.equal(await page.evaluate(() => !!document.elementFromPoint(300, 20).closest('.jobs')), false);
  for (const [from, by, to] of [[3, -3000, 2], [2, -1000, 1], [last - 2, 1000, last - 1]]) { await slideTo(page, from); await at(page, from); await page.mouse.wheel(0, by); await page.waitForTimeout(600); await at(page, to); }
  assert.deepEqual(page.faults, []);
});

test('a finger on the row of dots: a swipe goes one step further, a tap and a slide go to a dot, and it leads out at the ends', async () => {
  await Promise.all([phone, { ...phone, viewport: { width: 844, height: 390 } }].map(async options => {
    const page = await open('', options), last = await count(page) - 1, touch = await page.context().newCDPSession(page), high = options.viewport.height; await slideTo(page, 2); await at(page, 2); const row = await page.locator('.tour-row input').boundingBox();
    const dot = i => row.x + 7 + (row.width - 14) * i / last, y = row.y + row.height / 2; assert.ok(dot(1) - dot(0) > 18, 'too close for a thumb');
    const drag = async (x, dx, dy) => { const send = (type, k) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: k === undefined ? [] : [{ x: x + dx * k, y: y + dy * k }] }); await send('touchStart', 0); for (let i = 1; i <= 8; i++) { await send('touchMove', i / 8); await page.waitForTimeout(16); } await send('touchEnd'); };
    for (const part of [0.1, 0.5, 0.9]) { await slideTo(page, 2); await at(page, 2); await record(page); await drag(row.x + row.width * part, 0, -high * 0.3); await page.waitForTimeout(700); assert.deepEqual(await route(page), [2, 3], `begun at ${part}`); }
    await page.touchscreen.tap(dot(3), y); await at(page, 3); await drag(dot(3), dot(1) - dot(3), 0); await at(page, 1);
    await slideTo(page, last); await at(page, last); await drag(dot(2), 0, -high * 0.5); await page.waitForTimeout(900); assert.ok((await tour(page)).top < -20, 'stuck at the end'); assert.deepEqual(page.faults, []);
  }));
});

test('after a click on a dot or a name the keys still turn the page', async () => {
  const page = await open(), last = await count(page) - 1; await slideTo(page, 2); await at(page, 2); const row = await page.locator('.tour-row input').boundingBox();
  for (const [key, to] of [['ArrowDown', 3], ['PageDown', 3], ['Space', 3], ['ArrowRight', 3], ['ArrowUp', 1], ['PageUp', 1], ['ArrowLeft', 1]]) { await page.mouse.click(row.x + 7 + (row.width - 14) * 2 / last, row.y + 22); await at(page, 2); await page.keyboard.press(key); await page.waitForTimeout(500); await at(page, to); }
  for (const key of ['Space', 'ArrowDown', 'ArrowRight']) {
    await slideTo(page, 2); await at(page, 2); const n = (await tour(page)).names.find(n => n.id === 1); await page.mouse.click((n.x + n.r) / 2, (n.y + n.b) / 2); await at(page, 1);
    await page.keyboard.press(key); await page.waitForTimeout(500); await at(page, 2);
  }
  await page.locator('.tour-row input').focus(); await page.keyboard.press('Space'); await page.waitForTimeout(500); await at(page, 3); await page.keyboard.press('ArrowRight'); await at(page, 4); assert.deepEqual(page.faults, []);
});

test('the title is bright as soon as it is large, and trackers are on the page only while "Privacy" sweeps them off', async () => {
  const page = await open(); await slideTo(page, 2); await at(page, 2);
  await page.evaluate(() => { const name = document.querySelectorAll('.rig .name')[3]; window.dim = 0; (function look() { const now = name.getBoundingClientRect().height; if (now > 90 && +name.style.getPropertyValue('--warm') < 0.9) dim++; requestAnimationFrame(look); })(); });
  await slideTo(page, 3); await at(page, 3); assert.equal(await page.evaluate(() => window.dim), 0);
  const spies = () => page.locator('.spies span').first().evaluate(e => +getComputedStyle(e).opacity > 0.05), works = i => page.locator('.rig ul li').nth(i).and(page.locator('.now')).waitFor({ timeout: 9000 });
  assert.equal(await spies(), false); await slideTo(page, 4); await works(15); await page.waitForTimeout(300); assert.equal(await spies(), true); await works(17); await page.waitForTimeout(700); assert.equal(await spies(), false);
});

test('in a step every skill has its turn: one after the other, each with one lamp and one row lit, and the last one stays', async () => {
  const page = await open(); await slideTo(page, 0); await arrived(page, 0);
  const turns = await page.evaluate(async () => { const all = []; for (const end = performance.now() + 6500; performance.now() < end; await new Promise(requestAnimationFrame)) { const now = [...document.querySelectorAll('.rig ul li')].flatMap((li, i) => li.matches('.now') ? [i] : []).join(); if (now && all.at(-1) !== now) all.push(now); } return all; });
  assert.deepEqual(turns, ['0', '1', '2', '3']);
  assert.deepEqual(await page.locator('.rig ol > li').evaluateAll(all => all.map(li => getComputedStyle(li, '::before').content)), ['1–4', '5–8', '9–12', '13–15', '16–18'].map(n => `"Skills ${n} of 18"`)); assert.deepEqual(page.faults, []);
});

test('coming in fast from outside stops at the nearest end, and nobody is stuck at the ends', async () => {
  const page = await open(), last = await count(page) - 1; await page.mouse.move(300, 400);
  await toJobs(page, -0.8); await page.waitForTimeout(400); await page.mouse.wheel(0, 5000); await page.waitForTimeout(600); await at(page, 0);
  await page.mouse.wheel(0, -200); await page.waitForTimeout(600); assert.ok((await tour(page)).top > 100);
  await slideTo(page, last); await at(page, last); await page.mouse.wheel(0, 300); await page.waitForTimeout(600); assert.ok((await tour(page)).top < -100);
  await page.mouse.wheel(0, -900); await page.waitForTimeout(600); await at(page, last); assert.deepEqual(page.faults, []);
});

test('a name, the row and the arrow keys send the camera there, also on its way, and it waits there', async () => {
  for (const options of [{}, phone]) {
    const page = await open('', options), last = await count(page) - 1; await toJobs(page); await at(page, 0);
    for (const i of [last, 0, 3, 1]) { await slideTo(page, i); await page.waitForTimeout(250); }
    await at(page, 1); await page.waitForTimeout(3000); await at(page, 1); await slideTo(page, 2); await at(page, 2);
    const next = (await tour(page)).names.find(n => n.id === 1) ?? await page.evaluate(() => { const r = document.querySelectorAll('.rig .name')[2].getBoundingClientRect(); return { x: r.left, r: r.right, y: r.top, b: r.bottom }; }), to = options === phone ? 2 : 1; await page.mouse.click((next.x + next.r) / 2, (next.y + next.b) / 2); await at(page, to);
    await page.locator('.rig .name[aria-current=true]').focus(); await page.keyboard.press('ArrowRight'); await at(page, to + 1);
    assert.ok(await page.evaluate(i => document.activeElement === document.querySelectorAll('.rig .name')[i], to + 1)); assert.deepEqual(page.faults, []);
  }
});

test('Skip lands on what follows, with the focus, and the Tab key brings the section onto the screen', async () => {
  const page = await open(); await page.locator('.install > .wrap > :first-child a').last().focus(); await page.keyboard.press('Tab'); await at(page, 0);
  await page.locator('.tour-row button').click(); await page.waitForTimeout(700);
  const [top, focus] = await page.evaluate(() => [document.querySelector('#support').getBoundingClientRect().top, document.activeElement.id]); assert.equal(focus, 'support'); assert.ok(top > 0 && top < 860, top);
  await page.waitForTimeout(700); assert.equal((await tour(page)).top < -100, true, 'it stays there');
});

test('a click on a title goes there, one on a skill opens its entry, and Back returns to the step', async () => {
  const page = await open(); await slideTo(page, 2); await at(page, 2);
  const { names } = await tour(page), next = names.find(n => n.id === 1); await page.mouse.click((next.x + next.r) / 2, (next.y + next.b) / 2); await at(page, 1); assert.equal(new URL(page.url()).hash, '');
  await page.locator('.rig .here ul a').first().click(); await page.waitForURL(/about(\.html)?#skill-/); await page.goBack(); await page.waitForTimeout(2500); await at(page, 1);
});

test('links past the section and a new window size keep the right place', async () => {
  const page = await open(); await slideTo(page, 3); await at(page, 3);
  for (const viewport of [{ width: 1500, height: 800 }, { width: 700, height: 900 }, { width: 1280, height: 860 }]) { await page.setViewportSize(viewport); await page.waitForTimeout(700); await at(page, 3); }
  for (const id of ['support', 'install']) { await page.evaluate(id => { location.hash = id; }, id); await page.waitForTimeout(900); const top = await page.evaluate(id => document.getElementById(id).getBoundingClientRect().top, id); assert.ok(top >= 0 && top < 860, `${id} ${top}`); }
  for (const steps of [3, 30]) for (const way of [1, -1]) for (let i = -steps; i <= steps; i++) { await toJobs(page, way * i / steps * 12); await page.waitForTimeout(16); }
  await toJobs(page); await at(page, 0); assert.deepEqual(page.faults, []);
});

test('a turned phone and a narrower window keep the place at "Install the kit" and "Who does what"', async () => {
  for (const [q, ...options] of ['.jobs', '#install'].flatMap(q => [[q, phone, { width: 844, height: 390 }], [q, { viewport: { width: 1440, height: 900 } }, { width: 900, height: 900 }]])) {
    const page = await open('', options[0]), top = () => page.evaluate(q => document.querySelector(q).getBoundingClientRect().top, q);
    await page.evaluate(q => document.querySelector(q).scrollIntoView({ behavior: 'instant' }), q); await page.waitForTimeout(900); const from = await top();
    for (const size of [options[1], options[0].viewport, options[1], options[0].viewport]) { await page.setViewportSize(size); await page.waitForTimeout(1200); assert.ok(Math.abs(await top()) < size.height / 2, `${q} ${size.width}: ${await top()}`); }
    assert.ok(Math.abs(await top() - from) < 20, `${q}: ${from} ${await top()}`);
  }
});
