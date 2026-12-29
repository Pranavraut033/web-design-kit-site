// Measures how high the top of each letter lies, across its width, and prints the TOPS table of manbun.js.
//   node bake.mjs            Thousandths of an em above the baseline, one number for every 0.02 em. 0 is a gap.
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
const { chromium } = createRequire(homedir() + '/.cache/gdpr-audit/package.json')('playwright');
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  await page.goto('http://localhost:8733/research/manbun-2026-12-28/c/');
  console.log(await page.evaluate(async () => {
    const font = '800 1000px "Bricolage Grotesque"';
    await document.fonts.load(font);
    const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 1100 }), g = c.getContext('2d', { willReadFrequently: true });
    return [...'Manbu'].map((ch) => {
      g.clearRect(0, 0, 1200, 1100); g.font = font; g.fillText(ch, 100, 1000);
      const wide = g.measureText(ch).width, d = g.getImageData(0, 0, 1200, 1100).data, out = [];
      for (let x = 10; x < wide; x += 20) { let y = 0; while (y < 1000 && d[(y * 1200 + x + 100) * 4 + 3] < 128) y++; out.push(1000 - y > 300 ? 1000 - y : 0); }
      return `${ch}: [${out}],`;
    }).join('\n');
  }));
} finally { await browser.close(); }
