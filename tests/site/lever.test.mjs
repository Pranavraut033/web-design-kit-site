// The brass switch on the home page: starts on the right, goes left and back once by itself, stays where a visitor throws it, and goes back when the page is scrolled on.
// cd site && npm run build && npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { browser, home } from './chrome.mjs';
const open = async (options = {}, before) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, ...options });
  await page.route(u => u.hostname !== '127.0.0.1', r => r.abort());
  if (before) await page.addInitScript(before);
  await page.goto(home);
  return page;
};
const lever = page => page.evaluate(() => ({ turn: document.getElementById('arm').getAttribute('transform'), kit: document.getElementById('lever').getAttribute('aria-checked') === 'true', height: document.documentElement.scrollHeight }));

test('drawn on the right before any script runs', async () => {
  const page = await open({ javaScriptEnabled: false });
  assert.equal(await page.locator('#arm').getAttribute('transform'), 'rotate(34)');
});
// When the switch goes over, by the page's own clock: a slow computer can lose seconds before the test looks.
const timed = () => { window.throws = []; new MutationObserver(all => all.forEach(m => m.target.id === 'lever' && throws.push(performance.now()))).observe(document, { subtree: true, attributeFilter: ['aria-checked'] }); };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
for (const [name, options] of [['desktop', {}], ['phone', PHONE]]) {
  test(`goes left once by itself and comes back two seconds later, and the page does not jump: ${name}`, async () => {
    const page = await open(options, timed), first = await lever(page); assert.equal(first.kit, true);
    await page.waitForFunction(() => document.querySelector('#bench.plain') && document.getElementById('arm').getAttribute('transform') === 'rotate(-34)', null, { timeout: 6000 });
    const waited = await page.evaluate(() => throws[0] - performance.getEntriesByType('navigation')[0].domInteractive); assert.ok(waited > 2000, `it went over after ${waited} ms`);
    assert.equal((await lever(page)).height, first.height);
    await page.waitForTimeout(3000); assert.deepEqual(await lever(page), first);
    await page.waitForTimeout(6000); assert.equal((await lever(page)).kit, true, 'it swings a second time');
    await page.locator('#lever').press('Enter'); await page.waitForTimeout(6000); assert.equal((await lever(page)).kit, false, 'thrown by a hand it stays');
  });
}
test('whoever takes the switch while it shows the other side keeps it', async () => {
  const page = await open(); await page.locator('#bench.plain').waitFor({ timeout: 8000 });
  await page.locator('.throw [data-side="1"]').click(); await page.waitForTimeout(600); await page.locator('.throw [data-side="-1"]').click(); await page.waitForTimeout(4000);
  assert.equal((await lever(page)).kit, false);
});
test('stays put after someone uses the app, and with reduced motion', async () => {
  const used = await open();   // used at once: the switch goes over by itself after 3.5 seconds, and opening the second page takes some of them
  await used.locator('#app-list button').first().click(); await used.mouse.move(5, 5);
  const calm = await open({ reducedMotion: 'reduce' }); await calm.waitForTimeout(5000);
  assert.equal((await lever(used)).kit, true); assert.equal((await lever(calm)).kit, true);
});
test('waits while the mouse is over the app', async () => {
  const page = await open(); await page.locator('.app-title').hover(); await page.waitForTimeout(5000);
  assert.equal((await lever(page)).kit, true);
  await page.mouse.move(5, 5); await page.waitForTimeout(2000); assert.equal((await lever(page)).kit, false);
});

test('goes back to the kit after a short scroll, however it was thrown, and stays there', async () => {
  const ways = { hand: page => page.locator('.throw [data-side="-1"]').click(), keyboard: page => page.locator('#lever').press('ArrowLeft') };
  for (const options of [{}, PHONE, { reducedMotion: 'reduce' }]) for (const [how, throwIt] of Object.entries(ways)) {
    const page = await open(options), name = `${how} ${JSON.stringify(options)}`; await page.waitForTimeout(500);
    await throwIt(page); await page.waitForTimeout(700);
    const there = await lever(page); assert.equal(there.kit, false, name);
    const by = part => page.evaluate(p => scrollBy({ top: p * innerHeight, behavior: 'instant' }), part);
    await by(0.1); await page.waitForTimeout(700); assert.equal((await lever(page)).kit, false, name + ': too early');
    await by(0.08); await page.waitForTimeout(700);
    assert.deepEqual(await lever(page), { turn: 'rotate(34)', kit: true, height: there.height }, name);
    await page.close();
  }
});
test('a page opened further down, or left in the middle of a swing, is not seen generic', async () => {
  const page = await open();
  await page.evaluate(() => { document.querySelector('[data-side="-1"]').click(); setTimeout(() => scrollTo({ top: 4000, behavior: 'instant' }), 60); });
  await page.waitForTimeout(900); await page.waitForFunction(() => !document.querySelector('#bench').classList.contains('plain'), null, { timeout: 4000 });   // a slow computer is still swinging it
  const deep = await browser.newPage({ viewport: { width: 1280, height: 800 } }); await deep.goto(home + '#library'); await deep.waitForTimeout(1500); assert.equal((await lever(deep)).kit, true);
});
