// 1. Someone opened the door. One wind: scrolling, a passing hand and the door all move the same air.
{
Flow.style(`
  .sheet { transform-origin: 50% 0; }
  .sheet::before { content: ""; position: absolute; z-index: 1; left: 18%; right: 18%; top: -11px; height: 22px; pointer-events: none;
    background: linear-gradient(90deg, #E2B878 0 45%, #A87B3E 45% 55%, #C99A58 55%) 0 0 / 9px 22px no-repeat, linear-gradient(90deg, #E2B878 0 45%, #A87B3E 45% 55%, #C99A58 55%) 100% 0 / 9px 22px no-repeat; filter: drop-shadow(1px 2px 1px rgb(20 40 60 / 0.3)); }
  .grid, .sheets.flat { padding-top: 12px; }
  .hero { position: relative; isolation: isolate; } .hero > .wrap { position: relative; }
  .room-light { position: absolute; inset: 0; width: 100%; height: 100%; z-index: -1; pointer-events: none; filter: blur(3px); }`);

const wind = { now: 0, gust: 0, next: 1.2, hist: new Float32Array(512), i: 0 };
const blew = ago => wind.hist[(wind.i - Math.min(511, Math.round(ago * 120)) + 512) & 511];
if (!calm.matches) Flow.add({
  step(d, t) {                                           // gusts with calm between, never the same twice
    if (t > wind.next) { wind.gust = 0.6 + Math.random() * 0.7; wind.next = t + 8 + Math.random() * 7; }
    wind.gust *= Math.exp(-d / 0.55);
    wind.now += (wind.gust - wind.now) * (1 - Math.exp(-d / 0.16));
    wind.i = (wind.i + 1) & 511; wind.hist[wind.i] = wind.now;
  }
});

// The sheets.
const hung = new Map();
const of = s => { if (!hung.has(s)) { const n = sheets.indexOf(s); hung.set(s, { a: 0, va: 0, z: 0, vz: 0, y: 0, vy: 0, wait: 0, n, late: Flow.column(s) * 0.11 + (n * 0.37 % 1) * 0.07, w2: 42 * Math.min(1.5, 420 / (s.offsetHeight || 420)) }); } return hung.get(s); };
if (!calm.matches) Flow.add({
  step(d) {
    Flow.near.forEach(s => {
      const h = of(s);
      if (h.wait > 0) { h.wait -= d; return; }
      const held = h.held, w = Math.sqrt(h.w2), drag = held ? 2.2 * w : 0.42 * w;
      const push = held ? 0 : 0.27 * Flow.scrolled(h.late) + 95 * blew(h.late * 3);
      h.va += (-h.w2 * h.a - drag * h.va + push) * d; h.a += h.va * d;
      if (Math.abs(h.a) > 15) { h.a = Math.sign(h.a) * 15; h.va *= -0.2; }
      h.vz += (-h.w2 * h.z - drag * h.vz) * d; h.z += h.vz * d;
      h.vy += (-320 * h.y - 13 * h.vy) * d; h.y += h.vy * d;
    });
  },
  draw() {
    Flow.near.forEach(s => {
      const h = of(s); h.held = Flow.inUse(s);
      const still = Math.abs(h.a) + Math.abs(h.z) + Math.abs(h.y) < 0.04 && Math.abs(h.va) + Math.abs(h.vz) + Math.abs(h.vy) < 0.15;
      const now = still ? '' : `perspective(1300px) translateY(${h.y.toFixed(2)}px) rotateX(${h.a.toFixed(3)}deg) rotateZ(${h.z.toFixed(3)}deg)`;
      if (now !== h.was) s.style.transform = h.was = now;
    });
  }
});
// A hand going past: the sheets swing in behind it, a little after it has gone.
let px = 0, py = 0, pt = 0;
addEventListener('pointermove', e => {
  const dt = Math.max(8, e.timeStamp - pt), vx = (e.clientX - px) / dt, x = px, y = py; px = e.clientX; py = e.clientY; pt = e.timeStamp;
  if (e.pointerType === 'touch' || dt > 100 || Math.abs(vx) < 0.25) return;
  if (py < hero.getBoundingClientRect().bottom) wind.gust = Math.min(1.1, wind.gust + Math.min(2, Math.abs(vx)) * 0.03);   // on the first screen the hand moves the air
  setTimeout(() => Flow.near.forEach(s => {
    const b = s.getBoundingClientRect(), away = Math.max(b.left - x, x - b.right, b.top - y, y - b.bottom, 0);
    if (away < 60 && !of(s).held) { of(s).vz += -Math.max(-2, Math.min(2, vx)) * 1.5; of(s).va += Math.min(2, Math.abs(vx)) * 2.5; }
  }), 130);
});
// Another group: the sheets are hung one after another, and the line gives under each.
Flow.onChange(list => { if (!calm.matches) list.forEach((s, i) => { hung.delete(s); const h = of(s); h.a = -13; h.va = 60; h.y = -16; h.wait = 0.02 + i * 0.05; }); });

// Low sun through the workshop window: the sheets on the line cut the light, and they move in the same wind.
const hero = document.querySelector('.hero'), light = document.createElement('canvas'), c = light.getContext('2d');
light.className = 'room-light'; light.setAttribute('aria-hidden', 'true'); hero.prepend(light); light.width = 320; light.height = 200;
const line = [0, 1, 2, 3].map(i => ({ x: 44 + i * 80 + (i * 17 % 9), w: 52 + (i * 11 % 8), h: 104 + (i * 23 % 22), a: 0, v: 0, late: i * 0.28 }));
const dust = Array.from({ length: 34 }, (_, i) => ({ x: (i * 97) % 320, y: (i * 61) % 200, vx: 0, vy: 0, s: 0.5 + (i % 3) * 0.25, p: i * 1.7 }));
let shown = true; new IntersectionObserver(([e]) => { shown = e.isIntersecting; }).observe(hero);
const LEAN = 0.42;                                       // the light comes in low from the left, so everything it draws leans
const quad = (a, b, d, e) => { c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.lineTo(...d); c.lineTo(...e); c.closePath(); c.fill(); };
function paint(t = 0) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 320, 200); c.setTransform(1, 0, -LEAN, 1, 62, 0);
  c.globalCompositeOperation = 'source-over';
  const g = c.createLinearGradient(0, 0, 330, 160); g.addColorStop(0, 'rgba(120,190,240,0.06)'); g.addColorStop(0.45, 'rgba(120,190,240,0.19)'); g.addColorStop(1, 'rgba(130,195,240,0.19)');   // sun on blue paint is a lighter blue, not yellow
  c.fillStyle = g;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) c.fillRect(22 + i * 122, 4 + j * 98, 118, 94);
  c.globalCompositeOperation = 'destination-out';
  c.strokeStyle = '#000'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, 22); c.quadraticCurveTo(170, 34, 360, 20); c.stroke();
  line.forEach(s => { c.fillStyle = 'rgba(0,0,0,0.8)'; const o = s.a, top = 27; quad([s.x, top], [s.x + s.w, top], [s.x + s.w + o * 0.9, top + s.h - Math.abs(o) * 0.35], [s.x + o * 1.1, top + s.h - Math.abs(o) * 0.2]); });
  c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(255,240,205,0.55)';     // dust is seen only where the light is
  dust.forEach(p => { c.beginPath(); c.arc(p.x, p.y, p.s, 0, 7); c.fill(); });
}
paint();
if (!calm.matches) Flow.add({
  step(d, t) {
    if (!shown) return;
    line.forEach(s => { s.v += (-9 * s.a - 1.5 * s.v + 400 * blew(s.late) + 0.05 * Flow.scrolled(s.late)) * d; s.a += s.v * d; });
    dust.forEach(p => {
      const air = 60 * wind.now; p.vx += ((air + 3 * Math.sin(t * 0.5 + p.p)) - p.vx) * d * 0.9; p.vy += ((3.2 + 2.6 * Math.sin(t * 0.37 + p.p * 2) - air * 0.25 - Flow.scrolled() * 0.03) - p.vy) * d * 0.9;
      p.x = (p.x + p.vx * d + 330) % 330; p.y = (p.y + p.vy * d + 200) % 200;
    });
  },
  draw(t) { if (shown) paint(t); }
});
}
