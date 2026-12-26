const $ = id => document.getElementById(id);
const cal = $('cal'), dialog = $('dialog'), form = $('form');

/* ---------- Pretend server ---------- */

const server = (() => {
  const monday = weekOf(iso(new Date()));
  let nextId = 1;
  const seed = (day, start, end, title) =>
    ({ id: String(nextId++), title, date: addDays(monday, day), start: toMinutes(start), end: toMinutes(end) });
  let rows = [
    seed(0, '09:00', '09:30', 'Team stand-up'),
    seed(0, '13:00', '14:30', 'Budget review with Priya'),
    seed(1, '10:00', '11:30', 'Interview: Tomás Rivera'),
    seed(1, '11:00', '12:00', 'Call with the printers'),
    seed(1, '18:30', '19:30', 'Swimming'),
    seed(2, '09:00', '09:30', 'Team stand-up'),
    seed(2, '12:30', '13:30', 'Lunch with Noor'),
    seed(3, '08:15', '09:00', 'Dentist'),
    seed(3, '14:00', '16:00', 'Workshop: spring catalogue'),
    seed(3, '15:00', '15:15', 'Collect parcel'),
    seed(4, '09:00', '09:30', 'Team stand-up'),
    seed(4, '16:00', '17:00', 'Week wrap-up'),
    seed(5, '10:30', '12:00', 'Farmers’ market'),
    seed(6, '17:00', '18:00', 'Call Mum'),
    seed(-5, '11:00', '12:00', 'Catalogue planning'),
    seed(-3, '15:00', '16:00', 'Bike repair pickup'),
    seed(7, '09:00', '09:30', 'Team stand-up'),
    seed(8, '14:00', '15:00', 'Catalogue proofs due'),
    seed(10, '19:00', '21:30', 'Dinner at Elif’s'),
  ];

  // Open index.html?fail=update to see that call fail. Also: list, create, remove.
  const failing = (new URLSearchParams(location.search).get('fail') || '').split(',');
  async function reply(name, work) {
    await new Promise(done => setTimeout(done, 400));
    if (failing.includes(name)) throw new Error(`Simulated ${name} failure`);
    return structuredClone(work());
  }

  return {
    list: from => reply('list', () => rows.filter(r => weekOf(r.date) === from)),
    create: ev => reply('create', () => {
      const row = { id: String(nextId++), ...ev };
      rows.push(row);
      return row;
    }),
    update: ev => reply('update', () => {
      rows = rows.map(r => r.id === ev.id ? ev : r);
      return ev;
    }),
    remove: id => reply('remove', () => { rows = rows.filter(r => r.id !== id); }),
  };
})();

/* ---------- Text ---------- */

// The page is in English, so other languages get English words with a 24-hour clock.
const locale = navigator.language.startsWith('en') ? navigator.language : 'en-GB';
const timeFormat = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' });
const rangeFormat = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' });
const dayFormat = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric' });
const longDayFormat = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' });

const clockDate = min => new Date(2000, 0, 1, 0, min);
const timeText = min => timeFormat.format(clockDate(min));
// formatRange adds dates when the end falls on the next day, so midnight is joined by hand.
const spanText = ev => ev.end === DAY
  ? `${timeText(ev.start)} – ${timeText(ev.end)}`
  : timeFormat.formatRange(clockDate(ev.start), clockDate(ev.end));
const whenText = ev => `${longDayFormat.format(parse(ev.date))}, ${timeText(ev.start)}`;

/* ---------- State and drawing ---------- */

let today = iso(new Date());
let week = weekOf(today);
let events = [];          // the events of the week on screen
const weeks = new Map();  // Monday -> events, for every week loaded so far
let latestLoad = 0;
let slide = 0;            // 1 or -1 while a later or earlier week arrives
let drag = null;
const saving = new Set(); // ids of moved events the server has not confirmed yet

const heads = [], days = [];
for (let i = 0; i < 7; i++) {
  const head = document.createElement('div');
  head.className = 'head';
  head.id = `head-${i}`;
  head.append(document.createElement('span'));
  const day = document.createElement('div');
  day.className = 'day';
  day.setAttribute('role', 'group');
  day.setAttribute('aria-labelledby', head.id);
  heads.push(head);
  days.push(day);
}
$('heads').append(...heads);
$('body').append(...days);
for (let h = 1; h < 24; h++) {
  const label = document.createElement('span');
  label.textContent = timeText(h * 60);
  label.style.top = `${h / 24 * 100}%`;
  $('hours').append(label);
}
const nowLine = document.createElement('div');
nowLine.className = 'now';
const slot = document.createElement('div'); // shows where a click would put a new event
slot.className = 'slot';
slot.setAttribute('aria-hidden', 'true');

/* Motion. The final state is always in place first, so nothing waits for an animation. */

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const smooth = () => calm.matches ? 'instant' : 'smooth';
const easing = 'cubic-bezier(.2, .8, .2, 1)';

function arrive(el) {
  const from = calm.matches ? { opacity: 0 }
    : { opacity: 0, translate: `${slide * 24}px`, scale: slide ? 1 : .94 };
  el.animate([from, {}], { id: 'motion', duration: 200, easing });
}

function leave(el) {
  el.inert = true;
  el.animate([{}, { opacity: 0, scale: calm.matches ? 1 : .94 }], { duration: 130, easing: 'ease-in', fill: 'forwards' })
    .onfinish = () => el.remove();
}

// Moves a block from where it was seen last to its real place, also when it was still moving.
function glide(el, from, duration = 220) {
  el.getAnimations().filter(a => a.id === 'motion').forEach(a => a.cancel());
  if (calm.matches) return;
  const to = el.getBoundingClientRect();
  el.animate([
    { translate: `${from.left - to.left}px ${from.top - to.top}px`, width: `${from.width}px`, height: `${from.height}px`, zIndex: 2 },
    { zIndex: 2 },
  ], { id: 'motion', duration, easing });
}

const blocks = new Map(); // event id -> its element, kept between renders so it can move and keep focus

function newBlock() {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'event';
  el.append(document.createElement('b'), ' ', document.createElement('span'));
  return el;
}

function eventBlock(ev, { top, bottom, col, cols }, el = newBlock()) {
  el.classList.toggle('short', ev.end - ev.start < 45);
  el.dataset.id = ev.id;
  const [title, time] = el.children;
  title.textContent = ev.title;
  time.textContent = spanText(ev);
  el.title = `${ev.title}, ${spanText(ev)}`;
  el.style.top = `${top / DAY * 100}%`;
  el.style.height = `${(bottom - top) / DAY * 100}%`;
  el.style.left = `${col / cols * 100}%`;
  el.style.width = `calc(${100 / cols}% - 2px)`;
  return el;
}

// `dropped` is { id, box }: a dragged block starts from where it was let go.
function render(dropped) {
  today = iso(new Date());
  $('range').textContent = rangeFormat.formatRange(parse(week), parse(addDays(week, 6)));
  const focused = document.activeElement.dataset?.id;
  const place = el => `${el.parentNode?.dataset.date} ${el.style.cssText}`;
  const before = new Map([...blocks].map(([id, el]) => [id, { place: place(el), box: el.getBoundingClientRect() }]));
  const shown = new Set(), moved = [], added = [];

  days.forEach((day, i) => {
    day.dataset.date = addDays(week, i);
    heads[i].firstChild.textContent = dayFormat.format(parse(day.dataset.date));
    heads[i].toggleAttribute('aria-current', false);
    if (day.dataset.date === today) heads[i].setAttribute('aria-current', 'date');

    const wanted = layout(events.filter(ev => ev.date === day.dataset.date)).map(box => {
      const { id } = box.ev;
      const el = eventBlock(box.ev, box, blocks.get(id));
      el.classList.toggle('pending', saving.has(id));
      el.classList.toggle('source', Boolean(drag?.ghost) && drag.ev.id === id);
      if (!blocks.has(id)) added.push(el);
      blocks.set(id, el);
      shown.add(id);
      return el;
    });
    // The order in the page is the Tab order. Elements that are already right stay untouched.
    const current = [...day.querySelectorAll('.event:not(.ghost, [inert])')].filter(el => shown.has(el.dataset.id));
    if (current.length !== wanted.length || wanted.some((el, n) => el !== current[n])) day.append(...wanted);
  });
  for (const [id, el] of blocks) {
    if (!shown.has(id)) {
      blocks.delete(id);
      leave(el);
    } else if (dropped?.id === id) moved.push([el, dropped.box]);
    else if (before.has(id) && before.get(id).place !== place(el)) moved.push([el, before.get(id).box]);
  }
  moved.forEach(([el, box]) => glide(el, box));
  added.forEach(arrive);
  if (focused && document.activeElement.dataset?.id !== focused) blocks.get(focused)?.focus({ preventScroll: true });
  placeNow();
}

function placeNow() {
  const now = new Date(), day = days.find(d => d.dataset.date === today);
  nowLine.style.top = `${(now.getHours() * 60 + now.getMinutes()) / DAY * 100}%`;
  if (!day) nowLine.remove();
  else if (nowLine.parentNode !== day) day.append(nowLine);
}

function focusEvent(id) {
  const el = blocks.get(id);
  if (!el) return;
  el.focus({ preventScroll: true });
  // Scroll to where the block will end up, not to where its animation starts.
  const motion = el.getAnimations().filter(a => a.id === 'motion');
  motion.forEach(a => a.finish());
  el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: smooth() });
  motion.forEach(a => a.play());
}

function showCount() {
  $('status').textContent = events.length === 0 ? 'No events this week. Choose a time slot to add one.'
    : events.length === 1 ? '1 event' : `${events.length} events`;
}

let edits = 0, unconfirmed = 0;
async function write(call) {
  edits++;
  unconfirmed++;
  try {
    return await call();
  } finally {
    edits++;
    unconfirmed--;
  }
}

const fetching = new Map(); // Monday -> the request on its way
function fetchWeek(monday) {
  if (!fetching.has(monday)) fetching.set(monday, (async () => {
    try {
      for (;;) {
        const before = edits;
        const found = await server.list(monday);
        // A list that crossed an edit may be out of date, so ask again.
        if (unconfirmed || before !== edits) continue;
        weeks.set(monday, found);
        return;
      }
    } finally {
      fetching.delete(monday);
    }
  })());
  return fetching.get(monday);
}

// A week seen before, or loaded ahead, shows at once and is refreshed behind the scenes.
async function goTo(monday) {
  const load = ++latestLoad;
  endDrag();
  if (monday !== week) {
    slide = monday > week ? 1 : -1;
    week = monday;
    cal.querySelectorAll('.event').forEach(el => el.remove());
    blocks.clear();
    heads.forEach(head => arrive(head.firstChild));
  }
  const known = weeks.has(monday);
  events = weeks.get(monday) || [];
  cal.setAttribute('aria-busy', String(!known));
  $('retry').hidden = true;
  if (known) showCount();
  else $('status').textContent = 'Loading events…';
  render();
  if (known) slide = 0;
  try {
    await fetchWeek(monday);
    if (load !== latestLoad) return; // the person has already gone to another week
    events = weeks.get(monday);
    showCount();
    for (const days of [7, -7]) {
      const near = addDays(monday, days);
      if (!weeks.has(near)) fetchWeek(near).catch(() => {}); // opening that week asks again
    }
  } catch {
    if (load !== latestLoad) return;
    $('status').textContent = known ? 'This week could not be refreshed.' : 'This week could not be loaded.';
    $('retry').hidden = false;
  }
  cal.setAttribute('aria-busy', 'false');
  render();
  slide = 0;
}

function take(id) {
  for (const list of new Set([...weeks.values(), events])) {
    const at = list.findIndex(ev => ev.id === id);
    if (at >= 0) list.splice(at, 1);
  }
}

// Puts the changed event in the week it belongs to, and takes it out of any other.
function put(ev) {
  take(ev.id);
  const home = weekOf(ev.date);
  (home === week ? events : weeks.get(home))?.push(ev);
  changed();
}

function changed() {
  if (cal.getAttribute('aria-busy') === 'false' && $('retry').hidden) showCount();
  render();
}

async function reveal(ev) {
  put(ev);
  const home = weekOf(ev.date);
  if (home !== week) {
    const opened = goTo(home);
    if (!weeks.has(home)) await opened;
  }
  focusEvent(ev.id);
}

function scrollToToday(behavior) {
  const day = days.find(d => d.dataset.date === today);
  cal.scrollTo({ left: day.offsetLeft - $('hours').offsetWidth, top: $('body').offsetHeight * 7.75 / 24, behavior });
}

/* ---------- Messages ---------- */

let toastTimer;
function say(text, action, run) {
  $('toast-text').textContent = text;
  $('toast-action').hidden = !action;
  $('toast-action').textContent = action || '';
  $('toast-action').onclick = e => {
    e.target.onclick = null; // it fades out for a moment, and must not run twice
    $('toast').hidden = true;
    run();
  };
  $('toast').hidden = false;
  const hideLater = () => {
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if ($('toast').matches(':hover, :focus-within')) hideLater();
      else $('toast').hidden = true;
    }, 10000);
  };
  hideLater();
}

/* ---------- Add, edit, delete ---------- */

let editing = null; // the saved event in the form, or null for a new one
let busy = false;
let formLength = 60; // minutes, kept when the start time changes
let formAtOpen = '';
const formNow = () => JSON.stringify([...new FormData(form)]);

function openForm(ev) {
  if (busy) return;
  editing = ev.id ? ev : null;
  $('dialog-title').textContent = editing ? 'Edit event' : 'New event';
  $('delete').hidden = !editing;
  form.elements.title.value = ev.title || '';
  form.elements.date.value = ev.date;
  form.elements.start.value = toClock(ev.start);
  form.elements.end.value = toClock(ev.end);
  formLength = ev.end - ev.start;
  showError('');
  formAtOpen = formNow();
  dialog.showModal();
}

const openNew = (date, start) => openForm({ date, start, end: Math.min(DAY, start + 60) });

function showError(text, field) {
  $('error').textContent = text;
  for (const name of ['title', 'date', 'start', 'end'])
    form.elements[name].setAttribute('aria-invalid', String(name === field));
  if (field) form.elements[field].focus();
}

// Runs one server call for the form. Returns undefined if it failed, with the form still filled in.
async function send(button, label, call, failure) {
  const idle = button.textContent;
  busy = $('fields').disabled = true;
  button.textContent = label;
  showError('');
  try {
    return { result: await write(call) };
  } catch {
    if (dialog.open) showError(failure);
    else say(failure);
  } finally {
    busy = $('fields').disabled = false;
    button.textContent = idle;
    button.focus();
  }
}

form.addEventListener('submit', async e => {
  e.preventDefault();
  if (busy || !dialog.open) return;
  const { value, error, field } = readEvent(Object.fromEntries(new FormData(form)));
  if (error) return showError(error, field);
  const old = editing;
  const done = await send($('save'), 'Saving…',
    () => old ? server.update({ ...old, ...value }) : server.create(value),
    'The event could not be saved. Try again.');
  if (!done) return;
  dialog.close();
  say(`${old ? 'Saved' : 'Added'} “${value.title}”, ${whenText(value)}`);
  reveal(done.result);
});

$('delete').addEventListener('click', async () => {
  const ev = editing;
  const done = await send($('delete'), 'Deleting…', () => server.remove(ev.id), 'The event could not be deleted. Try again.');
  if (!done) return;
  dialog.close();
  take(ev.id);
  changed();
  $('new').focus();
  say(`Deleted “${ev.title}”`, 'Undo', () => restore(ev));
});

async function restore(ev) {
  try {
    await write(() => server.create(ev));
    say(`Restored “${ev.title}”`);
    reveal(ev);
  } catch {
    say(`“${ev.title}” could not be restored.`, 'Try again', () => restore(ev));
  }
}

form.elements.start.addEventListener('input', e => {
  if (e.target.value) form.elements.end.value = toClock(Math.min(DAY, toMinutes(e.target.value) + formLength));
});
form.elements.end.addEventListener('input', () => {
  const { start, end } = form.elements;
  if (!start.value || !end.value) return;
  const typed = (toMinutes(end.value) || DAY) - toMinutes(start.value);
  if (typed > 0) formLength = typed;
});
form.addEventListener('input', () => { if ($('error').textContent) showError(''); });
$('cancel').addEventListener('click', () => dialog.close());
dialog.addEventListener('cancel', e => { if (busy) e.preventDefault(); });
dialog.addEventListener('close', () => slot.remove());

// A click beside the form closes it, unless that would throw away something typed.
let pressedBeside = false;
dialog.addEventListener('pointerdown', e => { pressedBeside = e.target === dialog; });
dialog.addEventListener('click', e => {
  if (e.target === dialog && pressedBeside && !busy && formNow() === formAtOpen) dialog.close();
});

/* ---------- Move by dragging ---------- */
// Mouse and pen only, so a finger still scrolls. On touch and keyboard, change the date and time in the form.

async function move(ev, date, start) {
  const moved = { ...ev, date, start, end: start + ev.end - ev.start };
  saving.add(ev.id);
  put(moved);
  try {
    await write(() => server.update(moved));
    say(`Moved “${ev.title}” to ${whenText(moved)}`, 'Undo', () => {
      move(moved, ev.date, ev.start);
      focusEvent(ev.id);
    });
  } catch {
    put(ev);
    say(`“${ev.title}” could not be moved, so it is back at its old time.`);
  } finally {
    saving.delete(ev.id);
    render();
  }
}

const minuteAt = (day, y) => {
  const box = day.getBoundingClientRect();
  return (y - box.top) / box.height * DAY;
};

cal.addEventListener('pointerdown', e => {
  const el = e.target.closest('.event');
  if (!el || e.pointerType === 'touch' || e.button !== 0 || e.ctrlKey || saving.has(el.dataset.id)) return;
  const ev = events.find(x => x.id === el.dataset.id);
  drag = { ev, x: e.clientX, y: e.clientY, fromX: e.clientX, fromY: e.clientY, grab: minuteAt(el.parentNode, e.clientY) - ev.start };
});

addEventListener('pointermove', e => {
  if (!drag) return;
  if (!e.buttons) return endDrag();
  drag.x = e.clientX;
  drag.y = e.clientY;
  if (!drag.ghost && Math.hypot(drag.x - drag.fromX, drag.y - drag.fromY) > 5) {
    drag.ghost = true;
    document.body.classList.add('dragging');
    cal.setPointerCapture(e.pointerId);
    render();
    followPointer();
  }
});

// Runs every frame of a drag, so the block also follows when the grid scrolls under a still pointer.
function followPointer() {
  if (!drag) return;
  const { ev, x, y, grab } = drag;
  const box = cal.getBoundingClientRect(), edge = 32;
  // The deeper into the edge, the faster it scrolls.
  const speed = depth => Math.round(Math.min(Math.max(depth / edge, 0), 1.5) * 10);
  const push = (at, low, high) => speed(at - (high - edge)) - speed(low + edge - at);
  cal.scrollBy(push(x, box.left + $('hours').offsetWidth, box.right), push(y, box.top + $('heads').offsetHeight, box.bottom));

  const day = days.find(d => x < d.getBoundingClientRect().right) || days[6];
  const raw = minuteAt(day, y) - grab;
  // A sideways drag keeps a start time like 09:05 as it is.
  const start = Math.abs(raw - ev.start) < SNAP / 2 ? ev.start : snapStart(raw, ev.end - ev.start);
  if (drag.date !== day.dataset.date || drag.start !== start) {
    drag.date = day.dataset.date;
    drag.start = start;
    const target = { ...ev, start, end: start + ev.end - ev.start };
    const from = drag.ghost !== true && drag.ghost.getBoundingClientRect();
    const ghost = eventBlock(target, layout([target])[0], from ? drag.ghost : undefined);
    ghost.classList.add('ghost');
    drag.ghost = ghost;
    if (ghost.parentNode !== day) day.append(ghost);
    if (from) glide(ghost, from, 90);
  }
  requestAnimationFrame(followPointer);
}

function endDrag() {
  if (!drag) return;
  const { ghost, ev } = drag;
  drag = null;
  if (!ghost) return;
  const dropped = ghost !== true && { id: ev.id, box: ghost.getBoundingClientRect() };
  if (dropped) ghost.remove();
  document.body.classList.remove('dragging');
  render(dropped);
}

let justDragged = false;
addEventListener('pointerup', () => {
  if (!drag) return;
  const { ev, ghost, date, start } = drag;
  endDrag();
  if (!ghost) return;
  swallowClick();
  if (date !== ev.date || start !== ev.start) move(ev, date, start);
});
addEventListener('pointercancel', endDrag);
addEventListener('keydown', e => {
  if (e.key === 'Escape' && drag) endDrag();
});

// The browser sends a click right after a drop. It must not open a form.
function swallowClick() {
  justDragged = true;
  setTimeout(() => { justDragged = false; });
}

const slotAt = (day, y) => Math.min(DAY - 30, Math.floor(minuteAt(day, y) / 30) * 30);

function showSlot(day, start) {
  slot.textContent = `+ ${timeText(start)}`;
  slot.style.top = `${start / DAY * 100}%`;
  slot.style.height = `${Math.min(60, DAY - start) / DAY * 100}%`;
  if (slot.parentNode !== day) day.prepend(slot); // first, so real events cover it
}

cal.addEventListener('pointermove', e => {
  if (e.pointerType === 'touch' || dialog.open) return;
  const day = !drag && !e.target.closest('.event') && e.target.closest('.day');
  if (day) showSlot(day, slotAt(day, e.clientY));
  else slot.remove();
});
const hideSlot = () => { if (!dialog.open) slot.remove(); };
cal.addEventListener('pointerleave', hideSlot);
cal.addEventListener('scroll', hideSlot);

cal.addEventListener('click', e => {
  // The second half of a double click on a button above the grid that has just closed.
  if (justDragged || e.detail > 1) return;
  const el = e.target.closest('.event'), day = e.target.closest('.day');
  if (el) openForm(events.find(ev => ev.id === el.dataset.id));
  else if (day) {
    const start = slotAt(day, e.clientY);
    showSlot(day, start);
    openNew(day.dataset.date, start);
  }
});

/* ---------- Toolbar and start ---------- */

$('prev').addEventListener('click', () => goTo(addDays(week, -7)));
$('next').addEventListener('click', () => goTo(addDays(week, 7)));
$('retry').addEventListener('click', () => goTo(week));
$('today').addEventListener('click', () => {
  today = iso(new Date());
  if (week !== weekOf(today)) goTo(weekOf(today));
  scrollToToday(smooth());
});
$('new').addEventListener('click', () => {
  if (week === weekOf(today)) openNew(today, Math.min(23, new Date().getHours() + 1) * 60);
  else openNew(week, 9 * 60);
});
setInterval(() => today === iso(new Date()) ? placeNow() : render(), 30000);

goTo(week);
scrollToToday();
