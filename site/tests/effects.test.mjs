// The page with the large effects: still first, one live at a time, and every way out of it. cd site && npm run build && npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { EFFECTS } from '../src/lib/effects.ts';
import { LOOKS } from '../src/lib/looks.ts';
import { browser, DIST, home, noPicture, open, phone } from './chrome.mjs';

const state = page => page.evaluate(() => ({ open: document.querySelector('#live').open, frames: document.querySelectorAll('iframe').length, left: document.querySelector('.live-view').children.length, at: document.activeElement.dataset.effect }));
const shut = at => ({ open: false, frames: 0, left: 1, at });
// The view tells a moment late that it was closed, on a slow computer later than that.
const gone = async page => { await page.waitForFunction(() => !document.querySelector('.live-view iframe'), null, { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(400); };
const closed = async (page, id) => { await gone(page); assert.deepEqual(await state(page), shut(`scenes/${id}/demo`)); assert.equal(new URL(page.url()).pathname, '/effects'); };
// A stand-in for the demos, so that these tests do not hang on the graphics chip.
const LIVE = '<!doctype html><main class="ready"><canvas></canvas><button>In here</button></main>';
const standIn = (page, body = LIVE) => page.route('**/scenes/*/demo', r => r.fulfill({ contentType: 'text/html', body }));

test('every effect has its place, its size and two pictures with their true shape; nothing of a demo loads before a click', async () => {
  for (const options of [{}, phone]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 }, ...options }), asked = [];
    await page.route(u => u.hostname !== '127.0.0.1', r => r.abort()); page.on('request', r => asked.push(r.url().slice(home.length)));
    await page.goto(home + 'effects'); const high = await page.evaluate(() => document.documentElement.scrollHeight);
    for (const { id, name, size } of EFFECTS) {
      const part = page.locator(`#${id}`); await part.scrollIntoViewIfNeeded(); assert.equal(await part.locator('h2').textContent(), name); assert.ok((await part.innerText()).includes(`About ${size}`));
      const picture = part.locator('img'); await picture.evaluate(async i => { i.scrollIntoView({ behavior: 'instant' }); await i.decode(); });
      const [told, real, source] = await picture.evaluate(async i => { const file = await createImageBitmap(await (await fetch(i.currentSrc)).blob()), s = i.previousElementSibling, used = s && matchMedia(s.media).matches ? s : i; return [[+used.getAttribute('width'), +used.getAttribute('height')], [file.width, file.height], i.currentSrc]; });
      assert.deepEqual(told, real, source);
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollHeight), high, 'the page jumped');
    assert.deepEqual(asked.filter(a => a.startsWith('scenes/') && !a.endsWith('.webp')), []); assert.equal(await page.locator('iframe').count(), 0);
  }
});

const films = page => page.locator('video.film').evaluateAll(all => all.map(v => !v.paused && v.classList.contains('on')));
const filmsAsked = page => { const asked = []; page.on('request', r => { if (r.url().endsWith('.mp4')) asked.push(r.url()); }); return asked; };

test('a film is asked for near the screen, plays only in view, and stops with Pause and while an effect is open', async () => {
  for (const options of [{}, phone]) {
    const page = await open('about', options), asked = filmsAsked(page); await standIn(page); await page.goto(home + 'effects');
    await page.waitForFunction(() => document.querySelector('video.film.on')); await page.waitForTimeout(500);
    assert.ok(asked.length < EFFECTS.length, `${asked.length} films asked for at the top`); assert.deepEqual((await films(page)).slice(2), EFFECTS.slice(2).map(() => false));
    if (options === phone) assert.ok(asked.every(a => /-tall\./.test(a)), asked.join());
    const jug = page.locator('#turn-the-object video'), button = page.locator('#turn-the-object [data-films]'), playing = async on => page.waitForFunction(([v, on]) => v.paused !== on, [await jug.elementHandle(), on]);
    await jug.scrollIntoViewIfNeeded(); await page.evaluate(() => document.querySelector('#turn-the-object .still').scrollIntoView({ block: 'center', behavior: 'instant' })); await playing(true);
    await button.click(); await playing(false); assert.deepEqual(await films(page), EFFECTS.map(() => false)); assert.deepEqual(await page.locator('[data-films]').allTextContents(), EFFECTS.map(() => 'Play')); assert.equal((await state(page)).open, false, 'Pause opened the effect');
    await button.click(); await playing(true); assert.equal(await button.textContent(), 'Pause');
    await page.locator('#turn-the-object [data-effect]').click(); await page.waitForSelector('.live iframe.ready'); assert.deepEqual(await films(page), EFFECTS.map(() => false)); await page.keyboard.press('Escape'); await playing(true);
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })); await playing(false);
    assert.equal(await page.locator('video[controls]').count(), 0); assert.equal(new Set(asked).size, asked.length, 'a film was asked for twice'); assert.deepEqual(page.faults, []);
  }
});

test('with reduced motion or a data saver no film loads before Play', async () => {
  for (const [options, before] of [[{ reducedMotion: 'reduce' }], [{}, () => Object.defineProperty(navigator, 'connection', { value: { saveData: true } })]]) for (const path of ['', 'effects']) {
    const page = await open('about', options, before), asked = filmsAsked(page); await page.goto(home + path);
    for (const film of await page.locator('video.film').all()) await film.evaluate(v => v.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(600); assert.deepEqual(asked, []); assert.equal(await page.locator('[data-films]').first().textContent(), 'Play');
    await page.locator('[data-films]').first().click(); await page.waitForFunction(() => [...document.querySelectorAll('video.film')].some(v => !v.paused && v.classList.contains('on'))); assert.ok(asked.length);
  }
});

test('a film that does not arrive leaves the still picture', async () => {
  const page = await open('about'); await page.route('**/*.mp4', r => r.fulfill({ status: 404, body: '' })); await page.goto(home + 'effects');
  await page.waitForFunction(() => !document.querySelector('#dust-in-light video')); assert.ok(await page.locator('#dust-in-light img').isVisible());
});

test('the wall on the home page shows all of them at once, each a link to its effect', async () => {
  for (const options of [{}, phone, { viewport: { width: 768, height: 1024 } }, { ...phone, viewport: { width: 844, height: 390 } }]) {
    const page = await open('', options); await page.locator('.wall-room').evaluate(w => w.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForFunction(() => [...document.querySelectorAll('.wall-ring video')].filter(v => !v.paused && v.classList.contains('on')).length === document.querySelectorAll(".wall-ring li").length);
    assert.deepEqual(await page.locator('.wall-ring a').evaluateAll(all => all.map(a => [a.getAttribute('href'), a.textContent.trim()])), EFFECTS.map(e => [`effects#${e.id}`, e.name]));
    const { width, height } = page.viewportSize();
    for (const [l, t, r, b] of await page.locator('.wall-ring li').evaluateAll(all => all.map(x => { const q = x.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom]; }))) assert.ok(l >= -1 && t >= 0 && r <= width + 1 && b <= height, [l, t, r, b].join());
    if (options.hasTouch) continue;
    // The one pointed at opens to 18:9 with its wide film, whole on the screen, and only that one does
    assert.equal(await page.locator('.effects-wall').evaluate(w => getComputedStyle(w).overflowY), 'visible');
    if (width > height) for (const n of [0, EFFECTS.length - 1]) {
      const link = page.locator('.wall-ring a').nth(n), at = await link.boundingBox(); await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2); await link.and(page.locator('.open')).waitFor(); await link.locator('.pane').evaluate(async e => { await Promise.all(e.getAnimations().map(a => a.finished)); }); const now = await link.locator('.pane').boundingBox();
      assert.ok(Math.abs(now.width / now.height - 2) < 0.06 && now.width > width / 2 && now.x >= -1 && now.x + now.width <= width + 1, JSON.stringify([at, now]));
      await page.waitForFunction(n => { const all = [...document.querySelectorAll('.wall-ring .wide video')].map(v => !v.paused); return all[n] && all.filter(Boolean).length === 1; }, n); assert.equal(await page.locator('.wall-ring a.open').count(), 1);
    }
  }
});

test('Open shows one effect under a bar with Close; Close, Escape inside and outside and Back all take it away', async () => {
  for (const options of [{}, phone]) {
    const page = await open('about', options); await standIn(page); await page.goto(home + 'effects');
    const start = async id => { await page.locator(`#${id} [data-effect]`).click(); await page.waitForSelector('.live iframe.ready'); assert.equal(await page.locator('iframe').count(), 1); };
    const [a, b, c] = EFFECTS.map(e => e.id);
    await start(a);
    const [button, frame] = await page.evaluate(() => ['.live button', '.live iframe'].map(q => { const r = document.querySelector(q).getBoundingClientRect(); return [r.top, r.bottom, r.width]; }));
    assert.ok(button[0] >= 0 && button[1] <= frame[0] && frame[1] === page.viewportSize().height && frame[2] === page.viewportSize().width, JSON.stringify([button, frame]));
    await page.locator('.live button').click(); await closed(page, a);
    await start(b); await page.keyboard.press('Escape'); await closed(page, b);
    await start(c); await page.frameLocator('.live iframe').locator('button').focus(); await page.keyboard.press('Escape'); await closed(page, c);
    await start(a); await page.goBack().catch(() => {}); await closed(page, a);
    // Opened again at once: the way back of the first must not close the second.
    await start(a); await page.evaluate(id => { document.querySelector('.live button').click(); setTimeout(() => document.querySelector(`#${id} [data-effect]`).click(), 5); }, b);
    await page.waitForTimeout(500); assert.equal((await state(page)).open, true); await page.goBack().catch(() => {}); await closed(page, b);
    await page.goBack(); assert.equal(new URL(page.url()).pathname, '/about', 'then Back leaves the page'); assert.deepEqual(page.faults, []);
  }
});

test('the first Open is on the first screen, and the view takes the picture of its own shape', async () => {
  for (const options of [{ viewport: { width: 1280, height: 800 } }, phone]) {
    const page = await open('effects', options), { width, height } = page.viewportSize(); await page.route('**/scenes/*/demo', () => {});   // never answers, so the picture stays
    assert.ok(await page.locator('[data-effect]').first().evaluate(b => b.getBoundingClientRect().bottom) <= height, `${width}`);
    for (const { id } of EFFECTS) {
      await page.locator(`#${id} [data-effect]`).click(); await page.waitForFunction(() => document.querySelector('.live img')?.naturalWidth);
      assert.match(await page.locator('.live img').evaluate(i => i.currentSrc), new RegExp(`/scenes/${id}/still-${width > height ? 'wide' : 'tall'}\\.webp$`)); await page.locator('.live button').click(); await closed(page, id);
    }
  }
});

test('after a reload with an effect open, one Back leaves the page', async () => {
  const page = await open('about'); await standIn(page); await page.goto(home + 'effects'); await page.locator('[data-effect]').first().click(); await page.waitForSelector('.live iframe.ready');
  await page.reload(); await page.waitForTimeout(500); assert.equal(await page.evaluate(() => history.state?.effect), undefined);
  await page.goBack(); assert.equal(new URL(page.url()).pathname, '/about');
});

test('an effect that cannot run or whose file is missing says so and leaves the still picture', async () => {
  const fails = async (page, id) => {
    await page.locator(`#${id} [data-effect]`).click(); await page.waitForFunction(() => /cannot run here/.test(document.querySelector('.live [role=status]').textContent), null, { timeout: 8000 });
    assert.equal(await page.locator('.live iframe').count(), 0); assert.ok(await page.locator('.live img').isVisible()); await page.keyboard.press('Escape'); await closed(page, id);
  };
  const without = await open('effects', {}, noPicture); for (const { id } of EFFECTS) await fails(without, id);
  const page = await open('effects'); await page.route('**/scene.js', r => r.fulfill({ status: 404, body: '' }));
  for (const id of ['fall-and-pile', 'dust-in-light']) await fails(page, id);
  // The blocks say they are ready before they ask for the physics.
  await page.route('**/fall-and-pile/scene.js', r => r.fulfill({ contentType: 'text/javascript', body: "document.querySelector('main').classList.add('ready')" })); await page.route('**/lib/rapier.mjs', r => r.fulfill({ status: 404, body: '' })); await fails(page, 'fall-and-pile');
  await page.route('**/scenes/*/demo', r => r.fulfill({ status: 404, contentType: 'text/html', body: '<main>nothing</main>' })); await fails(page, 'touch-the-water');
  await page.unrouteAll(); await page.context().setOffline(true); await fails(page, 'sun-on-the-wall');
});

test('without scripts there are pictures, words and links to every demo, and no button that does nothing', async () => {
  const page = await open('effects', { javaScriptEnabled: false });
  assert.equal(await page.locator('.effect button:visible').count(), 0); assert.equal(await page.locator('#live').isVisible(), false);
  for (const { id } of EFFECTS) { assert.ok(await page.locator(`#${id} img`).isVisible()); assert.equal((await page.request.get(home + await page.locator(`#${id} a`).first().getAttribute('href'))).status(), 200); }
});

test('a demo on its own has the icon, a way home and room for its buttons; its folder brings nothing it does not need', async () => {
  for (const options of [{}, phone]) for (const { id } of EFFECTS) {
    const page = await open(`scenes/${id}/demo`, options, noPicture), root = home.slice(0, -1);
    assert.deepEqual(await page.locator('link[rel=icon]').evaluateAll(l => l.map(x => x.href)), [root + '/site/favicon.svg']);
    assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), `https://webdesignkit.pranavraut.dev/scenes/${id}/demo`); assert.ok(await page.locator('meta[name=description]').getAttribute('content'));
    assert.deepEqual(await page.locator('body > div').first().locator('a').evaluateAll(a => a.map(x => x.pathname)), ['/effects', '/privacy', '/imprint']);
    assert.ok(await page.evaluate(() => [...document.body.children].filter(x => !x.matches('.list')).reduce((sum, x) => sum + x.offsetHeight, 0) - innerHeight) <= 0, `${id} is higher than the window`);   // a list of parts may stand below the picture
    // In a very low window it keeps the height it was made for, because it cuts off what does not fit.
    await page.setViewportSize({ width: 320, height: 256 }); const own = +readFileSync(join(DIST, 'scenes', id, 'demo.html'), 'utf8').match(/\n\s*main \{[^}]*min-height: (\d+)px/)?.[1];   // the blocks ask for none
    if (own) assert.equal(await page.evaluate(() => document.querySelector('main').offsetHeight), own, id); await page.close();
  }
  const files = readdirSync(join(DIST, 'scenes'), { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => join(f.parentPath, f.name).slice(join(DIST, 'scenes/').length));
  assert.deepEqual(files.filter(f => /\.md$|\.test\.|package|node_modules/.test(f)), []); assert.deepEqual(files.filter(f => f.endsWith('LICENSE')).sort(), ['lib/rapier-LICENSE', 'lib/three-LICENSE']);
  assert.deepEqual([...new Set(files.map(f => f.split('/')[0]))].sort(), ['lib', ...EFFECTS.map(e => e.id)].sort());
  for (const file of files.filter(f => /^(?!lib).*\.(js|html)$/.test(f))) for (const [, other] of readFileSync(join(DIST, 'scenes', file), 'utf8').matchAll(/(?:from|import\()\s*['"](\.[^'"]+)['"]/g)) assert.ok(existsSync(join(DIST, 'scenes', dirname(file), other)), `${file} needs ${other}`);
  assert.match(readFileSync(join(DIST, 'sitemap.xml'), 'utf8'), /\/effects</);
});

test('the home page and the gallery lead to the effects', async () => {
  for (const path of ['', 'interactions']) for (const options of [{}, phone]) { const page = await open(path, options); await page.locator('main a[href=effects]:not([tabindex])').click(); await page.waitForURL('**/effects'); }
});

test('the demos made with a library open in the same view, run there, and leave no trace after closing', async () => {
  for (const options of [{}, phone]) {
    const page = await open('effects', options), asked = []; page.on('request', r => asked.push(r.url().slice(home.length)));
    for (const { id, name, size } of LOOKS) {
      const part = page.locator(`#${id}`); await part.scrollIntoViewIfNeeded(); assert.equal(await part.locator('h3').textContent(), name); assert.ok((await part.innerText()).includes(`About ${size}`));
      await part.locator('[data-effect]').click(); await page.waitForSelector('.live iframe.ready', { timeout: 20_000 });
      assert.match(await page.locator('.live img').evaluate(i => i.currentSrc), new RegExp(`/looks/${id}/still-${options === phone ? 'tall' : 'wide'}\\.webp$`));
      assert.ok(await page.frameLocator('.live iframe').locator('main canvas').count()); await page.keyboard.press('Escape'); await gone(page); assert.deepEqual(await state(page), shut(`looks/${id}/demo`));
    }
    assert.deepEqual(asked.filter(a => /node_modules|^https?:/.test(a)), []); assert.deepEqual(page.faults, []);
  }
});

test('a demo made with a library says so when it cannot run or the library is missing', async () => {
  const fails = async (page, id) => { await page.locator(`#${id} [data-effect]`).click(); await page.waitForFunction(() => /cannot run here/.test(document.querySelector('.live [role=status]').textContent), null, { timeout: 8000 }); assert.equal(await page.locator('.live iframe').count(), 0); await page.keyboard.press('Escape'); await page.waitForTimeout(400); };
  const without = await open('effects', {}, noPicture), page = await open('effects'); await page.route('**/paper-shaders/index.js', r => r.fulfill({ status: 404, body: '' }));
  for (const { id } of LOOKS) { await fails(without, id); await fails(page, id); }
});

test('the library is published with its licence, and every file a look asks for is there', async () => {
  const at = join(DIST, 'looks/lib/paper-shaders'); for (const name of ['LICENSE', 'NOTICE', 'index.js']) assert.ok(existsSync(join(at, name)), name);
  const plain = await open('effects', { javaScriptEnabled: false }); assert.ok(await plain.locator('a[href="https://github.com/paper-design/shaders"]').isVisible());
  for (const { id } of LOOKS) {
    assert.equal(await plain.locator(`#${id} button`).isVisible(), false); assert.ok(await plain.locator(`#${id} img`).isVisible());
    for (const options of [{}, phone]) {
      const page = await open('about', options), lost = []; page.on('response', r => { if (r.status() >= 400) lost.push(r.url()); }); await page.goto(home + `looks/${id}/demo`); await page.waitForSelector('html.ready', { timeout: 20_000 });
      assert.deepEqual(lost, []); assert.deepEqual(page.faults, []); assert.deepEqual(await page.locator('body > div').first().locator('a').evaluateAll(a => a.map(x => x.pathname)), ['/effects', '/privacy', '/imprint']);
      assert.equal(await page.locator('link[rel=icon]').count(), 1); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${id} is wider than the window`); await page.close();
    }
  }
});
