// The real page in Chrome: errors, sideways scroll, contrast-free facts only a browser knows. node browser.mjs <folder for pictures> (the server must run on 8733)
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
const { chromium } = createRequire(homedir() + '/.cache/gdpr-audit/')('playwright'), out = process.argv[2] || '.', url = 'http://localhost:8733/research/manbun-2026-12-28/final/';
const browser = await chromium.launch({ channel: 'chrome' }); let bad = 0; const say = (ok, ...t) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', ...t); };
const open = async (o = {}, q = '') => { const p = await browser.newPage({ viewport: { width: 1280, height: 860 }, ...o }); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); p.on('request', (r) => { if (!/localhost|^data:/.test(r.url())) p.errs.push('outside request ' + r.url()); }); await p.goto(url + q); return p; };
try {
  for (const width of [320, 390, 768, 1280, 1920]) {   // the resting pose, and nothing to scroll sideways
    const p = await open({ viewport: { width, height: 860 } }, '?act=still'); await p.waitForTimeout(2500);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); await p.screenshot({ path: `${out}/rest-${width}.png` });
    const head = await p.evaluate(() => { const e = document.querySelector('#name svg g[id$="behind"]') && [...document.querySelectorAll('#name path[fill="#2B1022"]')]; return e.length; });
    say(over <= 0 && !p.errs.length && head, `${width} px`, `sideways ${over}`, p.errs.join('; ')); await p.close();
  }
  { const p = await open(); await p.waitForTimeout(1500); const t = await p.evaluate(() => { const h = document.querySelector('h2'), r = document.createRange(); r.selectNodeContents(h); getSelection().removeAllRanges(); getSelection().addRange(r); return [h.textContent, getSelection().toString(), h.getAttribute('aria-label')]; });
    say(t.every((x) => x === 'Meet Manbun'), 'one name, read, selected and copied:', JSON.stringify(t));
    await p.click('[data-show="generic"]'); await p.waitForFunction(() => document.querySelector('.said').textContent, null, { timeout: 30000 }); say(true, 'a button pressed during the arrival is played'); await p.evaluate(() => manbun.stop()); await p.waitForTimeout(300);
    say(await p.evaluate(() => document.querySelector('#name').innerHTML === 'Manbun') && !p.errs.length, 'stop() leaves the plain heading', p.errs.join('; ')); await p.close(); }
  { const p = await open({ reducedMotion: 'reduce' }); await p.waitForTimeout(800); await p.screenshot({ path: `${out}/calm.png` }); for (const k of ['generic', 'care']) { await p.click(`[data-show="${k}"]`); await p.waitForTimeout(300); await p.screenshot({ path: `${out}/calm-${k}.png` }); } say(!p.errs.length && !(await p.isVisible('.quiet')), 'reduced motion', p.errs.join('; ')); await p.close(); }
  { const p = await open({ javaScriptEnabled: false }); await p.screenshot({ path: `${out}/nojs.png` }); say(true, 'without JavaScript: see nojs.png'); await p.close(); }
  { const p = await open({}, '?act=walk'); await p.waitForTimeout(2500); const [med, cost] = await p.evaluate(() => new Promise((done) => { const t = [], raf = window.requestAnimationFrame; let last = 0, n = 0; const f = (now) => { if (last) t.push(now - last); last = now; if (n++ < 200) raf(f); else done([t.sort((a, b) => a - b)[t.length >> 1], t[t.length * 0.95 | 0]]); }; raf(f); }));
    console.log(`     walking: median frame ${med.toFixed(1)} ms, 95 of 100 under ${cost.toFixed(1)} ms`); await p.close(); }
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
