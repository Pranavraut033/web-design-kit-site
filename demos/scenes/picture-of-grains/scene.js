import * as THREE from 'three';
import { STEP, makeSand } from './sand.js';
import { read, plan } from './picture.js';
import { makeLook } from './look.js';

// ---------- numbers to tune (millimetres, seconds) ----------
const WIDE_TRAY = { w: 262, d: 236, count: 240000, half: [98, 88] };   // half: half the size of the picture
const TALL_TRAY = { w: 176, d: 246, count: 165000, half: [70, 92] };
const PICTURES = [['jug.webp', 'jug'], ['pan.webp', 'pan', 'pan-tall.webp']]; // the third: another cut for the tall tray
const TREMBLE = 0.2, TRAY_MM = 0.28;      // while the tray shakes: how high the lying grains jump, how far the tray itself moves
const JOLT_MM = 0.6, JOLT_S = 0.055;     // a knock: how far the tray jumps, how soon that dies away
const KEY_MM_S = 170, SLOP_PX = 6;       // pace of the arrow keys; a press that moves less than this is a tap
const MAX_RATIO = 1.5;

const $ = (id) => document.getElementById(id);
const main = $('scene'), canvas = $('c'), hand = $('hand'), header = main.querySelector('header'), place = main.querySelector('.place');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const NO3D = 'This browser cannot draw the moving sand. This is a still picture of it.';

try { await start(); } catch (e) { console.warn(e); goFlat(NO3D); }

async function start() {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return goFlat(NO3D);
  gl.getExtension('OES_texture_float_linear');
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.autoClear = false; renderer.info.autoReset = false;
  let lost = false, raf = 0;
  renderer.debug.onShaderError = (g, p, v, f) => { console.warn(g.getShaderInfoLog(v), g.getShaderInfoLog(f), g.getProgramInfoLog(p)); lost = true; goFlat(NO3D); };
  canvas.addEventListener('webglcontextlost', () => { lost = true; cancelAnimationFrame(raf); goFlat('The moving sand stopped working. This is a still picture of it. Load the page again to bring it back.'); });

  const images = await Promise.all(PICTURES.map(([wide, , high]) => Promise.all([wide, high ?? wide].map(async (src) => { const i = new Image(); i.src = new URL(src, import.meta.url); await i.decode(); return read(i); }))));

  // ---------- the tray, one shape for wide windows and one for tall ones ----------
  let sand, look, plans, which = 0, tall = null, shown = false, scale = 1, coarse = 1, calls = 0;
  function build() {
    const t = tall ? TALL_TRAY : WIDE_TRAY; look?.dispose(); sand = makeSand(t.w, t.d, t.count);
    lay(images.map((i) => i[+tall])); look = makeLook(renderer, sand); spot = null;
  }
  function lay(pics) { // any list of pictures: what read() gives for an image, a canvas or a bitmap
    const t = tall ? TALL_TRAY : WIDE_TRAY; plans = plan(pics, sand, { x: t.w / 2, z: t.d / 2, w: t.half[0], h: t.half[1] }, t.count);
    sand.colour.set(plans[0].colour); plans = plans.map((p) => sand.settle(p)); sand.place(plans[which]);
  }

  // ---------- running ----------
  let last = 0, spare = 0, userPaused = false, paused = reduced.matches, seen = true, done = false, tremble = 0; const waiting = [], move = [0, 0];
  function shake(t) { // it builds up, and dies away as the last grains come home
    tremble = sand.shaking ? Math.min(1, sand.shakeAge / 2) * Math.min(1, sand.walkers / sand.count * 14) : 0; const a = sand.kickAge + spare, k = sand.kickHard * JOLT_MM * Math.exp(-a / JOLT_S);
    move[0] = tremble * TRAY_MM * Math.sin(t * 131) + k * 0.4 * Math.sin(a * 95); move[1] = tremble * TRAY_MM * 0.8 * Math.sin(t * 101 + 1) + k * Math.cos(a * 80);
  }
  const active = () => !lost && !document.hidden && seen, ratio = () => Math.min(devicePixelRatio, MAX_RATIO) * scale;
  function size() {
    const w = Math.max(1, Math.round(main.clientWidth * ratio())), h = Math.max(1, Math.round(main.clientHeight * ratio())); if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
    const m = main.getBoundingClientRect(), b = place.getBoundingClientRect(), k = ratio(); // the page's own style says where the tray goes, so the still lies in the same spot
    look.size(w, h, { x: (b.x - m.x) * k, y: (b.y - m.y) * k, w: b.width * k, h: b.height * k }); done = false; aimHand();
  }
  function rush() { for (let i = 0; i < 900 && !sand.still(); i++) sand.step(); }
  let gaps = [], before = 0, judged = 0; // slow frames: a coarser picture; undone when it does not help
  function judge(gap, now) {
    if (gap > 200 || now < judged) return; gaps.push(gap); if (gaps.length < 40) return; const m = gaps.sort((a, b) => a - b)[20]; gaps = [];
    if (before) { if (m > before * 0.92) { coarse = Math.min(1, coarse / 0.8); judged = now + 20000; } before = 0; } else if (m > 24 && coarse > 0.6) { before = m; coarse *= 0.8; }
  }
  function frame(now) {
    raf = 0; if (!active()) return; const gap = last ? now - last : 16.7; last = now; raf = requestAnimationFrame(frame); renderer.info.reset();
    keys(Math.min(gap, 50) / 1000);
    if (!paused && !sand.still()) { spare += Math.min(gap, 100) / 1000; while (spare >= STEP) { sand.step(); spare -= STEP; } judge(gap, now); }
    const moved = look.send(), moving = !paused && !sand.still(); if (moved) done = false;
    if (moving) { if (scale !== coarse) { scale = coarse; size(); } done = false; const t = sand.now + spare; shake(t); look.live(t, tremble * TREMBLE, move); }
    else { if (moved) look.again(); if (scale < 1 && !paused) { scale = 1; size(); } done = look.refine(paused && !sand.still() ? sand.now + spare : 1e6); }
    calls = renderer.info.render.calls;
    if (!shown) { shown = true; setTimeout(() => { if (!lost) { main.classList.remove('waiting'); main.classList.add('ready'); } }, 60); }
    label(); if (done && !held.size) { cancelAnimationFrame(raf); raf = 0; last = 0; spare = 0; waiting.splice(0).forEach((r) => r()); }
  }
  const wake = () => { if (!raf && active()) { last = 0; raf = requestAnimationFrame(frame); } };
  const stir = () => { done = false; if (paused) { if (sand.shaking) sand.calm(); rush(); } wake(); };

  // ---------- pointer and finger ----------
  const point = (e) => { const b = canvas.getBoundingClientRect(), k = ratio(); return look.ray((e.clientX - b.left) * k, (e.clientY - b.top) * k); };
  const inside = ([x, z]) => x > -3 && z > -3 && x < sand.w + 3 && z < sand.d + 3, keep = ([x, z]) => [Math.min(sand.w - 6, Math.max(6, x)), Math.min(sand.d - 6, Math.max(6, z))];
  let from = null, spot = null, drew = 0; // from: where the press began and whether it has become a stroke
  function stroke(e) {
    const p = point(e), t = e.timeStamp; if (!from.on) { const mx = Math.abs(e.clientX - from.cx), my = Math.abs(e.clientY - from.cy); if (Math.hypot(mx, my) < SLOP_PX) return; if (e.pointerType === 'touch' && my > mx) { from = null; return; } /* up and down belongs to the page */ from.on = true; sand.press(...keep(from.p)); }
    spot = keep(p); sand.follow(...spot, (t - from.t) / 1000); from.t = t; // the hand's own clock, not the frames
  }
  canvas.addEventListener('pointerdown', (e) => { if (e.button || !e.isPrimary) return; const p = point(e); if (!inside(p)) return; from = { p, t: e.timeStamp, cx: e.clientX, cy: e.clientY, on: false }; if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { canvas.style.cursor = from || inside(point(e)) ? RING : 'default'; if (!from) return; const all = e.getCoalescedEvents?.() ?? []; for (const one of all.length ? all : [e]) if (from) stroke(one); if (from?.on) stir(); });
  canvas.addEventListener('pointerup', () => { if (!from) return; if (from.on) { sand.release(); told('A furrow runs through the sand.'); } else tap(from.p); from = null; });
  canvas.addEventListener('pointercancel', () => { if (from?.on) sand.release(); from = null; }); // the page took the finger to scroll
  const RING = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36"><circle cx="18" cy="18" r="15" fill="none" stroke="#111918" stroke-width="4"/><circle cx="18" cy="18" r="15" fill="none" stroke="#efe5d0" stroke-width="1.75"/></svg>')}") 18 18, pointer`;
  function tap(p) { sand.knock(...keep(p)); spot = keep(p); aimHand(); stir(); told('The tray jumps and the grains spread.'); }

  // ---------- keys: the ring is a finger ----------
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }, held = new Set(); let drawing = false;
  function aimHand() { if (!sand || !look) return; spot ??= [sand.w * 0.3, sand.d * 0.55]; const [x, y] = look.screen(...spot), k = ratio(); hand.style.transform = `translate(${x / k}px,${y / k}px)`; }
  function keys(s) {
    if (!held.size) return; let x = 0, z = 0; for (const k of held) { x += arrows[k][0]; z += arrows[k][1]; } const l = Math.hypot(x, z); if (!l) return;
    if (!drawing) { drawing = true; sand.press(...spot); } spot = keep([spot[0] + x / l * KEY_MM_S * s, spot[1] + z / l * KEY_MM_S * s]); sand.follow(...spot, s); if (paused) { if (sand.shaking) sand.calm(); rush(); } aimHand();
  }
  const letGo = () => { if (held.size) told('A furrow runs through the sand.'); held.clear(); drawing = false; sand.release(); };
  hand.addEventListener('keydown', (e) => { if (!arrows[e.key]) return; e.preventDefault(); held.add(e.key); wake(); });
  hand.addEventListener('keyup', (e) => { if (held.delete(e.key) && !held.size) { drawing = false; sand.release(); told('A furrow runs through the sand.'); } });
  hand.addEventListener('blur', letGo);
  hand.addEventListener('focus', aimHand);
  hand.addEventListener('click', () => tap(spot));

  // ---------- buttons ----------
  function form(n) { which = n; from = null; sand.release(); if (paused) sand.place(plans[n]); else { sand.walk(plans[n]); } done = false; label(); told(paused ? `The sand shows a ${PICTURES[n][1]}.` : `The tray trembles and the grains walk until they show a ${PICTURES[n][1]}.`); wake(); }
  $('back').addEventListener('click', () => form(which));
  $('next').addEventListener('click', () => form((which + 1) % PICTURES.length));
  const text = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  const told = (t) => text($('say'), t);
  function label() { text($('pause'), paused ? 'Play' : 'Pause'); text($('next'), `Make it a ${PICTURES[(which + 1) % PICTURES.length][1]}`); if (!lost) text($('line'), paused ? 'Held still. Draw or tap and see where the sand ends up, or press Play.' : LINE); }
  const LINE = matchMedia('(pointer: coarse)').matches ? 'Draw a finger sideways through it, or tap the tray.' : $('line').textContent;
  function hold(on) { paused = on; if (!on) spare = 0; done = false; letGo(); label(); wake(); }
  $('pause').addEventListener('click', () => { userPaused = !paused; hold(userPaused); });
  reduced.addEventListener('change', () => hold(reduced.matches || userPaused));
  document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); else wake(); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(main);

  // ---------- start ----------
  $('controls').hidden = false; hand.hidden = false; label();
  const shape = () => { const t = main.clientWidth <= main.clientHeight; if (t !== tall) { tall = t; build(); } size(); };
  shape(); look.send();
  for (const [s, to] of look.scenes) { renderer.setRenderTarget(to()); await renderer.compileAsync(s, look.flatCam); }
  for (const [m, to] of look.passes) { look.quad.material = m; renderer.setRenderTarget(to()); await renderer.compileAsync(look.flat, look.flatCam); }
  renderer.setRenderTarget(null);
  let soon = 0; new ResizeObserver(() => { clearTimeout(soon); soon = setTimeout(() => { if (!lost && (Math.abs(main.clientWidth * ratio() - canvas.width) > 1 || Math.abs(main.clientHeight * ratio() - canvas.height) > 1)) { shape(); wake(); } }, 120); }).observe(main);
  wake();
  window.__scene = { stats: () => ({ drawCalls: calls, pixelRatio: ratio(), running: !!raf, done, walkers: sand.walkers, air: sand.air, count: sand.count, shaking: sand.shaking }), settle: () => new Promise((r) => { if (!raf && done) r(); else waiting.push(r); }),
    show: (image) => { which = 0; const p = read(image); lay([p, p]); look.recolour(); done = false; wake(); }, sand: () => sand, look: () => look, renderer };
}
