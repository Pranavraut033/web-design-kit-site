// 2. "Fifteen strands". A rope walk: the long dim shed where people twisted many thin strands into one rope.
// You travel along the rope as you scroll. Runs after core.js (Flow) and space.js (World, Arc).
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], bench = $('#bench'), off = World.failed;
  const { exp, sin, cos, min, max, PI, hypot, floor, abs, sign } = Math, mix = (a, b, k) => a + (b - a) * k, sat = x => min(1, max(0, x));
  const small = () => innerWidth < 760;
  // The light in each strand, cold to warm: sky, window, flax, lamp, ember.
  const RAMP = [[0.16, 0.42, 1], [0.3, 0.72, 1], [1, 0.74, 0.38], [1, 0.6, 0.16], [1, 0.27, 0.1]];
  const tint = i => { const x = i / 14 * 4, k = min(3, floor(x)); return RAMP[k].map((v, c) => mix(v, RAMP[k + 1][c], x - k)); };
  const css = c => { const g = c.map(v => mix(v, 1, 0.3) ** (1 / 2.2) * 255 | 0); return `rgb(${g})`; };
  const TINT = Array.from({ length: 15 }, (_, i) => tint(i));

  // ---------------------------------------------------------------- the page
  Flow.style(`
    html { overflow-x: clip; background: radial-gradient(60% 46% at 74% 34%, #3a2a1c, transparent), radial-gradient(90% 70% at 20% 90%, #10324f, transparent), #071524; background-attachment: fixed; }
    .hero, .install { background: none; } .pegbar { background: #0a1c2e; } .hero, .install, .compare { position: relative; }
    .finder { background: none; border: 0; padding-top: 6px; pointer-events: none; } .tabs { width: min(1200px, 100% - 24px); margin-inline: auto; border-radius: 99px; background: #0a1c2e; box-shadow: 0 10px 30px #02080f99; overflow: hidden; pointer-events: auto; } .finder .pill, .tabs button { border-radius: 99px; } .tabs button { color: #b9cbd8; } .tabs button:hover { color: #fff; border-color: #4779a8; } .tabs button:active { background: #17344f; } .tabs button[aria-pressed="true"] { color: #1a1206; } .finder .pill { background: #f0c25a; } .tabs .move { background: #12304a; color: #fff; border-color: #35597d; }
    .hero > .wrap { max-width: 1240px; padding-top: 14px; } .title { gap: 14px 40px; grid-template-columns: minmax(0, 11fr) minmax(0, 12fr); }
    .title h1 { position: relative; z-index: 1; font-size: clamp(42px, 8vw, 104px); padding: 12px 0 8px; } h1 b, h2 b { display: inline-block; font-weight: inherit; will-change: transform; }
    .lede, .bench, .compare h2, .install-words, .galleryhead, .fan h3, .fan li, .label, .foot, #tried, .pair > p, .compare .note { position: relative; }
    .slate, .slate b { color: #fff; } .made-up { z-index: 2; } .fan h3, .fan > p { z-index: 2; text-shadow: 0 0 22px #050f1a, 0 0 8px #050f1a; } .names { position: absolute; inset: 0; width: 100%; height: 100%; } .names path { fill: none; stroke-width: 5; stroke-linecap: round; } .say, .eggs, .fan > p { position: relative; } .eggs { width: fit-content; } .app { z-index: 1; }
    .lede { padding-top: 10px; } .lede p { color: #dbe8f1; max-width: 38ch; } .slate { border: 0; padding-top: 0; margin-top: 0; position: relative; }
    .app { max-width: 540px; border-radius: 30px 64px 30px 46px; padding: 22px 34px 22px 30px; box-shadow: 0 30px 60px #02080fb0, -30px 20px 90px -20px rgb(255 170 80 / calc(0.5 * var(--on, 1))); } .bench.plain .app { box-shadow: 0 20px 50px -12px #000; }
    .bench .say { max-width: 540px; margin-inline: auto; text-shadow: 0 0 12px #050f1a, 0 0 4px #050f1a; } .made-up { position: relative; max-width: 540px; margin-inline: auto; color: #dbe8f1; text-shadow: 0 0 10px #050f1a, 0 0 4px #050f1a; }
    .compare { max-width: 1380px; padding-top: 34vh; isolation: isolate; } .compare h2 { font-size: clamp(38px, 7.4vw, 104px); line-height: 0.94; max-width: 12ch; color: #fff; }
    .compare .picks { margin-left: 9vw; gap: 8px; } .picks label { border-radius: 99px; background: #0a1c2ed9; border-color: #4d7291; color: #dbe8f1; } .picks label:hover { color: #fff; border-color: #fff; } .picks label:active { background: #17344f; } .picks label:has(:checked) { background: #f0c25a; border-color: #f0c25a; color: #1a1206; }
    .pair > p { margin-left: 16vw; max-width: 50ch; color: #c9d9e4; } .pair > p q { color: #fff; } .compare .note { margin-left: 24vw; max-width: 72ch; color: #d3e0ea; } .compare .note a, #gallery .eggs summary { color: #f0c25a; }
    .compare .slot { width: 88%; margin-left: 9%; } .compare .stage:not(:modal) { border-radius: 26px 92px 40px 60px; border: 0; box-shadow: 0 50px 110px #010509d9; } .compare .stage:not(:modal) .stage-bar { padding-right: 60px; }
    .install { margin-top: 22vh; } .install > .wrap { display: block; max-width: none; padding: 0; } .install-words { width: min(600px, 100% - 48px); margin-left: max(24px, 7vw); } .install-words p { color: #dbe8f1; max-width: 46ch; } .install-words .copy { margin-left: 1.2vw; } .install-words details:nth-of-type(1) { margin-left: 3.6vw; } .install-words details:nth-of-type(2) { margin-left: 6.4vw; } .install-words > p { margin-left: 8.6vw; } .install h2 { font-size: clamp(44px, 8vw, 112px); white-space: nowrap; }
    .jobs { height: 340vh; margin-top: 20vh; } .fan { position: sticky; top: 0; height: 100vh; height: 100svh; }
    .fan h3 { position: absolute; margin: 0; left: 5vw; bottom: 8.5vh; max-width: 5ch; font-size: clamp(34px, 5.4vw, 76px); line-height: 0.94; letter-spacing: -0.035em; font-weight: 780; }
    .fan ol { position: static; columns: auto; margin: 0; } .fan li { position: absolute; z-index: 1; left: 0; top: 0; padding: 14px 24px; border: 0; font-size: calc(var(--z, 1) * clamp(19px, 2.3vw, 33px)); font-weight: 720; letter-spacing: -0.02em; line-height: 1; white-space: nowrap; color: #a9bccb; transform-origin: 50% 50%; transition: color 500ms ease-out; }
    .fan li.lit { color: var(--c); } .fan li::before { width: auto; margin-right: 7px; font-size: 12px; color: inherit; letter-spacing: 0; vertical-align: 0.3em; }
    .fan > p.see { position: absolute; margin: 0; right: 6vw; bottom: 7vh; padding: 4px 16px; }
    #gallery { max-width: 1500px; padding-top: 12vh; isolation: isolate; } .galleryhead { font-size: clamp(36px, 6vw, 86px); line-height: 0.96; max-width: 12ch; margin: 0 0 24px 6vw; color: #fff; } #gallery .eggs, #tried, #q-status, #none { margin-left: 8vw; color: #d3e0ea; } #tried { width: fit-content; max-width: 40ch; } #gallery .eggs li.got { color: #fff; }
    .sheets { max-width: 1440px; margin-inline: auto; } .sheet { border-radius: 24px; box-shadow: 0 34px 70px #010509c4; } .haze { position: absolute; inset: -1px; border-radius: inherit; background: linear-gradient(200deg, #2a3646, #16202e); display: none; pointer-events: none; } .label { width: fit-content; margin: 56px 0 44px 2vw; font: 780 clamp(28px, 4vw, 56px)/1 var(--sans); letter-spacing: -0.03em; text-transform: none; color: #fff; } .label::after { display: none; } section[data-section]:nth-child(even) .label { margin-left: 34vw; }
    .foot { color: #d3e0ea; } .foot a { color: #f0c25a; } .support { border-radius: 40px 90px 40px 60px; padding: 34px 48px; }
    @media (max-width: 960px) { .compare .picks, .pair > p, .compare .note, .galleryhead, #gallery .eggs, #tried, #q-status, .label, section[data-section]:nth-child(even) .label { margin-left: 0; } .title { grid-template-columns: minmax(0, 1fr); } }
    @media (max-width: 760px) { .title h1 { font-size: 13.4vw; line-height: 0.98; } .bench { margin-top: 170px; } .install-words > :nth-child(n) { margin-left: 0; } .compare .slot { width: 100%; margin-left: 0; } .compare .stage:not(:modal) { border-radius: 24px 24px 40px 24px; } .compare .stage:not(:modal) .stage-bar { padding-right: 12px; } .app { padding: 16px; border-radius: 24px 40px 24px 32px; } .install h2 { white-space: normal; } .support { padding: 26px 24px; }
      .fan h3 { left: 20px; bottom: auto; top: 74px; max-width: none; font-size: 34px; } .fan > p.see { right: 0; bottom: 3vh; } .fan li { padding: 6px 8px; } }`);

  // Words sit on a sine. With one worker (Generic) they fall flat. The text itself stays ordinary text.
  const riding = [];
  function split(h) {
    const make = n => { const f = document.createDocumentFragment(); n.textContent.split(/(\s+)/).forEach(t => { if (!t.trim()) f.append(t); else { const b = document.createElement('b'); b.textContent = t; f.append(b); riding.push({ b, h, x: 0, w: 0 }); } }); return f; };
    const w = document.createTreeWalker(h, NodeFilter.SHOW_TEXT), list = []; while (w.nextNode()) list.push(w.currentNode); list.forEach(n => n.replaceWith(make(n)));
  }
  $$('.title h1, .compare h2, .install h2, .galleryhead').forEach(split);

  // Install: the words, then the fan of fifteen, which holds still while the light goes round.
  const inner = $('.install > .wrap'), words = inner.firstElementChild, jobs = $('.jobs'), fan = document.createElement('div'); words.className = 'install-words'; fan.className = 'fan'; fan.append(...jobs.childNodes); jobs.append(fan); fan.querySelector('p').className = 'see';
  const names = $$('.jobs li'); names.forEach((li, i) => { li.style.setProperty('--c', css(TINT[i])); li.style.setProperty('--z', [1.25, 0.95, 1.4, 1.05, 0.9, 1.3, 1, 1.45, 1.15, 0.95, 1.3, 1, 0.9, 1.2, 1.5][i]); });
  const tips = names.map(() => ({ x: 0, y: 0 }));
  // Where words lie, the picture itself goes into shadow: what (one box for all of them), how dark, how soft in px.
  const SHADE = [[['.title h1 .line'], 0.8, 60], [['.lede'], 0.95, 76], [['.slate'], 0.95, 70], [['.throw'], 0.95, 40], [['.say'], 0.9, 30], [['.made-up'], 1, 40], [['.compare h2'], 0.8, 90], [['.pair > p'], 1, 60], [['.compare .note'], 1, 60], [['.install-words'], 0.95, 90], [['.galleryhead'], 0.8, 90], [['.eggs', '#tried'], 1, 60], [['.label'], 1, 60], [['.foot'], 1, 60], [['.fan h3'], 0.8, 50], [['.see'], 1, 34], [['.fan li'], 0.95, 38]], MOST = 24;
  let shades = [];
  let K = [], fanTop = 0, fanRun = 1;
  function layPage() {
    const W = innerWidth, H = fan.offsetHeight || innerHeight, s = small();
    names.forEach((li, i) => {
      const w = li.offsetWidth, h = li.offsetHeight; let x, y;
      if (s) { const side = i % 2 ? 1 : -1; y = H * (0.19 + 0.70 * i / 14); x = W * 0.5 + side * (W / 2 - w / 2 + 6 - 13 * (1 + sin(i * 0.55))); }     // two hanging curves, left and right by turns
      else { const a = PI * (i < 7 ? 1.03 + 0.67 * i / 6 : 1.97 + 0.68 * (i - 7) / 7), r = 1 + 0.09 * sin(i * 2.4); x = W * (0.5 + 0.4 * r * cos(a)); y = H * (0.53 + 0.38 * r * sin(a)); }     // round the rope, with a gap at the upper right where it leaves
      x = min(W - w / 2 - 12, max(w / 2 + 12, x)); y = min(H - 60, max(s ? 130 : 100, y));
      li.style.transform = `translate(${x - w / 2}px, ${y - h / 2}px) rotate(${(s ? 0 : 5 * sin(i * 1.7)).toFixed(1)}deg)`;
      const dx = W / 2 - x, dy = H * 0.5 - y, l = min(abs((w / 2 - 6) / (dx || 1)), abs((h / 2 - 4) / (dy || 1)), 1) + 12 / hypot(dx, dy); tips[i] = s ? { x: x + sign(dx) * (w / 2 + 2), y } : { x: x + dx * l, y: y + dy * l };
    });
    if (off) {   // without WebGL the strands are plain curved lines
      const ns = 'http://www.w3.org/2000/svg', svg = fan.querySelector('.names') || document.createElementNS(ns, 'svg'); svg.setAttribute('class', 'names'); svg.setAttribute('aria-hidden', 'true'); fan.prepend(svg);
      svg.replaceChildren(...tips.map((p, i) => { const l = document.createElementNS(ns, 'path'), X = W / 2, Y = H * 0.5, dx = p.x - X, dy = p.y - Y; l.setAttribute('d', `M${X} ${Y}Q${X + dx * 0.5 - dy * 0.35} ${Y + dy * 0.5 + dx * 0.35} ${p.x} ${p.y}`); l.setAttribute('stroke', css(TINT[i])); return l; })); }
    const top = el => el.getBoundingClientRect().top + scrollY, vh = innerHeight; fanTop = top(jobs); fanRun = max(1, jobs.offsetHeight - H);
    // Where the eye is, by scroll: s (along the rope), r and a (round it), how far ahead it looks, where that point lies on the screen, how loose the rope is,
    // how far its end has drawn ahead of the eye (reach), and only then how wide the fifteen spread.
    const inn = fanTop - vh * 0.75, out = fanTop + fanRun, key = (y, r, a, look, x, h, loose, reach, fan, s) => ({ y, r, a, look, x, h, loose, reach, fan, s: s ?? 14.2 * y / inn });
    K = [
      s ? key(0, 1.9, 1.2, 9, 0.5, -0.4, 0.6, 0, 0) : key(0, 2.5, 1.06, 11, 0.62, 0.42, 1.2, 0, 0),
      key(top($('.compare')) - vh * 0.1, 1.5, 2.5, 7, 0.35, 0.12, -2, 0, 0),
      key(top($('.compare .slot')), 1.8, 3.6, 7, -0.3, 0.3, -4, 0, 0),
      key(top(words) - vh * 0.3, 1.4, 5.4, 6, 0.4, 0.1, -4, 0, 0),
      key(inn, 1.4, 5.9, 5.6, 0.26, 0.08, -4, 0, 0),
      key(fanTop - vh * 0.34, 1.25, 6.2, 5.2, 0.1, 0.03, -4, 1, 0, 14.6),
      key(fanTop - vh * 0.04, 0.62, 6.45, 5, 0.02, 0, -4, 1, 0.4, 15.2),
      key(fanTop + vh * 0.28, 0.28, 6.6, 5, 0, 0, -4, 1, 1, 15.6),
      key(out - vh * 0.02, 0.28, 7.2, 5, 0, 0, -4, 1, 1, 17.2),
      key(out + vh * 0.3, 0.45, 7.35, 5.4, 0.1, 0.05, -4, 1, 0, 17.7),
      key(out + vh * 0.62, 1.6, 7.6, 6.4, 0.34, 0.2, -4, 0.9, 0, 18.4),
      key(out + vh * 0.95, 1.8, 7.78, 7, 0.56, 0.3, -4, 0, 0, 19.4),
      key(out + vh * 1.5, 1.75, 7.85, 7.5, 0, 0.42, -4, 0, 0, 21.2)
    ];
    K = K.filter((k, i) => !i || k.y > K[i - 1].y + 1);
    shades = SHADE.flatMap(([q, k, soft]) => $$(q[0]).map(el => { const R = document.createRange(), box = { l: 1e9, t: 1e9, r: -1e9, b: -1e9 }; [el, ...q.slice(1).map($)].forEach(n => { if (!n) return; const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); while (w.nextNode()) { if (!w.currentNode.data.trim()) continue; R.selectNodeContents(w.currentNode); const b = R.getBoundingClientRect(); if (b.width) { box.l = min(box.l, b.left); box.t = min(box.t, b.top); box.r = max(box.r, b.right); box.b = max(box.b, b.bottom); } } });
      const y = fan.contains(el) ? -fan.getBoundingClientRect().top : scrollY; return { k, soft, held: fan.contains(el), x: (box.l + box.r) / 2, y: (box.t + box.b) / 2 + y, w: (box.r - box.l) / 2, h: (box.b - box.t) / 2 }; })).filter(b => b.w > 0);
    riding.forEach(o => { o.x = o.b.offsetLeft + o.b.offsetWidth / 2; o.y = o.b.offsetTop; });
    ride(true);
  }
  // A smooth curve through the keys that never overshoots: the eye does not stop at each one.
  const slope = (i, n) => (K[i + 1][n] - K[i][n]) / (K[i + 1].y - K[i].y), lean = (i, n) => { if (!i || i === K.length - 1) return n === 's' ? slope(max(0, i - 1), n) : 0; const a = slope(i - 1, n), b = slope(i, n); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const eyeAt = y => { let i = 0; while (i < K.length - 2 && y > K[i + 1].y) i++; const a = K[i], b = K[i + 1], h = b.y - a.y, q = sat((y - a.y) / h), q2 = q * q, q3 = q2 * q, o = {}; for (const n in a) o[n] = (2 * q3 - 3 * q2 + 1) * a[n] + (q3 - 2 * q2 + q) * h * lean(i, n) + (3 * q2 - 2 * q3) * b[n] + (q3 - q2) * h * lean(i + 1, n); if (y > b.y) o.s += (y - b.y) / innerHeight * V; return o; };
  let rideWas = -1;
  function ride(force) {
    const a = S.on * (small() ? 5 : 15); if (!force && !S.hum && abs(a - rideWas) < 0.02) return; rideWas = a;
    riding.forEach(o => { const p = o.x / (small() ? 210 : 300) + o.y * 0.006, hum = S.hum * 4 * sin(o.x / 60 - World.time * 17); o.b.style.transform = `translateY(${(a * sin(p) + hum).toFixed(2)}px) rotate(${(a * 0.17 * cos(p)).toFixed(2)}deg)`; });
  }

  // ---------------------------------------------------------------- the state
  const S = { on: 1, each: new Float32Array(15).fill(1), lit: new Float32Array(15), loose: 4.6, y: scrollY, hum: 0, plucks: [], fan: new Float32Array(15), far: 0, lamps: 1 };
  // At most two waves run at once; a third waits until one has nearly died out.
  const force = p => { const q = max(0, World.time - p.t); return p.a * (1 - exp(-q / 0.06)) * exp(-q / 0.95); }, pluck = (p, own) => { if (own || S.plucks.filter(o => World.time - o.t < 0.1 || force(o) > 0.12).length < 2) S.plucks.push({ ...p, t: World.time }); };
  let kit = !bench.classList.contains('plain'), chosen = false;
  ['pointerdown', 'keydown'].forEach(e => bench.addEventListener(e, () => { chosen = true; }));
  new MutationObserver(() => { const now = !bench.classList.contains('plain'); if (now === kit) return; kit = now; if (kit) { S.loose = 30; pluck({ s: S.near + 3, a: 0.5, x: 0.5, y: 1 }, true); } if (calm.matches) { settle(); World.render(); } }).observe(bench, { attributeFilter: ['class'] });
  new IntersectionObserver(([e]) => { if (!e.isIntersecting && !chosen && bench.classList.contains('plain')) bench.querySelector('[data-side="1"]').click(); }).observe(bench);
  const reached = i => (scrollY - fanTop - innerHeight * 0.2) / (fanRun - innerHeight * 0.3) * 15 + 0.6 > i ? 1 : 0;
  function lightNames() { names.forEach((li, i) => li.classList.toggle('lit', kit && (calm.matches || off || !!reached(i)))); }
  const spread = e => { S.far = e.reach; for (let i = 0; i < 15; i++) { const q = sat(e.fan * 1.3 - 0.3 * ((i * 4) % 15) / 14); S.fan[i] = S.each[i] * q * q * (3 - 2 * q); } S.open = e.fan; };
  function settle() { S.on = kit ? 1 : 0; S.lamps = S.on; S.each.fill(S.on); S.each[0] = S.on; S.y = scrollY; const e = eyeAt(scrollY); S.loose = e.loose; spread(e); S.lit.fill(S.on); lightNames(); bench.style.setProperty('--on', S.on); ride(true); }
  const chase = (v, to, d, up, down) => v + (to - v) * (1 - exp(-d / (to > v ? up : down)));
  function step(d, t) {
    S.on = chase(S.on, +kit, d, 0.5, 0.35); S.lamps = chase(S.lamps, +kit, d, 0.3, 0.7); S.y += (scrollY - S.y) * (1 - exp(-d / 0.1)); if (abs(scrollY - S.y) > innerHeight * 3) S.y = scrollY;
    const e = eyeAt(S.y); S.loose += (e.loose - S.loose) * (1 - exp(-d / (kit ? 0.75 : 2)));
    for (let i = 0; i < 15; i++) { S.each[i] = chase(S.each[i], +kit, d, 0.12 + i * 0.035, 0.18 + ((i * 7) % 15) * 0.05); S.lit[i] = chase(S.lit[i], kit ? reached(i) : 0, d, 0.16, 0.5); }
    spread(e);
    S.plucks = S.plucks.filter(p => t - p.t < 4.5); S.hum = S.plucks.reduce((m, p) => max(m, force(p) * exp(-(t - p.t) / 0.9)), 0); if (S.hum < 0.01) S.hum = 0;
  }

  // ---------------------------------------------------------------- the rope, worked out once per frame for everybody
  const N = 340, DS = 0.13, ROWS = 19, data = new Float32Array(N * ROWS * 4), V = 3.4;   // rows 0-14 strands, 15 the middle, 16-18 the three lays
  const YARN = 0.078, R2 = YARN * 1.7, R1 = YARN * 2.72, FLOOR = -2.25;
  const cx = (s, t) => 1.9 * sin(s * 0.31 + 3.6) + 0.75 * sin(s * 0.137 + 1.1) + 0.05 * sin(t * 0.9 + s * 0.6), cy = (s, t) => 0.95 * sin(s * 0.24 + 4.4) + 0.35 * sin(s * 0.43 + 0.4) + 0.05 * sin(t * 0.71 - s * 0.5);
  const cam = { eye: [0, 0, 0], view: null, proj: null, all: null, tan: 0.47 };
  function look(t) {
    const e = eyeAt(S.y), sc = e.s, w = S.y / innerHeight, swing = 0.28 * sin(w * 1.9) * (1 - e.fan), a = e.a + swing;
    const eye = [cx(sc, t) + e.r * cos(a) + World.pointer.x * 0.10, cy(sc, t) + e.r * sin(a) * 0.9 + World.pointer.y * 0.06, -sc]; eye[1] = max(FLOOR + 0.7, eye[1]);
    const f = sc + e.look, at = [cx(f, t), cy(f, t), -f], roll = 0.10 * sin(w * 1.3 + 0.4) * (1 - e.fan), aspect = innerWidth / innerHeight; cam.tan = Math.tan(aspect < 1 ? 0.56 : 0.44);
    cam.eye = eye; cam.view = World.M.look(eye, at, [sin(roll), cos(roll), 0]); cam.proj = World.M.lens(2 * Math.atan(cam.tan), aspect, 0.05, 90); cam.sx = e.x; cam.sy = e.h; cam.proj[8] = -e.x; cam.proj[9] = -e.h; cam.all = World.M.mul(cam.proj, cam.view); cam.aspect = aspect; S.near = sc;
  }
  const spot = (px, py, depth) => { const v = cam.view, x = ((px / innerWidth * 2 - 1) - cam.sx) * cam.tan * cam.aspect * depth, y = ((1 - py / innerHeight * 2) - cam.sy) * cam.tan * depth, z = -depth; return [0, 1, 2].map(i => cam.eye[i] + v[i * 4] * x + v[i * 4 + 1] * y + v[i * 4 + 2] * z); };
  const onScreen = p => { const m = cam.all, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return w < 0.2 ? null : [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * 0.5 + 0.5) * innerWidth, (0.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * 0.5) * innerHeight, w]; };
  const tip = new Float32Array(15); let first = 0;
  const TIP = 3.1, loneX = s => cx(s, 0) * 0.55 + 0.9 - 1.9 * exp(-s / 6), loneY = (s, t) => cy(s, 0) * 0.4 - 1.0 + 0.8 * exp(-s / 6) - 0.32 * sin(s * 0.24 + 1) ** 2 + 0.015 * sin(t * 0.7 + s * 0.3);   // the one left over hangs slack in the shed; you walk past it
  function twist(t) {
    const sc = S.near, j0 = floor((sc - 1.6) / DS); first = j0 * DS; const box = fan.getBoundingClientRect(), anyFan = S.far > 0.001, lead = sc + S.loose, bend = 0.3;
    let loneD = [0, 0]; const A = []; for (let i = 0; i < 15; i++) { const g = i === 7 ? 1 - S.each[7] : 0, p = anyFan ? spot(mix(tips[i].x, tips[0].x, g), box.top + mix(tips[i].y, tips[0].y, g), TIP) : null; tip[i] = p ? mix(first, -p[2], S.far * (i === 7 ? 1 : S.each[i])) : first - 1; if (p && g) loneD = [p[0] - loneX(-p[2]), p[1] - loneY(-p[2], t)]; A.push(p ? [p[0] - cx(-p[2], t), p[1] - cy(-p[2], t)] : [0, 0]); }
    const live = S.plucks.map(p => ({ ...p, q: max(0, t - p.t), k: force(p) }));
    for (let j = 0; j < N; j++) {
      const s = first + j * DS; let X = cx(s, t), Y = cy(s, t), zing = 0;
      for (const p of live) { const r = abs(s - p.s) - 9.5 * p.q, g = p.k * exp(-r * r / 3.4), k = g * sin(r * 2.2 + 1.2); X += p.x * k; Y += p.y * k; zing += g; }   // a pluck runs off both ways and dies out
      const dx = (cx(s + 0.05, t) - cx(s - 0.05, t)) * 10, dy = (cy(s + 0.05, t) - cy(s - 0.05, t)) * 10, l = hypot(dx, dy, 1), tx = dx / l, ty = dy / l, tz = -1 / l;   // the middle line's own axes, never flipping
      const nl = hypot(tz, tx), nx = -tz / nl, nz = tx / nl, bx = -ty * nz, by = nx * -tz + nz * tx, bz = -(nx * ty) * -1;
      const m = 1 / (1 + exp((s - lead) / 0.95)), wound = s - lead > 30 ? s - lead : 0.95 * Math.log(1 + exp((s - lead) / 0.95));      // loose near you, wound further on; the gap closes exponentially
      const c = (15 * N + j) * 4; data[c] = X; data[c + 1] = Y; data[c + 2] = -s; data[c + 3] = 1 - m;
      const lay = 1.75 * wound - t * 0.5, own = -2.6 * wound + t * 0.9;
      for (let k = 0; k < 3; k++) { const a = lay + k * 2.0944, u = R1 * cos(a), v = R1 * sin(a), q = ((16 + k) * N + j) * 4; data[q] = X + nx * u + bx * v; data[q + 1] = Y + by * v; data[q + 2] = -s + nz * u + bz * v; data[q + 3] = zing; }
      for (let i = 0; i < 15; i++) {
        const k = i / 5 | 0, a = lay + k * 2.0944, b = own + (i % 5) * 1.25664 + k, ru = R1 * cos(a) + R2 * cos(b), rv = R1 * sin(a) + R2 * sin(b), o = (i * N + j) * 4, f = S.fan[i], start = tip[i]; let ss = s < start ? start : s, from = ss - start, whip = S.far > 0 ? 1 - exp(-from / 0.7 / (1.01 - f)) : 1, rad = YARN * (S.far > 0 ? Math.sqrt(sat(from / mix(1.3, 0.4, f))) : 1);     // every strand thins out to its own end, and the closed rope comes to a point
        const u = ru * whip, v = rv * whip; let px = X + nx * u + bx * v, py = Y + by * v, pz = -s + nz * u + bz * v;
        if (m > 0.001) {                                                                           // each loose strand sways on its own
          const wx = 0.62 * sin(i * 2.4) * (1 + 0.4 * sin(s * 0.5 + i)) + 0.16 * sin(s * 1.35 + i * 1.9 + t * (0.5 + i * 0.023)) + 0.07 * sin(s * 2.9 - t * 0.8 + i * 4), wy = 0.55 * cos(i * 2.4) * (1 + 0.4 * cos(s * 0.43 + i * 1.3)) + 0.15 * cos(s * 1.12 + i * 2.7 - t * (0.6 - i * 0.017)) + 0.06 * sin(s * 3.3 + t + i);
          px = mix(px, X + wx, m); py = mix(py, Y + wy, m); pz = mix(pz, -s, m); }
        if (f > 0.003) {
          if (s < start) { px = cx(ss, t); py = cy(ss, t); pz = -ss; }
          const e = f * exp(-from / 1.65), turn = bend * (1 - exp(-from / 2.4)), ca = cos(turn), sa = sin(turn), D = A[i], open = sat(f * exp(-from / 3.6)), sway = 0.10 * sin(from * 1.6 + i * 2.1 + t * 0.8) * (1 - exp(-from * 1.2)) * open;
          px = mix(px, cx(ss, t), open) + (D[0] * ca - D[1] * sa) * e + sway; py = mix(py, cy(ss, t), open) + (D[0] * sa + D[1] * ca) * e + sway * 0.7; pz = mix(pz, -ss, open);
          rad *= mix(1, 0.42 + 0.58 * (1 - exp(-from / 3.4)), open); }
        const g = 1 - S.each[i];
        if (g > 0.002) {
          if (i === 7) { const D = sat(S.open) * exp(-from / 1.4); px = mix(px, loneX(ss) + loneD[0] * D, g); py = mix(py, loneY(ss, t) + loneD[1] * D, g); pz = mix(pz, -ss, g); rad = mix(rad, 0.034 * sat(from / 0.2), g); }
          else { px = mix(px, cx(s, 0) * 0.5 + 2.4 * sin(i * 2.4) + 0.2 * sin(s * 0.7 + i), g); py = mix(py, FLOOR + 0.05, 1 - (1 - g) * (1 - g)); pz = mix(pz, -s, g); rad *= mix(1, 0.7, g); } }       // the rest: dropped
        data[o] = px; data[o + 1] = py; data[o + 2] = pz; data[o + 3] = rad;
      }
    }
  }

  // The hand. Crossing the rope plucks it where you cross.
  let lastX = 0, lastY = 0, lastAt = 0, wasSide = 0, wasT = 0;
  addEventListener('pointermove', e => {
    if (off || calm.matches || !cam.all) return; const now = performance.now(), vx = e.clientX - lastX, vy = e.clientY - lastY, v = hypot(vx, vy) / max(8, now - lastAt); lastAt = now; lastX = e.clientX; lastY = e.clientY;
    let best = 1e9, side = 0, at = 0, was = null; for (let j = 8; j < N * 0.7; j += 4) { const o = (15 * N + j) * 4, p = onScreen([data[o], data[o + 1], data[o + 2]]); if (p && was) { const d = hypot(p[0] - e.clientX, p[1] - e.clientY); if (d < best) { best = d; at = first + j * DS; side = sign((p[0] - was[0]) * (e.clientY - p[1]) - (p[1] - was[1]) * (e.clientX - p[0])); } } was = p; }
    if (best < 160 && side && wasSide && side !== wasSide && now - wasT > 90 && v > 0.12) { wasT = now; const l = hypot(vx, vy) || 1; pluck({ s: at, a: min(0.62, 0.18 + v * 0.2) * mix(0.35, 1, S.on), x: vx / l, y: -vy / l }); }
    wasSide = best < 160 ? side : 0;
  }, { passive: true });

  // ---------------------------------------------------------------- the picture
  const AIR = `precision highp float; precision highp sampler2D;
    uniform vec3 eye; uniform vec3 lamp[7]; uniform float lamps, on, time; uniform sampler2D rope; uniform float first, ds;
    const vec3 WARM = vec3(1., .56, .22);
    float h1(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
    float clearness(float d){ return exp(-pow(d * .052, 2.)); }
    // The light a lamp leaves in the air between you and a point: exact for a point light in even haze.
    vec3 air(vec3 rd, float d){
      vec3 c = mix(vec3(.003, .008, .015), vec3(.006, .020, .044), on) * (1. - clearness(d)) * (1. + .5 * rd.y);
      for (int i = 0; i < 7; i++) { vec3 v = lamp[i] - eye; float b = dot(v, rd), h = sqrt(max(dot(v, v) - b*b, .006)); c += WARM * lamps * .014 * exp(-length(v) * .085) * (atan((d - b) / h) + atan(b / h)) / h; }
      return c; }
    vec4 middle(float s){ float x = clamp((s - first) / ds, 0., ${N - 2}.); int j = int(x); return mix(texelFetch(rope, ivec2(j, 15), 0), texelFetch(rope, ivec2(j + 1, 15), 0), fract(x)); }`;
  let gpu;
  function build() {
    const gl = World.gl;
    const shed = World.program('', `#version 300 es
      ${AIR}
      uniform mat3 turn; uniform vec4 lens; uniform vec2 px; uniform vec3 shine; out vec4 o;
      void main(){
        vec2 q = gl_FragCoord.xy * px * 2. - 1.; vec3 rd = normalize(turn * vec3((q - lens.zw) * lens.xy, -1.));
        // an arched roof like an upturned boat, over a board floor
        const vec2 R = vec2(5.4, 4.7); vec2 a = rd.xy / R, b = eye.xy / R; float A = dot(a, a), B = dot(a, b), C = dot(b, b) - 1., d = (-B + sqrt(max(B*B - A*C, 0.))) / max(A, 1e-5);
        float f = rd.y < -1e-4 ? (${FLOOR} - eye.y) / rd.y : 1e5; bool ground = f < d; d = min(min(d, f), 80.); vec3 p = eye + rd * d, n = ground ? vec3(0,1,0) : -normalize(vec3(p.xy / (R*R), 0.));
        float seen = clearness(d); vec3 c = vec3(0.);
        if (seen > .004) {
          float along = -p.z, across = ground ? p.x * 2.4 + .12 * sin(along * .4) : atan(p.y, p.x) * 11., board = floor(across), e = abs(fract(across) - .5), w = fwidth(across);
          float grain = noise(vec2(across * 9., along * .8 + board * 7.)) * .6 + noise(vec2(across * 31., along * 2.1)) * .4;
          vec3 base = mix(vec3(.030, .019, .013), vec3(.064, .040, .025), h1(vec2(board, floor(along / 3.7 + board * .37)))) * (.6 + .7 * grain);
          base *= 1. - .75 * smoothstep(.5 - max(.03, w), .5, e);
          float rib = 1.; if (!ground) { float r = abs(fract(along / 3.25) - .5) * 3.25; rib = smoothstep(.17, .13, r); base = mix(base, vec3(.09, .055, .035) * (.7 + .5 * grain), rib); float edge = smoothstep(.17, .45, r) + rib; base *= .3 + .7 * min(1., edge); n = normalize(n + vec3(0, 0, sign(fract(along / 3.25) - .5) * rib * .6)); }
          vec3 l = vec3(0.); float gloss = 0.;
          for (int i = 0; i < 7; i++) { vec3 v = lamp[i] - p; float r2 = dot(v, v), dark = 1.; if (ground && on > .01) { float u = clamp((middle(along).y - p.y) / v.y, 0., 1.); vec3 c = p + v * u; u = clamp((middle(-c.z).y - p.y) / v.y, 0., 1.); c = p + v * u; dark = 1. - .82 * on * smoothstep(.36 + u * .75, .12, abs(c.x - middle(-c.z).x)); } v *= inversesqrt(r2); l += dark * WARM * lamps * 7. * max(dot(n, v), 0.) / (.5 + r2 * 1.15); vec3 h = normalize(v - rd); gloss += ground ? lamps * pow(max(dot(n, h), 0.), 90.) * 2.2 / (1. + r2 * .15) : 0.; }
          vec4 m = middle(along); vec3 v = m.xyz - p; float r2 = dot(v, v); l += shine * on * 1.1 * max(dot(n, v) * inversesqrt(r2), 0.) / (.25 + r2);
          c = base * (l + vec3(.02, .06, .11) * (.35 + .65 * on)) + gloss * WARM * (.3 + .9 * grain) * .12; }
        c = c * seen + air(rd, d);
        // haze lit by the rope itself: eight steps, shaken so that no bands show
        if (on > .01) { float k = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), far = min(d, 26.), sum = 0.; for (int i = 0; i < 8; i++) { float u = (float(i) + k) / 8., t = far * u * u; vec3 s = eye + rd * t, m = middle(-s.z).xyz; vec2 g = s.xy - m.xy; sum += clearness(t) * exp(-t*.05) * u * far * .25 / (.16 + dot(g, g) * 1.6); } c += shine * on * sum * .0065; }
        for (int i = 0; i < 7; i++) { vec3 v = lamp[i] - eye; float l = length(v), g = max(1. - dot(v / l, rd), 0.) * l * l; c += WARM * lamps * clearness(l) * 14. * exp(-g * 420.) * step(l, d + .5); }
        o = vec4(c, d); }`);
    const SIDES = 20, tube = World.program(`#version 300 es
      ${AIR}
      uniform mat4 all; uniform float tip[15]; uniform float pixel;
      out vec3 P, Nn, T, outA, outB; out float s, v, tight, thin, zing; flat out int id;
      void main(){ int j = gl_VertexID / ${SIDES + 1}, k = gl_VertexID % ${SIDES + 1}; id = gl_InstanceID; float a = float(k) / ${SIDES}. * 6.2831853; v = a;
        vec4 c = texelFetch(rope, ivec2(j, id), 0), p = texelFetch(rope, ivec2(max(j - 1, 0), id), 0), q = texelFetch(rope, ivec2(min(j + 1, ${N - 1}), id), 0), m = texelFetch(rope, ivec2(j, 15), 0), g = texelFetch(rope, ivec2(j, 16 + id / 5), 0);
        vec3 d = q.xyz - p.xyz; T = dot(d, d) < 1e-9 ? vec3(0, 0, -1) : normalize(d); vec3 x = normalize(cross(T, vec3(0, 1, 0))), y = cross(x, T); Nn = x * cos(a) + y * sin(a);
        s = first + float(j) * ds; float r = c.w * (s < tip[id] ? 0. : 1.), far = distance(c.xyz, eye), least = pixel * far * .75; thin = r > 0. ? min(1., r / least) : 0.; r = r > 0. ? max(r, least) : 0.;
        P = c.xyz + Nn * r; tight = m.w; zing = g.w; outA = P - g.xyz; outB = P - m.xyz; gl_Position = all * vec4(P, 1.); }`, `#version 300 es
      ${AIR}
      in vec3 P, Nn, T, outA, outB; in float s, v, tight, thin, zing; flat in int id;
      uniform float tip[15]; uniform vec3 tint[15]; uniform float each[15], lit[15], open[15], glow[15]; uniform vec3 shine; out vec4 o;
      void main(){
        vec3 n = normalize(Nn), t = normalize(T), e = eye - P; float dist = length(e); e /= dist; float up = each[id], fan = open[id];
        // twisted fibres: a few thick yarns, then fine ones, each a groove in the surface; they fade out before they can shimmer
        float a = v * 4. + s * 27., b = v * 19. + s * 118. + 4. * noise(vec2(s * 7., sin(v) * 2.)), fa = exp(-.45 * (dFdx(a)*dFdx(a) + dFdy(a)*dFdy(a))), fb = exp(-.45 * (dFdx(b)*dFdx(b) + dFdy(b)*dFdy(b))), f = v * 47. + s * 292. + 5. * noise(vec2(s * 11., v * 2.)), ff = exp(-.45 * (dFdx(f)*dFdx(f) + dFdy(f)*dFdy(f))), near = smoothstep(2.6, 1., dist); fa *= 1. - .55 * near; fb *= 1. - .5 * near;
        vec3 side = normalize(cross(n, t)); n = normalize(n + side * (cos(a) * .5 * fa + cos(b) * .5 * fb + cos(f) * .32 * ff)); float groove = (1. - .5 * fa * (.5 - .5 * sin(a)) - .42 * fb * (.5 - .5 * sin(b))) * (1. - .34 * ff * (.5 - .5 * sin(f)));
        float ndv = max(dot(n, e), 0.), shut = tight * up * (1. - fan);
        float ao = mix(1., smoothstep(-.75, .8, dot(n, normalize(outA))), shut) * mix(1., .18 + .82 * smoothstep(-.5, .75, dot(n, normalize(outB))), shut);
        float fleck = .8 + .4 * noise(vec2(s * 2.3, sin(v) * 1.6 + float(id) * 9.));
        vec3 base = mix(vec3(.42, .44, .46), mix(vec3(.58, .38, .19), tint[id], .10), up) * fleck * groove, l = vec3(0.); float sheen = 0.;
        for (int i = 0; i < 7; i++) { vec3 w = lamp[i] - P; float r2 = dot(w, w); w *= inversesqrt(r2); float fall = mix(.30, 1., lamps) * 14. / (1. + r2 * 1.3); l += mix(vec3(.55,.62,.7), WARM, lamps) * fall * max((dot(n, w) + .22) / 1.22, 0.); float th = dot(normalize(t + side * .25 * sin(a)), normalize(w + e)); sheen += fall * pow(max(1. - th * th, 0.), 34.) * max(dot(n, w) + .1, 0.); }
        vec3 sky = mix(vec3(.022, .055, .11), vec3(.022, .012, .006), .5 - .5 * n.y) * (.4 + .6 * on);
        vec3 c = base * mix(.22, 1., max(up, float(id == 7))) * (l * ao + sky * ao) + WARM * sheen * .05 * ao * groove * lamps;
        c += pow(1. - ndv, 3.) * ao * (vec3(.03, .08, .17) * on + WARM * .22 * lamps);                   // light from behind caught in the loose fibre
        // light carried inside the strand, brightest through its middle and running on down the walk
        float run = pow(.5 + .5 * sin(s * .82 - time * 1.9 + float(id) * 2.4), 5.) + .6 * pow(.5 + .5 * sin(s * .37 - time * 1.1 + float(id) * 4.1), 9.);
        float inside = up * mix(glow[id] * (.24 + 2.1 * run), .03 + .95 * lit[id] * (.6 + .8 * run), fan), core = pow(ndv, 1.6); inside += .55 * (1. - exp(-zing * 1.2)) * up;
        c += tint[id] * inside * (.25 + 2.3 * core * core) * (.5 + .5 * groove) * mix(1., .35 + .65 * ao, .8) + mix(tint[id], vec3(1), .35) * inside * pow(ndv, 9.) * .7;
        c += base * shine * shut * (1. - ao) * .9;                                                            // and spilling into the gaps between neighbours
        c *= 1. - .4 * fan * smoothstep(2.4, 5.5, s - tip[id]); c *= min(1., 2.5 / max(c.r, max(c.g, c.b))); vec3 rd = -e; o = vec4(c * clearness(dist) * thin + air(rd, dist), dist); }`);
    const dust = World.program(`#version 300 es
      ${AIR}
      uniform mat4 all; uniform float pixel; out float k;
      void main(){ float i = float(gl_VertexID); vec3 r = fract(sin(vec3(i, i + 71.3, i + 133.7) * vec3(12.9898, 39.346, 73.156)) * 43758.5453), size = vec3(7., 4.6, 15.);
        vec3 p = r * size + vec3(sin(time * .21 + i) * .5 + time * .05, sin(time * .17 + i * 2.) * .3 - time * .035, cos(time * .13 + i) * .4), mid = eye + vec3(0, .2, -7.8); p = mid + mod(p - mid, size) - size * .5;
        float d = distance(p, eye); k = 0.; for (int j = 0; j < 7; j++) { vec3 v = lamp[j] - p; k += lamps * .8 / (.25 + dot(v, v) * 1.6); } vec3 m = middle(-p.z).xyz - p; k += on * .10 / (.12 + dot(m, m) * 3.); k *= clearness(d) * smoothstep(.5, 1.6, d) * (.4 + r.x);
        gl_Position = all * vec4(p, 1.); gl_PointSize = clamp(.011 * (.6 + r.y) / (pixel * d), 1.2, 9.); }`, `#version 300 es
      precision highp float; in float k; uniform float on; out vec4 o; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float a = exp(-dot(q, q) * 3.); o = vec4(vec3(1., .72, .42) * k * a * .55, 0.); }`);
    // Stray fibres that stand off the rope and catch the light. Each belongs to one place on the rope.
    const hair = World.program(`#version 300 es
      ${AIR}
      uniform mat4 all; uniform float tip[15], each[15], lit[15], fray; uniform vec3 tint[15]; out vec3 col;
      void main(){ float h = float(gl_VertexID / 6), q = float((gl_VertexID % 6 + 1) / 2) / 3., cell = floor((eye.z * -1. - .2) / .0065) + h; vec3 r = fract(sin(vec3(mod(cell, 7919.)) * vec3(.129898, .39346, .73156) + vec3(1., 5., 9.)) * 43758.5453), w = fract(r * 37.7);
        float s = cell * .0065; int id = int(r.x * 14.99); if (fray > .5) { id = int(h) % 15; r = fract(sin(vec3(h) * vec3(.129898, .39346, .73156) + vec3(1., 5., 9.)) * 43758.5453); w = fract(r * 37.7); s = tip[id] + .04 + .16 * r.x; } int j = clamp(int((s - first) / ds), 1, ${N - 2}); float f = fract((s - first) / ds); vec4 a = texelFetch(rope, ivec2(j, id), 0), b = texelFetch(rope, ivec2(j + 1, id), 0), c = mix(a, b, f); vec3 t = normalize(b.xyz - a.xyz), x = normalize(cross(t, vec3(0, 1, 0))), y = cross(x, t); float g = r.y * 6.2832; vec3 n = x * cos(g) + y * sin(g);
        float len = .025 + .075 * r.z * r.z; vec3 p = c.xyz + n * c.w * .95 + (t * (w.x - .35) * 1.6 + n * .55) * len * q + (n * (w.y - .3) + x * (w.z - .5)) * len * q * q;
        if (fray > .5) p = c.xyz + n * c.w * .6 - t * (.08 + .13 * r.z) * q + n * (.01 + .055 * w.x) * q * q; vec3 l = vec3(.02, .05, .10) * on; for (int i = 0; i < 7; i++) { vec3 v = lamp[i] - p; l += WARM * lamps * 3. / (1. + dot(v, v) * 1.3) * (.35 + .65 * abs(dot(n, normalize(v)))); }
        float d = distance(p, eye); col = l * vec3(.9, .72, .5) * (1. - .65 * q) * clearness(d) * smoothstep(.45, 1., d) * exp(-d * .12) * each[id] * step(tip[id] + .03, s); if (fray > .5) col = (col * 1.6 + tint[id] * (.10 + .7 * lit[id]) * each[id]) * (1. - .5 * q); gl_Position = all * vec4(p, 1.); }`, `#version 300 es
      precision highp float; in vec3 col; out vec4 o; void main(){ o = vec4(col * .8, 0.); }`);
    // Things very close to the eye go soft, and their softness spreads over what is behind them.
    const soft = World.program('', `#version 300 es
      precision highp float; uniform sampler2D src; uniform vec2 px; uniform float reach; uniform vec4 box[${MOST}]; uniform vec2 dark[${MOST}]; uniform float boxes; out vec4 o;
      float blur(float d){ return clamp((1.75 - d) / 1.15, 0., 1.) + .10 * smoothstep(9., 24., d); }
      void main(){ vec2 u = gl_FragCoord.xy * px; vec4 c = texture(src, u); vec3 sum = c.rgb; float w = 1., mine = blur(c.a);
        for (int i = 0; i < 20; i++) { float r = sqrt((float(i) + .5) / 20.), a = float(i) * 2.39996; vec4 s = texture(src, u + vec2(cos(a), sin(a)) * r * reach * px); float b = blur(s.a); if (s.a > c.a + .4) b = min(b, mine); float g = smoothstep(r - .12, r + .12, b); sum += min(s.rgb, vec3(5.)) * g; w += g; }
        sum /= w; float k = 1.; for (int i = 0; i < int(boxes); i++) { vec2 q = max(abs(gl_FragCoord.xy - box[i].xy) - box[i].zw, 0.) * dark[i].x; k *= 1. - dark[i].y * exp(-dot(q, q)); } k = 1. - k;
        sum = mix(sum, vec3(dot(sum, vec3(.3, .55, .15))) * vec3(.92, .97, 1.08), .35 * k) * (1. - .22 * k) / (1. + 9. * k * max(0., max(sum.r, max(sum.g, sum.b)) - .035)); o = vec4(sum, 1.); }`);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, N, ROWS, 0, gl.RGBA, gl.FLOAT, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    const vao = gl.createVertexArray(), idx = new Uint16Array((N - 1) * SIDES * 6); for (let j = 0, o = 0; j < N - 1; j++) for (let k = 0; k < SIDES; k++) { const a = j * (SIDES + 1) + k, b = a + SIDES + 1; idx.set([a, b, a + 1, a + 1, b, b + 1], o); o += 6; }
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
    const kind = gl.getExtension('EXT_color_buffer_float') ? gl.RGBA16F : gl.RGBA8, many = min(4, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, kind, gl.SAMPLES) || [0]).slice(0, 1)); let ms, flat;
    const room = (w, h) => { if (flat?.w === w && flat.h === h) return; flat?.drop(); if (ms) { gl.deleteFramebuffer(ms.fb); gl.deleteRenderbuffer(ms.c); gl.deleteRenderbuffer(ms.d); } flat = World.target(w, h); ms = { fb: gl.createFramebuffer(), c: gl.createRenderbuffer(), d: gl.createRenderbuffer() }; gl.bindFramebuffer(gl.FRAMEBUFFER, ms.fb);
      [[ms.c, kind, gl.COLOR_ATTACHMENT0], [ms.d, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].forEach(([b, f, at]) => { gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, many, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, b); }); };
    gpu = { gl, shed, tube, dust, hair, soft, tex, vao, count: idx.length, room, get ms() { return ms; }, get flat() { return flat; } };
  }
  const flatten = (list, n) => { const a = new Float32Array(list.flat()); a.size = n; return a; }, tints = flatten(TINT, 3), GLOW = flatten([0.1, 1, 0.06, 0.6, 0.08, 0.1, 0.06, 0.08, 0.9, 0.1, 0.06, 1, 0.08, 0.9, 0.1], 1), lampAt = new Float32Array(21); lampAt.size = 3; tip.size = 1; S.each.size = S.lit.size = S.fan.size = 1;
  const boxAt = new Float32Array(MOST * 4), darkAt = new Float32Array(MOST * 2); boxAt.size = 4; darkAt.size = 2;
  function shadeAt(z) { const held = fan.getBoundingClientRect().top; let n = 0; for (const b of shades) { const y = b.held ? b.y + held : b.y - scrollY; if (n < MOST && y + b.h > -150 && y - b.h < innerHeight + 150) { boxAt.set([b.x * z, (innerHeight - y) * z, b.w * z, b.h * z], n * 4); darkAt.set([1 / (b.soft * z), b.k], n * 2); n++; } } return n; }
  function draw(s) {
    const { gl, shed, tube, dust, hair, soft, tex, vao, count, room } = gpu, home = gl.getParameter(gl.FRAMEBUFFER_BINDING), t = calm.matches ? 3 : s.t;
    if (calm.matches) settle(); look(t); twist(t); room(s.w, s.h);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, ROWS, gl.RGBA, gl.FLOAT, data);
    const k0 = Math.ceil((S.near - 4.2) / 6.5); for (let i = 0; i < 7; i++) { const k = k0 + i; lampAt[i * 3] = 2.1 * sin(k * 2.3 - 0.73) + 0.07 * sin(t * 1.1 + k * 2); lampAt[i * 3 + 1] = 2.1 - 0.3 * sin(k * 1.7); lampAt[i * 3 + 2] = -k * 6.5 - 3.2 + 0.05 * sin(t * 0.9 + k); }
    const shine = [0, 0, 0]; for (let i = 0; i < 15; i++) for (let c = 0; c < 3; c++) shine[c] += TINT[i][c] * GLOW[i] * S.each[i] * mix(1, S.lit[i] * 0.7, S.fan[i]) / 5;
    const pixel = 2 * cam.tan / s.h, common = p => p.use().set('eye', cam.eye).set('lamp[0]', lampAt).set('lamps', mix(0.35, 1, S.lamps) * mix(1, 0.5, S.fan[7])).set('on', S.on).set('time', t % 600).set('first', first).set('ds', DS).set('shine', shine).set('pixel', pixel).set('all', cam.all).tex('rope', tex, 2);
    gl.bindFramebuffer(gl.FRAMEBUFFER, gpu.ms.fb); gl.viewport(0, 0, s.w, s.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST); common(shed).set('px', [1 / s.w, 1 / s.h]).set('lens', [cam.tan * cam.aspect, cam.tan, cam.sx, cam.sy]); const v = cam.view; gl.uniformMatrix3fv(gl.getUniformLocation(shed.p, 'turn'), false, [v[0], v[4], v[8], v[1], v[5], v[9], v[2], v[6], v[10]]); World.quad();
    gl.enable(gl.DEPTH_TEST); common(tube).set('tint[0]', tints).set('each[0]', S.each).set('lit[0]', S.lit).set('open[0]', S.fan).set('glow[0]', GLOW).set('tip[0]', tip); gl.bindVertexArray(vao); gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0, 15); gl.bindVertexArray(null);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); common(dust); gl.drawArrays(gl.POINTS, 0, 260); common(hair).set('tip[0]', tip).set('each[0]', S.each).set('lit[0]', S.lit).set('tint[0]', tints).set('fray', 0); gl.drawArrays(gl.LINES, 0, 6 * 1700); if (S.far > 0) { hair.set('fray', 1); gl.drawArrays(gl.LINES, 0, 6 * 15 * 26); } gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, gpu.ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, gpu.flat.fb); gl.blitFramebuffer(0, 0, s.w, s.h, 0, 0, s.w, s.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, home); gl.viewport(0, 0, s.w, s.h); const boxes = shadeAt(s.w / innerWidth); soft.use().set('boxes', boxes).set('box[0]', boxAt).set('dark[0]', darkAt).set('px', [1 / s.w, 1 / s.h]).set('reach', s.h * 0.017).tex('src', gpu.flat.tex, 0); World.quad();
  }

  // ---------------------------------------------------------------- start
  if (!off) build();
  // The cards hang on both sides of the rope. The gap they leave open swings on a sine, so cards are wide where there is room and narrow where there is not.
  // This replaces Arc.start of the shared base: haze as colour instead of glass, cards of very different size, and no jump when one takes focus.
  const Cards = (() => {
    const box = $('.sheets'), { state, chance } = Arc; let queued = false, moved = -1, pressed = null;
    sheets.forEach(s => { const c = state.get(s); c.flat = 0; c.haze = document.createElement('i'); c.haze.className = 'haze'; c.haze.setAttribute('aria-hidden', 'true'); s.append(c.haze); });
    const groups = () => box.classList.contains('flat') ? [[box, sheets.filter(s => !s.hidden)]] : [...box.querySelectorAll('section[data-section]:not([hidden]) .grid')].map(g => [g, [...g.children].filter(s => state.has(s) && !s.hidden)]);
    function hang(W, i, y, k, lanes) {     // where the k-th lane is at height y, and how wide a card may be there
      const gap = lanes < 3 ? 62 : 48, mid = W * (lanes < 3 ? 0.5 : i % 2 ? 0.36 : 0.64) + W * 0.085 * sin(y / 620 + i), two = lanes > 2 && (i % 2 ? k > 0 : k < 2), l = i % 2 ? k === 0 : k < lanes - 1;
      if (!two) return l ? [0, mid - gap] : [mid + gap, W]; const from = l ? 0 : mid + gap, half = ((l ? mid - gap : W) - from - 26) / 2, inner = i % 2 ? k - 1 : k; return [from + inner * (half + 26), from + inner * (half + 26) + half]; }
    function lay() {
      queued = false; if (!box.classList.contains('flat')) box.style.height = ''; const G = groups(), plans = [];     // the old heights stay until the new ones are known, or the page would jump
      for (const [el, cards] of G) { const W = el.clientWidth, one = W < 640, lanes = one ? 1 : W < 1320 ? 2 : 3; plans.push({ el, W, one, lanes, cards }); }
      plans.forEach(({ el, W, one, lanes, cards }, g) => {
        const foot = Array.from({ length: lanes }, (_, k) => one ? 0 : 130 * (1 - cos(k * 2.1 + 0.5))); let end = 0, since = 1;
        cards.forEach((s, n) => {
          const c = state.get(s); let k = 0; for (let i = 1; i < lanes; i++) if (foot[i] < foot[k] - 4) k = i;
          const across = !one && ++since > 7 && max(...foot) - min(...foot) < 130; if (across) since = 0; let y = across ? max(...foot) + 20 : foot[k], a = 0, b = W;       // now and then one card lies right across and the rope goes behind it
          if (!across && !one) [a, b] = hang(W, g, y + 260, k, lanes);     // never from the card's own height: width and height would chase each other
          c.w = Math.round(one ? W * 0.88 : across ? min(560, W * 0.5) : max(290, min(500, (b - a) * (0.74 + 0.26 * chance(c.i))))); if (c.set !== c.w) { c.set = c.w; s.style.width = c.w + 'px'; } c.h = s.offsetHeight;
          const inward = (a + b) / 2 < W / 2; c.x = one ? (c.i % 2 ? W - c.w : 0) : across ? (W - c.w) / 2 + W * 0.09 * sin(y / 400) : lanes > 2 ? a + (b - a - c.w) * (inward ? 1 : 0) : inward ? max(0, b - c.w) : min(W - c.w, a);
          c.side = across ? sign(sin(n * 1.7)) : c.x + c.w / 2 < W / 2 ? -1 : 1; c.y = y; const next = y + c.h + 26 + chance(c.i + 4) * 34; if (across) foot.fill(next); else foot[k] = next; end = max(end, y + c.h); });
        el.style.height = end + 'px'; });
      moved = -1; draw(true);
    }
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(lay); } }, topOf = s => (box.classList.contains('flat') ? box : s.parentElement).getBoundingClientRect().top + state.get(s).y;
    function place(s, now, d) {
      if (s === pressed) return; const c = state.get(s), vh = innerHeight, W = box.clientWidth, few = W < 640, used = s.contains(document.activeElement);     // nothing moves under a finger that is down
      c.flat = calm.matches ? 1 : d === undefined ? c.flat : used || c.flat > 0.001 ? c.flat + (+used - c.flat) * (1 - exp(-d / 0.12)) : 0;
      const u = (topOf(s) + c.h / 2 - vh * 0.54) / vh, e = sign(u) * max(0, abs(u) - max(0.2, c.h / vh / 2 - 0.16)), a = abs(e) * (1 - c.flat), sway = sin(min(1.6, a) * PI * 0.62), sink = exp(min(1.1, a) * 2.1) - 1, side = c.side;
      let x = c.x + side * W * (few ? 0.1 : 0.12) * sway * sway, y = c.y + sign(e) * sink * 26, z = -sink * (few ? 60 : 130), ry = -side * (few ? 12 : 38) * (1 - exp(-a * 2.6)), rx = -sign(e) * 16 * (1 - exp(-a * 2)), rz = side * sign(e) * 5 * sway, haze = 1 - exp(-((a * 1.45) ** 2)), op = exp(-((max(0, a - 0.62) * 3) ** 2));
      if (c.birth) { const q = max(0, now - c.birth - c.wait), k = exp(-q * 4.2); if (k < 0.004) c.birth = 0; else { x += side * W * 0.3 * k * cos(q * 3.1); y += 240 * k * sin(q * 3.1 + 0.6); z -= 620 * k; ry += side * 60 * k; op *= 1 - exp(-q * 5); haze = max(haze, k * 0.8); } }   // new cards curl in and settle
      s.style.transform = `perspective(1300px) translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${z.toFixed(2)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`; s.style.opacity = op.toFixed(3); c.haze.style.opacity = haze.toFixed(3); const fog = haze > 0.004 && op > 0.01; if (fog !== c.fog) { c.fog = fog; c.haze.style.display = fog ? 'block' : 'none'; } s.style.zIndex = 100 - Math.round(min(1.5, a) * 60); s.style.pointerEvents = haze > 0.7 ? 'none' : ''; }
    let last = 0;
    function draw(all) { const now = World.time, d = min(0.05, max(0, now - last)), still = abs(scrollY - moved) < 0.4; last = now; moved = scrollY; if (all) sheets.forEach(s => { if (s.offsetParent) place(s, now); }); else Flow.near.forEach(s => { const c = state.get(s); if (!still || c.birth || abs(c.flat - +s.contains(document.activeElement)) > 0.002) place(s, now, d); }); }
    // Bring a card under the tab row by where it lies, not by where a half-finished movement has it.
    const bring = s => scrollTo({ top: scrollY + topOf(s) - 100, behavior: 'instant' });
    function start() {
      lay(); const size = new ResizeObserver(ask); sheets.forEach(s => size.observe(s)); size.observe(document.body); addEventListener('resize', ask);
      const original = window.show; window.show = function (...a) { const r = original.apply(this, a); lay(); return r; };
      Flow.onChange(cards => {
        const y = box.getBoundingClientRect().top; if (y > 0 && y < innerHeight * 2) scrollTo(0, scrollY + y - 100);      // the page jumps to the gallery's heading, so go on to where the cards hang
        if (calm.matches) return; cards.forEach((s, n) => Object.assign(state.get(s), { birth: World.time || 0.001, wait: 0.35 * (1 - exp(-n * 0.45)) })); draw(true); });
      $('#q')?.addEventListener('keydown', e => { const s = document.activeElement.closest('.sheet'); if (e.key !== 'Enter' || !s) return; bring(s); const y = scrollY; setTimeout(() => { if (abs(scrollY - y) < 2) bring(s); }, 350); });
      const hold = (w, find) => { w.addEventListener('pointerdown', e => { pressed = find(e); }, true); ['pointerup', 'pointercancel'].forEach(k => w.addEventListener(k, () => { if (pressed) { pressed = null; moved = -1; } }, true)); };
      hold(window, e => e.target.closest?.('.sheet') || null); const demo = f => { try { hold(f.contentWindow, () => f.closest('.sheet')); } catch {} };     // a press inside a demo stays in its frame
      sheets.forEach(s => s.querySelectorAll('iframe').forEach(demo)); box.addEventListener('load', e => { if (e.target.tagName === 'IFRAME') demo(e.target); }, true);
      const target = document.getElementById(location.hash.slice(1)); if (target?.classList.contains('sheet')) bring(target);
      if (!calm.matches) Flow.add({ draw: () => draw(false) }); }
    return { start };
  })();
  Cards.start();
  const lay = () => { layPage(); }; lay(); settle();
  new ResizeObserver(() => requestAnimationFrame(lay)).observe(document.body); addEventListener('resize', lay); document.fonts.ready.then(lay); addEventListener('scroll', lightNames, { passive: true });
  let shown = ''; Flow.add({ step, draw() { lightNames(); ride(); const on = S.on.toFixed(2); if (on !== shown) bench.style.setProperty('--on', shown = on); } });
  World.start({ glow: 0.2, cut: 0.8, expo: 1.15 }, draw);
})();
