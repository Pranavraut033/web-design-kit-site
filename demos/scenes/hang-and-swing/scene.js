import * as THREE from 'three';
import { build, simple, hook, turned, wire, rivet, arc, MAT } from './shapes.js';
import * as SW from './swing.js';
import * as LOOK from './look.js';

// ---------- numbers to tune (metres, seconds) ----------
const ROW = [['whisk', -0.455], ['ladle', -0.35], ['saucepan', -0.18], ['spoon', -0.022], ['skimmer', 0.112], ['milkpan', 0.27], ['cup', 0.408]];
const HOOK_Z = 0.074, BAR = 0.0058, DROP = 0.046;   // the bar's distance from the wall, its half thickness, how far below it the things hang
const HOOK_LEAN = 0.16;                             // the hook follows a swing a little
const AVERAGE = 64, FIRST_LOOK = 20;                // pictures averaged once everything hangs still
const MAX_RATIO = 1.5, LONGEST = 0.1, DRAUGHT_AFTER = 1.1;
const PARTS = [1, 0.86, 0.72, 0.6, 0.5];                // how much of the picture's width is really drawn while things move: less on a slow machine
const EXPOSURE = 1.05;

const $ = (id) => document.getElementById(id);
const main = $('scene'), canvas = $('c'), reduced = matchMedia('(prefers-reduced-motion: reduce)');
const halton = (i, b) => { let f = 1, r = 0; for (i++; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
const CANNOT = 'This browser cannot draw the moving picture. This is a still picture of it.';
try { await start(); } catch (e) { console.warn(e); goFlat(CANNOT); }

// two small blocks of pattern, kept in three dimensions so that nothing is stretched over a curve: fine unevenness, and the round marks of a hammer
function volumes() {
  const N = 64, C = 32, D = 8, fract = (v) => v - Math.floor(v), h = (x, y, z, k) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 53.3) * 43758.5453), wrap = (v, n) => ((v % n) + n) % n, ease = (t) => t * t * (3 - 2 * t), m = (a, b, t) => a + (b - a) * t;
  const cells = new Float32Array(C ** 3); for (let i = 0; i < cells.length; i++) cells[i] = h(i % C, (i / C | 0) % C, i / C / C | 0, 1);
  const val = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = ease(x - X), v = ease(y - Y), w = ease(z - Z), g = (a, b, c) => cells[wrap(X + a, C) + C * (wrap(Y + b, C) + C * wrap(Z + c, C))]; return m(m(m(g(0, 0, 0), g(1, 0, 0), u), m(g(0, 1, 0), g(1, 1, 0), u), v), m(m(g(0, 0, 1), g(1, 0, 1), u), m(g(0, 1, 1), g(1, 1, 1), u), v), w); };
  const V = new Float32Array(N ** 3), a = new Uint8Array(N ** 3 * 4), b = new Uint8Array(N ** 3 * 4), at = (x, y, z) => wrap(x, N) + N * (wrap(y, N) + N * wrap(z, N)); let i = 0;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) V[i++] = val(x / 2, y / 2, z / 2);
  const pts = Array.from({ length: D ** 3 }, (_, i) => [0, 1, 2].map((k) => 0.1 + 0.8 * h(i % D, (i / D | 0) % D, i / D / D | 0, k + 2))); i = 0;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = i++ * 4; a[o] = 127.5 + 127.5 * (V[at(x + 1, y, z)] - V[at(x - 1, y, z)]); a[o + 1] = 127.5 + 127.5 * (V[at(x, y + 1, z)] - V[at(x, y - 1, z)]); a[o + 2] = 127.5 + 127.5 * (V[at(x, y, z + 1)] - V[at(x, y, z - 1)]); a[o + 3] = V[at(x, y, z)] * 255;
    const p = [x / 8, y / 8, z / 8], c = p.map(Math.floor); let best = 9, q = null; for (let k = 0; k < 27; k++) { const e = [k % 3 - 1, (k / 3 | 0) % 3 - 1, (k / 9 | 0) - 1], g = pts[wrap(c[0] + e[0], D) + D * (wrap(c[1] + e[1], D) + D * wrap(c[2] + e[2], D))], r = [0, 1, 2].map((d) => c[d] + e[d] + g[d] - p[d]), l = r[0] ** 2 + r[1] ** 2 + r[2] ** 2; if (l < best) { best = l; q = r; } }
    for (let d = 0; d < 3; d++) b[o + d] = Math.max(0, Math.min(255, (q[d] + 1.5) / 3 * 255)); b[o + 3] = Math.min(255, best / 2 * 255);
  }
  const make = (d) => { const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
  return { grain: make(a), dent: make(b) };
}

async function start() {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return goFlat(CANNOT);
  const phone = Math.min(innerWidth, innerHeight) < 600;
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false });
  renderer.autoClear = false; renderer.info.autoReset = false; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  let lost = false, raf = 0;
  canvas.addEventListener('webglcontextlost', () => { lost = true; cancelAnimationFrame(raf); goFlat('The moving picture stopped. This is a still picture of it. Reload the page to try again.'); });

  // ---------- the things, their hooks and the rail, as one shape ----------
  const things = ROW.map(([n]) => build(n)), world = SW.world(things, ROW.map(([, x]) => x), HOOK_Z), all = world.all;
  const makeRail = () => { const rail = [], y = DROP, L = 0.572;
    rail.push(turned([[0, -L - 0.012], [0.005, -L - 0.0115], [0.0085, -L - 0.008], [0.0095, -L - 0.002], [0.0085, -L + 0.004], [0.0062, -L + 0.0065], [BAR, -L + 0.009], ...Array.from({ length: 41 }, (_, i) => [BAR * (1 + 0.012 * Math.sin(i * 1.7) + 0.01 * Math.sin(i * 4.1)), -L + 0.03 + i / 40 * (2 * L - 0.06)]), [BAR, L - 0.009], [0.0062, L - 0.0065], [0.0085, L - 0.004], [0.0095, L + 0.002], [0.0085, L + 0.008], [0.005, L + 0.0115], [0, L + 0.012]], MAT.iron, { seg: 40 }));
    const p = rail[0]; for (const k of ['pos', 'nor', 'tan']) for (let i = 0; i < p[k].length; i += 3) { const [a, b, c] = p[k].slice(i, i + 3); p[k][i] = c; p[k][i + 1] = b + (k === 'pos' ? y : 0); p[k][i + 2] = -a + (k === 'pos' ? HOOK_Z : 0); }
    for (const x of [-0.522, 0.497]) {
      rail.push(turned([[0, 0], [0.024, 0], [0.0245, 0.0012], [0.0238, 0.003], [0.021, 0.0042], [0.0115, 0.0052], [0.0085, 0.0075], [0.0068, 0.012], [0.006, 0.02], [0.006, HOOK_Z - 0.012], [0.0075, HOOK_Z - 0.0098], [0, HOOK_Z - 0.0098]], MAT.iron, { at: [x, y, 0.0002], seg: 40 }));
      rail.push(turned([[BAR, -0.0085], [0.0088, -0.0085], [0.0098, -0.0072], [0.0098, 0.0072], [0.0088, 0.0085], [BAR, 0.0085]], MAT.iron, { at: [0, 0, 0], seg: 32 }));
      const q = rail.at(-1); for (const k of ['pos', 'nor', 'tan']) for (let i = 0; i < q[k].length; i += 3) { const [a, b, c] = q[k].slice(i, i + 3); q[k][i] = c + (k === 'pos' ? x : 0); q[k][i + 1] = b + (k === 'pos' ? y : 0); q[k][i + 2] = -a + (k === 'pos' ? HOOK_Z : 0); }
      for (const d of [-1, 1]) rail.push(rivet(x + d * 0.0155, y + d * 0.004, 0.0042, 0.0034, 0.0016, 'z', MAT.iron));
    }
    return rail; };
  function join(set, rail, one) {
    const pieces = [...set.flatMap((o, i) => o.parts.map((p) => [p, i])), ...rail.map((p) => [p, 7]), ...ROW.map((_, i) => [one, 8 + i])];
    const nv = pieces.reduce((s, [p]) => s + p.pos.length / 3, 0), geo = new THREE.BufferGeometry(), A = (k) => new Float32Array(nv * k), pos = A(3), nor = A(3), tan = A(3), loc = A(3), idA = A(1), matA = A(1), idx = []; let at = 0;
    for (const [p, id] of pieces) { pos.set(p.pos, at * 3); nor.set(p.nor, at * 3); tan.set(p.tan, at * 3); loc.set(p.local ?? p.pos, at * 3); idA.fill(id, at, at + p.pos.length / 3); matA.set(p.mat, at); for (const i of p.idx) idx.push(i + at); at += p.pos.length / 3; }
    for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['aTan', tan, 3], ['aLocal', loc, 3], ['aId', idA, 1], ['aMat', matA, 1]]) geo.setAttribute(k, new THREE.BufferAttribute(a, n));
    geo.setIndex(idx); return { geo, pos, nor, idA, matA, idx };
  }
  const { geo, pos, nor, idA, matA, idx } = join(things, makeRail(), hook(BAR, 0.0021, DROP)), rough = simple(() => join(ROW.map(([n]) => build(n)), makeRail(), hook(BAR, 0.0021, DROP))).geo;

  // places on the shiny things where a ray of the sun may bounce to the wall
  const glints = new THREE.BufferGeometry(); let area = 0; const RAYS = phone ? 14000 : 22000;
  { const cum = [], tri = []; for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]], m = matA[a]; if (m === MAT.wood || m === MAT.leather || m === MAT.inside) continue; const u = [0, 1, 2].map((k) => pos[b * 3 + k] - pos[a * 3 + k]), v = [0, 1, 2].map((k) => pos[c * 3 + k] - pos[a * 3 + k]); area += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; cum.push(area); tri.push(i); }
    const gp = new Float32Array(RAYS * 3), gn = new Float32Array(RAYS * 3), gi = new Float32Array(RAYS), gm = new Float32Array(RAYS), gr = new Float32Array(RAYS * 2); let j = 0;
    for (let i = 0; i < RAYS; i++) { const s = (i + halton(i, 2)) / RAYS * area; while (cum[j] < s && j < cum.length - 1) j++; let u = halton(i, 3), v = halton(i, 5); if (u + v > 1) { u = 1 - u; v = 1 - v; } const [a, b, c] = [0, 1, 2].map((k) => idx[tri[j] + k]); for (let k = 0; k < 3; k++) { gp[i * 3 + k] = pos[a * 3 + k] * (1 - u - v) + pos[b * 3 + k] * u + pos[c * 3 + k] * v; gn[i * 3 + k] = nor[a * 3 + k] * (1 - u - v) + nor[b * 3 + k] * u + nor[c * 3 + k] * v; } gi[i] = idA[a]; gm[i] = matA[a]; gr[i * 2] = halton(i, 7); gr[i * 2 + 1] = halton(i, 11); }
    for (const [k, a, n] of [['position', gp, 3], ['aN', gn, 3], ['aId', gi, 1], ['aMat', gm, 1], ['aR', gr, 2]]) glints.setAttribute(k, new THREE.BufferAttribute(a, n)); }

  // ---------- pictures kept on the graphics chip ----------
  const half = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); quad.frustumCulled = false;
  const quadScene = new THREE.Scene().add(quad), quadCam = new THREE.Camera(), flat = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
  const pass = (fragmentShader, uniforms = {}, more = {}) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: flat, fragmentShader, ...more });
  const draw = (m, t) => { quad.material = m; renderer.setRenderTarget(t); renderer.render(quadScene, quadCam); };

  const W = LOOK.WALL, SK = phone ? 2048 : 4096;
  const skin = new THREE.WebGLRenderTarget(SK, Math.round(SK * (W.y1 - W.y0) / (W.x1 - W.x0)), { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); skin.texture.anisotropy = 8;
  { const rub = all.map((o) => { let low = null; for (const p of o.probes) if (!low || p[2] < low[2]) low = p; return new THREE.Vector4(-low[1], 0.2, 0.007, Math.min(1, 0.028 / (HOOK_Z + low[2])) * (o.mass > 0.4 ? 1 : 0.6)); });
    const m = pass(LOOK.wallSkin, { uXs: { value: ROW.map(([, x]) => x) }, uRub: { value: rub } }); draw(m, skin); m.dispose(); }

  const glassRT = half(256, 256), roomRT = half(1024, 1024, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  for (const [m, t] of [[pass(LOOK.glass), glassRT], [pass(LOOK.roomPicture), roomRT]]) { draw(m, t); m.dispose(); }
  const { grain, dent } = volumes();
  const SUNPX = phone ? 2048 : 2560, SKYPX = phone ? 1024 : 2048;
  const sunRT = new THREE.WebGLRenderTarget(SUNPX, SUNPX, { depthTexture: new THREE.DepthTexture(SUNPX, SUNPX, THREE.UnsignedIntType) });
  const skyDepth = new THREE.DepthTexture(SKYPX, SKYPX, THREE.UnsignedIntType); skyDepth.compareFunction = THREE.LessEqualCompare; skyDepth.minFilter = skyDepth.magFilter = THREE.LinearFilter;
  const skyRT = new THREE.WebGLRenderTarget(SKYPX, SKYPX, { depthTexture: skyDepth });
  const LW = 704, LH = Math.round(LW * (W.y1 - W.y0) / (W.x1 - W.x0));
  const glintRT = half(512, Math.round(512 * LH / LW)), liveRT = half(LW, LH, { count: 2, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); liveRT.textures[1].generateMipmaps = false; liveRT.textures[1].minFilter = THREE.LinearFilter;

  // ---------- light ----------
  const S = new THREE.Vector3(...LOOK.SUN).normalize(), N_L = LOOK.COUNT, WI = LOOK.WIN;
  const mats = Array.from({ length: 16 }, () => new THREE.Matrix4());
  const shared = { uMat: { value: mats }, uL: { value: [] }, uLN: { value: [] }, uLC: { value: [] }, uLM: { value: [] }, uSky: { value: skyDepth }, uSunMap: { value: sunRT.depthTexture }, uSunMat: { value: new THREE.Matrix4() }, uSunSize: { value: new THREE.Vector2() }, uTurn: { value: 0 }, uGlint: { value: glintRT.texture }, uGlass: { value: glassRT.texture }, uRoom: { value: roomRT.texture }, uGrain3: { value: grain }, uDent3: { value: dent }, uSkin: { value: skin.texture }, uExposure: { value: EXPOSURE }, uLive: { value: liveRT.textures[0] }, uSkyWall: { value: liveRT.textures[1] } };
  for (let i = 0; i < N_L; i++) { shared.uL.value.push(new THREE.Vector4()); shared.uLN.value.push(new THREE.Vector3()); shared.uLC.value.push(new THREE.Vector3()); shared.uLM.value.push(new THREE.Matrix4()); }
  // the box that everything moves in
  const corners = []; for (const x of [-0.62, 0.62]) for (const y of [-0.43, 0.075]) for (const z of [0, 0.19]) corners.push(new THREE.Vector3(x, y, z));
  const fit = (cam) => { cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); let l = 1e9, r = -1e9, b = 1e9, t = -1e9; const p = new THREE.Vector3(), persp = cam.isPerspectiveCamera; for (const c of corners) { p.copy(c).applyMatrix4(cam.matrixWorldInverse); const k = persp ? cam.near / Math.max(0.05, -p.z) : 1; l = Math.min(l, p.x * k); r = Math.max(r, p.x * k); b = Math.min(b, p.y * k); t = Math.max(t, p.y * k); } const e = 0.02; const mx = (r - l) * e, my = (t - b) * e; if (persp) cam.projectionMatrix.makePerspective(l - mx, r + mx, t + my, b - my, cam.near, cam.far); else { cam.left = l - mx; cam.right = r + mx; cam.top = t + my; cam.bottom = b - my; cam.updateProjectionMatrix(); } cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); };
  const sunCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 3.1), lamp = new THREE.PerspectiveCamera(); lamp.near = 0.25; lamp.far = 4.6;
  const side = new THREE.Vector3(0, 1, 0).cross(S).normalize(), up = S.clone().cross(side), aim = new THREE.Vector3(0, -0.18, 0.08);
  const spots = [ // places in the room that give light back: where, which way, how large, what colour
    [[0.1, 0.98, 1.3], [0, -1, 0], 7.5, [0.33, 0.29, 0.235]], [[-0.8, 0.98, 0.6], [0, -1, 0], 2.2, [0.62, 0.55, 0.45]], [[1.95, -0.2, 1.3], [-1, 0, 0], 5.6, [0.17, 0.135, 0.1]],
    [[0.2, 0, 2.9], [0, 0, -1], 7, [0.14, 0.115, 0.09]], [[0.1, -0.95, 1.4], [0, 1, 0], 2.4, [0.33, 0.24, 0.16]], [[-1.55, -0.6, 0.35], [1, 0, 0], 2.2, [0.14, 0.13, 0.12]]];
  function lights(n) { // n: which of the averaged pictures; nothing for a moving one
    const j = n != null, a = j ? 6.283 * halton(n, 2) : 0, r = j ? Math.sqrt(halton(n, 3)) * LOOK.SPREAD * 0.8 : 0;
    const t = aim.clone(); if (j) t.addScaledVector(side, (halton(n, 5) - 0.5) * 0.001).addScaledVector(up, (halton(n, 7) - 0.5) * 0.001);
    sunCam.position.copy(S).addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).multiplyScalar(-1.6).add(t); sunCam.lookAt(t); fit(sunCam);
    shared.uSunMat.value.multiplyMatrices(sunCam.projectionMatrix, sunCam.matrixWorldInverse); shared.uSunSize.value.set(1 / (sunCam.right - sunCam.left), 1 / (sunCam.top - sunCam.bottom));
    for (let i = 0; i < N_L; i++) {
      const p = shared.uL.value[i], d = shared.uLN.value[i], c = shared.uLC.value[i], q = lamp.position;
      if (i < 10) { const u = j ? (halton(n * 10 + i, 2)) : (i % 5 + 0.5) / 5, v = j ? halton(n * 10 + i, 3) : (Math.floor(i / 5) + 0.25 + 0.5 * ((i * 2 % 5) / 4)) / 2; q.set(WI.x, WI.y0 + (WI.y1 - WI.y0) * v, WI.z0 + (WI.z1 - WI.z0) * u); d.set(1, 0, 0); const k = (WI.y1 - WI.y0) * (WI.z1 - WI.z0) * 0.8 / 10, low = v < 0.42; c.set(...(low ? [2.6, 2.75, 2.2] : [5.0, 5.2, 5.5])).multiplyScalar(k); }
      else { const [o, m, big, col] = spots[i - 10], e = j ? Math.sqrt(big) * 0.45 : 0; q.set(...o); d.set(...m); const u = (halton(n ?? 0, 2 + (i % 3)) - 0.5) * e, v = (halton(n ?? 0, 5 + 2 * (i % 2)) - 0.5) * e; if (m[0]) { q.y += u * 0.7; q.z += v; } else if (m[1]) { q.x += u; q.z += v; } else { q.x += u; q.y += v * 0.7; } if (m[1] < 0 || m[2]) q.z = Math.max(q.z, 0.35); c.set(...col).multiplyScalar(big); }
      p.set(q.x, q.y, q.z, 1); lamp.up.set(0, Math.abs(d.y) > 0.5 ? 0 : 1, Math.abs(d.y) > 0.5 ? 1 : 0); lamp.lookAt(aim); fit(lamp); shared.uLM.value[i].multiplyMatrices(lamp.projectionMatrix, lamp.matrixWorldInverse);
      lamps[i] = [lamp.projectionMatrix.clone(), lamp.matrixWorldInverse.clone()];
    }
  }
  const lamps = [], uShift = { value: new THREE.Vector2() };

  // what a mirror sees of the neighbours
  const PA = [], PB = [], PC = []; all.forEach((o, i) => {
    const b = o.blob, c = o.turn(b.slice(0, 3)), head = o.solid[0], colour = { saucepan: [0.8, 0.4, 0.22], cup: [0.8, 0.4, 0.22], spoon: [0.4, 0.25, 0.13] }[ROW[i][0]] ?? [0.5, 0.48, 0.45];
    PA.push(new THREE.Vector4(...c, 1)); PB.push(new THREE.Vector4(b[3], b[4], b[5], 1)); PC.push(new THREE.Vector4(...colour, i));
    PA.push(new THREE.Vector4(...head.a, head.r * 0.8)); PB.push(new THREE.Vector4(...head.b.map((v, k) => v - head.a[k]), 0)); PC.push(new THREE.Vector4(...colour.map((v) => v * (ROW[i][0] === 'saucepan' ? 0.25 : 0.8)), i)); });
  Object.assign(shared, { uPA: { value: PA }, uPB: { value: PB }, uPC: { value: PC }, uRays: { value: phone ? 3 : 4 }, uEdge: { value: 0.5 },
    uFrame: { value: Array.from({ length: 8 }, (_, i) => new THREE.Vector2(...(all[i]?.frame ?? [1, 0]))) },
    uCup: { value: Array.from({ length: 8 }, (_, i) => new THREE.Vector4(...(all[i]?.cup ?? (ROW[i]?.[0] === 'saucepan' ? [-0.289, 0.0821, -0.022, 0.0641] : [0, 0, 0, 1])))) } });

  const mat3 = (vertexShader, fragmentShader, more = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: shared, vertexShader, fragmentShader, ...more });
  const depthMat = mat3(LOOK.depthVert, LOOK.depthFrag, { side: THREE.DoubleSide, colorWrite: false });
  const thingMat = mat3(LOOK.thingVert, LOOK.thingFrag, { side: THREE.FrontSide }), wallMat = mat3(LOOK.wallVert, LOOK.wallFrag);
  const liveMat = mat3('out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', LOOK.wallLive, { depthTest: false, depthWrite: false });
  const glintMat = mat3(LOOK.glintVert, LOOK.glintFrag, { depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }); glintMat.uniforms = { ...shared, uArea: { value: area / RAYS }, uShift };
  const mesh = (g, m, K = THREE.Mesh) => { const o = new K(g, m); o.frustumCulled = false; return o; };
  const shadowScene = new THREE.Scene().add(mesh(geo, depthMat)), softScene = new THREE.Scene().add(mesh(rough, depthMat)), glintScene = new THREE.Scene().add(mesh(glints, glintMat, THREE.Points));
  const wallMesh = mesh(new THREE.PlaneGeometry(6, 5), wallMat), scene = new THREE.Scene().add(mesh(geo, thingMat), wallMesh);
  const shadowCam = new THREE.Camera();

  // ---------- drawing ----------
  const cam = new THREE.PerspectiveCamera(), keys = []; let RT = {}, ratio = 1, wide = 1, shot = 0;
  const blurU = { uT: { value: null }, uD: { value: new THREE.Vector2() }, uPick: { value: 0 } }, blur = pass(`varying vec2 vUv; uniform sampler2D uT; uniform vec2 uD; uniform float uPick; void main(){ vec3 s=vec3(0); float w=0.; for(int i=-7;i<8;i++){ float f=float(i)/7., k=exp(-f*f*3.5); vec4 c=texture2D(uT,vUv+uD*f); s+=k*(uPick>.5?c.rgb*c.a:c.rgb); w+=k; } gl_FragColor=vec4(s/w,1.); }`, blurU);
  const mixU = { uT: { value: null }, uOld: { value: null }, uK: { value: 1 } }, average = pass('varying vec2 vUv; uniform sampler2D uT,uOld; uniform float uK; void main(){ gl_FragColor=mix(texture2D(uOld,vUv),texture2D(uT,vUv),uK); }', mixU);
  const lastU = { uT: { value: null }, uGlow: { value: null }, uGrain: { value: 0.012 } }, finish = pass(LOOK.last, lastU);

  function frame_() { // where the visitor stands: everything between the top of the rail and the lowest thing, with room for the words. A phone sees four of the things, an upright tablet five
    const w = main.clientWidth, h = main.clientHeight, a = w / h, tall = a < 1;
    wide = tall ? (a < 0.6 ? Math.min(0.59, a * 1.28) : Math.max(0.74, a * 0.987)) : Math.max(1.2, Math.min(2.1, 0.8 * a));
    const high = wide / a, top = tall ? 0.09 + high * 0.09 + Math.max(0, high - 0.8) * 0.27 : 0.115, y = top - high / 2, x = tall ? (a < 0.6 ? -0.116 : -0.135) : 0, far = tall ? 1.5 : 1.75;
    cam.position.set(x + (tall ? 0.1 : 0.2), -0.17, far); const n = 0.3, k = n / far, l = (x - wide / 2 - cam.position.x) * k, b = (y - high / 2 - cam.position.y) * k;
    cam.near = n; cam.far = 6; cam.rotation.set(0, 0, 0); cam.updateMatrixWorld(); cam.userData = { l, b, w: wide * k, h: high * k }; aimCam(0, 0);
    return { w, h };
  }
  function aimCam(jx, jy) { const { l, b, w, h } = cam.userData, dx = jx * w, dy = jy * h; cam.projectionMatrix.makePerspective(l + dx, l + w + dx, b + h + dy, b + dy, cam.near, cam.far); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
  const finest = () => ratio > 1.1 ? 1 : 0; let part = PARTS[1]; // on a plain screen there are few enough pixels to draw them all
  function size(r = Math.min(devicePixelRatio, MAX_RATIO)) {
    const { w, h } = frame_(); ratio = r; part = Math.min(part, PARTS[finest()]); if (!RT.main) part = PARTS[finest()]; const W2 = Math.max(2, Math.round(w * r)), H2 = Math.max(2, Math.round(h * r));
    if (canvas.width === W2 && canvas.height === H2 && RT.main) return;
    renderer.setPixelRatio(1); renderer.setSize(W2, H2, false); for (const t of Object.values(RT)) t.dispose();
    const q = [Math.ceil(W2 / 4), Math.ceil(H2 / 4)]; RT = { main: smooth(W2, H2), a: half(W2, H2), b: half(W2, H2), g1: half(...q), g2: half(...q) };
  }
  const smooth = (w, h) => new THREE.WebGLRenderTarget(w, h, { samples: 4 });
  function quick() { // a smaller picture for while things move
    const w = Math.round(canvas.width * part), h = Math.round(canvas.height * part); if (RT.quick?.width !== w || RT.quick.height !== h) { RT.quick?.dispose(); RT.quick = smooth(w, h); } return RT.quick;
  }
  const place = new THREE.Matrix4(), turnM = new THREE.Matrix4();
  function pose(k) { // between the last two steps
    all.forEach((o, i) => {
      const q = o.q.map((v, j) => o.old[j] + (v - o.old[j]) * k), R = SW.matrix(q), lean = Math.max(-0.075, Math.min(0.075, q[2] * HOOK_LEAN)), tip = q[0] * 0.5;
      const px = o.x + DROP * Math.sin(lean), py = DROP * (1 - Math.cos(lean)), pz = HOOK_Z - DROP * Math.sin(tip) * 0.6;
      mats[i].set(R[0], R[1], R[2], px, R[3], R[4], R[5], py, R[6], R[7], R[8], pz, 0, 0, 0, 1);
      place.makeTranslation(o.x, DROP, HOOK_Z).multiply(turnM.makeRotationZ(lean)).multiply(turnM.makeRotationX(tip * 0.6)).multiply(turnM.makeTranslation(0, -DROP, 0)); mats[8 + i].copy(place);
      if (keys[i] === document.activeElement) keys[i].style.transform = `rotate(${-q[2]}rad)`; // the keyboard frame goes with it
    });
  }
  function light() { // shadows, thrown light and the live picture of the wall
    renderer.setRenderTarget(sunRT); renderer.clear(); renderer.render(shadowScene, sunCam);
    skyRT.viewport.set(0, 0, SKYPX, SKYPX); renderer.setRenderTarget(skyRT); renderer.clear(); const T = SKYPX / 4;
    for (let i = 0; i < N_L; i++) { shadowCam.projectionMatrix.copy(lamps[i][0]); shadowCam.matrixWorldInverse.copy(lamps[i][1]); shadowCam.matrixWorldAutoUpdate = false; skyRT.viewport.set((i % 4) * T, Math.floor(i / 4) * T, T, T); renderer.setRenderTarget(skyRT); renderer.render(softScene, shadowCam); }
    renderer.setRenderTarget(glintRT); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(glintScene, shadowCam);
    draw(liveMat, liveRT);
  }
  function present(t) { blurU.uPick.value = 1; blurU.uT.value = t.texture; blurU.uD.value.set(0.011 * Math.min(1.6, main.clientHeight / main.clientWidth), 0); draw(blur, RT.g1); blurU.uPick.value = 0; blurU.uT.value = RT.g1.texture; blurU.uD.value.set(0, 0.011 * Math.max(1, main.clientWidth / main.clientHeight)); draw(blur, RT.g2); lastU.uT.value = t.texture; lastU.uGlow.value = RT.g2.texture; draw(finish, null); }
  function picture(t) { renderer.setRenderTarget(t); renderer.clear(); renderer.render(scene, cam); }
  function moving(k) { shot = 0; renderer.info.reset(); pose(k); lights(null); aimCam(0, 0); shared.uTurn.value = 0; uShift.value.set(0, 0); light(); picture(quick()); present(RT.quick); }
  function still(show = true) { // one more of the averaged pictures
    renderer.info.reset(); pose(1); lights(shot); aimCam((halton(shot, 2) - 0.5) * 1.1 / canvas.width, (halton(shot, 3) - 0.5) * 1.1 / canvas.height); shared.uTurn.value = shot * 2.39996; uShift.value.set(halton(shot, 13), halton(shot, 17)); light(); picture(RT.main);
    mixU.uT.value = RT.main.texture; mixU.uOld.value = RT.a.texture; mixU.uK.value = 1 / ++shot; draw(average, RT.b); [RT.a, RT.b] = [RT.b, RT.a]; if (show) present(RT.a);
  }

  size(); pose(1); lights(null);
  await renderer.compileAsync(scene, cam); if (lost) return;
  for (let i = 0; i < FIRST_LOOK; i++) { still(false); if (i % 4 === 3) await new Promise((r) => setTimeout(r)); if (lost) return; }
  present(RT.a);

  // ---------- running ----------
  let userPaused = false, paused = reduced.matches, shown = true, prev = 0, slow = 0, arrived = false;
  const now = () => performance.now() / 1000;
  const wake = () => { if (!raf && !lost && shown && !document.hidden) { prev = 0; raf = requestAnimationFrame(tick); } };
  function tick(ms) {
    raf = 0; if (lost || !shown || document.hidden) return;
    const t = now(), gap = prev ? t - prev : 0; prev = t;
    if (!paused && !SW.quiet(world) || (!paused && hand.busy(t))) {
      if (t - world.time > LONGEST || world.time > t) world.time = t - Math.min(LONGEST, Math.max(gap, SW.STEP));
      while (world.time < t) SW.step(world);
      judge(gap); moving(1 - Math.min(1, (world.time - t) / SW.STEP)); raf = requestAnimationFrame(tick); labels(); return;
    }
    if (shot === 0) { for (const o of all) o.old = o.q.slice(); labels(); }
    if (shot < AVERAGE) { if (shot === 1) part = PARTS[Math.max(finest(), PARTS.indexOf(part) - 1)]; still(); // after a rest, try a finer picture again
      raf = requestAnimationFrame(tick); }
  }
  function judge(gap) { if (!gap || gap > 0.25) return; slow += gap > 0.0225 ? 1 : -0.6; slow = Math.max(0, slow); if (slow > 14) { slow = 0; part = PARTS[Math.min(PARTS.length - 1, PARTS.indexOf(part) + 1)]; } }

  // ---------- the hand ----------
  const hand = { list: [], on: false, last: 0, auto: null,
    busy(t) { return (this.on && t - this.last < 0.12) || !!this.auto || !!world.held; },
    at(t) { // where it is at a moment, from the times of the events
      if (this.auto) { const { t0, x0, x1, v } = this.auto, x = x0 + v * (t - t0); if (x > x1) { this.auto = null; return null; } return x < x0 ? null : { x, y: middle(x), vx: v, vy: 0 }; }
      const l = this.list; if (!l.length || !this.on && !world.held) return null; const b = l.at(-1); if (l.length < 2 || t >= b.t + 0.03) return { x: b.x, y: b.y, vx: 0, vy: 0 };
      let i = l.length - 1; while (i > 1 && l[i - 1].t > t) i--; const a = l[i - 1], c = l[i], d = Math.max(0.004, c.t - a.t), k = Math.min(1, Math.max(0, (t - a.t) / d)); return { x: a.x + (c.x - a.x) * k, y: a.y + (c.y - a.y) * k, vx: (c.x - a.x) / d, vy: (c.y - a.y) / d }; },
    add(e, fresh) { const p = spot(e), t = e.timeStamp / 1000; if (fresh) this.list.length = 0; const l = this.list.at(-1); if (l && t - l.t < 0.001) Object.assign(l, p); else this.list.push({ ...p, t }); if (this.list.length > 24) this.list.shift(); this.on = true; this.last = t; return p; } };
  // height of an unseen hand that brushes along: across the middle of each thing
  const middle = (x) => { const i = Math.max(1, all.findIndex((o) => o.x > x)), a = all[i - 1], b = all[i], k = Math.min(1, Math.max(0, (x - a.x) / (b.x - a.x))); return (a.blob[1] * (1 - k) + b.blob[1] * k) * 0.85; };
  world.hand = (t) => { const p = hand.at(t); if (!p || !world.held) return p; const s = slope(p), z = world.held.z + 0.012; return { ...p, x: p.x + s[0] * z, y: p.y + s[1] * z }; }; // the same point of the picture, at the depth of what is held
  function spot(e) { const r = main.getBoundingClientRect(), { l, b, w, h } = cam.userData, u = (e.clientX - r.left) / r.width, v = 1 - (e.clientY - r.top) / r.height, k = (cam.position.z - HOOK_Z) / cam.near; return { x: cam.position.x + (l + u * w) * k, y: cam.position.y + (b + v * h) * k }; }
  const slope = (p) => [(cam.position.x - p.x) / (cam.position.z - HOOK_Z), (cam.position.y - p.y) / (cam.position.z - HOOK_Z)]; // how the line of sight leans
  const toScreen = (x, y, z) => { const { l, b, w, h } = cam.userData, k = cam.near / (cam.position.z - z); return [((x - cam.position.x) * k - l) / w * main.clientWidth, (1 - ((y - cam.position.y) * k - b) / h) * main.clientHeight]; };
  const pick = (p, room) => { let o = null, d = room; for (const q of all) { const [f] = SW.far(q, p.x, p.y, slope(p)); if (f < d) { d = f; o = q; } } return o; };
  let down = null;
  const grab = (o, p) => { const s = slope(p), [, z] = SW.far(o, p.x, p.y, s); world.held = { o, at: SW.unspin(o.R, [p.x + s[0] * z - o.x, Math.min(p.y + s[1] * z, -0.04), z]), z }; o.asleep = false; main.classList.add('held'); };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button || down) return; const p = hand.add(e, true), o = pick(p, e.pointerType === 'mouse' ? 0.006 : 0.016); down = { id: e.pointerId, o, p, x: e.clientX, y: e.clientY, t: e.timeStamp, moved: false, touch: e.pointerType !== 'mouse' };
    if (o && !down.touch) { e.preventDefault(); canvas.setPointerCapture(e.pointerId); if (!paused && Math.abs(o.w[2]) > 0.25) grab(o, p); } // a swinging thing is caught at once
  });
  canvas.addEventListener('pointermove', (e) => {
    const list = e.getCoalescedEvents?.() ?? []; let p; for (const q of list.length ? list : [e]) p = hand.add(q);
    if (down && down.id === e.pointerId) { if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > (down.touch ? 7 : 4)) { down.moved = true; if (down.o && !world.held) { grab(down.o, p); try { canvas.setPointerCapture(e.pointerId); } catch {} } } if (world.held && paused) pullStill(); }
    else if (e.pointerType === 'mouse') main.classList.toggle('over', !!pick(p, 0.006));
    if (!paused) wake();
  });
  const letGo = (e) => {
    if (down && down.id === e.pointerId) { const d = down; down = null; if (world.held) { world.held = null; main.classList.remove('held'); if (paused) { SW.rest(world); again(); } } else if (e.type === 'pointerup' && d.o && !d.moved && e.timeStamp - d.t < 600) tap(d.o, d.p); }
    if (e.pointerType !== 'mouse') { hand.on = false; hand.list.length = 0; } if (!paused) wake();
  };
  canvas.addEventListener('pointerup', letGo); canvas.addEventListener('pointercancel', letGo);
  canvas.addEventListener('pointerleave', () => { if (!down) { hand.on = false; hand.list.length = 0; main.classList.remove('over'); } });

  // ---------- held still: paused, or for people who asked for less movement ----------
  const again = () => { shot = 0; labels(); wake(); };
  function pullStill() { const p = world.hand(Infinity), { o, at } = world.held, t = Math.atan2(p.x - o.x, -Math.min(-0.02, p.y)) - Math.atan2(at[0], -at[1]); for (const q of all) q.q = [0, 0, 0]; o.q[2] = Math.max(-1.2, Math.min(1.2, t)); SW.makeRoom(world, o); again(); }
  const moved = () => all.some((o) => Math.abs(o.q[2]) > 0.012);
  function freezeAfter(act, s) { SW.rest(world); act(); for (let i = 0; i < s / SW.STEP; i++) SW.step(world); hand.auto = null; for (const o of all) { o.w = [0, 0, 0]; o.old = o.q.slice(); } again(); }
  function brush() {
    const xs = visible().map((o) => o.x), x0 = Math.min(...xs) - 0.09, x1 = Math.max(...xs) + 0.09, v = 1.15; world.held = null;
    if (paused) { if (moved()) { SW.rest(world); again(); return say('Everything hangs still.'); } freezeAfter(() => { hand.auto = { t0: world.time, x0, x1, v }; }, (x1 - x0) / v * 0.86); return say('Caught in the middle of a swing.'); }
    hand.auto = { t0: now(), x0, x1, v }; world.time = Math.min(world.time, now()); wake();
  }
  function tap(o, p) { if (paused) { if (moved()) { SW.rest(world); again(); } else freezeAfter(() => SW.knock(world, o, p.x, p.y), 0.24); return; } if (SW.quiet(world)) world.time = now(); SW.knock(world, o, p.x, p.y); wake(); }

  // ---------- buttons, and one hidden button per thing for the keyboard ----------
  const text = (n, s) => { if (n.textContent !== s) n.textContent = s; }, say = (s) => text($('say'), s);
  function labels() { const still = paused && moved(); text($('pause'), paused ? 'Play' : 'Pause'); text($('brush'), still ? 'Let them hang still' : 'Brush along the row'); if (!lost) text($('line'), paused ? 'Held still. Pull one aside, tap one, or press Play.' : 'Brush along the row, pull one aside and let go, or tap one.'); }
  all.forEach((o, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'thing'; b.setAttribute('aria-label', `Knock the ${o.name}`); b.addEventListener('click', () => tap(o, { x: o.x + (i % 2 ? 0.02 : -0.02), y: -0.22 }));
    b.addEventListener('keydown', (e) => { const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (!d) return; e.preventDefault(); tap(o, { x: o.x + d * 0.02, y: -0.22 }); }); $('keys').append(b); keys.push(b); });
  const visible = () => all.filter((o) => { const [x] = toScreen(o.x, -0.2, HOOK_Z); return x > 14 && x < main.clientWidth - 14; });
  function lay() { const v = visible(); all.forEach((o, i) => { const b = keys[i]; b.hidden = !v.includes(o); let x0 = 1e9, x1 = -1e9, y1 = -1e9; for (const f of o.solid) for (const p of [f.a, f.b]) { const l = toScreen(o.x + p[0] - f.r, p[1] - f.r, HOOK_Z), r = toScreen(o.x + p[0] + f.r, p[1] - f.r, HOOK_Z); x0 = Math.min(x0, l[0]); x1 = Math.max(x1, r[0]); y1 = Math.max(y1, l[1]); } const y0 = toScreen(0, DROP + 0.012, HOOK_Z)[1], w = Math.max(44, x1 - x0 + 12); b.style.cssText = `left:${(x0 + x1 - w) / 2}px;top:${y0}px;width:${w}px;height:${y1 - y0 + 8}px;transform-origin:50% ${toScreen(0, 0, HOOK_Z)[1] - y0}px`; }); }
  $('brush').addEventListener('click', brush);
  $('pause').addEventListener('click', () => { paused = userPaused = !paused; if (paused) { world.held = null; hand.auto = null; } else { world.time = now(); for (const o of all) o.asleep = false; } say(paused ? 'Paused.' : 'Playing.'); again(); });
  reduced.addEventListener('change', () => { const was = paused; paused = reduced.matches || userPaused; if (reduced.matches && !was) SW.rest(world); world.time = now(); if (!paused) for (const o of all) o.asleep = false; again(); });
  document.addEventListener('visibilitychange', wake);
  new IntersectionObserver(([e]) => { shown = e.isIntersecting; if (shown) wake(); }).observe(main);
  let later = 0; new ResizeObserver(() => { clearTimeout(later); later = setTimeout(() => { if (lost) return; size(); lay(); shot = 0; wake(); }, 60); }).observe(main);

  lay(); labels(); $('controls').hidden = false; main.classList.remove('waiting'); main.classList.add('ready');
  setTimeout(() => { if (!paused && !arrived && SW.quiet(world)) { world.time = now(); SW.draught(world); wake(); } arrived = true; }, DRAUGHT_AFTER * 1000);
  window.__scene = { world, SW, hand, stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio, part, shot, running: !!raf }), size: () => size(), toScreen, moving, shared, shotNow: (n = AVERAGE) => { shot = 0; for (let i = 0; i < n; i++) still(false); present(RT.a); } };
  wake();
}
