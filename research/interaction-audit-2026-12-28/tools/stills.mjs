#!/usr/bin/env node
// Still pictures only. node stills.mjs <file.html> <out folder> '<steps JSON>' [--size 1280x800] [--touch]
// Steps: ["show",css] ["move",css|x,y] ["down"] ["up"] ["click",css|x,y] ["dblclick",css] ["press",key] ["type",text]
//        ["scroll",dy] ["wait",ms] ["shot","name"]. A shot is taken 300 ms after the last step, like an ordinary screenshot tool.
import { createRequire } from 'node:module'; import { homedir } from 'node:os'; import { join, resolve } from 'node:path';
import { mkdirSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const a = process.argv.slice(2); const flag = (n, d) => { const i = a.indexOf(n); return i < 0 ? d : a.splice(i, 2)[1]; };
const [width, height] = flag('--size', '1280x800').split('x').map(Number);
const ti = a.indexOf('--touch'); const touch = ti >= 0 && !!a.splice(ti, 1);
const [file, out, steps] = a;
const { chromium } = createRequire(join(homedir(), '.cache/gdpr-audit/package.json'))('playwright');
const b = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const c = await b.newContext({ viewport: { width, height }, hasTouch: touch }); const p = await c.newPage();
  await p.goto(pathToFileURL(resolve(file)).href); mkdirSync(out, { recursive: true });
  const at = async (x, y) => { if (typeof x === 'number') return [x, y]; const r = await p.locator(x).first().boundingBox(); if (!r) throw Error('not visible: ' + x); return [r.x + r.width / 2, r.y + r.height / 2]; };
  for (const [n, x, y] of JSON.parse(steps)) {
    if (n === 'show') await p.locator(x).first().scrollIntoViewIfNeeded();
    else if (n === 'move') await p.mouse.move(...await at(x, y));
    else if (n === 'down') await p.mouse.down(); else if (n === 'up') await p.mouse.up();
    else if (n === 'click') { const q = await at(x, y); touch ? await p.touchscreen.tap(...q) : await p.mouse.click(...q); }
    else if (n === 'dblclick') await p.mouse.dblclick(...await at(x, y));
    else if (n === 'press') await p.keyboard.press(x); else if (n === 'type') await p.keyboard.type(x);
    else if (n === 'scroll') await p.mouse.wheel(0, x); else if (n === 'wait') await p.waitForTimeout(x);
    else if (n === 'shot') { await p.waitForTimeout(300); await p.screenshot({ path: join(out, x + '.png') }); }
    else throw Error('unknown step ' + n);
  }
} finally { await b.close(); }
