'use strict';
const HABITS = [
  // id, name, sample: chance of a mark, current run before today, an older longest run, marked today
  ['walk', 'Walk round the block', .8, 11, 23, false],
  ['read', 'Read ten pages', .7, 4, 16, true],
  ['stretch', 'Stretch for five minutes', .55, 0, 9, false],
  ['water', 'Water before coffee', .92, 19, 19, true],
  ['phone', 'Phone out of the bedroom', .65, 2, 12, false],
];
const KEY = 'evenly.v1';
const $ = (id) => document.getElementById(id);
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const now = new Date();
const TODAY = iso(now);
const day = (back) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - back, 12);
const DAYS = Array.from({ length: 30 }, (_, i) => day(29 - i));

// steady pseudo-random numbers, so a sample mark looks the same on every visit
function rnd(seed) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) ^ (h >>> 13); return ((h >>> 0) % 1000) / 1000; };
}
// a hand-made cross: two strokes, each a little off, in a 100 by 100 square
function cross(seed) {
  const r = rnd(seed), j = () => Math.round((r() - .5) * 16), lean = Math.round((r() - .3) * 10);
  return [
    [[24 + j() + lean, 24 + j()], [50 + j() / 3, 50 + j() / 3], [76 + j() - lean, 77 + j()]],
    [[76 + j() + lean, 23 + j()], [50 + j() / 3, 50 + j() / 3], [24 + j() - lean, 77 + j()]],
  ];
}
const d = (points) => 'M' + points.map((p) => p.join(' ')).join('L') + (points.length === 1 ? 'l.1 0' : '');

// streak now (still alive if today is not marked yet) and longest streak ever
function runs(marks, today = now) {
  const has = (k) => Object.hasOwn(marks, k);
  const back = (n) => iso(new Date(today.getFullYear(), today.getMonth(), today.getDate() - n, 12));
  let current = 0;
  for (let n = has(back(0)) ? 0 : 1; has(back(n)); n++) current++;
  let longest = 0, len = 0, prev = '';
  for (const k of Object.keys(marks).sort()) {
    const [y, m, dd] = k.split('-').map(Number);
    len = prev === iso(new Date(y, m - 1, dd - 1, 12)) ? len + 1 : 1;
    longest = Math.max(longest, len);
    prev = k;
  }
  return { current, longest };
}
{ // self-check
  const t = runs({ '2026-02-27': 1, '2026-02-28': 1, '2026-03-01': 1, '2026-03-05': 1 }, new Date(2026, 2, 2, 12));
  console.assert(t.current === 3 && t.longest === 3, 'runs() is wrong', t);
}

function sample() {
  const marks = {};
  for (const [id, , p, run, longest, today] of HABITS) {
    const m = (marks[id] = {}), r = rnd(id);
    for (let n = 1; n <= 90; n++) if (r() < p) m[iso(day(n))] = 1;
    for (let n = 1; n <= run; n++) m[iso(day(n))] = 1;
    delete m[iso(day(run + 1))];
    if (longest > run) { // an older long run, before the month on show
      for (let n = 40; n < 40 + longest; n++) m[iso(day(n))] = 1;
      delete m[iso(day(39))];
      delete m[iso(day(40 + longest))];
    } else {
      // nothing older may beat the current run
      let len = 0;
      for (let n = run + 2; n <= 90; n++) { len = m[iso(day(n))] ? len + 1 : 0; if (len >= run) { delete m[iso(day(n))]; len = 0; } }
    }
    if (today) m[TODAY] = 1;
  }
  return marks;
}

const validStroke = (s) => Array.isArray(s) && s.length && s.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite));
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && HABITS.every(([id]) => saved[id] && typeof saved[id] === 'object')) return saved;
  } catch { /* unreadable or blocked: fall back to the sample */ }
  return null;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(marks)); }
  catch { $('saved').textContent = 'Not saved: this browser is blocking storage. Marks last until you close the page.'; }
}
let marks = load();
if (!marks) { marks = sample(); save(); }

// the strokes of one day: what you drew, or a sample cross
function strokes(id, key) {
  const v = marks[id][key];
  return Array.isArray(v) && v.every(validStroke) ? v : cross(id + key);
}
const boxInk = (id, fresh) => Object.hasOwn(marks[id], TODAY)
  ? strokes(id, TODAY).map((s) => `<path class="pencil${fresh ? ' fresh' : ''}" pathLength="1" d="${d(s)}"/>`).join('') : '';

function strip(id) {
  return DAYS.map((date, i) => {
    const key = iso(date), x = i * 20;
    let out = date.getDay() === 1 && i ? `<line class="week" x1="${x}" x2="${x}" y1="0" y2="20"/>` : '';
    if (i === 29) out += `<rect class="today" x="${x + 1}" y="1" width="18" height="18"/>`;
    if (Object.hasOwn(marks[id], key)) {
      out += strokes(id, key).map((s) => `<path class="m" d="${d(s.map(([px, py]) => [+(x + px / 5).toFixed(1), +(py / 5).toFixed(1)]))}"/>`).join('');
    } else if (i < 29) out += `<circle class="gap" cx="${x + 10}" cy="10" r="1.6"/>`;
    return out;
  }).join('');
}

const list = $('habits');
list.innerHTML = HABITS.map(([id, name]) => `<li data-id="${id}">
  <button type="button" class="box" aria-label="${name}, today"><svg viewBox="0 0 100 100" aria-hidden="true"></svg></button>
  <div><p class="name">${name}</p><p class="run"></p><div class="jar" aria-hidden="true"><i></i><u></u></div></div>
  <svg class="strip" viewBox="0 0 600 20" role="img"></svg>
  <p class="of"></p></li>`).join('');

const fmt = (date, o) => date.toLocaleDateString('en-GB', o);
$('month').textContent = fmt(now, { month: 'long', year: 'numeric' });
$('daynum').textContent = now.getDate();
$('weekday').innerHTML = `${fmt(now, { weekday: 'long' })}<span class="sr"> ${fmt(now, { day: 'numeric', month: 'long' })}</span>`;
for (const axis of document.querySelectorAll('.axis'))
  axis.innerHTML = DAYS.map((x) => `<span>${x.getDay() === 0 ? x.getDate() : ''}</span>`).join('');

function render(freshId) {
  const all = HABITS.map(([id]) => [id, runs(marks[id])]);
  const scale = Math.max(1, ...all.map(([, r]) => r.longest));
  for (const [id, { current, longest }] of all) {
    const li = list.querySelector(`[data-id="${id}"]`), box = li.querySelector('.box');
    const done = Object.hasOwn(marks[id], TODAY);
    box.setAttribute('aria-pressed', done);
    if (freshId !== false) box.firstElementChild.innerHTML = boxInk(id, freshId === id);
    const days = (n) => `${n} day${n === 1 ? '' : 's'}`;
    const best = current && current === longest ? 'your best yet' : `best ${longest}`;
    li.querySelector('.run').innerHTML = current
      ? `<b>${days(current)}</b> ${done ? 'in a row' : 'up to yesterday'}, ${best}`
      : `<b>No streak now</b>, best ${longest}`;
    li.querySelector('.jar i').style.width = `${(current / scale) * 100}%`;
    const tide = li.querySelector('.jar u');
    tide.hidden = !longest;
    tide.style.left = `${(longest / scale) * 100}%`;
    const count = DAYS.filter((x) => Object.hasOwn(marks[id], iso(x))).length;
    const svg = li.querySelector('.strip');
    svg.innerHTML = strip(id);
    svg.setAttribute('aria-label', `${count} of the last 30 days marked`);
    li.querySelector('.of').innerHTML = `${count}<span>of 30</span>`;
  }
  const left = HABITS.filter(([id]) => !Object.hasOwn(marks[id], TODAY)).length;
  const togo = left ? `${left} of ${HABITS.length} still to do` : `All ${HABITS.length} done`;
  if ($('togo').textContent !== togo) $('togo').textContent = togo;

  const per = DAYS.map((x) => HABITS.filter(([id]) => Object.hasOwn(marks[id], iso(x))).length);
  const total = per.reduce((a, b) => a + b, 0), full = per.filter((n) => n === HABITS.length).length;
  $('summary').innerHTML = `<b>${total} of ${30 * HABITS.length}</b> marks. All ${HABITS.length} on <b>${full}</b> day${full === 1 ? '' : 's'}.`;
  $('totals').innerHTML = '<line x1="0" x2="600" y1="61" y2="61"/>' + per.map((n, i) =>
    `<rect class="${n === HABITS.length ? 'full' : ''}" x="${i * 20 + 4}" y="${60 - n * 12}" width="12" height="${n * 12}"><title>${fmt(DAYS[i], { day: 'numeric', month: 'short' })}: ${n} of ${HABITS.length}</title></rect>`).join('');
  $('totals').setAttribute('aria-label', `Marks on each of the last 30 days, out of ${HABITS.length}: ${per.join(', ')}`);
}

// The back door: when the last square is marked the page lifts off the wall, taps it twice and lies still.
const sheet = $('sheet');
let lifting = 0;
function lift() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  cancelAnimationFrame(lifting);
  const size = Math.min(1, 800 / sheet.offsetHeight);
  let angle = 0, speed = 26, taps = 0, last = performance.now();
  const rest = () => { sheet.style.transform = ''; sheet.style.removeProperty('--lift'); };
  lifting = requestAnimationFrame(function step(t) {
    let dt = Math.min(.05, (t - last) / 1000); last = t;
    for (; dt > 0; dt -= 1 / 120) {
      speed -= 62 / 120; angle += speed / 120;
      if (angle < 0) { angle = 0; speed = -speed * .45; taps++; }
    }
    if (taps > 2) return rest();
    sheet.style.transform = `perspective(1800px) rotateX(${(angle * size).toFixed(3)}deg)`;
    sheet.style.setProperty('--lift', `${(angle * 5).toFixed(1)}px`);
    lifting = requestAnimationFrame(step);
  });
}

let undo = null, undoFor = null, toastTimer = 0;
// restore is left out when there is nothing to undo; from is the control that was pressed, id its habit
function toast(text, restore, from, id = null) {
  undo = restore && { restore, from };
  undoFor = id;
  $('toasttext').textContent = text;
  $('undo').hidden = !restore;
  // never lie over the thing just changed
  $('toast').classList.toggle('top', from.getBoundingClientRect().bottom > innerHeight - 90);
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 6000);
}
function hideToast() {
  if ($('toast').matches(':hover, :focus-within')) return void (toastTimer = setTimeout(hideToast, 3000));
  dropUndo();
}
function dropUndo() { $('toast').hidden = true; undo = null; }
const allDone = () => HABITS.every(([id]) => Object.hasOwn(marks[id], TODAY));

// value undefined rubs today out
function set(id, value, fresh) {
  const before = allDone();
  if (value === undefined) delete marks[id][TODAY]; else marks[id][TODAY] = value;
  save();
  render(fresh);
  if (!before && allDone()) lift();
}
// a new mark makes its own habit's Undo (or a reset's) stale; another habit's Undo stays
const marked = (id) => { if (undoFor === null || undoFor === id) dropUndo(); };
function toggle(id, box) {
  const old = marks[id][TODAY];
  if (old === undefined) { marked(id); return set(id, 1, id); }
  set(id, undefined);
  toast(`Rubbed out: ${HABITS.find((h) => h[0] === id)[1]}`, () => set(id, old), box, id);
}

// drawing your own mark
let pen = null, drew = false, lastBox = null;
list.addEventListener('pointerdown', (e) => {
  const box = e.target.closest('.box');
  if (!box || pen || e.button) return;
  drew = false;
  box.setPointerCapture(e.pointerId);
  pen = { box, id: box.closest('li').dataset.id, pointer: e.pointerId, rect: box.getBoundingClientRect(), x: e.clientX, y: e.clientY, points: [], path: null };
  addPoint(e);
});
function addPoint(e) {
  const { rect } = pen;
  // a hurried stroke may run a little past its square
  const at = (v, from, size) => Math.round(Math.max(-20, Math.min(120, ((v - from) / size) * 100)));
  const p = [at(e.clientX, rect.left, rect.width), at(e.clientY, rect.top, rect.height)];
  const q = pen.points.at(-1);
  if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) >= 3) pen.points.push(p);
}
list.addEventListener('pointermove', (e) => {
  if (!pen || e.pointerId !== pen.pointer) return;
  addPoint(e);
  if (!pen.path && Math.hypot(e.clientX - pen.x, e.clientY - pen.y) < 8) return;
  if (!pen.path) {
    pen.path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    pen.path.setAttribute('class', 'pencil');
    pen.box.firstElementChild.append(pen.path);
  }
  pen.path.setAttribute('d', d(pen.points));
});
// a finger going mostly up or down scrolls the page; a slanted or sideways stroke draws
list.addEventListener('touchmove', (e) => {
  if (!pen || !e.cancelable) return;
  const { clientX, clientY } = e.touches[0];
  pen.draws ??= Math.abs(clientY - pen.y) < 2 * Math.abs(clientX - pen.x);
  if (pen.draws) e.preventDefault();
}, { passive: false });
list.addEventListener('pointerup', (e) => {
  if (!pen || e.pointerId !== pen.pointer) return;
  const { id, points, path } = pen;
  pen = null;
  if (!path) return; // a tap: the click that follows handles it
  drew = true;
  const old = marks[id][TODAY];
  const kept = Array.isArray(old) ? old : old ? cross(id + TODAY) : [];
  marked(id);
  set(id, [...kept, points].slice(-8));
});
list.addEventListener('pointercancel', () => { pen = null; render(); });
list.addEventListener('click', (e) => {
  const box = e.target.closest('.box');
  if (!box) return;
  if (drew && e.detail) { drew = false; return; } // the end of a drawn stroke, not a tap
  // a double click marks once, it does not mark and rub out. Same square only: after a scroll, another square can inherit the count
  if (e.detail > 1 && box === lastBox) return;
  lastBox = box;
  toggle(box.closest('li').dataset.id, box);
});

function doUndo() {
  if (!undo) return;
  const { restore, from } = undo;
  const inToast = $('toast').contains(document.activeElement);
  dropUndo();
  restore();
  if (inToast) from.focus({ preventScroll: true });
}
$('undo').addEventListener('click', doUndo);
addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key === 'z' && undo) { e.preventDefault(); doUndo(); }
  // a held Enter presses once
  if (e.repeat && e.key === 'Enter' && e.target.closest('button')) e.preventDefault();
});
$('reset').addEventListener('click', (e) => {
  if (e.detail > 1) return;
  const old = marks, fresh = sample();
  // already the sample: keep whatever Undo is on offer, so a second press cannot replace your marks in it
  if (JSON.stringify(fresh) === JSON.stringify(old)) { if (!undo) toast('Sample marks are back.', null, e.target); return; }
  marks = fresh; save(); render();
  toast('Sample marks are back.', () => { marks = old; save(); render(); }, e.target);
});
// another tab marked something, or the day changed while the page was open
addEventListener('storage', (e) => { if (e.key === KEY) { marks = load() || marks; render(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && iso(new Date()) !== TODAY) location.reload(); });

render();
