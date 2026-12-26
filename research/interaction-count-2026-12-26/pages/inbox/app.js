const $ = id => document.getElementById(id);
const narrow = matchMedia('(max-width: 800px)');

const FILTERS = {
  open: { match: t => t.open, empty: 'No open tickets.' },
  mine: { match: t => t.open && t.assignee === ME, empty: 'No open tickets are assigned to you.' },
  unassigned: { match: t => t.open && !t.assignee, empty: 'Every open ticket has an owner.' },
  closed: { match: t => !t.open, empty: 'No closed tickets.' },
};

let tickets = [];
let filter = 'open';
let current; // the ticket named in the URL hash, if any

/* ---------- Pretend server ---------- */

// Add ?fail=load, ?fail=save or ?fail=send to the URL to see that request fail once.
let failOnce = new URLSearchParams(location.search).get('fail');

function request(kind) {
  return new Promise((resolve, reject) => setTimeout(() => {
    if (failOnce !== kind) return resolve();
    failOnce = null;
    reject(new Error(`${kind} failed`));
  }, 600));
}

/* ---------- Helpers ---------- */

function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

const clock = at => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function dayName(at) {
  const day = new Date();
  if (new Date(at).toDateString() === day.toDateString()) return 'Today';
  day.setDate(day.getDate() - 1);
  if (new Date(at).toDateString() === day.toDateString()) return 'Yesterday';
  return new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function timeTag(at, text) {
  const node = el('time', '', text);
  node.dateTime = new Date(at).toISOString();
  return node;
}

const lastMessage = t => t.messages.findLast(m => m.from);

const visibleTickets = () => tickets
  .filter(FILTERS[filter].match)
  .sort((a, b) => lastMessage(b).at - lastMessage(a).at);

let statusTimer;
function announce(text) {
  $('status').textContent = text;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { $('status').textContent = ''; }, 6000);
}

/* ---------- Drawing ---------- */

function row(t) {
  const last = lastMessage(t);
  const day = dayName(last.at);
  const hasDraft = t.draft.trim() && t !== current;
  const preview = hasDraft ? `Draft: ${t.draft}` : last.from === ME ? `You: ${last.text}` : last.text;

  const time = timeTag(last.at, day === 'Today' ? clock(last.at) : day);
  time.className = 'row-time';
  const name = el('span', 'row-name', t.name);
  if (t.unread) name.append(el('span', 'sr', ', unread'));

  const link = el('a', t.unread ? 'unread' : '',
    name, time,
    el('span', 'row-subject', t.subject),
    el('span', 'row-preview', preview),
    el('span', t.assignee ? 'row-owner' : 'row-owner none',
      t.assignee === ME ? 'You' : t.assignee.split(' ')[0] || 'Unassigned'));
  link.href = `#${t.id}`;
  if (t === current) link.setAttribute('aria-current', 'true');
  return el('li', '', link);
}

function renderList() {
  for (const button of $('filters').children) {
    const name = button.dataset.filter;
    button.setAttribute('aria-pressed', name === filter);
    button.querySelector('span').textContent = tickets.filter(FILTERS[name].match).length;
  }
  // Rows are rebuilt, so put keyboard focus back on the same one.
  const focused = document.activeElement?.closest('#list a')?.getAttribute('href');
  $('list').replaceChildren(...visibleTickets().map(row));
  $('list-note').textContent = FILTERS[filter].empty;
  if (focused) rowLink(focused)?.focus();
}

const rowLink = href => $('list').querySelector(`a[href="${href}"]`);

function messageNode(m) {
  const stamp = timeTag(m.at, `${dayName(m.at)}, ${clock(m.at)}`);
  if (m.event) return el('p', 'event', `${m.event}. `, stamp);
  return el('article', TEAM.includes(m.from) ? 'message team' : 'message',
    el('div', 'message-head', el('strong', '', m.from === ME ? 'You' : m.from), stamp),
    el('div', 'message-text', m.text));
}

function renderTicket() {
  const t = current;
  $('app').classList.toggle('reading', !!t);
  $('ticket').hidden = !t;
  $('empty').hidden = !!t;
  document.title = t ? `${t.subject} | Support inbox` : 'Support inbox';
  if (!t) return;

  $('subject').textContent = t.subject;
  $('meta').textContent = `${t.name}, ${t.email}. Ticket ${t.id}, ${t.open ? 'open' : 'closed'}.`;
  $('assignee').value = t.assignee;
  $('toggle').textContent = t.open ? 'Close ticket' : 'Reopen ticket';
  $('toggle').setAttribute('aria-disabled', t.sending);

  const box = $('messages');
  const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  box.replaceChildren(...t.messages.map(messageNode));

  $('composer').hidden = !t.open;
  $('closed-note').hidden = t.open;
  $('closed-note').textContent = 'This ticket is closed. Reopen it to reply.'
    + (t.draft.trim() ? ' Your unsent draft is kept.' : '');
  $('reply-label').textContent = `Reply to ${t.name}`;
  if ($('reply').value !== t.draft) $('reply').value = t.draft;
  $('reply').readOnly = t.sending;
  $('reply').setAttribute('aria-invalid', !!t.error);
  $('reply-error').textContent = t.error;
  $('send').textContent = t.sending ? 'Sending…' : 'Send reply';
  $('send').setAttribute('aria-disabled', t.sending);

  if (atEnd) scrollToEnd();
}

function render() {
  renderList();
  renderTicket();
}

function scrollToEnd() {
  $('messages').scrollTop = $('messages').scrollHeight;
}

/* ---------- Actions ---------- */

function openFromHash() {
  current = tickets.find(t => `#${t.id}` === location.hash);
  if (current) current.unread = false;
  render();
  scrollToEnd();
}

// Shows the change at once, then puts back the last saved value if the server refuses it.
async function save(t, change, event) {
  Object.assign(t, change);
  render();
  try {
    await request('save');
    Object.assign(t.saved, change);
    t.messages.push({ event: `You ${event}`, at: Date.now() });
    announce(`You ${event}.`);
  } catch {
    for (const key in change) if (t[key] === change[key]) t[key] = t.saved[key];
    announce(`The change to ticket ${t.id} was not saved. Please try again.`);
  }
  render();
}

async function send() {
  const t = current;
  const text = t.draft.trim();
  if (t.sending) return;
  if (!text) {
    t.error = 'Write a reply first.';
    render();
    $('reply').focus();
    return;
  }
  t.sending = true;
  t.error = '';
  render();
  try {
    await request('send');
    t.messages.push({ from: ME, at: Date.now(), text });
    t.draft = '';
    announce(`Reply sent to ${t.name}.`);
  } catch {
    t.error = 'Reply not sent. Your text is still here, so you can try again.';
    if (t !== current) announce(`Your reply to ${t.name} was not sent. It is saved as a draft.`);
  }
  t.sending = false;
  render();
  if (t === current) scrollToEnd();
}

async function load() {
  $('retry').hidden = true;
  $('list-note').textContent = 'Loading conversations…';
  try {
    await request('load');
  } catch {
    $('list-note').textContent = 'The conversations did not load.';
    $('retry').hidden = false;
    return;
  }
  const now = Date.now();
  tickets = SEED.map(t => ({
    ...t,
    messages: t.messages.map(m => ({ ...m, at: now - m.at * 60000 })),
    saved: { open: t.open, assignee: t.assignee },
    draft: '', error: '', sending: false,
  }));
  for (const button of $('filters').children) button.disabled = false;
  if (!location.hash && !narrow.matches) location.replace(`#${visibleTickets()[0].id}`);
  openFromHash();
}

/* ---------- Events ---------- */

$('assignee').append(new Option('Unassigned', ''),
  ...TEAM.map(name => new Option(name === ME ? `${name} (you)` : name, name)));

const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
$('shortcut').textContent = isMac ? '⌘ Return to send' : 'Ctrl + Enter to send';

addEventListener('hashchange', () => {
  const previous = current;
  openFromHash();
  if (!narrow.matches) return;
  // On small screens the other pane just disappeared, so move focus to the one now showing.
  if (current) $('subject').focus();
  else ((previous && rowLink(`#${previous.id}`)) || $('filters').querySelector('[aria-pressed="true"]')).focus();
});

$('filters').addEventListener('click', e => {
  const button = e.target.closest('button');
  if (!button) return;
  filter = button.dataset.filter;
  renderList();
  $('list').parentElement.scrollTop = 0;
});

$('assignee').addEventListener('change', e => {
  const assignee = e.target.value;
  save(current, { assignee },
    !assignee ? `unassigned ticket ${current.id}`
      : `assigned ticket ${current.id} to ${assignee === ME ? 'yourself' : assignee}`);
});

$('toggle').addEventListener('click', () => {
  if (current.sending) return;
  save(current, { open: !current.open }, `${current.open ? 'closed' : 'reopened'} ticket ${current.id}`);
});

$('reply').addEventListener('input', e => {
  current.draft = e.target.value;
  if (current.error) {
    current.error = '';
    renderTicket();
  }
});

$('reply').addEventListener('keydown', e => {
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.isComposing) {
    e.preventDefault();
    send();
  }
});

$('composer').addEventListener('submit', e => {
  e.preventDefault();
  send();
});

$('retry').addEventListener('click', load);

load();
