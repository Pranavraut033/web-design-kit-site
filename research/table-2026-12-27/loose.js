// Lays the cards out without columns. Runs inside the real home page, after ../flow-2026-12-27/core.js (Flow).
// Uses names from site/site.js: sheets, calm, pack.
const Loose = (() => {
  const box = document.querySelector('.sheets'), state = new Map();
  let how = null, square = false, back = null, queued = false, first = true;
  const chance = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };   // the same card always lies the same way
  sheets.forEach((s, i) => state.set(s, { i, x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, tx: 0, ty: 0, ta: 0, wait: 0, placed: false }));
  pack.disconnect();   // the site's own columns
  Flow.style(`.grid.masonry, .sheets.flat { display: block; } .sheets, .grid { position: relative; } .sheets.flat .grid { display: contents; }
    .sheet { position: absolute; left: 0; top: 0; will-change: transform; } .sheet.held { z-index: 1; }
    .sheet { box-shadow: 0 1px 2px rgb(20 40 60 / 0.18), 0 10px 22px -8px rgb(20 40 60 / 0.28); }`);

  // Puts each card in the highest free spot. `edge(y)` gives the left and right limits at that height.
  function pile(cards, W) {
    const CELL = 8, top = new Float32Array(Math.ceil(W / CELL) + 1), phone = W < 620;
    const widths = square ? [Math.min(W, 360)] : phone ? [0.94, 0.88, 1, 0.9, 0.96].map(k => W * k) : [500, 336, 392, 320, 452, 350, 420, 324, 540, 344];
    const cols = Math.max(1, Math.floor((W + 24) / 384)), colW = (W - 24 * (cols - 1)) / cols;
    let bottom = 0;
    for (const s of cards) {
      const c = state.get(s), n = c.i, w = Math.round(square ? colW : Math.min(W, widths[n % widths.length]));
      if (c.w !== w) { c.w = w; s.style.width = w + 'px'; }
    }
    for (const s of cards) {                          // read after all the writes
      const c = state.get(s); c.h = s.offsetHeight;
    }
    for (const s of cards) {
      const c = state.get(s), n = c.i, w = c.w;
      let best = Infinity, bx = 0, by = 0;
      const stepX = square ? colW + 24 : 24;
      for (let x = 0; x <= W - w + 0.5; x += stepX) {
        let y = 0; for (let k = Math.floor(x / CELL); k < Math.min(top.length, Math.ceil((x + w) / CELL)); k++) y = Math.max(y, top[k]);
        if (!square) { const [l, r] = how.edge ? how.edge(y, W, w) : [0, W]; if (!phone && (x < l - 12 || x + w > r + 12)) continue; }
        const cost = y + (square ? x * 0.001 : chance(n * 31 + x) * 30 + x * 0.03);
        if (cost < best) { best = cost; bx = x; by = y; }
      }
      const gap = square ? 24 : how.gap ? how.gap(n) : 22 + chance(n + 5) * 34;
      c.tx = square ? bx : how.shift ? bx + how.shift(n, phone) : Math.max(0, Math.min(W - w, bx + (chance(n + 9) - 0.5) * 22));
      c.ty = by; c.ta = square || how.flat ? 0 : how.turn(n, phone, by + c.h / 2);
      for (let k = Math.max(0, Math.floor((c.tx - 6) / CELL)); k < Math.min(top.length, Math.ceil((c.tx + w + 14) / CELL)); k++) top[k] = by + c.h + gap;
      bottom = Math.max(bottom, by + c.h);
    }
    return bottom;
  }
  function lay() {
    queued = false;
    const flat = box.classList.contains('flat');
    box.style.height = '';
    const groups = flat ? [[box, sheets.filter(s => !s.hidden)]] : [...box.querySelectorAll('section[data-section]:not([hidden]) .grid')].map(g => [g, [...g.children].filter(s => state.has(s) && !s.hidden)]);
    for (const [el, cards] of groups) {
      const h = pile(cards, el.clientWidth); el.style.height = h + 'px';
      for (const s of cards) {
        const c = state.get(s);
        s.style.transformOrigin = '50% 40%';
        if (!c.placed || calm.matches || !visible(s)) { c.x = c.tx; c.y = c.ty; c.a = c.ta; c.vx = c.vy = c.va = 0; c.placed = true; put(s, c); }
      }
    }
    first = false; how?.laid?.();
  }
  const visible = s => Flow.near.has(s);
  const put = (s, c) => { s.style.transform = `translate(${c.x.toFixed(2)}px, ${c.y.toFixed(2)}px) rotate(${c.a.toFixed(3)}deg)`; };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(lay); } };
  const size = new ResizeObserver(() => ask());

  // Paper on a table: it is pushed, it slides, and rubbing stops it. No bouncing.
  function step(d, t) {
    for (const s of Flow.near) {
      const c = state.get(s); if (!c.placed) continue;
      if (c.wait > 0) { c.wait -= d; continue; }
      const used = Flow.inUse(s) && !square, ta = used && !how.keep ? 0 : c.ta;
      const k = how.pull || 90, z = how.drag || 17;
      c.vx += (k * (c.tx - c.x) - z * c.vx) * d; c.vy += (k * (c.ty - c.y) - z * c.vy) * d;
      c.va += ((used ? 170 : k * 0.8) * (ta - c.a) - (used ? 23 : z * 0.86) * c.va) * d;
      c.x += c.vx * d; c.y += c.vy * d; c.a += c.va * d;
    }
  }
  function draw() {
    for (const s of Flow.near) {
      const c = state.get(s); if (!c.placed) continue;
      if (Math.abs(c.vx) + Math.abs(c.vy) + Math.abs(c.va) * 4 > 0.4 || c.live) { put(s, c); c.live = Math.abs(c.vx) + Math.abs(c.vy) + Math.abs(c.va) * 4 > 0.4; }
      const used = Flow.inUse(s); if (used !== c.used) { c.used = used; s.classList.toggle('held', used); }
    }
  }
  return {
    state, chance, lay, ask, put,
    get square() { return square; },
    // Lines everything up, or lets it lie. The card in the middle of the screen stays there; the rest are pushed round it, one after another.
    set(on) {
      if (on === square) return;
      const seen = sheets.filter(s => { const r = s.getBoundingClientRect(); return r.height && r.bottom > -200 && r.top < innerHeight + 200; });
      const grid = s => (box.classList.contains('flat') ? box : s.parentElement).getBoundingClientRect(), old = new Map(seen.map(s => { const g = grid(s), c = state.get(s); return [s, [g.left + c.x, g.top + c.y]]; }));
      const mid = s => Math.abs(old.get(s)[1] + 200 - innerHeight / 2) + Math.abs(old.get(s)[0] + 180 - innerWidth / 2);
      const order = [...seen].sort((a, b) => mid(a) - mid(b));
      const from = scrollY, same = back && Math.abs(from - back.at) < 3 ? back.y : null;   // switched and switched back: the same cards again
      square = on; lay();
      if (same !== null) scrollTo({ top: same, behavior: 'instant' });
      else if (order[0]) {
        const g = grid(order[0]), root = document.documentElement.style; root.scrollBehavior = 'auto';
        scrollBy(0, g.top + state.get(order[0]).ty - old.get(order[0])[1]); root.scrollBehavior = '';
      }
      back = { y: from, at: scrollY };
      if (calm.matches) return;
      order.forEach((s, n) => { const g = grid(s), c = state.get(s), [x, y] = old.get(s); c.x = x - g.left; c.y = y - g.top; c.wait = square ? 0 : n * 0.09; c.live = true; put(s, c); });
    },
    // New cards are pushed in from the sides of the table, one after another.
    arrive(cards) {
      if (calm.matches) return;
      cards.forEach((s, n) => { const c = state.get(s), left = s.getBoundingClientRect().left + c.w / 2 < innerWidth / 2;
        c.x = c.tx + (left ? -1 : 1) * (innerWidth * 0.55); c.y = c.ty + 60 + chance(n) * 90; c.a = c.ta + (left ? -1 : 1) * (14 + chance(n + 3) * 10); c.vx = c.vy = c.va = 0; c.wait = n * 0.09; c.live = true; put(s, c); });
    },
    start(options) {
      how = options; lay(); sheets.forEach(s => size.observe(s)); addEventListener('resize', ask);
      const original = window.show; window.show = function (...a) { const r = original.apply(this, a); lay(); return r; };
      const target = document.getElementById(location.hash.slice(1)); if (target?.classList.contains('sheet')) target.scrollIntoView({ behavior: 'instant' });
      if (calm.matches) return; Flow.add({ step, draw });
    }
  };
})();

// The pieces that are not cards: headline, app, notes. Each lies `dx, dy, a` away from its place on today's page.
const Pieces = (() => {
  const all = []; let square = false;
  const put = p => { p.el.style.transform = p.x || p.y || p.a ? `translate(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px) rotate(${p.a.toFixed(3)}deg)` : ''; };
  const aim = p => { const k = innerWidth < 960 ? p.phone ?? 0.35 : 1; p.gx = square ? 0 : p.dx * k + p.ox; p.gy = square ? 0 : p.dy * k + p.oy; p.ga = square ? 0 : p.a0 * (innerWidth < 960 ? Math.max(k, 0.6) : 1); };
  function add(el, dx, dy, a0, more = {}) {
    if (!el) return; const p = { el, dx, dy, a0, ox: 0, oy: 0, x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, wait: 0, ...more };
    aim(p); if (!more.late || calm.matches) { p.x = p.gx; p.y = p.gy; p.a = p.ga; } put(p); all.push(p); return p;
  }
  addEventListener('resize', () => all.forEach(p => { aim(p); p.x = p.gx; p.y = p.gy; p.a = p.ga; put(p); }));
  Flow.add({
    step(d) { for (const p of all) { if (p.held) continue; if (p.wait > 0) { p.wait -= d; if (p.wait <= 0) p.ready?.(); continue; }
      const K = 120, Z = 13, ga = p.face?.() ? 0 : p.ga;             // one push too far, a little back, stop
      p.vx += (K * (p.gx - p.x) - Z * p.vx) * d; p.vy += (K * (p.gy - p.y) - Z * p.vy) * d; p.va += (K * (ga - p.a) - Z * 1.25 * p.va) * d; p.x += p.vx * d; p.y += p.vy * d; p.a += p.va * d; } },
    draw() { for (const p of all) { const live = p.held || Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.va) * 4 > 0.3; if (live || p.live) put(p); p.live = live; } }
  });
  return {
    all, add,
    set(on) { square = on; all.forEach((p, n) => { if (on) { p.ox = p.oy = 0; } aim(p); p.wait = on ? 0 : n * 0.1; if (calm.matches) { p.x = p.gx; p.y = p.gy; p.a = p.ga; put(p); } }); },
    // Somebody moves one thing and lets go. The others move after it: one at a time, nearest first, each a little less.
    follow(p, mx, my) {
      const c = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [px, py] = c(p.el);
      all.filter(o => o !== p && o.team === p.team && !square).map(o => { const [x, y] = c(o.el); return [Math.hypot(x - px, y - py), o]; }).sort((a, b) => a[0] - b[0])
        .forEach(([, o], n) => { const k = 0.34 * 0.66 ** n, lim = v => Math.max(-70, Math.min(70, v)); o.ox = lim(o.ox + mx * k); o.oy = lim(o.oy + my * k); aim(o); o.wait = 0.12 + n * 0.15; if (calm.matches) { o.x = o.gx; o.y = o.gy; put(o); } });
    },
    // Lets a hand (or the arrow keys, through `nudge`) slide a piece. `grip` is where it can be taken hold of.
    slide(p, grip = p.el) {
      let from = null;
      grip.style.cursor = 'grab'; grip.style.touchAction = 'pan-y'; grip.style.userSelect = grip.style.webkitUserSelect = 'none';
      grip.addEventListener('pointerdown', e => { if (e.button || square || e.target.closest('button, a, input')) return; from = { x: e.clientX, y: e.clientY, px: p.x, py: p.y, far: false }; });
      addEventListener('pointermove', e => { if (!from) return; const x = e.clientX - from.x, y = e.clientY - from.y; if (!from.far && Math.hypot(x, y) < 5) return;
        if (!from.far) { from.far = true; p.held = true; grip.style.cursor = 'grabbing'; }
        p.vx = p.vy = 0; p.x = from.px + x; p.y = from.py + y; if (calm.matches) put(p); });
      const end = () => { if (!from) return; const f = from; from = null; grip.style.cursor = 'grab'; if (!f.far) return; p.held = false;
        const reach = v => Math.max(-170, Math.min(170, v)), mx = p.x - f.px, my = p.y - f.py; p.ox = reach(p.ox + mx); p.oy = reach(p.oy + my); aim(p); if (calm.matches) { p.x = p.gx; p.y = p.gy; put(p); } this.follow(p, mx, my);
        addEventListener('click', c => { c.preventDefault(); c.stopPropagation(); }, { capture: true, once: true }); setTimeout(() => dispatchEvent(new Event('settled')), 0); };
      addEventListener('pointerup', end); addEventListener('pointercancel', end);
    }
  };
})();

// Paper with an edge cut or torn by hand. Returns a CSS polygon; `rough` is in per cent of the box.
const torn = (seed, rough = 1.2, points = 9) => {
  const o = [], r = k => Loose.chance(seed * 13 + k) * rough;
  for (let i = 0; i < points; i++) o.push([i / points * 100 + r(i) * 2, r(i + 20)]); for (let i = 0; i < points; i++) o.push([100 - r(i + 40), i / points * 100 + r(i + 50) * 2]);
  for (let i = 0; i < points; i++) o.push([100 - i / points * 100 - r(i + 60) * 2, 100 - r(i + 70)]); for (let i = 0; i < points; i++) o.push([r(i + 80), 100 - i / points * 100 - r(i + 90) * 2]);
  return `polygon(${o.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(',')})`;
};

// The page follows the switch: "Generic" lines everything up, "With the kit" lets the team have it.
function followSwitch(change) {
  const bench = document.getElementById('bench'), other = Object.assign(document.createElement('button'), { type: 'button', className: 'also' });
  let theirs = false, plain = false;
  ['pointerdown', 'keydown'].forEach(t => bench.addEventListener(t, () => { theirs = true; }));
  const flip = to => bench.querySelector(`[data-side="${to}"]`).click();
  const label = () => { other.innerHTML = `<span>Generic</span><i></i><span>With the kit</span>`; other.setAttribute('role', 'switch'); other.setAttribute('aria-label', 'With the kit'); other.setAttribute('aria-checked', !plain); };
  other.addEventListener('click', () => { theirs = true; flip(plain ? 1 : -1); });
  Flow.style(`.also { position: fixed; left: 50%; bottom: 18px; z-index: 5; translate: -50% 0; display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 0 20px; border: 0; border-radius: 99px; background: #0A2340; color: #A9C3DA; font: 650 15px/1 var(--sans); white-space: nowrap; cursor: pointer; box-shadow: 0 8px 24px rgb(4 16 30 / 0.4); transition: opacity 160ms, visibility 160ms; }
    .also.away { opacity: 0; visibility: hidden; } .also i { width: 46px; height: 24px; border-radius: 99px; background: #35597D; position: relative; } .also i::after { content: ""; position: absolute; left: 3px; top: 3px; width: 18px; height: 18px; border-radius: 50%; background: var(--brass); translate: 22px 0; transition: translate 160ms ease-out; }
    .also[aria-checked="false"] i::after { translate: 0 0; } .also[aria-checked="false"] > span:first-child, .also[aria-checked="true"] > span:last-child { color: #fff; } .also:focus-visible { outline: 3px solid var(--brass); outline-offset: 3px; }`);
  label(); other.classList.add('away'); document.body.append(other);
  new MutationObserver(() => { const now = bench.classList.contains('plain'); if (now === plain) return; plain = now; document.documentElement.classList.toggle('lined', plain); label(); change(plain); }).observe(bench, { attributeFilter: ['class'] });
  // The switch goes over by itself once, to show both sides. If nobody took hold of it, the page is itself again before you reach the cards.
  new IntersectionObserver(([e]) => { other.classList.toggle('away', e.isIntersecting); if (!e.isIntersecting && plain && !theirs) flip(1); }).observe(bench);
}
