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
    narrow.matches ? shortDate(note.edited) : // the phone bar only has room for one short line
    `Edited ${format(note.edited, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
}

/* ---------- Motion ---------- */

const calm = matchMedia('(prefers-reduced-motion: reduce)');
function animate(el, frames, duration = 180) {
  if (!calm.matches) el.animate(frames, { duration, easing: 'ease-out' });
}
// Phones swap whole screens, so show which way we went.
const slideIn = (el, from) => animate(el, [{ transform: `translateX(${from})`, opacity: 0 }, { transform: 'none', opacity: 1 }], 220);

/* ---------- List ---------- */

function highlight(el, text) {
  el.replaceChildren(...splitMatches(text, query).map((part, i) => {
    if (i % 2 === 0) return part;
    const mark = document.createElement('mark');
    mark.textContent = part;
    return mark;
  }));
}

function row(note) {
  const li = $('row').content.cloneNode(true).querySelector('li');
  fill(li, note);
  return li;
}

function fill(li, note) {
  const { name, snippet } = summary(note, query);
  const current = note.id === selectedId;
  li.dataset.id = note.id;
  li.classList.toggle('current', current);
  if (current) li.querySelector('.open').setAttribute('aria-current', 'true');
  else li.querySelector('.open').removeAttribute('aria-current');
  highlight(li.querySelector('.name'), name);
  highlight(li.querySelector('.snippet'), snippet);
  li.querySelector('time').textContent = shortDate(note.edited);
  li.querySelector('time').dateTime = new Date(note.edited).toISOString();
  li.querySelector('.pin').setAttribute('aria-pressed', note.pinned);
  li.querySelector('.pin').setAttribute('aria-label', `Pin ${name}`);
  li.querySelector('.pin').title = note.pinned ? 'Unpin' : 'Pin';
}

function group(heading, items) {
  const section = document.createElement('section');
  const ul = document.createElement('ul');
  if (heading) {
    const h2 = document.createElement('h2');
    h2.textContent = heading;
    section.append(h2);
  }
  ul.append(...items.map(row));
  section.append(ul);
  return section;
}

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

// Rows that stay put are updated in place, so hover, press and colour changes can fade.
function renderList(move = true) {
  const list = $('list');
  const shown = visibleNotes(notes, query);
  const pinned = shown.filter(n => n.pinned);
  const others = shown.filter(n => !n.pinned);
  const key = [pinned, others].map(g => g.map(n => n.id).join()).join('|');
  if (shown.length && key === list.dataset.key) {
    for (const li of list.querySelectorAll('li')) fill(li, find(li.dataset.id));
    return;
  }
  list.dataset.key = key;

  // The rows are rebuilt, so put keyboard focus back where it was.
  const focused = list.contains(document.activeElement) && document.activeElement;
  const focusedId = focused && focused.closest('li')?.dataset.id;
  // Where each row and heading is now (mid-slide included); a hidden list has nowhere to slide from.
  const tops = () => new Map([...list.querySelectorAll('li, h2')].map(el => [el.dataset.id || el.textContent, { el, top: el.getBoundingClientRect().top }]));
  const before = move && list.clientHeight ? tops() : new Map();
  // After a mouse click, keep the reader's place; keyboard users still follow the row.
  const preventScroll = focused && !focused.matches(':focus-visible');

  list.replaceChildren(
    ...(pinned.length ? [group('Pinned', pinned)] : []),
    ...(others.length ? [group(pinned.length ? 'Other notes' : '', others)] : []),
    ...(shown.length ? [] : [emptyList()]),
  );
  if (focusedId) focusRow(focusedId, focused.className, { preventScroll }); // before measuring: it can scroll

  if (before.size) {
    for (const [id, { el, top }] of tops()) {
      if (!before.has(id)) animate(el, [{ opacity: 0 }, { opacity: 1 }]);
      else if (before.get(id).top !== top) {
        const from = before.get(id).top - top;
        // A row on its way up passes over the others, so it must not be see-through.
        const lift = from > 0 && el.matches('li') && { zIndex: 1, ...(!el.classList.contains('current') && { backgroundColor: getComputedStyle(list.parentElement).backgroundColor }) };
        animate(el, [{ transform: `translateY(${from}px)`, ...lift }, { transform: 'none', ...lift }]);
      }
    }
  }

}

function focusRow(id, part = 'open', options) {
  const button = $('list').querySelector(`li[data-id="${id}"] .${part}`);
  button?.focus(options);
  return Boolean(button);
}

function clearSearch() {
  query = $('search').value = '';
}

/* ---------- Editor ---------- */

function fitTitle() {
  $('title').style.height = 'auto';
  $('title').style.height = `${$('title').scrollHeight}px`;
}

let shownId = null;
const scrolls = new Map(); // reading position per note

function renderEditor() {
  const note = find(selectedId);
  $('editor').hidden = !note;
  $('blank').hidden = Boolean(note);
  if (!note) { shownId = null; return; }
  if (note.id !== shownId) animate($('title').parentElement, [{ opacity: .3 }, { opacity: 1 }], 140);
  shownId = note.id;
  $('title').value = note.title;
  $('body').value = note.body;
  $('body').scrollTop = scrolls.get(note.id) || 0;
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

function openNote(id, slide = true) {
  slide &&= narrow.matches && !document.body.classList.contains('editing');
  if (id !== selectedId) dropUntouched();
  selectedId = id;
  document.body.classList.add('editing');
  // On phones the note is its own screen, so the system Back gesture has to work.
  if (narrow.matches) history[history.state?.note ? 'replaceState' : 'pushState']({ note: id }, '');
  renderList();
  renderEditor();
  if (slide) slideIn($('editor'), '2rem');
}

function showList(slide = true) {
  if (!document.body.classList.contains('editing')) return;
  const id = selectedId;
  dropUntouched();
  document.body.classList.remove('editing');
  renderList();
  renderEditor();
  if (slide && narrow.matches) slideIn($('list').parentElement, '-2rem');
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
  renderList();
  const icons = [$('list').querySelector(`li[data-id="${note.id}"] .pin svg`), note.id === selectedId && $('pin').firstElementChild];
  for (const icon of icons) if (icon) animate(icon, [{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], 220);
}

/* ---------- Delete and undo ---------- */

let deleted = [];
let toastTimer;

function deleteNote(note) {
  const order = visibleNotes(notes, query);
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
    if (narrow.matches) slideIn($('list').parentElement, '-2rem');
    if (history.state?.note) history.back();
  }
  if (!next || !focusRow(next.id)) $('new').focus();
}

function undoDelete() {
  const restored = deleted;
  if (!restored.length) return; // clicked while the toast was fading out
  hideToast();
  notes.push(...restored);
  restored.forEach(save);
  const last = restored.at(-1);
  if (narrow.matches) renderList();
  else openNote(last.id);
  $('announce').textContent = restored.length > 1 ? 'Notes restored' : 'Note restored';
  if (narrow.matches && document.body.classList.contains('editing')) $('back').focus();
  else if (!focusRow(last.id)) $('search').focus();
}

function showToast() {
  const text = deleted.length > 1 ? `${deleted.length} notes deleted` : 'Note deleted';
  $('toast').firstElementChild.textContent = text;
  $('toast').hidden = false;
  $('announce').textContent = `${text}. Undo is available.`;
  startToastTimer();
}

function hideToast() {
  clearTimeout(toastTimer);
  deleted = [];
  $('toast').hidden = true;
}

function startToastTimer() {
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 10000);
}

/* ---------- Events ---------- */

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
    clearSearch();
    dropUntouched();
    const note = { id: `u${Date.now()}`, title: '', body: '', pinned: false, edited: Date.now(), isNew: true };
    notes.push(note);
    openNote(note.id);
  }
  $('title').focus();
});

$('search').addEventListener('input', e => {
  query = e.target.value;
  renderList(false); // results should keep up with typing, not glide
  const count = visibleNotes(notes, query).length;
  $('announce').textContent = query.trim() ? `${count} ${count === 1 ? 'note' : 'notes'} found` : '';
});

function edited(field, value) {
  const note = find(selectedId);
  note[field] = value;
  note.edited = Date.now();
  delete note.isNew;
  saveSoon(note);
  renderList();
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

$('body').addEventListener('scroll', () => scrolls.set(selectedId, $('body').scrollTop));

$('pin').addEventListener('click', () => togglePin(find(selectedId)));
$('delete').addEventListener('click', () => deleteNote(find(selectedId)));
$('back').addEventListener('click', goBack);
$('undo').addEventListener('click', undoDelete);
for (const type of ['mouseenter', 'focusin']) $('toast').addEventListener(type, () => clearTimeout(toastTimer));
for (const type of ['mouseleave', 'focusout']) $('toast').addEventListener(type, () => { if (deleted.length) startToastTimer(); });

addEventListener('resize', fitTitle);
addEventListener('popstate', e => {
  const slide = !e.hasUAVisualTransition; // the browser already animated a back swipe
  if (find(e.state?.note)) openNote(e.state.note, slide);
  else showList(slide);
});

/* ---------- Start ---------- */

history.replaceState(null, '');
api.list().then(loaded => {
  notes = loaded;
  $('new').disabled = $('search').disabled = false;
  $('list').removeAttribute('aria-busy');
  animate($('list'), [{ opacity: 0 }, { opacity: 1 }]);
  if (narrow.matches) { renderList(); renderEditor(); }
  else openNote(visibleNotes(notes, query)[0].id);
});
