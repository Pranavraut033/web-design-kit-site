// Every page loads this: tabs and search (interactions.html), the switch and its small app (index.html), fitting and theming the
// demo frames, live examples. Each part does nothing where its elements are missing.

// Tabs: "all" shows every section, any other shows one. The choice lives in the URL hash.
const tabs = [...document.querySelectorAll('.tabs button')];
const sections = [...document.querySelectorAll('[data-section]')], gallery = document.getElementById('gallery');
const frames = [...document.querySelectorAll('.sheet iframe')];

const sheets = [...document.querySelectorAll('.sheets .sheet')];   // the four on the home page too, not the sample on the About page
const q = document.getElementById('q'), qStatus = document.getElementById('q-status'), none = document.getElementById('none');
let tab = 'all';
let arrange = null;   // lamps.js puts its layout here: it runs after every change of the sheets shown

// Search. A sheet matches when every word typed starts a word on it (data-q) or one of its related words (data-k, from
// tools/search-words.json), so "clock" finds the time drum. Endings (-s, -ing, -ed) are forgiven and "drop down" finds "dropdown".
// Only when nothing matches: one typing mistake per word is forgiven, then the sheets sharing the most words are shown.
const wordsOf = t => t.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/['\u2019]/g, '').match(/[\p{L}\p{N}]+/gu) || [];
const SMALL = new Set('a an and are as at by for from i in into is it like of on or that the this to when where which with effect animation interaction ui'.split(' '));
const index = sheets.map(s => {
  const w = wordsOf(s.dataset.q + ' ' + (s.dataset.k || ''));
  return [...new Set([...w, ...w.slice(1).map((x, i) => w[i] + x)])];      // the pairs find "dropdown" in "drop down"
});
const vocabulary = [...new Set(sheets.flatMap(s => wordsOf(s.dataset.q + ' ' + (s.dataset.k || ''))))];
const forms = w => [w, ...['s', 'es', 'ing', 'ed'].filter(e => w.endsWith(e) && w.length - e.length >= 4).map(e => w.slice(0, -e.length)),
  ...(/(.)\1(ing|ed)$/.test(w) ? [w.replace(/.(ing|ed)$/, '')] : []), ...(w.endsWith('ies') && w.length > 5 ? [w.slice(0, -3) + 'y'] : []), ...(w.endsWith('e') && w.length > 5 ? [w.slice(0, -1)] : [])];
const has = (i, w) => forms(w).some(f => index[i].some(x => x.startsWith(f)));
// Letters changed, missing, added or swapped between two words; stops counting above the limit.
function mistakes(a, b, limit) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let before, last = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = last; last = row;
  }
  return last[b.length];
}
function nearest(w) {
  if (w.length < 4 || sheets.some((_, i) => has(i, w))) return w;
  const limit = w.length < 8 ? 1 : 2;
  const near = vocabulary.filter(x => x[0] === w[0] || w.length > 5).map(x => [Math.min(...forms(w).map(f => mistakes(f, x, limit))) + (x[0] !== w[0]) / 2, x]).filter(n => n[0] <= limit).sort((a, b) => a[0] - b[0]);
  return near.length ? near[0][1] : w;
}
let asked, answer;
function search(text) {
  if (text === asked) return answer;
  const typed = wordsOf(text), words = typed.filter(w => !SMALL.has(w));
  const all = ws => new Set(sheets.filter((_, i) => ws.every(w => has(i, w)) || (ws.length === 2 && has(i, ws.join('')))));
  let used = words.length ? words : typed, found = all(used), close = false;
  if (used.length && !found.size) { used = used.map(nearest); found = all(used); close = found.size > 0; }
  if (used.length > 1 && !found.size) {
    const score = sheets.map((_, i) => used.filter(w => has(i, w)).length), best = Math.max(...score);
    if (best) { found = new Set(sheets.filter((_, i) => score[i] === best)); close = true; }
  }
  asked = text;
  return answer = { words: used, found, close };
}

function show(name, pressed) {
  if (name !== undefined) tab = tabs.some(b => b.dataset.tab === name) ? name : 'all';
  tabs.forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === tab));
  const { words, found: matches, close } = search(q ? q.value : '');
  let found = 0;
  sheets.forEach(s => { s.hidden = !matches.has(s); });
  document.querySelector('.sheets')?.classList.toggle('flat', words.length > 0);   // matches from all groups side by side
  sections.forEach(s => {
    const any = [...s.querySelectorAll('.sheet')].some(c => !c.hidden);
    s.hidden = !any || (tab !== 'all' && s.dataset.section !== tab);
    if (!s.hidden) found += s.querySelectorAll('.sheet:not([hidden])').length;
  });
  if (!found && tab !== 'all' && words.length && pressed) { q.value = ''; return show(); }   // a pressed group wins over a search with no match in it
  if (!found && tab !== 'all' && sheets.some(s => !s.hidden)) return show('all');          // typing: the matches are in other groups
  const inUrl = location.hash.slice(1);                                // keep a group named in the address in step with the tab shown
  if (inUrl !== tab && (tabs.some(b => b.dataset.tab === inUrl) || pressed)) history.replaceState(null, '', tab === 'all' ? location.pathname : '#' + tab);
  const nothing = none && !none.hidden;
  if (none) none.hidden = found > 0;
  if (qStatus) qStatus.textContent = !words.length || !found ? '' : close ? `Nothing matches exactly. Closest: ${found} for \u201c${words.join(' ')}\u201d`
    : `${found} ${found === 1 ? 'interaction' : 'interactions'} for \u201c${q.value.trim()}\u201d`;
  frames.forEach(fit);  // frames that loaded while hidden
  arrange?.();
  if (nothing && found) gallery.scrollIntoView({ behavior: 'instant' });   // the browser would hold on to the page's end, the only thing that was there
}
// Brings a sheet's top just under the bars. Taken from the layout, because a sheet can be drawn tilted and further away than it stands.
function bringSheet(sheet) {
  let top = 0;
  for (let el = sheet; el; el = el.offsetParent) top += el.offsetTop;
  scrollTo({ top: top - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop), behavior: 'instant' });
}
if (q) {
  q.addEventListener('input', () => {
    show(q.value.trim() ? 'all' : undefined);           // a search looks through every group
    if (/[\p{L}\p{N}]/u.test(q.value)) gallery.scrollIntoView({ behavior: 'instant' });   // bring the matches into view, from anywhere on the page
  });
  const clearSearch = () => { q.value = ''; show(); q.focus(); };
  document.getElementById('q-clear').addEventListener('click', clearSearch);
  q.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229) return;     // Enter here confirms a word in an input method
    if (e.key === 'Escape' && q.value) { e.preventDefault(); clearSearch(); }
    if (e.key === 'Enter' && q.value.trim()) { const first = document.querySelector('#gallery section:not([hidden]) .sheet:not([hidden]) .open'); if (first) { first.focus({ preventScroll: true }); bringSheet(first.closest('.sheet')); } }
  });
  // Cmd+K on Apple devices, Ctrl+K elsewhere, jumps to the search. The key hint is shown only where it is true.
  const apple = /mac|iphone|ipad/i.test(navigator.userAgentData?.platform || navigator.platform);
  const keyHint = document.getElementById('q-key');
  keyHint.innerHTML = apple ? '<span>\u2318</span>K' : '<span>Ctrl</span>K';
  keyHint.hidden = false;
  q.setAttribute('aria-keyshortcuts', apple ? 'Meta+K' : 'Control+K');
  document.getElementById('q-keys').prepend((apple ? 'Command K' : 'Control K') + ' comes here. ');
  const toSearch = e => {
    const isK = e.key.toLowerCase() === 'k' || (e.code === 'KeyK' && !/^[a-z]$/i.test(e.key));   // the K key on a non-Latin layout too
    if (!isK || e.defaultPrevented || (apple ? !e.metaKey || e.ctrlKey : !e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
    e.preventDefault(); window.focus(); q.focus(); q.select();
  };
  addEventListener('keydown', toSearch);
  // Keys pressed inside a demo stay in its frame, so each frame listens too. A demo that uses the shortcut itself keeps it.
  document.querySelectorAll('.sheet iframe').forEach(f => f.addEventListener('load', () => f.contentWindow.addEventListener('keydown', toSearch)));
  addEventListener('pageshow', () => show());           // a reload or Back can restore the typed search
}
// The row of groups is wider than most windows. The arrows are for the mouse; Tab and swiping reach every group without them.
const row = document.querySelector('.tabs .wrap');
if (row) {
  const slide = x => row.scrollBy({ left: x, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  const edges = () => {
    row.parentElement.classList.toggle('more-l', row.scrollLeft > 4);
    row.parentElement.classList.toggle('more-r', row.scrollLeft + row.clientWidth < row.scrollWidth - 4);
  };
  [['l', 'M10 3 5 8l5 5'], ['r', 'M6 3l5 5-5 5']].forEach(([side, path]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'move ' + side; b.tabIndex = -1; b.setAttribute('aria-hidden', 'true');
    b.innerHTML = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
    b.addEventListener('click', () => slide((side === 'l' ? -0.7 : 0.7) * row.clientWidth));
    row.after(b);
  });
  row.addEventListener('scroll', edges, { passive: true });
  row.addEventListener('focusin', e => { const a = e.target.getBoundingClientRect(), w = row.getBoundingClientRect(); if (a.left < w.left + 100) slide(a.left - w.left - 100); else if (a.right > w.right - 100) slide(a.right - w.right + 100); });
  new ResizeObserver(edges).observe(row);
  edges();
}
tabs.forEach(b => b.addEventListener('click', () => {
  show(b.dataset.tab, true);
  if (document.querySelector('.finder').getBoundingClientRect().top <= document.querySelector('.pegbar').offsetHeight) gallery.scrollIntoView({ behavior: 'instant' });
}));

// Each demo frame takes the page's colours and is sized to its content. Same origin, so its document is readable.
const MAP = { '--bg': '--surface', '--surface': '--surface-2', '--text': '--text', '--muted': '--muted', '--line': '--border',
  '--accent': '--primary', '--on-accent': '--on-primary', '--danger': '--danger', '--track': '--track' };
function theme(f) {
  const doc = f.contentDocument; if (!doc || !doc.documentElement) return;
  const cs = getComputedStyle(document.documentElement);
  for (const k in MAP) doc.documentElement.style.setProperty(k, cs.getPropertyValue(MAP[k]).trim());
  const m = doc.querySelector('main'); if (m) m.style.paddingInline = '0';  // the sheet already gives the margin
}
const MAX_FRAME_PX = 760;
function fit(f) {
  const doc = f.contentDocument, m = doc && doc.querySelector('main');
  if (!m || !f.offsetParent) return;
  m.style.minHeight = '0';                 // measure the content, not the frame it currently fills
  const h = Math.ceil(m.getBoundingClientRect().height);
  m.style.minHeight = '';
  if (h <= 0) return;
  f.style.height = Math.min(MAX_FRAME_PX, Math.max(220, h)) + 'px';
  doc.documentElement.style.overflow = h <= MAX_FRAME_PX ? 'hidden' : '';   // no inner scrollbar when it all fits
}
frames.forEach(f => f.addEventListener('load', () => {
  if (!f.contentDocument || !f.contentDocument.querySelector('main')) return;
  theme(f); fit(f);
  new f.contentWindow.ResizeObserver(() => fit(f)).observe(f.contentDocument.querySelector('main').firstElementChild);
}));
addEventListener('resize', () => frames.forEach(fit));
// Used demos: the number plate turns bright, like the brass people keep touching. Kept in the page only, never stored.
const tried = document.getElementById('tried'), used = new Set();
if (tried) frames.forEach(f => f.addEventListener('load', () => ['pointerdown', 'keydown'].forEach(type => f.contentWindow.addEventListener(type, e => {
  const sheet = f.closest('.sheet');
  if (used.has(sheet) || e.key === 'Tab') return;
  used.add(sheet); sheet.classList.add('used');
  tried.querySelector('b').textContent = used.size;   // only the number: a line that appears here would push the demo away from the finger
}, true))));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => frames.forEach(theme));
// A demo is loaded only when its sheet is really on screen, so animations that play on open are seen.
const seen = new IntersectionObserver(items => items.forEach(it => {
  if (it.isIntersecting) load(it.target);
}), { threshold: 0.35 });
function load(f) { if (!f.src) f.src = f.dataset.src; seen.unobserve(f); }
frames.forEach(f => seen.observe(f));
// Tab reaches a frame before it is on screen, and an empty frame has nothing to focus, so the next two are loaded ahead.
document.addEventListener('focusin', e => {
  const open = sheets.filter(s => s.offsetParent), at = open.indexOf(e.target.closest('.sheet'));
  if (at >= 0 || e.target.closest('.finder, .skip')) open.slice(Math.max(at, 0), at + 3).forEach(s => load(s.querySelector('iframe')));
});

// A hash can name a tab (#controls), a single sheet (#ripple) or a page section (#support). landing() is what it brings into view.
const isTab = name => tabs.some(b => b.dataset.tab === name);
const landing = () => { const target = location.hash.slice(1); return isTab(target) ? gallery : target && document.getElementById(target); };
function route(first) {
  const target = location.hash.slice(1), el = landing();
  if (el && el.classList.contains('sheet')) { if (q) q.value = ''; show('all'); }   // a linked sheet must not be filtered away
  else if (isTab(target) || first) show(isTab(target) ? target : 'all');
  if (!el) return;
  // A sheet: jump there at once, and again when the page has settled, since a long smooth scroll would load demos that move the layout.
  const jump = () => el.classList.contains('sheet') ? bringSheet(el) : el.scrollIntoView({ behavior: 'instant' });
  if (first) { jump(); addEventListener('load', () => { jump(); setTimeout(jump, 400); }, { once: true }); }
  else if (el === gallery || el.closest('.sheets, .support, .foot') || document.querySelector('.sheets')?.getBoundingClientRect().top < 0) { jump(); setTimeout(jump, 400); }   // to or from anywhere past the first sheet
  else el.scrollIntoView();
}
route(true);
addEventListener('hashchange', () => route(false));

// Only one bar stays while reading down: once the tabs reach the top bar, the top bar makes way. Scrolling up, or focus in it, brings it back.
const bar = document.querySelector('.pegbar'), finderEl = document.querySelector('.finder');
if (finderEl) {
  const NUDGE_PX = 8;        // smaller moves are layout settling, not a change of direction
  let last = scrollY;
  const setDown = on => document.documentElement.classList.toggle('down', on);
  addEventListener('scroll', () => {
    const stuck = finderEl.getBoundingClientRect().top <= bar.offsetHeight + 1;
    if (!stuck) setDown(false);
    if (Math.abs(scrollY - last) < NUDGE_PX) return;
    setDown(stuck && scrollY > last && !bar.contains(document.activeElement));
    last = scrollY;
  }, { passive: true });
  bar.addEventListener('focusin', () => setDown(false));
}

// Copy buttons. If the clipboard is blocked, the text is selected so it can be copied by hand.
document.querySelectorAll('[data-copy]').forEach(b => {
  const text = document.getElementById(b.dataset.copy), label = b.textContent;
  b.hidden = false; b.setAttribute('aria-live', 'polite');
  let timer;
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(text.textContent); b.textContent = 'Copied. Paste it into your agent'; }
    catch { const fold = text.closest('details'); if (fold) fold.open = true; getSelection().selectAllChildren(text); b.textContent = 'Selected, now copy it'; }
    clearTimeout(timer); timer = setTimeout(() => { b.textContent = label; }, 2500);
  });
});

// Hero headline: the three blue words do what they say. This is pointer play on top of plain heading text;
// nothing here is needed to use the page, so there is no keyboard version. With reduced motion only the press dims.
const RUBBER_PX = 140;       // how far a dragged word can stretch before it resists hard
const LEAN = 0.22;           // share of the pointer's offset that the hover word follows
const calm = matchMedia('(prefers-reduced-motion: reduce)');
document.querySelectorAll('.word').forEach(w => {
  const kind = w.dataset.word;
  const rest = () => { w.classList.remove('live', 'down'); w.style.transform = ''; };
  if (kind === 'press') {
    w.addEventListener('pointerdown', e => {
      w.classList.add('down');
      if (calm.matches) return;
      const r = w.getBoundingClientRect(), ring = document.createElement('i');
      ring.className = 'ring'; ring.style.left = e.clientX - r.left + 'px'; ring.style.top = e.clientY - r.top + 'px';
      ring.addEventListener('animationend', () => ring.remove()); w.append(ring);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => w.addEventListener(t, rest));
  }
  if (kind === 'drag') {
    let from = null;
    const rubber = d => d / (1 + Math.abs(d) / RUBBER_PX);   // the further the pull, the less the word follows
    w.addEventListener('pointerdown', e => { if (e.button !== 0 || calm.matches) return; from = [e.clientX, e.clientY]; w.setPointerCapture(e.pointerId); w.classList.add('live'); });
    w.addEventListener('pointermove', e => {
      if (!from) return;
      const x = rubber(e.clientX - from[0]), y = rubber(e.clientY - from[1]);
      w.style.transform = `translate(${x}px, ${y}px) rotate(${x * 0.04}deg)`;
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => w.addEventListener(t, () => { from = null; rest(); }));
  }
  if (kind === 'hover') {
    w.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || calm.matches) return;
      const r = w.getBoundingClientRect();
      w.classList.add('live');
      w.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * LEAN}px, ${(e.clientY - r.top - r.height / 2) * LEAN}px)`;
    });
    w.addEventListener('pointerleave', rest);
  }
});

// The bench (home page): an over-centre switch like the old brass ones. You push and it holds back, and past halfway it takes
// itself off you and snaps over. It turns the small app under it from generic to made with care. Both sides share the orders.
const bench = document.getElementById('bench');
if (bench) {
  const SWING_DEG = 34, FLEX_DEG = 3;                // the throw to each side; how far the arm gives before it moves
  const SNAP = 260, PULL = 420, DRAG = 9;            // spring to the nearer end; spring between finger and arm; friction (arm = -1 to 1, seconds)
  const PULL_PX = 44, TAP_PX = 5;                    // finger travel for half a throw; less than this is a tap
  const PUSH_S = 0.15, PUSH_TO = 1.3;                // a tap or a key pushes the arm this long, to just past the other end
  const STEP_S = 1 / 240;
  const SAVE_MS = 900, SAVED_MS = 1600, UNDO_MS = 6000, LEAVE_MS = 150, CLOSE_MS = 200, ROW = '52px';   // ROW: the height of .app li
  const lever = document.getElementById('lever'), arm = document.getElementById('arm'), app = document.getElementById('app');
  const say = document.getElementById('bench-say'), list = document.getElementById('app-list'), sum = document.getElementById('app-sum');
  const save = document.getElementById('app-save'), add = document.getElementById('app-add'), done = document.getElementById('app-done');
  const undo = document.getElementById('app-undo'), undoText = undo.querySelector('span'), undoButton = undo.querySelector('button');
  const made = () => !bench.classList.contains('plain');
  // The counts are from research/interaction-count-2026-12-26: nine apps, each fault checked on every app.
  const tell = (text, count) => { say.replaceChildren(text, ...(count ? [' ', Object.assign(document.createElement('b'), { textContent: `${count} of 9 agent-built apps did this.` })] : [])); };

  let at = 1, speed = 0, finger = 1, held = false, push = 0, pushed = 0, running = false, last = 0, left = 0, drag = null;
  const draw = () => arm.setAttribute('transform', `rotate(${at * SWING_DEG + (held || push ? Math.max(-FLEX_DEG, Math.min(FLEX_DEG, (finger - at) * 4)) : 0)})`);
  function throwTo(on) {
    if (on === made()) return;
    app.classList.add('cut'); bench.classList.toggle('plain', !on); app.offsetWidth; app.classList.remove('cut');   // like a lamp: everything changes at once
    lever.setAttribute('aria-checked', on);
    putBack.settle(); idle();
    tell(on ? 'With the kit. Take an order off, or save. See how it feels.' : 'The generic way. Take an order off, or save. See how it feels.');
    if (!calm.matches) app.animate({ translate: ['0 0', `${on ? 3 : -3}px 0`, '0 0'] }, 110);   // the knock of the switch
  }
  function step() {
    if (push) {
      pushed += STEP_S; finger = push * (-1 + (1 + PUSH_TO) * Math.min(1, pushed / PUSH_S));
      if (at * push > 0.2) push = 0;                 // past halfway it goes by itself
    }
    speed += (SNAP * at + (held || push ? PULL * (finger - at) : 0) - DRAG * speed) * STEP_S;
    at += speed * STEP_S;
    if (Math.abs(at) >= 1) {
      at = Math.sign(at); speed = Math.abs(speed) > 6 ? -speed * 0.12 : 0;   // a dead stop with one small knock
      throwTo(at > 0);
    }
    return held || push || speed || Math.abs(at) < 1;
  }
  function tick(now) {
    left += Math.min(0.05, (now - last) / 1000); last = now;
    for (running = true; left >= STEP_S; left -= STEP_S) running = !!step();
    draw();
    if (running) requestAnimationFrame(tick);
  }
  const go = () => { if (!running) { running = true; last = performance.now(); left = 0; requestAnimationFrame(tick); } };
  function flip(to) {
    if (to === Math.sign(at) && !push) return;
    if (calm.matches) { at = to; speed = 0; draw(); throwTo(to > 0); return; }
    push = to; pushed = 0; go();
  }
  lever.addEventListener('pointerdown', e => { if (e.button) return; drag = { x: e.clientX, from: at, far: 0 }; lever.setPointerCapture(e.pointerId); finger = at; held = !calm.matches; push = 0; if (held) go(); });
  lever.addEventListener('pointermove', e => { if (!drag) return; const d = e.clientX - drag.x; drag.far = Math.max(drag.far, Math.abs(d)); finger = drag.from + d / PULL_PX; });
  const letGo = e => { if (!drag) return; const tap = drag.far < TAP_PX, d = e.clientX - drag.x; drag = null; held = false;
    if (e.type === 'pointerup' && tap) flip(-Math.sign(at)); else if (calm.matches && Math.abs(d) >= PULL_PX) flip(Math.sign(d)); };
  lever.addEventListener('pointerup', letGo); lever.addEventListener('pointercancel', letGo);
  lever.addEventListener('click', e => { if (!e.detail) flip(-Math.sign(at)); });                 // Enter, Space, a screen reader
  lever.addEventListener('keydown', e => { if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault(); const to = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (to) { e.preventDefault(); flip(to); } });
  bench.querySelectorAll('[data-side]').forEach(s => s.addEventListener('click', () => flip(+s.dataset.side)));
  draw();                                            // the page already draws it on the right, at SWING_DEG

  // Left alone, it goes over to the generic side once, so a visitor sees both. Any touch or key in the bench keeps it theirs.
  if (!calm.matches) {
    const SHOW_MS = 3500;
    let timer = 0;
    const seen = new IntersectionObserver(([e]) => { clearTimeout(timer); if (e.isIntersecting) timer = setTimeout(show, SHOW_MS); }, { threshold: 1 });
    const stop = () => { clearTimeout(timer); seen.disconnect(); };
    const show = () => { if (document.hidden || bench.matches(':hover')) { timer = setTimeout(show, 1000); return; } stop(); if (made()) flip(-1); };
    ['pointerdown', 'keydown', 'focusin'].forEach(type => bench.addEventListener(type, stop, { once: true }));
    seen.observe(lever);
  }

  // The orders. One more waits to be added, and it belongs in the middle of the list.
  const orders = [...list.children], extra = orders[2].cloneNode(true);
  extra.dataset.at = 2;
  [['time', '10:00'], ['b', 'Seeded loaf'], ['i', 'Lev']].forEach(([tag, text]) => { extra.querySelector(tag).textContent = text; });
  extra.querySelector('use').setAttribute('href', '#seeded');
  extra.querySelector('button').setAttribute('aria-label', 'Remove seeded loaf, Lev');
  orders.splice(2, 0, extra);
  const here = li => li.isConnected && !li.inert;
  const total = () => { sum.textContent = orders.filter(here).length; };
  const place = li => list.insertBefore(li, orders.slice(orders.indexOf(li) + 1).find(o => o.isConnected) || null);
  const open = (li, back) => { if (!calm.matches) li.animate([{ height: 0, opacity: 0 }, { height: ROW, opacity: 1 }], { duration: CLOSE_MS, easing: 'ease-out', direction: back ? 'reverse' : 'normal' }); };
  const nextTo = li => (orders.slice(orders.indexOf(li)).find(here) || orders.findLast(here))?.querySelector('button') || add;

  // One removed order can be put back. settle() makes the last removal final.
  const putBack = { li: null, timer: 0, settle() { const had = undo.contains(document.activeElement); clearTimeout(this.timer); this.li = null; undo.hidden = true; if (had) add.focus({ preventScroll: true }); } };
  let removedAt = 0;
  list.addEventListener('click', e => {
    const li = e.target.closest('button')?.closest('li');
    if (!li || li.inert) return;
    if (!made()) {
      const to = nextTo(orders[orders.indexOf(li) + 1] || li);
      li.remove(); total(); if (!e.detail && to.isConnected) to.focus({ preventScroll: true });   // the keyboard keeps its place on both sides
      return tell('Gone. Hope that was the right one.', 8);
    }
    if (e.detail > 1 && e.timeStamp - removedAt < 300) return;   // the second half of a double click would take the next order too
    removedAt = e.timeStamp;
    li.inert = true; total();
    nextTo(li).focus({ preventScroll: true });
    undoText.textContent = 'Removed.'; undo.hidden = false; putBack.li = li;
    clearTimeout(putBack.timer); putBack.timer = setTimeout(() => putBack.settle(), UNDO_MS);
    if (calm.matches) li.remove();
    else {
      li.animate({ opacity: [1, 0] }, { duration: LEAVE_MS, fill: 'forwards' });
      setTimeout(() => { if (li.inert) li.animate([{ height: ROW }, { height: 0 }], { duration: CLOSE_MS, easing: 'ease-out', fill: 'forwards' }); }, LEAVE_MS);
      setTimeout(() => { if (!li.inert) return; li.getAnimations().forEach(a => a.cancel()); li.remove(); li.inert = false; }, LEAVE_MS + CLOSE_MS);   // cancel first: out of the page they cannot be found
    }
    if (calm.matches) li.inert = false;
    tell('Wrong one? You have six seconds to change your mind.');
  });
  undoButton.addEventListener('click', () => {
    const li = putBack.li; if (!li) return;
    li.getAnimations().forEach(a => a.cancel()); li.inert = false;
    if (!li.isConnected) { place(li); open(li); }
    li.querySelector('button').focus({ preventScroll: true });
    putBack.settle(); total();
    tell('And it is back, like nothing happened.');
  });
  add.addEventListener('click', () => {
    const li = orders.find(o => !o.isConnected && o !== putBack.li) || orders.find(o => !o.isConnected);
    if (!li) return tell('That is everyone for Saturday.');
    if (li === putBack.li) putBack.settle();
    place(li); total(); li.classList.remove('new');
    if (made()) { open(li); li.classList.add('new'); tell('There it is, right where it belongs.'); }
    else tell('It is in there somewhere. Did you see where?', 5);
  });

  let saving = 0;
  const idle = () => { clearTimeout(saving); save.dataset.state = 'idle'; save.removeAttribute('aria-busy'); done.hidden = true; };
  save.addEventListener('click', () => {
    if (save.dataset.state === 'busy') return;
    const kit = made();
    clearTimeout(saving); save.dataset.state = 'busy'; save.setAttribute('aria-busy', 'true');
    tell('Saving\u2026');
    saving = setTimeout(() => {
      save.dataset.state = 'done'; save.removeAttribute('aria-busy');
      if (kit) { tell('Saved. It tells you, then gets out of your way.'); saving = setTimeout(idle, SAVED_MS); }
      else { done.hidden = false; tell('Saved, but it pushed your list down to say so. And it is still there.', 6); }
    }, SAVE_MS);
  });
}

// Easter eggs (interactions.html only): used for real, some demos spill over onto the whole page, and a counter keeps score.
// The count lives in this Set and nowhere else, as the privacy notice promises. The demos know nothing about it: the page
// watches them from outside, so an egg stops working if its demo is reworded. tools/check_entries.py guards that wording.
const eggBox = document.getElementById('eggs');
if (eggBox) {
  const NOTE_MS = 8000;
  const ALARM_SETTLE_MS = 700, ALARM_AHEAD_MS = 600000;   // the wheel must rest; an alarm further off than this never rings
  const ALARM_LATE_MS = 120000;                      // the minute may pass while someone is still turning the wheel
  const BIN_MS = 4300, BIN_SPREAD_MS = 500;          // one trip into the bin and back; the farthest piece leaves this much later
  const PETS = 3;
  const NAP_MS = 20000, STIR_PX = 4, AWAY_MS = 1600; // idle time until the cat sleeps; how far the mouse moves before it notices; how long a fright lasts
  const root = document.documentElement, off = document.getElementById('off');
  const note = document.getElementById('note'), noteText = note.querySelector('p');
  const noteCount = document.getElementById('note-count'), noteStop = document.getElementById('note-stop');
  const found = new Set(), staying = new Map();      // staying: the bin and the cat, by egg, until they are put away
  let running = null, told = null, noteTimer = 0, back = () => {};

  // Remembers what has the focus, inside a demo too, and returns a function that gives it back.
  const keepFocus = () => {
    const outer = document.activeElement, inner = outer.contentDocument && outer.contentDocument.activeElement;
    return () => {
      if (outer === q && matchMedia('(pointer: coarse)').matches) return;   // it would open the phone's keyboard
      (inner && inner !== outer.contentDocument.body ? inner : outer).focus({ preventScroll: true });
    };
  };
  const remember = () => { if (!document.activeElement.closest('#note, .stray, .bin')) back = keepFocus(); };
  // Called with what had the focus before something was put away: if that is gone now, the focus goes back to where it was.
  const giveBack = had => { if (had.hidden || had.inert) back(); };

  const onScreen = el => { const r = el.getBoundingClientRect(); return r.height && r.bottom > 0 && r.top < innerHeight; };
  // Sinks the cat or the bin out of the window.
  function sink(el) {
    el.inert = true;
    el.animate(calm.matches ? { opacity: [1, 0] } : { translate: el.matches('.scared') ? '0 100vh' : ['0 0', '0 100%'] }, { duration: 150, fill: 'forwards' });   // a scared cat falls on from where it is
    setTimeout(() => el.remove(), 150);              // not onfinish, which waits while the browser tab is hidden
  }

  // Puts a button on the page that stays until it is put away, whatever other eggs do meanwhile.
  function stay(egg, className, label, art, onClick) {
    const el = document.createElement('button');
    el.type = 'button'; el.className = className; el.setAttribute('aria-label', label);
    el.append(...art);
    el.addEventListener('click', onClick);
    document.body.append(el);
    staying.set(egg, el);
    return el;
  }
  function putAway(egg) {
    const el = staying.get(egg), had = document.activeElement;
    if (!el) return;
    staying.delete(egg);
    sink(el);
    giveBack(had);
  }
  const drawing = html => document.createRange().createContextualFragment(html).children;

  // Plays one animation on the sheets on screen, except the demo's own. With reduced motion they all just dim once.
  // Sheets carry a transform and an opacity of their own (lamps.js): movement is added to it, and opacity starts and ends at it.
  function sheetsPlay(own, keys, timing) {
    let on = sheets.filter(s => s !== own && onScreen(s));
    if (!on.length) on = [own];
    const plays = on.map(s => calm.matches ? s.animate({ opacity: 0.4, offset: 0.5 }, 1200)
      : s.animate(keys, timing(Math.max(0, s.getBoundingClientRect().left / innerWidth))));   // 0 at the left edge, 1 at the right
    return { ms: Math.max(...plays.map(a => a.effect.getComputedTiming().endTime)), undo: () => plays.forEach(a => a.cancel()) };
  }

  // The cat curled up. Its eyes are drawn twice, shut for sleeping and wide for a fright.
  const LOAF = `<svg class="loaf" viewBox="0 0 112 72" aria-hidden="true"><path class="fur" d="M20 70C14 40 40 26 66 28c28 2 42 20 40 42z"/><path class="line" d="M104 56c2 12-16 13-40 10"/>
    <path class="fur" d="M6 62V34l2-18 13 10h14l13-10 2 18v28a8 8 0 0 1-8 8H14a8 8 0 0 1-8-8z"/><path class="line" d="M24 56q2 2 4 0q2 2 4 0M2 52l10 2M2 60l10-1M54 52l-10 2M54 60l-10-1"/>
    <path class="line shut" d="M15 45q4 4 8 0M33 45q4 4 8 0"/><g class="wide"><circle class="ink" cx="19" cy="44" r="5"/><circle class="ink" cx="37" cy="44" r="5"/></g></svg>
    <span class="zzz" aria-hidden="true"><b>z</b><b>z</b><b>z</b></span>`;

  // Each egg: the sheet it lives in, its name and hint, how it is noticed (hit: a state of the demo; wire: its own listener),
  // and run, which returns how to undo it, after how long it ends by itself (ms), and an extra line for the note. What stays has an awayLabel.
  const EGGS = [
    { id: 'slide-to-confirm', name: 'Lights out', hint: 'One slider says exactly what it does. Believe it.', quiet: true, delay: 450,   // time to read "Powered off"
      hit: d => d.querySelector('#track.done'),
      run(own, egg) {
        const y = scrollY, refocus = keepFocus();
        off.onclose = () => {
          scrollTo({ top: y, behavior: 'instant' }); refocus();
          if (running && running.egg === egg) stop();
          if (!running) tell(egg);                   // the note cannot be seen while the dialog covers everything
        };
        off.showModal();
        return { undo: () => off.close() };
      } },
    { id: 'hold-to-confirm', name: 'In the bin', hint: 'One button makes sure you mean it. Mean it.', delay: 450,   // time to read "Deleted"
      hit: d => d.querySelector('#label').textContent === 'Deleted',
      awayLabel: 'Put it away',
      run(own, egg) {
        const bin = staying.get(egg) || stay(egg, 'bin', 'Throw the page in the bin again', drawing('<svg viewBox="0 0 80 100" aria-hidden="true"><path class="fur" d="M14 30h52l-6 66H20z"/><path class="line" d="M30 44l3 38M40 44v38M50 44l-3 38"/><path class="fur lid" d="M8 30v-8h22v-7h20v7h22v8z"/></svg>'), () => fire(egg, own));
        const parts = [...document.querySelectorAll('.pegbar > .wrap, .finder .wrap, .galleryhead, .eggs, #tried, #gallery .label, .sheet, #support, .foot')].filter(onScreen);
        if (calm.matches) {
          const dims = parts.map(el => el.animate({ opacity: 0.4, offset: 0.5 }, 1200));
          return { ms: 1200, undo: () => dims.forEach(a => a.cancel()) };
        }
        // Every piece of the page on screen shrinks into the bin, stays there for two seconds and comes back out.
        const size = bin.offsetWidth, to = { x: bin.offsetLeft + size / 2, y: innerHeight - size };
        const pieces = parts.map(el => {
          const r = el.getBoundingClientRect(), x = to.x - r.left - r.width / 2, y = to.y - r.top - r.height / 2;
          return { el, x, y, far: Math.hypot(x, y), scale: size * 0.5 / Math.max(r.width, r.height) };
        });
        // A sheet at the edge of the window flies through the middle of it. Its demo must not load on that trip, or the page comes back longer.
        const unloaded = pieces.map(p => p.el.querySelector('iframe')).filter(f => f && !f.src);
        unloaded.forEach(f => seen.unobserve(f));
        const farthest = Math.max(...pieces.map(p => p.far));
        const plays = pieces.flatMap(({ el, x, y, far, scale }, i) => {
          const turn = i % 2 ? 1 : -1, timing = { duration: BIN_MS, delay: far / farthest * BIN_SPREAD_MS };
          const air = `translate(${x * 0.35}px, ${y * 0.35 - 60}px) rotate(${turn * 10}deg) scale(${Math.max(scale, 0.45)})`;
          const inside = `translate(${x}px, ${y}px) rotate(${turn * 50}deg) scale(${scale})`;
          return [el.animate([
            { transform: 'none', easing: 'ease-out' }, { offset: 0.1, transform: air, easing: 'ease-in' }, { offset: 0.2, transform: inside },
            { offset: 0.71, transform: inside, easing: 'ease-out' }, { offset: 0.84, transform: air, easing: 'ease-in-out' }, { offset: 1, transform: 'none' },
          ], { ...timing, composite: 'add' }), el.animate({ opacity: [1, 0, 0, 1], offset: [0.2, 0.21, 0.7, 0.71] }, timing)];
        });
        const ms = BIN_MS + BIN_SPREAD_MS;
        plays.push(bin.querySelector('.lid').animate({ rotate: ['0deg', '-70deg', '-70deg', '0deg', '0deg', '-70deg', '-70deg', '0deg'], offset: [0, 0.06, 0.3, 0.34, 0.58, 0.62, 0.9, 0.95] }, ms));
        return { ms, undo() { plays.forEach(a => a.cancel()); unloaded.forEach(f => seen.observe(f)); } };
      } },
    { id: 'dust-delete', name: 'Clean sweep', hint: 'Leave no message behind.',
      hit: d => d.querySelector('#status').textContent === 'All deleted',
      run: own => sheetsPlay(own, { opacity: [0, 0], offset: [0.25, 0.7] }, x => ({ duration: 2000, delay: 700 + x * 400 })) },
    { id: 'completion-easter-egg', name: 'The stray', hint: 'Someone here likes being petted. Once is not enough.',
      wire(d, go) { let pets = 0; d.querySelector('#cat').addEventListener('click', () => { if (++pets % PETS === 0) go(); }); },
      awayLabel: 'Send it home',
      run(own, egg) {
        if (staying.has(egg)) purr();                // petted again in its demo while it is out
        else {
          stay(egg, 'stray', 'Pet the cat', [document.importNode(own.querySelector('iframe').contentDocument.querySelector('#cat svg'), true), ...drawing(LOAF)],
            () => { purr(); if (!running) tell(egg, 'Purr.'); });
          stir();
        }
        return {};
      } },
    { id: 'edit-mode-jiggle', name: 'Ten gone', hint: 'What does a page do when there is nothing left to edit?',
      hit: d => d.querySelector('#phone.editing') && !d.querySelector('.slot'),
      run: own => sheetsPlay(own, { rotate: ['-0.4deg', '0.4deg'] }, () => ({ duration: 180, iterations: 22, direction: 'alternate', delay: Math.random() * 180 })) },
    { id: 'applause-button', name: 'Encore', hint: 'Nobody ever claps fifty times.',
      hit: d => d.querySelector('#status').textContent === 'You gave 50 of 50',
      run: own => ({ line: 'Thank you. That was all fifty.', ...sheetsPlay(own,
        { transform: ['none', 'perspective(1600px) translateY(50%) rotateX(-10deg) translateY(-50%)', 'none'], easing: 'ease-in-out', composite: 'add' },
        x => ({ duration: 1000, delay: x * 600 })) }) },
    { id: 'wheel-picker', name: 'Wake-up call', hint: 'The alarm clock knows what time it is, all 24 hours of it.',
      wire(d, go) {
        const out = d.querySelector('#out');
        let ring = 0;
        const due = () => document.hidden ? document.addEventListener('visibilitychange', due, { once: true }) : go();   // rings when someone is there
        new MutationObserver(() => {
          clearTimeout(ring);
          const [, h, m] = out.textContent.match(/(\d\d):(\d\d)/) || [];
          let ms = new Date().setHours(h, m, 0, 0) - Date.now();
          if (ms <= -ALARM_LATE_MS) ms += 86400000;          // already past, so it means tomorrow
          if (ms < ALARM_AHEAD_MS) ring = setTimeout(due, Math.max(ALARM_SETTLE_MS, ms));
        }).observe(out, { childList: true });
      },
      run(own) {
        const shake = [0, -3, 3, -3, 3, -3, 3, 0, 0, 0, -3, 3, -3, 3, -3, 3, 0].map(x => `translateX(${x}px)`);
        const plays = calm.matches ? [] : [own, finderEl.firstElementChild].map(el => el.animate({ transform: shake }, { duration: 1500, composite: 'add' }));
        const time = own.querySelector('iframe').contentDocument.querySelector('#out').textContent.replace('Alarm ', '');
        const now = new Date().toTimeString().slice(0, 5) === time;
        return { line: `It ${now ? 'is' : 'was'} ${time}. Your alarm works.`, ms: 1500, undo: () => plays.forEach(a => a.cancel()) };
      } },
    { id: 'generic', name: 'Generic UI', hint: 'The home page warns you about something. Search for it.', stopLabel: 'Put it back',
      run() {
        const set = on => { root.classList.toggle('generic', on); frames.forEach(theme); };
        set(true);
        return { undo: () => set(false) };           // stays until it is stopped
      } },
  ];

  // The cat, once it is out. When nothing has moved for a while it falls asleep, in its corner or, every other time, on top of
  // the mouse pointer. The next move, scroll or key gives it a fright: it leaps, drops off the screen and climbs back into its corner.
  const stray = EGGS.find(e => e.id === 'completion-easter-egg');
  let mouse = null, nap = 0, naps = 0;               // mouse: where it was last seen, over a demo too

  function purr() {
    const cat = staying.get(stray);
    if (cat.matches('.scared')) return;
    say(cat, 'Purr.');
    if (calm.matches || cat.getAnimations().length) return;
    cat.animate({ scale: ['1 1', '1.05 0.92', '0.97 1.07', '1 1'] }, { duration: 500, easing: 'ease-in-out' });
    for (let i = 0; i < 7; i++) {
      const star = document.createElement('i'), a = Math.PI * (1 + (i + 0.5) / 7);   // the upper half of a circle
      cat.append(star);
      star.animate({ translate: ['0 0', `${Math.cos(a) * 64}px ${Math.sin(a) * 64}px`], rotate: ['45deg', '225deg'], opacity: [1, 0] }, { duration: 700, easing: 'ease-out' });
      setTimeout(() => star.remove(), 700);
    }
  }
  function say(cat, text) {
    const word = document.createElement('b');
    word.textContent = text; word.setAttribute('aria-hidden', 'true');
    cat.querySelector(':scope > b')?.remove();       // petted again before the last one faded
    cat.append(word);
    word.animate({ opacity: [0, 1, 1, 0], ...calm.matches ? {} : { translate: ['0 6px', '0 0', '0 -4px', '0 -14px'] } }, 1100);
    setTimeout(() => word.remove(), 1100);
  }

  function doze() {
    const cat = staying.get(stray);
    if (!cat) return;
    if (document.hidden || off.open || running && running.timer) return stir();   // not now, so try again later
    cat.classList.add('asleep');
    const outer = document.activeElement, typing = ((outer.contentDocument || document).activeElement || outer).matches('input:not([type=checkbox], [type=radio], [type=range]), textarea, select, [contenteditable]');
    if (calm.matches || !mouse || mouse.gone || mouse.held || typing || cat.matches(':focus-visible')) return;
    const under = document.elementFromPoint(mouse.x, mouse.y);
    if (!under || under.closest('.stray, .bin, #note') || naps++ % 2) return;
    cat.classList.add('perched');
    cat.style.left = Math.min(Math.max(8, mouse.x - cat.offsetWidth / 2), innerWidth - cat.offsetWidth - 8) + 'px';
    cat.style.top = Math.min(Math.max(8, mouse.y - cat.offsetHeight / 2), innerHeight - cat.offsetHeight - 8) + 'px';
  }
  // Something moved: start waiting again, and scare the cat if it was asleep.
  function stir() {
    clearTimeout(nap);
    const cat = staying.get(stray);
    if (!cat) return;
    nap = setTimeout(doze, NAP_MS);
    if (!cat.matches('.asleep')) return;
    cat.classList.remove('asleep');
    const home = () => { cat.classList.remove('perched', 'scared'); cat.style.left = cat.style.top = ''; };
    if (calm.matches) return home();
    cat.classList.add('scared');
    const drop = innerHeight - cat.getBoundingClientRect().top + 80;
    cat.animate([{ translate: '0 0', scale: '1 0.8', easing: 'ease-out' }, { offset: 0.35, translate: '0 -72px', scale: '1 1.15', easing: 'ease-in' }, { translate: `0 ${drop}px`, scale: '1 1' }],
      { duration: 650, fill: 'forwards' });
    setTimeout(() => { if (cat.inert) return; cat.getAnimations().forEach(a => a.cancel()); home(); }, AWAY_MS);
  }
  function onPointer(e, f) {
    if (e.pointerType === 'touch') mouse = null;
    else {
      const r = f ? f.getBoundingClientRect() : { left: 0, top: 0 }, x = e.clientX + r.left, y = e.clientY + r.top, held = e.buttons > 0;
      // The browser reports the still mouse again when something appears under it.
      if (e.type === 'pointermove' && mouse && Math.hypot(x - mouse.x, y - mouse.y) < STIR_PX) { mouse.gone = false; mouse.held = held; return; }
      mouse = { x, y, held };
    }
    if (e.type === 'pointermove' || !petting(e)) stir();
  }
  const petting = e => staying.has(stray) && staying.get(stray).contains(e.target);
  function watch(win, f) {
    const on = (type, fn) => win.addEventListener(type, fn, { capture: true, passive: true });
    ['pointermove', 'pointerdown', 'pointerup', 'pointercancel'].forEach(type => on(type, e => onPointer(e, f)));
    (f ? ['wheel'] : ['wheel', 'scroll', 'resize']).forEach(type => on(type, stir));   // some demos scroll by themselves
    on('focusin', remember);
    on('keydown', e => { if (!petting(e) || e.key !== 'Enter' && e.key !== ' ') stir(); });
    win.document.documentElement.addEventListener('pointerleave', () => { if (mouse) mouse.gone = true; });
  }
  watch(window);

  function fire(egg, own) {
    found.add(egg);
    score();
    if (running && running.egg === egg) return;
    stop();
    const { undo, ms, line } = egg.run(own, egg);
    if (undo) running = { egg, undo, timer: ms ? setTimeout(stop, ms) : 0 };
    if (!egg.quiet) tell(egg, line);
  }
  // The one way out, for the end of the time, Escape, the note's button and a next egg. byUser also puts the note away.
  function stop(byUser) {
    const had = document.activeElement;
    if (running) {
      const { undo, timer } = running;
      running = null;
      clearTimeout(timer); undo();
    }
    noteStop.hidden = !staying.has(told);
    giveBack(had);
    if (byUser === true) hush();
  }

  function tell(egg, line) {
    told = egg;
    remember();
    noteText.textContent = `${found.size} of ${EGGS.length}: ${egg.name}${line ? '. ' + line : ''}`;
    noteStop.textContent = egg.stopLabel || egg.awayLabel || 'Stop';
    noteStop.hidden = !running && !staying.has(egg); noteCount.hidden = false;
    note.classList.add('on');
    clearTimeout(noteTimer);
    if (!egg.stopLabel) noteTimer = setTimeout(leave, NOTE_MS);   // the purple page keeps its way back in sight
  }
  const leave = () => { if (note.matches(':hover, :focus-within')) noteTimer = setTimeout(leave, NOTE_MS); else hush(); };
  function hush() {
    const had = document.activeElement;
    clearTimeout(noteTimer);
    note.classList.remove('on'); noteText.textContent = '';
    noteStop.hidden = noteCount.hidden = true;
    giveBack(had);
  }

  const hints = document.getElementById('eggs-hints');
  function score() {
    const n = found.size, all = n === EGGS.length;
    document.getElementById('eggs-count').textContent = (n ? '' : 'Some demos do more than they show. ') + `${n} of ${EGGS.length} found.` + (all ? ' You tried everything.' : '');
    document.getElementById('eggs-start').hidden = n > 0;
    hints.hidden = !n;
    hints.querySelector('summary').textContent = all ? 'What you found' : 'Hints for the rest';
    hints.querySelector('ul').replaceChildren(...EGGS.map(egg => {
      const li = document.createElement('li');
      li.textContent = found.has(egg) ? egg.name : egg.hint;
      li.classList.toggle('got', found.has(egg));
      return li;
    }));
  }

  noteStop.addEventListener('click', () => { putAway(told); stop(true); });
  noteCount.addEventListener('click', () => {
    hints.open = true;
    const jump = () => eggBox.scrollIntoView({ behavior: 'instant' });   // a smooth scroll would load every demo on the way
    jump(); setTimeout(jump, 400);
    eggBox.focus({ preventScroll: true });
    if (!running) hush();
  });
  off.addEventListener('click', () => off.close());
  const onEscape = e => { if (e.key === 'Escape' && !e.defaultPrevented) stop(true); };
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && !e.defaultPrevented && !running) [...staying.keys()].forEach(putAway);   // not from inside a demo, which may use the key itself
    onEscape(e);
  });

  frames.forEach(f => f.addEventListener('load', () => {
    const d = f.contentDocument;
    if (!d || !d.querySelector('main')) return;
    f.contentWindow.addEventListener('keydown', onEscape);   // keys and pointer moves inside a demo stay in its frame
    watch(f.contentWindow, f);
    const own = f.closest('.sheet'), egg = EGGS.find(e => e.id === own.id);
    if (!egg) return;
    if (egg.wire) return egg.wire(d, () => fire(egg, own));
    let was = !!egg.hit(d);
    new MutationObserver(() => {
      const is = !!egg.hit(d);
      if (is && !was) setTimeout(fire, egg.delay || 0, egg, own);
      was = is;
    }).observe(d.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  }));

  const generic = EGGS.find(e => e.id === 'generic');
  q.addEventListener('input', () => {
    if (q.value.trim().toLowerCase() !== 'generic ui') return;
    q.value = ''; show();                            // no sheet matches these words, so bring them all back
    scrollTo({ top: 0, behavior: 'instant' });
    fire(generic);
  });

  score();
  eggBox.hidden = false;
}

// On the home page a click on "generic UI." in the headline gives the page that look, until the next click, Escape or the button.
const warning = document.querySelector('.title h1 em');
if (warning) {
  const note = document.getElementById('note'), back = document.getElementById('note-stop');
  const look = on => {
    if (back === document.activeElement) document.getElementById('main').focus({ preventScroll: true });
    document.documentElement.classList.toggle('generic', on); frames.forEach(theme);
    note.classList.toggle('on', on); back.hidden = !on; note.querySelector('p').textContent = on ? 'Generic UI' : '';
  };
  warning.addEventListener('click', () => { if (getSelection().isCollapsed) look(back.hidden); });   // not while someone is selecting the headline
  back.addEventListener('click', () => look(false));
  addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && !back.hidden) look(false); });
}

// Live examples: whole pages in a frame, with a switch between them (the switch itself is CSS).
// A page in a frame would catch the wheel of everybody who only scrolls past. So it scrolls only while it is in use or shown big.
document.querySelectorAll('.stage').forEach(stage => {
  const WIPE_MS = 280, GROW_MS = 260, EASE = 'cubic-bezier(0.2, 0, 0, 1)';
  const slot = stage.parentElement, grow = stage.querySelector('.grow'), hint = stage.querySelector('.hint'), again = stage.querySelector('.again'), frames = [...stage.querySelectorAll('iframe')], sides = [...stage.querySelectorAll('.flip input')];
  const big = () => stage.matches(':modal');
  let inUse = false, closing = false, places = [], shown = sides.findIndex(s => s.checked);
  const sync = () => {
    stage.classList.toggle('in-use', inUse); hint.textContent = big() ? stage.ariaLabel : 'Live page. Click it to use it.';
    grow.innerHTML = big() ? 'Back<span> to the page</span>' : '<span>Open bigger</span><b>Bigger</b>';
    frames.forEach(f => { const page = f.contentDocument?.documentElement; if (page) { page.style.overflow = inUse || big() ? '' : 'hidden'; page.style.scrollbarWidth = big() ? '' : 'none'; } });
    again.hidden = !away(frames[shown]);
  };
  // A link inside can lead away from the example; then the bar offers the way back to its start.
  const start = f => new URL(f.getAttribute('src'), document.baseURI).pathname.replace(/index\.html$/, '');
  const away = f => { const at = f.contentDocument?.location; return at ? at.href !== 'about:blank' && at.pathname.replace(/index\.html$/, '') !== start(f) : true; };
  again.addEventListener('click', () => { frames[shown].contentWindow.location.replace(new URL(frames[shown].getAttribute('src'), document.baseURI).href); grow.focus({ preventScroll: true }); });
  const use = on => { if (on !== inUse) { inUse = on; sync(); } };
  const from = () => { const s = slot.getBoundingClientRect(); return `inset(${Math.max(0, s.top)}px ${Math.max(0, innerWidth - s.right)}px ${Math.max(0, innerHeight - s.bottom)}px ${Math.max(0, s.left)}px)`; };
  const move = (a, b) => stage.animate({ clipPath: [a, b] }, { duration: calm.matches ? 0 : GROW_MS, easing: EASE });
  function open() {
    stage.removeAttribute('open'); stage.showModal();       // the same element, so the page inside keeps its state
    move(from(), 'inset(0)'); sync(); grow.focus();
  }
  function close() {
    if (closing) return;
    closing = true; places = frames.map(f => f.contentWindow.scrollY);
    move('inset(0)', from()).onfinish = () => { if (stage.matches(':modal')) stage.close(); };
  }
  stage.addEventListener('cancel', e => { e.preventDefault(); close(); });
  stage.addEventListener('close', () => {
    stage.setAttribute('open', ''); closing = inUse = false; sync(); grow.focus({ preventScroll: true });
    frames.forEach((f, i) => f.contentWindow.scrollTo({ top: places[i], behavior: 'instant' }));      // a page that was not drawn for a moment loses its place
  });
  grow.addEventListener('click', () => { if (!closing) big() ? close() : open(); });
  sides.forEach((side, i) => side.addEventListener('change', () => {
    if (!calm.matches) frames[i].animate({ clipPath: [i > shown ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)', 'inset(0)'] }, { duration: WIPE_MS, easing: EASE });
    shown = i; sync();
  }));
  // On a middling screen the page is laid out as on a laptop and shown a little smaller, and on a small one as on a phone, so it keeps the look it was made with.
  const view = stage.querySelector('.stage-view'), LAPTOP_PX = 1280, PHONE_PX = 390, SMALL_PX = 900;
  new ResizeObserver(([{ contentRect: { width } }]) => { if (width) view.style.setProperty('--fit', Math.min(1, width / (width >= SMALL_PX ? LAPTOP_PX : PHONE_PX))); }).observe(view);
  const ready = f => {
    if (!f.contentDocument) return sync();                   // it went to another site
    const page = f.contentWindow;
    // A finger that only swipes past also fires pointerdown, so a touch counts from the finished tap.
    page.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') use(true); }, true);
    ['click', 'keydown'].forEach(t => page.addEventListener(t, () => use(true), true));
    page.addEventListener('keydown', e => { if (e.key === 'Escape' && big() && !e.defaultPrevented && !page.document.querySelector('dialog[open]')) { e.preventDefault(); close(); } });
    // The browser would scroll this page too when something inside jumps to a part of its own page. Scroll only the inside.
    const gap = (el, name) => parseFloat(page.getComputedStyle(el)[name]) || 0;
    const bring = part => page.scrollTo({ top: part.getBoundingClientRect().top + page.scrollY - gap(page.document.documentElement, 'scrollPaddingTop') - gap(part, 'scrollMarginTop') });
    const native = page.Element.prototype.scrollIntoView;
    page.Element.prototype.scrollIntoView = function (options) { if (big()) native.call(this, options); else bring(this); };
    page.addEventListener('click', e => {
      const link = e.target.closest?.('a[href*="#"]');
      if (!link || e.defaultPrevented || link.target || link.href.split('#')[0] !== page.location.href.split('#')[0]) return;
      const part = link.hash.length > 1 ? page.document.getElementById(decodeURIComponent(link.hash.slice(1))) : page.document.documentElement;
      if (!part) return;
      e.preventDefault();
      bring(part); page.history.replaceState(null, '', link.hash || '#'); part.focus({ preventScroll: true });
    });
    sync();
  };
  frames.forEach(f => { f.addEventListener('load', () => ready(f)); if (f.contentDocument && f.contentDocument.URL !== 'about:blank' && f.contentDocument.readyState === 'complete') ready(f); });
  stage.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') use(false); });
  document.addEventListener('pointerdown', e => { if (!stage.contains(e.target)) use(false); });
  grow.hidden = false; sync();
});
