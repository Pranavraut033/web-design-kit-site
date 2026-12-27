// The live examples on the home page, used in Chrome. node --test tests/site/*.test.mjs (run tools/build_index.py first)
// Needs Chrome and the Playwright copy that gdpr-audit installs. Requests to other hosts are blocked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(homedir() + '/.cache/gdpr-audit/node_modules/')('playwright');
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
let server, browser, home;
test.before(async () => {
  server = createServer(async (q, a) => {
    let path = join(ROOT, normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)));
    if (path.endsWith('/')) path += 'index.html';
    try { const body = await readFile(path); a.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }); a.end(body); } catch { a.writeHead(404); a.end(); }
  }).listen(0, '127.0.0.1');
  await new Promise(done => server.once('listening', done));
  home = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch({ channel: 'chrome' });
});
test.after(async () => { await browser.close(); server.close(); });

const open = async (options, path = '', slot = 0) => {
  const page = await browser.newPage(options);
  await page.route(u => u.hostname !== '127.0.0.1', r => r.abort());
  await page.goto(home + path);
  await page.locator('.slot').nth(slot).evaluate(x => x.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.waitForTimeout(1200);
  return page;
};
const state = (page, slot = 0) => page.evaluate(n => {
  const stage = document.querySelectorAll('.stage')[n], frame = [...stage.querySelectorAll('iframe')].find(f => getComputedStyle(f).visibility === 'visible');
  return { y: Math.round(scrollY), big: stage.matches(':modal'), open: stage.open, side: frame.title.split(', ').pop(), inside: Math.round(frame.contentWindow.scrollY), at: frame.contentWindow.location.pathname, again: !stage.querySelector('.again').hidden };
}, slot);
const desk = { viewport: { width: 1280, height: 800 } }, phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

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
  await page.frameLocator('.stage >> nth=1 >> iframe >> nth=1').locator('a.brand').first().click(); await page.locator('.stage').nth(1).locator('.again').waitFor({ timeout: 8000 });
  const left = await state(page, 1); assert.ok(left.again && left.at !== first.at, JSON.stringify(left));
  await page.locator('.stage').nth(1).locator('.again').click(); await page.waitForTimeout(1200);
  const back = await state(page, 1); assert.ok(!back.again && back.at === first.at, JSON.stringify(back));
});
