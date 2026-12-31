import * as THREE from 'three';
import { build, simple, distances, distance, GRID, TURNS } from './shapes.js';
import * as MV from './move.js';
import * as LOOK from './look.js';

// ---------- numbers to tune ----------
const START = 1;                                        // where it opens: 1 apart, 0 screwed together
const AVERAGE = 64, FIRST_LOOK = 16, HUSH = 12, MELT = 0.5;       // pictures averaged once it is at rest, before it is first shown, before it begins to take over from the moving picture, and how long that takes, s
const MAX_RATIO = 1.5, LONGEST = 0.1;
const PARTS = [1, 0.86, 0.74, 0.62, 0.5, 0.4];          // share of the picture's width that is drawn while it moves: less on a slow machine
const EXPOSURE = 3, FILL = 0.22;                          // brightness; and how much the dim room gives back
const GRIP = 1.15, LIFT = 0.25, LIFT_MAX = 330;         // in the thread the front of the pot goes this much further than the hand; a drag this wide (share of the picture, at most so many pixels) lifts it all the way
const KEY = 0.04, TURN_PX = 0.0085, ROUND = Math.PI / 4;     // one arrow key; radians per pixel when looking round; one press of the button

const $ = (id) => document.getElementById(id);
const main = $('scene'), canvas = $('c'), slider = $('apart'), reduced = matchMedia('(prefers-reduced-motion: reduce)');
const halton = (i, b) => { let f = 1, r = 0; for (i++; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
const { max, min, abs, PI, sin, cos, hypot } = Math, mix = (a, b, t) => a + (b - a) * t;
const CANNOT = 'This browser cannot draw the moving picture. This is a still picture of it.';
try { await start(); } catch (e) { console.warn(e); goFlat(CANNOT); }

function grain() { // a small block of unevenness that repeats, with its slopes
  const N = 64, C = 32, cells = new Float32Array(C ** 3), wrap = (v, n) => ((v % n) + n) % n, ease = (t) => t * t * (3 - 2 * t); let r = 7; for (let i = 0; i < cells.length; i++) { r = r * 16807 % 2147483647; cells[i] = r / 2147483647; }
  const val = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = ease(x - X), v = ease(y - Y), w = ease(z - Z), g = (a, b, c) => cells[wrap(X + a, C) + C * (wrap(Y + b, C) + C * wrap(Z + c, C))]; return mix(mix(mix(g(0, 0, 0), g(1, 0, 0), u), mix(g(0, 1, 0), g(1, 1, 0), u), v), mix(mix(g(0, 0, 1), g(1, 0, 1), u), mix(g(0, 1, 1), g(1, 1, 1), u), v), w); };
  const V = new Float32Array(N ** 3), a = new Uint8Array(N ** 3 * 4), at = (x, y, z) => wrap(x, N) + N * (wrap(y, N) + N * wrap(z, N)); let i = 0;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) V[i++] = val(x / 2, y / 2, z / 2);
  i = 0; for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = i++ * 4; a[o] = 127.5 + 127.5 * (V[at(x + 1, y, z)] - V[at(x - 1, y, z)]); a[o + 1] = 127.5 + 127.5 * (V[at(x, y + 1, z)] - V[at(x, y - 1, z)]); a[o + 2] = 127.5 + 127.5 * (V[at(x, y, z + 1)] - V[at(x, y, z - 1)]); a[o + 3] = V[at(x, y, z)] * 255; }
  const t = new THREE.Data3DTexture(a, N, N, N); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

async function start() {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return goFlat(CANNOT);
  const phone = min(innerWidth, innerHeight) < 600;
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false });
  renderer.autoClear = false; renderer.info.autoReset = false; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  let lost = false, raf = 0;
  canvas.addEventListener('webglcontextlost', () => { lost = true; cancelAnimationFrame(raf); goFlat('The moving picture stopped. This is a still picture of it. Reload the page to try again.'); });

  // ---------- the parts, as one shape ----------
  function join(set) {
    const pieces = set.flatMap((b, i) => b.map((p) => [p, i])), nv = pieces.reduce((s, [p]) => s + p.pos.length / 3, 0), A = (k) => new Float32Array(nv * k), pos = A(3), nor = A(3), tan = A(3), idA = A(1), matA = A(1), idx = []; let at = 0;
    for (const [p, id] of pieces) { for (let i = 0; i < p.pos.length; i++) pos[at * 3 + i] = p.pos[i] / 1000; nor.set(p.nor, at * 3); tan.set(p.tan, at * 3); idA.fill(id, at, at + p.pos.length / 3); matA.set(p.mat, at); for (const i of p.idx) idx.push(i + at); at += p.pos.length / 3; }
    const geo = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['aTan', tan, 3], ['aId', idA, 1], ['aMat', matA, 1]]) geo.setAttribute(k, new THREE.BufferAttribute(a, n)); geo.setIndex(idx); return geo;
  }
  const geo = join(build()), rough = join(simple(build, 6));

  // ---------- pictures kept on the graphics chip ----------
  const HF = THREE.HalfFloatType, half = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: HF, depthBuffer: false, ...o }), mips = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter };
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); quad.frustumCulled = false;
  const quadScene = new THREE.Scene().add(quad), quadCam = new THREE.Camera(), flat = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
  const pass = (fragmentShader, uniforms = {}) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: flat, fragmentShader });
  const draw = (m, t, face, level) => { quad.material = m; renderer.setRenderTarget(t, face, level); renderer.render(quadScene, quadCam); };

  const TB = LOOK.TABLE, ratioT = (TB.z1 - TB.z0) / (TB.x1 - TB.x0), SK = phone ? 2048 : 4096;
  const woodRT = new THREE.WebGLRenderTarget(SK, Math.round(SK * ratioT), { type: HF, depthBuffer: false, ...mips }); woodRT.texture.anisotropy = 8;
  { const m = pass(LOOK.tableSkin); draw(m, woodRT); m.dispose(); }
  const roomRT = new THREE.WebGLCubeRenderTarget(LOOK.CUBE, { type: HF, depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  roomRT.texture.mipmaps = Array.from({ length: LOOK.LEVELS }, () => ({}));
  { const u = { uFace: { value: 0 }, uW: { value: 0 } }, m = pass(LOOK.roomCube, u); for (let l = 0; l < LOOK.LEVELS; l++) for (let f = 0; f < 6; f++) { u.uFace.value = f; u.uW.value = LOOK.LODW * 2 ** l; roomRT.viewport.set(0, 0, LOOK.CUBE >> l, LOOK.CUBE >> l); draw(m, roomRT, f, l); } m.dispose(); renderer.setRenderTarget(null); }
  const far = distances(), farH = new Uint16Array(far.length); for (let i = 0; i < far.length; i++) farH[i] = THREE.DataUtils.toHalfFloat(max(-99, min(99, far[i])));
  const dist = new THREE.DataArrayTexture(farH, GRID.w, GRID.h, GRID.layers); dist.type = HF; dist.format = THREE.RGBAFormat; dist.minFilter = dist.magFilter = THREE.LinearFilter; dist.needsUpdate = true;
  const N_L = LOOK.COUNT, T = phone ? 256 : 384, SKY = T * LOOK.TILES, skyDepth = new THREE.DepthTexture(SKY, SKY, THREE.UnsignedIntType); skyDepth.compareFunction = THREE.LessEqualCompare; skyDepth.minFilter = skyDepth.magFilter = THREE.LinearFilter;
  const skyRT = new THREE.WebGLRenderTarget(SKY, SKY, { type: HF, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: skyDepth });
  const LW = 512, liveRT = half(LW, Math.round(LW * ratioT), { count: 2, ...mips }); liveRT.textures[1].generateMipmaps = false; liveRT.textures[1].minFilter = THREE.LinearFilter;

  // ---------- light ----------
  const mats = Array.from({ length: 6 }, () => new THREE.Matrix4()), W4 = () => Array.from({ length: N_L }, () => new THREE.Vector4()), WI = LOOK.WIN;
  const shared = { uMat: { value: mats }, uL: { value: W4() }, uLN: { value: W4() }, uLC: { value: W4() }, uLM: { value: Array.from({ length: N_L }, () => new THREE.Matrix4()) }, uSky: { value: skyDepth }, uSkyRaw: { value: skyRT.texture }, uTurn: { value: 0 }, uShut: { value: 0 }, uRoom: { value: roomRT.texture }, uWood: { value: woodRT.texture }, uLive: { value: liveRT.textures[0] }, uSkyTable: { value: liveRT.textures[1] }, uDist: { value: dist }, uGrain3: { value: grain() }, uExposure: { value: EXPOSURE },
    uBound: { value: [[0.0435, 0, 0.0712], [0.0328, 0.0088, 0.072], [0.0327, 0.0716, 0.076], [0.0287, 0.0756, 0.0778], [0.0445, 0.059, 0.1382], [0.0448, 0.1364, 0.1602], [0.083, 0.078, 0.1376]].map((v) => new THREE.Vector4(...v, 0)) } };
  const corners = []; for (const x of [-0.095, 0.095]) for (const y of [0, 0.335]) for (const z of [-0.095, 0.115]) corners.push(new THREE.Vector3(x, y, z));   // the box everything moves in
  const lamp = new THREE.PerspectiveCamera(), aim = new THREE.Vector3(0, 0.15, 0.01), lamps = []; lamp.near = 0.35; lamp.far = 3.6;
  const fit = (cam) => { cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); let l = 1e9, r = -1e9, b = 1e9, t = -1e9; const p = new THREE.Vector3(); for (const c of corners) { p.copy(c).applyMatrix4(cam.matrixWorldInverse); const k = cam.near / max(0.05, -p.z); l = min(l, p.x * k); r = max(r, p.x * k); b = min(b, p.y * k); t = max(t, p.y * k); } const mx = (r - l) * 0.03, my = (t - b) * 0.03; cam.projectionMatrix.makePerspective(l - mx, r + mx, t + my, b - my, cam.near, cam.far); };
  const spots = [ // places in the room that give light back: where, which way, how large, what colour
    [[-0.4, 1.6, 0.1], [0, -1, 0], 1.6, [0.45, 0.41, 0.34]], [[0.7, 1.6, 0.9], [0, -1, 0], 3, [0.2, 0.18, 0.15]], [[1.7, 0.75, 0.2], [-1, 0, 0], 2.6, [0.2, 0.16, 0.115]], [[1.7, 0.6, 1.4], [-1, 0, 0], 2.4, [0.12, 0.09, 0.065]],
    [[0.85, 0.35, 2.4], [0, 0, -1], 0.85, [1.3, 1, 0.62]], [[0.1, 0.6, 2.4], [0, 0, -1], 3.4, [0.1, 0.08, 0.06]], [[-0.35, 0.75, -0.95], [0, 0, 1], 1.7, [0.36, 0.29, 0.2]], [[0.6, 0.7, -0.95], [0, 0, 1], 1.7, [0.2, 0.16, 0.11]], [[0.1, 0.12, -0.95], [0, 0, 1], 0.9, [0.08, 0.02, 0.016]]];
  const sill = max(WI.y0, 0.03);   // the window goes on below the table top; from there no light reaches the table
  function lights(n) { // n: which of the averaged pictures; nothing for a moving one
    const j = n != null; for (let i = 0; i < N_L; i++) {
      const p = shared.uL.value[i], d = shared.uLN.value[i], c = shared.uLC.value[i], q = lamp.position;
      if (i < LOOK.WINDOWS) { const u = (i % 4 + (j ? halton(n, 2 + (i % 3)) : 0.5)) / 4, v = ((i >> 2) + (j ? halton(n, 5 + 2 * (i % 2)) : 0.5)) / 4; q.set(WI.x, mix(sill, WI.y1, v), mix(WI.z0, WI.z1, u)); d.set(1, 0, 0, 0); const k = (WI.y1 - sill) * (WI.z1 - WI.z0) * 0.86 / LOOK.WINDOWS, low = min(1, max(0, (WI.roof + 0.09 - q.y) / 0.18)); c.set(mix(8.2, 1.5, low) * k, mix(8.7, 1.5, low) * k, mix(9.4, 1.45, low) * k, 0); }
      else { const [o, m, big, col] = spots[i - LOOK.WINDOWS], e = Math.sqrt(big) * 0.8 * (j ? 1 : 0), u = (halton(n ?? 0, 2 + (i % 2)) - 0.5) * e, v = (halton(n ?? 0, 5) - 0.5) * e; q.set(...o); d.set(...m, 0); if (m[0]) { q.y += u * 0.6; q.z += v; } else if (m[1]) { q.x += u; q.z += v; } else { q.x += u; q.y += v * 0.6; } c.set(col[0] * big * FILL, col[1] * big * FILL, col[2] * big * FILL, 0); }
      p.set(q.x, q.y, q.z, 1); lamp.up.set(0, abs(d.y) > 0.5 ? 0 : 1, abs(d.y) > 0.5 ? 1 : 0); lamp.lookAt(aim); fit(lamp); d.w = lamp.projectionMatrix.elements[0] / 2; c.w = lamp.projectionMatrix.elements[5] / 2; shared.uLM.value[i].multiplyMatrices(lamp.projectionMatrix, lamp.matrixWorldInverse); lamps[i] = [lamp.projectionMatrix.clone(), lamp.matrixWorldInverse.clone()];
    }
  }

  const mat3 = (vertexShader, fragmentShader, more = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: shared, vertexShader, fragmentShader, ...more });
  const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o; };
  const depthMat = mat3(LOOK.depthVert, LOOK.depthFrag, { side: THREE.DoubleSide }), liveMat = mat3('out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', LOOK.tableLive, { depthTest: false, depthWrite: false });
  const softScene = new THREE.Scene().add(mesh(rough, depthMat)), scene = new THREE.Scene(), table = mesh(new THREE.PlaneGeometry(TB.x1 - TB.x0, TB.z1 - TB.z0), mat3(LOOK.placeVert, LOOK.tableFrag)), wall = mesh(new THREE.PlaneGeometry(8, 6), mat3(LOOK.placeVert, LOOK.wallFrag));
  table.rotation.x = -PI / 2; table.position.set((TB.x0 + TB.x1) / 2, 0, (TB.z0 + TB.z1) / 2); wall.position.set(0, 0.5, LOOK.BOX.z0); const parts = mesh(geo, mat3(LOOK.partVert, LOOK.partFrag, { side: THREE.DoubleSide, depthFunc: THREE.EqualDepth, depthWrite: false })), first = mesh(geo, mat3(LOOK.depthVert, LOOK.depthFrag, { side: THREE.DoubleSide, colorWrite: false }));
  first.renderOrder = -1; const front = mesh(new THREE.PlaneGeometry(3, 0.8), mat3(LOOK.placeVert, LOOK.frontFrag)); front.position.set(0, -0.4, TB.z1); scene.add(first, parts, table, wall, front);   // what hides what comes first, so that nothing hidden is lit
  const shadowCam = new THREE.Camera(); shadowCam.matrixWorldAutoUpdate = false;

  // ---------- drawing ----------
  const cam = new THREE.PerspectiveCamera(); let RT = {}, ratio = 1, perMm = 1, part = PARTS[1], shot = 0, now_ = null;
  const blurU = { uT: { value: null }, uD: { value: new THREE.Vector2() }, uPick: { value: 0 } }, blur = pass('varying vec2 vUv; uniform sampler2D uT; uniform vec2 uD; uniform float uPick; void main(){ vec3 s=vec3(0); float w=0.; for(int i=-7;i<8;i++){ float f=float(i)/7., k=exp(-f*f*3.5); vec4 c=texture2D(uT,vUv+uD*f); s+=k*(uPick>.5?c.rgb*c.a:c.rgb); w+=k; } gl_FragColor=vec4(s/w,1.); }', blurU);
  const mixU = { uT: { value: null }, uOld: { value: null }, uK: { value: 1 } }, average = pass('varying vec2 vUv; uniform sampler2D uT,uOld; uniform float uK; void main(){ gl_FragColor=mix(texture2D(uOld,vUv),texture2D(uT,vUv),uK); }', mixU);
  const lastU = { uT: { value: null }, uGlow: { value: null }, uGrain: { value: 0.012 } }, finish = pass(LOOK.last, lastU);

  function look(open, lid) { // where the visitor stands: near the closed pot, a step back when it is apart. Upright screens keep the lower part free for the words
    const w = main.clientWidth, h = main.clientHeight, a = w / h, tall = a < 1; let high, low, at;
    if (tall) { const words = min(0.44, max(0.3, 268 / h)); high = max((mix(0.225, 0.345, open) + 0.06 * lid) / (1 - words - 0.035), mix(0.2, 0.215, open) / a); low = -high * words - 0.012; at = 0.5; }
    else { high = mix(0.27, 0.4, open) + 0.085 * lid; low = mix(-0.062, -0.06, open); at = a < 1.25 ? 0.64 : 0.57; }
    const far = mix(0.84, 1.02, open), n = 0.2, k = n / far, wide = high * a; cam.position.set(-0.03, mix(0.235, 0.29, open), far); cam.near = n; cam.far = 5; cam.rotation.set(0, 0, 0); cam.updateMatrixWorld();
    cam.userData = { l: (-at * wide - cam.position.x) * k, b: (low - cam.position.y) * k, w: wide * k, h: high * k };
  }
  function aimCam(jx, jy) { const { l, b, w, h } = cam.userData, dx = jx * w, dy = jy * h; cam.projectionMatrix.makePerspective(l + dx, l + w + dx, b + h + dy, b + dy, cam.near, cam.far); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
  const finest = () => ratio > 1.1 ? 1 : 0;
  function size() {
    const w = main.clientWidth, h = main.clientHeight; ratio = min(devicePixelRatio, MAX_RATIO); part = RT.main ? min(part, PARTS[finest()]) : PARTS[finest()]; scale(); const W2 = max(2, Math.round(w * ratio)), H2 = max(2, Math.round(h * ratio)); if (canvas.width === W2 && canvas.height === H2 && RT.main) return;
    renderer.setPixelRatio(1); renderer.setSize(W2, H2, false); for (const t of Object.values(RT)) t.dispose(); const q = [Math.ceil(W2 / 4), Math.ceil(H2 / 4)]; RT = { main: smooth(W2, H2), a: half(W2, H2), b: half(W2, H2), g1: half(...q), g2: half(...q) };
  }
  const scale = () => { look(0, 0); const { w: W } = cam.userData; perMm = cam.near / (cam.position.z - 0.04) / W * main.clientWidth / 1000; };   // how large a millimetre at the front of the shut pot is
  const smooth = (w, h) => new THREE.WebGLRenderTarget(w, h, { samples: 4 });
  function quick() { const w = Math.round(canvas.width * part), h = Math.round(canvas.height * part); if (RT.quick?.width !== w || RT.quick.height !== h) { RT.quick?.dispose(); RT.quick = smooth(w, h); } return RT.quick; }
  function pose(k) { // between the last two steps
    const s = MV.blend(w, k); now_ = MV.places(s); now_.forEach(({ R, t }, i) => mats[i].set(R[0], R[1], R[2], t[0] / 1000, R[3], R[4], R[5], t[1] / 1000, R[6], R[7], R[8], t[2] / 1000, 0, 0, 0, 1)); shared.uShut.value = s[2] < 0.3 ? 1 : 0; look(min(1, s[2] / MV.APART.pot), s[15] / 1.6); aimCam(0, 0);
  }
  function light() { // the shadows, and the table with the light that is on it now
    skyRT.viewport.set(0, 0, SKY, SKY); renderer.setClearColor(0xffffff, 1); renderer.setRenderTarget(skyRT); renderer.clear();
    for (let i = 0; i < N_L; i++) { shadowCam.projectionMatrix.copy(lamps[i][0]); shadowCam.matrixWorldInverse.copy(lamps[i][1]); skyRT.viewport.set((i % LOOK.TILES) * T, Math.floor(i / LOOK.TILES) * T, T, T); renderer.setRenderTarget(skyRT); renderer.render(softScene, shadowCam); }
    draw(liveMat, liveRT);
  }
  function present(t) { blurU.uPick.value = 1; blurU.uT.value = t.texture; blurU.uD.value.set(0.011 * min(1.6, main.clientHeight / main.clientWidth), 0); draw(blur, RT.g1); blurU.uPick.value = 0; blurU.uT.value = RT.g1.texture; blurU.uD.value.set(0, 0.011 * max(1, main.clientWidth / main.clientHeight)); draw(blur, RT.g2); lastU.uT.value = t.texture; lastU.uGlow.value = RT.g2.texture; draw(finish, null); }
  function picture(t) { renderer.setRenderTarget(t); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, cam); }
  let lit = false; // the lamps only stand still while it moves
  function moving(k) { shot = 0; renderer.info.reset(); pose(k); if (!lit) { lights(null); lit = true; } shared.uTurn.value = 0; light(); picture(quick()); present(RT.quick); melt = null; }
  let melt = null, done = 1;   // when the average began to show through the last moving picture, and how much of it is there
  function still(show = true) { // one more of the averaged pictures; the same light as the moving one, only the lamps and the edges shift
    renderer.info.reset(); pose(1); lights(shot); lit = false; aimCam((halton(shot, 2) - 0.5) * 1.1 / canvas.width, (halton(shot, 3) - 0.5) * 1.1 / canvas.height); shared.uTurn.value = shot * 2.39996; light(); picture(RT.main);
    mixU.uT.value = RT.main.texture; mixU.uOld.value = RT.a.texture; mixU.uK.value = 1 / ++shot; draw(average, RT.b); [RT.a, RT.b] = [RT.b, RT.a]; if (show) reveal();
  }
  function reveal() { // the average comes up through the last moving picture, once it holds enough
    if (shot < HUSH) { done = 0; return; } melt ??= now(); const k = reduced.matches || !RT.quick ? 1 : min(1, (now() - melt) / MELT); done = k; if (k === 1) return present(RT.a);
    mixU.uT.value = RT.a.texture; mixU.uOld.value = RT.quick.texture; mixU.uK.value = k * k * (3 - 2 * k); draw(average, RT.b); present(RT.b);
  }

  const w = MV.world(START);
  size(); pose(1); lights(null);
  await renderer.compileAsync(scene, cam); if (lost) return;
  for (let i = 0; i < FIRST_LOOK; i++) { still(false); if (i % 4 === 3) await new Promise((r) => setTimeout(r)); if (lost) return; }
  present(RT.a);

  // ---------- running ----------
  let shown = true, prev = 0, slow = 0; const now = () => performance.now() / 1000;
  const wake = () => { if (!raf && !lost && shown && !document.hidden) { prev = 0; raf = requestAnimationFrame(tick); } };
  const again = () => { shot = 0; wake(); };
  function go() { if (reduced.matches) { MV.settle(w); w.hand = null; again(); } else { if (MV.quiet(w) && !raf || w.time < now() - LONGEST) w.time = now(); shot = 0; wake(); } }
  function tick() {
    raf = 0; if (lost || !shown || document.hidden) return; const t = now(), gap = prev ? t - prev : 0; prev = t;
    if (!reduced.matches && (hand.id != null || !MV.quiet(w))) {
      if (t - w.time > LONGEST || w.time > t + 0.02) w.time = t - min(LONGEST, max(gap, MV.STEP));
      while (w.time < t) { hand.lead(w.time); MV.step(w); }
      if (MV.quiet(w) && hand.id != null) { if (shot < AVERAGE) still(); else if (done < 1) reveal(); labels(); raf = requestAnimationFrame(tick); return; }   // held, but not moved
      judge(gap); moving(1 - min(1, (w.time - t) / MV.STEP)); labels(); raf = requestAnimationFrame(tick); return;
    }
    if (w.auto) { w.hand = null; w.auto = false; } if (shot === 0) { w.old = MV.state(w); moving(1); labels(); }
    if (shot < AVERAGE) { if (shot === 1) part = PARTS[max(finest(), PARTS.indexOf(part) - 1)]; still(); raf = requestAnimationFrame(tick); }   // after a rest, try a finer picture again
    else if (done < 1) { reveal(); raf = requestAnimationFrame(tick); }
  }
  function judge(gap) { if (!gap || gap > 0.25) return; slow += gap > 0.0225 ? 1 : -0.6; slow = max(0, slow); if (slow > 10) { slow = 0; part = PARTS[min(PARTS.length - 1, PARTS.indexOf(part) + 1)]; } }

  // ---------- the hand ----------
  const thread = () => 2 * PI * TURNS * 40 * perMm / GRIP, lift = () => max(130, min(main.clientWidth * LIFT, LIFT_MAX));   // pixels for each half of the way: 40 mm is how far the front of the upper pot is from the axis
  const along = (u) => u < MV.FREE ? u / MV.FREE * thread() : thread() + (u - MV.FREE) / (1 - MV.FREE) * lift(), reached = (x) => x < thread() ? x / thread() * MV.FREE : MV.FREE + (x - thread()) / lift() * (1 - MV.FREE);
  const hand = { id: null, list: [], from: 0, x0: 0, round: false,
    at(t) { const l = this.list; if (!l.length) return this.x0; let i = l.length - 1; while (i > 0 && l[i - 1].t > t) i--; if (!i || t >= l[i].t) return l[i].x; const a = l[i - 1], b = l[i]; return a.x + (b.x - a.x) * min(1, max(0, (t - a.t) / max(0.001, b.t - a.t))); },   // where it was at that moment, from the times of the events
    lead(t) { if (this.id == null || !this.on) return; const d = this.at(t) - this.x0; if (this.round) w.yawTo = this.from + d * TURN_PX; else w.hand = min(1.02, max(-0.02, reached(this.from + d))); } };
  // which part lies under a point: the line of sight is followed through the same shapes the light uses
  const SUB = [['valve', 0, (p) => p[0] > 36 && abs(p[2]) < 9 && p[1] > 30 && p[1] < 47], ['chamber', 0], ['funnel', 1], ['ring', 2], ['plate', 3], ['handle', 4, (p) => p[0] > 47], ['pot', 4], ['lid', 5]];
  function pick(e, room) {
    const r = canvas.getBoundingClientRect(), { l, b, w: W, h: H } = cam.userData, d = [l + (e.clientX - r.left) / r.width * W, b + (1 - (e.clientY - r.top) / r.height) * H, -cam.near], n = hypot(...d), dir = d.map((v) => v / n), o = cam.position.toArray().map((v) => v * 1000); let best = null, bt = 1e9;
    now_.forEach(({ R, t }, i) => { const q = o.map((v, k) => v - t[k]), A = [0, 1, 2].map((j) => R[j] * q[0] + R[3 + j] * q[1] + R[6 + j] * q[2]), D = [0, 1, 2].map((j) => R[j] * dir[0] + R[3 + j] * dir[1] + R[6 + j] * dir[2]);
      for (let s = 700, k = 0; s < 1250 && k < 90; k++) { const p = A.map((v, j) => v + D[j] * s); let m = distance(i, ...p); if (i === 4) { const u = max(0, min(1, (124 - p[1]) / 42)), y = p[1] > 124; m = min(m, y ? hypot(max(0, abs(p[0] - 63) - 15), max(0, abs(p[1] - 131.8) - 5.4), max(0, abs(p[2]) - 8.6)) : hypot(max(0, abs(p[0] - 77.4 + 2.8 * u) - 5.1), max(0, 81 - p[1]), max(0, abs(p[2]) - 8.4))); } if (i === 0 && p[0] > 36) m = min(m, hypot(max(0, abs(p[0] - 42) - 4), max(0, hypot(p[1] - 38.8, p[2]) - 5))); if (m < room) { if (s < bt) { bt = s; best = SUB.find(([, b, f]) => b === i && (!f || f(p)))[0]; } break; } s += max(m * 0.9, 0.5); } });
    return best;
  }
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { if (e.button || down) return; const mouse = e.pointerType === 'mouse', p = pick(e, 0.4) ?? pick(e, mouse ? 1.5 : 6); down = { id: e.pointerId, p, x: e.clientX, y: e.clientY, t: e.timeStamp }; w.auto = false;
    if (mouse) { e.preventDefault(); canvas.setPointerCapture(e.pointerId); } if (w.v || w.yv) { w.hand = null; if (w.yawTo == null && w.yv) w.yv = 0; w.v = 0; } });   // a hand laid on it stops it
  canvas.addEventListener('pointermove', (e) => {
    if (down?.id === e.pointerId) {
      const slack = e.pointerType === 'mouse' ? 3 : 8; if (hand.id == null && abs(e.clientX - down.x) > slack) { hand.id = e.pointerId; hand.on = true; hand.round = !down.p && w.u > 0.85; hand.x0 = down.x + Math.sign(e.clientX - down.x) * slack; hand.list = [{ x: hand.x0, t: down.t / 1000 }]; hand.from = hand.round ? w.yaw : along(w.u); w.firm = 1; w.pace = MV.PACE.drag; w.yawK = 30; if (!hand.round && w.chosen) choose(null); try { canvas.setPointerCapture(e.pointerId); } catch {} main.classList.add('held'); if (!reduced.matches) go(); }
      if (hand.id === e.pointerId) { for (const q of e.getCoalescedEvents?.() ?? [e]) hand.list.push({ x: q.clientX, t: q.timeStamp / 1000 }); if (!hand.list.length || hand.list.at(-1).x !== e.clientX) hand.list.push({ x: e.clientX, t: e.timeStamp / 1000 }); if (hand.list.length > 40) hand.list.splice(0, 20); if (reduced.matches) { hand.lead(Infinity); go(); } else wake(); }
    } else if (e.pointerType === 'mouse' && !down) { const p = pick(e, 1.5); main.dataset.over = p ? 'part' : w.u > 0.85 ? 'round' : ''; }
  });
  const letGo = (e) => { if (down?.id !== e.pointerId) return; const d = down; down = null; main.classList.remove('held');
    if (hand.id === e.pointerId) { if (!hand.round && !reduced.matches) { hand.lead(Infinity); w.auto = abs(w.hand - w.u) > 0.06; } hand.id = null; if (!w.auto) w.hand = null; w.yawTo = null; labels(); wake(); return; }   // a pull faster than the thread allows: the pot still catches up with where the hand went
    if (e.type === 'pointerup' && e.timeStamp - d.t < 700 && hypot(e.clientX - d.x, e.clientY - d.y) < 10) choose(d.p === w.chosen ? null : d.p); wake(); };
  canvas.addEventListener('pointerup', letGo); canvas.addEventListener('pointercancel', letGo);

  // ---------- slider, keys, parts ----------
  const names = Object.keys(MV.FORWARD), keys = {}, text = (n, s) => { if (n.textContent !== s) n.textContent = s; };
  const reach = (u) => { w.hand = min(1, max(0, u)); w.firm = 3; w.pace = MV.PACE.slide; w.auto = true; if (w.hand < 0.9 && w.chosen) choose(null); go(); labels(); };
  slider.addEventListener('input', () => reach(+slider.value / 100));
  main.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d && !e.altKey && !e.ctrlKey && !e.metaKey && (e.target === slider || /Right|Left/.test(e.key))) { e.preventDefault(); reach((w.auto ? w.hand : w.u) + d * KEY); } else if (e.key === 'Escape' && w.chosen) choose(null); });
  $('round').addEventListener('click', () => { w.yawK = 11; w.yawTo = (w.yawTo ?? w.yaw) + ROUND; go(); });
  function choose(n) { if (w.chosen === n) return; w.chosen = n; const turn = MV.inView(w, n); if (turn != null) { w.yawK = 11; w.yawTo = turn; } for (const k of names) keys[k].setAttribute('aria-pressed', k === n); const li = n && document.querySelector(`[data-part="${n}"]`); $('told').hidden = !n; $('line').hidden = !!n; if (li) { text($('name'), li.querySelector('dt').textContent); text($('about'), li.querySelector('dd').textContent); } go(); }
  for (const n of names) { const b = document.createElement('button'), li = document.querySelector(`[data-part="${n}"]`); b.type = 'button'; b.className = 'part'; b.setAttribute('aria-label', li.querySelector('dt').textContent); li.querySelector('dd').id = `about-${n}`; b.setAttribute('aria-describedby', `about-${n}`); b.setAttribute('aria-pressed', 'false'); let fresh = false;
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) { choose(n); fresh = false; } }); b.addEventListener('click', () => choose(w.chosen === n ? null : n)); keys[n] = b; $('keys').append(b); }
  const screen = (p) => { const { l, b, w: W, h: H } = cam.userData, k = cam.near / (cam.position.z - p[2] / 1000); return [((p[0] / 1000 - cam.position.x) * k - l) / W * main.clientWidth, (1 - ((p[1] / 1000 - cam.position.y) * k - b) / H) * main.clientHeight]; };
  const EDGES = { lid: [5, -45, 45, 138, 160], pot: [4, -44, 44, 59, 138], handle: [4, 49, 83, 79, 138, 9], plate: [3, -28.5, 28.5, 75.8, 77.6], ring: [2, -32.5, 32.5, 71.8, 75.8], funnel: [1, -32.6, 32.6, 9, 71.8], chamber: [0, -42.5, 42.5, 0, 71], valve: [0, 38, 47, 33, 45, 6] };
  function frames() { for (const n of names) { const [i, x0, x1, y0, y1, z = x1] = EDGES[n], { R, t } = now_[i]; let l = 1e9, r = -1e9, a = 1e9, b = -1e9; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const q of [-z, z]) { const s = z === x1 ? 0.72 : 1, p = [x * s, y, q * s], [X, Y] = screen([0, 1, 2].map((k) => R[k * 3] * p[0] + R[k * 3 + 1] * p[1] + R[k * 3 + 2] * p[2] + t[k])); l = min(l, X); r = max(r, X); a = min(a, Y); b = max(b, Y); } keys[n].style.cssText = `left:${l - 6}px;top:${a - 6}px;width:${r - l + 12}px;height:${b - a + 12}px`; } }
  const turns = ['screwed tight', 'a quarter turn', 'half a turn', 'three quarters of a turn', 'one turn', 'thread free'];
  function labels() { const u = w.auto && w.hand != null ? w.hand : w.u; slider.value = Math.round(u * 1000) / 10; slider.setAttribute('aria-valuetext', u >= 0.995 ? 'all apart' : u > MV.FREE ? `lifted, ${Math.round((u - MV.FREE) / (1 - MV.FREE) * 100)} percent apart` : turns[Math.round(u / MV.FREE * 5)]); frames(); if (!lost) text($('line'), w.u > 0.85 ? 'Drag a part sideways to put it together, or beside it to look round. Tap a part to see what it is for.' : 'Drag sideways: right to unscrew it, left to screw it tight. Let go and take hold again, as you would by hand.'); }
  reduced.addEventListener('change', () => { hand.id = null; w.hand = null; w.auto = false; if (reduced.matches) MV.settle(w); w.time = now(); again(); });
  document.addEventListener('visibilitychange', wake);
  new IntersectionObserver(([e]) => { shown = e.isIntersecting; if (shown) wake(); }).observe(main);
  let later = 0; new ResizeObserver(() => { clearTimeout(later); later = setTimeout(() => { if (lost) return; size(); moving(1); labels(); wake(); }, 60); }).observe(main);

  labels(); $('controls').hidden = false; main.classList.remove('waiting'); main.classList.add('ready');
  window.__scene = { w, MV, choose, go, screen, setPart: (v) => { part = v; }, stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio, part, shot, running: !!raf }), moving, still, pick, places: () => now_, shared, gl,
    show: (u, chosen = null, n = AVERAGE, yaw = 0) => { Object.assign(w, { hand: u, chosen, last: chosen, yaw }); MV.settle(w); w.hand = null; shot = 0; for (let i = 0; i < n; i++) still(false); present(RT.a); labels(); } };
  wake();
}
