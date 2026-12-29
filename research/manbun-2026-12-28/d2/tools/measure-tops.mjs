// Prints how high the ink of each letter of "Manbun" stands above the baseline, one number (1/100 em) per 1/40 em of width.
// The result is the TOPS table in manbun.js. Run again if the heading font or its weight changes: node measure-tops.mjs
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
const { chromium } = createRequire(homedir() + '/.cache/gdpr-audit/')('playwright');
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  await page.goto('http://localhost:8733/research/manbun-2026-12-28/c/');
  console.log(await page.evaluate(async () => {
    await document.fonts.ready;
    const px = 800, c = Object.assign(document.createElement('canvas'), { width: 1200, height: 1000 }).getContext('2d', { willReadFrequently: true });
    return [...'Manbu'].map((ch) => {
      c.clearRect(0, 0, 1200, 1000); c.font = `800 ${px}px "Bricolage Grotesque"`; c.fillText(ch, 0, 900);
      const wide = c.measureText(ch).width, tops = [];
      for (let x = 0; x < wide; x += px / 40) {
        const d = c.getImageData(x + px / 80, 0, 1, 900).data; let y = 0;
        while (y < 900 && d[y * 4 + 3] < 128) y++;
        tops.push(Math.round((900 - y) / px * 100));
      }
      return `${ch}: '${tops.join(' ')}',  // ${(wide / px).toFixed(3)} em wide`;
    }).join('\n');
  }));
} finally { await browser.close(); }
