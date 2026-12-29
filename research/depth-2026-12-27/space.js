// Shared by the three sketches: one lit, foggy space behind the whole page, and cards that travel through it on curves.
// Runs inside the real home page after ../flow-2026-12-27/core.js (Flow). Uses names from site/site.js: sheets, calm, pack.
// No library: plain WebGL2.
const World = (() => {
  const canvas = Object.assign(document.createElement('canvas'), { className: 'world' }); canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  Flow.style(`html { background: #071524; } body { background: none !important; overflow-x: clip; } .world { position: fixed; inset: 0; width: 100%; height: 100%; z-index: -1; display: block; }`);
  document.body.prepend(canvas);
  const hdr = gl && gl.getExtension('EXT_color_buffer_float'); gl?.getExtension('OES_texture_float_linear');
  const QUAD = `#version 300 es
  void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
  function program(vs, fs) {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs || QUAD], [gl.FRAGMENT_SHADER, fs]].forEach(([k, src]) => { const s = gl.createShader(k); gl.shaderSource(s, src.trim()); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s)); gl.attachShader(p, s); });
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
    const at = {}; return { p, use() { gl.useProgram(p); return this; }, set(name, v) { const l = at[name] ??= gl.getUniformLocation(p, name); if (l === null) return this;
      if (typeof v === 'number') gl.uniform1f(l, v); else if (v.length === 16) gl.uniformMatrix4fv(l, false, v); else if (name.endsWith('[0]')) gl[`uniform${v.size || 1}fv`](l, v); else gl[`uniform${v.length}fv`](l, v); return this; },
      tex(name, t, unit) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(at[name] ??= gl.getUniformLocation(p, name), unit); return this; } };
  }
  function target(w, h, depth) {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, hdr ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    let rb; if (depth) { rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); }
    return { tex, fb, w, h, drop() { gl.deleteTexture(tex); gl.deleteFramebuffer(fb); if (rb) gl.deleteRenderbuffer(rb); } };
  }
  const into = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null); gl.viewport(0, 0, t ? t.w : canvas.width, t ? t.h : canvas.height); };
  const quad = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  // Column-major 4x4 matrices.
  const M = {
    mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; },
    lens(fov, aspect, near, far) { const f = 1 / Math.tan(fov / 2), n = 1 / (near - far); return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * n, -1, 0, 0, 2 * far * near * n, 0]); },
    look(e, c, u = [0, 1, 0]) { const s = (a, b) => a.map((v, i) => v - b[i]), x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], n = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const z = n(s(e, c)), r = n(x(u, z)), y = x(z, r); return new Float32Array([r[0], y[0], z[0], 0, r[1], y[1], z[1], 0, r[2], y[2], z[2], 0, -d(r, e), -d(y, e), -d(z, e), 1]); }
  };
  const down = gl && program('', `#version 300 es
    precision highp float; uniform sampler2D src; uniform vec2 px; uniform float cut; out vec4 o;
    void main(){ vec2 u = gl_FragCoord.xy * px; vec2 d = px * .5; vec3 c = (texture(src,u+d*vec2(-1,-1)).rgb+texture(src,u+d*vec2(1,-1)).rgb+texture(src,u+d*vec2(-1,1)).rgb+texture(src,u+d).rgb)*.25;
      float l = max(c.r,max(c.g,c.b)); o = vec4(c * (cut > 0. ? smoothstep(cut*.6, cut*1.6, l) : 1.), 1.); }`);
  const up = gl && program('', `#version 300 es
    precision highp float; uniform sampler2D src; uniform vec2 px; uniform vec2 sp; out vec4 o;
    void main(){ vec2 u = gl_FragCoord.xy * px; vec3 c = texture(src,u).rgb*4.; for(int i=0;i<4;i++){ vec2 a = i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1); c += texture(src,u+a*sp).rgb*2.; vec2 b = i==0?vec2(1,1):i==1?vec2(-1,1):i==2?vec2(1,-1):vec2(-1,-1); c += texture(src,u+b*sp).rgb; } o = vec4(c/16.,1.); }`);
  const finish = gl && program('', `#version 300 es
    precision highp float; uniform sampler2D scene, glow; uniform vec2 px; uniform float amount, expo, time; out vec4 o;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))+time)*43758.5453); }
    void main(){ vec2 u = gl_FragCoord.xy*px; vec3 c = (texture(scene,u).rgb + texture(glow,u).rgb*amount)*expo;
      c = clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.); c = pow(c, vec3(1./2.2)); o = vec4(c + (h(gl_FragCoord.xy)-.5)/160., 1.); }`);   // the grain hides bands in the fog
  let scene, pyramid = [], share = 1, slow = 0, quick = 0, draw = null, opts = {}, seen = 0, broken = !gl;
  const pointer = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, inside: false };
  addEventListener('pointermove', e => { pointer.tx = e.clientX / innerWidth * 2 - 1; pointer.ty = 1 - e.clientY / innerHeight * 2; pointer.inside = true; }, { passive: true });
  function size() {
    const r = Math.min(devicePixelRatio || 1, 1.5) * share * (opts.scale || 1), w = Math.max(2, Math.round(innerWidth * r)), h = Math.max(2, Math.round(innerHeight * r));
    if (scene && canvas.width === w && canvas.height === h) return; canvas.width = w; canvas.height = h;
    [scene, ...pyramid].forEach(t => t?.drop()); scene = target(w, h, true); pyramid = []; for (let i = 0, a = w, b = h; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); pyramid.push(target(a, b)); }
  }
  let t = 0;
  function render() {
    if (broken || !draw) return; size(); into(scene); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    draw({ t, w: scene.w, h: scene.h, aspect: scene.w / scene.h, scroll: scrollY / innerHeight, pointer });
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); let from = scene; down.use();
    pyramid.forEach((p, i) => { into(p); down.set('px', [1 / p.w, 1 / p.h]).set('cut', i ? 0 : opts.cut ?? 0.9).tex('src', from.tex, 0); quad(); from = p; });
    up.use(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = pyramid.length - 1; i > 0; i--) { const a = pyramid[i], b = pyramid[i - 1]; into(b); up.set('px', [1 / b.w, 1 / b.h]).set('sp', [1 / a.w, 1 / a.h]).tex('src', a.tex, 0); quad(); }
    gl.disable(gl.BLEND); into(null); finish.use().set('px', [1 / canvas.width, 1 / canvas.height]).set('amount', opts.glow ?? 0.16).set('expo', opts.expo ?? 1).set('time', calm.matches ? 0 : t % 7).tex('scene', scene.tex, 0).tex('glow', pyramid[0].tex, 1); quad();
  }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); broken = true; canvas.style.display = 'none'; });
  let before = 0;
  Flow.add({
    step(d) { t += d; const k = 1 - Math.exp(-d / 0.18), ox = pointer.x, oy = pointer.y; pointer.x += (pointer.tx - ox) * k; pointer.y += (pointer.ty - oy) * k; pointer.vx = (pointer.x - ox) / d; pointer.vy = (pointer.y - oy) / d; opts.step?.(d, t); },
    draw() { const now = performance.now(), gap = now - before; before = now;
      if (gap < 200 && ++seen > 30) { if (gap > 24) slow++; else quick++; if (slow + quick > 50) { if (slow > 14 && share > 0.5) share *= 0.8; slow = quick = 0; } }   // a slower machine gets a coarser picture, not a slower page
      render(); } });
  return { gl, canvas, program, target, into, quad, M, QUAD, pointer, Flow, get time() { return t; }, get share() { return share; }, get failed() { return broken; }, render,
    start(o, f) { opts = o; draw = f; if (broken) return; render(); if (calm.matches) { addEventListener('resize', render); addEventListener('scroll', () => requestAnimationFrame(render), { passive: true }); } } };
})();

// The cards. They are placed along a sine path, and scrolling carries each one through the space on a curve: it comes out of the
// fog from the side, turns to face you, lies still and flat through the middle of the screen, then swings away and sinks into the fog.
const Arc = (() => {
  const box = document.querySelector('.sheets'), state = new Map(), chance = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  let o = {}, queued = false, moved = -1, tops = new Map();
  sheets.forEach((s, i) => state.set(s, { i, x: 0, y: 0, w: 360, h: 500, birth: 0, wait: 0 })); pack.disconnect();
  Flow.style(`.grid.masonry, .sheets.flat { display: block; } .sheets, .grid { position: relative; } .sheets.flat .grid { display: contents; } .sheet { position: absolute; left: 0; top: 0; border-color: transparent; will-change: transform, opacity; }`);
  const groups = () => box.classList.contains('flat') ? [[box, sheets.filter(s => !s.hidden)]] : [...box.querySelectorAll('section[data-section]:not([hidden]) .grid')].map(g => [g, [...g.children].filter(s => state.has(s) && !s.hidden)]);
  const path = y => (o.wave ?? 0.17) * Math.sin(y / (o.length ?? 760));
  function lay() {
    queued = false; box.style.height = ''; const G = groups();
    for (const [el, cards] of G) { const W = el.clientWidth; for (const s of cards) { const c = state.get(s), w = W < 640 ? W : Math.round(Math.min(W, 330 + chance(c.i) * 150)); if (w !== c.w) { c.w = w; s.style.width = w + 'px'; } } }
    for (const [el, cards] of G) {
      const W = el.clientWidth, one = W < 640; cards.forEach(s => { state.get(s).h = s.offsetHeight; }); const lanes = one ? 1 : W < 1040 ? 2 : W < 1500 ? 3 : 4, foot = new Array(lanes).fill(0); let end = 0;
      for (const s of cards) { const c = state.get(s); let k = 0; for (let i = 1; i < lanes; i++) if (foot[i] < foot[k] - 4) k = i;
        // Each lane starts at its own height, so no two cards share a line. Lanes swing together along the same sine.
        const y = foot[k] || (one ? 0 : 150 * (1 - Math.cos(k * 2.1 + 0.5))), free = W - lanes * 400 > 0 ? 400 : W / lanes, mid = W / 2 + (k - (lanes - 1) / 2) * free + (one ? 0 : Math.min(W * path(y + c.h / 2), Math.max(0, (W - free * lanes) / 2 + 20)) );
        c.w = Math.min(c.w, one ? W : free - 22); s.style.width = c.w + 'px'; c.x = Math.max(0, Math.min(W - c.w, mid - c.w / 2)); c.y = y; foot[k] = y + c.h + 34 + chance(c.i + 4) * 60; end = Math.max(end, y + c.h); }
      el.style.height = end + 'px';
    }
    tops = new Map(G.map(([el]) => [el, el.getBoundingClientRect().top + scrollY])); moved = -1; draw(true);
  }
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(lay); } };
  function place(s, now) {
    const c = state.get(s), el = box.classList.contains('flat') ? box : s.parentElement, top = tops.get(el); if (top === undefined) return;
    const vh = innerHeight, mid = top + c.y + c.h / 2 - scrollY - vh * 0.54, W = el.clientWidth, side = c.x + c.w / 2 < W / 2 ? -1 : 1, small = W < 640;
    // How far the card is outside the calm middle, in screens. Nothing bends while the card can be used.
    const calmZone = Math.max(0.2, c.h / vh / 2 - 0.16), u = mid / vh, e = Math.sign(u) * Math.max(0, Math.abs(u) - calmZone), held = calm.matches || s.contains(document.activeElement);
    let a = held ? 0 : Math.abs(e); const sway = Math.sin(Math.min(1.6, a) * Math.PI * 0.62), sink = Math.exp(Math.min(1.1, a) * (o.sink ?? 2.1)) - 1;
    let x = c.x + side * W * (small ? 0.1 : o.swing ?? 0.16) * sway * sway, y = c.y + Math.sign(e) * sink * 26, z = -sink * (small ? 60 : 130), ry = -side * (small ? 12 : o.turn ?? 34) * (1 - Math.exp(-a * 2.6)), rx = -Math.sign(e) * 16 * (1 - Math.exp(-a * 2)), rz = side * Math.sign(e) * 5 * sway, op = Math.exp(-Math.pow(a * (o.fog ?? 1.5), 2));
    if (c.birth) { const q = Math.max(0, now - c.birth - c.wait), k = Math.exp(-q * 4.2); if (k < 0.004) c.birth = 0; else { x += side * W * 0.3 * k * Math.cos(q * 3.1); y += 240 * k * Math.sin(q * 3.1 + 0.6); z -= 620 * k; ry += side * 60 * k; op *= 1 - Math.exp(-q * 5); } }   // new cards curl in and settle
    s.style.transform = `perspective(1300px) translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${z.toFixed(2)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`; s.style.opacity = op.toFixed(3); s.style.zIndex = 100 - Math.round(Math.min(1.5, a) * 60); s.style.pointerEvents = op < 0.35 ? 'none' : ''; c.a = a; c.side = side;
  }
  function draw(all) { const now = World.time, still = Math.abs(scrollY - moved) < 0.4; moved = scrollY; if (all) sheets.forEach(s => { if (s.offsetParent) place(s, now); }); else Flow.near.forEach(s => { if (!still || state.get(s).birth || s.matches(':focus-within') !== state.get(s).focus) { state.get(s).focus = s.matches(':focus-within'); place(s, now); } }); }
  return { state, path, chance, lay, ask,
    start(options = {}) {
      o = options; lay(); const size = new ResizeObserver(ask); sheets.forEach(s => size.observe(s)); size.observe(document.body); addEventListener('resize', ask);
      const original = window.show; window.show = function (...a) { const r = original.apply(this, a); lay(); return r; };
      Flow.onChange(cards => { if (calm.matches) return; cards.forEach((s, n) => Object.assign(state.get(s), { birth: World.time || 0.001, wait: 0.35 * (1 - Math.exp(-n * 0.45)) })); draw(true); });
      const target = document.getElementById(location.hash.slice(1)); if (target?.classList.contains('sheet')) target.scrollIntoView({ behavior: 'instant' });
      if (!calm.matches) Flow.add({ draw: () => draw(false) }); } };
})();
