'use strict';

const $ = (sel, root = document) => root.querySelector(sel);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const day = d => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const euro = n => n.toLocaleString('en-GB', { style: 'currency', currency: 'EUR' });
const daysFromNow = n => { const d = new Date(); d.setDate(d.getDate() + n); return d; };

// ---- Made-up data, lost on reload ----

const now = new Date();
// Invoices go out on the 14th. invoiceDate(0) is the next one, invoiceDate(-1) the last one.
const invoiceDate = n => new Date(now.getFullYear(), now.getMonth() + (now.getDate() < 14 ? 0 : 1) + n, 14);

const PLANS = {
  Starter: { price: 19, limit: 5 },
  Team: { price: 49, limit: 15 },
  Business: { price: 129, limit: 50 },
};

const EVENTS = [
  ['swaps', 'Shift swaps', 'Someone asks to swap or drop a shift'],
  ['sick', 'Sick calls', 'Someone reports sick for a shift you manage'],
  ['open', 'Unfilled shifts', 'A shift is still open 24 hours before it starts'],
  ['joined', 'New people', 'Someone accepts an invite to the team'],
  ['weekly', 'Weekly summary', 'Hours and labour cost, every Monday morning'],
  ['payment', 'Payment problems', 'Your card is declined or about to expire. The email is always sent.'],
];
const ALWAYS_ON = 'payment-email';

const state = {
  profile: { name: 'Ines Moreau', email: 'ines@kestrelcoffee.example', title: 'Operations lead', timezone: 'Europe/Lisbon' },
  pendingEmail: '',
  photo: '',
  prefs: { 'swaps-email': false, 'swaps-phone': true, 'sick-email': true, 'sick-phone': true, 'open-email': false, 'open-phone': true, 'joined-email': true, 'joined-phone': false, 'weekly-email': true, 'weekly-phone': false, 'payment-email': true, 'payment-phone': false },
  // The first person is the signed-in owner; name and email come from the profile.
  members: [
    { id: 1, role: 'Owner', hue: 150 },
    { id: 2, name: 'Tomasz Wilk', email: 'tomasz@kestrelcoffee.example', role: 'Admin', hue: 210 },
    { id: 3, name: 'Adaeze Obi', email: 'adaeze@kestrelcoffee.example', role: 'Admin', hue: 32 },
    { id: 4, name: 'Hannah Lindqvist', email: 'hannah@kestrelcoffee.example', role: 'Member', hue: 340 },
    { id: 5, name: 'Ravi Menon', email: 'ravi@kestrelcoffee.example', role: 'Member', hue: 265 },
    { id: 6, name: 'João Teixeira', email: 'joao@kestrelcoffee.example', role: 'Member', hue: 185 },
  ],
  invites: [{ id: 7, email: 'mei.tanaka@mail.example', role: 'Member', sent: daysFromNow(-2) }],
  plan: 'Team',
  card: { brand: 'Visa', last4: '4242', expiry: `09/${String(now.getFullYear() + 2).slice(2)}` },
  details: { company: 'Kestrel Coffee Lda', vat: 'PT500000000', invoiceEmail: 'accounts@kestrelcoffee.example' },
  deleteOn: null,
};
let nextId = 8;

// Stands in for every request. Go offline (or use the browser's offline mode) to see the failure states.
const server = () => new Promise((resolve, reject) => setTimeout(() =>
  navigator.onLine ? resolve() : reject(new Error("You're offline, so nothing changed. Reconnect and try again.")), 700));

// ---- Shared behaviour ----

let toastTimer;
function toast(text, stay = false) {
  clearTimeout(toastTimer);
  $('#toast').innerHTML = `<p>${esc(text)}</p><button type="button">Dismiss</button>`;
  if (!stay) toastTimer = setTimeout(clearToast, 6000);
}
function clearToast() {
  const hadFocus = $('#toast').contains(document.activeElement);
  $('#toast').replaceChildren();
  if (hadFocus) keepFocus();
}

// When the focused control has gone, continue from the section heading instead of the top of the page.
function keepFocus() {
  if (document.activeElement === document.body || !document.activeElement?.checkVisibility()) {
    $('#content > section:not([hidden]) h1').focus({ preventScroll: true });
  }
}

async function busy(btn, work, fail = msg => toast(msg, true)) {
  if (btn.getAttribute('aria-disabled') === 'true') return;
  const label = btn.textContent;
  btn.textContent = btn.dataset.busy;
  btn.setAttribute('aria-disabled', 'true');
  try {
    await work();
  } catch (e) {
    fail(e.message);
  } finally {
    btn.textContent = label;
    btn.removeAttribute('aria-disabled');
  }
}

function note(form, text, bad = false) {
  const p = $('.note', form);
  p.textContent = text;
  p.classList.toggle('bad', bad);
}

function setError(el, msg) {
  let p = document.getElementById(`${el.id}-err`);
  if (!p) {
    if (!msg) return;
    p = document.createElement('p');
    p.id = `${el.id}-err`;
    p.className = 'err';
    el.after(p);
    el.setAttribute('aria-describedby', `${p.id} ${el.getAttribute('aria-describedby') ?? ''}`.trim());
  }
  p.textContent = msg;
  el.setAttribute('aria-invalid', String(!!msg));
}

const inputs = form => [...form.elements].filter(el => el.matches('input:not([type=radio], [type=hidden]), select'));

function check(form, rules = {}) {
  let first;
  for (const el of inputs(form)) {
    el.value = el.value.trim();
    const msg = el.validity.valueMissing ? el.dataset.missing
      : !el.validity.valid ? 'Enter an email address like name@example.com.'
      : rules[el.name]?.(el.value) || '';
    setError(el, msg);
    if (msg) first ??= el;
  }
  first?.focus();
  return !first;
}

document.addEventListener('input', e => {
  if (e.target.form) { setError(e.target, ''); note(e.target.form, ''); }
});

// A form with Save and Discard. `saved` is the stored object the fields mirror.
const unsaved = new Set();
function savedForm(form, saved, { rules, onSave }) {
  const discard = $('[data-discard]', form);
  const refresh = () => {
    const dirty = Object.keys(saved).some(k => form.elements[k].value.trim() !== saved[k]);
    discard.hidden = !dirty;
    unsaved[dirty ? 'add' : 'delete'](form);
    $(`nav a[href="#${form.closest('section').id}"]`).toggleAttribute('data-unsaved', dirty);
  };
  const fill = () => { for (const k in saved) form.elements[k].value = saved[k]; refresh(); };
  form.addEventListener('input', refresh);
  discard.addEventListener('click', () => {
    fill();
    inputs(form).forEach(el => setError(el, ''));
    note(form, '');
    $('.primary', form).focus();
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!check(form, rules)) return;
    const sent = Object.fromEntries(new FormData(form));
    note(form, '');
    busy($('.primary', form), async () => {
      await server();
      onSave?.(sent);
      Object.assign(saved, sent);
      refresh();
      renderAll();
      note(form, 'Saved.');
    }, msg => note(form, msg, true));
  });
  fill();
}
addEventListener('beforeunload', e => { if (unsaved.size) e.preventDefault(); });

function openDialog(dialog) {
  const form = $('form', dialog);
  form.reset();
  inputs(form).forEach(el => setError(el, ''));
  note(form, '');
  dialog.showModal();
}
function dialogForm(dialog, done, rules) {
  const form = $('form', dialog);
  $('[data-close]', dialog).addEventListener('click', () => dialog.close());
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!check(form, rules)) return;
    const data = Object.fromEntries(new FormData(form));
    note(form, '');
    busy($('[data-busy]', form), async () => {
      await server();
      dialog.close();
      done(data);
      renderAll();
      keepFocus();
    }, msg => note(form, msg, true));
  });
}

// ---- Drawing ----

const initials = name => name.split(/\s+/).map(w => w[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('').toUpperCase();
const myFace = () => state.photo ? `<img src="${esc(state.photo)}" alt="">` : esc(initials(state.profile.name));
const peopleCount = () => state.members.length + state.invites.length;

function renderProfile() {
  $('#me-name').textContent = state.profile.name;
  $('#me-avatar').innerHTML = $('#photo').innerHTML = myFace();
  $('#photo-remove').hidden = !state.photo;
  $('#pending-email').hidden = !state.pendingEmail;
  $('#pending-email-text').textContent = `Open the link we sent to ${state.pendingEmail} to finish the change. Until then, keep signing in with ${state.profile.email}.`;
}

function renderPrefs() {
  const cell = (id, name, channel) => {
    const key = `${id}-${channel}`;
    return key === ALWAYS_ON ? '<td class="muted">Always</td>'
      : `<td><label><input type="checkbox" name="${key}" aria-label="${name} by ${channel}" ${state.prefs[key] ? 'checked' : ''}></label></td>`;
  };
  $('#prefs').innerHTML = EVENTS.map(([id, name, about]) =>
    `<tr><th scope="row">${name}<p class="hint">${about}</p></th>${cell(id, name, 'email')}${cell(id, name, 'phone')}</tr>`).join('');
}

function renderTeam() {
  const focused = document.activeElement?.id;
  const { limit } = PLANS[state.plan];
  $('#seats').innerHTML = `${peopleCount()} of ${limit} places used on the ${state.plan} plan, counting invites. <a href="#billing">See plan</a>`;
  $('#invites-wrap').hidden = !state.invites.length;
  $('#invites').innerHTML = state.invites.map(i => `<li>
    <div><p>${esc(i.email)}</p><p class="hint">${i.role}, sent ${day(i.sent)}</p></div>
    <div class="controls">
      <button type="button" id="resend-${i.id}" data-resend="${i.id}" data-busy="Sending…" aria-label="Resend invite to ${esc(i.email)}">Resend</button>
      <button type="button" id="cancel-${i.id}" data-cancel="${i.id}" data-busy="Cancelling…" aria-label="Cancel invite to ${esc(i.email)}">Cancel invite</button>
    </div></li>`).join('');
  $('#members').innerHTML = state.members.map(m => {
    const me = m.role === 'Owner', who = me ? state.profile : m;
    return `<li>
    <span class="avatar" style="--hue:${m.hue}" aria-hidden="true">${me ? myFace() : esc(initials(who.name))}</span>
    <div><p>${esc(who.name)}${me ? ' <span class="muted">(you)</span>' : ''}</p><p class="hint">${esc(who.email)}</p></div>
    <div class="controls">${me ? 'Owner' : `
      <select id="role-${m.id}" data-role="${m.id}" aria-label="Role for ${esc(who.name)}">
        ${['Member', 'Admin'].map(r => `<option ${r === m.role ? 'selected' : ''}>${r}</option>`).join('')}
      </select>
      <button type="button" id="remove-${m.id}" data-remove="${m.id}" aria-label="Remove ${esc(who.name)}">Remove</button>`}
    </div></li>`;
  }).join('');
  if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
}

function renderBilling() {
  const { price, limit } = PLANS[state.plan];
  $('#plan-name').textContent = `${state.plan}, ${euro(price)} a month`;
  $('#plan-use').textContent = `Up to ${limit} people. You have ${peopleCount()}, counting invites.`;
  $('#next-invoice').textContent = state.deleteOn ? 'None. Your account is due to be deleted.' : `${euro(price)} on ${day(invoiceDate(0))}`;
  $('#plan-open').hidden = !!state.deleteOn;
  $('#card-name').textContent = `${state.card.brand} ending ${state.card.last4}`;
  $('#card-expiry').textContent = `Expires ${state.card.expiry}`;
}

function renderInvoices() {
  const { company, vat } = state.details;
  $('#invoices').innerHTML = [-1, -2, -3, -4, -5, -6].map(n => {
    const date = invoiceDate(n), number = `DR-${1048 + n}`;
    const file = `Dayrota invoice ${number}\nDate: ${day(date)}\nBilled to: ${company}, ${vat}\nTeam plan, one month\nTotal: ${euro(49)}\nPaid\n`;
    return `<tr><td>${day(date)}</td><td>${number}</td><td class="num">${euro(49)}</td>
      <td><a download="${number}.txt" href="data:text/plain;charset=utf-8,${esc(encodeURIComponent(file))}" aria-label="Download invoice ${number}">Download</a></td></tr>`;
  }).join('');
}

function renderDelete() {
  const on = state.deleteOn;
  $('#banner').hidden = $('#delete-done').hidden = !on;
  $('#delete-open').hidden = !!on;
  if (on) $('#banner-text').textContent = `Kestrel Coffee will be deleted on ${day(on)}.`;
  const others = state.members.length - 1;
  $('#delete-facts').innerHTML = [
    `Nothing is erased for 30 days. You can cancel until ${day(daysFromNow(30))}.`,
    `After that, all rotas, hours and messages are gone for good${others ? `, and ${others} other ${others === 1 ? 'person loses' : 'people lose'} access` : ''}.`,
    "You won't be charged again. The current month isn't refunded.",
  ].map(t => `<li>${t}</li>`).join('');
}

// Notification boxes are drawn once: their own handler keeps them right.
function renderAll() { renderProfile(); renderTeam(); renderBilling(); renderDelete(); }

// ---- Profile ----

const taken = email => state.members.some(m => m.email?.toLowerCase() === email.toLowerCase());

function setUpProfile() {
  $('#timezone').innerHTML = Intl.supportedValuesOf('timeZone').map(z => `<option value="${z}">${z.replaceAll('_', ' ')}</option>`).join('');
  savedForm($('#profile-form'), state.profile, {
    rules: { email: v => taken(v) && 'Someone on your team already uses this address.' },
    // A new address only waits for confirmation; the current one stays in the field.
    onSave(sent) {
      if (sent.email === state.profile.email) return;
      state.pendingEmail = sent.email;
      if ($('#email').value.trim() === sent.email) $('#email').value = state.profile.email;
      sent.email = state.profile.email;
    },
  });
  $('#pending-email-cancel').addEventListener('click', e => busy(e.target, async () => {
    await server();
    state.pendingEmail = '';
    renderProfile();
    toast('Email change cancelled.');
    keepFocus();
  }));

  $('#photo-pick').addEventListener('click', () => $('#photo-file').click());
  $('#photo-file').addEventListener('change', e => {
    const [file] = e.target.files;
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast('That photo is over 5 MB. Choose a smaller one.', true);
    busy($('#photo-pick'), async () => {
      const url = URL.createObjectURL(file), img = new Image();
      try {
        img.src = url;
        await img.decode().catch(() => { throw new Error("That file isn't a photo we can read. Use a JPG, PNG or WebP."); });
        await server();
      } catch (err) {
        URL.revokeObjectURL(url);
        throw err;
      }
      setPhoto(url);
      toast('Photo updated.');
    });
  });
  $('#photo-remove').addEventListener('click', e => busy(e.target, async () => {
    await server();
    setPhoto('');
    toast('Photo removed.');
    keepFocus();
  }));
}
function setPhoto(url) {
  URL.revokeObjectURL(state.photo);
  state.photo = url;
  renderAll();
}

// ---- Notifications ----

function setUpPrefs() {
  let waiting = 0;
  $('#prefs').addEventListener('change', async ({ target: box }) => {
    const on = box.checked, status = $('#prefs-status');
    waiting++;
    status.textContent = 'Saving…';
    let result = 'Saved.';
    try {
      await server();
      state.prefs[box.name] = on;
    } catch (e) {
      box.checked = state.prefs[box.name];
      result = '';
      toast(e.message, true);
    }
    if (!--waiting) status.textContent = result;
  });
}

// ---- Team ----

function setUpTeam() {
  const form = $('#invite-form');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const ok = check(form, {
      email: v => {
        const { limit } = PLANS[state.plan];
        if (taken(v) || v.toLowerCase() === state.profile.email.toLowerCase()) return 'This person is already on the team.';
        if (state.invites.some(i => i.email.toLowerCase() === v.toLowerCase())) return 'This person already has an invite. You can resend it below.';
        if (peopleCount() >= limit) return `All ${limit} places are used. Remove someone or change your plan first.`;
      },
    });
    if (!ok) return;
    const { email, role } = Object.fromEntries(new FormData(form));
    note(form, '');
    busy($('.primary', form), async () => {
      await server();
      state.invites.push({ id: nextId++, email, role, sent: new Date() });
      if ($('#invite-email').value.trim() === email) form.reset();
      renderAll();
      note(form, `Invite sent to ${email}.`);
    }, msg => note(form, msg, true));
  });

  $('#members').addEventListener('change', async ({ target }) => {
    const m = state.members.find(p => p.id === Number(target.dataset.role));
    const role = target.value;
    m.savedRole ??= m.role;
    m.role = role;
    try {
      await server();
      m.savedRole = role;
      toast(`${m.name} is now ${role === 'Admin' ? 'an admin' : 'a member'}.`);
    } catch (e) {
      m.role = m.savedRole;
      renderTeam();
      toast(e.message, true);
    }
  });

  $('#members').addEventListener('click', e => {
    const m = state.members.find(p => p.id === Number(e.target.dataset.remove));
    if (!m) return;
    $('#remove-h').textContent = `Remove ${m.name} from the team?`;
    $('#remove-id').value = m.id;
    openDialog($('#remove-dialog'));
  });
  dialogForm($('#remove-dialog'), ({ id }) => {
    const m = state.members.find(p => p.id === Number(id));
    state.members = state.members.filter(p => p !== m);
    toast(`${m.name} was removed.`);
  });

  $('#invites').addEventListener('click', ({ target }) => {
    const { resend, cancel } = target.dataset;
    const invite = state.invites.find(i => i.id === Number(resend ?? cancel));
    if (!invite) return;
    busy(target, async () => {
      await server();
      if (resend) invite.sent = new Date();
      else state.invites = state.invites.filter(i => i !== invite);
      renderAll();
      toast(resend ? `Invite sent again to ${invite.email}.` : `Invite to ${invite.email} cancelled.`);
      keepFocus();
    });
  });
}

// ---- Billing ----

const luhn = digits => [...digits].reverse().reduce((sum, d, i) => sum + (i % 2 ? (d * 2 > 9 ? d * 2 - 9 : d * 2) : +d), 0) % 10 === 0;
const parseExpiry = v => /^(0[1-9]|1[0-2])\s*\/\s*(?:20)?(\d\d)$/.exec(v);

function setUpBilling() {
  savedForm($('#details-form'), state.details, {});

  $('#plan-open').addEventListener('click', () => {
    const people = peopleCount();
    $('#plans').innerHTML = Object.entries(PLANS).map(([name, { price, limit }]) => {
      const over = people - limit;
      return `<label class="plan">
        <input type="radio" name="plan" value="${name}" ${name === state.plan ? 'checked' : ''} ${over > 0 ? 'disabled' : ''}>
        <span>${name}${name === state.plan ? ' <span class="muted">(current)</span>' : ''}<span class="hint"><br>${over > 0
          ? `Up to ${limit} people. Remove ${over} to switch.` : `Up to ${limit} people`}</span></span>
        <span class="num">${euro(price)} a month</span></label>`;
    }).join('');
    $('#plan-when').textContent = `The new limit applies at once. The new price starts with your next invoice on ${day(invoiceDate(0))}.`;
    openDialog($('#plan-dialog'));
  });
  dialogForm($('#plan-dialog'), ({ plan }) => {
    if (plan === state.plan) return toast(`You're still on ${plan}.`);
    state.plan = plan;
    toast(`You're now on ${plan}.`);
  });

  $('#card-open').addEventListener('click', () => openDialog($('#card-dialog')));
  // shortcut: card fields live in this page, swap for the payment provider's hosted fields before taking real cards
  dialogForm($('#card-dialog'), ({ number, expiry }) => {
    const [, month, year] = parseExpiry(expiry);
    const brand = { 3: 'Amex', 4: 'Visa', 5: 'Mastercard' }[number[0]] ?? 'Card';
    state.card = { brand, last4: number.replace(/\D/g, '').slice(-4), expiry: `${month}/${year}` };
    toast('Card replaced.');
  }, {
    number: v => {
      const digits = v.replace(/[\s-]/g, '');
      return !(/^\d{13,19}$/.test(digits) && luhn(digits)) && "That card number isn't right. Check the digits.";
    },
    expiry: v => {
      const m = parseExpiry(v);
      if (!m) return 'Use month and year, like 09/28.';
      return new Date(2000 + Number(m[2]), Number(m[1]), 1) <= new Date() && 'This card has expired.';
    },
    cvc: v => !/^\d{3,4}$/.test(v) && 'Enter the 3 or 4 digits.',
  });
}

// ---- Delete account ----

function setUpDelete() {
  $('#export').addEventListener('click', e => busy(e.target, async () => {
    await server();
    const { photo, ...data } = state;
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: 'kestrel-coffee-data.json' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast('Your data file is downloading.');
  }));
  $('#delete-start').addEventListener('click', () => {
    $('#delete-summary').textContent = `Everything stays in place until ${day(daysFromNow(30))}. After that it can't be recovered.`;
    openDialog($('#delete-dialog'));
  });
  dialogForm($('#delete-dialog'), () => {
    state.deleteOn = daysFromNow(30);
    toast(`Deletion scheduled for ${day(state.deleteOn)}.`);
    scrollTo(0, 0);
  }, { confirm: v => v.toLowerCase() !== 'kestrel coffee' && "That doesn't match. Type Kestrel Coffee." });
  $('#keep').addEventListener('click', e => busy(e.target, async () => {
    await server();
    state.deleteOn = null;
    renderAll();
    toast('Deletion cancelled. Your account stays.');
    keepFocus();
  }));
}

// ---- Start ----

function route(moveFocus) {
  const sections = [...document.querySelectorAll('#content > section')];
  const current = sections.find(s => s.id === location.hash.slice(1)) ?? sections[0];
  sections.forEach(s => { s.hidden = s !== current; });
  document.querySelectorAll('nav a').forEach(a => {
    if (a.hash === `#${current.id}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  const h1 = $('h1', current);
  document.title = `${h1.textContent} · Settings · Dayrota`;
  if (moveFocus) { h1.focus({ preventScroll: true }); scrollTo(0, 0); }
}

$('#toast').addEventListener('click', e => { if (e.target.matches('button')) clearToast(); });
$('.skip').addEventListener('click', e => {
  e.preventDefault(); // the hash belongs to the sections
  $('#content > section:not([hidden]) h1').focus();
});
addEventListener('hashchange', () => route(!$('#content').hidden));

async function load() {
  $('#loading').textContent = 'Loading your settings…';
  await server();
  setUpProfile(); setUpPrefs(); setUpTeam(); setUpBilling(); setUpDelete();
  renderAll(); renderPrefs(); renderInvoices();
  $('#loading').textContent = '';
  $('#retry').hidden = true;
  $('#content').hidden = false;
}
const loadFailed = () => {
  $('#loading').textContent = "Your settings didn't load. Check your connection.";
  $('#retry').hidden = false;
};
$('#retry').addEventListener('click', e => busy(e.target, async () => { await load(); keepFocus(); }, loadFailed));
route(false);
load().catch(e => { console.error(e); loadFailed(); });
