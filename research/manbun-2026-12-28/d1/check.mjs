// Runs the body on its own clock and looks for sliding feet, joints that jump and acts that hang.
//   node check.mjs [url]     Exit 1 when something is wrong. Lengths are in screen pixels.
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
const { chromium } = createRequire(homedir() + '/.cache/gdpr-audit/package.json')('playwright');
const url = process.argv[2] || 'http://localhost:8733/research/manbun-2026-12-28/d1/';
const browser = await chromium.launch({ channel: 'chrome' });
let bad = 0;
const probe = async ([act, seconds, clicks, seed]) => {
  const m = manbun._; m.pause();
  let r = seed; Math.random = () => (r = (r * 16807) % 2147483647) / 2147483647;
  m.begin(act);
  const top = {}, old = {}, S = m.S; let t = 0, slide = 0, stretch = 0, clock = clicks ? 1.5 : 1e9, pressed = 0; const nan = [];
  const edge = -0.54 * parseFloat(getComputedStyle(document.getElementById('name')).fontSize) / S;
  m.each = () => {
    t += 1 / 240; if (m.sit === 'hang' && m.C.py.v > edge + 150) { for (const k in old) delete old[k]; return; }   // still hidden behind the letters
    const now = { knee0: m.B.knee[0], knee1: m.B.knee[1], elbow0: m.hands[0].elbow, elbow1: m.hands[1].elbow, hand0: m.hands[0].end, hand1: m.hands[1].end, foot0: m.foot[0].end, foot1: m.foot[1].end, head: m.B.head, hip: [m.C.px.v, m.C.py.v], neck: m.B.neck };
    for (const k in now) {
      const [x, y] = now[k]; if (!isFinite(x + y)) { nan.push(k + '@' + t.toFixed(2)); continue; }
      const o = old[k]; if (o) { const vx = (x - o.x) * 240 * S, vy = (y - o.y) * 240 * S, jump = o.vx === undefined ? 0 : Math.hypot(vx - o.vx, vy - o.vy); if (jump > (top[k]?.jump || 0)) top[k] = { jump: Math.round(jump), t: +t.toFixed(2), on: `${m.sit}/${m.foot.map((f) => f.mode[0] + f.pitch.v.toFixed(1)).join('')}` }; old[k] = { x, y, vx, vy }; } else old[k] = { x, y };
    }
    for (const f of m.foot) if (f.mode === 'plant') slide = Math.max(slide, Math.hypot(f.end[0] - f.x.v, f.end[1] - f.y.v) * S);   // the drawn foot against the place it stands on
  };
  while (t < seconds) { if (t > clock) { m.show(Math.random() < 0.5 ? 'generic' : 'care'); pressed++; clock = t + 0.15 + Math.random() * (Math.random() < 0.4 ? 1 : 7); } m.tick(0.05); }
  m.each = null;
  return { act: act || 'visit', pressed, slide: +slide.toFixed(2), nan: nan.slice(0, 3), busy: m.busy, top };
};
try {
  const jobs = [['walk', 25, 0, 7], ['fix', 30, 0, 11], ['habit', 40, 0, 5], ['generic', 25, 0, 3], ['care', 25, 0, 4], ['', 120, 0, 21], ['walk', 60, 1, 9], ['fix', 60, 1, 77], ['', 60, 1, 13], ['', 60, 1, 99], ['', 60, 1, 5], ['habit', 60, 1, 31]];
  const rows = await Promise.all(jobs.map(async (job, i) => { const page = await browser.newPage({ viewport: i % 3 === 2 ? { width: 390, height: 844 } : { width: 1280, height: 900 } }); page.on('pageerror', (e) => { bad++; console.log('ERROR', job[0], e.stack.split('\n').slice(0, 4).join(' ')); }); await page.goto(url); await page.evaluate(() => manbun.ready); return page.evaluate(probe, job).catch((e) => { bad++; return { act: job[0], failed: e.message.slice(0, 400) }; }); }));
  for (const r of rows) {
    const jumps = Object.entries(r.top || {}).filter(([, v]) => v.jump > (r.pressed ? 600 : 420));
    if (r.slide > (r.pressed ? 3 : 1) || r.nan?.length || jumps.length) bad++;
    console.log(r.act.padEnd(8), r.failed || `presses ${r.pressed}, foot off its place ${r.slide} px${r.nan.length ? ', NOT A NUMBER ' + r.nan : ''}, jumps of speed: ${jumps.map(([k, v]) => `${k} ${v.jump}@${v.t} ${v.on}`).join(', ') || 'none'}`);
  }
  // Presses in the real page, on the real clock: before anything is ready, below the fold, and while the page is being tipped
  const say = (ok, what) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', what); };
  const open = async (options = {}) => { const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, ...options })).newPage(); page.on('pageerror', (e) => { bad++; console.log('ERROR', e.message); }); await page.goto(url); return page; };
  await Promise.all([
    (async () => { const page = await open(); await page.evaluate(() => { document.querySelector('main').style.marginTop = '2000px'; manbun.show('care'); }); await page.waitForTimeout(500); await page.evaluate(() => scrollTo(0, 2000)); await page.waitForTimeout(16000); say(await page.evaluate(() => manbun._.sit !== 'hang' && !!document.querySelector('.said').textContent), 'pressed before the section was seen: climbs up and answers'); })(),
    (async () => { const page = await open(); await page.evaluate(() => manbun.rest(true)); await page.waitForTimeout(1500); say(await page.evaluate(() => manbun._.sit === 'sit' && !manbun._.busy), '"Sit still" at once: seated, no arrival'); })(),
    (async () => { const page = await open({ reducedMotion: 'reduce' }); await page.waitForTimeout(400); const before = await page.evaluate(() => manbun._.busy); await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.waitForTimeout(400); say(!before && await page.evaluate(() => manbun._.busy), 'reduced motion switched off: the acts go on'); })(),
    (async () => {
      const page = await open(); await page.evaluate(() => manbun.ready);
      const left = await page.evaluate(async () => {
        const m = manbun._, out = []; m.pause();
        for (const [k, wait] of [0.05, 0.3, 0.6, 0.8, 1, 1.2, 1.4, 1.7].entries()) for (const how of ['care', 'click', 'rest']) {
          m.begin('generic'); let t = 0; while (!(m.page && m.page.mode === 'tip') && t++ < 600) m.tick(0.05); m.tick(wait);
          const old = document.querySelector('[data-p=pages] > g'); if (how === 'care') await m.show('care'); else if (how === 'rest') manbun.rest(true); else document.querySelector('.fig').dispatchEvent(new MouseEvent('click', { bubbles: true }));
          m.pause(); m.go(); m.tick(6); if (old?.isConnected) out.push(how + '@' + wait); if (how === 'rest') manbun.rest(false); m.pause();
        } return out; });
      say(!left.length, `broken off while tipping the page, 24 ways: ${left.length ? 'still there after ' + left : 'the old page is always gone'}`);
    })(),
  ]);
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
