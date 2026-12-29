// A card keeps room for its demo before that is loaded, so nothing moves while somebody scrolls (site/src/lib/demo-heights.json).
// After a demo was added or changed: npm run build, then HEIGHTS=write node --test ../tests/site/demo-heights.test.mjs, and build again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { open } from './chrome.mjs';

const FILE = new URL('../../site/src/lib/demo-heights.json', import.meta.url);
const WIDTHS = [306, 460];   // about the narrowest and the widest demo on a usual screen. The higher of both counts

test('the room kept for each demo is as high as the demo', async () => {
  const page = await open('interactions');
  const demos = await page.evaluate(() => [...document.querySelectorAll('.sheet')].map(s => [s.id, s.querySelector('iframe').dataset.src])); await page.goto(new URL('404', page.url()).href);
  const heights = Object.fromEntries((await page.evaluate(async ([demos, widths]) => {
    const found = [], left = [...demos];
    await Promise.all(Array.from({ length: 6 }, async () => {
      for (let demo; demo = left.shift();) {
        const f = Object.assign(document.createElement('iframe'), { src: '/' + demo[1] }); f.style.cssText = 'height: 320px; border: 0'; document.body.append(f); await new Promise(r => { f.onload = r; });
        const main = f.contentDocument.querySelector('main'); main.style.paddingInline = '0'; let high = 0;
        for (const width of widths) { main.style.minHeight = ''; f.style.width = width + 'px'; await new Promise(r => setTimeout(r, 80)); main.style.minHeight = '0'; high = Math.max(high, Math.ceil(main.getBoundingClientRect().height)); }
        found.push([demo[0], high]); f.remove();
      }
    }));
    return found;
  }, [demos, WIDTHS])).sort(([a], [b]) => a < b ? -1 : 1));
  if (process.env.HEIGHTS === 'write') await writeFile(FILE, JSON.stringify(heights, null, 1) + '\n');
  const kept = JSON.parse(await readFile(FILE, 'utf8')); assert.deepEqual(Object.keys(kept), Object.keys(heights));
  assert.deepEqual(Object.keys(heights).filter(id => Math.abs(heights[id] - kept[id]) > 4), []);
});
