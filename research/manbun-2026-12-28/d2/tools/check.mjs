// Presses the buttons, and Manbun, at random moments for 90 seconds of stepped time, at several sizes, and fails if a standing foot
// slides, a bone changes its length, or a joint jumps from one frame to the next. node check.mjs (the server must run on 8733)
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
const { chromium } = createRequire(homedir() + '/.cache/gdpr-audit/')('playwright');
const SLIDE = 0.05, BONE = 0.01, JUMP = 40;   // units of the drawing (0.56 to 0.67 px). JUMP is for one frame of 1/60 s: a waved hand and its elbow come near it, legs stay under 20
const browser = await chromium.launch({ channel: 'chrome' }); let bad = 0;
try {
  await Promise.all([[1, 1280, 'arrive'], [2, 1280, 'fix'], [3, 1280, 'walk'], [4, 390, 'habit'], [5, 390, 'fix'], [6, 768, 'arrive'], [7, 320, 'walk']].map(async ([seed, width, act]) => {
    const page = await browser.newPage({ viewport: { width, height: 900 } }), errors = []; page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript((seed) => {
      let q = [], id = 0, now = 1000, s = seed; window.requestAnimationFrame = (f) => { q.push([++id, f]); return id; }; window.cancelAnimationFrame = (i) => { q = q.filter((x) => x[0] !== i); };
      Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; window.frame = () => { now += 1000 / 60; const r = q; q = []; r.forEach((x) => x[1](now)); };
    }, seed * 7919 + 3);
    await page.goto('http://localhost:8733/research/manbun-2026-12-28/d2/?act=' + act); await page.waitForTimeout(600);
    const r = await page.evaluate(() => {
      const D = manbun.debug, far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), top = { slide: 0, bone: 0, jump: 0 }; let was = null, next = 120, behind = true;
      for (let f = 0; f < 5400; f++) {
        if (f >= next) { [() => manbun.show('generic'), () => manbun.show('care'), () => manbun.rest(true), () => manbun.rest(false), () => document.querySelector('#name g[style]').dispatchEvent(new MouseEvent('click', { bubbles: true }))][Math.random() * 5 | 0](); next = f + 20 + (Math.random() ** 2 * 900 | 0); }
        frame(); const J = D.J; if (!J?.knee) continue;
        const now = [...J.knee, ...J.ankle, ...J.elbow, ...J.wrist, J.neck, J.P].map((p) => p.slice(0, 2));
        for (const i of [0, 1]) {
          const m = D.feet[i]; if (m.mode === 'plant' && m.t === 1 && !D.behind) top.slide = Math.max(top.slide, far(m.at, m.goal().slice(0, 2)));
          for (const [a, b, l] of [[J.hip[i], J.knee[i], 88], [J.knee[i], J.ankle[i], 88], [J.sh[i], J.elbow[i], 62]]) top.bone = Math.max(top.bone, Math.abs(far(a, b) - l));
        }
        if (was && !behind) now.forEach((p, i) => { top.jump = Math.max(top.jump, far(p, was[i])); });
        was = now; behind = D.behind;
      }
      return top;
    });
    const ok = !errors.length && r.slide < SLIDE && r.bone < BONE && r.jump < JUMP; if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', width, act, `slide ${r.slide.toFixed(3)}  bone ${r.bone.toFixed(3)}  jump ${r.jump.toFixed(1)}`, errors.join('; '));
  }));
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
