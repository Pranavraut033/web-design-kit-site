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
let latestLoad = 0;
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

function eventBlock(ev, { top, bottom, col, cols }) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'event';
  el.classList.toggle('short', ev.end - ev.start < 45);
  el.dataset.id = ev.id;
  const title = document.createElement('b'), time = document.createElement('span');
  title.textContent = ev.title;
  time.textContent = spanText(ev);
  el.append(title, ' ', time);
  el.title = `${ev.title}, ${spanText(ev)}`;
  el.style.top = `${top / DAY * 100}%`;
  el.style.height = `${(bottom - top) / DAY * 100}%`;
  el.style.left = `${col / cols * 100}%`;
  el.style.width = `calc(${100 / cols}% - 2px)`;
  return el;
}

function render() {
  today = iso(new Date());
  $('range').textContent = rangeFormat.formatRange(parse(week), parse(addDays(week, 6)));
  const focused = document.activeElement.dataset?.id;

  days.forEach((day, i) => {
    day.dataset.date = addDays(week, i);
    heads[i].firstChild.textContent = dayFormat.format(parse(day.dataset.date));
    heads[i].toggleAttribute('aria-current', false);
    if (day.dataset.date === today) heads[i].setAttribute('aria-current', 'date');

    day.querySelectorAll('.event:not(.ghost)').forEach(el => el.remove());
    for (const box of layout(events.filter(ev => ev.date === day.dataset.date))) {
      const el = eventBlock(box.ev, box);
      el.classList.toggle('pending', saving.has(box.ev.id));
      el.classList.toggle('source', Boolean(drag?.ghost) && drag.ev.id === box.ev.id);
      day.append(el);
    }
  });
  if (focused) focusEvent(focused, { preventScroll: true });
  placeNow();
}

function placeNow() {
  const now = new Date(), day = days.find(d => d.dataset.date === today);
  nowLine.style.top = `${(now.getHours() * 60 + now.getMinutes()) / DAY * 100}%`;
  if (!day) nowLine.remove();
  else if (nowLine.parentNode !== day) day.append(nowLine);
}

const focusEvent = (id, options) => cal.querySelector(`.event[data-id="${id}"]:not(.ghost)`)?.focus(options);

function showCount() {
  $('status').textContent = events.length === 0 ? 'No events this week. Choose a time slot to add one.'
    : events.length === 1 ? '1 event' : `${events.length} events`;
}

async function goTo(monday) {
  const load = ++latestLoad;
  endDrag();
  week = monday;
  events = [];
  cal.setAttribute('aria-busy', 'true');
  $('retry').hidden = true;
  $('status').textContent = 'Loading events…';
  render();
  try {
    const found = await server.list(monday);
    if (load !== latestLoad) return; // the person has already gone to another week
    events = found;
    showCount();
  } catch {
    if (load !== latestLoad) return;
    $('status').textContent = 'This week could not be loaded.';
    $('retry').hidden = false;
  }
  cal.setAttribute('aria-busy', 'false');
  render();
}

// Puts the changed event in the week on screen, or takes it out if it no longer belongs there.
function put(ev) {
  events = events.filter(e => e.id !== ev.id);
  if (weekOf(ev.date) === week) events.push(ev);
  changed();
}

function changed() {
  if (cal.getAttribute('aria-busy') === 'false' && $('retry').hidden) showCount();
  render();
}

async function reveal(ev) {
  if (weekOf(ev.date) === week) put(ev);
  else await goTo(weekOf(ev.date));
  focusEvent(ev.id);
}

function scrollToToday() {
  const day = days.find(d => d.dataset.date === today);
  cal.scrollTo(day.offsetLeft - $('hours').offsetWidth, $('body').offsetHeight * 7.75 / 24);
}

/* ---------- Messages ---------- */

let toastTimer;
function say(text, action, run) {
  $('toast-text').textContent = text;
  $('toast-action').hidden = !action;
  $('toast-action').textContent = action || '';
  $('toast-action').onclick = () => { $('toast').hidden = true; run(); };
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
    return { result: await call() };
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
  if (busy) return;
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
  events = events.filter(e => e.id !== ev.id);
  changed();
  $('new').focus();
  say(`Deleted “${ev.title}”`, 'Undo', () => restore(ev));
});

async function restore(ev) {
  try {
    await server.create(ev);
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
$('cancel').addEventListener('click', () => dialog.close());
dialog.addEventListener('cancel', e => { if (busy) e.preventDefault(); });

/* ---------- Move by dragging ---------- */
// Mouse and pen only, so a finger still scrolls. On touch and keyboard, change the date and time in the form.

async function move(ev, date, start) {
  const moved = { ...ev, date, start, end: start + ev.end - ev.start };
  saving.add(ev.id);
  put(moved);
  try {
    await server.update(moved);
    say(`Moved “${ev.title}” to ${whenText(moved)}`, 'Undo', () => move(moved, ev.date, ev.start));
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
  const box = cal.getBoundingClientRect(), edge = 16;
  const push = (at, low, high) => at < low + edge ? -8 : at > high - edge ? 8 : 0;
  cal.scrollBy(push(x, box.left + $('hours').offsetWidth, box.right), push(y, box.top + $('heads').offsetHeight, box.bottom));

  const day = days.find(d => x < d.getBoundingClientRect().right) || days[6];
  const raw = minuteAt(day, y) - grab;
  // A sideways drag keeps a start time like 09:05 as it is.
  const start = Math.abs(raw - ev.start) < SNAP / 2 ? ev.start : snapStart(raw, ev.end - ev.start);
  if (drag.date !== day.dataset.date || drag.start !== start) {
    drag.date = day.dataset.date;
    drag.start = start;
    const target = { ...ev, start, end: start + ev.end - ev.start };
    const ghost = eventBlock(target, layout([target])[0]);
    ghost.classList.add('ghost');
    if (drag.ghost !== true) drag.ghost.remove();
    drag.ghost = ghost;
    day.append(ghost);
  }
  requestAnimationFrame(followPointer);
}

function endDrag() {
  if (!drag) return;
  const { ghost } = drag;
  drag = null;
  if (!ghost) return;
  if (ghost !== true) ghost.remove();
  document.body.classList.remove('dragging');
  render();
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

cal.addEventListener('click', e => {
  if (justDragged) return;
  const el = e.target.closest('.event'), day = e.target.closest('.day');
  if (el) openForm(events.find(ev => ev.id === el.dataset.id));
  else if (day) openNew(day.dataset.date, Math.min(DAY - 30, Math.floor(minuteAt(day, e.clientY) / 30) * 30));
});

/* ---------- Toolbar and start ---------- */

$('prev').addEventListener('click', () => goTo(addDays(week, -7)));
$('next').addEventListener('click', () => goTo(addDays(week, 7)));
$('retry').addEventListener('click', () => goTo(week));
$('today').addEventListener('click', () => {
  today = iso(new Date());
  if (week !== weekOf(today)) goTo(weekOf(today));
  scrollToToday();
});
$('new').addEventListener('click', () => {
  if (week === weekOf(today)) openNew(today, Math.min(23, new Date().getHours() + 1) * 60);
  else openNew(week, 9 * 60);
});
setInterval(() => today === iso(new Date()) ? placeNow() : render(), 30000);

goTo(week);
scrollToToday();
