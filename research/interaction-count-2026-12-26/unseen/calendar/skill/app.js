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
const known = new Map();  // Monday → events, for the weeks loaded so far
let latestLoad = 0;
let drag = null;
const saving = new Map(); // id → event, for the changes on screen that the server has not confirmed yet
const blocks = new Map(); // id → element on screen
let drawn;                // the week those elements belong to
const calm = matchMedia('(prefers-reduced-motion: reduce)');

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

function eventBlock(id) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'event';
  el.dataset.id = id;
  el.append(document.createElement('b'), ' ', document.createElement('span'));
  return el;
}

function paint(el, { ev, top, bottom, col, cols }) {
  el.classList.toggle('short', ev.end - ev.start < 45);
  el.querySelector('b').textContent = ev.title;
  el.querySelector('span').textContent = spanText(ev);
  el.title = `${ev.title}, ${spanText(ev)}`;
  el.style.top = `${top / DAY * 100}%`;
  el.style.height = `${(bottom - top) / DAY * 100}%`;
  el.style.left = `${col / cols * 100}%`;
  el.style.width = `calc(${100 / cols}% - 2px)`;
}

// Keeps one element per event, so a press or the focus on a block survives a redraw.
// `landed` is { id, box } of a block that was just dropped: it slides from there, not from its old place.
function render(landed) {
  today = iso(new Date());
  $('range').textContent = rangeFormat.formatRange(parse(week), parse(addDays(week, 6)));
  const sameWeek = drawn === week;
  drawn = week;
  const focused = document.activeElement;
  const before = new Map([...blocks].map(([id, el]) => [id, el.getBoundingClientRect()]));
  if (landed) before.set(landed.id, landed.box);

  const dates = new Map(events.map(ev => [ev.id, ev.date]));
  const gone = [...blocks].filter(([id]) => !dates.has(id));
  if (!sameWeek) cal.querySelectorAll('.event[inert]').forEach(el => el.remove());
  for (const [id, el] of gone) {
    blocks.delete(id);
    if (sameWeek) fadeOut(el);
    else el.remove();
  }

  days.forEach((day, i) => {
    const date = day.dataset.date = addDays(week, i);
    heads[i].firstChild.textContent = dayFormat.format(parse(date));
    heads[i].toggleAttribute('aria-current', false);
    if (date === today) heads[i].setAttribute('aria-current', 'date');

    // The blocks stay in order of time, which is also the order of the Tab key.
    const staying = [...day.children].filter(el => blocks.get(el.dataset.id) === el && dates.get(el.dataset.id) === date);
    for (const box of layout(events.filter(ev => ev.date === date))) {
      const { id } = box.ev;
      if (!blocks.has(id)) blocks.set(id, eventBlock(id));
      const el = blocks.get(id);
      paint(el, box);
      el.classList.toggle('pending', saving.has(id));
      el.classList.toggle('source', Boolean(drag?.ghost) && drag.ev.id === id);
      if (staying[0] === el) staying.shift();
      else {
        if (staying.includes(el)) staying.splice(staying.indexOf(el), 1);
        day.insertBefore(el, staying[0] ?? null);
      }
    }
  });
  if (focused !== document.activeElement && blocks.get(focused.dataset?.id) === focused) focused.focus({ preventScroll: true });
  placeNow();
  if (sameWeek) for (const [id, el] of blocks) {
    if (before.has(id)) glide(el, before.get(id), gone.length ? 150 : 0);
    else el.animate([{ opacity: 0 }, {}], 200);
  }
}

function glide(el, from, delay) {
  el.getAnimations().forEach(a => { if (a.id === 'glide') a.cancel(); });
  const to = el.getBoundingClientRect();
  if (calm.matches || ['x', 'y', 'width', 'height'].every(k => Math.abs(from[k] - to[k]) < 1)) return;
  el.animate({
    transform: [`translate(${from.x - to.x}px, ${from.y - to.y}px)`, 'none'],
    width: [`${from.width}px`, `${to.width}px`],
    height: [`${from.height}px`, `${to.height}px`],
    zIndex: [1, 1],
  }, { id: 'glide', duration: 220, delay, fill: 'backwards', easing: 'cubic-bezier(.2, 0, 0, 1)' });
}

function fadeOut(el) {
  el.inert = true;
  el.animate({ opacity: 0 }, { duration: 150, fill: 'forwards' });
  setTimeout(() => el.remove(), 150); // an end event would not come in a hidden tab
}

function placeNow() {
  const now = new Date(), day = days.find(d => d.dataset.date === today);
  nowLine.style.top = `${(now.getHours() * 60 + now.getMinutes()) / DAY * 100}%`;
  if (!day) nowLine.remove();
  else if (nowLine.parentNode !== day) day.append(nowLine);
}

function focusBlock(el) {
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
}

function showCount() {
  $('status').textContent = events.length === 0 ? 'No events this week. Choose a time slot to add one.'
    : events.length === 1 ? '1 event' : `${events.length} events`;
}

// A week seen before shows at once, and is still asked for again.
async function goTo(monday) {
  const load = ++latestLoad, seen = known.has(monday), retry = $('retry');
  endDrag();
  if (monday !== week) retry.hidden = true;
  retry.setAttribute('aria-disabled', 'true');
  week = monday;
  events = known.get(monday) ?? [];
  cal.setAttribute('aria-busy', String(!seen));
  if (seen) showCount();
  else $('status').textContent = 'Loading events…';
  render();
  try {
    const found = await server.list(monday);
    // The answer may be older than a change that is still being saved.
    const unsaved = [...saving.values()].filter(ev => weekOf(ev.date) === monday);
    known.set(monday, [...found.filter(ev => !saving.has(ev.id)), ...unsaved]);
    if (load !== latestLoad) return; // the person has already gone to another week
    events = known.get(monday);
    if (document.activeElement === retry) cal.focus({ preventScroll: true });
    retry.hidden = true;
    showCount();
  } catch {
    if (load !== latestLoad) return;
    $('status').textContent = seen ? 'This week could not be refreshed.' : 'This week could not be loaded.';
    retry.hidden = false;
  }
  retry.setAttribute('aria-disabled', 'false');
  cal.setAttribute('aria-busy', 'false');
  render();
}

function drop(id) {
  known.forEach((list, monday) => known.set(monday, list.filter(ev => ev.id !== id)));
  events = known.get(week) ?? events.filter(ev => ev.id !== id);
}

// Puts the changed event in the week on screen, or takes it out if it no longer belongs there.
function put(ev, landed) {
  drop(ev.id);
  const monday = weekOf(ev.date);
  if (monday === week) events.push(ev);
  else known.get(monday)?.push(ev);
  changed(landed);
}

// Takes an event away. If it had the focus, its neighbour gets it. That may be a day and many hours
// away, so the grid scrolls there only for the keyboard.
function takeOut(id, byKeyboard) {
  const el = blocks.get(id), all = [...cal.querySelectorAll('.event:not([inert])')], at = all.indexOf(el);
  const focused = el && [el, document.body].includes(document.activeElement);
  drop(id);
  changed();
  if (!focused) return;
  const near = all[at + 1] ?? all[at - 1] ?? cal;
  if (byKeyboard) focusBlock(near);
  else near.focus({ preventScroll: true });
}

function changed(landed) {
  if (cal.getAttribute('aria-busy') === 'false' && $('retry').hidden) showCount();
  render(landed);
}

// Shows where an event is: goes to its week, scrolls to it and tints it for a moment.
async function reveal(ev) {
  put(ev);
  if (weekOf(ev.date) !== week) {
    const loaded = goTo(weekOf(ev.date));
    if (!blocks.has(ev.id)) await loaded;
  }
  const el = blocks.get(ev.id);
  if (!el) return;
  focusBlock(el);
  el.animate([{ backgroundColor: 'color-mix(in srgb, var(--accent) 35%, var(--event))' }, {}], { duration: 1000, easing: 'ease-in' });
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
    if (e.detail > 1) return;
    $('toast').hidden = true;
    run();
  };
  $('toast').hidden = false;
  const hideLater = () => {
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if ($('toast').matches(':hover, :focus-within')) hideLater();
      else $('toast').hidden = true;
    }, action ? 10000 : 6000);
  };
  hideLater();
}

/* ---------- Add, edit, delete ---------- */

const names = ['title', 'date', 'start', 'end'];
const typed = () => Object.fromEntries(new FormData(form));
const same = (a, b, keys = names) => keys.every(name => a[name] === b[name]);

let editing = null; // the saved event in the form, or null for a new one
let opened = null;  // the values the form started with, or null once it is saved or deleted
let busy = false;
let formLength = 60; // minutes, kept when the start time changes
const drafts = new Map(); // event id or 'new' → { typed, opened } of a form closed without saving
const draftKey = () => editing?.id ?? 'new';

function fill(values) {
  for (const name of names) form.elements[name].value = values[name];
  measure();
}

// `picked`: the person chose this date and time in the grid, so it beats the one in a draft.
function openForm(ev, picked) {
  if (busy) return;
  editing = ev.id ? ev : null;
  $('dialog-title').textContent = editing ? 'Edit event' : 'New event';
  $('delete').hidden = !editing;
  opened = { title: ev.title || '', date: ev.date, start: toClock(ev.start), end: toClock(ev.end) };
  formLength = ev.end - ev.start;
  fill(opened);
  const draft = drafts.get(draftKey());
  if (draft) {
    // After the event has moved, only the title of its draft still fits.
    const whole = editing ? same(draft.opened, opened, ['date', 'start', 'end']) : !picked;
    fill(whole ? draft.typed : { ...opened, title: draft.typed.title });
  }
  $('draft').hidden = same(typed(), opened);
  showError('');
  dialog.showModal();
}

const openNew = (date, start, picked) => openForm({ date, start, end: Math.min(DAY, start + 60) }, picked);

dialog.addEventListener('close', () => {
  if (!opened) return;
  if (same(typed(), opened)) drafts.delete(draftKey());
  else drafts.set(draftKey(), { typed: typed(), opened });
});
$('discard').addEventListener('click', () => {
  fill(opened);
  $('draft').hidden = true;
  showError('');
  form.elements.title.focus();
});

function closeDone() {
  drafts.delete(draftKey());
  opened = null;
  dialog.close();
}

function showError(text, field) {
  $('error').textContent = text;
  for (const name of names)
    form.elements[name].setAttribute('aria-invalid', String(name === field));
  if (field) form.elements[field].focus();
}

// Locks without `disabled`, which would throw the focus out of the form.
function lock(button, on) {
  busy = on;
  button.setAttribute('aria-busy', String(on));
  for (const el of form.querySelectorAll('button')) el.setAttribute('aria-disabled', String(on));
  for (const name of names) form.elements[name].readOnly = on;
}

// Runs one server call for the form. Returns undefined if it failed, with the form still filled in.
async function send(button, call, failure) {
  lock(button, true);
  showError('');
  try {
    return { result: await call() };
  } catch {
    if (dialog.open) showError(failure);
    else say(failure);
  } finally {
    lock(button, false);
  }
}

form.addEventListener('submit', async e => {
  e.preventDefault();
  if (busy) return;
  const { value, error, field } = readEvent(typed());
  if (error) return showError(error, field);
  const old = editing;
  const done = await send($('save'), () => old ? server.update({ ...old, ...value }) : server.create(value),
    'The event could not be saved. Try again.');
  if (!done) return;
  closeDone();
  say(`${old ? 'Saved' : 'Added'} “${value.title}”, ${whenText(value)}`);
  reveal(done.result);
});

$('delete').addEventListener('click', async e => {
  const ev = editing;
  const done = await send($('delete'), () => server.remove(ev.id), 'The event could not be deleted. Try again.');
  if (!done) return;
  closeDone();
  takeOut(ev.id, e.detail === 0);
  say(`Deleted “${ev.title}”`, 'Undo', () => restore(ev));
});

async function restore(ev) {
  saving.set(ev.id, ev);
  const created = server.create(ev);
  reveal(ev);
  try {
    await created;
    say(`Restored “${ev.title}”`);
  } catch {
    takeOut(ev.id);
    say(`“${ev.title}” could not be restored.`, 'Try again', () => restore(ev));
  } finally {
    saving.delete(ev.id);
    render();
  }
}

form.elements.start.addEventListener('input', e => {
  if (e.target.value) form.elements.end.value = toClock(Math.min(DAY, toMinutes(e.target.value) + formLength));
});
form.elements.end.addEventListener('input', measure);
function measure() {
  const { start, end } = form.elements;
  if (!start.value || !end.value) return;
  const length = (toMinutes(end.value) || DAY) - toMinutes(start.value);
  if (length > 0) formLength = length;
}
form.addEventListener('input', () => {
  const wrong = form.querySelector('[aria-invalid="true"]');
  if (wrong && readEvent(typed()).error !== $('error').textContent) showError('');
});
$('cancel').addEventListener('click', () => dialog.close());

// The second half of a double click on an event lands on whatever button of the form is under it.
dialog.addEventListener('click', e => {
  if (!e.target.closest('button') || !busy && e.detail < 2) return;
  e.preventDefault();
  e.stopPropagation();
}, true);
// While a request is under way the form stays. A second Escape would close it past the cancel event.
dialog.addEventListener('cancel', e => { if (busy) e.preventDefault(); });
addEventListener('keydown', e => {
  if (e.key === 'Escape' && busy) e.preventDefault();
  // Held down, Enter would open an event and then save it. Going through weeks that way is fine.
  if (e.key === 'Enter' && e.repeat && !e.target.closest('.week-nav')) e.preventDefault();
}, true);

/* ---------- Move by dragging ---------- */
// Mouse and pen only, so a finger still scrolls. On touch and keyboard, change the date and time in the form.

async function move(ev, date, start, landed) {
  const moved = { ...ev, date, start, end: start + ev.end - ev.start };
  saving.set(ev.id, moved);
  put(moved, landed);
  try {
    await server.update(moved);
    say(`Moved “${ev.title}” to ${whenText(moved)}`, 'Undo', () => { move(moved, ev.date, ev.start); reveal(ev); });
  } catch {
    put(ev);
    say(`“${ev.title}” could not be moved, so it is back at its old time.`,
      'Try again', () => { move(ev, date, start); reveal(moved); });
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
    const ghost = eventBlock(ev.id);
    paint(ghost, layout([target])[0]);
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
  const box = ghost instanceof Element && ghost.getBoundingClientRect();
  endDrag();
  if (!ghost) return;
  swallowClick();
  if (box && (date !== ev.date || start !== ev.start)) move(ev, date, start, { id: ev.id, box });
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

let slot = null; // the half hour under the last press, or null if it was not on an empty part of a day
const slotAt = (day, y) => Math.min(DAY - 30, Math.floor(minuteAt(day, y) / 30) * 30);

cal.addEventListener('click', e => {
  if (justDragged || e.detail > 1) return;
  const el = e.target.closest('.event'), day = e.target.closest('.day');
  if (el) openForm(events.find(ev => ev.id === el.dataset.id));
  else if (day) openNew(day.dataset.date, slot ?? slotAt(day, e.clientY), true);
});

// Shows which half hour is under a press. Not for a finger, which may be about to scroll.
cal.addEventListener('pointerdown', e => {
  slot = e.target.matches('.day') ? slotAt(e.target, e.clientY) : null;
  if (slot === null || e.button !== 0 || e.pointerType === 'touch') return;
  e.target.style.setProperty('--slot', `${slot / DAY * 100}%`);
  e.target.classList.add('pressed');
});
for (const type of ['pointerup', 'pointercancel'])
  addEventListener(type, () => cal.querySelector('.pressed')?.classList.remove('pressed'));

/* ---------- Toolbar and start ---------- */

$('prev').addEventListener('click', () => goTo(addDays(week, -7)));
$('next').addEventListener('click', () => goTo(addDays(week, 7)));
$('retry').addEventListener('click', e => {
  if (e.currentTarget.getAttribute('aria-disabled') !== 'true') goTo(week);
});
$('today').addEventListener('click', () => {
  today = iso(new Date());
  if (week !== weekOf(today)) goTo(weekOf(today));
  scrollToToday(calm.matches ? 'auto' : 'smooth');
});
$('new').addEventListener('click', () => {
  if (week === weekOf(today)) openNew(today, Math.min(23, new Date().getHours() + 1) * 60);
  else openNew(week, 9 * 60);
});
setInterval(() => today === iso(new Date()) ? placeNow() : render(), 30000);

goTo(week);
scrollToToday();
