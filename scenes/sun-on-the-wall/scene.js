import * as THREE from 'three';
import { sunAt, toSun, sunColour, skyLight, riseAndSet, clockText, FACES } from './sun.js';
import { ROOM, WIN, CHAIR, RAIL, chair, rail, skirting, merge } from './build.js';
import { BASE, NOISE, SUNLIGHT, TRACE, EYE, TREE, REACH, SUN_HALF, f } from './light.js';
import * as SKINS from './skins.js';

// ---------- numbers to tune ----------
const FROM = 6.4, TO = 17;      // the day on the slider, clock hours: first light to dusk
const START = 13.3;               // time shown once the opening move has come to rest
const DAY_S = 34;                 // seconds for "Play the day"
const QUICK = 5;                  // how much faster the clock runs in the morning, while the sun is behind the visitor
const STEP = 1 / 120;
const HAND_S = 0.05, COAST_S = 0.35, COAST_MAX = 1.5; // how late the sun follows the hand; how long it runs on afterwards; fastest start of that, hours a second
const HOURS_PER_WIDTH = 7;        // dragging across the whole picture
const GLIDE = 5;                  // how quickly it goes to a tapped place or a pressed key, share of the way per second
const KEY_H = 1 / 6;              // one press of an arrow key: ten minutes
const CALM_S = 1.3;               // the leaves outside go quiet after the last movement
const EYE_S = 0.35, EYE_PART = 0.77; // how fast, and how far, the eye gets used to the light (1 would make dusk as bright as noon)
const LATE_DARK = 0.35, LATE_BRIGHT = 0.7; // furthest the eye may lag: the picture is never darker or brighter than it should be by more than this, e-fold (0.69 is one stop)
const KEY = 0.17;                 // brightness the eye aims for
const RAYS = 1024;                // paths from every point of the room to find what it sees
const LOOKS = 512;                // points on the window for the light of the sky
const STILLS = 16;                // pictures averaged once everything rests
const MAX_RATIO = 1.5;

const $ = (id) => document.getElementById(id);
const main = $('scene'), canvas = $('c');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = THREE.MathUtils.clamp, V3 = THREE.Vector3;

try { await start(); } catch (e) { console.warn(e); goFlat('This browser cannot draw the moving picture. This is a still picture of it.'); }

async function start() {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float') || !gl.getExtension('OES_texture_float_linear')) return goFlat('This browser cannot draw the moving picture. This is a still picture of it.');
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false });
  renderer.info.autoReset = false; renderer.autoClear = false;
  let lost = false;
  canvas.addEventListener('webglcontextlost', () => { lost = true; cancelAnimationFrame(raf); goFlat('The moving picture stopped. This is a still picture of it. Reload the page to try again.'); });
  const small = Math.min(innerWidth, innerHeight) < 600;

  // ---------- full-screen passes ----------
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)));
  quad.frustumCulled = false; const quadScene = new THREE.Scene().add(quad), quadCam = new THREE.Camera();
  const pass = (fragmentShader, uniforms = {}, more = {}) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 vUv;\n' + fragmentShader, ...more });
  const draw = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); };
  const half = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  const dots = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  const table = (array, w, h) => { const t = new THREE.DataTexture(array, w, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };

  function paint(code, area, w, h, step, turn = 0, repeat = false) {
    return [0, 1].map((data) => {
      const wrap = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, t = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: wrap, wrapT: wrap });
      t.texture.anisotropy = 8; const m = pass(SKINS.skin(code, area, data, step), { uTurn: { value: turn } }); draw(m, t); m.dispose(); return t.texture;
    });
  }
  const { AREAS } = SKINS, S = small ? 0.5 : 1;
  const wallSkin = paint(SKINS.WALL, AREAS.wall, 2560 * S, 1868 * S, 0.0022), sideSkin = paint(SKINS.WALL, AREAS.wall, 1280, 934, 0.003, 1);
  const floorSkin = paint(SKINS.FLOOR, AREAS.floor, 3072 * S, 3238 * S, 0.0012), timberSkin = paint(SKINS.TIMBER, AREAS.timber, 2048, 1024, 0.0008, 0, true), paintSkin = paint(SKINS.PAINT, AREAS.paint, 2048, 512, 0.001, 0, true);

  // ---------- the room ----------
  const theChair = chair(), theRail = rail(), board = skirting();
  const meshes = [theChair.geometry, theRail.geometry, board];

  // Points that receive light. First flat maps of the walls, then every corner point of every thing, then the points that pass light on.
  const W = 128, maps = [[0, 0, 72, 52], [72, 0, 56, 52], [0, 52, 52, 40], [52, 52, 32, 24], [84, 52, 32, 32]]; // far wall, floor, left wall, window wall, ceiling
  const first = 92 * W; let total = first; for (const g of meshes) { const at = new Float32Array(g.attributes.position.count); for (let i = 0; i < at.length; i++) at[i] = total + i; g.setAttribute('at', new THREE.BufferAttribute(at, 1)); total += at.length; }
  const gap = small ? 0.27 : 0.225, grid = [[ROOM.r - ROOM.l, ROOM.h], [ROOM.r - ROOM.l, ROOM.f], [ROOM.f, ROOM.h], [ROOM.f, ROOM.h, 2], [ROOM.r - ROOM.l, ROOM.f, 2], [ROOM.r - ROOM.l, ROOM.h, 2]].map(([a, b, k = 1]) => [Math.round(a / gap / k) + 1, Math.round(b / gap / k) + 1]);
  const offs = []; let NODES = 0; for (const [a, b] of grid) { offs.push(NODES); NODES += a * b; } const SPECIAL = NODES; NODES = Math.ceil((NODES + 5) / 4) * 4;
  const node0 = Math.ceil(total / W) * W; total = node0 + NODES; const H = Math.ceil(total / W), K = NODES / 4;
  const pos = new Float32Array(W * H * 4), nrm = new Float32Array(W * H * 4);
  const N6 = [[0, 0, 1], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, -1]], { l, r, h: high, f: front } = ROOM;
  const onSide = (s, u, v, deep) => [[l + u * (r - l), v * high, 0], [l + u * (r - l), 0, v * deep], [l, v * high, u * deep], [r, v * high, u * deep], [l + u * (r - l), high, v * deep], [l + u * (r - l), v * high, front]][s];
  const put = (i, p, n, k) => { pos.set([...p, k], i * 4); nrm.set([...n, 0], i * 4); };
  maps.forEach(([x, y, w, h], s) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put((y + j) * W + x + i, onSide(s, (i + 0.5) / w, (j + 0.5) / h, REACH), N6[s], s); });
  for (const g of meshes) { const p = g.attributes.position, n = g.attributes.normal, a = g.attributes.at.array; for (let i = 0; i < p.count; i++) put(a[i], [p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)], 6); }
  grid.forEach(([a, b], s) => { for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) put(node0 + offs[s] + j * a + i, onSide(s, clamp(i / (a - 1), 0.004, 0.996), clamp(j / (b - 1), 0.004, 0.996), front), N6[s], s); });
  const wx = r + 0.09, wz = (WIN.z0 + WIN.z1) / 2, wy = (WIN.y0 + WIN.y1) / 2;
  [[[CHAIR.x, 0.47, CHAIR.z], [0, 1, 0]], [[wx, WIN.y0 + 0.003, wz], [0, 1, 0]], [[wx, WIN.y1 - 0.003, wz], [0, -1, 0]], [[wx, wy, WIN.z0 + 0.003], [0, 0, 1]], [[wx, wy, WIN.z1 - 0.003], [0, 0, -1]]].forEach(([p, n], i) => put(node0 + SPECIAL + i, p, n, 7 + i));
  const posT = table(pos, W, H), nrmT = table(nrm, W, H);

  // fine maps for the light of the sky and the dark where things touch
  const FW = 1024, FH = 1104, FEET = 0.82, fine = [[0, 0, 480, 350], [0, 350, 480, 506], [480, 0, 506, 350], [480, 350, 256, 180], [740, 350, 200, 210], [480, 562, 542, 540]]; // the last one: the boards under the chair, 1.5 mm a point
  const fpos = new Float32Array(FW * FH * 4); fine.forEach(([x, y, w, h], s) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) fpos.set(s < 5 ? [...onSide(s, (i + 0.5) / w, (j + 0.5) / h, REACH), s] : [CHAIR.x + ((i + 0.5) / w - 0.5) * FEET, 0, CHAIR.z + ((j + 0.5) / h - 0.5) * FEET, 1], ((y + j) * FW + x + i) * 4); });
  const fposT = table(fpos, FW, FH);

  const vec4s = (list) => ({ value: list.map((v) => new THREE.Vector4(...v)) });
  const traceU = { uRails: { value: 1 }, uRA: vec4s(theChair.rods.map(([a, , q]) => [a.x, a.y, a.z, q * 0.94])), uRB: vec4s(theChair.rods.map(([, b]) => [b.x, b.y, b.z, 0])), uBC: vec4s(theChair.boxes.map(([c, , t]) => [c.x, c.y, c.z, -t])), uBH: vec4s(theChair.boxes.map(([, h]) => [h.x, h.y, h.z, 0])),
    uPA: vec4s(theRail.rods.map(([a, , q]) => [a.x, a.y, a.z, q * 0.94])), uPB: vec4s(theRail.rods.map(([, b]) => [b.x, b.y, b.z, 0])) };
  const TRACER = TRACE(theChair.rods.length, theChair.boxes.length, theRail.rods.length);

  // light of the sky through the window: r from the west half, g from the east half, b from the ground and the houses; a = how open the point is to the room
  const skyU = { uPos: { value: null }, uNrm: { value: nrmT }, uFrom: { value: 0 }, ...traceU, uRails: { value: 1 } };
  const skyPass = pass(`${BASE}${TRACER} uniform sampler2D uPos,uNrm; uniform float uFrom;
    vec3 side(float k){ return k<.5?vec3(0,0,1):k<1.5?vec3(0,1,0):k<2.5?vec3(1,0,0):k<3.5?vec3(-1,0,0):vec3(0,-1,0); }
    void main(){ ivec2 id=ivec2(gl_FragCoord.xy); vec4 P=texelFetch(uPos,id,0); vec3 n=P.w<4.5&&uFrom>=0.&&textureSize(uPos,0).x>500?side(P.w):texelFetch(uNrm,id,0).xyz; if(dot(n,n)<.5) discard;
      vec3 p=P.xyz+n*.0045; vec4 s=vec4(0.); vec3 ta,tb; frame(n,ta,tb);
      for(int i=0;i<16;i++){ float k=uFrom+float(i)+1.; vec2 x=fract(.5+k*vec2(.7548776662,.5698402910));
        { vec3 q=vec3(XS0,mix(WY0,WY1,x.y),mix(WZ0,WZ1,x.x)),d=q-p; float r2=dot(d,d); d/=sqrt(r2); float c=dot(n,d);
          if(c>0.&&d.x>.01){ vec3 a=p+d*((XR-p.x)/d.x),o=p+d*((XO-p.x)/d.x),e=p+d*((XS1-p.x)/d.x); bool open=(p.x>XR||(a.y>WY0&&a.y<WY1&&a.z>WZ0&&a.z<WZ1))&&o.y>WY0&&o.y<WY1&&o.z>WZ0&&o.z<WZ1;
            for(int j=0;j<2;j++){ vec2 g=(j==0?q.zy:e.zy)-vec2(WZ0,WY0); vec2 f=abs(fract(g/PANE+.5)-.5)*PANE; if(min(f.x,f.y)<BAR||min(g.x,g.y)<EDGE||min(WZ1-WZ0-g.x,WY1-WY0-g.y)<EDGE) open=false; }
            if(open&&things(p,d)>50.){ float el=asin(clamp(d.y,-1.,1.)),w=smoothstep(-.8,.8,d.z/max(length(d.xz),1e-3)),v=c*d.x/r2*(WZ1-WZ0)*(WY1-WY0)*.9*(1.-pow(1.-d.x,4.5));
              float up=smoothstep(.07,.12,el+.05*sin(d.z*9.)); float L=.55+.9*exp(-3.*max(el,0.)); s.rgb+=v*vec3(L*w*up,L*(1.-w)*up,1.-up); } } }
        { vec2 y=fract(.5+k*vec2(.7548776662,.5698402910)*1.6180339887); float R=sqrt(y.x),a=6.2831853*y.y; vec3 d=ta*R*cos(a)+tb*R*sin(a)+n*sqrt(1.-y.x); float t=things(p,d); s.a+=smoothstep(0.,1.,min(t/.9,1.)); } }
      gl_FragColor=s/float(${LOOKS}); }`, skyU, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true });
  const skyFine = half(FW, FH), skyPts = half(W, H);

  // what every point sees of every other: paths from the point, each adding its share to the place it lands on
  const NODE = `const int NX[6]=int[6](${grid.map((g) => g[0])}),NY[6]=int[6](${grid.map((g) => g[1])}),NO[6]=int[6](${offs});`;
  const TALL = 4096, cols = Math.ceil(total / TALL), seesU = { uPos: { value: posT }, uNrm: { value: nrmT }, uBegin: { value: 0 }, ...traceU, uRails: { value: 0 } }, sees = half(K * cols, TALL, dots);
  const seesPass = new THREE.ShaderMaterial({ uniforms: seesU, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `${BASE}${NOISE}${TRACER}${NODE} uniform sampler2D uPos,uNrm; uniform int uBegin; varying vec4 vC;
      float share; int part; int near(int s,vec2 uv){ vec2 n=vec2(NX[s]-1,NY[s]-1),q=clamp(uv,0.,1.)*n,i=min(floor(q),n-1.),k=q-i,o=vec2(part&1,part>>1); i+=o; k=mix(1.-k,k,o); share=k.x*k.y; return NO[s]+int(i.y)*NX[s]+int(i.x); }
      void main(){ int id=gl_VertexID, r=uBegin+id/${RAYS * 4}, s=(id/4)%${RAYS}; part=id%4; share=part==0?1.:0.; gl_PointSize=1.; gl_Position=vec4(3.,3.,0.,1.); vC=vec4(0.);
        ivec2 t=ivec2(r%${W},r/${W}); vec3 n=texelFetch(uNrm,t,0).xyz; if(dot(n,n)<.5) return; vec3 p=texelFetch(uPos,t,0).xyz+n*.0045,a,b; frame(n,a,b);
        vec2 x=fract(.5+float(s+1)*vec2(.7548776662,.5698402910)); if(r<${first}) x=fract(x+vec2(h21(vec2(t)),h21(vec2(t)+37.))); float R=sqrt(x.x),w=6.2831853*x.y; vec3 d=a*R*cos(w)+b*R*sin(w)+n*sqrt(1.-x.x);
        vec3 k=vec3(d.x>0.?(XR-p.x)/d.x:(XL-p.x)/d.x,d.y>0.?(YH-p.y)/d.y:-p.y/d.y,d.z>0.?(ZF-p.z)/d.z:-p.z/d.z); int hit; float m=things(p,d);
        if(p.x>XR){ // from inside the depth of the window
          if(d.x>0.) return; }
        float q=min(k.x,min(k.y,k.z)); if(m<q&&m<50.){ vec3 h=p+d*m; hit=h.z<.12&&h.y>1.5?near(0,vec2((h.x-XL)/(XR-XL),h.y/YH)):${SPECIAL}; }
        else { vec3 h=p+d*q; if(q==k.x){ if(d.x<0.) hit=near(2,vec2(h.z/ZF,h.y/YH));
              else if(h.z>WZ0&&h.z<WZ1&&h.y>WY0&&h.y<WY1){ vec3 o=h+d*((XS0-XR)/d.x); if(o.z>WZ0&&o.z<WZ1&&o.y>WY0&&o.y<WY1) return; vec3 e=vec3(0.,d.y>0.?(WY1-h.y)/d.y:(WY0-h.y)/d.y,d.z>0.?(WZ1-h.z)/d.z:(WZ0-h.z)/d.z); hit=${SPECIAL}+(e.y<e.z?(d.y>0.?2:1):(d.z>0.?4:3)); }
              else hit=near(3,vec2(h.z/ZF,h.y/YH)); }
          else if(q==k.y) hit=near(d.y>0.?4:1,vec2((h.x-XL)/(XR-XL),h.z/ZF)); else hit=near(d.z>0.?5:0,vec2((h.x-XL)/(XR-XL),h.y/YH)); }
        vec2 c=vec2(hit/4+(r/${TALL})*${K},r%${TALL}); gl_Position=vec4((c+.5)/vec2(${K * cols}.,${TALL}.)*2.-1.,0.,1.); int g=hit%4; vC=vec4(g==0,g==1,g==2,g==3)*share/${RAYS}.; if(share<=0.) gl_Position=vec4(3.,3.,0.,1.); }`,
    fragmentShader: 'varying vec4 vC; void main(){ gl_FragColor=vC; }' });
  const seesPts = new THREE.Points(new THREE.BufferGeometry(), seesPass); seesPts.frustumCulled = false; const seesScene = new THREE.Scene().add(seesPts);

  // ---------- light that changes: the sun on the passing-on points, then round the room ----------
  const sunU = { uS: { value: new V3(1, 0.5, 0) }, uTree: { value: null }, uVeil: { value: 1 } }, tint = { uSun: { value: new V3() }, uWest: { value: new V3() }, uEast: { value: new V3() }, uLand: { value: new V3() } };
  const PAINTS = `vec3 paintOf(int s,vec3 p){ if(s==1) return vec3(.235,.165,.105); if(s==7) return vec3(.17,.10,.055); if(s>7) return vec3(.66,.64,.59); if(s==4) return vec3(.82,.80,.76); if(s==3||s==5) return vec3(.70,.67,.60); return p.y<.14?vec3(.45,.45,.41):vec3(.765,.75,.70); }`;
  const nodeU = { uPos: { value: posT }, uNrm: { value: nrmT }, ...traceU, uRails: { value: 0 }, ...sunU };
  const onNodes = half(K, 1, dots), nodePass = pass(`${BASE}${NOISE}${SUNLIGHT}${TRACER} uniform sampler2D uPos,uNrm;
    float at(vec3 p){ float v=sunThrough(p); return v>0.&&things(p,uS)<50.?0.:v; }
    float one(int j){ int i=${node0}+j; ivec2 t=ivec2(i%${W},i/${W}); vec4 P=texelFetch(uPos,t,0); vec3 n=texelFetch(uNrm,t,0).xyz; if(dot(n,n)<.5||uS.x<=0.) return 0.; float c=dot(n,uS),v=0.,g=0.;
      if(P.w<6.){ if(c<=0.) return 0.; vec3 a=abs(n.x)>.5?vec3(0,0,1):vec3(1,0,0),b=abs(n.y)>.5?vec3(0,0,1):vec3(0,1,0); for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ vec2 o=vec2(x,y)/3.; float w=(1.-abs(o.x))*(1.-abs(o.y)); vec3 p=P.xyz+(a*o.x+b*o.y)*${f(gap)}+n*.003; if(p.x<XL||p.y<0.||p.z<0.||p.x>XR) continue; g+=w; v+=w*at(p); } return c*v/max(g,.01); }
      if(P.w<7.5){ for(int k=0;k<${theChair.rods.length};k++){ float m=distance(uRA[k].xyz,uRB[k].xyz)*uRA[k].w*3.; g+=m; v+=m*.32*at((uRA[k].xyz+uRB[k].xyz)*.5+uS*.02); } for(int k=0;k<9;k++){ vec3 p=vec3(${f(CHAIR.x)}+float(k%3-1)*.12,.456,${f(CHAIR.z)}+float(k/3-1)*.12); g+=.018; v+=.018*uS.y*at(p); } return v/g; }
      if(c<=0.) return 0.; for(int k=0;k<24;k++){ vec2 o=vec2(float(k%4)+.5,float(k/4)+.5)/vec2(4.,6.); vec3 p=P.w<8.5?vec3(XR+o.x*.165,P.y,mix(WZ0,WZ1,o.y)):vec3(XR+o.x*.165,mix(WY0,WY1,o.y),P.z); v+=sunThrough(p); } return c*v/24.; }
    void main(){ int k=int(gl_FragCoord.x)*4; gl_FragColor=vec4(one(k),one(k+1),one(k+2),one(k+3)); }`, nodeU);
  // three rows: red, green, blue, four points to a pixel
  const glow = [0, 1].map(() => half(K, 3, dots)), roundU = { uPos: { value: posT }, uNrm: { value: nrmT }, uSky: { value: skyPts.texture }, uOn: { value: onNodes.texture }, uSees: { value: sees.texture }, uGlow: { value: null }, uGo: { value: 0 }, ...tint };
  const roundPass = pass(`${BASE}${PAINTS} uniform sampler2D uPos,uNrm,uSky,uOn,uSees,uGlow; uniform float uGo; uniform vec3 uSun,uWest,uEast,uLand;
    void main(){ ivec2 q=ivec2(gl_FragCoord.xy); int c=q.y; vec4 on=texelFetch(uOn,ivec2(q.x,0),0); vec3 way=vec3(uWest[c],uEast[c],uLand[c]); vec4 e=on*uSun[c],alb;
      int row[4]; for(int j=0;j<4;j++){ int i=${node0}+q.x*4+j; row[j]=i; ivec2 t=ivec2(i%${W},i/${W}); vec4 P=texelFetch(uPos,t,0); e[j]+=dot(texelFetch(uSky,t,0).rgb,way); alb[j]=dot(texelFetch(uNrm,t,0).xyz,vec3(1.))==0.?0.:paintOf(int(P.w+.5),P.xyz)[c]; }
      if(uGo>0.) for(int k=0;k<${K};k++){ vec4 g=texelFetch(uGlow,ivec2(k,c),0); if(dot(g,g)==0.) continue; for(int j=0;j<4;j++) e[j]+=dot(g,texelFetch(uSees,ivec2(k+(row[j]/${TALL})*${K},row[j]%${TALL}),0)); }
      gl_FragColor=alb*e; }`, roundU);
  const back = half(W, H), backU = { uSees: { value: sees.texture }, uGlow: { value: null } }; // light thrown back by the room, at every receiving point
  const backPass = pass(`${BASE} uniform sampler2D uSees,uGlow; void main(){ ivec2 q=ivec2(gl_FragCoord.xy); int i=q.y*${W}+q.x; if(i>=${node0}) discard; int x=(i/${TALL})*${K},y=i%${TALL}; vec3 e=vec3(0.);
    for(int k=0;k<${K};k++){ vec4 m=texelFetch(uSees,ivec2(k+x,y),0); e+=vec3(dot(m,texelFetch(uGlow,ivec2(k,0),0)),dot(m,texelFetch(uGlow,ivec2(k,1),0)),dot(m,texelFetch(uGlow,ivec2(k,2),0))); } gl_FragColor=vec4(e,1.); }`, backU);

  // the flat maps carry a little chance noise from the paths: smoothed inside each map, never across its edge
  const smooth = half(W, H), smoothPass = pass(`uniform sampler2D uIn; void main(){ ivec2 q=ivec2(gl_FragCoord.xy); if(q.y>=92){ gl_FragColor=texelFetch(uIn,q,0); return; } ivec4 b=ivec4(0); ${maps.map(([x, y, w, h]) => `if(q.x>=${x}&&q.x<${x + w}&&q.y>=${y}&&q.y<${y + h}) b=ivec4(${x},${y},${x + w - 1},${y + h - 1});`).join(' ')} vec4 s=vec4(0.); float n=0.;
    for(int y=-3;y<=3;y++) for(int x=-3;x<=3;x++){ ivec2 p=q+ivec2(x,y); if(any(lessThan(p,b.xy))||any(greaterThan(p,b.zw))) continue; float w=exp(-float(x*x+y*y)/4.5); s+=w*texelFetch(uIn,p,0); n+=w; } gl_FragColor=s/max(n,1e-4); }`, { uIn: { value: back.texture } });

  back.scissorTest = smooth.scissorTest = true;

  // ---------- the tree outside, as the sun sees it: leaves, then every gap spread to the size of the sun ----------
  const leafRT = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false, format: THREE.RedFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), treeRT = new THREE.WebGLRenderTarget(400, 400, { depthBuffer: false, format: THREE.RedFormat, type: THREE.HalfFloatType });
  const LEAVES = 12000, leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, uniforms: { uAir: { value: 0 }, uGust: { value: 0 } },
    vertexShader: `attribute vec4 seed; varying vec2 q; varying float w; uniform float uAir,uGust; void main(){ q=position.xy; w=seed.w; vec3 c=instanceMatrix[3].xyz; float swing=uGust*(sin(uAir*1.3+seed.x*2.+c.x*.8)*.045+sin(uAir*2.9+seed.y*6.)*.018)*(.4+.35*max(0.,c.y+1.)); mat2 m=mat2(instanceMatrix); float a=uGust*.35*sin(uAir*5.1+seed.z*40.); m=mat2(cos(a),sin(a),-sin(a),cos(a))*m; gl_Position=vec4((c.xy+m*position.xy+vec2(swing,-.35*abs(swing)))/${f(TREE.wide / 2)},0.,1.); }`,
    fragmentShader: 'varying vec2 q; varying float w; void main(){ float d=w>.5?abs(q.y)-1.:length(vec2(q.x,q.y/(1.-.35*q.x)))-1.; float a=1.-smoothstep(-.12,.12,d); gl_FragColor=vec4(vec3(1.-a),1.); }' }), LEAVES);
  { let s = 5; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, side = () => rnd() - 0.5; const seeds = new Float32Array(LEAVES * 4), m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), R = TREE.wide / 2; let n = 0;
    const one = (x, y, a, w, h, seed) => { if (n < LEAVES) { m.compose(new V3(x, y, 0), q.setFromEuler(e.set(0, 0, a)), new V3(w, h, 1)); leaves.setMatrixAt(n, m); seeds.set(seed, n++ * 4); } };
    // boughs come in from the trunk on the right and droop; twigs leave them on both sides; leaves hang on the twigs, thinner towards the end, as in late October
    const bough = (x, y, a, len, w, deep) => { const bits = 7; for (let i = 0; i < bits; i++) { const l = len / bits, X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l, wide = w * (1 - 0.6 * i / bits); one((x + X) / 2, (y + Y) / 2, a, l * 0.53, wide, [x, y, 0, 1]);
      if (deep > 0) for (let k = 0; k < 2; k++) if (rnd() < 0.86) bough(X, Y, a + (k ? 1 : -1) * (0.5 + 0.5 * rnd()), len * (0.2 + 0.22 * rnd()) * (1.25 - 0.5 * i / bits), wide * 0.45, deep - 1);
      if (deep === 0) for (let k = 0; k < 8; k++) if (rnd() < 0.55) { const big = 0.014 + 0.016 * rnd(); one(X + side() * 0.34, Y - 0.05 + side() * 0.3, rnd() * 6.28, big, big * (0.4 + 0.5 * rnd()), [X, Y, rnd(), 0]); } // small single leaves: one alone is only a breath of shade, many together leave round spots of sun
      x = X; y = Y; a += side() * 0.34 + 0.035; } };
    for (const [y, a, len] of [[-0.75, 2.75, 3.6], [-0.1, 2.95, 4.1], [0.55, 2.7, 4.3], [1.3, 2.9, 3.9], [2.1, 2.95, 4.2], [2.9, 3.25, 3.4]]) bough(R * 1.02, y, a, len, 0.03, 2);
    leaves.count = n; leaves.geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4)); leaves.frustumCulled = false; }
  const leafScene = new THREE.Scene().add(leaves), blurU = { uLeaf: { value: leafRT.texture } };
  const discPass = pass(`uniform sampler2D uLeaf; void main(){ float s=0.; for(int i=0;i<48;i++){ float r=sqrt((float(i)+.5)/48.),a=2.39996*float(i); s+=textureLod(uLeaf,vUv+vec2(cos(a),sin(a))*r*${f((TREE.away + 2.4) * SUN_HALF / TREE.wide)},1.5).r; } s/=48.; vec2 e=min(vUv,1.-vUv); gl_FragColor=vec4(mix(1.,s,smoothstep(0.,.05,min(e.x,e.y))),0.,0.,1.); }`, blurU);
  sunU.uTree.value = treeRT.texture;
  function blowTree(air, gust) { leaves.material.uniforms.uAir.value = air; leaves.material.uniforms.uGust.value = gust; renderer.setRenderTarget(leafRT); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.render(leafScene, quadCam); draw(discPass, treeRT); }

  // ---------- shadows of the chair and of the pegs, seen from the sun ----------
  const depthMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying float z; void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); z=gl_Position.z*.5+.5; }', fragmentShader: 'varying float z; void main(){ gl_FragColor=vec4(z,0.,0.,1.); }' });
  const caster = (g, w, h) => { const d = new THREE.DepthTexture(w, h, THREE.FloatType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    return { scene: new THREE.Scene().add(Object.assign(new THREE.Mesh(g, depthMat), { frustumCulled: false })), cam: new THREE.OrthographicCamera(), rt: new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, format: THREE.RedFormat, depthTexture: d, ...dots }), mat: new THREE.Matrix4(), size: new V3() }; };
  const chairShade = caster(theChair.geometry, small ? 1024 : 1536, small ? 1024 : 1536), railShade = caster(theRail.geometry, 4096, 256);
  const X = new V3(), Y = new V3(), Z = new V3(), rot = new THREE.Matrix4();
  function castFrom(c, middle, along, w, h, deep) { Z.copy(sunU.uS.value); X.copy(along).addScaledVector(Z, -along.dot(Z)).normalize(); Y.crossVectors(Z, X); rot.makeBasis(X, Y, Z); c.cam.quaternion.setFromRotationMatrix(rot); c.cam.position.copy(middle).addScaledVector(Z, deep / 2);
    Object.assign(c.cam, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2, near: 0, far: deep }); c.cam.updateProjectionMatrix(); c.cam.updateMatrixWorld(); c.mat.multiplyMatrices(c.cam.projectionMatrix, c.cam.matrixWorldInverse); c.size.set(w, h, deep);
    renderer.setRenderTarget(c.rt); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.render(c.scene, c.cam); }

  // ---------- what the visitor sees ----------
  const mirror = half(16, 16, { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const eyeU = { uExpose: { value: 1 }, uEye: { value: new V3() }, uFlip: { value: 1 }, uTurnJ: { value: 0 }, uGlow: { value: null }, uOn: { value: onNodes.texture }, uMirror: { value: mirror.texture }, uSize: { value: new THREE.Vector2() }, uTan: { value: 1 }, uBack: { value: smooth.texture }, uSkyF: { value: skyFine.texture }, uSkyP: { value: skyPts.texture },
    uChairM: { value: chairShade.mat }, uChairD: { value: chairShade.rt.texture }, uChairC: { value: chairShade.rt.depthTexture }, uRailM: { value: railShade.mat }, uRailD: { value: railShade.rt.texture }, uRailC: { value: railShade.rt.depthTexture }, uChairS: { value: chairShade.size }, uRailS: { value: railShade.size }, ...sunU, ...tint };
  const rect = (list, w, h) => `vec4[${list.length}](${list.map(([x, y, a, b]) => `vec4(${f(x / w)},${f(y / h)},${f(a / w)},${f(b / h)})`)})`;
  const LOOK = /* glsl */`${BASE}${NOISE}${SUNLIGHT}${EYE}
    precision highp sampler2DShadow;
    uniform sampler2D uMap,uData,uMirror,uBack,uSkyF,uSkyP,uChairD,uRailD; uniform sampler2DShadow uChairC,uRailC; uniform mat4 uChairM,uRailM; uniform vec3 uChairS,uRailS,uEye,uSun,uWest,uEast,uLand; uniform vec2 uSize; uniform float uFlip,uTurnJ,uTan; uniform sampler2D uGlow,uOn;
    varying vec3 vP,vN,vB; varying vec4 vS; varying vec2 vT;
    const vec4 COARSE[5]=${rect(maps, W, H)}, FINE[6]=${rect(fine, FW, FH)};
    vec4 onMap(sampler2D t,vec4 r,vec2 uv){ vec2 e=.5/(r.zw*vec2(textureSize(t,0))); return texture2D(t,r.xy+clamp(uv,e,1.-e)*r.zw); }
    float shade(sampler2D D,sampler2DShadow C,mat4 M,vec3 size,vec3 p,float off){ vec3 q=(M*vec4(p,1.)).xyz*.5+.5; if(any(lessThan(q,vec3(.001)))||any(greaterThan(q.xy,vec2(.999)))) return 1.; q.z=min(q.z,1.)-off/size.z; vec2 k=1./size.xy; float wide=${SUN_HALF}*uVeil*size.z*.95,z=0.,n=0.;
      for(int i=0;i<14;i++){ float r=sqrt((float(i)+.5)/14.),a=2.39996*float(i)+uTurnJ; float d=textureLod(D,q.xy+vec2(cos(a),sin(a))*r*wide*q.z*k,0.).r; if(d<q.z){ z+=d; n+=1.; } } if(n==0.) return 1.;
      float w=max(${SUN_HALF}*uVeil*size.z*(q.z-z/n),1.3*size.x/float(textureSize(D,0).x)),s=0.; for(int i=0;i<28;i++){ float r=sqrt((float(i)+.5)/28.),a=2.39996*float(i)+uTurnJ; s+=textureLod(C,vec3(q.xy+vec2(cos(a),sin(a))*r*w*k,q.z),0.); } return s/28.; }
    float ggx(vec3 n,vec3 v,vec3 l,float r){ vec3 h=normalize(v+l); float a=r*r,a2=a*a,nh=max(dot(n,h),0.),nl=max(dot(n,l),0.),nv=max(dot(n,v),1e-3),d=nh*nh*(a2-1.)+1.,k=a*.5; return a2/(PI*d*d)*.25/((nl*(1.-k)+k)*(nv*(1.-k)+k)); }
    float fres(float c){ return .04+.96*pow(1.-clamp(c,0.,1.),5.); }
    vec3 skyAt(vec3 d){ float el=asin(clamp(d.y,-1.,1.)),w=smoothstep(-.8,.8,d.z/max(length(d.xz),1e-3)); float up=smoothstep(.07,.12,el+.05*sin(d.z*9.)); return mix(uLand*(.75+.5*vn(d.zy*vec2(30.,40.)/max(d.x,.2))),(uWest*w+uEast*(1.-w))*(.55+.9*exp(-3.*max(el,0.))),up); }
    vec3 windowIn(vec3 p,vec3 r,float rough){ if(r.x<.02) return vec3(0.); vec3 q=p+r*((XS0-p.x)/r.x); float w=.01+rough*rough*1.1*(XS0-p.x)/r.x; vec2 a=smoothstep(vec2(WZ0,WY0)-w,vec2(WZ0,WY0)+w,q.zy)*(1.-smoothstep(vec2(WZ1,WY1)-w,vec2(WZ1,WY1)+w,q.zy)); vec2 g=abs(fract((q.zy-vec2(WZ0,WY0))/PANE+.5)-.5)*PANE; float b=min(smoothstep(BAR-w,BAR+w,g.x),smoothstep(BAR-w,BAR+w,g.y)); return a.x*a.y*mix(b,.85,smoothstep(.03,.12,w))*skyAt(normalize(r+vec3(0.,.02,0.))); }`;
  const PARTS = {
    wall: (s) => `vec2 uv=${['vec2((vP.x-XL)/(XR-XL),vP.y/YH)', 'vec2((vP.x-XL)/(XR-XL),vP.z/REACH)', 'vec2(vP.z/REACH,vP.y/YH)', 'vec2(vP.z/REACH,vP.y/YH)', 'vec2((vP.x-XL)/(XR-XL),vP.z/REACH)'][s]};
      float near=1.; vec4 c0=onMap(uSkyP,COARSE[${s}],uv),c1=onMap(uSkyF,FINE[${s}],uv); ${s === 1 ? `{ vec2 k=(vP.xz-vec2(${f(CHAIR.x)},${f(CHAIR.z)}))/${f(FEET)}; float at=1.-smoothstep(.42,.49,max(abs(k.x),abs(k.y))); if(at>0.){ c1=mix(c1,onMap(uSkyF,FINE[5],k+.5),at); near=mix(1.,pow(clamp(c1.a/max(c0.a,.05),0.,1.),1.4),at); const vec2 FOOT[4]=vec2[4](${theChair.rods.slice(0, 4).map(([, b]) => `vec2(${f(b.x)},${f(b.z)})`)}); float d=1.; for(int i=0;i<4;i++) d=min(d,distance(vP.xz,FOOT[i])); near*=1.-.62*exp(-max(d-.0095,0.)/.0055)-.24*exp(-max(d-.01,0.)/.045); c1.rgb*=1.-.7*exp(-max(d-.0095,0.)/.0055); } }` : ''} vec3 sky=c1.rgb, back=onMap(uBack,COARSE[${s}],uv).rgb*clamp(c1.a/max(c0.a,.05),0.,1.15)*near; vec3 A=${['vec3(1,0,0)', 'vec3(1,0,0)', 'vec3(0,0,1)', 'vec3(0,0,1)', 'vec3(1,0,0)'][s]},B=${['vec3(0,1,0)', 'vec3(0,0,1)', 'vec3(0,1,0)', 'vec3(0,1,0)', 'vec3(0,0,1)'][s]}; vec2 tuv=${s === 1 ? 'uv' : s === 4 ? 'uv*.8' : s === 0 ? 'uv' : 'vec2(vP.z/(XR-XL),uv.y)'};`,
    thing: 'vec3 sky=vS.rgb, back=vB, A=normalize(cross(vN,vec3(.31,.87,.38))),B=cross(vN,A); vec2 tuv=vT;' };
  const look = ([map, data], part, more = '', { shade = '1.', spec = '' } = {}) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...eyeU, uMap: { value: map }, uData: { value: data } },
    vertexShader: `${BASE} varying vec3 vP,vN,vB; varying vec4 vS; varying vec2 vT; uniform sampler2D uBack,uSkyP; uniform float uFlip; ${part === 'thing' ? 'attribute float at;' : ''}
      void main(){ vP=position; vN=normal; vT=uv; ${part === 'thing' ? `int i=int(at+.5); ivec2 t=ivec2(i%${W},i/${W}); vB=texelFetch(uBack,t,0).rgb; vS=texelFetch(uSkyP,t,0);` : 'vB=vec3(0.); vS=vec4(0.);'} gl_Position=projectionMatrix*viewMatrix*vec4(position*vec3(1.,uFlip,1.),1.); }`,
    fragmentShader: `${LOOK}
      void main(){ if(uFlip<0.&&vP.y<.0) discard; if(uS.x>.03) gPix=.5*fwidth(vP.zy-vP.x*uS.zy/uS.x); ${part === 'thing' ? PARTS.thing : PARTS.wall(part)}
        vec4 m=texture2D(uMap,tuv),d=texture2D(uData,tuv); vec3 col=m.rgb*m.rgb; vec2 sl=(d.xy-.5)/2.5; float rough=d.z; vec3 N=normalize(vN), n=normalize(N-(A*sl.x+B*sl.y)*BUMP); vec3 eye=vec3(uEye.x,uEye.y*uFlip,uEye.z); vec3 v=normalize(eye-vP);
        ${more}
        vec3 w=normalize(vec3(XS0,${f(wy)},${f(wz)})-vP); float lean=clamp(max(dot(n,w),0.)/max(dot(N,w),.09),.25,2.2); sky*=lean; // unevenness turns a little towards or away from the window
        float c=max(dot(n,uS),0.)*smoothstep(-.02,.06,dot(N,uS)),sun=0.; if(c>0.){ sun=sunThrough(vP); if(sun>0.) sun*=SHADE; }
        vec3 e=uSun*sun*c+uWest*sky.r+uEast*sky.g+uLand*sky.b+back; vec3 L=col/PI*e*OPEN;
        float F=fres(dot(n,v)); L+=uSun*sun*c*min(ggx(n,v,uS,max(rough,.16)),6.)*fres(dot(normalize(v+uS),v));
        MORE
        gl_FragColor=vec4(uFlip<0.?L:curve(L),vP.y); }`
      .replace('*BUMP', '').replace('SHADE', part === 'thing' ? shade : part === 0 ? 'shade(uChairD,uChairC,uChairM,uChairS,vP,.0015)*shade(uRailD,uRailC,uRailM,uRailS,vP,.0008)' : part === 1 || part === 2 ? 'shade(uChairD,uChairC,uChairM,uChairS,vP,.0015)' : '1.')
      .replace('OPEN', part === 'thing' ? 'mix(.55,1.,smoothstep(0.,.7,vS.a))' : '1.').replace('MORE', spec) });
  const GLOSS = 'vec3 R=reflect(-v,n); L+=(windowIn(vP,R,rough)+back/PI*(.6+.4*R.y)*vS.a)*F*(1.-rough)*1.5;';
  const FLOORSPEC = `{ vec2 s=gl_FragCoord.xy/uSize; float dist=length(eye-vP); vec2 o=sl*vec2(.55,1.6)*vec2(1.,1.)/max(dist*uTan,.3)*.35; float up=max(textureLod(uMirror,s+o,5.).a,.02); float cone=rough*rough*.9*up/(max(v.y,.15)*dist*uTan)*uSize.y*.5; float lod=clamp(log2(max(cone,1.)),0.,6.);
      vec3 g=vec3(0.); float gw=0.; for(int i=-3;i<=3;i++){ float t=float(i)/3.; float k=exp(-t*t*2.); g+=k*textureLod(uMirror,clamp(s+o+vec2(0.,t*cone*2.2/uSize.y),0.,1.),lod).rgb; gw+=k; } L+=g/gw*F*(1.-rough)*.8; }`;
  const flatMat = [look(wallSkin, 0), look(floorSkin, 1, '', { spec: FLOORSPEC }), look(sideSkin, 2), look(sideSkin, 3), look(sideSkin, 4)];
  const plane = (s) => { const P = [], I = [], U = []; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.push(...onSide(s, u, v, front)); U.push(u, v); } I.push(0, 1, 2, 0, 2, 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => N6[s]), 3)); g.setIndex(I); return g; };
  function quads(list) { const P = [], N = [], I = []; for (const { p, n } of list) { const k = P.length / 3; for (const q of p) { P.push(...q); N.push(...n); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); return g; }
  function windowWall() { const { y0, y1, z0, z1 } = WIN, ys = [0, y0, y1, high], zs = [0, z0, z1, front], list = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (i !== 1 || j !== 1) list.push({ n: N6[3], p: [[ys[i], zs[j]], [ys[i], zs[j + 1]], [ys[i + 1], zs[j + 1]], [ys[i + 1], zs[j]]].map(([y, z]) => [r, y, z]) }); return quads(list); }
  function sash() { const { y0, y1, z0, z1, edge, bar, cols, rows, thick } = WIN, box = (a, b, c, d) => new THREE.BoxGeometry(thick, d - c, b - a).translate(r + WIN.sash + thick / 2, (c + d) / 2, (a + b) / 2), list = [box(z0, z0 + edge, y0, y1), box(z1 - edge, z1, y0, y1), box(z0, z1, y0, y0 + edge), box(z0, z1, y1 - edge, y1)];
    for (let i = 1; i < cols; i++) { const z = z0 + (z1 - z0) * i / cols; list.push(box(z - bar, z + bar, y0, y1)); } for (let i = 1; i < rows; i++) { const y = y0 + (y1 - y0) * i / rows; list.push(box(z0, z1, y - bar, y + bar)); } return merge(list); }
  const world = new THREE.Scene(), add = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; world.add(o); return o; };
  const sides = flatMat.map((m, s) => add(s === 3 ? windowWall() : plane(s), m)), floor = sides[1];
  // the window: the sides of the thick wall, the painted sash, and the sky behind it. Real shapes, so their edges are as smooth as the chair's
  const nook = (code) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: eyeU, vertexShader: 'varying vec3 vP,vN; uniform float uFlip; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position*vec3(1.,uFlip,1.),1.); }',
    fragmentShader: `${LOOK.replace('varying vec3 vP,vN,vB; varying vec4 vS; varying vec2 vT;', 'varying vec3 vP,vN;')} vec3 around(){ return onMap(uBack,COARSE[3],vec2(vP.z/REACH,vP.y/YH)).rgb; }
      void main(){ if(uS.x>.03) gPix=.5*fwidth(vP.zy-vP.x*uS.zy/uS.x); vec3 n=normalize(vN),L; float sun=uS.x>.03?sunThrough(vP+n*.002)*max(dot(n,uS),0.):0.; ${code} gl_FragColor=vec4(uFlip<0.?L:curve(L),vP.y); }` });
  add(quads([[1, WIN.y0, 0], [-1, WIN.y1, 0], [1, WIN.z0, 1], [-1, WIN.z1, 1]].map(([n, at, z]) => ({ n: z ? [0, 0, n] : [0, n, 0], p: [[r, 0], [r + WIN.sash, 0], [r + WIN.sash, 1], [r, 1]].map(([x, k]) => z ? [x, WIN.y0 + k * (WIN.y1 - WIN.y0), at] : [x, at, WIN.z0 + k * (WIN.z1 - WIN.z0)]) }))),
    nook(`int j=${SPECIAL}+(n.y>.5?1:n.y<-.5?2:n.z>.5?3:4); for(int c=0;c<3;c++) L[c]=texelFetch(uGlow,ivec2(j/4,c),0)[j%4]; vec3 lime=vec3(.66,.64,.59); L=max(L-lime*uSun*texelFetch(uOn,ivec2(j/4,0),0)[j%4],0.)*(.65+.7*(vP.x-XR)/(XS0-XR)); L=(L*(.95+.10*vn(vec2(vP.x+vP.z,vP.y)*19.))+lime*uSun*sun)/PI;`));
  add(sash(), nook('vec3 sky=uWest*.5+uEast*.5+uLand; float out_=1.-abs(n.x); L=vec3(.55,.55,.5)*(.92+.12*vn(vP.zy*vec2(60.,9.)))/PI*(around()*1.1+sky*.55*out_*smoothstep(XS0-.01,XS1,vP.x)+uSun*sun);'));
  add(quads([{ n: [-1, 0, 0], p: [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => [r + WIN.sash + WIN.thick * 0.6, WIN.y0 + v * (WIN.y1 - WIN.y0), WIN.z0 + u * (WIN.z1 - WIN.z0)]) }]), nook('L=skyAt(normalize(vP-vec3(uEye.x,uEye.y*uFlip,uEye.z)));'));
  add(theChair.geometry, look(timberSkin, 'thing', '', { shade: 'shade(uChairD,uChairC,uChairM,uChairS,vP+N*.0025,.0016)', spec: GLOSS }));
  add(theRail.geometry, look(paintSkin, 'thing', '', { shade: 'shade(uRailD,uRailC,uRailM,uRailS,vP+N*.0012,.0012)', spec: GLOSS }));
  add(board, look(paintSkin, 'thing', '', { shade: 'shade(uChairD,uChairC,uChairM,uChairS,vP,.0015)', spec: GLOSS }));

  // ---------- the light of an hour ----------
  let veil = 0; // clouds pass only while the day plays: dragged past in a blink, one looked like a flicker
  const cloudAt = (h) => { const b = (a, w, d) => d * Math.exp(-(((h - a) / w) ** 4)); return 1 - veil * Math.max(b(11.62, 0.17, 0.9), b(14.62, 0.1, 0.84)); }; // two small clouds, always at the same time of day
  function lightOf(h) {
    const { alt, az } = sunAt(h), c = sunColour(alt), clear = cloudAt(h), sky = skyLight(alt) / 2.1, low = clamp((14 - alt) / 16, 0, 1), day = clamp((alt + 1) / 9, 0, 1);
    sunU.uS.value.set(...toSun(h)); tint.uSun.value.set(...c).multiplyScalar(clear); sunU.uVeil.value = 1 + 3 * (1 - clear);
    const white = 0.25 * (1 - clear) + 0.18, near = az > FACES ? 1 : 0; // the half of the sky with the sun in it is brighter, and warm when the sun is low
    const blue = new V3(0.66, 0.86, 1.2).lerp(new V3(1, 1, 1), white), warm = new V3(1.25, 0.86, 0.66), dusk = new V3(0.62, 0.78, 1.28); blue.lerp(dusk, 1 - day);
    const a = blue.clone().lerp(warm, low * 0.62 * clamp((alt + 7) / 7, 0, 1)).multiplyScalar(sky * (1.45 + 0.25 * (1 - clear))), b = blue.clone().multiplyScalar(sky * (0.8 + 0.25 * (1 - clear)));
    tint.uWest.value.copy(near ? a : b); tint.uEast.value.copy(near ? b : a);
    tint.uLand.value.set(c[0], c[1], c[2]).multiplyScalar(clear * (Math.max(0, Math.sin(alt * Math.PI / 180)) * 0.6 + 0.16) * 0.16 / Math.PI).add(new V3(0.8, 0.9, 1.05).multiplyScalar(sky * 0.32));
  }
  const alongRail = new V3(1, 0, 0), alongChair = new V3(0, 0, 1), midChair = new V3(CHAIR.x, 0.45, CHAIR.z), midRail = new V3((l + r) / 2, RAIL.y, 0.05);
  let turn = 0; const mapsOnly = new THREE.Vector4(0, 0, W, 92), thingsOnly = new THREE.Vector4(0, 92, W, H - 92);
  function lightRoom(h, whole = true) { // not whole: walls and things take turns, so the light thrown back is at most one picture late
    lightOf(h);
    if (sunU.uS.value.x > 0.03 && sunU.uS.value.y > -0.01) { castFrom(chairShade, midChair, alongChair, 1.16, 1.16, 4.2); castFrom(railShade, midRail, alongRail, 3.75, 0.24, 3.2); }
    draw(nodePass, onNodes); roundU.uGo.value = 0; draw(roundPass, glow[0]); roundU.uGo.value = 1;
    for (let i = 0; i < 4; i++) { roundU.uGlow.value = glow[0].texture; draw(roundPass, glow[1]); glow.reverse(); }
    eyeU.uGlow.value = backU.uGlow.value = glow[0].texture; for (const part of whole ? [mapsOnly, thingsOnly] : [++turn % 2 ? mapsOnly : thingsOnly]) { back.scissor.copy(part); smooth.scissor.copy(part); draw(backPass, back); draw(smoothPass, smooth); }
  }

  // ---------- camera ----------
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 12);
  let free = 1, side = 0, framed = camera, comeIn = 10.6, slow = 0; // the panel covers the foot of the picture on tall windows, and the left of it on small wide ones: the view is composed for the part that is left
  function aim() {
    const w = main.clientWidth, h = main.clientHeight, panel = main.querySelector('header'), below = matchMedia('(max-aspect-ratio: 1/1)').matches; free = below ? clamp((h - panel.offsetHeight) / h, 0.45, 1) : 1; side = below ? 0 : panel.offsetWidth * clamp((1000 - w) / 150, 0, 1);
    const a = (w - side) / (h * free), tall = clamp((1.25 - a) / 0.6, 0, 1), fovH = THREE.MathUtils.lerp(51, 37, tall); // wide windows see the room, narrow ones the chair and its wall
    camera.aspect = a; camera.fov = clamp(2 * Math.atan(Math.tan(fovH * Math.PI / 360) / a) * 180 / Math.PI, 31, 50 + 6 * tall); camera.position.set(-0.62 + 0.42 * tall, 1.22, 4.75); camera.lookAt(-0.02 - 0.05 * tall, 1.0 - 0.02 * tall, 0); camera.clearViewOffset(); camera.updateMatrixWorld(); framed = camera.clone(); eyeU.uEye.value.copy(camera.position); eyeU.uTan.value = Math.tan(camera.fov * Math.PI / 360) / free;
    comeIn = 8.5; const floorSeen = floorSpots.filter(inView); while (comeIn < 11 && !on(floorSeen, comeIn)) comeIn += 0.05; // when the sun first shows on the floor in this window
    slow = 0; for (let i = 0; i < 1000; i++) slow += (TO - FROM) / 1000 / pace(FROM + (TO - FROM) * (i + 0.5) / 1000) / DAY_S; // hours a second, so that the day always takes DAY_S
  }
  let picture = null, sum = null;
  const sumU = { uIn: { value: null }, uK: { value: 1 } }, sumPass = pass('uniform sampler2D uIn; uniform float uK; void main(){ gl_FragColor=vec4(texture2D(uIn,vUv).rgb,uK); }', sumU, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const lastU = { uIn: { value: null }, uSoft: { value: null }, uAspect: { value: 1 } };
  const lastPass = pass(`${NOISE} uniform sampler2D uIn,uSoft; uniform float uAspect; void main(){ vec3 c=texture2D(uIn,vUv).rgb; vec3 g=textureLod(uSoft,vUv,4.5).rgb*.5+textureLod(uSoft,vUv,6.).rgb*.5; c+=max(g-.10,0.)*.05; vec2 e=(vUv-.5)*vec2(min(uAspect,1.4)/1.2,1.); c*=1.-.42*dot(e,e);
    c=mix(12.92*c,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c)); float n=h21(gl_FragCoord.xy)+h21(gl_FragCoord.xy+71.3)-1.; gl_FragColor=vec4(c+n*.0085,1.); }`, lastU);

  function resize() {
    const w = Math.max(1, Math.round(main.clientWidth * ratio())), h = Math.max(1, Math.round(main.clientHeight * ratio())); if (picture && canvas.width === w && canvas.height === h) return false;
    renderer.setSize(w, h, false); picture?.dispose(); sum?.dispose(); picture = half(w, h, { depthBuffer: true, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); sum = half(w, h); mirror.setSize(Math.ceil(w / 3), Math.ceil(h / 3)); eyeU.uSize.value.set(w, h); lastU.uAspect.value = w / h; aim(); return true;
  }
  let calls = 0, tris = 0;
  function drawWorld(k = 0) { // k: which of the averaged pictures
    const w = canvas.width, h = canvas.height, even = (i, a) => (0.5 + i * a) % 1; const left = side / main.clientWidth * w; camera.setViewOffset(w - left, h * free, (k ? even(k, 0.7548777) - 0.5 : 0) - left, k ? even(k, 0.5698403) - 0.5 : 0, w, h); eyeU.uTurnJ.value = k * 2.4;
    eyeU.uFlip.value = -1; floor.visible = false; renderer.setRenderTarget(mirror); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(world, camera); // the room upside down, for the shine of the floor
    eyeU.uFlip.value = 1; floor.visible = true; renderer.setRenderTarget(picture); renderer.clear(); renderer.render(world, camera);
  }
  function show(from) { lastU.uIn.value = from.texture; lastU.uSoft.value = picture.texture; draw(lastPass, null); calls = renderer.info.render.calls; tris = renderer.info.render.triangles; }

  // ---------- where the light falls, for the words ----------
  const chairSpots = theChair.rods.flatMap(([a, b]) => [a, b]).concat(theChair.boxes.map((b) => b[0]));
  function lit(p, d) { // the same window and roofs as in light.js, as a plain yes or no for the middle of the sun
    if (d.x < 0.03 || d.y < 0) return false; for (const [X, e] of [[ROOM.r, 0], [ROOM.r + WIN.sash, WIN.edge], [ROOM.r + WIN.deep, 0.02]]) { const t = (X - p.x) / d.x, z = p.z + t * d.z, y = p.y + t * d.y; if (z < WIN.z0 + e || z > WIN.z1 - e || y < WIN.y0 + e || y > WIN.y1 - e) return false; }
    return !roofs(p, d); }
  function roofs(p, d) { const c = Math.hypot(d.x, d.z), x = p.x + d.x / c * 24 - (ROOM.r + WIN.deep), z = p.z + d.z / c * 24 - wz; return p.y + d.y / c * 24 < Math.max(d.z < 0 ? 3 : 1.9, 3.7 - 0.62 * Math.abs(-0.92 * x + 0.39 * z + 1.2)); }
  const ray = new V3(), wallSpots = [], floorSpots = []; for (let i = 0; i < 24; i++) for (let j = 0; j < 12; j++) { wallSpots.push(new V3(l + (i + 0.5) / 24 * (r - l), 0.15 + j * 0.2, 0)); floorSpots.push(new V3(l + (i + 0.5) / 24 * (r - l), 0, (j + 0.5) * 0.175)); }
  const on = (list, h) => { ray.set(...toSun(h)); return list.some((p) => lit(p, ray)); };
  const [rise, set] = riseAndSet(); let reach = 0, leave = 0; for (let h = rise; h < set; h += 1 / 60) if (on(chairSpots, h)) { reach ||= h; leave = h; }
  const seenAt = new V3(), inView = (p) => { seenAt.copy(p).project(framed); return Math.abs(seenAt.x) < 0.92 && Math.abs(seenAt.y) < 0.95; };
  function told(h) {
    if (h < rise) return 'First light, before sunrise.'; if (h > set) return 'Dusk. The sun has set.';
    if (cloudAt(h) < 0.28) return 'A cloud is passing.';
    if (on(chairSpots, h)) return 'The sun is on the chair.'; if (on(wallSpots, h)) return 'The sun is on the wall.'; if (on(floorSpots.filter(inView), h)) return 'The sun is on the floor.';
    ray.set(...toSun(h)); if (roofs(new V3(r, wy, wz), ray)) return 'The sun is behind the roofs.'; if (h > 12) return 'The sun has left the wall.';
    const t = Math.min(wy / ray.y, (r - l) / ray.x, (front - wz) / -ray.z), low = wy - t * ray.y < 0.01, z = wz - t * ray.z; // where the middle of the light lands, out of the picture
    return low ? z > camera.position.z ? 'The sun is on the floor behind you.' : 'The sun is by your feet.' : z > front - 0.01 ? 'The sun is on the wall behind you.' : 'The sun is on the wall beside you.';
  }

  // ---------- running ----------
  let raf = 0, last = 0, spare = 0, scale = 1, seen = true, shown = false, picturesKept = 0;
  let playing = false, until = START, slept = false, stopped = false, held = false, aimHour = null, speed = 0; // stopped: the visitor pressed Pause
  const now = { hour: START, air: 3, gust: 0, eye: 0, veil: 0 }, old = { ...now }, mixed = { ...now };
  const ratio = () => Math.min(devicePixelRatio, MAX_RATIO) * scale, active = () => !lost && !document.hidden && seen;
  const wish = []; // what the eye would like at each moment of the day, measured once
  const wishAt = (h) => { const x = clamp((h - FROM) / (TO - FROM), 0, 1) * (wish.length - 1), i = Math.min(wish.length - 2, Math.floor(x)); return Math.exp(Math.log(wish[i]) * (1 - x + i) + Math.log(wish[i + 1]) * (x - i)); };
  const NOON = 0.42, eyeAt = (h) => Math.log(KEY / NOON * (NOON / wishAt(h)) ** EYE_PART);
  const still = () => reduced.matches || stopped; // no coasting, no wind, no gliding

  const pace = (h) => 1 + (QUICK - 1) * THREE.MathUtils.smoothstep(h, 7, 7.7) * (1 - THREE.MathUtils.smoothstep(h, comeIn - 0.7, comeIn));
  function step() {
    Object.assign(old, now); const before = now.hour;
    if (playing) { now.hour += slow * pace(now.hour) * STEP; if (now.hour >= TO) { now.hour = old.hour = FROM; slept = true; now.eye = old.eye = eyeAt(FROM); } // over the night, and on to the hour it began with
      else if (slept && now.hour >= until) { now.hour = until; playing = false; label(); } }
    else if (aimHour !== null) { now.hour += (aimHour - now.hour) * (1 - Math.exp(-STEP * (held ? 1 / HAND_S : GLIDE))); if (!held && Math.abs(aimHour - now.hour) < 0.002) { now.hour = aimHour; aimHour = null; } }
    else if (speed) { now.hour += speed * STEP; speed *= Math.exp(-STEP / COAST_S); if (Math.abs(speed) < 0.012) speed = 0; }
    if (now.hour <= FROM || now.hour >= TO) { now.hour = clamp(now.hour, FROM, TO); speed = 0; }
    const moving = playing || Math.abs(now.hour - before) > 1e-5; // wind: gusts while the day moves, then it dies down
    now.gust = moving ? THREE.MathUtils.damp(now.gust, 0.55 + 0.45 * Math.sin(now.air * 0.7) * Math.sin(now.air * 0.31 + 1), 0.8, STEP) : now.gust * Math.exp(-STEP / CALM_S); if (!moving && (now.gust < 0.012 || now.hour < 14)) now.gust = 0; // before two no leaf is in the light
    if (now.gust) now.air += STEP;
    now.veil = THREE.MathUtils.damp(now.veil, playing ? 1 : 0, 4, STEP); if (!playing && now.veil < 0.01) now.veil = 0;
    const want = eyeAt(now.hour); now.eye = clamp(THREE.MathUtils.damp(now.eye, want, 1 / EYE_S, STEP), want - LATE_DARK, want + LATE_BRIGHT); if (Math.abs(now.eye - want) < 0.002) now.eye = want;
  }
  function jump() { if (aimHour !== null) now.veil = 0; now.hour = aimHour !== null ? clamp(aimHour, FROM, TO) : now.hour; if (!held) aimHour = null; speed = 0; now.gust = 0; now.eye = eyeAt(now.hour); Object.assign(old, now); }
  const calm = () => now.hour === old.hour && now.gust === 0 && old.gust === 0 && now.veil === old.veil && now.eye === old.eye && !playing && !speed && (aimHour === null || held);
  let blown = ''; // the tree only matters while the sun is near it, and is drawn again only when it has moved
  function light(s, whole = true) { const key = `${s.air} ${s.gust}`; if (s.hour > 14 && key !== blown) { blowTree(s.air, s.gust); blown = key; } eyeU.uExpose.value = Math.exp(s.eye); veil = s.veil; lightRoom(s.hour, whole); }

  // slow frames: a coarser picture; undone when it does not help, tried again after a rest
  let gaps = [], tried = 0, judged = 0;
  function judge(gap, t) {
    if (gap > 200 || t < judged) return; gaps.push(gap); if (gaps.length < 50) return; const m = gaps.sort((a, b) => a - b)[25]; gaps = [];
    if (tried) { if (m > tried * 0.92) { scale = Math.min(1, scale / 0.8); judged = t + 20000; } tried = 0; } else if (m > 22 && scale > 0.6) { tried = m; scale *= 0.8; } else if (m < 17.5 && scale < 1) { scale = Math.min(1, scale / 0.8); judged = t + 20000; }
  }
  function frame(t) {
    raf = 0; if (!active() || !shown) return; const gap = last ? t - last : 16.7; last = t; raf = requestAnimationFrame(frame); renderer.info.reset();
    if (still() && !playing) { spare = 0; if (aimHour !== null || speed || now.gust || now.eye !== eyeAt(now.hour)) { jump(); picturesKept = 0; } else Object.assign(old, now); }
    else { spare += Math.min(gap, 100) / 1000; while (spare >= STEP) { step(); spare -= STEP; } }
    if (calm() && scale === 1) resize() && (picturesKept = 0); else if (resize()) picturesKept = 0;
    if (!calm() || !picturesKept) { // something moves: one picture
      if (!calm()) { judge(gap, t); picturesKept = 0; } const k = spare / STEP; for (const n in now) mixed[n] = old[n] + (now[n] - old[n]) * k; light(mixed, calm()); drawWorld(); show(picture); label();
      if (calm()) picturesKept = 1; return;
    }
    if (scale < 1) { scale = 1; picturesKept = 0; return; }            // at rest there is time for all the pixels
    if (picturesKept <= STILLS) { if (picturesKept === 1) light(now); drawWorld(picturesKept); sumU.uIn.value = picture.texture; sumU.uK.value = 1 / picturesKept; draw(sumPass, sum); if (picturesKept > 3) show(sum); picturesKept++; return; }
    cancelAnimationFrame(raf); raf = 0; last = 0; waiting.splice(0).forEach((f) => f());
  }
  const waiting = [], wake = () => { if (!raf && active()) { last = 0; spare = 0; raf = requestAnimationFrame(frame); } };
  const change = () => { picturesKept = 0; wake(); };

  // ---------- words and controls ----------
  const text = (el, t) => { if (el.textContent !== t) el.textContent = t; }, slider = $('day');
  function label() {
    const h = playing || aimHour === null ? now.hour : now.hour, m = Math.round(h * 60); text($('clock'), clockText(h)); text($('play'), playing ? 'Pause' : 'Play the day');
    if (label.m === m) return; label.m = m; const w = told(h); text($('where'), w); slider.value = m; slider.setAttribute('aria-valuetext', `${clockText(h)}. ${w}`); slider.style.setProperty('--at', `${(h - FROM) / (TO - FROM) * 100}%`);
  }
  slider.min = Math.round(FROM * 60); slider.max = Math.round(TO * 60); slider.step = 1;
  $('fact').textContent = `It reaches the chair at ${clockText(reach)} and leaves it at ${clockText(leave)}.`; $('sun').textContent = `Sunrise ${clockText(rise)}, sunset ${clockText(set)}.`;
  const goTo = (h) => { playing = false; speed = 0; aimHour = clamp(h, FROM, TO); change(); };
  slider.addEventListener('input', () => goTo(slider.value / 60));
  slider.addEventListener('keydown', (e) => { const from = aimHour ?? now.hour, by = { ArrowRight: KEY_H, ArrowUp: KEY_H, ArrowLeft: -KEY_H, ArrowDown: -KEY_H, PageUp: 1, PageDown: -1, Home: -99, End: 99 }[e.key]; if (by) { e.preventDefault(); goTo(from + by); } });
  $('play').addEventListener('click', () => {
    if (playing) { playing = false; stopped = true; speed = 0; aimHour = null; now.gust = old.gust = 0; } else { stopped = false; playing = true; slept = false; until = now.hour < 7 || now.hour > TO - 0.05 ? START : now.hour; aimHour = null; speed = 0; if (now.hour > TO - 0.05) { now.hour = old.hour = FROM; now.eye = old.eye = eyeAt(FROM); } }
    label(); $('say').textContent = playing ? 'The day is running.' : `Stopped at ${clockText(now.hour)}.`; change();
  });
  // the hand: sideways moves the sun, a tap sends the light there, up and down still scrolls the page
  let grip = null; const trail = [];
  canvas.addEventListener('pointerdown', (e) => { if (e.button || grip) return; grip = { id: e.pointerId, x: e.clientX, y: e.clientY, hour: now.hour, far: 0 }; trail.length = 0; trail.push([e.timeStamp, e.clientX]); canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!grip || e.pointerId !== grip.id) return; const dx = e.clientX - grip.x, dy = Math.abs(e.clientY - grip.y); grip.far = Math.max(grip.far, Math.abs(dx), dy); if (!held && (Math.abs(dx) < 5 || Math.abs(dx) < dy)) return;
    if (!held) { held = true; playing = false; speed = 0; grip.hour = now.hour; grip.x += Math.sign(dx) * 5; main.classList.add('held'); }
    const all = e.getCoalescedEvents?.() ?? []; for (const one of all.length ? all : [e]) trail.push([one.timeStamp, one.clientX]); while (trail.length > 2 && trail[trail.length - 1][0] - trail[0][0] > 90) trail.shift();
    aimHour = clamp(grip.hour + (e.clientX - grip.x) / main.clientWidth * HOURS_PER_WIDTH, FROM, TO); change();
  });
  const drop = (e, given) => {
    if (!grip || e.pointerId !== grip.id) return; const was = held, g = grip; grip = null; held = false; main.classList.remove('held');
    if (was) { const a = trail[0], b = trail[trail.length - 1], dt = Math.max(b[0] - a[0], 8) / 1000, idle = e.timeStamp - b[0]; now.hour = aimHour ?? now.hour; aimHour = null; speed = given && !still() && idle < 60 ? clamp((b[1] - a[1]) / main.clientWidth * HOURS_PER_WIDTH / dt, -COAST_MAX, COAST_MAX) : 0; }
    else if (given && g.far < 5) goTo(hourFor(e));
    change();
  };
  canvas.addEventListener('pointerup', (e) => drop(e, true)); canvas.addEventListener('pointercancel', (e) => drop(e, false));
  function hourFor(e) { // the moment the middle of the light stands under the finger
    const b = canvas.getBoundingClientRect(), x = (e.clientX - b.left - side) / (b.width - side) * 2 - 1, from = new V3(r + 0.1, wy, wz), p = new V3(); let best = now.hour, near = 9;
    for (let h = 9; h < 16.2; h += 1 / 30) { ray.set(...toSun(h)); if (ray.x < 0.03) continue; p.copy(from).addScaledVector(ray, -Math.min(ray.z > 0 ? wz / ray.z : 99, wy / ray.y, (from.x - l) / ray.x)).project(framed); const d = Math.abs(p.x - x); if (d < near) { near = d; best = h; } }
    return best;
  }
  reduced.addEventListener('change', () => { if (reduced.matches) playing = false; label(); change(); });
  document.addEventListener('visibilitychange', wake);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(main);
  new ResizeObserver(() => { if (shown && Math.abs(canvas.width - main.clientWidth * ratio()) + Math.abs(canvas.height - main.clientHeight * ratio()) > 2) change(); }).observe(main);

  // ---------- getting ready ----------
  $('controls').hidden = false; $('facts').hidden = false; label();
  const chunk = 256, t0 = performance.now(), marks = {}, done = async () => { const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); while (!lost && gl.clientWaitSync(s, 0, 0) === gl.TIMEOUT_EXPIRED) await new Promise((r) => setTimeout(r, 4)); gl.deleteSync(s); };
  resize();
  const ready = async (m, rt) => { quad.material = m; renderer.setRenderTarget(rt); await renderer.compileAsync(quadScene, quadCam); };
  await Promise.all([ready(skyPass, skyFine), ready(nodePass, onNodes), ready(roundPass, glow[0]), ready(backPass, back)]); renderer.setRenderTarget(sees); await renderer.compileAsync(seesScene, quadCam); renderer.setRenderTarget(picture); await renderer.compileAsync(world, camera);
  marks.shaders = performance.now() - t0;
  for (const [rt, p] of [[skyPts, posT], [skyFine, fposT]]) { renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); skyU.uPos.value = p; skyU.uRails.value = rt === skyFine ? 1 : 0; for (let i = 0; i < LOOKS; i += 16) { skyU.uFrom.value = i; draw(skyPass, rt); if (i % 32 === 16) await done(); } }
  marks.sky = performance.now() - t0;
  renderer.setRenderTarget(sees); renderer.setClearColor(0, 0); renderer.clear();
  for (let i = 0; i < total; i += chunk) { seesU.uBegin.value = i; seesPts.geometry.setDrawRange(0, Math.min(chunk, total - i) * RAYS * 4); renderer.setRenderTarget(sees); renderer.render(seesScene, quadCam); if ((i / chunk) % 3 === 2) await done(); }
  for (const c of [chairShade, railShade]) { renderer.setRenderTarget(c.rt); renderer.clear(); } // a first empty shadow, so there is something to read before sunrise
  await done(); marks.sees = performance.now() - t0; blowTree(now.air, 0);
  { const m = half(48, 30, { depthBuffer: true }), px = new Uint16Array(48 * 30 * 4), un = THREE.DataUtils.fromHalfFloat, eye = new THREE.PerspectiveCamera(33, 1.6, 0.05, 12); eye.position.set(-0.62, 1.22, 4.75); eye.lookAt(-0.02, 1, 0); eye.updateMatrixWorld(); // the same measuring view for every window size
    for (let i = 0; i < 64; i++) { lightRoom(FROM + (TO - FROM) * i / 63); eyeU.uFlip.value = -1; floor.visible = false; renderer.setRenderTarget(m); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(world, eye); renderer.readRenderTargetPixels(m, 0, 0, 48, 30, px);
      let a = 0, n = 0; for (let k = 0; k < px.length; k += 4) { const y = 0.2126 * un(px[k]) + 0.7152 * un(px[k + 1]) + 0.0722 * un(px[k + 2]); if (y > 0) { a += Math.log(y); n++; } } const S = sunU.uS.value, bright = tint.uSun.value.y * clamp(S.z, 0, 1) * (S.x > 0.2 ? 1 : 0) * (S.z > 0.66 ? 0.56 : 0.8) / Math.PI; wish.push(Math.max(Math.exp(a / Math.max(n, 1)), bright * 0.037)); if (i % 8 === 7) await new Promise((r) => setTimeout(r)); }
    const g = wish.map((v) => Math.log(Math.max(v, 2e-4))); g.forEach((_, i) => { let a = 0, n = 0; for (let k = -5; k <= 5; k++) { const w = Math.exp(-k * k / 7); a += w * g[clamp(i + k, 0, 63)]; n += w; } wish[i] = Math.exp(a / n); });
    m.dispose(); marks.eye = performance.now() - t0; }
  if (lost) return;
  if (!still()) { now.hour = START - 0.42 * 1.2; speed = 0.42 * 1.2 / COAST_S; } // the opening move: the light slides a little way and stops on START
  now.eye = eyeAt(START); Object.assign(old, now); light(now); drawWorld(); show(picture); await done(); shown = true; label(); main.classList.remove('waiting'); main.classList.add('ready'); setTimeout(wake, 350);
  window.__scene = { stats: () => ({ drawCalls: calls, triangles: tris, pixelRatio: ratio(), running: !!raf }), settle: () => new Promise((r) => { if (!raf && shown) r(); else waiting.push(r); }),
    // for checking
    marks, now, info: { points: total, passers: NODES, table: [K * cols, TALL] }, set(h) { playing = false; aimHour = null; speed = 0; now.hour = h; now.gust = 0; now.veil = 0; now.eye = eyeAt(h); Object.assign(old, now); change(); }, told, times: { rise, set, reach, leave }, raw: { smooth, back, skyFine, treeRT, onNodes }, renderer, draw, pass, tint, wish, lit, toSun, light, drawWorld, show: () => show(picture), step };
}
