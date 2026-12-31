import * as THREE from 'three';
import { DEPTH, WALL, SUN } from './world.js';
import * as light from './light.js';
import { makeWater, STEP } from './water.js';

// ---------- numbers to tune (metres, seconds, newtons) ----------
const LONG = 0.42, SHORT = 0.24;                 // half the length and width of the basin
const FINE = 72, PLAIN = 128, FIRST_LOOK = 14, LOOK_AGAIN = 40;               // rays per point in the finished stone, on a dense and on a plain screen; shown after this many, and after more when the window changed: there the still can stand a little longer
const PEBBLES = 64;
const FINGER_M = 0.0062, FINGER_N = 0.0062;      // radius of a fingertip in the water, and how hard it presses the surface down
const HOVER = 0.5;                               // a mouse that only passes over touches this lightly
const TAP_NS = 5.5e-5, TAP_M = 0.0034;           // the knock when a finger meets the water and when it leaves again, newton seconds
const REST_M = 0.011, REST_PUSH = 0.22;          // a finger held still or drawn slowly fills its own dent: only a wide, faint dimple is left
const TOUCH_S = 0.06;                            // the shortest touch the water feels, however quick the tap
const DROP_M = 0.0023, SPLASH_M = 0.0027;        // radius of a drop, and of the hole it first makes
const SPEED_PUSH = 1.3;                          // how much harder a quick finger pushes, per metre a second
const HOLD_MS = 350, KEY_M_S = 0.42;             // a finger held this long lets a drop fall when it lifts; pace of the arrow keys
const DRIP_S = [7, 19], BEAD_S = 2.6;            // time between two drips from the spout; how long a drop gathers there
const CALM_SLOPE = 0.0011;                       // average steepness under which the water counts as still
const MAX_RATIO = 1.5;

const $ = (id) => document.getElementById(id);
const main = $('scene'), canvas = $('c');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const NO3D = 'This browser cannot draw the moving water. This is a still picture of it.';

let seed = 11;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const span = (a, b) => a + (b - a) * rnd();

try { await start(); } catch (e) { console.warn(e); goFlat(NO3D); }

async function start() {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return goFlat(NO3D);
  gl.getExtension('OES_texture_float_linear');
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.autoClear = false; renderer.info.autoReset = false;
  let lost = false;
  renderer.debug.onShaderError = () => { lost = true; goFlat(NO3D); };
  canvas.addEventListener('webglcontextlost', () => { lost = true; goFlat('The moving water stopped working. This is a still picture of it. Load the page again to bring it back.'); });

  // ---------- drawing helpers ----------
  const flatCam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flatScene = new THREE.Scene().add(quad); quad.frustumCulled = false;
  const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
  const plain = { vertexShader: VERT, depthTest: false, depthWrite: false };
  const pass = (frag, uniforms) => new THREE.ShaderMaterial({ ...plain, uniforms, glslVersion: THREE.GLSL3, toneMapped: false, vertexShader: VERT.replace('varying', 'out'), fragmentShader: `precision highp float; precision highp int; precision highp sampler2D; in vec2 vUv; layout(location=0) out highp vec4 o;\n${frag}` });
  const draw = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(flatScene, flatCam); };
  const half = (w, h, more) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...more });
  const near = { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  const pair = (w, h) => [half(w, h, near), half(w, h, near)];

  const noise = new THREE.Data3DTexture(Uint8Array.from({ length: 64 ** 3 * 4 }, () => rnd() * 256), 64, 64, 64);
  Object.assign(noise, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true });

  const small = Math.min(innerWidth, innerHeight) < 600;

  // ---------- the place ----------
  const U = { uNoise: { value: noise }, uHalf: { value: new THREE.Vector2() }, uB: { value: new THREE.Vector2() }, uSpoutX: { value: 0 }, uPost: { value: 0.48 }, uCloud: { value: new THREE.Vector2() }, uSky: { value: null }, uI: { value: 0 }, uOld: { value: null }, uH: { value: null }, uN: { value: 1 },
    uPebA: { value: [] }, uPebB: { value: [] }, uEye: { value: new THREE.Vector3() }, uX: { value: new THREE.Vector3() }, uY: { value: new THREE.Vector3() }, uZ: { value: new THREE.Vector3() } };
  const world = pass(light.worldPass, { ...U, uPx: { value: new THREE.Vector2() }, uFocus: { value: 1.5 }, uLens: { value: 0.0065 }, uMirror: { value: 0 } });
  const under = pass(light.underPass, { ...U, uWalls: { value: 0 } }), dress = pass(light.dressPass(PEBBLES), { ...U, uWalls: { value: 0 } });
  const edge = pass(light.edgePass, U), heights = pass(light.heightPass(PEBBLES), U), skyMap = pass(light.skyPass, U);
  const soft = pass(light.softPass, { uT: { value: null } }), calm = pass(light.calmPass, { uT: { value: null }, uK: { value: 1 }, uGrain: { value: 0.1 } });
  const sky = half(small ? 512 : 1024, small ? 512 : 1024); U.uSky.value = sky.texture;

  const net = new THREE.Mesh(undefined, new THREE.ShaderMaterial({ vertexShader: light.netVertex.replaceAll('DEPTH', DEPTH.toFixed(3)), fragmentShader: light.netFragment, glslVersion: THREE.GLSL3, toneMapped: false, depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    uniforms: { uSurf: { value: null }, uEdge: { value: null }, uHalf: U.uHalf, uB: U.uB, uS: { value: new THREE.Vector3(...SUN) }, uN: { value: 1.333 }, uTexel: { value: new THREE.Vector2() } } }));
  net.material.vertexShader = net.material.vertexShader.replaceAll('varying', 'out'); net.material.fragmentShader = net.material.fragmentShader.replaceAll('varying', 'in');
  net.frustumCulled = false; const netScene = new THREE.Scene().add(net);

  const finish = new THREE.ShaderMaterial({ ...plain, fragmentShader: `varying vec2 vUv;\n${light.finishPass}`, uniforms: { ...U, uStill: { value: null }, uMirror: { value: null }, uSurf: net.material.uniforms.uSurf, uEdge: net.material.uniforms.uEdge, uNet: { value: null }, uFloorA: { value: null }, uFloorB: { value: null }, uWallA: { value: null }, uWallB: { value: null },
    uSize: { value: new THREE.Vector2() }, uLive: { value: 1 }, uExposure: { value: 1.08 }, uDrops: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uDropV: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uWords: { value: new THREE.Vector4() } } });
  const F = finish.uniforms;

  let wide = null, water, lx, lz, P = {}, spout = [0, 0, 0];
  function place(isWide) { // the trough lies across a wide window and points away in an upright one
    wide = isWide; lx = wide ? LONG : SHORT; lz = wide ? SHORT : LONG * 0.84;
    Object.values(P).flat().forEach((t) => t.dispose()); water?.dispose();
    U.uHalf.value.set(lx, lz); U.uB.value.set(lx + 0.03, lz + 0.03); U.uSpoutX.value = wide ? 0.13 : 0.05; U.uPost.value = wide ? 0.48 : 0.88; U.uCloud.value.set(...(wide ? [3.7, 8.8] : [7.7, 11.3])); draw(skyMap, sky); spout = [U.uSpoutX.value, 0.1365, -lz + 0.1005];
    seed = 4217; const A = [], B = [], spots = [];
    for (let i = 0; i < PEBBLES; i++) { const r = i < 6 ? span(0.019, 0.032) : i < 22 ? span(0.011, 0.018) : span(0.005, 0.010); let x, z, tries = 0;
      do { const c = i > 8 && rnd() < 0.7 ? spots[Math.floor(rnd() * 9)] : null, a = rnd() * 6.283, d = span(0.02, 0.09); x = c ? c[0] + Math.cos(a) * d : span(-lx, lx) * 0.9; z = c ? c[1] + Math.sin(a) * d : span(-lz, lz) * 0.86; } while (tries++ < 60 && (Math.abs(x) > lx - 0.02 || Math.abs(z) > lz - 0.02 || spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < (s[2] + r) * 0.92)));
      spots.push([x, z, r]); A.push(new THREE.Vector4(x, z, r, rnd() * 6.283)); B.push(new THREE.Vector4(span(1.05, 1.7), span(0.5, 0.78), rnd(), rnd())); }
    U.uPebA.value = A; U.uPebB.value = B;
    const long = small ? 1536 : 2048, fit = (n) => (lx > lz ? [n, Math.round(n * (lz + 0.03) / (lx + 0.03))] : [Math.round(n * (lx + 0.03) / (lz + 0.03)), n]);
    const mips = { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4 };
    P = { h: half(...fit(long), near), floor: pair(...fit(long / 2)), walls: pair(1024, 512), edge: pair(...fit(1024)), floorOut: half(...fit(long), { ...mips, count: 2 }), wallOut: half(1024, 512, { count: 2 }), edgeOut: half(...fit(1024)), netRaw: half(...fit(small ? 768 : 1536)), net: half(...fit(small ? 768 : 1536), { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true }) };
    draw(heights, P.h); U.uH.value = P.h.texture;
    const cells = small ? [512, 256] : [1024, 512];
    water = makeWater({ pass, draw, half, depth: DEPTH, cells: wide ? cells : [...cells].reverse(), lengths: [2 * lx, 2 * lz], shortest: small ? 0.0075 : 0.0065 }); water.clear();
    net.geometry?.dispose(); const n = small ? [288, 160] : [560, 320]; if (!wide) n.reverse(); net.geometry = new THREE.PlaneGeometry(1, 1, ...n).translate(0.5, 0.5, 0);
    F.uSurf.value = water.surface.texture; F.uEdge.value = P.edgeOut.texture; net.material.uniforms.uTexel.value.set(2 * U.uB.value.x / P.net.width, 2 * U.uB.value.y / P.net.height);
    F.uNet.value = P.net.texture; [F.uFloorA.value, F.uFloorB.value] = P.floorOut.textures; [F.uWallA.value, F.uWallB.value] = P.wallOut.textures;
  }

  // ---------- camera ----------
  const eye = new THREE.Vector3(), camera = new THREE.PerspectiveCamera(), ray = new THREE.Vector3();
  function frameShot(aspect) {
    const at = new THREE.Vector3(), tall = main.querySelector('header').offsetHeight / main.clientHeight; let fov;
    if (wide) { fov = 24; at.set(0.02, 0, -0.045); eye.set(0.13, 0.76, 1.24); const f = Math.max(1, 1.5 / aspect); eye.sub(at).multiplyScalar(f).add(at); const low = Math.min(1, Math.max(0, tall - 0.3) / 0.15); at.x -= 0.2 * low; eye.x -= 0.2 * low; } // on a low, wide screen the trough makes room for the words
    else { fov = 36; at.set(0, 0.0, -0.02); eye.set(0.04, 1.02, 1.30); at.z += Math.min(0.3, 1.9 * Math.max(0, tall - 0.19)); } // on a short one it moves up
    camera.fov = fov; camera.aspect = aspect; camera.position.copy(eye); camera.lookAt(at); camera.updateMatrixWorld();
    const t = Math.tan(fov * Math.PI / 360); U.uEye.value.copy(eye);
    U.uX.value.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(t * aspect); U.uY.value.setFromMatrixColumn(camera.matrixWorld, 1).multiplyScalar(t); U.uZ.value.setFromMatrixColumn(camera.matrixWorld, 2).negate();
    world.uniforms.uFocus.value = eye.length() - 0.02;
  }

  // ---------- lighting the stone, once ----------
  let sum = [], mir = [], still, mirror, bakeW = 0, bakeH = 0, baked = 0;
  const dense = () => Math.min(devicePixelRatio, MAX_RATIO); let SAMPLES = FINE;
  function prepare() {
    const w = Math.max(1, Math.round(main.clientWidth * dense())), h = Math.max(1, Math.round(main.clientHeight * dense())), turn = w / h > 1;
    if (turn !== wide) place(turn);
    if (w !== bakeW || h !== bakeH) { bakeW = w; bakeH = h; [...sum, ...mir].forEach((t) => t.dispose()); sum = pair(w, h); mir = pair(Math.ceil(w / 2), Math.ceil(h / 2)); }
    frameShot(w / h); baked = 0; work = null; SAMPLES = dense() < 1.3 ? PLAIN : FINE;
  }
  const BANDS = 6;
  function* bakeInto(material, two, bands = 1) { // big pictures in strips, so no single piece of work holds the page up
    const t = two[1]; t.scissorTest = bands > 1;
    for (let i = 0; i < bands; i++) { const y = Math.floor(t.height * i / bands); t.scissor.set(0, y, t.width, Math.floor(t.height * (i + 1) / bands) - y); U.uOld.value = two[0].texture; U.uI.value = baked; draw(material, t); if (i < bands - 1) yield; }
    two.reverse();
  }
  function* sample() {
    { under.uniforms.uWalls.value = 0; yield* bakeInto(under, P.floor); yield; under.uniforms.uWalls.value = 1; yield* bakeInto(under, P.walls); yield; }
    if (baked < 64) { yield* bakeInto(edge, P.edge); yield; }
    { world.uniforms.uMirror.value = 1; world.uniforms.uPx.value.set(1 / mir[0].width, 1 / mir[0].height); yield* bakeInto(world, mir); yield; }
    world.uniforms.uMirror.value = 0; world.uniforms.uPx.value.set(1 / bakeW, 1 / bakeH); yield* bakeInto(world, sum, bakeW * bakeH > 5e5 ? BANDS : 1);
    baked++;
  }
  let work = null;
  function bakeSome() { work ??= sample(); if (work.next().done) work = null; }
  function develop() {
    if (!still || still.width !== bakeW || still.height !== bakeH) { still?.dispose(); mirror?.dispose(); still = half(bakeW, bakeH); mirror = half(mir[0].width, mir[0].height); F.uStill.value = still.texture; F.uMirror.value = mirror.texture; }
    const put = (from, to, k) => { calm.uniforms.uT.value = from.texture; calm.uniforms.uK.value = 1 / k; calm.uniforms.uGrain.value = 1.1 / Math.sqrt(k); draw(calm, to); };
    put(sum[0], still, baked); put(mir[0], mirror, baked);
    { edgeOut.uniforms.uT.value = P.edge[0].texture; edgeOut.uniforms.uK.value = 1 / Math.min(baked, 64); draw(edgeOut, P.edgeOut); }
    dress.uniforms.uN.value = baked;
    U.uOld.value = P.floor[0].texture; dress.uniforms.uWalls.value = 0; draw(dress, P.floorOut); U.uOld.value = P.walls[0].texture; dress.uniforms.uWalls.value = 1; draw(dress, P.wallOut);
  }
  const edgeOut = pass('uniform sampler2D uT; uniform float uK; void main(){ vec4 c=texture(uT,vUv); o=vec4(c.r,c.g*uK,0.,1.); }', { uT: { value: null }, uK: { value: 1 } });

  // ---------- picture ----------
  const drops = []; let bead = 0, scale = 1, fresh = true, calls = 0, tris = 0; // fresh: the water moved since it was last drawn
  function render(ahead) {
    renderer.info.reset(); const w = Math.max(1, Math.round(bakeW * scale)), h = Math.max(1, Math.round(bakeH * scale)); if (canvas.width !== w || canvas.height !== h) { renderer.setSize(w, h, false); words(); }
    if (fresh) { water.shape(ahead); renderer.setRenderTarget(P.netRaw); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(netScene, flatCam); soft.uniforms.uT.value = P.netRaw.texture; draw(soft, P.net); fresh = false; }
    for (let i = 0; i < 4; i++) { const d = drops[i - 1], a = F.uDrops.value[i], v = F.uDropV.value[i];
      if (!i) { const r = DROP_M * Math.cbrt(bead); a.set(spout[0], spout[1] - r * 0.7, spout[2], bead > 0.02 ? r : 0); v.set(r * 0.35, 0, 0, 0); }
      else if (d) { const t = d.t + ahead; a.set(d.x, d.y - 4.905 * t * t, d.z, DROP_M); v.set(9.81 * t / 125, 0, 0, 0); } else a.w = 0; }
    F.uSize.value.set(w, h); draw(finish, null); calls = renderer.info.render.calls; tris = renderer.info.render.triangles;
  }
  function words() { const b = main.getBoundingClientRect(), t = main.querySelector('header').getBoundingClientRect(); F.uWords.value.set((t.left + t.width / 2 - b.left) / b.width, 1 - (t.top + t.height / 2 - b.top) / b.height, t.width / 2 / b.width, t.height / 2 / b.height); }

  // ---------- the hand ----------
  // Where the finger is comes from the times of the pointer events, so a slow screen does not push harder.
  const LAG = 18, path = []; let press = 0, wish = 0, tip = { x: 0, z: 0 }, speed = 0, struck = 0, touch = 0, grip = 0, later = 0, dripIn = 1.4;
  const reach = (x, z) => Math.abs(x) < lx - 0.004 && Math.abs(z) < lz - 0.004;
  const go = (t, x, z, anew) => { if (anew) path.length = 0; path.push({ t, x, z }); wake(); }; // a new touch forgets where the last one was
  function hand(T) {
    while (path.length > 1 && path[1].t <= T - LAG) path.shift();
    const a = path[0], b = path[1]; if (!a) return;
    if (b && T - LAG > a.t) { const k = (T - LAG - a.t) / Math.max(b.t - a.t, 1); tip = { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }; speed += (Math.min(1.6, Math.hypot(b.x - a.x, b.z - a.z) / Math.max(b.t - a.t, 4) * 1000) - speed) * 0.2; }
    else { tip = { x: a.x, z: a.z }; if (T - LAG - a.t > 40) speed *= 0.93; } // between two events the finger has not stopped
  }
  const fall = (x, z, y) => { if (drops.length < 3) drops.push({ x, y, z, t: 0 }); };

  function step(T) {
    const push = []; hand(T); if (wish === HOVER && T - (path.at(-1)?.t ?? 0) > 300) wish = struck = 0;
    const w = (touch -= STEP) > 0 ? 1 : wish; press += (w - press) * (1 - Math.exp(-STEP / 0.02));
    if (w > struck + 0.2) { push.push([tip.x + lx, tip.z + lz, TAP_M, TAP_NS * (w - struck)]); struck = w; grip = 1; } else if (!w && struck && press < struck * 0.3) { push.push([tip.x + lx, tip.z + lz, TAP_M, -TAP_NS * 0.7 * struck]); struck = 0; } // skin of the water caught and let go
    if (press > 0.004) push.push([tip.x + lx, tip.z + lz, REST_M + (FINGER_M - REST_M) * grip, press * FINGER_N * (REST_PUSH + (1 - REST_PUSH) * grip) * (1 + SPEED_PUSH * speed) * STEP]);
    for (let i = drops.length; i--;) { const d = drops[i]; d.t += STEP; if (d.y - 4.905 * d.t * d.t <= 0) { push.push([d.x + lx, d.z + lz, SPLASH_M, 4.19e3 * DROP_M ** 3 * 9.81 * d.t]); drops.splice(i, 1); } }
    grip += ((touch > -0.1 ? 1 : Math.min(1, Math.max(0, (speed - 0.1) / 0.12))) - grip) * (1 - Math.exp(-STEP / 0.12));
    if (later > 0 && (later -= STEP) <= 0) fall(tip.x, tip.z, 0.055);
    dripIn -= STEP; bead = Math.min(1, Math.max(0, 1 - dripIn / BEAD_S)); if (dripIn <= 0) { fall(spout[0], spout[2], spout[1] - DROP_M); dripIn = span(...DRIP_S); bead = 0; }
    if (push.length) { quiet = 0; flat = false; }
    if (!flat) { water.step(push, quiet ? Math.exp(-STEP / 0.35) : 1); fresh = true; if (quiet && (quiet += STEP) > 2) { water.clear(); flat = true; quiet = 0; } }
  }
  let quiet = 0, flat = true, asked = 0; // quiet: the last tremble is let go; flat: nothing left to move
  function feel(now) { if (flat || quiet || now - asked < 400) return; asked = now; water.unrest(renderer).then((s) => { rms = s; if (s < CALM_SLOPE && press < 0.01 && !drops.length) quiet = STEP; }).catch(() => {}); }
  let rms = 0;

  // while the picture is held still, a touch shows its rings at once, a stroke its wake, and nothing moves
  function stillTouch(x, z, x2 = x, z2 = z, wait = 0.30) {
    const n = Math.round(Math.hypot(x2 - x, z2 - z) / 0.5 / STEP); flat = false; fresh = true;
    for (let i = 0; i <= n; i++) water.step([[x + (x2 - x) * i / Math.max(n, 1) + lx, z + (z2 - z) * i / Math.max(n, 1) + lz, n ? FINGER_M : SPLASH_M, n ? FINGER_N * (1 + SPEED_PUSH * 0.5) * STEP : 9e-5]]);
    for (let i = 0; i < wait / STEP; i++) water.step([]); wake();
  }
  const smooth = () => { water.clear(); flat = true; fresh = true; quiet = 0; path.length = 0; wish = press = struck = touch = 0; drops.length = 0; };

  // ---------- running ----------
  let raf = 0, last = 0, spare = 0, userPaused = false, paused = reduced.matches, seen = true, shown = false, look = FIRST_LOOK, alarm = 0;
  const active = () => !lost && !document.hidden && seen;
  let gaps = [], before = 0, judged = 0;
  function judge(gap, now) { // slow frames: a coarser picture; undone when it does not help, tried again after a rest
    if (baked < SAMPLES || gap > 200 || now < judged) return; gaps.push(gap); if (gaps.length < 45) return;
    const m = gaps.sort((a, b) => a - b)[22]; gaps = [];
    if (before) { if (m > before * 0.92) { scale = Math.min(1, scale / 0.8); judged = now + 20000; } before = 0; } else if (m > 22 && scale > 0.6) { before = m; scale *= 0.8; } else if (m < 17.5 && scale < 1) { scale = Math.min(1, scale / 0.8); judged = now + 20000; }
  }
  const jobs = []; let batch = 4, freed = 0; // two pieces of work wait at the graphics chip at most, each about one or two frames long
  function frame(now) {
    raf = 0; if (!active()) return; const gap = last ? now - last : 16.7; last = now; raf = requestAnimationFrame(frame);
    if (baked < SAMPLES) { // the next rays go out only when the graphics chip has nearly finished the last ones
      while (jobs.length && gl.clientWaitSync(jobs[0].fence, 0, 0) !== gl.TIMEOUT_EXPIRED) { const j = jobs.shift(), ms = now - Math.max(j.sent, freed); freed = now; gl.deleteSync(j.fence); batch = Math.max(1, Math.min(16, batch * (ms < 20 ? 1.3 : ms > 36 ? 0.75 : 1))); }
      const had = baked; if (jobs.length < 2) { for (let i = 0; i < Math.floor(batch) && baked < SAMPLES; i++) bakeSome(); jobs.push({ fence: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), sent: now }); gl.flush(); }
      if (baked === SAMPLES || (baked >= look && !shown) || (had !== baked && baked > FIRST_LOOK && baked % 16 === 0)) develop();
      if (!shown && baked < look) return;
      if (!shown) { shown = true;  fresh = true; if (paused && flat) { opening(); label(); } render(0); setTimeout(() => { if (shown && !lost) { main.classList.remove('waiting'); main.classList.add('ready'); } }, 40); }
    }
    if (!paused) { spare += Math.min(gap, 100) / 1000; while (spare >= STEP) { spare -= STEP; step(now - spare * 1000); } if (!flat) feel(now); judge(gap, now); }
    render(paused ? 0 : spare);
    if (baked === SAMPLES && (paused || (flat && press < 0.004 && !wish && touch <= 0 && later <= 0 && !drops.length && dripIn > BEAD_S))) { // true rest: nothing is drawn until a hand comes or the spout has gathered a drop
      cancelAnimationFrame(raf); raf = 0; last = 0; scene.rested++; if (scale < 1) { const s = scale; scale = 1; render(0); scale = s; } clearTimeout(alarm); if (!paused) alarm = setTimeout(() => { dripIn = BEAD_S; wake(); }, (dripIn - BEAD_S) * 1000);
      waiting.splice(0).forEach((f) => f()); }
  }
  const waiting = [], scene = { rested: 0 };
  function wake() { if (!raf && active()) { last = 0; spare = 0; clearTimeout(alarm); raf = requestAnimationFrame(frame); } }
  const opening = () => { const at = wide ? [-0.13, 0.03] : [-0.02, 0.0]; stillTouch(at[0], at[1], at[0], at[1], 0.36); };

  // ---------- pointer, finger, keys ----------
  const point = (e) => { const b = canvas.getBoundingClientRect(), sx = (e.clientX - b.left) / b.width * 2 - 1, sy = 1 - (e.clientY - b.top) / b.height * 2; ray.copy(U.uZ.value).addScaledVector(U.uX.value, sx).addScaledVector(U.uY.value, sy); const t = -eye.y / ray.y; return t > 0 ? [eye.x + ray.x * t, eye.z + ray.z * t] : [9, 9]; };
  let inside = false, down = 0, from = null, wander = 0;
  const lift = (t) => { if (down && inside && t - down > HOLD_MS) later = 0.16; down = 0; wish = 0; inside = false; };
  function follow(e, all) {
    for (const one of all) { const [x, z] = point(one), ok = reach(x, z); if (ok) go(one.timeStamp, x, z, !inside && press < 0.05); else if (inside) wish = 0; inside = ok; }
    wish = inside && (down || e.pointerType === 'mouse') ? (down ? 1 : HOVER) : 0; canvas.style.cursor = inside ? 'pointer' : 'default';
  }
  // a finger that starts on the water belongs to the water, up and down as well; from the stone and the ground it scrolls the page
  canvas.addEventListener('touchstart', (e) => { if (e.touches.length === 1 && reach(...point(e.touches[0]))) e.preventDefault(); }, { passive: false });
  canvas.addEventListener('pointermove', (e) => { if (paused) { canvas.style.cursor = reach(...point(e)) ? 'pointer' : 'default'; return; } if (e.pointerType !== 'mouse' && !down) return; const all = e.getCoalescedEvents?.() ?? []; follow(e, all.length ? all : [e]); });
  canvas.addEventListener('pointerdown', (e) => { if (e.button || !e.isPrimary) return; const p = point(e); from = reach(...p) ? p : null; if (paused || !from) return; if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); down = e.timeStamp; inside = false; touch = TOUCH_S; path.length = 0; follow(e, [e]); });
  canvas.addEventListener('pointerup', (e) => {
    if (paused) { if (from) { const [x, z] = point(e), cx = Math.max(-lx + 0.01, Math.min(lx - 0.01, x)), cz = Math.max(-lz + 0.01, Math.min(lz - 0.01, z)); if (Math.hypot(x - from[0], z - from[1]) > 0.03) stillTouch(...from, cx, cz, 0.04); else stillTouch(...from); told(); } from = null; return; }
    if (down) lift(e.timeStamp); });
  canvas.addEventListener('pointercancel', () => { down = 0; wish = 0; inside = false; from = null; }); // the page took the finger to scroll
  canvas.addEventListener('pointerleave', () => { if (!down) { wish = 0; inside = false; } });

  // The button is the same finger: press, hold, let go. While it has focus the arrow keys draw the finger along.
  const dip = $('dip'), arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }, held = new Set(); let spot = null, drawing = 0, handled = 0;
  const spots = [[-0.42, 0.1], [0.3, 0.35], [-0.1, -0.2], [0.55, -0.1], [-0.65, 0.4], [0.05, 0.5]], nextSpot = () => { const s = spots[wander++ % spots.length]; return { x: s[0] * lx, z: s[1] * lz }; };
  function begin(t) { if (paused || down) return; spot = nextSpot(); down = t; inside = true; go(t, spot.x, spot.z, true); wish = 1; touch = TOUCH_S; }
  function end(t) { if (!down) return; if (t - down > HOLD_MS) later = 0.16; down = 0; inside = false; wish = 0; handled = performance.now(); if (!drawing) told(); }
  function heldPress() { if (paused) { if (!flat) smooth(); else { const s = nextSpot(); stillTouch(s.x, s.z); } wake(); told(); label(); } }
  dip.addEventListener('pointerdown', (e) => { if (!e.button) begin(e.timeStamp); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) dip.addEventListener(n, (e) => end(e.timeStamp));
  dip.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') { if (!e.repeat) begin(e.timeStamp); return; }
    const d = arrows[e.key]; if (!d) return; e.preventDefault();
    if (paused) { if (e.repeat) return; const s = spot && reach(spot.x, spot.z) ? spot : nextSpot(), x = Math.max(-lx + 0.02, Math.min(lx - 0.02, s.x + d[0] * 0.16)), z = Math.max(-lz + 0.02, Math.min(lz - 0.02, s.z + d[1] * 0.16)); stillTouch(s.x, s.z, x, z, 0.04); spot = { x, z }; told(); return; }
    held.add(e.key); if (!drawing) { spot ??= nextSpot(); go(performance.now(), spot.x, spot.z, true); wish = 1; drawing = setInterval(draws, 12); lastDraw = performance.now(); } });
  let lastDraw = 0;
  function draws() { const t = performance.now(), dt = Math.min(0.05, (t - lastDraw) / 1000); lastDraw = t; let x = 0, z = 0; held.forEach((k) => { x += arrows[k][0]; z += arrows[k][1]; }); const l = Math.hypot(x, z) || 1; spot = { x: Math.max(-lx + 0.02, Math.min(lx - 0.02, spot.x + x / l * KEY_M_S * dt)), z: Math.max(-lz + 0.02, Math.min(lz - 0.02, spot.z + z / l * KEY_M_S * dt)) }; if (!paused) go(t, spot.x, spot.z); }
  const stopKeys = () => { held.clear(); if (drawing) { clearInterval(drawing); drawing = 0; if (!down) wish = 0; } };
  dip.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') end(e.timeStamp); if (held.delete(e.key) && !held.size) stopKeys(); });
  dip.addEventListener('blur', () => { stopKeys(); end(performance.now()); });
  dip.addEventListener('click', () => { if (paused) heldPress(); else if (performance.now() - handled > 400) { begin(performance.now()); end(performance.now()); } }); // a click without a press comes from a screen reader

  const text = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  function told() { text($('say'), paused ? (flat ? 'The water lies still.' : 'Rings stand on the water, held still.') : 'Rings run out over the water.'); label(); }
  function label() { text($('pause'), paused ? 'Play' : 'Pause'); text(dip, paused && !flat ? 'Smooth the water' : 'Dip a finger'); if (!lost) text($('line'), paused ? 'Held still. Tap the water to see its rings, or press Play to let it move.' : LINE); }
  const LINE = $('line').textContent;
  function hold(on) { paused = on; spare = 0; stopKeys(); down = 0; wish = 0; inside = false; path.length = 0; label(); wake(); }
  $('pause').addEventListener('click', () => { userPaused = !paused; hold(userPaused); });
  reduced.addEventListener('change', () => hold(reduced.matches || userPaused));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { wish = 0; down = 0; clearTimeout(alarm); } else wake(); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); else clearTimeout(alarm); }).observe(main);
  let soon = 0; const fits = () => Math.abs(main.clientWidth * dense() - bakeW) < 1 && Math.abs(main.clientHeight * dense() - bakeH) < 1;
  new ResizeObserver(() => { clearTimeout(soon); if (!fits()) main.classList.remove('ready'); // the still, with its own shade for the words, until the new picture is good
    soon = setTimeout(() => { if (fits()) { if (shown && !lost) main.classList.add('ready'); return; } if (shown) look = LOOK_AGAIN; shown = false; const turned = wide; prepare(); if (turned !== wide) smooth(); wake(); }, shown ? 180 : 0); }).observe(main);

  // ---------- start ----------
   $('controls').hidden = false; prepare();
  renderer.setRenderTarget(sum[0]); for (const m of [world, under, edge]) { quad.material = m; await renderer.compileAsync(flatScene, flatCam); }
  renderer.setRenderTarget(null); quad.material = finish; await renderer.compileAsync(flatScene, flatCam);
  label(); wake(); 
  window.__scene = Object.assign(scene, { stats: () => ({ drawCalls: calls, triangles: tris, pixelRatio: dense() * scale, running: !!raf, baked, done: baked >= SAMPLES, steepness: rms, flat, dripIn }), bare: () => { F.uWords.value.set(0, 0, 0, 0); wake(); }, settle: () => new Promise((r) => { if (!raf && shown) r(); else waiting.push(r); }), test: { water, step: (n, s) => { for (let i = 0; i < n; i++) water.step(i ? [] : s || []); flat = false; fresh = true; }, touch: stillTouch, smooth, wake, renderer, THREE, lx: () => lx, lz: () => lz, drip: (s) => { dripIn = s; wake(); } } });
}
