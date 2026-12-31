// Chrome and a small server for the tests here. They run on the built site: npm run build, then npm test, both in site/.
// SITE_DIST names another folder to test. Needs Chrome and the Playwright copy that gdpr-audit installs.
import test from 'node:test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(homedir() + '/.cache/gdpr-audit/node_modules/')('playwright');
export const DIST = process.env.SITE_DIST || fileURLToPath(new URL('../dist/', import.meta.url));
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
export let server, browser, home;
test.before(async () => {
  server = createServer(async (q, a) => {
    let path = join(DIST, normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)));
    if (path.endsWith('/')) path += 'index.html'; else if (!extname(path)) path += '.html';   // the host serves about.html at /about too
    try { const body = await readFile(path); a.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }); a.end(body); } catch { a.writeHead(404); a.end(); }
  }).listen(0, '127.0.0.1');
  await new Promise(done => server.once('listening', done));
  home = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch({ channel: 'chrome' });
});
test.after(async () => { await browser.close(); server.close(); });
test.afterEach(() => Promise.all(browser.contexts().map(c => c.close())));   // a page left open keeps drawing its stage and slows the next test

export const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
// The picture of the stage is there, if the page has one, and the page has kept its height and its place for 300 ms.
const settled = page => page.waitForFunction(() => {
  const root = document.documentElement, world = document.querySelector('.world'), now = [scrollY, root.scrollHeight].join();
  if (window.wasAt?.[0] !== now) window.wasAt = [now, performance.now()];
  return (!world || root.matches('.nolight') || world.matches('.on')) && document.fonts.status === 'loaded' && performance.now() - wasAt[1] > 300;
}, null, { polling: 50, timeout: 15000 });
// Opens a page of the site. Requests to other hosts are blocked and errors on the page are collected in page.faults.
export const open = async (path = '', options = {}, before) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 }, ...options });
  page.faults = []; page.on('pageerror', e => page.faults.push(e.message));
  await page.route(u => u.hostname !== '127.0.0.1', r => r.abort());
  if (before) await page.addInitScript(before);
  await page.goto(home + path); if (options.javaScriptEnabled !== false) await settled(page);
  return page;
};
export const noPicture = () => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : get.call(this, kind, ...rest); }; };
