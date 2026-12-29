// 2. Put your hand in the water. The blue is a pool: it answers the pointer, the lever and the scroll, and things float on it.
{
Flow.style(`
  .hero, .install { position: relative; isolation: isolate; background-image: none; } .hero > .wrap, .install > .wrap { position: relative; }
  .pool { position: absolute; left: 0; width: 100%; z-index: -1; pointer-events: none; }
  .shore { position: absolute; left: 0; width: 100%; height: 44px; pointer-events: none; }
  .hero .shore, .install .shore.b { top: calc(100% - 1px); } .install .shore.t { bottom: calc(100% - 1px); }
  .compare { padding-top: 40px; } .install { margin-top: 132px; margin-bottom: 44px; }
  .bench .app { will-change: transform; }`);
const CELL = 9, blue = getComputedStyle(document.documentElement).getPropertyValue('--board').trim();

function Pool(el, edges) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.className = 'pool'; cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'top:0;height:100%'; el.prepend(cv);
  const shores = edges.map(side => { const s = document.createElement('canvas'); s.className = 'shore ' + side; s.setAttribute('aria-hidden', 'true'); el.append(s); return { s, g: s.getContext('2d'), side }; });
  let W, H, h, v, img, on = true, tilt = 0;
  const size = () => { W = Math.ceil(el.offsetWidth / CELL) + 2; H = Math.ceil(el.offsetHeight / CELL) + 2; h = new Float32Array(W * H); v = new Float32Array(W * H); cv.width = W; cv.height = H; img = g.createImageData(W, H); shores.forEach(o => { o.s.width = el.offsetWidth; o.s.height = 44; }); };
  size(); let wide = el.offsetWidth, tall = el.offsetHeight;
  new ResizeObserver(() => { if (el.offsetWidth !== wide || Math.abs(el.offsetHeight - tall) > CELL) { wide = el.offsetWidth; tall = el.offsetHeight; size(); draw(0); } }).observe(el);
  new IntersectionObserver(([e]) => { on = e.isIntersecting; }, { rootMargin: '60px' }).observe(el);
  function poke(x, y, force, r = 2) {                       // page pixels, from the corner of the pool
    const cx = x / CELL, cy = y / CELL;
    for (let j = Math.max(1, cy - r * 2 | 0); j < Math.min(H - 1, cy + r * 2 + 1); j++) for (let i = Math.max(1, cx - r * 2 | 0); i < Math.min(W - 1, cx + r * 2 + 1); i++) v[j * W + i] += force * Math.exp(-((i - cx) ** 2 + (j - cy) ** 2) / (r * r));
  }
  const at = (x, y) => h[Math.max(0, Math.min(H - 1, y / CELL | 0)) * W + Math.max(0, Math.min(W - 1, x / CELL | 0))];
  let half = false;
  function step(d) {
    if (!on || (half = !half)) return;                      // the water runs at 60 steps a second
    const s = Flow.scrolled();
    for (let i = 1; i < W - 1; i += 1) { const k = s * 0.00042 * (1 + 0.5 * Math.sin(i * 0.21) + 0.4 * Math.sin(i * 0.083 + 1)); v[(H - 2) * W + i] += k; v[W + i] -= k * 0.7; }
    for (let j = 1; j < H - 1; j++) for (let i = 1, n = j * W + 1; i < W - 1; i++, n++) v[n] = (v[n] + (h[n - 1] + h[n + 1] + h[n - W] + h[n + W] - 4 * h[n]) * 0.22) * 0.984;
    let mean = 0; for (let n = 0; n < h.length; n++) mean += h[n]; mean /= h.length;               // no water is ever added, so the pool comes back level
    for (let n = 0; n < h.length; n++) h[n] = Math.max(-6, Math.min(6, h[n] - mean + v[n])) * 0.988;
    for (let i = 0; i < W; i++) { h[i] = h[W + i]; h[(H - 1) * W + i] = h[(H - 2) * W + i]; }     // it comes back off the walls
    for (let j = 0; j < H; j++) { h[j * W] = h[j * W + 1]; h[j * W + W - 1] = h[j * W + W - 2]; }
  }
  function draw(t) {
    if (!on) return;
    const px = img.data;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const n = j * W + i, sx = i && i < W - 1 ? h[n + 1] - h[n - 1] : 0, sy = j && j < H - 1 ? h[n + W] - h[n - W] : 0;
      const x = i + sx * 5, y = j + sy * 5;                 // the net of light bends where the water is steep
      const a = Math.sin(x * 0.105 + 1.7 * Math.sin(y * 0.083 + t * 0.31) + t * 0.23) + Math.sin(y * 0.127 + 1.9 * Math.sin(x * 0.067 - t * 0.27) - t * 0.19);
      let net = 1 - Math.abs(a) * 0.62; net = net > 0 ? net * net * net * 0.13 : 0;
      const rim = Math.min(1, (edges.includes('t') ? j : H) / 7, (H - 1 - j) / 7);            // the light fades out toward the shore
      const lit = (net - (sx + sy) * 0.4) * rim, k = n * 4;
      if (lit >= 0) { px[k] = 190; px[k + 1] = 225; px[k + 2] = 255; px[k + 3] = Math.min(0.14, lit) * 255; }
      else { px[k] = 4; px[k + 1] = 24; px[k + 2] = 52; px[k + 3] = Math.min(0.3, -lit) * 255; }
    }
    g.putImageData(img, 0, 0);
    shores.forEach(({ s, g, side }) => {
      const w = s.width, row = side === 't' ? 1 : H - 2, up = side === 't'; g.clearRect(0, 0, w, 44);
      const level = x => { const q = x / CELL, i = Math.min(W - 2, q | 0), f = q - i; return 17 + 6 * (h[row * W + i] * (1 - f) + h[row * W + i + 1] * f) + 4 * Math.sin(x * 0.0071 + t * 0.5) + 2.6 * Math.sin(x * 0.0163 - t * 0.37); };
      [[8, 0.22], [0, 1]].forEach(([more, alpha]) => {      // the wet line runs ahead of the water
        g.globalAlpha = alpha; g.fillStyle = blue; g.beginPath(); g.moveTo(0, up ? 44 : 0);
        for (let x = 0; x <= w + 12; x += 12) { const l = Math.max(1, Math.min(42, level(x) + more)); g.lineTo(x, up ? 44 - l : l); }
        g.lineTo(w, up ? 44 : 0); g.closePath(); g.fill();
      });
    });
  }
  draw(0);
  return { el, poke, at, step, draw };
}
const pools = [Pool(document.querySelector('.hero'), ['b']), Pool(document.querySelector('.install'), ['t', 'b'])];
if (!calm.matches) {
  pools.forEach(p => {
    Flow.add(p); let x = 0, y = 0;
    p.el.addEventListener('pointermove', e => { const b = p.el.getBoundingClientRect(), nx = e.clientX - b.left, ny = e.clientY - b.top, far = Math.hypot(nx - x, ny - y); if (far > 6) { if (far < 300) p.poke(nx, ny, -Math.min(0.8, far * 0.03), 1.8); x = nx; y = ny; } });
    p.el.addEventListener('pointerdown', e => { const b = p.el.getBoundingClientRect(); p.poke(e.clientX - b.left, e.clientY - b.top, -3, 2.4); });
  });
  const pool = pools[0], app = document.getElementById('app'), leverEl = document.getElementById('lever');
  // Throwing the lever drops a weight in the pool.
  new MutationObserver(() => { const b = pool.el.getBoundingClientRect(), l = leverEl.getBoundingClientRect(); pool.poke(l.left - b.left + l.width / 2, l.bottom - b.top, -7, 5); }).observe(leverEl, { attributeFilter: ['aria-checked'] });
  // The small app floats. It lies still while somebody uses it.
  let y = 0, vy = 0, r = 0, vr = 0, box; const measure = () => { const b = app.getBoundingClientRect(), a = pool.el.getBoundingClientRect(); box = { l: b.left - a.left, t: b.top - a.top, w: b.width, h: b.height }; }; measure(); addEventListener('resize', measure);
  let held = false;
  Flow.add({
    step(d, t) {
      const m = box.t + box.h / 2, a = pool.at(box.l - 14, m), b = pool.at(box.l + box.w + 14, m), ty = held ? 0 : Math.max(-9, Math.min(9, (a + b) * 5)) + 1.6 * Math.sin(t * 0.8), tr = held ? 0 : Math.max(-1.3, Math.min(1.3, (b - a) * 1.6)) + 0.16 * Math.sin(t * 0.61 + 1);
      vy += (38 * (ty - y) - 5 * vy) * d; y += vy * d; vr += (30 * (tr - r) - 4 * vr) * d; r += vr * d;
    },
    draw() { held = app.matches(':hover') || app.contains(document.activeElement); app.style.transform = `translateY(${y.toFixed(2)}px) rotate(${r.toFixed(3)}deg)`; }
  });
}

// The sheets are boats moored in a row: the page pulls, the rope takes up its slack, and each one follows late.
const boats = new Map();
const boat = s => { if (!boats.has(s)) boats.set(s, { y: 0, v: 0, r: 0, w: 0, late: 0.03 + Flow.column(s) * 0.09, wait: [] }); return boats.get(s); };
if (!calm.matches) Flow.add({
  step(d) {
    Flow.near.forEach(s => {
      const b = boat(s), held = b.held, pull = held ? 0 : Math.max(-34, Math.min(34, 0.021 * Flow.scrolled(b.late)));
      b.wait = b.wait.filter(k => { k.t -= d; if (k.t > 0) return true; b.v += k.f; b.w += k.r; return false; });
      b.v += (46 * (pull - b.y) - (held ? 16 : 5.4) * b.v) * d; b.y += b.v * d;
      b.w += (40 * (Math.max(-1.4, Math.min(1.4, b.v * 0.006)) * (Flow.column(s) - 1 || 0.4) - b.r) - (held ? 14 : 4) * b.w) * d; b.r += b.w * d;
    });
  },
  draw() {
    Flow.near.forEach(s => {
      const b = boat(s); b.held = Flow.inUse(s);
      const now = Math.abs(b.y) + Math.abs(b.v) * 0.2 + Math.abs(b.r) * 5 < 0.06 ? '' : `translateY(${b.y.toFixed(2)}px) rotate(${b.r.toFixed(3)}deg)`;
      if (now !== b.was) s.style.transform = b.was = now;
    });
  }
});
// Stepping into one boat makes the others nod in turn. The one being used stays where it is, so nothing slips from under a finger.
const stepIn = s => { const a = s.getBoundingClientRect(); Flow.near.forEach(o => { if (o === s) return; const b = o.getBoundingClientRect(), far = Math.hypot(a.left - b.left, a.top - b.top); boat(o).wait.push({ t: far / 1500, f: 5200 / Math.max(90, far * 0.35), r: (b.left - a.left) / 60 }); }); };
if (!calm.matches) sheets.forEach(s => { s.addEventListener('pointerdown', () => stepIn(s)); const f = s.querySelector('iframe'), hook = () => { try { f.contentWindow.addEventListener('pointerdown', () => stepIn(s), true); } catch {} }; f.addEventListener('load', hook); if (f.src) hook(); });
Flow.onChange(list => { if (!calm.matches) list.forEach(s => { boats.delete(s); const b = boat(s); b.y = 34 + Flow.column(s) * 16; b.v = 0; b.r = (Flow.column(s) - 1) * 1.2; }); });
}
