import { createRequire } from 'node:module'; import { homedir } from 'node:os'; import { join } from 'node:path';
const { chromium } = createRequire(join(homedir(), '.cache/gdpr-audit/package.json'))('playwright');
const start = process.argv[2], max = 12, b = await chromium.launch({ channel: 'chrome', headless: true }), t0 = Date.now();
const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); const seen = new Set([start]), q = [start], kinds = new Set(); let total = 0, n = 0;
while (q.length && n < max) { const u = q.shift(); const r = await p.goto(u, { waitUntil: 'load' }).catch(() => null); if (!r || !r.ok()) continue; n++; await p.waitForTimeout(600);
  const g = await p.evaluate(() => { const v = [...document.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab],[role=switch]')].filter(e => e.getBoundingClientRect().width > 4);
    return { k: v.map(e => { const s = getComputedStyle(e); return [e.tagName, e.type || '', e.getAttribute('role') || '', [...e.classList].sort().join('.'), s.backgroundColor, s.fontSize, s.borderRadius].join('|'); }), l: [...document.querySelectorAll('a[href]')].map(a => a.href.split('#')[0]) }; });
  const before = kinds.size; g.k.forEach(k => kinds.add(k)); total += g.k.length; console.log(new URL(u).pathname, 'controls', g.k.length, 'kinds here', new Set(g.k).size, 'new', kinds.size - before);
  for (const l of g.l) if (l.startsWith(new URL(start).origin) && !seen.has(l) && !/\.(txt|png|zip|mp4)$/.test(l)) { seen.add(l); q.push(l); } }
console.log({ screens: n, linksFound: seen.size, notVisited: q.length, total, kinds: kinds.size, secs: (Date.now() - t0) / 1000 }); await b.close();
