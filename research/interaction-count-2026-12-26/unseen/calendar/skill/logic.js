// Pure date and layout functions. Days are 'YYYY-MM-DD' strings and times are
// minutes after midnight, so time zones and clock changes cannot shift an event.
const DAY = 1440;
const SNAP = 15;
const MIN_VISIBLE = 25; // shortest event block that still fits one line of text

const pad = (n, width = 2) => String(n).padStart(width, '0');
const iso = d => `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = day => new Date(`${day}T00:00`);

function addDays(day, n) {
  const d = parse(day);
  d.setDate(d.getDate() + n);
  return iso(d);
}

// The Monday of the week that holds this day.
const weekOf = day => addDays(day, -((parse(day).getDay() + 6) % 7));

const toClock = min => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`;
const toMinutes = clock => {
  const [h, m] = clock.split(':').map(Number);
  return h * 60 + m;
};

// Nearest quarter hour that keeps the whole event inside the day.
const snapStart = (min, length) => Math.max(0, Math.min(DAY - length, Math.round(min / SNAP) * SNAP));

// Places one day's events: overlapping ones share the width side by side.
function layout(events) {
  let ends = [];
  return [...events].sort((a, b) => a.start - b.start || b.end - a.end).map(ev => {
    const top = Math.min(ev.start, DAY - MIN_VISIBLE);
    const bottom = Math.max(ev.end, top + MIN_VISIBLE);
    if (ends.every(end => end <= top)) ends = [];
    const free = ends.findIndex(end => end <= top);
    const col = free < 0 ? ends.length : free;
    ends[col] = bottom;
    return { ev, top, bottom, col, ends };
  }).map(({ ends, ...box }) => ({ ...box, cols: ends.length }));
}

// Checks form values. Returns { error, field } or { value }.
function readEvent({ title, date, start, end }) {
  title = title.trim();
  if (!title) return { error: 'Give the event a title.', field: 'title' };
  if (!date) return { error: 'Choose a date.', field: 'date' };
  if (!start) return { error: 'Enter a start time.', field: 'start' };
  if (!end) return { error: 'Enter an end time.', field: 'end' };
  const from = toMinutes(start);
  const to = toMinutes(end) || DAY; // an end of 00:00 means midnight at the end of the day
  if (to <= from) return { error: 'The end must be later than the start, on the same day.', field: 'end' };
  return { value: { title, date, start: from, end: to } };
}

if (typeof module !== 'undefined') module.exports = { DAY, addDays, weekOf, toClock, toMinutes, snapStart, layout, readEvent };
