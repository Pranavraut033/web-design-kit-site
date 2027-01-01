import * as LOOK from './shaders.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage'), canvas = $('view');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const PHONE = Math.min(innerWidth, innerHeight) < 600;

// Numbers to tune. Metres, kilograms, seconds.
const MAX_BLOCKS = PHONE ? 35 : 60, FIRST = PHONE ? 24 : 34, HANDFUL = PHONE ? 9 : 14;
const DENSITY = 700, FRICTION = .52, BOUNCE = .05, STEP = 1 / 120, LONGEST_FRAME = .1;
const HAND_STIFF = 60, HAND_DAMP = .9, HAND_MAX = 9, CLEARANCE = .034, THROW_MAX = 3.2;
const ROLL_DRAG = 14, NUDGE_M = .022, NUDGE_UP = .005, NUDGE_UP_S = .08, NUDGE_HZ = 3.8, NUDGE_FADE = .2;
const CONTACT_HZ = 75, SWEEP_ACC = 5, SWEEP_START = .32, SWEEP_MAX = 1.05;
const BATTEN = [.68, .025, .006], SHUTTER = 1 / 120, SMEAR_MAX = 24;
const SETTLE_FRAMES = 40, PIXEL_CAP = 1.5;
const PAINTS = [0x2f4d6e, 0xd99a2a, 0x86aa98, 0x9e3a2f];

function plain(why) { stage.className = 'flat'; if (why) $('why').textContent = why; window.__scene ??= { stats: () => ({ drawCalls: 0, triangles: 0, pixelRatio: 0, running: false }), settle: async () => {} }; }

const probe = document.createElement('canvas').getContext('webgl2');
const able = probe && (probe.getExtension('EXT_color_buffer_float') || probe.getExtension('EXT_color_buffer_half_float'));
probe?.getExtension('WEBGL_lose_context')?.loseContext();
if (able) start().catch((e) => { console.warn(e); plain(); }); else plain();

async function start() {
const THREE = await import('three');
const { Vector3, Quaternion, Matrix4 } = THREE;
let seed = 11; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const span = (a, b) => a + (b - a) * rnd();

const gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
gl.autoClear = false; gl.info.autoReset = false; gl.toneMapping = THREE.NoToneMapping;

/* ---------- shapes: an outline with rounded corners, pulled through with rounded rims ---------- */
const R = .0019;
function solid(outline, hz) {          // outline: [core x, core y, normal x, normal y], anticlockwise
  const pos = [], nor = [], idx = [], n = outline.length, rows = [];
  for (let i = 0; i <= 4; i++) rows.push([-1, Math.PI / 2 * (1 - i / 4)]);
  for (let i = 0; i <= 4; i++) rows.push([1, Math.PI / 2 * i / 4]);
  for (const [s, a] of rows) for (const [x, y, nx, ny] of outline) {
    const c = Math.cos(a), z = Math.sin(a) * s; pos.push(x + nx * R * c, y + ny * R * c, s * (hz - R) + z * R); nor.push(nx * c, ny * c, z);
  }
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n; idx.push(a, b, b + n, a, b + n, a + n); }
  const core = [], at = [];
  outline.forEach(([x, y], i) => { const l = core.at(-1); if (!l || Math.hypot(l.x - x, l.y - y) > 1e-6) { core.push(new THREE.Vector2(x, y)); at.push(i); } });
  if (Math.hypot(core[0].x - core.at(-1).x, core[0].y - core.at(-1).y) < 1e-6) { core.pop(); at.pop(); }
  for (const s of [-1, 1]) {
    const base = pos.length / 3; core.forEach((p) => { pos.push(p.x, p.y, s * hz); nor.push(0, 0, s); });
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(core, [])) idx.push(base + a, base + (s > 0 ? b : c), base + (s > 0 ? c : b));
  }
  const g = new THREE.BufferGeometry(); g.setIndex(idx);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
const turn = (out, x, y, from, to, k = 5) => { for (let i = 0; i <= k; i++) { const a = from + (to - from) * i / k; out.push([x, y, Math.cos(a), Math.sin(a)]); } };
const P2 = Math.PI / 2;
function boxLine(x, y) { const o = []; [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([sx, sy, q]) => turn(o, sx * (x - R), sy * (y - R), q * P2, (q + 1) * P2)); return o; }
function roundLine(r) { return Array.from({ length: 56 }, (_, i) => { const a = i / 56 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return [c * (r - R), s * (r - R), c, s]; }); }
function roofLine(x, y) {               // corners (-x,-y) (x,-y) (0,y)
  const o = [], t = Math.atan2(2 * y, x), up = P2 - t, bx = x - R / Math.tan(t / 2);
  turn(o, bx, -y + R, -P2, up); turn(o, 0, y - R / Math.cos(t), up, Math.PI - up); turn(o, -bx, -y + R, Math.PI - up, 1.5 * Math.PI); return o;
}
function archLine(x, y) {               // hole radius y*1, centred on the bottom line
  const o = [], r = y, k = r + R, lean = Math.asin(R / k), cx = Math.sqrt(k * k - R * R);
  turn(o, -(x - R), -y + R, Math.PI, 1.5 * Math.PI); turn(o, -cx, -y + R, -P2, -lean);
  for (let i = 1; i < 28; i++) { const a = Math.PI - lean - (Math.PI - 2 * lean) * i / 28; o.push([k * Math.cos(a), -y + k * Math.sin(a), -Math.cos(a), -Math.sin(a)]); }
  turn(o, cx, -y + R, Math.PI + lean, 1.5 * Math.PI); turn(o, x - R, -y + R, -P2, 0); turn(o, x - R, y - R, 0, P2); turn(o, -(x - R), y - R, P2, Math.PI); return o;
}
// kind: 0 box, 1 cylinder, 2 roof, 3 arch. Half sizes; the longest side is 8 cm, the shortest 2 cm.
const SHAPES = [
  { kind: 0, h: [.02, .02, .02], share: 6 }, { kind: 0, h: [.04, .02, .02], share: 6 }, { kind: 0, h: [.04, .01, .02], share: 3 },
  { kind: 0, h: [.015, .015, .015], share: 3 }, { kind: 1, h: [.018, .018, .036], share: 4 }, { kind: 2, h: [.04, .02, .02], share: 4 }, { kind: 3, h: [.04, .02, .02], share: 4 },
];

/* ---------- textures made here ---------- */
function noiseBlock(N = 64) {
  const data = new Uint8Array(N * N * N * 2), acc = new Float32Array(N * N * N); let total = 0;
  for (const [cells, amp] of [[4, 1], [8, .5], [16, .28]]) {
    const g = Float32Array.from({ length: cells ** 3 }, rnd), f = N / cells, ease = (t) => t * t * (3 - 2 * t); total += amp;
    for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
      const X = x / f, Y = y / f, Z = z / f, x0 = X | 0, y0 = Y | 0, z0 = Z | 0, u = ease(X - x0), v = ease(Y - y0), w = ease(Z - z0), x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells, z1 = (z0 + 1) % cells;
      const at = (a, b, c) => g[a + cells * (b + cells * c)], l = (a, b, t) => a + (b - a) * t;
      acc[i] += amp * l(l(l(at(x0, y0, z0), at(x1, y0, z0), u), l(at(x0, y1, z0), at(x1, y1, z0), u), v), l(l(at(x0, y0, z1), at(x1, y0, z1), u), l(at(x0, y1, z1), at(x1, y1, z1), u), v), w);
    }
  }
  for (let i = 0; i < acc.length; i++) { data[i * 2] = 255 * Math.min(1, Math.max(0, (acc[i] / total - .5) * 1.5 + .5)); data[i * 2 + 1] = 255 * rnd(); }
  const t = new THREE.Data3DTexture(data, N, N, N); t.format = THREE.RGFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
const noise = noiseBlock();

/* ---------- the room that things mirror and that fills the shade ---------- */
function room() {
  const s = new THREE.Scene(), put = (w, h, d, x, y, z, c, k = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  put(5, 3, 5, 0, .7, 0, 0x6d6a62, .55);                         // walls
  put(5, .02, 5, 0, 2.15, 0, 0xb9b4a8, .62); put(5, .02, 5, 0, -.35, 0, 0x5a3d29, .55);   // ceiling, floor and table
  for (const y of [.62, 1.42]) for (const z of [-1.22, -.42]) put(.02, .74, .74, -2.4, y, z, 0xcfe0f2, 11);   // window, four panes
  put(1.3, 1.2, .02, -1.55, 1.35, -2.4, 0xd8e4f0, 5);            // the same window goes on round the corner: the soft shine on the left of the table
  put(.02, 1.5, 1.0, 2.4, .9, .5, 0xffd9ab, .9);                 // sunny patch on the far side
  put(1.5, 1.1, .02, .6, 1.2, 2.4, 0xdfe6ee, 2.1);               // a second, dimmer window behind the viewer
  const p = new THREE.PMREMGenerator(gl), t = p.fromScene(s, .015, .1, 20).texture; p.dispose(); return t;
}
const scene = new THREE.Scene(); scene.environment = room(); scene.environmentIntensity = .84;
const toSun = new Vector3(-.66, .50, -.16).normalize();
const lamp = new THREE.DirectionalLight(0xffdcb6, 12); lamp.position.copy(toSun); scene.add(lamp);
const camera = new THREE.PerspectiveCamera(26, 1, .3, 9); camera.layers.enable(1);

/* ---------- materials ---------- */
const U = { tNoise: { value: noise }, tSun: { value: null }, uSunMatrix: { value: new Matrix4() }, uSunBox: { value: new THREE.Vector4() }, uFrame: { value: 0 }, uPane: { value: new THREE.Vector2() }, tBounce: { value: null }, uRes: { value: new THREE.Vector2() } };
const lightsWithSun = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', '$& directLight.color *= sunlight(vW, normalize(vN));');
function material(look, defines, own = {}) {
  const m = new THREE.MeshStandardMaterial(), inst = 'SHAPE' in defines; m.defines = { STANDARD: '', ...defines };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vP,vW,vN;${inst ? 'attribute vec3 aSeed; attribute vec4 aPaint; varying vec3 vSeed; varying vec4 vPaint;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvP=position; mat4 mw=modelMatrix;\n#ifdef USE_INSTANCING\nmw=mw*instanceMatrix;\n#endif\nvW=(mw*vec4(position,1.)).xyz; vN=mat3(mw)*normal;${inst ? 'vSeed=aSeed; vPaint=aPaint;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW,vN; uniform sampler2D tBounce; uniform vec2 uRes;${LOOK.noise}${LOOK.sun}${LOOK.bump}${look}`)
      .replace('#include <color_fragment>', 'float myRough,myH; diffuseColor=surface(myRough,myH);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(myRough,.2,1.);')
      .replace('#include <normal_fragment_maps>', 'normal=bumped(-vViewPosition,normal,myH);')
      .replace('#include <lights_fragment_begin>', lightsWithSun)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        vec4 bl=texture2D(tBounce,gl_FragCoord.xy/uRes); irradiance=irradiance*bl.a+PI*bl.rgb;
        float nv=saturate(dot(geometryNormal,geometryViewDir)), so=saturate(pow(nv+bl.a,exp2(-16.*material.roughness-1.))-1.+bl.a);
        radiance=mix(bl.rgb/max(1.-bl.a,.08),radiance,so);`);
  };
  m.customProgramCacheKey = () => look.length + JSON.stringify(defines); return m;
}
const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
// Which way each point faces, and how far it travels across the picture while the shutter is open.
const facing = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uShutter: { value: SHUTTER } }, vertexShader: `out vec3 n; out vec4 now,then; uniform float uShutter; in vec3 aVel,aSpin; void main(){ mat4 m=modelMatrix;
  #ifdef USE_INSTANCING
  m=m*instanceMatrix;
  #endif
  n=mat3(viewMatrix)*mat3(m)*normal; vec4 w=m*vec4(position,1.); gl_Position=now=projectionMatrix*viewMatrix*w; then=now;
  #ifdef USE_INSTANCING
  then=projectionMatrix*viewMatrix*(w-vec4(uShutter*(aVel+cross(aSpin,w.xyz-m[3].xyz)),0.));
  #endif
  }`, fragmentShader: 'in vec3 n; in vec4 now,then; layout(location=0) out vec4 a; layout(location=1) out vec4 b; void main(){ a=vec4(normalize(n),1.); b=vec4((now.xy/now.w-then.xy/then.w)*.5,0.,1.); }' });

const groups = SHAPES.map((s) => {
  const [x, y, z] = s.h, g = solid(s.kind === 1 ? roundLine(x) : s.kind === 2 ? roofLine(x, y) : s.kind === 3 ? archLine(x, y) : boxLine(x, y), z);
  const seeds = new THREE.InstancedBufferAttribute(new Float32Array((MAX_BLOCKS + HANDFUL) * 3), 3), paints = new THREE.InstancedBufferAttribute(new Float32Array((MAX_BLOCKS + HANDFUL) * 4), 4);
  const vel = new THREE.InstancedBufferAttribute(new Float32Array((MAX_BLOCKS + HANDFUL) * 3), 3), spin = vel.clone(); g.setAttribute('aVel', vel); g.setAttribute('aSpin', spin);
  g.setAttribute('aSeed', seeds); g.setAttribute('aPaint', paints);
  const mesh = new THREE.InstancedMesh(g, material(LOOK.blockLook, { SHAPE: s.kind }, { uHalf: { value: new Vector3(x, y, z) } }), MAX_BLOCKS + HANDFUL);
  mesh.count = 0; mesh.frustumCulled = false; mesh.layers.enable(2); scene.add(mesh); return { mesh, seeds, paints, vel, spin };
});
// A long strip of beech, held at its near end by somebody in front of the picture, clears the table.
const batten = (() => { const [x, y, z] = BATTEN, g = solid(boxLine(x, y), z), one = (...a) => new THREE.InstancedBufferAttribute(new Float32Array(a), a.length);
  g.setAttribute('aSeed', one(.62, .2, .35)); g.setAttribute('aPaint', one(0, 0, 0, 0)); g.setAttribute('aVel', one(0, 0, 0)); g.setAttribute('aSpin', one(0, 0, 0));
  const m = new THREE.InstancedMesh(g, material(LOOK.blockLook, { SHAPE: 0 }, { uHalf: { value: new Vector3(x, y, z) } }), 1); m.count = 0; m.frustumCulled = false; m.layers.enable(2); scene.add(m); return m; })();
const TABLE = { x: 1.4, back: -.62, front: .75 };
const table = new THREE.Mesh(new THREE.BoxGeometry(TABLE.x * 2, .035, TABLE.front - TABLE.back), material(LOOK.tableLook, {}));
table.geometry.translate(0, -.0175, (TABLE.front + TABLE.back) / 2); scene.add(table);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vQ; void main(){ vQ=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: LOOK.wall, uniforms: { uGain: { value: 1 } } }));
wall.position.set(.1, -.52, -2.4); wall.layers.set(1); scene.add(wall);

/* ---------- sun's own camera ---------- */
const SUN = { w: PHONE ? .95 : 1.45, h: PHONE ? .8 : 1.1, d: 2.6, size: PHONE ? 1536 : 2560 };
const eye = new THREE.OrthographicCamera(-SUN.w / 2, SUN.w / 2, SUN.h / 2, -SUN.h / 2, 0, SUN.d); eye.layers.set(2);
eye.position.copy(toSun).multiplyScalar(1.5); eye.lookAt(0, 0, 0); eye.updateMatrixWorld(); eye.updateProjectionMatrix();
U.uSunMatrix.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse); U.uSunBox.value.set(SUN.w, SUN.h, SUN.d, SUN.w / SUN.size);
const deep = (w, h) => { const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; return d; };
const sunMap = new THREE.WebGLRenderTarget(SUN.size, Math.round(SUN.size * SUN.h / SUN.w), { depthTexture: deep(1, 1) }); U.tSun.value = sunMap.depthTexture;

/* ---------- picture buffers and full-window passes ---------- */
const half = { type: THREE.HalfFloatType }, near = { ...half, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
const target = (o) => new THREE.WebGLRenderTarget(4, 4, o);
const front = [0, 1].map(() => target({ ...near, count: 2, depthTexture: deep(4, 4) })), light = [0, 1].map(() => target({ ...half, depthBuffer: false })), soft = target({ ...half, depthBuffer: false });
const tiles = target({ ...near, depthBuffer: false });
const lit = target({ ...half, samples: 4 }), sums = [0, 1].map(() => target({ ...near, type: THREE.FloatType, depthBuffer: false }));
if (!gl.extensions.has('EXT_color_buffer_float')) sums.forEach((t) => { t.texture.type = THREE.HalfFloatType; });
const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); sheet.frustumCulled = false;
const pass = (fragmentShader, uniforms, defines) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'in vec3 position;' + LOOK.quad, fragmentShader, uniforms, defines: defines ?? {}, depthTest: false, depthWrite: false });
const v = (value) => ({ value });
const P = {
  bounce: pass(LOOK.bounce, { tNormal: v(), tDepth: v(), tPastDepth: v(), tPast: v(), tLit: v(lit.texture), uProj: v(camera.projectionMatrix), uInv: v(new Matrix4()), uRes: U.uRes, uFrame: U.uFrame, uKeep: v(0) }, { RAYS: PHONE ? 4 : 6, STEPS: PHONE ? 7 : 9 }),
  soften: pass(LOOK.soften, { tIn: v(), tNormal: v(), tDepth: v(), uRes: U.uRes, uWide: v(1), uProj: v(camera.projectionMatrix) }),
  add: pass('precision highp float; in vec2 uv; out vec4 o; uniform sampler2D tIn,tPast; uniform float uK; void main(){ vec4 c=texture(tIn,uv); o=uK>=1.?c:mix(texture(tPast,uv),c,uK); }', { tIn: v(lit.texture), tPast: v(), uK: v(1) }),
  tiles: pass(LOOK.tiles, { tSpeed: v(), uRes: U.uRes, uTile: v(24) }),
  smear: pass(LOOK.smear, { tIn: v(), tSpeed: v(), tDepth: v(), tTiles: v(tiles.texture), uRes: U.uRes, uTile: v(24), uProj: v(camera.projectionMatrix) }, { TAPS: PHONE ? 8 : 12 }),
  develop: pass(LOOK.develop, { tIn: v(), uRes: U.uRes, uExposure: v(1.15), tDepth: v(), uFocus: v(1), uProj: v(camera.projectionMatrix) }),
};
const run = (m, to) => { sheet.material = m; gl.setRenderTarget(to); gl.render(sheet, flat); };

/* ---------- framing ---------- */
const view = { ratio: 1, scale: 1, top: .4, side: .5 };
function frame() {
  const w = stage.clientWidth, h = stage.clientHeight, a = w / h; if (!w || !h) return;
  view.ratio = Math.min(devicePixelRatio || 1, PIXEL_CAP) * view.scale;
  const pw = Math.max(2, Math.round(w * view.ratio)), ph = Math.max(2, Math.round(h * view.ratio));
  gl.setSize(pw, ph, false); U.uRes.value.set(pw, ph);
  [...front, ...light, soft, lit, ...sums].forEach((t) => { t.setSize(pw, ph); if (t.depthTexture) { t.depthTexture.image = { width: pw, height: ph, depth: 1 }; t.depthTexture.needsUpdate = true; } });
  const tile = Math.max(8, Math.round(SMEAR_MAX * view.ratio)); P.tiles.uniforms.uTile.value = P.smear.uniforms.uTile.value = tile; tiles.setSize(Math.ceil(pw / tile), Math.ceil(ph / tile));
  const tall = Math.min(1, Math.max(0, (1.25 - a) / .7)), mix = THREE.MathUtils.lerp;   // 0: landscape, 1: phone held upright
  camera.aspect = a; camera.fov = mix(25, 33, tall);
  const tanV = Math.tan(camera.fov * Math.PI / 360), need = mix(.80, .56, tall), dist = Math.max(mix(1.24, 1.0, tall), need / 2 / (tanV * a)), up = mix(29, 41, tall) * Math.PI / 180;
  const aim = new Vector3(0, mix(.045, .035, tall), mix(-.015, .045, tall));
  camera.position.set(mix(.06, .03, tall) * dist, Math.sin(up) * dist, Math.cos(up) * dist).add(aim); camera.lookAt(aim); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const top = new Vector3(0, 1, .5).unproject(camera).sub(camera.position); view.top = camera.position.y + top.y / -top.z * camera.position.z; view.side = tanV * a * dist; view.far = new Vector3(0, .03, -.6).sub(camera.position).dot(camera.getWorldDirection(new Vector3())) * tanV * a + .08;
  U.uPane.value.set(mix(-.02, .05, tall), mix(.03, .06, tall)); P.develop.uniforms.uFocus.value = dist - .02; fresh();
}

/* ---------- drawing ---------- */
let smearing = false, still = 0, count = 0, swap = 0, info = { calls: 0, triangles: 0 };
const fresh = () => { still = 0; };
function draw(show = true) {
  gl.info.reset(); count = (count + 1) % 4096; still++; U.uFrame.value = count % 61;
  const px = U.uRes.value, j = still < 2 ? [0, 0] : [halton(still, 2) - .5, halton(still, 3) - .5]; camera.setViewOffset(px.x, px.y, j[0], j[1], px.x, px.y); P.bounce.uniforms.uInv.value.copy(camera.projectionMatrixInverse);
  const now = front[swap], past = front[1 - swap], L = light[swap], Lp = light[1 - swap];
  if (still === 1 || still < SETTLE_FRAMES) { const s = still === 1 ? [0, 0] : [halton(still, 5) - .5, halton(still, 7) - .5]; eye.setViewOffset(SUN.size, sunMap.height, s[0], s[1], SUN.size, sunMap.height); U.uSunMatrix.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);    // shifted a little each time, so shadow edges lose their steps
    scene.overrideMaterial = depthOnly; gl.setRenderTarget(sunMap); gl.clear(); gl.render(scene, eye); }
  scene.overrideMaterial = facing; camera.layers.set(0); gl.setRenderTarget(now); gl.setClearColor(0, 1); gl.clear(); gl.render(scene, camera); scene.overrideMaterial = null; camera.layers.enable(1);
  let u = P.bounce.uniforms; u.tNormal.value = now.texture; u.tDepth.value = now.depthTexture; u.tPastDepth.value = past.depthTexture; u.tPast.value = Lp.texture; u.uKeep.value = still < 6 ? .8 : Math.max(.81, 1 - 1 / still); run(P.bounce, L);
  u = P.soften.uniforms; u.tIn.value = L.texture; u.tNormal.value = now.texture; u.tDepth.value = now.depthTexture; u.uWide.value = Math.max(0, 1.5 - still * .05); run(P.soften, soft); U.tBounce.value = soft.texture;
  gl.setRenderTarget(lit); gl.clear(); gl.render(scene, camera);
  u = P.add.uniforms; u.uK.value = 1 / still; u.tPast.value = sums[1 - swap].texture; run(P.add, sums[swap]);
  let picture = sums[swap].texture;
  if (show && smearing) { P.tiles.uniforms.tSpeed.value = P.smear.uniforms.tSpeed.value = now.textures[1]; run(P.tiles, tiles); u = P.smear.uniforms; u.tIn.value = picture; u.tDepth.value = now.depthTexture; run(P.smear, soft); picture = soft.texture; }
  if (show) { P.develop.uniforms.tIn.value = picture; P.develop.uniforms.tDepth.value = now.depthTexture; run(P.develop, null); }
  camera.clearViewOffset(); info = { calls: gl.info.render.calls, triangles: gl.info.render.triangles }; swap = 1 - swap;
}
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

/* ---------- blocks ---------- */
let RAPIER, world, queue, tableBody, blocks = [], age = 0, clock = 0, hand = null, sweep = null, jolt = null, lifts = [], waiting = [], paused = false;
const byBody = new Map(), GRAVITY = 9.81;
function makeWorld() {
  world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 }); world.timestep = STEP; world.lengthUnit = .06; world.numSolverIterations = 12; world.integrationParameters.contact_natural_frequency = CONTACT_HZ; queue = new RAPIER.EventQueue(true);
  tableBody = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
  world.createCollider(RAPIER.ColliderDesc.cuboid(TABLE.x, .2, (TABLE.front - TABLE.back) / 2).setTranslation(0, -.2, (TABLE.front + TABLE.back) / 2).setFriction(FRICTION).setRestitution(BOUNCE), tableBody);
}
function colliders({ kind, h: [x, y, z] }) {
  const C = RAPIER.ColliderDesc;
  if (kind === 0) return [C.cuboid(x, y, z)];
  if (kind === 1) return [C.cylinder(z, x).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 })];
  const both = (pts) => C.convexHull(new Float32Array(pts.flatMap(([a, b]) => [a, b, -z, a, b, z])));
  if (kind === 2) return [both([[-x, -y], [x, -y], [0, y]])];
  const on = (a, k) => [Math.cos(a) * k, Math.sin(a) * k - y];
  return Array.from({ length: 8 }, (_, i) => { const a = Math.PI * i / 8, b = Math.PI * (i + 1) / 8, o = (t) => 2 * y / Math.max(Math.abs(Math.cos(t)), Math.sin(t)); return both([on(a, y), on(b, y), on(a, o(a)), on(b, o(b))]); });
}
const bag = SHAPES.flatMap((s, i) => Array(s.share).fill(i)); let deck = [];
function addBlock(x, y, z, vel) {
  if (!deck.length) deck = bag.map((s) => [rnd(), s]).sort((a, b) => a[0] - b[0]).map((e) => e[1]);
  const shape = deck.pop(), q = new Quaternion().setFromEuler(new THREE.Euler(span(-3, 3), span(-3, 3), span(-3, 3)));
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation(q).setLinvel(vel.x, vel.y, vel.z).setAngvel({ x: span(-7, 7), y: span(-5, 5), z: span(-7, 7) }).setCcdEnabled(true).setAngularDamping(.25));
  for (const c of colliders(SHAPES[shape])) world.createCollider(c.setDensity(DENSITY).setFriction(FRICTION).setRestitution(BOUNCE).setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(2.5), body);
  const paint = rnd() < .66 ? new THREE.Color(PAINTS[Math.floor(rnd() * 4)]) : null;
  const b = { body, shape, seed: [rnd(), rnd(), rnd()], paint: paint ? [paint.r, paint.g, paint.b, span(.55, 1.3)] : [0, 0, 0, 0], born: age++, p0: new Vector3(x, y, z), p1: new Vector3(x, y, z), q0: q.clone(), q1: q.clone(), pr: new Vector3(9), pc: new Vector3(9), qc: new Quaternion(), qr: new Quaternion() };
  blocks.push(b); byBody.set(body.handle, b); return b;
}
function drop(b) { if (hand?.b === b) hand = null; lifts = lifts.filter((l) => l.b !== b); byBody.delete(b.body.handle); world.removeRigidBody(b.body); blocks.splice(blocks.indexOf(b), 1); layout(); }
function layout() { slots = SHAPES.map(() => 0); for (const b of blocks) { const g = groups[b.shape], i = b.slot = slots[b.shape]++; g.seeds.setXYZ(i, ...b.seed); g.paints.setXYZW(i, ...b.paint); }
  groups.forEach((g, i) => { g.mesh.count = slots[i]; g.seeds.needsUpdate = g.paints.needsUpdate = true; }); }
let slots = [], steps = 0;

// A handful, poured from above the picture: nothing starts where it can be seen.
function tip(n) {
  const room0 = MAX_BLOCKS - blocks.length - waiting.length + lifts.length; if (n > room0) lift(n - room0);
  const tall = view.side < .3, spread = tall ? .038 : .036; let t = clock + (lifts.length ? .75 : 0);
  for (let i = 0; i < n; i++) { t += .045; waiting.push({ t, x: span(-spread, spread) - (tall ? 0 : .03), z: span(-spread, spread) * .8 - .02, y: view.top + .10 + span(0, .05), vel: { x: tall ? span(-.05, .07) : span(.02, .14), y: -span(.6, 1.1), z: span(-.09, .09) } }); }
}
// Too many: the oldest that nothing leans on are picked up and carried out at the top.
function lift(n) {
  const free = blocks.filter((b) => !b.gone && b !== hand?.b).map((b) => { const p = b.body.translation(), over = world.castRay(new RAPIER.Ray({ x: p.x, y: p.y, z: p.z }, { x: 0, y: 1, z: 0 }), .3, true, undefined, undefined, undefined, b.body); return [b.born + (over ? 1000 : 0), b]; }).sort((a, b) => a[0] - b[0]).slice(0, n);
  free.forEach(([, b], i) => { const p = b.body.translation(); b.gone = true; lifts.push({ b, t: clock + i * .045, at: new Vector3(p.x, p.y, p.z), v: 0 }); });
}
function clear() {
  if (sweep || !blocks.length) return;
  sweep = { body: world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()) }; world.createCollider(RAPIER.ColliderDesc.cuboid(BATTEN[0], BATTEN[1], .014).setTranslation(0, 0, -.008).setFriction(.22).setRestitution(0), sweep.body); reachIn(1);
}
function reachIn(dir) { const end = Math.min(view.far + .16, TABLE.x + .1), from = -Math.min(view.far, TABLE.x - .1); Object.assign(sweep, { dir, end, x: from, was: from, v: .6, first: Math.min(...blocks.map((b) => b.p1.x * dir)) }); const { p, q } = hold(from); sweep.body.setTranslation(p, true); sweep.body.setRotation(q, true); }
// x runs along the push. The near end stays with the hand, the far end trails at first and leads at the end.
function hold(x) {
  const lean = THREE.MathUtils.lerp(-.17, .13, (x / sweep.end + 1) / 2) * sweep.dir, turnY = Math.PI / 2 - lean + (sweep.dir < 0 ? Math.PI : 0), side = sweep.dir;
  return { p: new Vector3(x * side + Math.sin(lean) * BATTEN[0], BATTEN[1] + .001, .81 - Math.cos(lean) * BATTEN[0]), q: new Quaternion().setFromEuler(new THREE.Euler(0, turnY, 0)) };
}
function push() {
  const s = sweep, near = s.x - s.first + .1, goal = near < 0 ? 1.3 : SWEEP_START + Math.min(1, near / .7) * (SWEEP_MAX - SWEEP_START), most = SWEEP_ACC * STEP;
  s.v += THREE.MathUtils.clamp(goal - s.v, -most, most); s.was = s.x; s.x += s.v * STEP; const { p, q } = hold(s.x); s.body.setNextKinematicTranslation(p); s.body.setNextKinematicRotation(q);
  for (const b of [...blocks]) if (b.p1.x * s.dir > s.end - .06) drop(b);                    // out of the picture
  if (s.x < s.end) return;
  if (blocks.some((b) => b !== hand?.b && b.p1.y > -.02)) reachIn(-s.dir); else { world.removeRigidBody(s.body); sweep = null; }    // something was left behind: once more, coming back
}
function nudge() { const a = span(-.5, .5) + (rnd() < .5 ? Math.PI : 0); jolt = { t: 0, x: Math.cos(a), z: Math.sin(a) * .7 }; blocks.forEach((b) => b.body.wakeUp()); }

const T = new Vector3(), F = new Vector3(), Q = new Quaternion();
function pull(b, local, to, soft = 1) {      // a hand on a spring: heavy blocks answer later
  const m = b.body.mass(), p = b.body.translation(), r = b.body.rotation(), lv = b.body.linvel(), av = b.body.angvel();
  T.copy(local).applyQuaternion(Q.set(r.x, r.y, r.z, r.w)); const at = { x: p.x + T.x, y: p.y + T.y, z: p.z + T.z };
  const vx = lv.x + av.y * T.z - av.z * T.y, vy = lv.y + av.z * T.x - av.x * T.z, vz = lv.z + av.x * T.y - av.y * T.x, c = 2 * HAND_DAMP * Math.sqrt(HAND_STIFF * m);
  F.set((to.x - at.x) * HAND_STIFF - vx * c, (to.y - at.y) * HAND_STIFF - vy * c, (to.z - at.z) * HAND_STIFF - vz * c).clampLength(0, HAND_MAX * soft); F.y += m * GRAVITY; F.multiplyScalar(STEP);
  b.body.applyImpulseAtPoint(F, at, true); const k = Math.exp(-7 * STEP); b.body.setAngvel({ x: av.x * k, y: av.y * k, z: av.z * k }, true);
}
function step() {
  clock += STEP;
  if (sweep) for (const w of waiting) w.t += STEP;      // the table is not free yet: the whole handful waits
  if (waiting.length && waiting[0].t <= clock && steps % 3 === 0) { const w = waiting.shift(); addBlock(w.x, w.y, w.z, w.vel); layout(); }
  if (hand) { hand.goal.lerp(hand.want, 1 - Math.exp(-45 * STEP)); pull(hand.b, hand.local, hand.goal); }
  for (const l of [...lifts]) if (clock >= l.t) { l.v = Math.min(1.5, l.v + 4 * STEP); l.at.y += l.v * STEP; pull(l.b, ZERO, l.at, 1.5); if (l.b.body.translation().y > view.top + .12 || clock > l.t + 3) { drop(l.b); } }
  if (jolt) { jolt.t += STEP; const d = jolt.t > 1.2 ? 0 : NUDGE_M * Math.sin(jolt.t * NUDGE_HZ * 6.2832) * Math.exp(-jolt.t / NUDGE_FADE); const up = jolt.t < NUDGE_UP_S ? NUDGE_UP * Math.sin(jolt.t / NUDGE_UP_S * Math.PI) : 0; tableBody.setNextKinematicTranslation({ x: jolt.x * d, y: up, z: jolt.z * d }); if (jolt.t > 1.2) jolt = null; }
  if (sweep) push();
  for (const b of blocks) if (SHAPES[b.shape].kind === 1 && !b.body.isSleeping()) {     // wood on wood does not roll for ever
    let held = false; world.contactPairsWith(b.body.collider(0), () => { held = true; }); if (!held || b === hand?.b || b.gone) { b.slow = 0; continue; }
    const a = b.body.angvel(), l = b.body.linvel(), w = Math.hypot(a.x, a.y, a.z), k = Math.max(0, 1 - ROLL_DRAG * STEP / Math.max(w, 1e-4));
    b.slow = w < 1.5 && Math.hypot(l.x, l.y, l.z) < .03 ? (b.slow || 0) + STEP : 0;
    if (b.slow > .3) { b.body.setLinvel(ZERO, false); b.body.setAngvel(ZERO, false); }     // the engine puts it to sleep; calling sleep() made neighbours fall through the table
    else { b.body.setAngvel({ x: a.x * k, y: a.y * k, z: a.z * k }, false); b.body.setLinvel({ x: l.x * k, y: l.y, z: l.z * k }, false); }
  }
  world.step(queue); queue.drainContactForceEvents((e) => knock(e.totalForceMagnitude(), e.collider1(), e.collider2()));
  for (const b of [...blocks]) { const p = b.body.translation(), r = b.body.rotation(); b.p0.copy(b.p1); b.q0.copy(b.q1); b.p1.set(p.x, p.y, p.z); b.q1.set(r.x, r.y, r.z, r.w); if (p.y < -.5 || Math.abs(p.x) > 3) drop(b); }
  if (busy()) quiet = false;
  if (++steps % 48 === 0 && !busy()) { let calmNow = true; for (const b of blocks) { if (b.p1.distanceToSquared(b.pc) > 2.5e-8 || 1 - Math.abs(b.q1.dot(b.qc)) > 1e-6) calmNow = false; b.pc.copy(b.p1); b.qc.copy(b.q1); } quiet = calmNow; }
  table.p0.copy(table.p1); const t = tableBody.translation(); table.p1.set(t.x, t.y, t.z);
}
const ZERO = new Vector3(), ONE = new Vector3(1, 1, 1), M = new Matrix4(); table.p0 = new Vector3(); table.p1 = new Vector3();
const busy = () => !!(hand || sweep || jolt || lifts.length || waiting.length);
let quiet = false; const asleep = () => !busy() && (quiet || blocks.every((b) => b.body.isSleeping()));
function place(k) {                         // draw between the last two steps; true when something visibly moved
  let moved = false; const p = new Vector3(), q = new Quaternion();
  for (const b of blocks) { p.lerpVectors(b.p0, b.p1, k); q.slerpQuaternions(b.q0, b.q1, k);
    if (p.distanceToSquared(b.pr) > 1e-8 || 1 - Math.abs(q.dot(b.qr)) > 2e-6 || b.was !== b.slot) { moved = true; b.pr.copy(p); b.qr.copy(q); b.was = b.slot; groups[b.shape].mesh.setMatrixAt(b.slot, M.compose(p, q, ONE)); groups[b.shape].mesh.instanceMatrix.needsUpdate = true; } }
  p.lerpVectors(table.p0, table.p1, k); if (p.distanceToSquared(table.position) > 1e-10) { table.position.copy(p); moved = true; }
  if (sweep) { const { p: at, q: how } = hold(sweep.was + (sweep.x - sweep.was) * k); batten.setMatrixAt(0, M.compose(at, how, ONE)); batten.instanceMatrix.needsUpdate = moved = true; batten.geometry.attributes.aVel.setXYZ(0, sweep.v * sweep.dir, 0, 0); batten.geometry.attributes.aVel.needsUpdate = true; }
  if (batten.count !== +!!sweep) { batten.count = +!!sweep; moved = true; }
  const before = smearing; smearing = !!sweep;
  for (const b of blocks) { const g = groups[b.shape], l = b.body.linvel(), a = b.body.angvel(); if (Math.hypot(l.x, l.y, l.z) + .03 * Math.hypot(a.x, a.y, a.z) > .06 && !b.body.isSleeping()) smearing = true; g.vel.setXYZ(b.slot, l.x, l.y, l.z); g.spin.setXYZ(b.slot, a.x, a.y, a.z); }
  smearing &&= !calm.matches && !quiet; if (smearing || before) for (const g of groups) g.vel.needsUpdate = g.spin.needsUpdate = true; if (before && !smearing) moved = true;
  if (place.n !== blocks.length) { place.n = blocks.length; moved = true; } return moved;
}

/* ---------- time ---------- */
let id = 0, last = 0, spare = 0, visible = true, tick = 0, every = 1, gaps = [], times = [], ready = false, waiters = [], took = [];
const mayRun = () => ready && visible && !document.hidden && !calm.matches;
const wake = () => { if (!id && mayRun()) { last = 0; id = requestAnimationFrame(loop); } };
const done = () => paused || !world || asleep();
function loop(now) {
  id = 0; if (!mayRun()) return;
  const gap = last ? (now - last) / 1000 : STEP; last = now;
  if (gaps.length < 40 && gap > .002) { gaps.push(gap); if (gaps.length === 40) every = Math.max(1, Math.floor(1 / gaps.sort((a, b) => a - b)[12] / 60 + .05)); }
  if (!done()) { spare += Math.min(gap, LONGEST_FRAME); while (spare >= STEP) { step(); spare -= STEP; } }
  if (++tick % every === 0) { if (place(done() ? 1 : spare / STEP)) { if (pace.low && view.scale === 1) { view.scale = now < pace.until ? pace.low : 1; pace.low = 0; if (view.scale < 1) frame(); } fresh(); } pace(now); if (still < SETTLE_FRAMES) draw(); }   // pace first: a new size clears the canvas, so a draw has to follow it
  report();
  if (done() && still >= SETTLE_FRAMES && view.scale < 1) { pace.low = view.scale; pace.until = now + 30000; pace.at = pace.before = 0; view.scale = 1; frame(); draw(); }   // at rest there is time for the sharp picture
  if (done() && still >= SETTLE_FRAMES) { spare = 0; pace.at = 0; waiters.splice(0).forEach((f) => f()); return; }
  id = requestAnimationFrame(loop);
}
// Slow machine: fewer pixels, never a slower world. Tried again after a rest.
function pace(now) {
  if (pace.at) { took.push(now - pace.at); if (took.length > 400) took.shift(); }
  if (pace.at) times.push(now - pace.at); pace.at = done() ? 0 : now;
  if (times.length < 50) return; const mid = times.sort((a, b) => a - b)[25]; times = [];
  if (pace.before) { if (mid > pace.before * .92) { view.scale = pace.old; pace.stop = now + 20000; frame(); } pace.before = 0; return; }
  if (mid > 24 && mid < 300 && view.scale > .5 && now > (pace.stop || 0)) { pace.before = mid; pace.old = view.scale; view.scale *= .8; frame(); }
}
// Without movement: the result only.
function instant() {
  if (!world || !ready) return; let n = 0; while (!asleep() && n++ < 1400) step(); place(1); stillPicture(); report();
}
function stillPicture() { fresh(); for (let i = 0; i < SETTLE_FRAMES; i++) draw(i === SETTLE_FRAMES - 1); waiters.splice(0).forEach((f) => f()); }
const go = () => { if (paused) setPaused(false); if (calm.matches) instant(); else { fresh(); wake(); } };

/* ---------- controls ---------- */
const B = { tip: $('tip'), nudge: $('nudge'), clear: $('clear'), pause: $('pause'), sound: $('sound') };
const off = (b, yes) => { const s = String(!!yes); if (b.getAttribute('aria-disabled') !== s) b.setAttribute('aria-disabled', s); };
const press = (b, f) => b.addEventListener('click', () => { if (b.getAttribute('aria-disabled') !== 'true') f(); });
let said = '';
function report() {
  if (!world) return; const none = !blocks.length && !waiting.length; off(B.tip, !paused && (waiting.length || lifts.length)); off(B.nudge, none); off(B.clear, none || sweep); off(B.pause, calm.matches);
  if (!asleep()) return; const s = blocks.length ? `${blocks.length} blocks on the table.` : 'The table is clear.'; if (s !== said) $('say').textContent = said = s;
}
function setPaused(p) { paused = p; B.pause.textContent = p ? 'Play' : 'Pause'; if (p) hand = null; fresh(); wake(); }
press(B.tip, () => { if (!waiting.length && !lifts.length) tip(HANDFUL); go(); }); press(B.nudge, () => { nudge(); go(); });
press(B.clear, () => { if (calm.matches) { waiting = []; lifts = []; [...blocks].forEach(drop); } else { waiting = []; clear(); } go(); });
press(B.pause, () => setPaused(!paused));

/* ---------- hand ---------- */
const ray = new THREE.Raycaster();
function aim(e) { const r = canvas.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 }, camera); return ray.ray; }
const cast = (r, skip) => world.castRayAndGetNormal(new RAPIER.Ray(r.origin, r.direction), 6, true, undefined, undefined, undefined, skip);
function blockAt(e) { if (!world || sweep) return null; const r = aim(e), h = cast(r), b = h && byBody.get(h.collider.parent()?.handle); return b && !b.gone ? { b, point: r.at(h.timeOfImpact, new Vector3()) } : null; }
function reach(e) {                         // the block goes where the hand points, a little above whatever lies there
  const r = aim(e), h = cast(r, hand.b.body), y = h ? Math.max(0, r.at(h.timeOfImpact, T).y) : 0, top = Math.min(y, .5) + CLEARANCE, s = r.direction.y < -.02 ? (top - r.origin.y) / r.direction.y : 2;
  r.at(Math.min(s, 2.4), hand.want); hand.want.x = THREE.MathUtils.clamp(hand.want.x, -view.side * 1.05, view.side * 1.05); hand.want.z = Math.max(hand.want.z, TABLE.back - .1);
}
canvas.addEventListener('touchstart', (e) => { if (e.touches.length === 1 && blockAt(e.touches[0])) e.preventDefault(); }, { passive: false });   // on a block: drag it. On the table: the page scrolls
canvas.addEventListener('pointerdown', (e) => {
  if (e.button || hand || !ready) return; const h = blockAt(e); if (!h) return;
  if (paused) setPaused(false); canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing';
  const local = h.point.clone().sub(h.b.p1).applyQuaternion(h.b.q1.clone().invert()).multiplyScalar(.45);
  hand = { b: h.b, id: e.pointerId, local, goal: h.b.p1.clone(), want: new Vector3() }; reach(e); hand.goal.copy(local).applyQuaternion(h.b.q1).add(h.b.p1); go2();
});
const go2 = () => { if (calm.matches) { if (hand) { hand.b.body.setTranslation(hand.want, true); hand.b.p0.copy(hand.want); hand.b.p1.copy(hand.want); place(1); fresh(); for (let i = 0; i < 4; i++) draw(i === 3); } } else wake(); };
canvas.addEventListener('pointermove', (e) => { if (hand?.id === e.pointerId) { reach(e); go2(); } else if (!hand && e.pointerType === 'mouse') canvas.style.cursor = blockAt(e) ? 'grab' : ''; });
const letGo = (e) => { if (hand?.id !== e.pointerId) return; const b = hand.b.body, s = new Vector3().copy(b.linvel()).clampLength(0, THROW_MAX); if (calm.matches) s.set(0, 0, 0); b.setLinvel(s, true); hand = null; canvas.style.cursor = ''; if (calm.matches) instant(); };
canvas.addEventListener('pointerup', letGo); canvas.addEventListener('pointercancel', letGo); canvas.addEventListener('lostpointercapture', letGo);

/* ---------- wooden knocks, only when asked for ---------- */
let audio = null, heard = 0;
function knock(force, c1, c2) {
  if (!audio || audio.state !== 'running' || calm.matches) return; const t = audio.currentTime; if (t - heard < .012 || force < 4) return; heard = t;
  const m = Math.min(...[c1, c2].map((c) => world.getCollider(c)?.parent()).filter((b) => b?.isDynamic()).map((b) => b.mass()), .09), loud = Math.min(.22, (force - 3) * .0035), f = 1150 * Math.cbrt(.045 / m) * (.93 + Math.random() * .14);
  for (const [k, a, d] of [[1, 1, .045], [2.71, .45, .022], [4.9, .22, .010]]) { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(loud * a, t); g.gain.exponentialRampToValueAtTime(1e-4, t + d * 3); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + d * 3); }
}
B.sound.addEventListener('click', () => { const on = B.sound.getAttribute('aria-pressed') !== 'true'; if (on) { audio ??= new AudioContext(); audio.resume(); } else audio?.suspend(); B.sound.setAttribute('aria-pressed', on); B.sound.textContent = on ? 'Sound: on' : 'Sound: off'; });

/* ---------- coming and going ---------- */
document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(id); id = 0; } else { view.scale = 1; frame(); wake(); } });
new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (!visible) { cancelAnimationFrame(id); id = 0; } else wake(); }).observe(canvas);
const resized = () => { const { x, y } = U.uRes.value; frame(); if (!ready || x === U.uRes.value.x && y === U.uRes.value.y && !calm.matches) return; if (calm.matches) stillPicture(); else { draw(); wake(); } };
new ResizeObserver(resized).observe(stage);
matchMedia(calm.media).addEventListener('change',   // its own object: reading .matches on `calm` first can swallow the event
   () => { if (calm.matches) { cancelAnimationFrame(id); id = 0; hand = null; if (sweep) { world.removeRigidBody(sweep.body); sweep = null; [...blocks].forEach(drop); } setPaused(false); instant(); } else { report(); fresh(); wake(); } });
canvas.addEventListener('webglcontextlost', () => { ready = false; cancelAnimationFrame(id); plain('The 3D picture stopped working. It showed wooden toy blocks in a pile on a table. Load the page again to bring it back.'); });

window.__scene = {
  stats: () => ({ drawCalls: info.calls, triangles: info.triangles, pixelRatio: +view.ratio.toFixed(2), running: !!id, blocks: blocks.length, medianFrameMs: took.length ? [...took].sort((a, b) => a - b)[took.length >> 1] : 0, longestFrameMs: Math.max(0, ...took), scale: view.scale }),
  settle: () => new Promise((f) => { if (ready && !id && (!world || asleep()) && still >= SETTLE_FRAMES) f(); else { waiters.push(f); wake(); } }),
};

/* ---------- opening: the empty table first, then the blocks ---------- */
frame(); addWarm(); smearing = true;
gl.setRenderTarget(lit); await gl.compileAsync(scene, camera);
for (let i = 0; i < 12; i++) draw(i === 11);
groups.forEach((g) => { g.mesh.count = 0; }); batten.count = 0; smearing = false; fresh();
function addWarm() { batten.setMatrixAt(0, M.makeTranslation(0, -5, 0)); batten.count = 1; groups.forEach((g) => { g.mesh.setMatrixAt(0, M.makeTranslation(0, -5, 0)); g.mesh.count = 1; }); }
if (calm.matches) stillPicture(); else draw();
ready = true; stage.classList.add('ready');
await new Promise((f) => requestAnimationFrame(() => setTimeout(f, 60)));
try { RAPIER = await import('../lib/rapier.mjs'); RAPIER = RAPIER.default?.World ? RAPIER.default : RAPIER; await RAPIER.init(); } catch { $('say').textContent = 'The blocks could not be loaded.'; document.querySelector('.try').textContent = 'The blocks could not be loaded. Load the page again to try once more.'; return; }
makeWorld(); tip(FIRST); report(); go();
}
