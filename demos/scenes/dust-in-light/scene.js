import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';

// ---------- numbers to tune (metres, seconds) ----------
const SAMPLES = 192;            // pictures averaged into the finished room
const FIRST_LOOK = 72;          // shown after this many, the rest refine it
const STEP = 1 / 60;
const DRIFT_M_S = 0.016;        // speed of still air
const PUSH_RADIUS_M = 0.07, PUSH_MAX_M_S = 1, PUSH_CALM_S = 0.6, STIR_M = 0.024;
const LENS_M = 0.017;           // opening of the lens: how fast things go out of focus
const SUN_SPREAD = 0.0065;      // half-width of the sun, radians (real: 0.0047)
const MAX_RATIO = 1.5;

const SUN = new THREE.Vector3(1, -0.56, 0.4).normalize();       // the way the light travels
const WIN = { x: -1.2, z0: -0.98, z1: 0.02, y0: 0.26, y1: 1.94, cols: 3, rows: 4, bar: 0.013, edge: 0.03 };
const HEAP = { x: 0.13, z: 0.06, r: 0.135, h: 0.074 };
const PIN = { x: -0.02, z: 0.285, turn: 0.2, r: 0.027 };
const BOWL = { x: -0.3, z: -0.1 };
const BENCH = { x0: -1.05, x1: 1.35, z0: -0.46, z1: 0.42 };

const $ = (id) => document.getElementById(id);
const main = $('scene'), canvas = $('c');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// ---------- small helpers ----------
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const span = (a, b) => a + (b - a) * rnd();
const halton = (i, b) => { let f = 1, r = 0; for (i++; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
const even = (i, k) => (0.5 + i * k) % 1; // another even spread; each use has its own k, or two things move in step and leave a pattern
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s = (t) => t * t * (3 - 2 * t), m = (a, b, t) => a + (b - a) * t;
  const u = s(x - X), v = s(y - Y), w = s(z - Z);
  const f = (k) => m(m(hash(X, Y, Z + k), hash(X + 1, Y, Z + k), u), m(hash(X, Y + 1, Z + k), hash(X + 1, Y + 1, Z + k), u), v);
  return m(f(0), f(1), w) * 2 - 1;
}

const NOISE = /* glsl */`
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }`;

// where the sun gets through: worked out from the panes, softer the further it has travelled
const LIGHT = /* glsl */`
uniform sampler2D uSunDepth; uniform mat4 uSunMat;
const vec3 L=vec3(${SUN.toArray().map((v) => v.toFixed(6)).join(',')});
float panes(float v,float a,float b,float n,float w){
  float edge=smoothstep(a+${WIN.edge}-w,a+${WIN.edge}+w,v)*(1.-smoothstep(b-${WIN.edge}-w,b-${WIN.edge}+w,v));
  float c=(v-a)/(b-a)*n; float k=round(c); if(k<.5||k>n-.5) return edge;
  return edge*smoothstep(${WIN.bar}-w,${WIN.bar}+w,abs(c-k)*(b-a)/n); }
float windowLight(vec3 p){
  float t=(p.x-(${WIN.x.toFixed(3)}))/L.x; if(t<0.) return 0.;
  float w=.002+t*${SUN_SPREAD};
  return panes(p.z-t*L.z,${WIN.z0.toFixed(3)},${WIN.z1.toFixed(3)},${WIN.cols}.,w)*panes(p.y-t*L.y,${WIN.y0.toFixed(3)},${WIN.y1.toFixed(3)},${WIN.rows}.,w); }
float sunAt(vec3 p){
  float s=windowLight(p); if(s<=0.) return 0.;
  vec3 q=(uSunMat*vec4(p,1.)).xyz*.5+.5; if(any(lessThan(q,vec3(0)))||any(greaterThan(q,vec3(1)))) return s;
  #ifdef SOFT
  float k=0.; for(int i=-2;i<=2;i++) for(int j=-2;j<=2;j++) k+=step(q.z-.004,texture2D(uSunDepth,q.xy+vec2(i,j)*vec2(2.6,2.6)/vec2(2048.,1024.)).r); return s*k/25.;
  #else
  return s*step(q.z-.0015,texture2D(uSunDepth,q.xy).r);
  #endif
}`;

try { await start(); } catch (e) { console.warn(e); goFlat('This browser cannot draw the moving picture. This is a still picture of it.'); }

async function start() {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return goFlat('This browser cannot draw the moving picture. This is a still picture of it.');
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap; // hard on purpose: averaging softens it. The built-in soft filter has the same noise at each pixel every time, which leaves teeth
  renderer.info.autoReset = false;
  renderer.autoClear = false;
  let lost = false;
  canvas.addEventListener('webglcontextlost', () => { lost = true; cancelAnimationFrame(raf); goFlat('The moving picture stopped. This is a still picture of it. Reload the page to try again.'); });

  // ---------- full-screen passes ----------
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)));
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene().add(quad), quadCam = new THREE.Camera();
  const pass = (fragmentShader, uniforms = {}, more = {}) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 vUv;\n' + fragmentShader, ...more });
  const draw = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); };
  const half = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...o });

  // a texture painted on the graphics chip; r = height, g = roughness in the second one
  function paint(w, h, body) {
    return [0, 1].map((data) => {
      const t = half(w, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
      t.texture.anisotropy = 8;
      const m = pass(`${NOISE}\nvoid main(){ vec3 col=vec3(.5); float high=0., rough=.7; vec2 uv=vUv;\n${body}\n gl_FragColor=${data ? 'vec4(high,rough,0.,1.)' : 'vec4(col,1.)'}; }`);
      draw(m, t); m.dispose();
      return t.texture;
    });
  }
  const stuff = ([map, data], bumpScale, more = {}) => new THREE.MeshStandardMaterial({ map, roughnessMap: data, bumpMap: data, bumpScale, roughness: 1, metalness: 0, shadowSide: THREE.FrontSide, ...more }); // the lit side casts: the underside, a hair above the bench, would leave a bright line at the foot

  // ---------- surfaces ----------
  const phone = Math.min(innerWidth, innerHeight) < 600;
  const T = phone ? 1024 : 2048;
  const BOARD = 0.146, W = BENCH.x1 - BENCH.x0, D = BENCH.z1 - BENCH.z0;
  const benchSkin = paint(T * 2, T, /* glsl */`
    vec2 p=vec2(uv.x*${W.toFixed(3)}+(${BENCH.x0}), uv.y*${(D + 0.1).toFixed(3)}+(${BENCH.z0}));
    float id=floor((p.y-(${BENCH.z0}))/${BOARD}); vec2 q=p+vec2(id*3.7,0.); float bz=fract((p.y-(${BENCH.z0}))/${BOARD})-.5;
    float warp=fbm(vec2(q.x*1.7,p.y*9.+id*5.))-.5, warp2=fbm(vec2(q.x*4.,p.y*30.))-.5;
    float off=h21(vec2(id,3.))-.5, tilt=(h21(vec2(id,9.))-.5)*.05;
    float r=length(vec2(bz*${BOARD}+off*.1+q.x*tilt+warp*.035, .022+.03*h21(vec2(id,1.))+warp*.05+warp2*.004));
    float ring=fract(r*(150.+60.*h21(vec2(id,2.)))); ring=smoothstep(0.,.72,ring)*(1.-smoothstep(.86,1.,ring));
    float fibre=vn(vec2(q.x*26.,p.y*2100.))*.6+vn(vec2(q.x*70.,p.y*900.))*.4;
    float pore=smoothstep(.72,.95,vn(vec2(q.x*55.,p.y*1300.+id)));
    float tone=fbm(q*vec2(2.,7.)), wear=fbm(p*5.+20.);
    col=mix(vec3(.36,.215,.115),vec3(.15,.078,.038),ring*.72);
    col*=.72+.5*fibre; col*=.75+.5*tone; col*=1.-.45*pore; col*=.74+.52*h21(vec2(id,5.)); col*=mix(vec3(1.07,.99,.88),vec3(.94,1.,1.1),h21(vec2(id,6.))); col=mix(vec3(dot(col,vec3(.3,.6,.1))),col,.84);
    float cuts=0.; for(int i=0;i<16;i++){ float fi=float(i); vec2 c=vec2(h21(vec2(fi,1.))*1.5-.6,h21(vec2(fi,2.))*.8-.42); float a=h21(vec2(fi,4.))*2.2-1.1;
      vec2 d=mat2(cos(a),-sin(a),sin(a),cos(a))*(p-c); cuts=max(cuts,(1.-smoothstep(.0002,.0009,abs(d.x+sin(d.y*20.)*.001)))*(1.-smoothstep(.02,.05+.05*h21(vec2(fi,5.)),abs(d.y)))); }
    col*=1.-.4*cuts; float stain=smoothstep(.56,.68,fbm(p*3.2+4.)); col*=1.-.3*stain;
    col*=.45+.55*smoothstep(0.,.05,.5-abs(bz));
    // flour rubbed into the wood: thick by the heap, a rolled patch under the pin, dragged streaks elsewhere
    vec2 hp=p-vec2(${HEAP.x},${HEAP.z}); float d=length(hp*vec2(.85,1.));
    vec2 pp=p-vec2(${PIN.x},${PIN.z}); pp=mat2(cos(${PIN.turn}),sin(${PIN.turn}),-sin(${PIN.turn}),cos(${PIN.turn}))*pp;
    float near=1.-smoothstep(.1,.36,d+(fbm(p*9.)-.5)*.28);
    float roll=(1.-smoothstep(.12,.3,abs(pp.x)+(fbm(p*13.)-.5)*.2))*(1.-smoothstep(.03,.17,abs(pp.y+.03)+(fbm(p*11.+3.)-.5)*.12));
    float drag=fbm(vec2(pp.x*5.,pp.y*70.)), grit=fbm(p*170.), speck=smoothstep(.77,.86,vn(p*620.))*smoothstep(.35,.7,vn(p*36.));
    float film=max(near*.95,roll*.72)*smoothstep(.18,.75,grit*.75+drag*.42)+.1*smoothstep(.5,.75,wear)*grit;
    film=clamp(film+speck*(.2+.8*max(near,roll))*.8,0.,1.); film*=1.-.55*cuts;
    film*=mix(1.,.62+.5*fibre,.7); film=clamp(film,0.,.93); film=max(film,1.-smoothstep(.115,.185,d+(fbm(p*16.)-.5)*.1+(grit-.5)*.05));
    col=mix(col,vec3(.88,.85,.795),film);
    high=ring*-.12+fibre*.22-pore*.25-cuts*.7+film*.35*(.6+grit);
    rough=mix(.5+.22*tone+.12*fibre-.16*wear+.1*stain,.95,smoothstep(.05,.4,film));`);
  const pinSkin = paint(T, T / 4, /* glsl */`
    vec2 p=vec2(uv.y*.5,uv.x*.17); // along the pin, around it
    float w=fbm(vec2(p.x*5.,sin(uv.x*6.283)*1.4+4.)); float r=length(vec2(sin(uv.x*6.283)*.026+.012,cos(uv.x*6.283)*.026+.03+w*.012));
    float ring=fract(r*190.); ring=smoothstep(0.,.8,ring)*(1.-smoothstep(.88,1.,ring)); float fibre=vn(vec2(p.x*60.,p.y*2600.));
    float dirt=fbm(vec2(p.x*22.,sin(uv.x*6.283)*2.+9.));
    col=mix(vec3(.56,.36,.19),vec3(.38,.215,.1),ring*.5)*(.8+.3*fibre)*(.78+.42*dirt);
    float grip=vn(vec2(p.x*420.,p.y*3000.))*.55+vn(vec2(p.x*120.,p.y*1100.))*.45, dent=smoothstep(.62,.8,fbm(vec2(p.x*60.,p.y*110.)))*.5;
    float f=smoothstep(.3,.85,dirt+.25*(grip-.5))*smoothstep(.3,.75,grip)*.8*smoothstep(.04,.16,uv.y)*(1.-smoothstep(.84,.96,uv.y));
    col*=(1.-.22*dent)*(.82+.36*fbm(vec2(p.x*7.,sin(uv.x*6.283)*3.))); col=mix(vec3(dot(col,vec3(.3,.6,.1))),col,.86);
    col=mix(col,vec3(.86,.83,.775),f); high=fibre*.55+f*.3-dent*1.4; rough=mix(.56+.2*dirt+.14*fibre,.95,f);`);
  const glaze = paint(1024, 512, /* glsl */`
    float s=fbm(uv*vec2(14.,9.)), fine=vn(uv*vec2(900.,420.)), spots=smoothstep(.8,.93,vn(uv*vec2(330.,150.)));
    float run=fbm(vec2(uv.x*26.,uv.y*3.));
    col=mix(vec3(.17,.215,.22),vec3(.29,.33,.315),s*.8+run*.4)*(1.-.62*spots);
    float bare=1.-smoothstep(.1,.115,uv.y+(run-.5)*.03); col=mix(col,vec3(.3,.185,.115)*(.8+.4*fine),bare);
    float lip=smoothstep(.475,.49,uv.y)*(1.-smoothstep(.51,.525,uv.y)); col=mix(col,vec3(.33,.2,.12),lip*.7);
    high=s*.6+fine*.1*bare+.05*run; rough=mix(.27+.24*s+.12*spots,.85,max(bare,lip*.4));`);
  const plaster = paint(1024, 1024, /* glsl */`
    float a=fbm(uv*7.), b=fbm(uv*46.+3.), c=fbm(uv*vec2(60.,14.)); col=vec3(.3,.265,.215)*(.62+.55*a+.16*b); high=b*.8+c*.5; rough=.86+.1*b;`);
  const flourSkin = paint(1024, 1024, /* glsl */`
    float a=fbm(uv*30.), b=vn(uv*420.), c=vn(uv*210.); col=vec3(.93,.905,.86)*(.9+.12*a+.06*b); high=a*.7+b*.35+c*.45; rough=1.;`);
  const paintwork = paint(512, 512, /* glsl */`
    float a=fbm(uv*9.), b=vn(uv*vec2(20.,300.)); col=vec3(.5,.47,.41)*(.72+.45*a); high=b*.3+a*.3; rough=.42+.3*a;`);

  // ---------- the room ----------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const add = (geometry, material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const box = (x0, x1, y0, y1, z0, z1, material, r = 0.004) => add(new RoundedBoxGeometry(x1 - x0, y1 - y0, z1 - z0, 3, r), material, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const wall = stuff(plaster, 2.2), wood = stuff(benchSkin, 0.9), painted = stuff(paintwork, 0.6), room = [], things = [];
  const bin = (m) => (room.push(m), m);
  // left wall, thick, with an opening a little wider than the window so the reveal catches the sun
  const IN = -1.02, OUT = -1.36, ho = { y0: WIN.y0 - 0.12, y1: WIN.y1 + 0.02, z0: WIN.z0 - 0.02, z1: WIN.z1 + 0.09 };
  bin(box(OUT, IN, -1.2, ho.y0, -2.6, 2.6, wall, 0.012)); bin(box(OUT, IN, ho.y1, 3, -2.6, 2.6, wall, 0.012));
  bin(box(OUT, IN, ho.y0 - 0.01, ho.y1 + 0.01, -2.6, ho.z0, wall, 0.012)); bin(box(OUT, IN, ho.y0 - 0.01, ho.y1 + 0.01, ho.z1, 2.6, wall, 0.012));
  bin(box(-1.4, 3, -1.2, 3, -2.2, -2, wall)); bin(box(2.6, 2.8, -1.2, 3, -2.6, 2.6, wall)); bin(box(-1.4, 3, 2.6, 2.8, -2.6, 2.6, wall)); bin(box(-1.4, 3, -1, -0.9, -2.6, 2.6, wall));
  // window: frame and bars
  const wz = (WIN.z1 - WIN.z0) / WIN.cols, wy = (WIN.y1 - WIN.y0) / WIN.rows;
  for (let i = 0; i <= WIN.cols; i++) { const e = i % WIN.cols ? WIN.bar : WIN.edge, z = WIN.z0 + i * wz; bin(box(WIN.x - 0.02, WIN.x + 0.02, WIN.y0 - 0.03, WIN.y1 + 0.03, z - e, z + e, painted, 0.005)); }
  for (let i = 0; i <= WIN.rows; i++) { const e = i % WIN.rows ? WIN.bar : WIN.edge, y = WIN.y0 + i * wy; bin(box(WIN.x - 0.018, WIN.x + 0.018, y - e, y + e, WIN.z0 - 0.03, WIN.z1 + 0.03, painted, 0.005)); }
  // the wall under and beside the frame, behind the wider reveal
  bin(box(OUT, WIN.x, ho.y0 - 0.02, WIN.y0 - 0.02, ho.z0 - 0.02, ho.z1 + 0.02, wall)); bin(box(OUT, WIN.x, ho.y0, ho.y1, WIN.z1 + 0.02, ho.z1 + 0.02, wall));
  box(-1.25, -0.965, 0.15, 0.192, ho.z0 - 0.05, ho.z1 + 0.05, painted, 0.007); // the sill, its nose over the wall
  // outside: far too bright for the lens, as in a photograph
  const [outTex] = paint(512, 512, `float t=fbm(uv*vec2(13.,9.)); float tree=smoothstep(.4,.62,t+.62-uv.y*1.05); col=mix(vec3(7.5,6.4,4.9),vec3(1.5,1.32,.72)*(.35+1.3*t),tree);`);
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), new THREE.MeshBasicMaterial({ map: outTex })); outside.position.set(-4, 1.2, -2.4); outside.rotation.y = Math.PI / 2; scene.add(outside);

  // bench: separate boards, none quite level with the next
  const benchUV = (g, x, y, z) => { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + x - BENCH.x0) / W, (p.getZ(i) + z - (p.getY(i) + y) * 0.9 - BENCH.z0) / (D + 0.1)); };
  for (let i = 0; i < 6; i++) {
    const z0 = BENCH.z0 + i * BOARD, lift = [-0.0006, 0.0002, -0.0004, 0, -0.0005, 0.0001][i];
    const m = box(BENCH.x0, BENCH.x1, -0.048 + lift, lift, z0 + 0.0006, z0 + BOARD - 0.0006, wood, 0.0035);
    benchUV(m.geometry, m.position.x, m.position.y, m.position.z); things.push(m);
  }
  for (const x of [-0.85, 1.1]) for (const z of [-0.36, 0.33]) box(x - 0.045, x + 0.045, -0.9, -0.05, z - 0.045, z + 0.045, wood);
  box(BENCH.x0 + 0.1, BENCH.x1 - 0.1, -0.16, -0.05, 0.345, 0.37, wood);

  // flour: a poured cone that has slipped here and there
  const heapHeight = (x, z) => {
    const a = Math.atan2(z, x), r = Math.hypot(x, z), ca = Math.cos(a), sa = Math.sin(a), R = HEAP.r * (1 + 0.13 * noise(ca * 1.3, sa * 1.3, 3) + 0.05 * noise(ca * 5, sa * 5, 8) + 0.013 * noise(ca * 17, sa * 17, 5));
    const k = r / R; if (k > 1.25) return -0.004;
    const cone = HEAP.h * (1.04 - Math.sqrt(k * k * 1.02 + 0.055)) + (k > 0.7 ? Math.min(k - 0.7, 0.45) ** 2 * 0.05 : 0); // a round top, a foot that runs out
    const rough = 0.0034 * noise(x * 24, z * 24, 1) + 0.002 * noise(x * 62, z * 62, 6) + 0.0009 * noise(x * 160, z * 160, 2) + 0.00035 * noise(x * 420, z * 420, 4);
    const scoop = -0.024 * Math.exp(-(((((x - 0.055) * 0.8 + (z - 0.035) * 0.6) / 0.03) ** 2 + (((z - 0.035) * 0.8 - (x - 0.055) * 0.6) / 0.05) ** 2) ** 1.6));
    return cone + (rough + scoop * Math.max(0, 1 - k * 0.7)) * THREE.MathUtils.clamp((1.2 - k) * 2.2, 0, 1) - Math.max(0, k - 1) * 0.02;
  };
  const heapGeo = new THREE.PlaneGeometry(0.36, 0.36, 230, 230).rotateX(-Math.PI / 2);
  { const p = heapGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.max(-0.004, heapHeight(p.getX(i), p.getZ(i)))); heapGeo.computeVertexNormals(); }
  const flour = stuff(flourSkin, 0.7);
  things.push(add(heapGeo, flour, HEAP.x, 0, HEAP.z));
  const crumbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), flour, 260), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
  { const p = crumbs.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.3 * noise(p.getX(i) * 1.7, p.getY(i) * 1.7, p.getZ(i) * 1.7); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } crumbs.geometry.computeVertexNormals(); }
  for (let i = 0; i < 260; i++) {
    const a = rnd() * 6.283, r = HEAP.r * (0.86 + 0.95 * rnd() ** 2.4), s = 0.0006 + 0.0032 * rnd() ** 5;
    Q.setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6));
    crumbs.setMatrixAt(i, M.compose(new THREE.Vector3(HEAP.x + Math.cos(a) * r, s * 0.6 + Math.max(0, heapHeight(Math.cos(a) * r, Math.sin(a) * r)), HEAP.z + Math.sin(a) * r), Q, new THREE.Vector3(s, s * 0.8, s)));
  }
  crumbs.castShadow = crumbs.receiveShadow = true; scene.add(crumbs); things.push(crumbs);

  const curve = (pts, n = 90) => new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(n);
  // rolling pin with turned handles
  { const r = PIN.r, side = [[0.0005, -0.232], [0.007, -0.231], [0.0115, -0.224], [0.0125, -0.205], [0.0105, -0.178], [0.0085, -0.16], [0.0088, -0.152]];
    const body = [[0.0088, -0.1505], [0.02, -0.1503], [r - 0.003, -0.1495], [r - 0.0006, -0.147], [r, -0.142]];
    const profile = [...curve(side, 40), ...curve(body, 14)], all = [...profile, ...profile.map((v) => new THREE.Vector2(v.x, -v.y)).reverse()];
    const g = new THREE.LatheGeometry(all, 72); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setY(i, p.getY(i) / 0.48 + 0.5);
    const m = add(g, stuff(pinSkin, 0.5), PIN.x, r, PIN.z); m.rotation.set(0.6, -PIN.turn, Math.PI / 2, 'YZX'); m.rotation.order = 'YZX'; things.push(m); }
  // stoneware bowl, slightly out of round, with dough in it
  { const out = curve([[0.0005, 0.002], [0.05, 0.002], [0.056, 0.004], [0.058, 0.012], [0.082, 0.03], [0.112, 0.062], [0.127, 0.1], [0.131, 0.118]], 60);
    const rim = curve([[0.1312, 0.1195], [0.1297, 0.1226], [0.1264, 0.1226], [0.1248, 0.119]], 12), inn = curve([[0.1238, 0.112], [0.115, 0.08], [0.09, 0.042], [0.05, 0.018], [0.0005, 0.014]], 50);
    const g = new THREE.LatheGeometry([...out, ...rim, ...inn], 128), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.006 * Math.sin(a * 2 + 1) + 0.003 * Math.sin(a * 3) + 0.0016 * Math.sin(p.getY(i) * 420); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    g.computeVertexNormals(); const gm = stuff(glaze, 0.35, { side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }); things.push(add(g, gm, BOWL.x, 0, BOWL.z));
    const d = new THREE.SphereGeometry(1, 120, 70), q = d.attributes.position;
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = 1 + 0.05 * noise(x * 2.1, y * 2.1, z * 2.1 + 5) + 0.012 * noise(x * 9, y * 9, z * 9); q.setXYZ(i, x * 0.113 * k, (y > 0 ? y ** 0.92 : y) * 0.06 * k, z * 0.113 * k); }
    d.computeVertexNormals();
    things.push(add(d, stuff(flourSkin, 0.18, { color: 0xf0d9b4 }), BOWL.x, 0.096, BOWL.z)); }
  // the back of the room: a shelf and crocks, always out of focus
  { const dark = stuff(glaze, 0.3), clay = new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.8 }), pale = new THREE.MeshStandardMaterial({ color: 0xb8ab96, roughness: 0.45 });
    const crock = (r, h) => new THREE.LatheGeometry(curve([[0.001, 0], [r * 0.85, 0], [r, h * 0.12], [r * 1.02, h * 0.6], [r * 0.8, h * 0.88], [r * 0.82, h], [r * 0.7, h], [0.001, h * 0.9]], 40), 40);
    for (const y of [0.18, 0.72]) box(-0.75, 1.9, y - 0.03, y, -2, -1.74, wood);
    [[-0.5, 0.18, 0.1, 0.24, dark], [-0.2, 0.18, 0.075, 0.17, clay], [0.02, 0.18, 0.09, 0.3, pale], [0.42, 0.18, 0.12, 0.2, clay], [0.75, 0.18, 0.08, 0.26, dark], [1.1, 0.18, 0.11, 0.22, pale],
      [-0.35, 0.72, 0.09, 0.2, pale], [-0.08, 0.72, 0.07, 0.25, dark], [0.3, 0.72, 0.1, 0.16, clay], [0.68, 0.72, 0.085, 0.27, pale], [1.05, 0.72, 0.1, 0.2, clay]].forEach(([x, y, r, h, m]) => add(crock(r, h), m, x, y, -1.86)); }

  // ---------- light ----------
  const sun = new THREE.DirectionalLight(0xffcd98, 17); const sc = sun.shadow.camera;
  sc.left = -1.9; sc.right = 1.9; sc.top = 1.7; sc.bottom = -1.7; sc.near = 0.1; sc.far = 6; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.0015; sun.shadow.bias = -0.0002;
  const sky = new THREE.SpotLight(0xd3d6d8, 2.5, 0, 1.3, 1, 2); sky.shadow.mapSize.set(1024, 1024); sky.shadow.camera.near = 0.04; sky.shadow.camera.far = 6; sky.shadow.normalBias = 0.004;
  const bounce = new THREE.SpotLight(0xffd2a6, 0.62, 0, 1.5, 1, 2); bounce.shadow.mapSize.set(512, 512); bounce.shadow.camera.near = 0.015; bounce.shadow.camera.far = 5; bounce.shadow.normalBias = 0.004;
  const fill = new THREE.DirectionalLight(0xffe0c4, 0.22); const fc = fill.shadow.camera; // its near limit leaves out the walls, so only things on the bench darken each other
  fc.left = fc.bottom = -0.75; fc.right = fc.top = 0.75; fc.near = 0.05; fc.far = 1.9; fill.shadow.mapSize.set(1024, 1024); fill.shadow.normalBias = 0.002;
  for (const l of [sun, sky, bounce, fill]) { l.castShadow = true; scene.add(l, l.target); }

  const sunSide = new THREE.Vector3(0, 1, 0).cross(SUN).normalize(), sunUp = SUN.clone().cross(sunSide), mid = new THREE.Vector3(-0.15, 0.55, -0.05), aimAt = new THREE.Vector3();
  function windowOpen(x, y, z) { // the same sum as in the shader, without soft edges
    const t = (x - WIN.x) / SUN.x, a = z - t * SUN.z, b = y - t * SUN.y;
    const u = (a - WIN.z0) / wz, v = (b - WIN.y0) / wy; if (u < 0.1 || v < 0.1 || u > WIN.cols - 0.1 || v > WIN.rows - 0.1) return false;
    return Math.abs(u - Math.round(u)) * wz > WIN.bar && Math.abs(v - Math.round(v)) * wy > WIN.bar;
  }
  const lit = []; for (let i = 0; lit.length < 256 && i < 9000; i++) { const x = BENCH.x0 + W * halton(i, 2), z = BENCH.z0 + D * halton(i, 3); if (windowOpen(x, 0, z) && Math.hypot(x - BOWL.x, z - BOWL.z) > 0.2 && !(Math.abs(x - PIN.x) < 0.3 && Math.abs(z - PIN.z) < 0.11)) lit.push([x, z]); }
  function placeLights(i) { // a new point on the sun, the window, the sunlit bench and the room for every picture
    const a = 6.283 * halton(i, 2), r = Math.sqrt(halton(i, 3)) * SUN_SPREAD;
    aimAt.copy(mid).addScaledVector(sunSide, (even(i, 0.8566749) - 0.5) * 3.8 / 2048).addScaledVector(sunUp, (even(i, 0.7338919) - 0.5) * 3.4 / 2048); // the shadow map's grid moves too, so its steps average away
    sun.target.position.copy(aimAt); sun.position.copy(SUN).addScaledVector(sunSide, Math.cos(a) * r).addScaledVector(sunUp, Math.sin(a) * r).multiplyScalar(-3).add(aimAt);
    sky.position.set(-1.8, 0.45 + 2 * halton(i, 5), -1.5 + 2 * halton(i, 7)); sky.target.position.copy(sky.position).add(new THREE.Vector3(1, -0.45, 0.12));
    const [bx, bz] = lit[(i * 89) % lit.length]; const inHeap = Math.max(0, heapHeight(bx - HEAP.x, bz - HEAP.z));
    bounce.position.set(bx, 0.022 + (Math.hypot(bx - HEAP.x, bz - HEAP.z) < 0.17 ? inHeap : 0), bz); bounce.target.position.copy(bounce.position).add(new THREE.Vector3(0.02, 1, 0.01));
    const f = 6.283 * halton(i, 11), s = Math.sqrt(halton(i, 13) * 0.96); fill.target.position.set(0, 0, 0); fill.position.set(Math.cos(f) * s, Math.sqrt(1 - s * s), Math.sin(f) * s).multiplyScalar(0.95);
  }

  // depth of the things on the bench as the sun sees them, for shadows in the haze and on the dust
  const sunCam = new THREE.OrthographicCamera(-1.6, 1.6, 0.8, -0.8, 0.1, 5); sunCam.position.copy(SUN).multiplyScalar(-2.4).add(new THREE.Vector3(0.1, 0, 0)); sunCam.lookAt(0.1, 0, 0); sunCam.updateMatrixWorld();
  const sunDepth = half(2048, 1024, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); sunDepth.depthTexture = new THREE.DepthTexture(2048, 1024, THREE.UnsignedIntType);
  const lightU = { uSunDepth: { value: sunDepth.depthTexture }, uSunMat: { value: new THREE.Matrix4().multiplyMatrices(sunCam.projectionMatrix, sunCam.matrixWorldInverse) } };
  const plain = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const depthOnly = (cam, target) => { renderer.shadowMap.autoUpdate = false; scene.overrideMaterial = plain; renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam); scene.overrideMaterial = null; renderer.shadowMap.autoUpdate = true; };
  placeLights(0);
  room.forEach((m) => { m.visible = false; }); outside.visible = false; depthOnly(sunCam, sunDepth); room.forEach((m) => { m.visible = true; });

  // what the glaze and the wood reflect: this room, seen from above the bench
  things.forEach((m) => { m.visible = false; });
  const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(scene, 0.03, 0.05, 12, { position: new THREE.Vector3(0, 0.3, 0.1) }).texture; pmrem.dispose();
  scene.environmentIntensity = 0.35; things.forEach((m) => { m.visible = true; }); outside.visible = true;

  // ---------- camera ----------
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 12), target = new THREE.Vector3(); let focus = 1.9;
  function frameShot(aspect) {
    camera.aspect = aspect;
    const k = THREE.MathUtils.clamp((aspect - 0.5) / (1.5 - 0.5), 0, 1), mix = (a, b) => a + (b - a) * k; // 0 phone upright, 1 wide window
    camera.position.set(mix(1.2, 0.6), mix(0.8, 0.6), mix(1.95, 1.72)); target.set(mix(-0.2, -0.14), mix(0.16, 0.255), mix(0.08, -0.1));
    target.y -= (1 - k) * 2.3 * Math.max(0, main.querySelector('header').offsetHeight / main.clientHeight - 0.2); // short phones: lift the bench clear of the words
    camera.fov = mix(48, 30); if (aspect > 1.78) camera.fov = 2 * Math.atan(Math.tan(0.2618) * 1.78 / aspect * 1.06) * 57.2958;
    camera.lookAt(target); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    focus = -new THREE.Vector3(HEAP.x - 0.03, 0.03, HEAP.z + 0.07).applyMatrix4(camera.matrixWorldInverse).z;
  }

  // ---------- the finished picture: many sharp ones averaged ----------
  let shot, still, stillDepth, bloom, dustRT, sum = [], bakeW = 0, bakeH = 0, baked = 0;
  const accU = { uNew: { value: null }, uOld: { value: null }, uDepth: { value: null }, uN: { value: 0 }, uInv: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, ...lightU };
  const accumulate = pass(`${NOISE}${LIGHT}
    uniform sampler2D uNew,uOld,uDepth; uniform float uN; uniform mat4 uInv; uniform vec3 uEye;
    void main(){ vec3 c=min(texture2D(uNew,vUv).rgb,vec3(9.)); vec4 w=uInv*vec4(vec3(vUv,texture2D(uDepth,vUv).r)*2.-1.,1.); vec3 end=w.xyz/w.w; if(end.x<${WIN.x}) end=mix(uEye,end,(uEye.x-(${WIN.x}))/(uEye.x-end.x));
      vec3 ray=end-uEye; float len=length(ray), z=0.; float j=fract(h21(gl_FragCoord.xy)+uN*.61803); const int N=14;
      for(int i=0;i<N;i++){ vec3 p=uEye+ray*((float(i)+j)/float(N)); float s=sunAt(p); if(s>0.){ float d=p.x-(${WIN.x}); z+=s*(.28+1.5*exp(-d*1.9))*(.7+.6*vn(p.xy*3.+p.z*2.)); } }
      vec4 now=vec4(c,z*len/float(N)); gl_FragColor=mix(texture2D(uOld,vUv),now,1./(uN+1.)); }`, accU);
  const copy = pass('uniform sampler2D uT; void main(){ gl_FragColor=texture2D(uT,vUv); }', { uT: { value: null } });
  const blurU = { uT: { value: null }, uD: { value: new THREE.Vector2() }, uCut: { value: 0 } };
  const blur = pass('uniform sampler2D uT; uniform vec2 uD; uniform float uCut; void main(){ vec3 s=vec3(0.); float w=0.; for(int i=-14;i<=14;i++){ float f=float(i)/14.; float g=exp(-f*f*4.5); s+=g*max(texture2D(uT,vUv+uD*f).rgb-uCut,0.); w+=g; } gl_FragColor=vec4(s/w,1.); }', blurU);

  function prepare() { // new size: everything the bake writes to
    const w = Math.max(1, Math.round(main.clientWidth * Math.min(devicePixelRatio, MAX_RATIO))), h = Math.max(1, Math.round(main.clientHeight * Math.min(devicePixelRatio, MAX_RATIO)));
    frameShot(w / h); if (w !== bakeW || h !== bakeH) {
      bakeW = w; bakeH = h; [shot, stillDepth, ...sum].forEach((t) => t?.dispose());
      const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
      shot = half(w, h, { depthBuffer: true, ...near }); shot.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      stillDepth = half(w, h, { depthBuffer: true, ...near }); stillDepth.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      sum = [0, 1].map(() => half(w, h, { type: THREE.FloatType, ...near }));
    }
    depthOnly(camera, stillDepth); baked = 0;
  }
  const P0 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), eye = new THREE.Vector3();
  function bakeOne() {
    const i = baked; placeLights(i);
    P0.copy(camera.projectionMatrix); eye.copy(camera.position); X.setFromMatrixColumn(camera.matrixWorld, 0); Y.setFromMatrixColumn(camera.matrixWorld, 1);
    const a = 6.283 * even(i, 0.8191725), r = Math.sqrt(even(i, 0.6710436)) * LENS_M / 2, dx = Math.cos(a) * r, dy = Math.sin(a) * r, e = camera.projectionMatrix.elements;
    camera.position.addScaledVector(X, dx).addScaledVector(Y, dy); camera.updateMatrixWorld();
    e[8] = -e[0] * dx / focus + (even(i, 0.7548777) - 0.5) * 2.4 / bakeW; e[9] = -e[5] * dy / focus + (even(i, 0.5698403) - 0.5) * 2.4 / bakeH; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    renderer.setRenderTarget(shot); renderer.clear(); renderer.render(scene, camera);
    accU.uNew.value = shot.texture; accU.uDepth.value = shot.depthTexture; accU.uOld.value = sum[0].texture; accU.uN.value = i; accU.uEye.value.copy(camera.position);
    accU.uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    draw(accumulate, sum[1]); sum.reverse(); baked++;
    camera.projectionMatrix.copy(P0); camera.projectionMatrixInverse.copy(P0).invert(); camera.position.copy(eye); camera.updateMatrixWorld();
  }
  function develop() { // sum -> filterable picture, plus the glow a lens adds round something this bright
    if (!still || still.width !== bakeW || still.height !== bakeH) { still?.dispose(); bloom?.dispose(); still = half(bakeW, bakeH); bloom = half(Math.ceil(bakeW / 6), Math.ceil(bakeH / 6)); }
    copy.uniforms.uT.value = sum[0].texture; draw(copy, still);
    const tmp = half(bloom.width, bloom.height), k = bakeW / bakeH;
    blurU.uT.value = still.texture; blurU.uCut.value = 0.9; blurU.uD.value.set(0.09 / Math.max(1, k * 0.6), 0); draw(blur, tmp); blurU.uT.value = tmp.texture; blurU.uCut.value = 0; blurU.uD.value.set(0, 0.09 * k / Math.max(1, k * 0.6)); draw(blur, bloom); tmp.dispose();
  }

  // ---------- moving air ----------
  // Every grain lives on the graphics chip: one row of texels per group, position + age in one texture, speed + life in the other.
  const WIDE = Math.min(innerWidth, innerHeight) < 600 ? 256 : 512, MASS = 512 / WIDE; // half as many on a phone, each worth two
  const DUST_ROWS = 128, BANK_ROWS = 224, BANKS = 4, ROWS = DUST_ROWS + BANK_ROWS * BANKS;
  const shaft = { a0: WIN.z0 - 0.12, a: WIN.z1 - WIN.z0 + 0.24, b0: WIN.y0 - 0.12, b: WIN.y1 - WIN.y0 + 0.24, t: 2.9 };
  // still air: five slow waves, each moving across its own direction, so nothing bunches up; the lengths never line up again
  const waves = [[2.1, 0.9, -1.4, 0.071], [-1.3, 2.9, 2.2, 0.113], [4.7, -2.3, 3.1, 0.197], [-6.1, 5.3, 4.9, 0.317], [9.7, 7.9, -8.3, 0.523]].map(([x, y, z, w], i) => {
    const d = new THREE.Vector3(x, y, z).cross(new THREE.Vector3(...[[0.3, 1, 0.2], [1, 0.1, 0.4], [0.2, 0.5, 1], [1, 0.6, -0.2], [-0.3, 1, 0.8]][i])).normalize().multiplyScalar(DRIFT_M_S * [1.1, 0.9, 0.7, 0.5, 0.35][i]); return [x, y, z, w * 3, d.x, d.y, d.z, i * 1.7]; });
  // rolling air: twelve sizes of swirl from 36 cm to 2 cm, the small ones weaker and quicker, each bent by the larger ones before it
  const swirls = Array.from({ length: 12 }, (_, i) => { const len = 0.36 * 0.77 ** i, y = 1 - 2 * ((i * 0.618 + 0.3) % 1), a = i * 2.39996, r = Math.sqrt(1 - y * y), k = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), d = k.clone().cross(new THREE.Vector3(Math.sin(i * 4.1), Math.cos(i * 2.7), Math.sin(i * 1.3 + 1))).normalize().multiplyScalar(0.75 * (len / 0.36) ** 0.36); k.multiplyScalar(6.283 / len); return { k, d, w: 1.1 * (0.36 / len) ** 0.64, len }; });
  const f1 = (v) => v.toFixed(5), v4 = (a) => `vec4(${a.map(f1).join(',')})`, GUSTS = 24;
  const gusts = []; let clock = 0, cloud = 0, bank = 0; const bankAge = new Array(BANKS).fill(99);
  const gust = (x, y, z, u, v, w, r, calm, ray) => { if (gusts.length >= GUSTS) gusts.shift(); gusts.push({ x, y, z, u, v, w, r, calm, ray }); };
  const list = () => Array.from({ length: GUSTS }, () => new THREE.Vector4());
  const near = { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, count: 2 };
  let state = [half(WIDE, ROWS, near), half(WIDE, ROWS, near)];
  const HASH = `uvec4 pcg(uvec4 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.w; v.y+=v.z*v.x; v.z+=v.x*v.y; v.w+=v.y*v.z; v^=v>>16u; v.x+=v.y*v.w; v.y+=v.z*v.x; v.z+=v.x*v.y; v.w+=v.y*v.z; return v; }
    vec4 rnd(ivec2 t,int n){ return vec4(pcg(uvec4(t.x,t.y,n,17)))/4294967296.; }`;
  const airU = { uPos: { value: null }, uVel: { value: null }, uClock: { value: 0 }, uMode: { value: 0 }, uBank: { value: new THREE.Vector2() }, uSeed: { value: 0 }, uG0: { value: list() }, uG1: { value: list() }, uG2: { value: list() }, uGN: { value: 0 } };
  const airPass = new THREE.ShaderMaterial({ uniforms: airU, depthTest: false, depthWrite: false, glslVersion: THREE.GLSL3, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `precision highp float; precision highp int;
    layout(location=0) out vec4 oPos; layout(location=1) out vec4 oVel;
    uniform sampler2D uPos,uVel; uniform float uClock,uSeed; uniform int uMode,uGN; uniform vec2 uBank; uniform vec4 uG0[${GUSTS}],uG1[${GUSTS}],uG2[${GUSTS}];
    ${NOISE}${HASH}
    const vec4 WK[5]=vec4[5](${waves.map((w) => v4(w.slice(0, 4)))}); const vec4 WD[5]=vec4[5](${waves.map((w) => v4(w.slice(4)))});
    const vec4 SK[12]=vec4[12](${swirls.map((s) => v4([s.k.x, s.k.y, s.k.z, s.w]))}); const vec4 SD[12]=vec4[12](${swirls.map((s) => v4([s.d.x, s.d.y, s.d.z, s.len]))});
    const vec3 S=vec3(${SUN.toArray().map(f1)});
    vec3 roll(vec3 p){ vec3 u=vec3(0.),q=p; for(int i=0;i<12;i++){ float s=sin(dot(SK[i].xyz,q)+SK[i].w*uClock+float(i)*1.9); u+=SD[i].xyz*s; q+=SD[i].xyz*SD[i].w*.13*s; } return u; }
    vec4 air(vec3 p){ vec3 u=vec3(0.); float stir=0.;
      for(int i=0;i<5;i++) u+=WD[i].xyz*sin(dot(WK[i].xyz,p)+WK[i].w*uClock+WD[i].w);
      for(int i=0;i<uGN;i++){ vec4 g=uG0[i]; vec3 v=uG1[i].xyz, r=p-g.xyz; float n=1.+uG1[i].w; r-=uG1[i].w*dot(r,uG2[i].xyz)*uG2[i].xyz; // a small rolling ring: forward in the middle, back round the outside
        float s=dot(r,r)/(g.w*g.w); if(s>5.) continue; float f=exp(-s); u+=f*(v*(1.-n*s)+r*n*dot(r,v)/(g.w*g.w)); stir+=f*length(v); }
      return vec4(u,stir); }
    vec3 inShaft(vec3 k){ float t=k.x*${f1(shaft.t)}; return vec3(${f1(WIN.x)}+t*S.x, ${f1(shaft.b0)}+k.y*${f1(shaft.b)}+t*S.y, ${f1(shaft.a0)}+k.z*${f1(shaft.a)}+t*S.z); }
    void main(){ ivec2 id=ivec2(gl_FragCoord.xy); vec4 a=rnd(id,0),b=rnd(id,1),P=texelFetch(uPos,id,0),V=texelFetch(uVel,id,0); vec3 p=P.xyz,v=V.xyz; float age=P.w,life=V.w;
      bool dust=id.y<${DUST_ROWS};
      if(uMode==1){ // first fill: dust gathers in streaks and leaves gaps, it is never spread evenly
        if(!dust){ oPos=vec4(0.,-5.,0.,0.); oVel=vec4(0.); return; }
        float best=-1.; for(int i=0;i<5;i++){ vec4 c=rnd(id,10+i); vec3 q=inShaft(c.xyz); float n=fbm(q.xy*3.1+q.z*1.7)*fbm(q.zy*4.3+q.x+9.)+c.w*.07; if(n>best){ best=n; p=q; } }
        oPos=vec4(p,1.); oVel=vec4(0.,0.,0.,1.); return; }
      if(uMode==2&&!dust){ oPos=vec4(0.,-5.,0.,0.); oVel=vec4(0.); return; }
      if(float(id.y)>=uBank.x&&float(id.y)<uBank.y){ // a clap: flour leaves in uneven fingers, most of it low and slow, a little of it fast
        vec4 c=rnd(id,20+int(uSeed*997.)),d=rnd(id,1020+int(uSeed*997.)); float th=c.x*6.2832; vec2 o=vec2(cos(th),sin(th)); float far=vn(o*1.7+uSeed*31.), fing=vn(o*5.5+uSeed*57.); far=mix(.35,1.15,smoothstep(.2,.8,far))*mix(.45,1.2,smoothstep(.25,.75,fing));
        float el=mix(.12,1.35,pow(c.y,1.5)), sp=far*mix(.12,1.9,pow(c.z,1.5))*mix(.8,1.2,d.z); bool lump=b.x<.05; if(lump){ sp*=.75; el=mix(.7,1.4,c.y); }
        float r=.075*sqrt(c.w); p=vec3(${f1(HEAP.x)}+o.x*r,.004+${f1(HEAP.h)}*max(0.,1.-r*r/.0150),${f1(HEAP.z)}+o.y*r);
        oPos=vec4(p,-.09*d.x*d.x); oVel=vec4(vec3(o.x*cos(el),sin(el),o.y*cos(el))*sp,(5.+11.*d.y)*mix(1.,.3,smoothstep(.45,1.,c.z))); return; }
      if(life<=0.){ oPos=P; oVel=V; return; }
      const float dt=${f1(STEP)};
      if(!dust&&age<0.){ oPos=vec4(p,age+dt); oVel=V; return; }
      vec4 w=air(p); vec3 u=w.xyz; float lag,sink; vec3 ro=roll(p);
      if(dust){ float big=pow(a.x,7.); lag=.03+.12*b.y; sink=.0006+.005*big+.002*b.z; u+=ro*(.007+.75*w.w); }
      else if(b.x<.05){ lag=.4; sink=1.5; age+=dt; } // small lumps: thrown up, fall straight back
      else { age+=dt; lag=mix(.17,.03,smoothstep(.15,.9,age)); sink=(.006+.05*b.y*b.y)*smoothstep(.3,1.5,age); u+=ro*(.3*exp(-age/.55)+.07*exp(-age/2.6)+.012+.4*w.w); u+=vec3(.012,.004,.006)*smoothstep(1.,3.,age); }
      v+=(u-vec3(0.,sink,0.)-v)*min(1.,dt/lag); p+=v*dt;
      if(dust){ // leaves one dark side of the shaft, comes in again at the other
        float t=(p.x-(${f1(WIN.x)}))/S.x; vec3 k=vec3(t/${f1(shaft.t)},(p.y-t*S.y-(${f1(shaft.b0)}))/${f1(shaft.b)},(p.z-t*S.z-(${f1(shaft.a0)}))/${f1(shaft.a)}); vec3 f=fract(k); if(any(notEqual(floor(k),vec3(0.)))){ p=inShaft(f); }
        age=min(1.,min(f.x*17.,(1.-f.x)*8.)); }
      else { life-=dt; vec2 h=p.xz-vec2(${f1(HEAP.x)},${f1(HEAP.z)}); float top=p.x<${f1(BENCH.x1)}&&p.z<${f1(BENCH.z1)}&&p.z>${f1(BENCH.z0)}?.002+${f1(HEAP.h)}*max(0.,1.-dot(h,h)/.0150):-9.;
        if(p.y<top){ p.y=top; v*=vec3(.8,0.,.8); life-=dt*(age>.35?30.:6.); }
        if(life<=0.) p.y=-5.; }
      oPos=vec4(p,age); oVel=vec4(v,life); }` });
  function move(mode) { airU.uMode.value = mode; airU.uPos.value = state[0].textures[0]; airU.uVel.value = state[0].textures[1]; draw(airPass, state[1]); state.reverse(); airU.uMode.value = 0; airU.uBank.value.set(-1, -1); }

  function clap() {
    if (bankAge[bank] > 7) { airU.uBank.value.set(DUST_ROWS + bank * BANK_ROWS, DUST_ROWS + (bank + 1) * BANK_ROWS); airU.uSeed.value = rnd(); bankAge[bank] = 0; bank = (bank + 1) % BANKS; } // never take flour that is still thick in the air: it would blink out
    const lean = rnd() * 6.283;
    gust(HEAP.x, 0.07, HEAP.z, Math.cos(lean) * 0.08, 0.3, Math.sin(lean) * 0.08, 0.075, 0.45);
    for (let k = 0; k < 6; k++) { const a = lean + k * 1.047 + rnd() * 0.7, s = span(0.12, 0.5); gust(HEAP.x + Math.cos(a) * 0.1, 0.045, HEAP.z + Math.sin(a) * 0.1, Math.cos(a) * s, 0.05, Math.sin(a) * s, span(0.05, 0.1), 0.8); }
    cloud = 15; wake();
  }
  function settle() { move(2); cloud = 0; bankAge.fill(99); gusts.length = 0; }

  function step() {
    clock += STEP; cloud = Math.max(0, cloud - STEP); for (let i = 0; i < BANKS; i++) bankAge[i] += STEP;
    for (let i = gusts.length; i--;) { const g = gusts[i], k = Math.exp(-STEP / g.calm); g.x += g.u * 0.45 * STEP; g.y += g.v * 0.45 * STEP; g.z += g.w * 0.45 * STEP; g.u *= k; g.v *= k; g.w *= k; g.r += 0.035 * STEP; if (g.u * g.u + g.v * g.v + g.w * g.w < 2e-5) gusts.splice(i, 1); }
    gusts.forEach((g, i) => { airU.uG0.value[i].set(g.x, g.y, g.z, g.r); airU.uG1.value[i].set(g.u, g.v, g.w, g.ray ? 1 : 0); if (g.ray) airU.uG2.value[i].set(g.ray.x, g.ray.y, g.ray.z, 0); });
    airU.uGN.value = gusts.length; airU.uClock.value = clock; move(0);
  }

  // ---------- drawing dust ----------
  const shade = half(1024, 512), GRAIN = 5.4e-7; // GRAIN: how much one grain of flour covers, square metres
  const dustU = { uA: { value: 1 }, uSize: { value: new THREE.Vector2() }, uFocus: { value: 1.9 }, uTime: { value: 0 }, uDepth: { value: null }, uNF: { value: new THREE.Vector2(0.05, 12) }, uP0: { value: null }, uP1: { value: null }, uV1: { value: null }, uShade: { value: shade.texture }, uFrom: { value: 0 }, ...lightU };
  const GET = `precision highp int; uniform sampler2D uP0,uP1,uV1; uniform float uA,uFocus,uTime; uniform vec2 uSize; uniform int uFrom; ${HASH}
    vec3 old,now; vec4 S0,S1; ivec2 fetch(){ int n=gl_VertexID+uFrom; ivec2 t=ivec2(n%${WIDE},n/${WIDE}); S1=texelFetch(uP1,t,0); now=S1.xyz; old=texelFetch(uP0,t,0).xyz; if(distance(old,now)>.12) old=now; return t; }`;
  const DEPTH = 'uniform sampler2D uDepth; uniform vec2 uNF; float sceneZ(vec2 uv){ float d=texture2D(uDepth,uv).r*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x)); }';
  const over = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor };
  const grains = (count, material) => { const g = new THREE.BufferGeometry(); g.setDrawRange(0, count); const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: dustU, ...over, ...material })); m.frustumCulled = false; return m; };
  const specks = grains(WIDE * DUST_ROWS, { blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `${GET}${LIGHT}${DEPTH} varying vec4 vS; varying vec4 vD; varying float vI;
      void main(){ ivec2 id=fetch(); vec4 a=rnd(id,0),b=rnd(id,1),c=rnd(id,2); vec3 p=mix(old,now,uA); vec4 v=viewMatrix*vec4(p,1.); float d=-v.z; gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; vI=0.; vS=vec4(0.); vD=vec4(0.);
        if(d<.12) return; float lit=sunAt(p)*S1.w; if(lit<.01) return; vec4 e=projectionMatrix*v; vec2 s=e.xy/e.w; if(any(greaterThan(abs(s),vec2(1.05)))||sceneZ(s*.5+.5)<d-.004) return;
        float F=projectionMatrix[1][1]*uSize.y*.5; vec4 e2=projectionMatrix*(viewMatrix*vec4(p-(now-old)*.55,1.)); vec2 trail=(s-e2.xy/e2.w)*uSize*.5; float len=length(trail);
        bool lint=b.w<.004; float big=pow(a.x,40.), size=(.18+.4*a.y+1.5*big)*.0011; float body=size*F/d, coc=${LENS_M}*abs(1./d-1./uFocus)*F, r=.5*sqrt(body*body+coc*coc+1.5);
        float turn=c.x*6.283+uTime*(.3+c.y*2.2), flash=c.z<.3?.35+5.*pow(max(0.,sin(turn)*sin(turn*.37+c.w*6.)),14.):.8+.2*sin(turn); // flat flakes catch the sun for a moment, round grains hardly change
        float I=lit*(.02+.22*pow(a.z,6.)+1.5*pow(a.w,160.)+.5*big)*flash*4.2*min(1.,body*body/(4.*r*r)*2.4); if(lint) I=lit*.2;
        len=min(len,3.*r); I=I/(1.+.45*I)*2.*r/(2.*r+len)*sqrt(${f1(MASS)}); if(I<.004) return; vI=I;
        float half_=len*.5; vec2 dir=len>.4?normalize(trail):vec2(1.,0.); if(lint){ half_=max((.0007+.0028*c.x*c.x)*F/d*abs(cos(turn*.4)),half_); dir=vec2(cos(turn*.23),sin(turn*.23)); r=max(.75,r*.6); }
        float R=r+half_+1.; vS=vec4(r,half_,smoothstep(2.4,5.,r)*(1.-smoothstep(.25,1.2,len/r)),R); vD=vec4(dir,lint?(b.z-.5)*.8*(1.-smoothstep(1.2,2.2,r)):0.,c.w); gl_PointSize=2.*R; gl_Position=vec4(s,0.,1.); }`,
    fragmentShader: `varying vec4 vS; varying vec4 vD; varying float vI;
      void main(){ vec2 q=(gl_PointCoord*2.-1.)*vec2(1.,-1.)*vS.w; q=vec2(dot(q,vD.xy),dot(q,vec2(-vD.y,vD.x))); q.y+=vD.z*(q.x*q.x/max(vS.y,1.)-vS.y*.5); q.x=max(abs(q.x)-vS.y,0.); float d=length(q)/vS.x;
        float a=atan(q.y,q.x), fine=exp(-d*d*2.4), rim=1.+.05*sin(a*2.+vD.w*6.), disc=(1.-smoothstep(1.-2.2/vS.x,1.+.6/vS.x,d*rim))*(.7+.3*smoothstep(.3,.95,d));
        gl_FragColor=vec4(vec3(1.,.77,.47)*vI*mix(fine,disc*.55,vS.z),0.); }` });
  const flourAt = `float thick(float age,float life){ return smoothstep(0.,.05,age)*smoothstep(0.,5.,life); }`;
  const flourAir = grains(WIDE * BANK_ROWS * BANKS, { blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `${GET}${LIGHT}${DEPTH}${flourAt} uniform sampler2D uShade; varying vec4 vC;
      void main(){ ivec2 id=fetch(); gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; vC=vec4(0.); if(now.y<-1.||S1.w<=0.) return; float life=texelFetch(uV1,id,0).w; vec4 b=rnd(id,1),c=rnd(id,2); vec3 p=mix(old,now,uA);
        vec4 v=viewMatrix*vec4(p,1.); float d=-v.z; vec4 e=projectionMatrix*v; vec2 s=e.xy/e.w; float gap=sceneZ(s*.5+.5)-d; if(d<.12||gap<-.004) return;
        float F=projectionMatrix[1][1]*uSize.y*.5; bool lump=b.x<.05, grit=b.x<.075; float r=lump?.0007:grit?.0011:.004+.0125*(1.-exp(-S1.w*1.3)), m=GRAINS*(.5+c.x);
        float coc=.5*${LENS_M}*abs(1./d-1./uFocus)*F, px=sqrt(pow(r*F/d,2.)+coc*coc+.6), a=m*pow(F/d,2.)/(2.1*px*px)*thick(S1.w,life); if(lump) a*=2.; if(a<.0025){ if(c.y>a/.0025) return; a=.0025; } // too faint a grain is rounded away and tints the cloud: draw fewer, each a little stronger
        
        vec3 k=(uSunMat*vec4(p,1.)).xyz*.5+.5; vec2 t=texture2D(uShade,k.xy).rg; float left=t.r>.002?exp(-1.1*t.r*smoothstep(-.012,.016,k.z-t.g/t.r)):1.;
        vec3 col=vec3(1.,.775,.5)*sunAt(p)*left*2.1+vec3(.225,.17,.116)*.8; vC=vec4(col*a,a); gl_PointSize=px*4.; gl_Position=vec4(s,0.,1.); }`.replaceAll('GRAINS', (GRAIN * MASS).toExponential(3)),
    fragmentShader: 'varying vec4 vC; void main(){ vec2 q=gl_PointCoord*4.-2.; float d=dot(q,q); if(d>4.) discard; gl_FragColor=vC*max(0.,exp(-d*1.5)-.0025); }' });
  // the same flour seen from the sun: how thick it is, and how far along the ray, for its shade on itself and on the bench
  const shadeScene = new THREE.Scene().add(grains(WIDE * BANK_ROWS * BANKS, { blendDst: THREE.OneFactor,
    vertexShader: `${GET}${flourAt} varying float vT; void main(){ ivec2 id=fetch(); vT=0.; gl_PointSize=5.; gl_Position=vec4(2.,2.,2.,1.); if(now.y<-1.||S1.w<=0.) return; vT=thick(S1.w,texelFetch(uV1,id,0).w)*${f1(GRAIN * MASS / (0.003125 ** 2) / 12.5)}; gl_Position=projectionMatrix*viewMatrix*vec4(mix(old,now,uA),1.); }`,
    fragmentShader: 'varying float vT; void main(){ vec2 q=gl_PointCoord*2.-1.; float t=vT*max(0.,1.-dot(q,q))*1.27; gl_FragColor=vec4(t,t*gl_FragCoord.z,0.,0.); }' }));
  flourAir.renderOrder = -1; for (const m of [flourAir, shadeScene.children[0]]) m.onBeforeRender = () => { dustU.uFrom.value = WIDE * DUST_ROWS; m.material.uniformsNeedUpdate = true; };
  specks.onBeforeRender = () => { dustU.uFrom.value = 0; specks.material.uniformsNeedUpdate = true; };
  const dustScene = new THREE.Scene().add(flourAir, specks);

  const lastU = { uStill: { value: null }, uBloom: { value: null }, uDust: { value: null }, uTime: dustU.uTime, uAspect: { value: 1 }, uWords: { value: new THREE.Vector4() }, uShade: { value: shade.texture }, uCloud: { value: 0 }, uDepth: dustU.uDepth, uInv: { value: new THREE.Matrix4() }, ...lightU };
  const finish = pass(`#define SOFT
${NOISE}${LIGHT} uniform sampler2D uStill,uBloom,uDust,uShade,uDepth; uniform float uCloud; uniform mat4 uInv;
    uniform float uTime,uAspect; uniform vec4 uWords;
    void main(){ vec4 s=texture2D(uStill,vUv), d=texture2D(uDust,vUv);
      if(uCloud>0.){ vec4 w=uInv*vec4(vec3(vUv,texture2D(uDepth,vUv).r)*2.-1.,1.); vec3 p=w.xyz/w.w, k=(uSunMat*vec4(p,1.)).xyz*.5+.5; // the cloud stands in the sun's way
        vec2 t=texture2D(uShade,k.xy).rg; if(t.r>.01&&p.x>${WIN.x}&&all(greaterThan(k.xy,vec2(.01)))&&all(lessThan(k.xy,vec2(.99)))) s.rgb*=1.-.78*(1.-exp(-t.r*smoothstep(-.004,.014,k.z-t.g/t.r)))*sunAt(p); }
      vec2 q=vUv*vec2(uAspect,1.);
      vec2 o=max(abs(vUv-uWords.xy)-uWords.zw-.012,0.)*vec2(uAspect,1.); float words=exp(-dot(o,o)*900.); d*=1.-words; // no specks between the letters
      float slow=vn(q*3.1+vec2(uTime*.021,-uTime*.013))*.6+vn(q*7.3-vec2(uTime*.017,uTime*.029))*.4;
      vec3 c=s.rgb*(1.-d.a)+vec3(1.,.76,.47)*s.a*(.6+.8*slow)*.2+d.rgb+texture2D(uBloom,vUv).rgb*.09;
      float lum=dot(c,vec3(.21,.72,.07)); c*=mix(1.,.085/max(lum,.085),exp(-dot(o,o)*110.)); vec2 e=vUv-.5; // strong light is held down behind the words, weak light left alone
      c*=1.-.55*dot(e,e); c*=1.+(h21(gl_FragCoord.xy)-.5)*.05; gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(h21(gl_FragCoord.xy+17.)-.5)/255.; }`, lastU, { toneMapped: true });

  // ---------- running ----------
  let raf = 0, last = 0, spare = 0, skip = 1, count = 0, userPaused = false, paused = reduced.matches, seen = true, shown = false, scale = 1, calls = 0, tris = 0;
  const active = () => !lost && !document.hidden && seen;
  const ratio = () => Math.min(devicePixelRatio, MAX_RATIO) * scale;
  function size() {
    const w = Math.max(1, Math.round(main.clientWidth * ratio())), h = Math.max(1, Math.round(main.clientHeight * ratio()));
    if (canvas.width !== w || canvas.height !== h || !dustRT) { renderer.setSize(w, h, false); dustRT?.dispose(); dustRT = half(w, h);
      const b = main.getBoundingClientRect(), t = main.querySelector('header').getBoundingClientRect();
      lastU.uWords.value.set((t.left + t.width / 2 - b.left) / b.width, 1 - (t.top + t.height / 2 - b.top) / b.height, t.width / 2 / b.width, t.height / 2 / b.height); }
  }
  function render(blend) {
    renderer.info.reset(); size(); const any = flourAir.visible = cloud > 0; lastU.uCloud.value = +any;
    dustU.uP0.value = state[1].textures[0]; dustU.uP1.value = state[0].textures[0]; dustU.uV1.value = state[0].textures[1];
    dustU.uA.value = blend; dustU.uSize.value.set(dustRT.width, dustRT.height); dustU.uFocus.value = focus; dustU.uTime.value = clock + blend * STEP; dustU.uDepth.value = stillDepth.depthTexture;
    renderer.setClearColor(0, 0); if (any) { renderer.setRenderTarget(shade); renderer.clear(); renderer.render(shadeScene, sunCam); lastU.uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); }
    renderer.setRenderTarget(dustRT); renderer.clear(); renderer.render(dustScene, camera);
    lastU.uStill.value = still.texture; lastU.uBloom.value = bloom.texture; lastU.uDust.value = dustRT.texture; lastU.uAspect.value = main.clientWidth / main.clientHeight; draw(finish, null);
    calls = renderer.info.render.calls; tris = renderer.info.render.triangles;
  }

  // slow frames: a coarser picture; undone when it does not help, tried again after a rest
  let gaps = [], before = 0, judged = 0;
  function judge(gap, now) {
    if (baked < SAMPLES || gap > 200 || now < judged) return; gaps.push(gap); if (gaps.length < 50) return;
    const m = gaps.sort((a, b) => a - b)[25]; gaps = [];
    if (before) { if (m > before * 0.92) scale = Math.min(1, scale / 0.8), judged = now + 20000; before = 0; } else if (m > 22 && scale > 0.6) { before = m; scale *= 0.8; } else if (m < 17.5 && scale < 1) { scale = Math.min(1, scale / 0.8); judged = now + 20000; }
  }
  let hz = [], fence = null, batch = 1;
  function frame(now) {
    raf = 0; if (!active()) return; const gap = last ? now - last : 16.7;
    if (hz && last) { hz.push(gap); if (hz.length === 40 && baked === SAMPLES) { skip = Math.max(1, Math.floor(1000 / hz.sort((a, b) => a - b)[20] / 55)); hz = null; } else if (hz.length >= 40) hz = []; }
    raf = requestAnimationFrame(frame); if (!hz && ++count % skip) return; last = now;
    if (baked < SAMPLES) {
      // the next batch goes out only when the graphics chip has finished the last one; it grows while that keeps up
      const busy = fence && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED; let many = 0;
      if (busy || gap > 25) batch = 1; else batch = Math.min(5, batch + 0.34);
      if (!busy) { if (fence) gl.deleteSync(fence); for (; many < Math.floor(batch) && baked < SAMPLES; many++) bakeOne(); fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); }
      if (baked === SAMPLES || (baked >= FIRST_LOOK && !shown) || (many && baked % 24 < many && baked > FIRST_LOOK)) develop();
      if (baked < FIRST_LOOK && !shown) return;
      // hidden: draw the flour once, so the first clap does not stall
      if (!shown) { shown = true; cloud = 1; render(1); cloud = 0; render(1); setTimeout(() => { main.classList.remove('waiting'); main.classList.add('ready'); }, 40); }
    }
    if (!paused) { spare += Math.min(gap, 100) / 1000; while (spare >= STEP) { step(); spare -= STEP; } judge(gap, now); }
    render(paused ? 1 : spare / STEP); label();
    if (paused && baked === SAMPLES) { cancelAnimationFrame(raf); raf = 0; last = 0; }
    if (calm()) { waiting.splice(0).forEach((f) => f()); }
  }
  const wake = () => { if (!raf && active()) { last = 0; raf = requestAnimationFrame(frame); } };
  const calm = () => shown && baked === SAMPLES && (paused || (!gusts.length && !cloud)), waiting = [];

  // ---------- hand ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(), hit = new THREE.Vector3(), from = new THREE.Vector3(), view = new THREE.Vector3(), centre = new THREE.Vector3(0, 0.25, 0.05); let had = false, since = 0;
  const aim = (e) => { const b = canvas.getBoundingClientRect(); ndc.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(ndc, camera); };
  const heapBall = new THREE.Sphere(new THREE.Vector3(HEAP.x, 0.02, HEAP.z), 0.125);
  canvas.addEventListener('pointermove', (e) => {
    const all = e.getCoalescedEvents?.() ?? []; for (const one of all.length ? all : [e]) { aim(one); plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(view), centre); if (ray.ray.intersectPlane(plane, hit)) sweep(hit, one.timeStamp / 1000); }
    canvas.style.cursor = ray.ray.intersectsSphere(heapBall) ? 'pointer' : 'default';
  });
  for (const n of ['pointerleave', 'pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => { if (n === 'pointerleave' || e.pointerType !== 'mouse') had = false; });
  canvas.addEventListener('pointerdown', () => { had = false; });
  canvas.addEventListener('click', (e) => { aim(e); if (ray.ray.intersectsSphere(heapBall)) press(); });
  const push = new THREE.Vector3();
  function sweep(to, now) { // speed comes from the hand's own clock, not from the frames; one small push every STIR_M of the way
    if (paused || !had || now - since > 0.4) { had = !paused; from.copy(to); since = now; return; }
    push.subVectors(to, from); const d = push.length(); if (d < STIR_M) return;
    const v = Math.min(PUSH_MAX_M_S, d / Math.max(now - since, 0.004) * 0.5), n = Math.min(12, Math.floor(d / STIR_M)); view.subVectors(to, camera.position).normalize(); push.multiplyScalar(1 / d);
    for (let i = 1; i <= n; i++) gust(from.x + push.x * d * i / n, from.y + push.y * d * i / n, from.z + push.z * d * i / n, push.x * v, push.y * v, push.z * v, PUSH_RADIUS_M, PUSH_CALM_S, view.clone());
    from.copy(to); since = now;
  }
  // while still (paused or reduced motion) a clap jumps straight to the cloud in the air, and a second one to clear air
  function press() {
    if (paused) { if (cloud > 0) settle(); else { clap(); for (let i = 0; i < 66; i++) step(); } } else clap();
    $('say').textContent = paused ? (cloud > 0 ? 'A cloud of flour hangs in the light.' : 'The flour has settled.') : 'A puff of flour rises and slowly settles.'; label(); wake();
  }
  const text = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  function label() { text($('pause'), paused ? 'Play' : 'Pause'); text($('clap'), paused && cloud > 0 ? 'Let it settle' : 'Clap the flour'); if (!lost) text($('line'), paused && cloud > 0 ? 'Held still. Tap the flour to let it settle, or press Play.' : paused ? 'Held still. Tap the flour to see the puff, or press Play and stir the dust.' : 'Sweep through the light to stir the dust. Tap the flour to send up a puff.'); }
  $('clap').addEventListener('click', press);
  $('pause').addEventListener('click', () => { paused = userPaused = !paused; spare = 0; label(); wake(); });
  reduced.addEventListener('change', () => { paused = reduced.matches || userPaused; spare = 0; label(); wake(); });
  document.addEventListener('visibilitychange', wake);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(main);
  let later = 0; new ResizeObserver(() => { if (!shown) { prepare(); return; } clearTimeout(later); later = setTimeout(() => { if (Math.abs(main.clientWidth * Math.min(devicePixelRatio, MAX_RATIO) - bakeW) < 1 && Math.abs(main.clientHeight * Math.min(devicePixelRatio, MAX_RATIO) - bakeH) < 1) return; shown = false; batch = 1; prepare(); wake(); }, 180); }).observe(main);

  $('controls').hidden = false;               // takes its room now, seen once the picture is ready
  prepare();
  // the shader made depends on what is drawn into, so each is prepared for its own target
  renderer.setRenderTarget(shot); await renderer.compileAsync(scene, camera); await renderer.compileAsync(dustScene, camera); await renderer.compileAsync(shadeScene, sunCam);
  for (const m of [accumulate, copy, blur]) { quad.material = m; await renderer.compileAsync(quadScene, quadCam); }
  renderer.setRenderTarget(null); quad.material = finish; await renderer.compileAsync(quadScene, quadCam);
  move(1); for (let i = 0; i < 40; i++) step(); // the air is already moving when the curtain opens
  label(); wake();
  window.__scene = { stats: () => ({ drawCalls: calls, triangles: tris, pixelRatio: ratio(), running: !!raf }), settle: () => new Promise((r) => { if (calm()) r(); else waiting.push(r); }) };
}
