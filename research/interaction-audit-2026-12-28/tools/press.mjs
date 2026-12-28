// One real press per KIND of control: rest -> hover -> held -> slide off. Samples computed style every frame.
import { createRequire } from 'node:module'; import { homedir } from 'node:os'; import { join } from 'node:path';
const { chromium } = createRequire(join(homedir(), '.cache/gdpr-audit/package.json'))('playwright');
const urls = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true });
const one = async (url) => {
  const t0 = Date.now(); const p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(1500);
  const kinds = await p.evaluate(() => {
    const all = [...document.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab],[role=switch],[onclick],[tabindex="0"]')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden' && !e.disabled; });
    const by = new Map();
    for (const e of all) { const s = getComputedStyle(e), k = [e.tagName, e.type || '', e.getAttribute('role') || '', [...e.classList].filter(c => !/active|selected|current|done|on$/.test(c)).sort().join('.'), s.backgroundColor, s.fontSize, s.borderRadius].join('|'); by.has(k) ? by.get(k).push(e) : by.set(k, [e]); }
    window.__k = [...by.values()]; return { controls: all.length, kinds: window.__k.map(l => ({ n: l.length, name: (l[0].innerText || l[0].ariaLabel || l[0].id || '').trim().slice(0, 30), tag: l[0].tagName.toLowerCase(), type: l[0].type || '' })) };
  });
  const out = [];
  for (let i = 0; i < Math.min(kinds.kinds.length, 25); i++) {
    const k = kinds.kinds[i]; if (/input|select|textarea/.test(k.tag) && !/checkbox|radio|submit|button/.test(k.type)) { out.push({ ...k, skip: 'field' }); continue; }
    await p.mouse.move(2, 2);
    const box = await p.evaluate(i => { const e = window.__k[i][0]; e.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(); const x = r.x + Math.min(r.width / 2, 200), y = r.y + r.height / 2; const h = document.elementFromPoint(x, y); 
      const P = ['backgroundColor','backgroundImage','color','transform','scale','translate','boxShadow','opacity','borderTopColor','filter','textDecorationLine','textDecorationColor','outlineColor','outlineStyle','clipPath'];
      const els = [e, ...e.querySelectorAll('*')].slice(0, 12); if (e.parentElement?.tagName === 'LABEL') els.push(e.parentElement);
      window.__s = () => els.map(n => { const s = getComputedStyle(n), r = n.getBoundingClientRect(); return P.map(q => s[q]).join('~') + r.width.toFixed(1) + '/' + r.y.toFixed(1); }).join('^');
      return { x, y, hit: !!h && (e.contains(h) || h.contains(e)) }; }, i);
    if (!box.hit) { out.push({ ...k, skip: 'covered' }); continue; }
    await p.waitForTimeout(250);
    const watch = () => p.evaluate(() => { const s = window.__s; window.__t = [[performance.now(), s()]]; const f = () => { window.__t.push([performance.now(), s()]); window.__r = requestAnimationFrame(f); }; f(); });
    const stop = () => p.evaluate(() => { cancelAnimationFrame(window.__r); const t = window.__t, d = []; for (const [at, v] of t) if (!d.length || d.at(-1)[1] !== v) d.push([at, v]); return { steps: d.length - 1, last: t.at(-1)[1], ms: d.length > 1 ? Math.round(d.at(-1)[0] - d[1][0]) : 0 }; });
    await watch(); await p.mouse.move(box.x, box.y); await p.waitForTimeout(450); const hov = await stop();
    await watch(); await p.mouse.down(); await p.waitForTimeout(350); const held = await stop();
    await p.mouse.move(2, 2); await p.mouse.up(); await p.waitForTimeout(60);
    const say = v => !v.steps ? 'none' : v.steps === 1 ? 'snap' : 'eased ' + v.ms;
    out.push({ ...k, hover: say(hov), press: say(held) });
  }
  await p.context().close(); return { url, controls: kinds.controls, kinds: kinds.kinds.length, secs: ((Date.now() - t0) / 1000).toFixed(1), out };
};
const res = []; const q = [...urls]; await Promise.all([1, 2, 3].map(async () => { while (q.length) { const u = q.shift(); try { res.push(await one(u)); } catch (e) { res.push({ url: u, err: e.message.slice(0, 200) }); } } }));
await b.close(); console.log(JSON.stringify(res));
