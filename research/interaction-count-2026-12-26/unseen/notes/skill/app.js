const $ = id => document.getElementById(id);
const narrow = matchMedia('(max-width: 720px)'); // same number in style.css

/* ---------- Pretend server: in memory, answers after a short delay ---------- */

const minutesAgo = m => Date.now() - m * 60000;
const DAY = 1440;
const server = new Map([
  { title: 'Flat: numbers and codes', pinned: true, edited: minutesAgo(9 * DAY),
    body: 'Meter cupboard: third door on the left, key is on the green ring.\nCaretaker: Mr Oyelaran, mornings only.\nBins: paper on Tuesday, glass every other Friday.\nBoiler pressure should sit between 1 and 1.5. Top it up from the tap under the unit.' },
  { title: 'Lisbon, 14 to 18 March', pinned: true, edited: minutesAgo(200),
    body: 'Train to the airport leaves 06:52, platform 4.\n\nTo book\n- Tile museum, closed on Mondays\n- Table for four on Saturday, ask for outside\n\nTo pack\n- Rain jacket\n- Adapter is not needed\n- Printed insurance letter' },
  { title: 'Questions for the landlord', pinned: false, edited: minutesAgo(25),
    body: 'Who pays for the window seal in the back room?\nCan we paint the hall if we paint it back?\nIs the cellar storage included or extra?' },
  { title: 'Leek and white bean soup', pinned: false, edited: minutesAgo(DAY + 90),
    body: '3 leeks, 2 tins white beans, 1 lemon, stock, thyme.\n\nSoften the leeks slowly, 20 minutes at least. Add beans and stock, simmer 15. Blend half of it. Lemon at the end, not before.\n\nLast time: too much thyme. Half a teaspoon is plenty.' },
  { title: '', pinned: false, edited: minutesAgo(3 * DAY),
    body: 'Library books due on the 9th\nThe big one can be renewed once more, the other two cannot.' },
  { title: 'Things Noor said about the first draft that I should deal with before sending the second one', pinned: false, edited: minutesAgo(4 * DAY + 300),
    body: 'Opening takes too long. Start with the ferry.\nThe brother disappears after chapter two, either cut him or give him something to do.\nShe liked the kitchen scene. Leave it alone.' },
  { title: 'Bike service', pinned: false, edited: minutesAgo(12 * DAY),
    body: 'Rear brake pads worn, chain at 0.75.\nQuoted 85 including labour. Ready Thursday after 4.' },
  { title: 'Birthday ideas for Dad', pinned: false, edited: minutesAgo(33 * DAY),
    body: 'Head torch that charges by USB\nThe map of the coast path, framed\nNot another jumper' },
  { title: 'Hall paint', pinned: false, edited: minutesAgo(410 * DAY),
    body: 'Two coats, matt, leftover tin is behind the ladder. Took one and a half litres for the whole hall.' },
].map((n, i) => [`n${i}`, { id: `n${i}`, ...n }]));

const reply = (ms, work) => new Promise(done => setTimeout(() => done(work()), ms));
// Writes share one delay, so they always land in the order they were sent.
const api = {
  list: () => reply(700, () => [...server.values()].map(n => ({ ...n }))),
  save: note => reply(400, () => { server.set(note.id, note); }),
  remove: id => reply(400, () => { server.delete(id); }),
};

/* ---------- State ---------- */

let notes = [];
let selectedId = null;
let query = '';
let fresh = null; // a note being written, listed even if the search stops matching it
const find = id => notes.find(n => n.id === id);

/* ---------- Dates ---------- */

const locale = navigator.languages.find(l => l.startsWith('en')) || 'en';
const format = (time, options) => new Date(time).toLocaleString(locale, options);

function shortDate(time) {
  const midnight = new Date().setHours(0, 0, 0, 0);
  const days = Math.round((midnight - new Date(time).setHours(0, 0, 0, 0)) / 864e5);
  if (days <= 0) return format(time, { hour: '2-digit', minute: '2-digit' });
  if (days === 1) return 'Yesterday';
  if (days < 7) return format(time, { weekday: 'long' });
  const sameYear = new Date(time).getFullYear() === new Date().getFullYear();
  return format(time, { day: 'numeric', month: 'short', ...(!sameYear && { year: 'numeric' }) });
}

/* ---------- Saving: one timer per note, so switching notes never loses a change ---------- */

const waiting = new Map();
const sending = new Map();

function saveSoon(note) {
  clearTimeout(waiting.get(note.id));
  waiting.set(note.id, setTimeout(save, 600, note));
  renderStatus();
}

async function save(note) {
  clearTimeout(waiting.get(note.id));
  waiting.delete(note.id);
  sending.set(note.id, (sending.get(note.id) || 0) + 1);
  renderStatus();
  await api.save({ ...note });
  sending.set(note.id, sending.get(note.id) - 1);
  renderStatus();
}

function renderStatus() {
  const note = find(selectedId);
  if (!note) return;
  $('status').textContent =
    note.isNew ? '' :
    waiting.has(note.id) || sending.get(note.id) ? 'Saving…' :
    sending.has(note.id) ? 'Saved' :
    `Edited ${format(note.edited, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
}

/* ---------- List ---------- */

function highlight(el, text) {
  el.replaceChildren(...splitMatches(text, query).map((part, i) => {
    if (i % 2 === 0) return part;
    const mark = document.createElement('mark');
    mark.textContent = part;
    return mark;
  }));
}

const rows = new Map(); // one row per note, kept between redraws
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const ease = 'cubic-bezier(.2, 0, 0, 1)';

function makeRow(id) {
  const li = $('row').content.cloneNode(true).querySelector('li');
  li.dataset.id = id;
  rows.set(id, li);
  return li;
}

function updateRow(note) {
  const li = rows.get(note.id) || makeRow(note.id);
  const { name, snippet } = summary(note, query);
  const current = note.id === selectedId;
  li.classList.toggle('current', current);
  if (current) li.querySelector('.open').setAttribute('aria-current', 'true');
  else li.querySelector('.open').removeAttribute('aria-current');
  const text = JSON.stringify([name, snippet, query]);
  if (li.dataset.text !== text) { // redrawing unchanged text would drop a selection
    li.dataset.text = text;
    highlight(li.querySelector('.name'), name);
    highlight(li.querySelector('.snippet'), snippet);
  }
  li.querySelector('time').textContent = shortDate(note.edited);
  li.querySelector('time').dateTime = new Date(note.edited).toISOString();
  li.querySelector('.pin').setAttribute('aria-pressed', note.pinned);
  li.querySelector('.pin').setAttribute('aria-label', `Pin ${name}`);
  li.querySelector('.pin').title = note.pinned ? 'Unpin' : 'Pin';
  return li;
}

function group() {
  const section = document.createElement('section');
  section.append(document.createElement('h2'), document.createElement('ul'));
  return section;
}
const groups = [group(), group()];

function emptyList() {
  const box = document.createElement('div');
  box.className = 'empty';
  if (!query.trim()) {
    box.textContent = 'No notes yet. The ones you write will appear here.';
    return box;
  }
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Clear search';
  button.onclick = () => { clearSearch(); renderList(false); $('search').focus(); };
  box.append(`No notes match “${query.trim()}”.`, document.createElement('br'), button);
  return box;
}

// `animate` slides moved rows and fades removed ones. `reveal` is a row to scroll into view,
// `follow` one to scroll to only if this redraw moves it.
function renderList(animate = true, reveal, follow) {
  const list = $('list');
  const focused = list.contains(document.activeElement) && document.activeElement;
  const focusedId = focused && focused.closest('li')?.dataset.id;
  if (!groups[0].isConnected) list.replaceChildren(...groups);

  const moving = () => [...list.querySelectorAll('section li, section h2')];
  const before = new Map(moving().map(el => [el, el.getBoundingClientRect()]));
  const top = rows.get(follow)?.offsetTop;

  const shown = visibleNotes(notes, query, fresh);
  const pinned = shown.filter(n => n.pinned);
  const others = shown.filter(n => !n.pinned);

  const ids = new Set(shown.map(n => n.id));
  const gone = [...rows].filter(([id]) => !ids.has(id));
  for (const [id, li] of gone) {
    rows.delete(id);
    li.remove();
  }

  [[pinned, 'Pinned'], [others, pinned.length ? 'Other notes' : '']].forEach(([items, heading], i) => {
    const [h2, ul] = groups[i].children;
    h2.textContent = heading;
    h2.hidden = !heading;
    groups[i].hidden = !items.length;
    items.forEach((note, at) => {
      const li = updateRow(note);
      if (ul.children[at] !== li) ul.insertBefore(li, ul.children[at] || null);
    });
  });
  list.querySelector(':scope > .empty')?.remove();
  if (!shown.length) list.append(emptyList());

  if (focusedId) focusRow(focusedId, focused.className);
  if (rows.get(follow)?.offsetTop !== top) reveal = follow;
  rows.get(reveal)?.scrollIntoView({ block: 'nearest' }); // before the slide is measured
  if (animate && !calm.matches) slide(moving(), before, gone.map(([, li]) => li));
}

function slide(elements, before, gone) {
  const list = $('list');
  const frame = list.getBoundingClientRect();
  let fading = false;
  // The removed row fades where it was, outside the lists, so nothing can act on it.
  for (const li of gone) {
    const from = before.get(li);
    if (!from?.height) continue;
    fading = true;
    li.removeAttribute('data-id');
    li.inert = true;
    Object.assign(li.style, { position: 'absolute', width: `${from.width}px`,
      left: `${from.left - frame.left}px`, top: `${from.top - frame.top + list.scrollTop}px` });
    list.append(li);
    li.animate({ opacity: [1, 0] }, { duration: 150, fill: 'forwards' });
    setTimeout(() => li.remove(), 150); // animation events do not fire in a hidden tab
  }
  for (const el of elements) {
    el.getAnimations().find(a => a.id === 'slide')?.cancel();
    const from = before.get(el);
    const to = el.getBoundingClientRect();
    if (!from?.height || !to.height || from.top === to.top) continue;
    el.animate({ transform: [`translateY(${from.top - to.top}px)`, 'none'] },
      { id: 'slide', duration: 220, delay: fading ? 130 : 0, fill: 'backwards', easing: ease });
  }
}

function focusRow(id, part = 'open') {
  const button = rows.get(id)?.querySelector(`.${part}`);
  button?.focus({ preventScroll: true });
  button?.closest('li').scrollIntoView({ block: 'nearest' });
  return Boolean(button);
}

// Marks a row that has just come back.
function tint(id) {
  const colour = 'var(--hi-soft)';
  rows.get(id)?.animate([{ backgroundColor: colour }, { backgroundColor: colour, offset: .6 }, {}], 1200);
}

function clearSearch() {
  query = $('search').value = '';
}

/* ---------- Editor ---------- */

function fitTitle() {
  $('title').style.height = 'auto';
  $('title').style.height = `${$('title').scrollHeight}px`;
}

function renderEditor() {
  const note = find(selectedId);
  $('editor').hidden = !note;
  $('blank').hidden = Boolean(note);
  if (!note) return;
  $('title').value = note.title;
  $('body').value = note.body;
  $('body').scrollTop = 0;
  $('pin').setAttribute('aria-pressed', note.pinned);
  fitTitle();
  renderStatus();
}

// A new note that was never typed in leaves no trace.
function dropUntouched() {
  if (!find(selectedId)?.isNew) return;
  notes = notes.filter(n => n.id !== selectedId);
  selectedId = null;
}

function openNote(id) {
  const same = id === selectedId; // the editor already holds it, with its scroll and cursor
  if (!same) dropUntouched();
  selectedId = id;
  document.body.classList.add('editing');
  // On phones the note is its own screen, so the system Back gesture has to work.
  if (narrow.matches) history[history.state?.note ? 'replaceState' : 'pushState']({ note: id }, '');
  renderList();
  if (!same) renderEditor();
  else fitTitle();
}

function showList() {
  if (!document.body.classList.contains('editing')) return;
  const id = selectedId;
  dropUntouched();
  document.body.classList.remove('editing');
  renderList();
  renderEditor();
  if (narrow.matches && !focusRow(id)) $('new').focus();
}

function goBack() {
  if (history.state?.note) history.back(); // popstate shows the list
  else showList();
}

function togglePin(note) {
  note.pinned = !note.pinned;
  if (!note.isNew) save(note);
  if (note.id === selectedId) $('pin').setAttribute('aria-pressed', note.pinned);
  renderList(true, note.id);
}

/* ---------- Delete and undo ---------- */

let deleted = [];
let toastTimer;

function deleteNote(note) {
  const order = visibleNotes(notes, query, fresh);
  const at = order.indexOf(note);
  const next = at < 0 ? order[0] : order[at + 1] || order[at - 1];

  notes = notes.filter(n => n !== note);
  selectedId = null;
  if (!note.isNew) {
    clearTimeout(waiting.get(note.id));
    waiting.delete(note.id);
    api.remove(note.id);
    deleted.push(note);
    showToast();
  }

  if (next && !narrow.matches) {
    openNote(next.id);
  } else {
    document.body.classList.remove('editing');
    renderList();
    renderEditor();
    if (history.state?.note) history.back();
  }
  if (!next || !focusRow(next.id)) $('new').focus();
}

function undoDelete() {
  if (!deleted.length) return; // the message is still fading out
  const restored = deleted;
  hideToast();
  notes.push(...restored);
  restored.forEach(save);
  const last = restored.at(-1);
  if (narrow.matches) renderList();
  else openNote(last.id);
  rows.get(last.id)?.scrollIntoView({ block: 'nearest' });
  restored.forEach(n => tint(n.id));
  $('announce').textContent = restored.length > 1 ? 'Notes restored' : 'Note restored';
  if (narrow.matches && document.body.classList.contains('editing')) $('back').focus();
  else if (!focusRow(last.id)) $('search').focus();
}

function showToast() {
  const text = deleted.length > 1 ? `${deleted.length} notes deleted` : 'Note deleted';
  $('toast').firstElementChild.textContent = text;
  $('toast').hidden = $('toast').inert = false;
  $('announce').textContent = `${text}. Undo is available.`;
  startToastTimer();
}

function hideToast() {
  clearTimeout(toastTimer);
  deleted = [];
  $('toast').inert = true; // not usable while it fades out
  $('toast').hidden = true;
}

function startToastTimer() {
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 10000);
}

/* ---------- Events ---------- */

// The second half of a double click must not act on whatever has moved under the pointer.
let changedPage = false;
addEventListener('click', e => {
  if (e.detail > 1 && changedPage) return e.stopPropagation();
  changedPage = Boolean(e.target.closest('#new, #delete, #pin, .pin, #undo, #back'));
}, true);
// A held Enter acts once. It must not carry on into whatever took the focus; in the note text it still repeats.
let enterTarget = null;
addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  if (!e.repeat) enterTarget = e.target;
  else if (e.target !== enterTarget || e.target.closest('button')) {
    e.preventDefault();
    e.stopPropagation();
  }
}, true);
document.addEventListener('touchstart', () => {}, { passive: true }); // lets iOS show :active

$('list').addEventListener('click', e => {
  const button = e.target.closest('li button');
  if (!button) return;
  const id = button.closest('li').dataset.id;
  if (button.className === 'pin') return togglePin(find(id));
  openNote(id);
  if (narrow.matches) $('back').focus();
});

$('new').addEventListener('click', () => {
  if (!find(selectedId)?.isNew) {
    dropUntouched();
    const note = { id: `u${Date.now()}`, title: '', body: '', pinned: false, edited: Date.now(), isNew: true };
    notes.push(note);
    fresh = note.id;
    openNote(note.id);
    rows.get(note.id).scrollIntoView({ block: 'nearest' });
  }
  $('title').focus();
});

$('search').addEventListener('input', e => {
  query = e.target.value;
  fresh = null;
  renderList(false);
  const count = visibleNotes(notes, query).length;
  $('announce').textContent = query.trim() ? `${count} ${count === 1 ? 'note' : 'notes'} found` : '';
});

function edited(field, value) {
  const note = find(selectedId);
  note[field] = value;
  note.edited = Date.now();
  delete note.isNew;
  saveSoon(note);
  fresh = note.id;
  renderList(true, undefined, note.id);
}

$('title').addEventListener('input', e => {
  if (e.target.value.includes('\n')) e.target.value = e.target.value.replace(/\s*\n\s*/g, ' '); // pasted lines
  fitTitle();
  edited('title', e.target.value);
});
$('title').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing) return;
  e.preventDefault();
  $('body').focus();
});
$('body').addEventListener('input', e => edited('body', e.target.value));

$('pin').addEventListener('click', () => togglePin(find(selectedId)));
$('delete').addEventListener('click', () => deleteNote(find(selectedId)));
$('back').addEventListener('click', goBack);
$('undo').addEventListener('click', undoDelete);
for (const type of ['mouseenter', 'focusin']) $('toast').addEventListener(type, () => clearTimeout(toastTimer));
for (const type of ['mouseleave', 'focusout']) $('toast').addEventListener(type, () => { if (deleted.length) startToastTimer(); });

addEventListener('resize', fitTitle);
addEventListener('popstate', e => {
  if (find(e.state?.note)) openNote(e.state.note);
  else showList();
});

/* ---------- Start ---------- */

history.replaceState(null, '');
api.list().then(loaded => {
  notes = loaded;
  $('new').disabled = $('search').disabled = false;
  $('list').removeAttribute('aria-busy');
  if (narrow.matches) { renderList(); renderEditor(); }
  else openNote(visibleNotes(notes, query)[0].id);
});
