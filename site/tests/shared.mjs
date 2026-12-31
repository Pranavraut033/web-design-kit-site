// What the tests of the stage share: where the sheets lie, and how to use "Who does what".
import assert from 'node:assert/strict';

export const GALLERY = 'interactions';
// Where the sheets lie in the layout, without the slight angle at which they hang.
export const lying = page => page.evaluate(() => [...document.querySelectorAll('.sheet')].filter(s => s.offsetParent).map(s => {
  let x = 0, y = 0; for (let e = s; e; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
  return { id: s.id, x, y, r: x + s.offsetWidth, b: y + s.offsetHeight };
}));
export const overlaps = all => all.flatMap((a, i) => all.slice(i + 1).filter(b => a.x < b.r && b.x < a.r && a.y < b.b && b.y < a.b).map(b => a.id + ' and ' + b.id));

// Counts the pictures that are finished on the canvas, and the calls for a next frame.
export const counted = () => {
  window.pictures = window.calls = 0; const get = HTMLCanvasElement.prototype.getContext, ask = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = f => { calls++; return ask(f); };
  HTMLCanvasElement.prototype.getContext = function (...how) { const gl = get.apply(this, how); if (how[0] === 'webgl2' && gl && !gl.told) { gl.told = true; let screen = true; const bind = gl.bindFramebuffer, draw = gl.drawArrays;
    gl.bindFramebuffer = (to, frame) => { screen = !frame; bind.call(gl, to, frame); }; gl.drawArrays = (...what) => { draw.apply(gl, what); if (screen) pictures++; }; } return gl; };
};

// Where "Who does what" is, and where each name stands. Names that cannot be seen are left out.
export const tour = page => page.evaluate(() => {
  const all = [...document.querySelectorAll('.rig ol > li')], rig = document.querySelector('.rig'), top = rig.getBoundingClientRect().top, x = parseFloat(rig.style.getPropertyValue('--x'));
  const names = all.map((li, i) => { const e = li.querySelector('.name'), r = e.getBoundingClientRect(); return { id: i, x: r.left, r: r.right, y: r.top, b: r.bottom, seen: +getComputedStyle(e).opacity }; }).filter(n => n.seen > 0.05);
  return { goal: all.findIndex(li => li.querySelector('[aria-current=true]')), here: all.flatMap((li, i) => li.matches('.here') ? [i] : []), names, top, x };
});
export const toJobs = (page, screens = 0) => page.evaluate(by => scrollTo({ top: document.querySelector('.jobs').getBoundingClientRect().top + scrollY + by * innerHeight, behavior: 'instant' }), screens);
export const arrived = (page, i) => page.locator('.rig ol > li').nth(i).and(page.locator('.here')).waitFor({ timeout: 9000 });
export const slideTo = (page, i) => page.locator('.tour-row input').evaluate((e, i) => { e.value = i + 1; e.dispatchEvent(new Event('input', { bubbles: true })); }, i);
// At this step and nowhere else: its title is lit, is the largest one, and stands where it should.
export const at = async (page, i) => {
  await arrived(page, i); await page.waitForTimeout(500);
  await page.waitForFunction(i => { const r = document.querySelectorAll('.rig .name')[i].getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - parseFloat(document.querySelector('.rig').style.getPropertyValue('--x'))) < 12; }, i, { timeout: 5000 }).catch(() => {});
  const now = await tour(page), n = now.names.find(n => n.id === i), high = n => n.b - n.y;
  assert.deepEqual([now.goal, now.here], [i, [i]]); assert.ok(Math.abs(now.top) < 2, `the section is not pinned: ${now.top}`);
  assert.ok(Math.abs((n.x + n.r) / 2 - now.x) < 25, JSON.stringify(n)); assert.ok(now.names.every(o => o === n || high(o) < high(n) / 2.5), 'the lit name is the largest by far');
};
// Writes down every step the camera is sent to, and "out" while the section is not pinned.
export const record = page => page.evaluate(() => { window.route = []; const jobs = document.querySelector('.jobs'), row = document.querySelector('.tour-row input'); const look = () => { const r = jobs.getBoundingClientRect(), now = r.top > 2 || r.bottom < innerHeight - 2 ? 'out' : row.value - 1; if (route.at(-1) !== now) route.push(now); }; look(); new MutationObserver(look).observe(jobs, { subtree: true, attributeFilter: ['aria-current'] }); addEventListener('scroll', look); });
export const route = page => page.evaluate(() => window.route);
export const count = page => page.locator('.rig ol > li').count();
export const flick = (touch, by, speed) => touch.send('Input.synthesizeScrollGesture', { x: 200, y: by < 0 ? 700 : 250, yDistance: by, speed, gestureSourceType: 'touch', preventFling: false });
