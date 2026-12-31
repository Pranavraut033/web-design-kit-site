// Old links to the home page, the four demos on it, and both pages without errors. cd site && npm run build && npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { browser, home, noPicture, open, phone } from './chrome.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const at = page => page.url().slice(home.length);
const top = (page, q) => page.evaluate(q => document.querySelector(q).getBoundingClientRect().top, q);

test('old links to sheets, groups and the count go on to the same place in the gallery', async () => {
  for (const [hash, place, pressed] of [['ripple', '#ripple', 'all'], ['wheel-picker', '#wheel-picker', 'all'], ['gestures', '#g-gestures', 'gestures'], ['eggs', '#eggs', 'all'], ['gallery', '#gallery', 'all']]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    await page.route(u => u.hostname !== '127.0.0.1', r => r.abort());
    await page.addInitScript(() => { const look = () => { if (document.querySelector('.hero') && getComputedStyle(document.querySelector('.hero')).visibility === 'visible') console.log('home was seen'); requestAnimationFrame(look); }; requestAnimationFrame(look); });
    const said = []; page.on('console', m => said.push(m.text()));
    await page.goto(home + 'about'); await page.goto(home + '#' + hash).catch(() => {}); await page.waitForURL('**/interactions#' + hash); await page.waitForTimeout(1500);
    if (hash === 'eggs') assert.ok(await page.locator('#eggs[open] .eggs-list').isVisible());
    else { const y = await top(page, place); assert.ok(y >= 40 && y < 180, `${hash} ${y}`); }
    assert.equal(await page.locator('.tabs [aria-pressed=true]').getAttribute('data-tab'), pressed);
    assert.ok(!said.includes('home was seen'), hash);
    await page.goBack(); assert.equal(at(page), 'about', 'Back must lead out');
  }
});

test('hashes of the home page and unknown ones stay, and a hash changed later is sent on', async () => {
  for (const hash of ['install', 'compare-h', 'support', 'library', 'manbun', 'no-such-place']) assert.equal(at(await open('#' + hash)), '#' + hash);
  const page = await open(); await page.evaluate(() => { location.hash = '#ripple'; });
  await page.waitForURL('**/interactions#ripple'); await page.goBack(); await page.waitForTimeout(800); assert.equal(at(page), '');
});

test('the install prompt is in the first screen, the same as further down and in the README, and can be copied', async () => {
  const readme = readFileSync(join(ROOT, 'kit/README.md'), 'utf8');
  for (const options of [{ viewport: { width: 1280, height: 800 } }, phone]) {
    const page = await open('', options), prompt = await page.locator('#hero-prompt').textContent(), button = page.locator('[data-copy=hero-prompt]');
    assert.equal(await page.locator('#install-prompt').textContent(), prompt); assert.ok(readme.includes('```text\n' + prompt + '\n```'), prompt);
    const b = await button.boundingBox(); assert.ok(b.y + b.height <= page.viewportSize().height, `copy button ends at ${b.y + b.height}`);
    await page.evaluate(() => { navigator.clipboard.writeText = async t => { window.copied = t; }; });
    await button.click(); assert.equal(await page.evaluate(() => window.copied), prompt); assert.equal(await button.textContent(), 'Copied');
    assert.equal((await button.boundingBox()).width, b.width);
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('blocked')); });
    await button.click(); assert.equal(await page.evaluate(() => String(getSelection())), prompt); assert.equal((await button.boundingBox()).width, b.width);
  }
});

test('the four demos on the home page: dragged, watching, held, tapped; their names lead to the gallery', async () => {
  for (const options of [{}, phone]) {
    const page = await open('', options), sheet = n => page.locator('.library .sheet').nth(n), frame = n => sheet(n).frameLocator('iframe');
    const show = async n => { await sheet(n).locator('iframe').evaluate(f => f.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(1800); };
    const middle = async box => { const b = await box.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    assert.equal(await page.locator('.library .sheet[id]').count(), 0);
    const names = await page.locator('.library .sheet h3 a').evaluateAll(a => a.map(x => x.getAttribute('href')));
    assert.deepEqual(names, ['lanyard-badge', 'reactive-mascot', 'hold-to-confirm', 'jelly-toggle'].map(i => 'interactions#' + i));

    await show(2); await page.mouse.move(...await middle(frame(2).locator('button').first())); await page.mouse.down(); await page.waitForTimeout(2500); await page.mouse.up();
    assert.equal(await frame(2).locator('#label').textContent(), 'Deleted');

    await show(0); const badge = frame(0).locator('#badge'), from = await middle(badge);
    await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move(from[0] + 50, from[1] + 10, { steps: 6 }); await page.waitForTimeout(300);
    assert.ok((await middle(badge))[0] - from[0] > 20, 'the badge did not come along'); await page.mouse.up();

    await show(3); const toggle = frame(3).locator('button').first(), before = await toggle.getAttribute('aria-checked');
    if (options === phone) await toggle.tap(); else await toggle.click(); assert.notEqual(await toggle.getAttribute('aria-checked'), before);

    await show(1); const eyes = () => frame(1).locator('svg').first().innerHTML(), calm = await eyes(), [x, y] = await middle(frame(1).locator('svg').first());
    if (options === phone) await (await page.context().newCDPSession(page)).send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + 60, y: y + 40 }] });   // a finger that rests there
    else await page.mouse.move(x + 90, y + 60, { steps: 5 });
    await page.waitForTimeout(500); assert.notEqual(await eyes(), calm, 'nobody looked');
    if (options === phone) { await page.touchscreen.tap(...await middle(frame(1).locator('button').first())); await page.waitForTimeout(300); assert.match(await frame(1).locator('body').innerText(), /Fill in both fields/); }
    assert.deepEqual(page.faults, []);
  }
});

for (const path of ['', 'interactions', 'effects']) test(`no errors from top to bottom: /${path}`, async () => {
  for (const [options, before] of [[{}], [phone], [{ reducedMotion: 'reduce' }], [{}, noPicture]]) {
    const page = await open(path, options, before), missing = []; page.on('response', r => { if (r.status() >= 400) missing.push(r.url()); });
    await page.evaluate(async () => { const end = Math.min(9000, document.documentElement.scrollHeight); for (let y = 0; y < end; y += 500) { scrollTo({ top: y, behavior: 'instant' }); await new Promise(r => setTimeout(r, 120)); } });
    assert.equal(await page.locator('h1').count(), 1); assert.deepEqual([...page.faults, ...missing], []);
  }
});

const PAGES = ['', 'interactions', 'effects', 'about', 'how-it-was-built', 'privacy', 'datenschutz', 'imprint', 'impressum', '404'];
test('the menu is the same at the same place on every page, and marks the page you are on', async () => {
  assert.equal((await fetch(home + 'interactions.html')).status, 200, 'the address with .html');
  const seen = {};
  for (const path of PAGES) {
    const page = await open(path);
    for (const wide of [1280, 390, 320]) {
      await page.setViewportSize({ width: wide, height: 800 });
      const menu = await page.evaluate(() => ({ links: [...document.querySelectorAll('.bar a')].map(a => [a.textContent.trim(), Math.round(a.getBoundingClientRect().left), Math.round(a.getBoundingClientRect().right)]), here: [...document.querySelectorAll('.bar [aria-current=page]')].map(a => a.pathname.slice(1)), sideways: document.documentElement.scrollWidth - innerWidth }));
      // The page cuts off what sticks out, so its width alone does not show it.
      const links = menu.links; assert.ok(links.every(([, left, right], i) => right <= wide && left >= (links[i - 1]?.[2] ?? 0) - 1), `${path} ${wide} ${JSON.stringify(links)}`);
      assert.equal(JSON.stringify(links), seen[wide] ??= JSON.stringify(links), `${path} ${wide}`); assert.equal(menu.sideways, 0, path);
      assert.deepEqual(menu.here, PAGES.indexOf(path) < 5 ? [path] : [], path);
    }
    await page.close();
  }
});

test('the search beside the menu does not push it at any width of a phone', async () => {
  const [plain, search] = [await open('about', phone), await open('interactions', phone)];
  for (let width = 320; width <= 720; width += width < 440 ? 5 : 20) {
    const [a, b] = await Promise.all([plain, search].map(async page => { await page.setViewportSize({ width, height: 700 }); return page.evaluate(() => [...document.querySelectorAll('.bar nav a')].map(l => Math.round(l.getBoundingClientRect().left))); }));
    assert.deepEqual(b, a, `${width}`);
  }
});

test('the menu stays while the gallery is read, and a pressed group that the search has not is in the address', async () => {
  for (const options of [{}, phone]) {
    const page = await open('interactions', options); await page.evaluate(() => scrollTo({ top: 3000, behavior: 'instant' })); await page.waitForTimeout(600);
    assert.deepEqual(await page.evaluate(() => [document.querySelector('.pegbar').getBoundingClientRect().top, document.querySelector('.finder').getBoundingClientRect().top]), [0, 48]);
    await page.fill('#q', 'ripple'); await page.waitForTimeout(400); await page.locator('.tabs button[data-tab=scroll]').click(); await page.waitForTimeout(400);
    assert.equal(at(page), 'interactions#scroll'); assert.equal(await page.inputValue('#q'), '');
  }
});

test('the search on a phone opens over the menu and closes again', async () => {
  const page = await open('interactions', phone), wide = () => page.locator('.search').evaluate(e => e.offsetWidth);
  assert.equal(await wide(), 36); await page.locator('#q').tap(); assert.ok(await wide() > 250);
  await page.keyboard.type('ripple'); await page.locator('h1').tap(); assert.ok(await wide() > 250, 'the word stays in sight');
});

test('the menu leads to the ticket with two ways to support, and ticket and footer keep the edges of the menu', async () => {
  for (const path of PAGES.slice(0, 5)) {
    const page = await open(path); await page.locator('.bar a', { hasText: 'Support' }).click(); await page.waitForTimeout(3000);
    const at = await page.evaluate(() => { const box = q => { const b = document.querySelector(q).getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right)]; }; return { top: document.querySelector('#support').getBoundingClientRect().top, high: innerHeight, edges: [box('#support'), [box('#foot p')[0], box('#foot nav')[1]]], bar: [box('.brand')[0], box('.bar nav')[1] - 10] }; });
    assert.ok(at.top > 0 && at.top < at.high - 100, `${path} ${at.top}`); for (const edge of at.edges) assert.deepEqual(edge, at.bar, path);
    assert.deepEqual(await page.locator('#support a').evaluateAll(a => a.map(x => x.href)), ['https://github.com/sponsors/Pranavraut033', 'https://ko-fi.com/pranavraut']);
  }
});

test('the skills on the About page are the folders of the kit, and every page says that number', async () => {
  const folders = readdirSync(join(ROOT, 'kit/skills')).filter(f => existsSync(join(ROOT, 'kit/skills', f, 'SKILL.md'))), page = await open('about');
  assert.deepEqual((await page.locator('[id^=skill-]').evaluateAll(l => l.map(e => e.id.slice(6)))).sort(), folders.sort());
  for (const path of PAGES.slice(0, 5)) {
    await page.goto(home + path); const text = await page.evaluate(() => document.head.querySelector('[name=description]').content + ' ' + document.body.innerText);
    assert.doesNotMatch(text, /\b(fourteen|fifteen|sixteen|seventeen|eighteen) (skills|jobs)/i, path);
    for (const [said, number] of text.matchAll(/(\d+) skills\b/g)) if (!text.includes(`said ${said}`)) assert.equal(+number, folders.length, `${path}: ${said}`);
  }
});

test('the count of the eggs is a tab at the edge: a press opens its list, Escape or a press beside it closes it', async () => {
  for (const options of [{}, phone]) {
    const page = await open('interactions', options), list = page.locator('.eggs-list'), tab = page.locator('#eggs summary'), { width, height } = page.viewportSize();
    const inside = async part => { const b = await part.boundingBox(); assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= width + 1 && b.y + b.height <= height, JSON.stringify(b)); return b; };
    const edge = await inside(tab); assert.ok(edge.height > edge.width * 2 && edge.x + edge.width >= width - 1); assert.equal(await page.locator('#eggs-count').textContent(), '0 of 8 found');
    await tab.click(); await inside(list); await page.keyboard.press('Escape'); assert.ok(!await list.isVisible());
    await page.fill('#q', 'generic ui'); await page.keyboard.press('Escape'); await tab.click(); assert.equal(await page.locator('#eggs-count').textContent(), '1 of 8 found');
    await inside(list); assert.deepEqual(await page.locator('.eggs li.got').allTextContents(), ['Generic UI']);
    await page.mouse.click(5, height / 2); assert.ok(!await list.isVisible()); assert.deepEqual(page.faults, []);
  }
});

test('the switch over a live example stands level with the words and buttons beside it', async () => {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 2000, height: 800 }, { width: 768, height: 1024 }]) {
    const page = await open('', { viewport }), middles = await page.locator('.stage-bar').first().evaluate(bar => [...bar.children].filter(x => x.offsetHeight).map(x => x.offsetTop + x.offsetHeight / 2));
    assert.ok(middles.length > 1 && Math.max(...middles) - Math.min(...middles) <= 1.5, middles.join());
  }
});
