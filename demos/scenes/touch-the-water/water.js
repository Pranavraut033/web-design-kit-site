import * as THREE from 'three';
// The water's surface as a sum of standing waves between four stone walls. Every wave keeps its own true pace, so nothing
// has to be approximated: a touch is spread over all of them, each is turned by the exact amount for its own pace and
// weakened by its own loss, and a Fourier transform on the graphics chip adds them up to one surface for each picture.
export const G = 9.81, TENSION = 7.28e-5, NU = 1.0e-6; // gravity; surface tension over density; viscosity (water at 20 degrees)
export const FILM = 0.55;       // share of a full skin of dust and grease on the water, which eats short waves (0 clean, 1 full)
export const WALL_LOSS = 0.16;  // per second: what the meniscus and rough stone take
export const STEP = 1 / 240, SHUTTER = 1 / 110;
export const pace = (k, depth) => Math.sqrt((G * k + TENSION * k ** 3) * Math.tanh(k * depth));
export const loss = (k, depth) => 2 * NU * k * k + FILM * k * Math.sqrt(NU * pace(k, depth)) / 2.83 + WALL_LOSS;
const SRC = 6, f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : s + '.'; };

export function makeWater({ pass, draw, half, depth, cells, lengths, shortest }) {
  const [NX, NZ] = cells, [LX, LZ] = lengths, MX = Math.ceil(2 * LX / shortest), MZ = Math.ceil(2 * LZ / shortest);
  const near = { type: THREE.FloatType, format: THREE.RGFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  let modes = [half(MX, MZ, near), half(MX, MZ, near)], now = half(MX, MZ, near), row = [half(NX, MZ, near), half(NX, MZ, near)], all = [half(NX, NZ, near), half(NX, NZ, near)];
  const surface = half(NX, NZ, { generateMipmaps: false }), probe = half(NX, NZ, { minFilter: THREE.LinearMipmapNearestFilter, generateMipmaps: true }), one = half(1, 1, { type: THREE.FloatType });
  const list = Array.from({ length: SRC }, () => new THREE.Vector4());
  const moveU = { uM: { value: null }, uT: { value: 0 }, uShut: { value: 0 }, uSrc: { value: list }, uCount: { value: 0 }, uCalm: { value: 1 } };
  const move = pass(`uniform sampler2D uM; uniform float uT,uShut,uCalm; uniform vec4 uSrc[${SRC}]; uniform int uCount;
    void main(){ ivec2 id=ivec2(gl_FragCoord.xy); vec2 m=vec2(id), kv=m*3.14159265/vec2(${f(LX)},${f(LZ)}); float k=length(kv); if(id.x+id.y==0||k>${f(Math.PI * 2 / shortest)}){ o=vec4(0.); return; }
      float th=tanh(min(k*${f(depth)},20.)), w=sqrt((${f(G)}*k+${f(TENSION)}*k*k*k)*th), g=${f(2 * NU)}*k*k+${f(FILM)}*k*sqrt(${f(NU)}*w)/2.83+${f(WALL_LOSS)};
      vec2 s=texelFetch(uM,id,0).rg; // height and speed of this wave
      for(int i=0;i<uCount;i++){ vec4 q=uSrc[i]; vec2 c=cos(kv*q.xy); s.y-=k*th*q.w*.001*exp(-.5*k*k*q.z*q.z)*c.x*c.y*(id.x>0?2.:1.)*(id.y>0?2.:1.)/${f(LX * LZ)}; }
      float c=cos(w*uT), n=sin(w*uT), e=exp(-g*uT)*uCalm, a=.5*w*uShut; if(a>1e-3) e*=sin(a)/a; // the eye and a camera blur the quickest ripples
      o=vec4(vec2(s.x*c+s.y/w*n, s.y*c-s.x*w*n)*e,0.,1.); }`, moveU);
  const plan = (n) => { const r = []; while (n > 1) { const k = n % 8 === 0 && n !== 16 ? 8 : Math.min(n, 16); r.push(k); n /= k; } return r; };
  const fft = (R, first, up) => pass(`uniform sampler2D uM; uniform int uS; const int N=${up ? NZ : NX};
    vec2 mul(vec2 a,vec2 b){ return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x); } vec2 turn(float a){ return vec2(cos(a),sin(a)); }
    void main(){ ivec2 id=ivec2(gl_FragCoord.xy); int i=id.${up ? 'y' : 'x'}, q=uS/${R}, b=(i/uS)*q+i%q; vec2 t=turn(6.28318531*float(i%uS)/float(uS)), w=vec2(1.,0.), s=vec2(0.); ${first && up ? `int x=id.x%2==0?id.x/2:${NX - 1}-(id.x-1)/2;` : ''}
      for(int m=0;m<${R};m++){ int n=b+m*(N/${R}); ${first ? `if(n<${up ? MZ : MX}) s+=mul(texelFetch(uM,ivec2(${up ? 'x,n' : 'n,id.y'}),0).r*turn(${f(Math.PI / 2)}*float(n)/float(N)),w);` : `s+=mul(texelFetch(uM,ivec2(${up ? 'id.x,n' : 'n,id.y'}),0).rg,w);`} w=mul(w,t); }
      o=vec4(s,0.,1.); }`, { uM: { value: null }, uS: { value: 1 } });
  const chain = [];
  for (const up of [false, true]) { let s = 1; plan(up ? NZ : NX).forEach((R, i) => { s *= R; chain.push({ m: fft(R, i === 0, up), s, up }); }); }
  const slopes = pass(`uniform sampler2D uM; const ivec2 N=ivec2(${NX},${NZ});
    float h(ivec2 p){ p=ivec2(p.x<0?-1-p.x:p.x>=N.x?2*N.x-1-p.x:p.x, p.y<0?-1-p.y:p.y>=N.y?2*N.y-1-p.y:p.y); return texelFetch(uM,ivec2(p.x,p.y%2==0?p.y/2:N.y-1-(p.y-1)/2),0).r; }
    void main(){ ivec2 p=ivec2(gl_FragCoord.xy), X=ivec2(1,0), Y=ivec2(0,1); vec2 g=vec2(8.*(h(p+X)-h(p-X))-h(p+2*X)+h(p-2*X),8.*(h(p+Y)-h(p-Y))-h(p+2*Y)+h(p-2*Y))/12.*vec2(${f(NX / LX)},${f(NZ / LZ)}); o=vec4(h(p),g,dot(g,g)); }`, { uM: { value: null } });
  const copy = pass('uniform sampler2D uM; uniform float uL; void main(){ o=textureLod(uM,vUv,uL); }', { uM: { value: null }, uL: { value: 0 } });
  const run = (m, from, to) => { m.uniforms.uM.value = from.texture; draw(m, to); };
  function clear() { moveU.uCalm.value = 0; moveU.uCount.value = 0; for (const t of modes) run(move, modes[0] === t ? modes[1] : modes[0], t); moveU.uCalm.value = 1; }
  return {
    surface, size: [MX, MZ], clear, materials: [move, ...chain.map((c) => c.m), slopes, copy],
    // sources: [x, z, radius, push in newton seconds], x and z from the corner of the basin
    step(sources, calm = 1) {
      moveU.uCount.value = Math.min(SRC, sources.length); sources.slice(0, SRC).forEach((s, i) => list[i].set(...s));
      moveU.uT.value = STEP; moveU.uShut.value = 0; moveU.uCalm.value = calm; run(move, modes[0], modes[1]); modes.reverse(); moveU.uCalm.value = 1;
    },
    shape(ahead) { // the surface `ahead` seconds after the last step: worked out, not guessed between two steps
      moveU.uCount.value = 0; moveU.uT.value = ahead; moveU.uShut.value = SHUTTER; run(move, modes[0], now);
      let from = now; for (const { m, s, up } of chain) { const to = (up ? all : row); m.uniforms.uS.value = s; run(m, from, to[1]); to.reverse(); from = to[0]; }
      run(slopes, from, surface);
    },
    async unrest(renderer) { // average steepness of the whole surface, read back without waiting for it
      copy.uniforms.uL.value = 0; run(copy, surface, probe); copy.uniforms.uL.value = 20; run(copy, probe, one);
      const out = new Float32Array(4); await renderer.readRenderTargetPixelsAsync(one, 0, 0, 1, 1, out); return Math.sqrt(Math.max(0, out[3]));
    },
    dispose() { [...modes, now, ...row, ...all, surface, probe, one].forEach((t) => t.dispose()); [move, slopes, copy, ...chain.map((c) => c.m)].forEach((m) => m.dispose()); },
  };
}
