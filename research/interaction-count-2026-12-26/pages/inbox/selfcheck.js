// Run with: node selfcheck.js. Checks the ticket logic against a tiny stand-in for the page.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const read = f => fs.readFileSync(`${__dirname}/${f}`, 'utf8');

function boot(search) {
  const byId = {};
  const node = () => ({
    children: [], attrs: {}, on: {}, dataset: {}, textContent: '', value: '',
    classList: { toggle() {} },
    append(...c) { this.children.push(...c); },
    replaceChildren(...c) { this.children = c; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    addEventListener(k, f) { this.on[k] = f; },
    querySelector() { return null; }, focus() {}, parentElement: {},
  });
  const $ = id => byId[id] ??= node();
  $('filters').children = ['open', 'mine', 'unassigned', 'closed'].map(f => {
    const count = node();
    return Object.assign(node(), { dataset: { filter: f }, count, querySelector: () => count });
  });
  const location = { search, hash: '', replace(h) { this.hash = h; } };
  const ctx = vm.createContext({
    document: { getElementById: $, createElement: node, activeElement: null },
    matchMedia: () => ({ matches: false }), location, navigator: { platform: 'Mac' },
    addEventListener() {}, Option: function () {}, URLSearchParams, clearTimeout() {},
    setTimeout: (f, ms) => { if (ms < 1000) setImmediate(f); },
  });
  vm.runInContext(`${read('data.js')}\n${read('app.js')}\n;globalThis.now = () => ({ current, tickets, ME });`, ctx);
  return { $, now: () => ctx.now(), counts: () => $('filters').children.map(b => b.count.textContent) };
}
const settle = () => new Promise(r => setTimeout(r, 20));

(async () => {
  let p = boot('');
  await settle();
  const t = p.now().current;
  assert.equal(t.id, 4127);
  assert.deepEqual(p.counts(), [8, 2, 3, 2]);

  p.$('assignee').on.change({ target: { value: p.now().ME } });
  p.$('toggle').on.click();
  await settle();
  assert.deepEqual(p.counts(), [7, 2, 2, 3]);
  assert(p.$('composer').hidden);
  p.$('toggle').on.click();
  await settle();
  assert.deepEqual(p.counts(), [8, 3, 2, 2]);

  const submit = () => p.$('composer').on.submit({ preventDefault() {} });
  const before = t.messages.length;
  submit();
  assert.equal(t.error, 'Write a reply first.');
  p.$('reply').on.input({ target: { value: ' Hello ' } });
  submit(); submit();
  await settle();
  assert.equal(t.messages.length, before + 1, 'a double submit sends once');
  assert.equal(t.messages.at(-1).text, 'Hello');
  assert.equal(t.draft, '');

  p = boot('?fail=send');
  await settle();
  p.$('reply').on.input({ target: { value: 'Hello' } });
  submit();
  await settle();
  assert.equal(p.now().current.draft, 'Hello', 'a failed send keeps the text');
  assert(p.now().current.error);

  p = boot('?fail=save');
  await settle();
  p.$('toggle').on.click();
  await settle();
  assert.equal(p.now().current.open, true, 'a failed close is undone');

  p = boot('?fail=load');
  await settle();
  assert.equal(p.$('retry').hidden, false);
  p.$('retry').on.click();
  await settle();
  assert.equal(p.now().tickets.length, 10);
  console.log('ok');
})();
