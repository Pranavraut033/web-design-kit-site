// How the sand, the tray and the bench look. Every grain is a real little stone with flat faces, worked out for each pixel it covers,
// and drawn a second time as the sun sees it, so each one throws its own shadow.
import * as THREE from 'three';
import { CELL } from './sand.js';
import { SANDS } from './picture.js';

// ---------- numbers to tune (millimetres) ----------
export const AVERAGE = 64;                                              // pictures averaged into the still
const SUN = new THREE.Vector3(0.9, -0.37, 0.27).normalize();             // the way the light travels: 21 degrees above the bench
const SUN_SPREAD = 0.006;                                               // half-width of the sun in radians; the real sun is about 0.0047
const SUN_LIGHT = [5.6, 4.5, 3.25], SKY_LIGHT = [0.42, 0.47, 0.56];
const TILT = 27 * Math.PI / 180, FAR_MM = 900;                          // camera: slant from straight above, distance
const RIM = 8, LIP = 1.7, BENCH = -2.6;                                  // height and half thickness of the tray's edge; the bench lies this much lower than the tray's floor
const WIDE = 512;                                                       // grains in one row of the state pictures

const NOISE = /* glsl */`
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }`;
const HEAD = 'precision highp float; precision highp int; precision highp sampler2D;\n';

// four stones, each cut by eleven planes
const STONES = 4, FACES = 11;
function stones() {
  let s = 3; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, out = [];
  for (let k = 0; k < STONES; k++) for (let i = 0; i < FACES; i++) { const y = 1 - 2 * (i + 0.5) / FACES, a = i * 2.39996 + k * 1.7, q = Math.sqrt(1 - y * y), v = new THREE.Vector3(q * Math.cos(a) + (r() - 0.5) * 0.75, y + (r() - 0.5) * 0.6, q * Math.sin(a) + (r() - 0.5) * 0.75).normalize(); out.push(new THREE.Vector4(v.x, v.y, v.z, 0.7 + 0.24 * r())); }
  return out;
}

export function makeLook(renderer, sand) {
  const { w, d, count } = sand, rows = Math.ceil(count / WIDE), near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  const target = (W, H, o = {}) => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, ...near, ...o });
  const flatCam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.Scene().add(quad); quad.frustumCulled = false;
  const VERT = HEAD + 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
  const pass = (frag, uniforms, more) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, vertexShader: VERT, fragmentShader: HEAD + 'in vec2 vUv; layout(location=0) out vec4 o;\n' + frag, depthTest: false, depthWrite: false, toneMapped: false, ...more });
  const draw = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(flat, flatCam); };
  const bin = [], keep = (x) => (bin.push(x), x);

  // ---------- where the grains are ----------
  // Only grains whose journey changed are sent over: each is drawn as one dot into the state pictures.
  const state = keep(target(WIDE, rows, { type: THREE.FloatType, count: 3 }));
  const post = new THREE.BufferGeometry(), letters = new THREE.InterleavedBuffer(new Float32Array(count * 13), 13).setUsage(THREE.StreamDrawUsage);
  post.setAttribute('position', new THREE.InterleavedBufferAttribute(letters, 1, 0)); ['aA', 'aB', 'aC'].forEach((n, i) => post.setAttribute(n, new THREE.InterleavedBufferAttribute(letters, 4, 1 + i * 4)));
  const postman = new THREE.Points(post, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    vertexShader: HEAD + `in vec4 aA,aB,aC; flat out vec4 a,b,c; void main(){ a=aA; b=aB; c=aC; float i=position.x; gl_Position=vec4((vec2(mod(i,${WIDE}.),floor(i/${WIDE}.))+.5)/vec2(${WIDE}.,${rows}.)*2.-1.,0.,1.); gl_PointSize=1.; }`,
    fragmentShader: HEAD + 'flat in vec4 a,b,c; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; void main(){ o0=a; o1=b; o2=c; }' }));
  postman.frustumCulled = false; const postScene = new THREE.Scene().add(postman);
  const own = new Float32Array(WIDE * rows * 4); { let s = 9; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; for (let i = 0; i < count; i++) { own[i * 4] = sand.size[i]; own[i * 4 + 2] = r(); own[i * 4 + 3] = r(); } }
  const data = (arr, W, H, format) => { const t = new THREE.DataTexture(arr, W, H, format, THREE.FloatType); t.needsUpdate = true; return keep(t); };
  const ownTex = data(own, WIDE, rows, THREE.RGBAFormat), highTex = data(sand.height, sand.nx, sand.nz, THREE.RedFormat);
  const recolour = () => { for (let i = 0; i < count; i++) own[i * 4 + 1] = sand.colour[i]; ownTex.needsUpdate = true; }; recolour(); // only when other sand is poured in
  function send() {
    const n = sand.changes; if (!n) return false; const a = letters.array;
    for (let k = 0, o = 0; k < n; k++) { const i = sand.changed[k]; a[o++] = i; a[o++] = sand.x0[i]; a[o++] = sand.y0[i]; a[o++] = sand.z0[i]; a[o++] = sand.t0[i]; a[o++] = sand.x1[i]; a[o++] = sand.y1[i]; a[o++] = sand.z1[i]; a[o++] = sand.dur[i]; a[o++] = sand.lift[i]; a[o++] = sand.a0[i]; a[o++] = sand.a1[i]; a[o++] = sand.ease[i]; }
    letters.clearUpdateRanges(); letters.addUpdateRange(0, n * 13); letters.needsUpdate = true; post.setDrawRange(0, n);
    renderer.setRenderTarget(state); renderer.render(postScene, flatCam); sand.clean(); highTex.needsUpdate = true; return true;
  }

  // ---------- one grain ----------
  const eye = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), ahead = new THREE.Vector3();
  const G = { uA: { value: state.textures[0] }, uB: { value: state.textures[1] }, uC: { value: state.textures[2] }, uOwn: { value: ownTex }, uHigh: { value: highTex }, uNow: { value: 0 }, uShake: { value: 0 }, uFace: { value: stones() } };
  const grain = (sunPass) => {
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...G, uRight: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() }, uAhead: { value: new THREE.Vector3() }, uEye: { value: eye }, uPx: { value: new THREE.Vector2() }, uMat: { value: new THREE.Matrix4() }, uZ: { value: new THREE.Vector2() } },
      vertexShader: HEAD + `uniform sampler2D uA,uB,uC,uOwn,uHigh; uniform float uNow,uShake; uniform vec3 uRight,uUp,uAhead,uEye; uniform vec2 uPx,uZ; uniform mat4 uMat;
      flat out mat3 vM; flat out vec3 vX,vY,vV; flat out vec4 vC; flat out vec2 vS; flat out float vD;
      float high(vec2 p){ return texelFetch(uHigh,ivec2(clamp(p/${CELL},vec2(0.),vec2(${sand.nx - 1}.,${sand.nz - 1}.))),0).r; }
      void main(){ ivec2 id=ivec2(gl_VertexID%${WIDE},gl_VertexID/${WIDE}); vec4 a=texelFetch(uA,id,0),b=texelFetch(uB,id,0),c=texelFetch(uC,id,0),w=texelFetch(uOwn,id,0);
        gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.;
        float u=clamp((uNow-a.w)/max(b.w,1e-5),0.,1.), s=mix(u,1.-(1.-u)*(1.-u),c.w); vec3 p=mix(a.xyz,b.xyz,s); p.y+=4.*c.x*u*(1.-u);
        if(u>=1.){ float low=min(min(high(p.xz+vec2(${CELL},0.)),high(p.xz-vec2(${CELL},0.))),min(high(p.xz),min(high(p.xz+vec2(0.,${CELL})),high(p.xz-vec2(0.,${CELL}))))); if(p.y+w.x*.55<low-.45) return; // buried
          if(uShake>0.) p+=uShake*vec3(sin(uNow*170.+w.z*40.)*.5,abs(sin(uNow*140.+w.w*90.)),sin(uNow*155.+w.w*60.)*.5)*(.3+w.z); }
        float ang=mix(c.y,c.z,u), yaw=w.z*6.283, ax=w.w*6.283; vec3 k=vec3(cos(ax),0.,sin(ax)); float C=cos(ang),S=sin(ang);
        mat3 turn=mat3(C+k.x*k.x*(1.-C),k.z*S,k.x*k.z*(1.-C), -k.z*S,C,k.x*S, k.x*k.z*(1.-C),-k.x*S,C+k.z*k.z*(1.-C)); // about a level axis
        float cy=cos(yaw),sy=sin(yaw); mat3 R=turn*mat3(cy,0.,-sy, 0.,1.,0., sy,0.,cy);
        float f1=fract(w.z*91.7), f2=fract(w.w*77.3); vec3 dim=w.x*.56*vec3(1.08,mix(.58,.82,f1),mix(.74,1.,f2));
        mat3 M=mat3(1./dim.x,0.,0., 0.,1./dim.y,0., 0.,0.,1./dim.z)*transpose(R); vM=M;
        float r=w.x*.6; vec2 px=uPx; vec3 V=uAhead;
        ${sunPass ? 'vD=dot(p-uEye,uAhead);' : 'V=normalize(p-uEye); vD=dot(p-uEye,uAhead); px/=vD;'}
        vX=M*uRight; vY=M*uUp; vV=M*V; float side=max(px.x,px.y)*r*2.+1.5; vS=side*.5/px; vC=vec4(w.yzw,w.x); gl_PointSize=side; gl_Position=uMat*vec4(p,1.); }`,
      fragmentShader: HEAD + `uniform vec4 uFace[${STONES * FACES}]; uniform vec2 uZ; uniform vec3 uAhead; flat in mat3 vM; flat in vec3 vX,vY,vV; flat in vec4 vC; flat in vec2 vS; flat in float vD;
      ${sunPass ? '' : `layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; const vec3 SAND[${SANDS.length}]=vec3[](${SANDS.map((s) => `vec3(${s.slice(1).map((v) => v.toFixed(4)).join(',')})`).join(',')});`}
      void main(){ vec2 q=(gl_PointCoord*2.-1.)*vec2(1.,-1.)*vS; vec3 o=q.x*vX+q.y*vY; float in_=-1e5,out_=1e5,next=-1e5; vec3 n=vec3(0.,1.,0.),n2=n; int s=int(vC.y*${STONES}.)*${FACES};
        for(int i=0;i<${FACES};i++){ vec4 f=uFace[s+i]; float dn=dot(f.xyz,vV), t=(f.w-dot(f.xyz,o))/dn; if(dn<0.){ if(t>in_){ next=in_; n2=n; in_=t; n=f.xyz; } else if(t>next){ next=t; n2=f.xyz; } } else out_=min(out_,t); }
        if(in_>out_) discard;
        ${sunPass ? 'gl_FragDepth=(vD+in_-uZ.x)/(uZ.y-uZ.x); }' : `float z=vD+in_; gl_FragDepth=uZ.x+uZ.y/z;
        vec3 at=o+vV*in_; n=normalize(mix(n,n2,.5*(1.-smoothstep(0.,.07,in_-next)))); n=normalize(n+at*.12); vec3 N=normalize(n*vM);
        float k=fract(vC.z*57.31), tone=.72+.5*k; int c=int(vC.x+.5); vec3 col=SAND[c]; float clear=fract(vC.y*133.7); // no two grains quite the same
        col*=tone; col*=mix(vec3(1.08,.99,.9),vec3(.94,1.,1.07),fract(vC.y*17.9)); col*=.86+.28*fract(sin(dot(floor(at*2.3+7.),vec3(12.9,78.2,37.7)))*43758.5);
        o0=vec4(col,clear<.2?.16:.42+.2*k); o1=vec4(N,clear<.2?2.:1.); }`}` });
    const g = new THREE.BufferGeometry(); g.setDrawRange(0, count); const pts = new THREE.Points(g, m); pts.frustumCulled = false; return pts;
  };
  const seen = grain(false), lit = grain(true); lit.material.colorWrite = false;

  // ---------- tray and bench ----------
  function paint(W, H, body, size) { // r,g,b and roughness, then slope and height
    return [0, 1].map((k) => { const t = keep(target(W, H, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping })); t.texture.anisotropy = 8;
      const m = pass(`${NOISE} const vec2 SIZE=vec2(${size.map((v) => v.toFixed(2)).join(',')}); float relief(vec2 p); vec4 skin(vec2 p,float h); ${body}
      void main(){ vec2 p=vUv*SIZE, e=SIZE/vec2(${W}.,${H}.); float h=relief(p); ${k ? 'o=vec4((relief(p+vec2(e.x,0.))-relief(p-vec2(e.x,0.)))/(2.*e.x),(relief(p+vec2(0.,e.y))-relief(p-vec2(0.,e.y)))/(2.*e.y),h,1.);' : 'o=skin(p,h);'} }`, {}); draw(m, t); m.dispose(); return t.texture; }); }
  const slate = paint(2048, 2048, /* glsl */`
    float ledge(vec2 p,float n){ float v=fbm(p*vec2(.011,.017)+n)*5.+n; float f=fract(v); return (floor(v)+smoothstep(.0,.13,f))*.2; } // split stone: broad flat steps with low broken edges
    float relief(vec2 p){ vec2 q=p+4.*vec2(fbm(p*.05),fbm(p*.05+9.)); return ledge(q,3.)*1.5+ledge(q*2.3+30.,8.)*.35+(fbm(p*.05)-.5)*.6+(fbm(p*.45)-.5)*.10+(vn(p*3.1)-.5)*.012; }
    vec4 skin(vec2 p,float h){ float a=fbm(p*.02+3.), b=fbm(p*.3+11.), dust=smoothstep(.5,.75,fbm(p*.045+40.)); vec3 c=mix(vec3(.027,.031,.036),vec3(.046,.050,.054),a); c*=.75+.5*b; c+=dust*vec3(.014,.0125,.010)*(.4+b);
      float line=0.; for(int i=0;i<14;i++){ float f=float(i); vec2 m=vec2(h21(vec2(f,1.)),h21(vec2(f,2.)))*SIZE; float g=h21(vec2(f,3.))*3.14; vec2 d=mat2(cos(g),-sin(g),sin(g),cos(g))*(p-m); line=max(line,(1.-smoothstep(.03,.16,abs(d.y+sin(d.x*.07+f)*1.2)))*(1.-smoothstep(5.,8.+26.*h21(vec2(f,4.)),abs(d.x)))*(.3+.7*vn(d*2.))); }
      c+=line*.035; return vec4(c,.52+.2*b); }`, [w, d]);
  const BW = 700, lino = paint(2048, 2048, /* glsl */`
    float relief(vec2 p){ return (fbm(p*.012)-.5)*1.1+(fbm(p*.9)-.5)*.03; }
    vec4 skin(vec2 p,float h){ float m=fbm(p*.011+5.), f=vn(p*vec2(2.1,1.3)+vn(p*.7)*2.), g=vn(p*vec2(1.1,1.7)+30.+vn(p*.5+4.)*3.); vec3 c=mix(vec3(.027,.040,.040),vec3(.035,.050,.0485),m); c*=.9+.2*fbm(p*.6);
      c=mix(c,vec3(.054,.069,.065),smoothstep(.74,.92,f)*.4); c=mix(c,vec3(.016,.024,.025),smoothstep(.76,.94,g)*.5); // flecks pressed into the lino
      float worn=smoothstep(.5,.75,fbm(p*.009+20.)), line=0.; for(int i=0;i<18;i++){ float k=float(i); vec2 q=vec2(h21(vec2(k,1.)),h21(vec2(k,2.)))*SIZE; float a=h21(vec2(k,3.))*3.14; vec2 d=mat2(cos(a),-sin(a),sin(a),cos(a))*(p-q); line=max(line,(1.-smoothstep(.1,.35,abs(d.y+sin(d.x*.03+k)*3.)))*(1.-smoothstep(8.,14.+50.*h21(vec2(k,4.)),abs(d.x)))*(.2+.8*vn(d))); }
      c*=1.+.35*line; return vec4(c,.6-.12*worn+.08*f-.1*line); }`, [BW, BW]);
  const solidV = HEAD + 'uniform mat4 uMat; out vec3 vP,vN; out vec2 vT; void main(){ vP=position; vN=normal; vT=uv; gl_Position=uMat*vec4(position,1.); }';
  const mats = { uMat: { value: new THREE.Matrix4() } };
  const solid = (frag, uniforms = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...mats, ...uniforms }, vertexShader: solidV, fragmentShader: HEAD + NOISE + 'in vec3 vP,vN; in vec2 vT; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;\n' + frag });
  const sheet = (tex, what) => solid(`uniform sampler2D uT,uS; void main(){ vec4 c=texture(uT,vT), s=texture(uS,vT); o0=c; o1=vec4(normalize(vec3(-s.x,1.,-s.y)),${what}); }`, { uT: { value: tex[0] }, uS: { value: tex[1] } });
  const level = (x0, z0, x1, z1, y, mat, a = 0, b = 1) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([a, a, b, a, b, b, a, b], 2)); g.setIndex([0, 2, 1, 0, 3, 2]); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m; };
  function rim() { // one profile led round a rectangle with soft corners
    const prof = [[0, 0], [0, RIM - LIP]]; for (let k = 1; k <= 10; k++) { const a = Math.PI * (1 - k / 10); prof.push([LIP + LIP * Math.cos(a), RIM - LIP + LIP * Math.sin(a)]); } prof.push([2 * LIP, BENCH + 0.5], [2 * LIP - 0.5, BENCH]);
    const path = [], R = 4; for (const [cx, cz, a0] of [[w - R, R, -90], [w - R, d - R, 0], [R, d - R, 90], [R, R, 180]]) for (let k = 0; k <= 10; k++) { const a = (a0 + 9 * k) * Math.PI / 180; path.push([cx + R * Math.cos(a), cz + R * Math.sin(a), Math.cos(a), Math.sin(a)]); }
    const P = [], N = [], T = [], X = []; for (let i = 0; i <= path.length; i++) { const [x, z, ux, uz] = path[i % path.length]; prof.forEach(([o, y], j) => { P.push(x + ux * o, y, z + uz * o); const a = prof[Math.max(0, j - 1)], b = prof[Math.min(prof.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); const no = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; N.push(ux * no, ny, uz * no); T.push(i, j); }); }
    const m = prof.length; for (let i = 0; i < path.length; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; X.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(X);
    const mesh = new THREE.Mesh(g, solid(`void main(){ vec3 n=normalize(vN); float a=fbm(vP.xz*.035), b=fbm(vP.xz*vec2(.9)+vP.y), wear=smoothstep(.80,.97,n.y)*smoothstep(.36,.6,a)*(.5+.5*smoothstep(.35,.6,b)); vec3 c=mix(vec3(.075,.078,.082),vec3(.34,.32,.29),wear*.75)*(.85+.3*b); c=mix(c,vec3(.13,.075,.045),smoothstep(.62,.78,fbm(vP.xz*.12+50.))*.45);
      n=normalize(n+.05*(vec3(vn(vP.xz*.3),vn(vP.xz*.3+9.),vn(vP.zx*.3+4.))-.5)); o0=vec4(c,.42+.2*b-.1*wear); o1=vec4(n,3.); }`)); mesh.frustumCulled = false; return mesh;
  }
  const floor = level(0, 0, w, d, 0, sheet(slate, '0.')), bench = level(w / 2 - BW * 1.5, d / 2 - BW * 1.5, w / 2 + BW * 1.5, d / 2 + BW * 1.5, BENCH, sheet(lino, '-1.'), -1, 2), edge = rim();
  const view = new THREE.Scene().add(bench, floor, edge, seen);
  const edgeSun = new THREE.Mesh(edge.geometry, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, colorWrite: false, uniforms: { uMat: { value: new THREE.Matrix4() } }, vertexShader: HEAD + 'uniform mat4 uMat; void main(){ gl_Position=uMat*vec4(position,1.); }', fragmentShader: HEAD + 'void main(){}' })); edgeSun.frustumCulled = false;
  const sunScene = new THREE.Scene().add(edgeSun, lit);

  // ---------- sun ----------
  const small = Math.min(innerWidth, innerHeight) < 600, SW = small ? 1536 : 2048, SH = small ? 768 : 1024;
  const depthOf = (W, H) => { const t = new THREE.DepthTexture(W, H, THREE.FloatType); t.format = THREE.DepthFormat; return t; };
  const shade = keep(target(SW, SH, { type: THREE.UnsignedByteType, depthBuffer: true, depthTexture: depthOf(SW, SH) }));
  const sunMat = new THREE.Matrix4(), sun = new THREE.Vector3(), sx = new THREE.Vector3(), sy = new THREE.Vector3(), v = new THREE.Vector3(), scene0 = [-4, w + 4, BENCH, RIM + 14, -4, d + 4];
  function aimSun(a, b) {
    sun.copy(SUN); sx.set(-SUN.z, 0, SUN.x).normalize(); sy.crossVectors(sx, SUN); sun.addScaledVector(sx, a * SUN_SPREAD).addScaledVector(sy, b * SUN_SPREAD).normalize(); sx.set(-sun.z, 0, sun.x).normalize(); sy.crossVectors(sx, sun).normalize(); // sy points up
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let k = 0; k < 8; k++) { v.set(scene0[k & 1], scene0[2 + ((k >> 1) & 1)], scene0[4 + ((k >> 2) & 1)]); [v.dot(sx), v.dot(sy), v.dot(sun)].forEach((q, i) => { lo[i] = Math.min(lo[i], q); hi[i] = Math.max(hi[i], q); }); }
    const kx = 2 / (hi[0] - lo[0]), ky = 2 / (hi[1] - lo[1]), kz = 2 / (hi[2] - lo[2]);
    sunMat.set(sx.x * kx, sx.y * kx, sx.z * kx, -1 - lo[0] * kx, sy.x * ky, sy.y * ky, sy.z * ky, -1 - lo[1] * ky, sun.x * kz, sun.y * kz, sun.z * kz, -1 - lo[2] * kz, 0, 0, 0, 1);
    const u = lit.material.uniforms; u.uRight.value.copy(sx); u.uUp.value.copy(sy); u.uAhead.value.copy(sun); u.uPx.value.set(SW * kx / 2, SH * ky / 2); u.uMat.value.copy(sunMat); edgeSun.material.uniforms.uMat.value.copy(sunMat); u.uZ.value.set(lo[2], hi[2]);
  }
  lit.material.vertexShader = lit.material.vertexShader.replace('vD=dot(p-uEye,uAhead);', 'vD=dot(p,uAhead);');

  // ---------- light ----------
  const L = { uC: { value: null }, uN: { value: null }, uD: { value: null }, uS: { value: shade.depthTexture }, uSunMat: { value: sunMat }, uSun: { value: sun }, uInv: { value: new THREE.Matrix4() }, uMat: { value: new THREE.Matrix4() }, uEye: { value: eye }, uSpin: { value: 0 }, uFine: { value: 0 }, uHave: { value: 0 }, uThen: { value: null }, uPx: { value: 1 }, uSize: { value: new THREE.Vector2() } };
  const light = pass(`${NOISE} uniform sampler2D uC,uN,uD,uS; uniform mat4 uSunMat,uInv,uMat; uniform vec3 uSun,uEye; uniform float uSpin,uPx,uFine,uHave; uniform sampler2D uThen; uniform vec2 uSize;
    vec3 place(vec2 uv,float z){ vec4 p=uInv*vec4(vec3(uv,z)*2.-1.,1.); return p.xyz/p.w; }
    // what shines back at a gloss: a dim room with one bright window low on the left
    vec3 room(vec3 r,float rough){ float a=dot(r,-uSun), wide=mix(.02,.35,rough); vec3 c=mix(vec3(.05,.045,.04),vec3(.20,.22,.25),smoothstep(-.2,.9,r.y)); return c+vec3(1.5,1.4,1.25)*smoothstep(.80-wide,.93+wide*.2,a)*mix(1.,.35,rough); }
    void main(){ if(uHave>.5&&uFine<.5&&texture(uN,vUv).w<0.){ o=texelFetch(uThen,ivec2(gl_FragCoord.xy),0); return; } // nothing ever happens on the bench
      float z=texture(uD,vUv).r; vec4 c=texture(uC,vUv), g=texture(uN,vUv); vec3 P=place(vUv,z), N=normalize(g.xyz), V=normalize(uEye-P), S=-uSun; float kind=g.w;
      float turn=h21(gl_FragCoord.xy)*6.283+uSpin*2.39996, ns=dot(N,S);
      vec3 q=(uSunMat*vec4(P+N*.07+S*.05,1.)).xyz*.5+.5; q.z=min(q.z,.9999); float sunny=0.; // the bench goes on behind the last thing that throws a shadow
      if(ns>0.||kind>.5){ int soft_=uFine>.5?4:2; for(int i=0;i<soft_;i++){ float a=turn+float(i)*2.4, r=sqrt((float(i)+.5)/float(soft_))*.9; sunny+=step(q.z-.0002,texture(uS,q.xy+vec2(cos(a),sin(a))*r/vec2(${SW}.,${SH}.)).r); } sunny/=float(soft_); } if(any(lessThan(q.xy,vec2(0.)))||any(greaterThan(q.xy,vec2(1.)))) sunny=1.;
      // how much sky a spot sees: what stands higher close by takes some of it away. Near things and far things, up to a finger's width
      float shut=0.; int looks=uFine>.5?14:8; for(int i=0;i<looks;i++){ float a=turn+float(i)*2.39996, f=(float(i)+.5)/float(looks), r=.25+9.*f*f*f; vec2 uv=vUv+vec2(cos(a),sin(a))*r*uPx/uSize; vec3 Q=place(uv,texture(uD,uv).r)-P; float l=length(Q)+1e-4; shut+=max(0.,dot(normalize(N+vec3(0.,.9,0.)),Q/l)-.06)/(1.+l*l*.012); } float open=pow(clamp(1.-shut/float(looks)*2.1,0.,1.),1.35);
      vec3 sunC=vec3(${SUN_LIGHT.join(',')}), sky=vec3(${SKY_LIGHT.join(',')}); float rough=clamp(c.a,.05,1.), a2=pow(rough,4.);
      vec3 H=normalize(V+S); float nh=max(dot(N,H),0.), nv=max(dot(N,V),.05), nl=max(ns,0.), vh=max(dot(V,H),0.), D=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.)), k=rough*rough*.5, vis=.25/((nl*(1.-k)+k)*(nv*(1.-k)+k));
      bool metal=kind>2.5; vec3 f0=metal?c.rgb:vec3(.045), F=f0+(1.-f0)*pow(1.-vh,5.); vec3 col=metal?c.rgb*.4:c.rgb;
      float soft=max(0.,dot(N,normalize(S+vec3(0.,.55,0.)))*.6+.4);
      vec3 e=col*(sunC*nl*sunny*.3183*1.9+sky*open*(.35+.75*soft));
      if(kind>.5&&!metal) e+=col*sunC*sunny*.055*(kind>1.5?2.2:1.);                                 // light that has gone through the grain
      e+=min(vec3(kind>1.5&&!metal?9.:5.),sunC*F*D*vis*nl)*sunny; e+=room(reflect(-V,N),rough)*(f0+(1.-f0)*pow(1.-nv,5.)*(1.-rough))*open*(metal?1.:.8);
      o=vec4(e,1.); }`, L);
  const mix_ = pass('uniform sampler2D uOld,uNew; uniform float uK; void main(){ o=mix(texelFetch(uOld,ivec2(gl_FragCoord.xy),0),texelFetch(uNew,ivec2(gl_FragCoord.xy),0),uK); }', { uOld: { value: null }, uNew: { value: null }, uK: { value: 1 } });
  const copy = pass('uniform sampler2D uT; void main(){ o=texelFetch(uT,ivec2(gl_FragCoord.xy),0); }', { uT: { value: null } });
  const E = { uLive: { value: null }, uStill: { value: null }, uThen: { value: null }, uMean: { value: null }, uK: { value: 0 }, uHave: { value: 0 }, uSize: L.uSize, uMove: { value: new THREE.Vector2() }, uWhat: { value: null } };
  const finish = new THREE.ShaderMaterial({ uniforms: E, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `${NOISE} const float SOFT=.33; varying vec2 vUv; uniform sampler2D uLive,uStill,uThen,uMean; uniform float uK,uHave; uniform vec2 uSize,uMove; uniform sampler2D uWhat;
    // One quick picture is harder than the average of many, and the tone curve would make that a different brightness. So its light is spread a little before the curve
    vec3 calm(vec3 c,vec2 p){ vec2 e=SOFT/uSize; return (c+texture2D(uLive,p+vec2(e.x,e.y)).rgb+texture2D(uLive,p+vec2(-e.x,e.y)).rgb+texture2D(uLive,p+vec2(e.x,-e.y)).rgb+texture2D(uLive,p-e).rgb)*.2; }
    void main(){ vec2 p=vUv; if(uMove!=vec2(0.)){ if(texture2D(uWhat,vUv-uMove).w>-.5) p-=uMove; else if(texture2D(uWhat,vUv).w>-.5) p+=uMove; } // the tray and all that lies in it moves, the bench does not
      vec3 c=texture2D(uLive,p).rgb; if(uHave>.5){ vec3 q=abs(c-texture2D(uThen,p).rgb); if(max(q.x,max(q.y,q.z))<.004) c=texture2D(uStill,p).rgb; else c=calm(c,p); } else c=calm(c,p); // where nothing changed, the finished still stays
      if(uK>0.) c=mix(c,texture2D(uMean,vUv).rgb,uK); vec2 e=(vUv-.5)*vec2(1.,.9); c*=1.-.5*dot(e,e); gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(h21(gl_FragCoord.xy+17.)-.5)/255.; }` });

  // ---------- pictures ----------
  let W = 0, H = 0, gbuf, liveT, oneT, meanT = [], stillT, thenT, have = false, n = 0, f = 1, span; const proj = new THREE.Matrix4(), viewM = new THREE.Matrix4(), full = new THREE.Matrix4(), shift = [0, 0];
  const halton = (i, b) => { let k = 1, r = 0; for (i++; i > 0; i = Math.floor(i / b)) { k /= b; r += k * (i % b); } return r; };
  eye.set(w / 2, Math.cos(TILT) * FAR_MM, d / 2 + Math.sin(TILT) * FAR_MM); ahead.set(0, -Math.cos(TILT), -Math.sin(TILT)); right.set(1, 0, 0); up.crossVectors(right, ahead).normalize();
  viewM.set(right.x, right.y, right.z, -right.dot(eye), up.x, up.y, up.z, -up.dot(eye), -ahead.x, -ahead.y, -ahead.z, ahead.dot(eye), 0, 0, 0, 1);
  { const u = seen.material.uniforms; u.uRight.value.copy(right); u.uUp.value.copy(up); u.uAhead.value.copy(ahead); }
  const A = FAR_MM * 0.5, B = FAR_MM * 1.8;
  function camera(jx, jy) {
    proj.set(2 * f / W, 0, -(shift[0] + 2 * jx / W), 0, 0, 2 * f / H, -(shift[1] + 2 * jy / H), 0, 0, 0, -(B + A) / (B - A), -2 * A * B / (B - A), 0, 0, -1, 0); full.multiplyMatrices(proj, viewM);
    const u = seen.material.uniforms; u.uMat.value.copy(full); u.uPx.value.set(f, f); u.uZ.value.set(0.5 + 0.5 * (B + A) / (B - A), -A * B / (B - A)); mats.uMat.value.copy(full); L.uInv.value.copy(full).invert(); L.uMat.value.copy(full); L.uPx.value = f / FAR_MM;
  }
  function size(width, height, box) { // box: the free part of the window, in the same pixels: the whole tray fits into it
    if (W !== width || H !== height) { W = width; H = height; for (const t of [gbuf, liveT, oneT, stillT, thenT, ...meanT]) t?.dispose();
      gbuf = target(W, H, { count: 2, depthBuffer: true, depthTexture: depthOf(W, H) }); const lin = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; liveT = target(W, H, lin); oneT = target(W, H); thenT = target(W, H, lin); stillT = target(W, H, lin); meanT = [0, 1].map(() => target(W, H, { type: THREE.FloatType })); }
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const o = 2 * LIP; for (const [x, y, z] of [[-o, 0, -o], [w + o, 0, -o], [-o, 0, d + o], [w + o, 0, d + o], [0, RIM, -o], [0, RIM, d + o], [-o, BENCH, d + o], [w + o, BENCH, d + o]]) { v.set(x, y, z).applyMatrix4(viewM); const X = v.x / -v.z, Y = v.y / -v.z; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
    span = [x0, x1, y0, y1]; f = Math.min(box.w / (x1 - x0), box.h / (y1 - y0)); shift[0] = ((box.x + box.w / 2) - f * (x0 + x1) / 2) / W * 2 - 1; shift[1] = 1 - ((box.y + box.h / 2) + f * (y0 + y1) / 2) / H * 2; have = false; n = 0;
    L.uSize.value.set(W, H);
  }
  function shot(to, jx, jy, a, b, spin) {
    camera(jx, jy); aimSun(a, b); L.uSpin.value = spin; L.uFine.value = +(spin > 0); L.uHave.value = +have; L.uThen.value = to === thenT ? null : thenT.texture; renderer.setRenderTarget(shade); renderer.clear(); renderer.render(sunScene, flatCam);
    renderer.setRenderTarget(gbuf); renderer.clear(); renderer.render(view, flatCam); L.uC.value = gbuf.textures[0]; L.uN.value = gbuf.textures[1]; L.uD.value = gbuf.depthTexture; draw(light, to);
  }
  const show = () => { E.uLive.value = liveT.texture; E.uStill.value = stillT.texture; E.uThen.value = thenT.texture; E.uMean.value = meanT[0].texture; E.uHave.value = +have; E.uWhat.value = gbuf.textures[1]; draw(finish, null); };
  return {
    send, size, recolour, ray(px, py) { // a spot in the window, in drawn pixels, to a spot on the sand
      const X = ((px / W * 2 - 1) - shift[0]) * W / 2 / f, Y = ((1 - py / H * 2) - shift[1]) * H / 2 / f; v.copy(ahead).addScaledVector(right, X).addScaledVector(up, Y); const t = (1 - eye.y) / v.y; return [eye.x + v.x * t, eye.z + v.z * t]; },
    screen(x, z) { v.set(x, 1, z).applyMatrix4(viewM); return [(1 + shift[0] + 2 * f * v.x / -v.z / W) / 2 * W, (1 - shift[1] - 2 * f * v.y / -v.z / H) / 2 * H]; },
    live(now, shake, move) { G.uNow.value = now; G.uShake.value = shake; E.uMove.value.set(move[0] * f / FAR_MM / W, move[1] * f / FAR_MM / H); n = 0; E.uK.value = 0; shot(liveT, 0, 0, 0, 0, 0); show(); },
    refine(now) { // one more slightly shifted picture into the still; true when it is done
      if (n >= AVERAGE) return true; G.uNow.value = now; G.uShake.value = 0; E.uMove.value.set(0, 0); if (!n) shot(liveT, 0, 0, 0, 0, 0);
      const r = Math.sqrt(halton(n, 2)), a = halton(n, 3) * 6.2832; shot(oneT, halton(n, 5) - 0.5, halton(n, 7) - 0.5, r * Math.cos(a), r * Math.sin(a), n + 1);
      mix_.uniforms.uOld.value = meanT[0].texture; mix_.uniforms.uNew.value = oneT.texture; mix_.uniforms.uK.value = 1 / ++n; draw(mix_, meanT[1]); meanT.reverse();
      if (n === AVERAGE) { copy.uniforms.uT.value = meanT[0].texture; draw(copy, stillT); copy.uniforms.uT.value = liveT.texture; draw(copy, thenT); have = true; }
      const t = Math.min(1, Math.max(0, (n - 8) / 28)); E.uK.value = t * t * (3 - 2 * t); show(); return n >= AVERAGE;
    },
    trayBox: () => { const r = f / W; return { wide: r * (span[1] - span[0]), high: r * (span[3] - span[2]), x: (1 + shift[0]) / 2 + r * (span[0] + span[1]) / 2, y: ((1 - shift[1]) / 2) - f / H * (span[2] + span[3]) / 2 }; }, // for placing the still, as shares of the window
    again: () => { n = 0; }, scenes: [[sunScene, () => shade], [view, () => gbuf], [postScene, () => state]], passes: [[light, () => liveT], [mix_, () => meanT[0]], [copy, () => stillT], [finish, () => null]], quad, flat, flatCam,
    dispose() { for (const x of bin) x.dispose(); for (const t of [gbuf, liveT, oneT, stillT, thenT, ...meanT]) t?.dispose(); for (const s of [view, sunScene, postScene]) s.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); }); },
  };
}
