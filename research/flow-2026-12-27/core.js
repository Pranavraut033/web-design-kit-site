// Shared by the three sketches: runs inside the real home page (index.html puts it there). It uses names from site/site.js:
// sheets, tabs, show, calm.
const Flow = (() => {
  const STEP = 1 / 120, parts = [], history = new Float32Array(256);
  let head = 0, y = scrollY, v = 0, last = 0, left = 0, busy = false, t = 0;
  // How fast the page was being scrolled, `ago` seconds back. Things further down the line hear about it later.
  const scrolled = (ago = 0) => history[(head - Math.min(255, Math.round(ago / STEP)) + 256) & 255];
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const raw = dt ? (scrollY - y) / dt : 0; y = scrollY;
    left += dt;
    while (left >= STEP) {
      left -= STEP; t += STEP;
      v += (Math.max(-2600, Math.min(2600, raw)) - v) * (1 - Math.exp(-STEP / 0.07));   // a wheel comes in jumps, a hand does not
      head = (head + 1) & 255; history[head] = v;
      parts.forEach(p => p.step?.(STEP, t));
    }
    parts.forEach(p => p.draw?.(t));
    if (!document.hidden) requestAnimationFrame(frame); else busy = false;
  }
  const go = () => { if (!busy && !calm.matches && !document.hidden) { busy = true; last = performance.now(); y = scrollY; requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', go);
  // The sheets on screen, with the column each one is in. A sheet somebody is using has to hold still.
  const near = new Set();
  const watch = new IntersectionObserver(items => items.forEach(i => i.isIntersecting ? near.add(i.target) : near.delete(i.target)), { rootMargin: '160px' });
  sheets.forEach(s => watch.observe(s));
  const column = s => Math.max(0, Math.round((s.offsetLeft - 24) / (s.offsetWidth + 24)));
  const inUse = s => s.matches(':hover') || s.contains(document.activeElement);
  // Runs `after` with the sheets now on screen whenever the group or the search changes.
  const changed = [];
  const original = window.show;
  window.show = function (...a) {
    const key = () => sheets.map(s => s.offsetParent ? 1 : 0).join('');
    const before = key(), r = original.apply(this, a);
    if (key() !== before) {
      // site.js moves the page to the top of the gallery right after this. At once, not gliding past sheets nobody asked for; and that jump is no wind.
      const root = document.documentElement.style; root.scrollBehavior = 'auto';
      queueMicrotask(() => { y = scrollY; v = 0; history.fill(0); changed.forEach(f => f(sheets.filter(s => { const b = s.getBoundingClientRect(); return b.height && b.top < innerHeight && b.bottom > 0; }))); root.scrollBehavior = ''; });
    }
    return r;
  };
  const style = css => document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
  return { add(p) { parts.push(p); go(); return p; }, scrolled, near, column, inUse, onChange: f => changed.push(f), style };
})();

// The marker behind the chosen group. It is pulled across like a boat on a rope: the front goes first and the back follows.
(() => {
  const row = document.querySelector('.tabs .wrap'), pill = document.createElement('i');
  pill.className = 'pill'; pill.setAttribute('aria-hidden', 'true'); row.prepend(pill);
  Flow.style(`.tabs .wrap { position: relative; } .tabs button { position: relative; } .tabs button[aria-pressed="true"] { background: none; border-color: transparent; }
    .pill { position: absolute; left: 0; top: 6px; height: 36px; width: 100px; border-radius: var(--radius); background: var(--primary); transform-origin: 0 0; }`);
  const goal = () => { const b = row.querySelector('[aria-pressed="true"]'); return [b.offsetLeft, b.offsetLeft + b.offsetWidth]; };
  let [l, r] = goal(), vl = 0, vr = 0;
  const draw = () => { pill.style.transform = `translateX(${l}px)`; pill.style.width = r - l + 'px'; };
  draw();
  document.fonts.ready.then(() => { [l, r] = goal(); draw(); });
  if (calm.matches) { new MutationObserver(() => { [l, r] = goal(); draw(); }).observe(row, { subtree: true, attributeFilter: ['aria-pressed'] }); return; }
  let g = goal();
  new MutationObserver(() => { g = goal(); }).observe(row, { subtree: true, attributeFilter: ['aria-pressed'] }); addEventListener('resize', () => { g = goal(); });
  Flow.add({
    step(d) {
      const right = g[0] + g[1] > l + r, kl = right ? 190 : 420, kr = right ? 420 : 190;
      vl += (kl * (g[0] - l) - 1.7 * Math.sqrt(kl) * vl) * d; vr += (kr * (g[1] - r) - 1.7 * Math.sqrt(kr) * vr) * d; l += vl * d; r += vr * d;
    },
    draw() { if (Math.abs(vl) + Math.abs(vr) + Math.abs(g[0] - l) + Math.abs(g[1] - r) > 0.05) draw(); }
  });
})();
