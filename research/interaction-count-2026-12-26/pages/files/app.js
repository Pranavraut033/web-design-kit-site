'use strict';

/* ---------- data and pure logic ---------- */

const day = d => new Date(2026, 11, d).getTime();
let nextId = 1;
const items = [];

function add(parentId, type, name, extra = {}) {
  const item = { id: nextId++, parentId, type, name, size: 0, modified: Date.now(), people: [], linkAccess: 'restricted', ...extra };
  items.push(item);
  return item;
}

const clients = add(0, 'folder', 'Client work', { modified: day(18) });
const photos = add(0, 'folder', 'Photos', { modified: day(3) });
add(0, 'folder', 'Archive', { modified: day(1) });
add(0, 'file', 'Budget 2027.xlsx', { size: 48200, modified: day(22), people: [{ email: 'maya@example.com', role: 'editor' }] });
add(0, 'file', 'Meeting notes.txt', { size: 3100, modified: day(24) });
const bakery = add(clients.id, 'folder', 'Corner Bakery', { modified: day(18), linkAccess: 'link' });
add(clients.id, 'file', 'Invoice template.docx', { size: 22800, modified: day(9) });
add(bakery.id, 'file', 'Menu draft.pdf', { size: 1240000, modified: day(17) });
add(bakery.id, 'file', 'Logo.svg', { size: 8700, modified: day(11) });
add(photos.id, 'file', 'Harbour at dusk.jpg', { size: 3420000, modified: day(2) });

const find = id => items.find(i => i.id === id);
const childrenOf = id => items.filter(i => i.parentId === id);
const descendants = id => childrenOf(id).flatMap(c => [c, ...descendants(c.id)]);
const taken = (parentId, name, selfId) =>
  childrenOf(parentId).some(i => i.id !== selfId && i.name.toLowerCase() === name.toLowerCase());

function freeName(parentId, name) {
  const dot = name.lastIndexOf('.');
  const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
  let result = name;
  for (let n = 1; taken(parentId, result); n++) result = `${stem} (${n})${ext}`;
  return result;
}

function nameError(parentId, name, selfId) {
  if (!name) return 'Enter a name.';
  if (name === '.' || name === '..' || name.includes('/')) return 'Names cannot be "." or "..", or contain "/".';
  if (selfId && taken(parentId, name, selfId)) return 'Something here already has that name.';
  return '';
}

function remove(id) {
  const gone = new Set([id, ...descendants(id).map(i => i.id)]);
  for (let i = items.length - 1; i >= 0; i--) if (gone.has(items[i].id)) items.splice(i, 1);
}

function formatSize(n) {
  if (n < 1000) return `${n} B`;
  if (n < 1e6) return `${Math.round(n / 1000)} KB`;
  return `${(n / 1e6).toFixed(1)} MB`;
}

/* ---------- interface ---------- */

if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id);
  const wait = (ms = 450) => new Promise(done => setTimeout(done, ms));
  let folderId = 0;
  let loading = false;
  let visit = 0;
  let statusTimer;

  // Text only ever goes in as text nodes, so file names and emails cannot inject markup.
  function h(tag, props = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (key.startsWith('on')) el[key] = value;
      else if (value !== false && value != null) el.setAttribute(key, value === true ? '' : value);
    }
    el.append(...kids.filter(k => k !== null && k !== false));
    return el;
  }

  function say(message) {
    $('status').textContent = message;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { $('status').textContent = ''; }, 4000);
  }

  function focusKey(key) {
    const el = document.querySelector(`[data-key="${key}"]`);
    (el || $('newFolder')).focus();
  }

  function render() {
    const active = document.activeElement?.dataset.key;
    const path = [];
    for (let f = find(folderId); f; f = find(f.parentId)) path.unshift(f);
    const all = [{ id: 0, name: 'My files' }, ...path];
    $('crumbs').replaceChildren(...all.map((f, i) => h('li', { class: 'crumb' },
      i === all.length - 1 ? h('strong', { 'aria-current': 'page', tabindex: -1, 'data-key': 'here' }, f.name) : h('a', { href: `#${f.id || ''}` }, f.name))));

    const list = childrenOf(folderId).sort((a, b) =>
      (a.type === 'file') - (b.type === 'file') || a.name.localeCompare(b.name, undefined, { numeric: true }));
    $('rows').replaceChildren(...(loading ? [] : list.map(row)));
    $('list').hidden = loading || !list.length;
    $('state').replaceChildren(...(loading ? [h('p', { class: 'empty' }, 'Loading…')]
      : list.length ? []
      : [h('div', { class: 'empty' }, h('p', {}, 'This folder is empty.'),
          h('button', { type: 'button', onclick: () => $('picker').click() }, 'Upload files'))]));
    if (active) focusKey(active);
  }

  function row(item) {
    const shared = item.linkAccess === 'link' || item.people.length;
    const ext = item.name.includes('.') ? item.name.split('.').pop().slice(0, 4).toUpperCase() : '';
    const button = (label, action, run) => h('button', {
      type: 'button', 'data-key': `${item.id}-${action}`, 'aria-label': `${label} ${item.name}`,
      disabled: item.pending, onclick: run,
    }, label);
    return h('tr', {},
      h('td', {}, h('div', { class: 'name' },
        h('span', { class: `icon ${item.type}`, 'aria-hidden': 'true' }, item.type === 'file' ? ext : ''),
        h('button', {
          type: 'button', class: 'open', title: item.name, disabled: item.pending, 'data-key': `${item.id}-open`,
          'aria-label': `${item.type === 'folder' ? 'Folder' : 'File'} ${item.name}${shared ? ', shared' : ''}`,
          onclick: () => { if (item.type === 'folder') location.hash = item.id; else details(item); },
        }, item.name),
        shared ? h('span', { class: 'badge' }, 'Shared') : null,
        item.pending ? h('span', { class: 'badge' }, 'Uploading…') : null)),
      h('td', { class: 'extra' }, new Date(item.modified).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })),
      h('td', { class: 'extra' }, item.type === 'folder' ? `${childrenOf(item.id).length} item${childrenOf(item.id).length === 1 ? '' : 's'}` : formatSize(item.size)),
      h('td', { class: 'actions' }, button('Rename', 'rename', () => rename(item)),
        button('Share', 'share', () => share(item)), button('Delete', 'delete', () => confirmDelete(item))));
  }

  async function navigate() {
    const id = Number(location.hash.slice(1)) || 0;
    if (id && find(id)?.type !== 'folder') {
      history.replaceState(null, '', location.pathname + location.search);
      say('That folder no longer exists.');
      return navigate();
    }
    const mine = ++visit;
    document.querySelector('dialog')?.close();
    folderId = id;
    loading = true;
    render();
    if (mine > 1) focusKey('here');
    await wait(300);
    if (mine !== visit) return;
    loading = false;
    render();
  }

  // A fresh element per dialog, so a late save can never close a newer one.
  function dialog(title, ...content) {
    const opener = document.activeElement?.dataset.key || document.activeElement?.id;
    const el = h('dialog', { 'aria-label': title }, h('h2', {}, title), ...content);
    el.onclose = () => {
      el.remove();
      const target = $(opener);
      if (target) target.focus(); else focusKey(opener);
    };
    document.body.append(el);
    el.showModal();
    return el;
  }

  const closeButton = label => h('button', { type: 'button', onclick: e => e.target.closest('dialog').close() }, label);

  function nameDialog(title, value, action, save) {
    const input = h('input', { class: 'wide', id: 'nameInput', value, maxlength: 200, autocomplete: 'off' });
    const error = h('p', { class: 'error', role: 'alert' });
    const submit = h('button', { class: 'primary' }, action);
    const form = h('form', {
      onsubmit: async e => {
        e.preventDefault();
        if (submit.disabled) return;
        submit.disabled = true;
        error.textContent = '';
        await wait();
        if (!el.open) return; // cancelled while saving
        const problem = save(input.value.trim());
        if (problem) {
          error.textContent = problem;
          submit.disabled = false;
          input.focus();
          return;
        }
        el.close();
        render();
      },
    }, h('label', { for: 'nameInput' }, 'Name'), input, error, h('div', { class: 'buttons' }, closeButton('Cancel'), submit));
    const el = dialog(title, form);
    input.focus();
    return input;
  }

  function newFolder() {
    const parent = folderId;
    nameDialog('New folder', freeName(parent, 'Untitled folder'), 'Create', name => {
      if (parent && !find(parent)) return 'This folder was deleted.';
      const problem = nameError(parent, name);
      if (!problem) say(`Created ${add(parent, 'folder', freeName(parent, name)).name}.`);
      return problem;
    }).select();
  }

  function rename(item) {
    const input = nameDialog('Rename', item.name, 'Save', name => {
      if (!find(item.id)) return 'This item was deleted.';
      const problem = nameError(item.parentId, name, item.id);
      if (!problem && name !== item.name) {
        Object.assign(item, { name, modified: Date.now() });
        say(`Renamed to ${name}.`);
      }
      return problem;
    });
    const dot = item.name.lastIndexOf('.');
    input.setSelectionRange(0, item.type === 'file' && dot > 0 ? dot : item.name.length);
  }

  function confirmDelete(item) {
    const count = descendants(item.id).length;
    const ok = h('button', {
      type: 'button', class: 'danger',
      onclick: async () => {
        ok.disabled = true;
        await wait();
        if (!el.open) return; // cancelled while deleting
        if (find(item.id)) {
          remove(item.id);
          say(`Deleted ${item.name}.`);
        }
        el.close();
        render();
      },
    }, 'Delete');
    const el = dialog(`Delete ${item.name}?`,
      h('p', {}, (count ? `The ${count} item${count > 1 ? 's' : ''} inside will be deleted too. ` : '') + 'This cannot be undone.'),
      h('div', { class: 'buttons' }, closeButton('Cancel'), ok));
  }

  function share(item) {
    const list = h('div');
    const error = h('p', { class: 'error', role: 'alert' });
    const note = h('p', { class: 'note', role: 'status' });
    const tell = (message, problem = '') => { note.textContent = message; error.textContent = problem; };
    const email = h('input', { type: 'email', id: 'email', required: true, placeholder: 'name@example.com', autocomplete: 'off', class: 'wide' });
    const roleSelect = (value, label, onchange) => h('select', { 'aria-label': label, onchange },
      ...['viewer', 'editor'].map(r => h('option', { value: r, selected: r === value }, r)));
    const newRole = roleSelect('viewer', 'Role for new person');
    const access = h('select', { id: 'access', class: 'wide', onchange: () => change(() => { item.linkAccess = access.value; }, 'Link access updated.') },
      h('option', { value: 'restricted' }, 'Restricted: only people added'),
      h('option', { value: 'link' }, 'Anyone with the link can view'));
    access.value = item.linkAccess;
    const link = h('input', { class: 'wide', readonly: true, 'aria-label': 'Share link', value: `https://shelf.example/s/${item.id}` });
    let el;
    let busy = false;

    async function change(apply, message) {
      if (busy) return;
      busy = true;
      const controls = el.querySelectorAll('[data-lock], form button, select');
      controls.forEach(c => { c.disabled = true; });
      tell('Saving…');
      await wait();
      apply();
      busy = false;
      tell(message);
      controls.forEach(c => { c.disabled = false; });
      draw();
      render();
      if (el.open && !el.contains(document.activeElement)) email.focus();
    }

    function draw() {
      list.replaceChildren(...(item.people.length ? item.people.map(p => h('div', { class: 'person' },
        h('span', {}, p.email),
        roleSelect(p.role, `Role for ${p.email}`, e => { const role = e.target.value; change(() => { p.role = role; }, 'Role updated.'); }),
        h('button', {
          type: 'button', 'data-lock': true, 'aria-label': `Remove ${p.email}`,
          onclick: () => change(() => { item.people = item.people.filter(x => x !== p); }, `Removed ${p.email}.`),
        }, 'Remove'))) : [h('p', {}, 'Not shared with anyone yet.')]));
    }

    const form = h('form', {
      onsubmit: e => {
        e.preventDefault();
        if (busy) return;
        const address = email.value.trim().toLowerCase();
        const role = newRole.value;
        if (item.people.some(p => p.email === address)) { tell('', 'That person already has access.'); return; }
        change(() => { item.people.push({ email: address, role }); email.value = ''; }, `Shared with ${address}.`);
      },
    }, h('label', { for: 'email' }, 'Add a person'), email, h('div', { class: 'buttons' }, newRole, h('button', { class: 'primary' }, 'Add')));

    const copy = h('button', {
      type: 'button',
      onclick: async () => {
        try {
          await navigator.clipboard.writeText(link.value);
          tell('Link copied.');
        } catch {
          link.select();
          tell('', 'Copy failed. The link is selected, so copy it by hand.');
        }
      },
    }, 'Copy link');

    el = dialog(`Share ${item.name}`, form, list, h('label', { for: 'access' }, 'General access'), access,
      h('label', {}, 'Link'), link, note, error, h('div', { class: 'buttons' }, copy, closeButton('Done')));
    draw();
  }

  function details(item) {
    const download = item.blob && h('button', {
      type: 'button', class: 'primary',
      onclick: () => {
        const url = URL.createObjectURL(item.blob);
        h('a', { href: url, download: item.name }).click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
    }, 'Download');
    dialog(item.name,
      h('p', {}, `${formatSize(item.size)}, modified ${new Date(item.modified).toLocaleString()}`),
      item.blob ? null : h('p', {}, 'This is a sample file, so it has no contents to open or download.'),
      h('div', { class: 'buttons' }, closeButton('Close'), download || null));
  }

  function upload(files) {
    const parent = folderId;
    for (const file of files) {
      const item = add(parent, 'file', freeName(parent, file.name), { size: file.size, blob: file, pending: true });
      wait(700 + Math.random() * 900).then(() => {
        if (!find(item.id)) return say(`${item.name} was not uploaded because its folder was deleted.`);
        item.pending = false;
        say(`Uploaded ${item.name}.`);
        render();
      });
    }
    if (files.length) say(`Uploading ${files.length} file${files.length > 1 ? 's' : ''}…`);
    render();
  }

  $('newFolder').onclick = newFolder;
  $('upload').onclick = () => $('picker').click();
  $('picker').onchange = e => {
    upload([...e.target.files]);
    e.target.value = '';
  };
  document.ondragover = e => {
    if (e.dataTransfer.types.includes('Files')) e.preventDefault();
  };
  document.ondrop = e => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    if (document.querySelector('dialog')) return;
    // shortcut: dropped folders are skipped; walk the entries if folder upload is wanted.
    const files = [...e.dataTransfer.items]
      .filter(i => i.kind === 'file' && !i.webkitGetAsEntry?.()?.isDirectory)
      .map(i => i.getAsFile());
    if (files.length) upload(files); else say('Folders cannot be uploaded. Drop files instead.');
  };
  window.onhashchange = navigate;
  navigate();
}

if (typeof module !== 'undefined') module.exports = { items, add, find, childrenOf, descendants, freeName, nameError, remove, formatSize };
