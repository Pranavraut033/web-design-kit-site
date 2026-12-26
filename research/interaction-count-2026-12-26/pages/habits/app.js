// Habit tracker. Data lives in memory only; saves are simulated with a short delay.

const SEED_NAMES = ['Drink water', 'Read 10 pages', 'Walk 20 minutes', 'Stretch'];
const SAVE_DELAY_MS = 350;

const state = { habits: [] };
let pendingSaves = 0;
let lastAction = null; // "toggle:<id>" keeps keyboard focus on the same check button after re-render

// ---- Date helpers (local calendar days, keys like "2026-12-26") ----

function keyOf(date) {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d, 12); // noon avoids DST edge cases
  date.setDate(date.getDate() + n);
  return keyOf(date);
}

function todayKey() {
  return keyOf(new Date());
}

// ---- Streaks ----

// Today not done yet does not break a streak, so counting starts from yesterday then.
function currentStreak(done, today) {
  let key = done.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (done.has(key)) {
    count++;
    key = addDays(key, -1);
  }
  return count;
}

function longestStreak(done) {
  let best = 0;
  for (const key of done) {
    if (done.has(addDays(key, -1))) continue; // only start counting at the first day of a run
    let count = 0;
    let cursor = key;
    while (done.has(cursor)) {
      count++;
      cursor = addDays(cursor, 1);
    }
    if (count > best) best = count;
  }
  return best;
}

// ---- Demo data ----

function seedHabits() {
  const today = todayKey();
  return SEED_NAMES.map((name, i) => {
    const done = new Set();
    for (let back = 0; back < 45; back++) {
      // Deterministic gaps so every habit has some broken streaks.
      if ((back * 7 + i * 3) % 5 !== 0 || (back === 0 && i % 2 === 0)) {
        done.add(addDays(today, -back));
      }
    }
    return { id: `h${i + 1}`, name, done };
  });
}

// ---- Simulated persistence ----

function persist() {
  pendingSaves++;
  setStatus('Saving...');
  setTimeout(() => {
    pendingSaves--;
    setStatus(pendingSaves > 0 ? 'Saving...' : 'All changes saved');
  }, SAVE_DELAY_MS);
}

function setStatus(text) {
  document.getElementById('status').textContent = text;
}

// ---- Actions ----

function toggleToday(habit) {
  const today = todayKey();
  if (habit.done.has(today)) habit.done.delete(today);
  else habit.done.add(today);
  lastAction = `toggle:${habit.id}`;
  render();
  persist();
}

function removeHabit(habit) {
  if (!confirm(`Remove "${habit.name}" and its history?`)) return;
  state.habits = state.habits.filter((h) => h !== habit);
  lastAction = null;
  render();
  persist();
}

function showFormError(text) {
  const el = document.getElementById('form-error');
  el.textContent = text;
  el.hidden = false;
}

function addHabit(rawName) {
  const name = rawName.trim().replace(/\s+/g, ' ');
  if (!name) return 'Type a habit name first.';
  if (state.habits.some((h) => h.name.toLowerCase() === name.toLowerCase())) {
    return `"${name}" is already on your list.`;
  }
  state.habits.push({ id: `h${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name, done: new Set() });
  lastAction = null;
  render();
  persist();
  return null;
}

// ---- Rendering ----

function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function habitHtml(habit, today) {
  const isDone = habit.done.has(today);
  const streak = currentStreak(habit.done, today);
  const best = longestStreak(habit.done);
  const dots = [];
  for (let i = 6; i >= 0; i--) {
    const key = addDays(today, -i);
    const classes = ['dot', habit.done.has(key) ? 'on' : '', i === 0 ? 'today' : ''].join(' ').trim();
    dots.push(`<span class="${classes}"></span>`);
  }
  const name = esc(habit.name);
  return `<li class="habit${isDone ? ' is-done' : ''}">
    <button class="check" type="button" data-act="toggle" data-id="${habit.id}"
      aria-pressed="${isDone}" aria-label="${name}, done today">
      <span aria-hidden="true">✓</span>
    </button>
    <div class="info">
      <span class="name">${name}</span>
      <span class="meta">${streak} day streak · best ${best}</span>
      <span class="week" aria-hidden="true">${dots.join('')}</span>
    </div>
    <button class="remove" type="button" data-act="remove" data-id="${habit.id}">Remove<span class="sr-only"> ${name}</span></button>
  </li>`;
}

function renderSummary(today) {
  const total = state.habits.length;
  const doneCount = state.habits.filter((h) => h.done.has(today)).length;
  document.getElementById('summary').textContent =
    total === 0 ? 'Nothing to track yet' : `${doneCount} of ${total} done today`;
}

function render() {
  const today = todayKey();
  const list = document.getElementById('habits');
  list.innerHTML = state.habits.map((h) => habitHtml(h, today)).join('');
  document.getElementById('empty').hidden = state.habits.length > 0;
  renderSummary(today);

  if (lastAction) {
    const [act, id] = lastAction.split(':');
    const btn = list.querySelector(`[data-act="${act}"][data-id="${id}"]`);
    if (btn) btn.focus({ preventScroll: true });
  }
}

// ---- Wiring ----

function init() {
  state.habits = seedHabits();
  document.getElementById('date').textContent = new Date().toLocaleDateString(undefined, {
    weekday: 'long', month: 'long', day: 'numeric',
  });

  document.getElementById('habits').addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-act]');
    if (!btn) return;
    const habit = state.habits.find((h) => h.id === btn.dataset.id);
    if (!habit) return;
    if (btn.dataset.act === 'toggle') toggleToday(habit);
    else removeHabit(habit);
  });

  const form = document.getElementById('add-form');
  const input = document.getElementById('new-habit');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const error = addHabit(input.value);
    if (error) {
      showFormError(error);
      return;
    }
    document.getElementById('form-error').hidden = true;
    input.value = '';
    input.focus();
  });

  render();
}

// Exports for the Node test; no-op in the browser.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { keyOf, addDays, currentStreak, longestStreak };
}
if (typeof document !== 'undefined') init();
