// The stage, and the sheets in the gallery and on the home page, used in Chrome. cd site && npm run build && npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { noPicture, open, phone } from './chrome.mjs';

const GALLERY = 'interactions';
// Where the sheets lie in the layout, without the slight angle at which they hang.
const lying = page => page.evaluate(() => [...document.querySelectorAll('.sheet')].filter(s => s.offsetParent).map(s => {
  let x = 0, y = 0; for (let e = s; e; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
  return { id: s.id, x, y, r: x + s.offsetWidth, b: y + s.offsetHeight };
}));
const overlaps = all => all.flatMap((a, i) => all.slice(i + 1).filter(b => a.x < b.r && b.x < a.r && a.y < b.b && b.y < a.b).map(b => a.id + ' and ' + b.id));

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

// Counts the pictures that are finished on the canvas, and the calls for a next frame.
const counted = () => {
  window.pictures = window.calls = 0; const get = HTMLCanvasElement.prototype.getContext, ask = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = f => { calls++; return ask(f); };
  HTMLCanvasElement.prototype.getContext = function (...how) { const gl = get.apply(this, how); if (how[0] === 'webgl2' && gl && !gl.told) { gl.told = true; let screen = true; const bind = gl.bindFramebuffer, draw = gl.drawArrays;
    gl.bindFramebuffer = (to, frame) => { screen = !frame; bind.call(gl, to, frame); }; gl.drawArrays = (...what) => { draw.apply(gl, what); if (screen) pictures++; }; } return gl; };
};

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

// Where "Who does what" is, and where each name stands. Names that cannot be seen are left out.
const tour = page => page.evaluate(() => {
  const all = [...document.querySelectorAll('.rig ol > li')], rig = document.querySelector('.rig'), top = rig.getBoundingClientRect().top, x = parseFloat(rig.style.getPropertyValue('--x'));
  const names = all.map((li, i) => { const e = li.querySelector('.name'), r = e.getBoundingClientRect(); return { id: i, x: r.left, r: r.right, y: r.top, b: r.bottom, seen: +getComputedStyle(e).opacity }; }).filter(n => n.seen > 0.05);
  return { goal: all.findIndex(li => li.querySelector('[aria-current=true]')), here: all.flatMap((li, i) => li.matches('.here') ? [i] : []), names, top, x };
});
const toJobs = (page, screens = 0) => page.evaluate(by => scrollTo({ top: document.querySelector('.jobs').getBoundingClientRect().top + scrollY + by * innerHeight, behavior: 'instant' }), screens);
const arrived = (page, i) => page.locator('.rig ol > li').nth(i).and(page.locator('.here')).waitFor({ timeout: 9000 });
const slideTo = (page, i) => page.locator('.tour-row input').evaluate((e, i) => { e.value = i + 1; e.dispatchEvent(new Event('input', { bubbles: true })); }, i);
// At this step and nowhere else: its title is lit, is the largest one, and stands where it should.
const at = async (page, i) => {
  await arrived(page, i); await page.waitForTimeout(500);
  await page.waitForFunction(i => { const r = document.querySelectorAll('.rig .name')[i].getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - parseFloat(document.querySelector('.rig').style.getPropertyValue('--x'))) < 12; }, i, { timeout: 5000 }).catch(() => {});
  const now = await tour(page), n = now.names.find(n => n.id === i), high = n => n.b - n.y;
  assert.deepEqual([now.goal, now.here], [i, [i]]); assert.ok(Math.abs(now.top) < 2, `the section is not pinned: ${now.top}`);
  assert.ok(Math.abs((n.x + n.r) / 2 - now.x) < 25, JSON.stringify(n)); assert.ok(now.names.every(o => o === n || high(o) < high(n) / 2.5), 'the lit name is the largest by far');
};
// Writes down every step the camera is sent to, and "out" while the section is not pinned.
const record = page => page.evaluate(() => { window.route = []; const jobs = document.querySelector('.jobs'), row = document.querySelector('.tour-row input'); const look = () => { const r = jobs.getBoundingClientRect(), now = r.top > 2 || r.bottom < innerHeight - 2 ? 'out' : row.value - 1; if (route.at(-1) !== now) route.push(now); }; look(); new MutationObserver(look).observe(jobs, { subtree: true, attributeFilter: ['aria-current'] }); addEventListener('scroll', look); });
const route = page => page.evaluate(() => window.route);
const count = page => page.locator('.rig ol > li').count();
const flick = (touch, by, speed) => touch.send('Input.synthesizeScrollGesture', { x: 200, y: by < 0 ? 700 : 250, yDistance: by, speed, gestureSourceType: 'touch', preventFling: false });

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

// One size after the other: seven stages at once starve each other on a machine without a graphics card.
for (const options of [{}, phone, { ...phone, viewport: { width: 844, height: 390 } }, { ...phone, viewport: { width: 740, height: 360 } }, { ...phone, viewport: { width: 390, height: 664 } }, { viewport: { width: 1920, height: 950 } }, { viewport: { width: 1280, height: 720 } }]) {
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

test('a turned phone and a narrower window keep the place at "Install the kit" and "Who does what"', async () => {
  for (const [q, ...options] of ['.jobs', '#install'].flatMap(q => [[q, phone, { width: 844, height: 390 }], [q, { viewport: { width: 1440, height: 900 } }, { width: 900, height: 900 }]])) {
    const page = await open('', options[0]), top = () => page.evaluate(q => document.querySelector(q).getBoundingClientRect().top, q);
    await page.evaluate(q => document.querySelector(q).scrollIntoView({ behavior: 'instant' }), q); await page.waitForTimeout(900); const from = await top();
    for (const size of [options[1], options[0].viewport, options[1], options[0].viewport]) { await page.setViewportSize(size); await page.waitForTimeout(1200); assert.ok(Math.abs(await top()) < size.height / 2, `${q} ${size.width}: ${await top()}`); }
    assert.ok(Math.abs(await top() - from) < 20, `${q}: ${from} ${await top()}`);
  }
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
