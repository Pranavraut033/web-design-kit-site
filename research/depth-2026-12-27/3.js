// Version 3, "Everyone pull": the big round cloth of a school yard. One person makes a limp crease; fifteen fill a dome.
// Lengths are metres. The far side of the circle is -z, where the last of the sun is; the visitor stands in the gap at +z.
(() => {
  const { M, gl } = World, R = 5, SLOTS = 24, N = 15, TURN = Math.PI * 2 / SLOTS, WAVE = 0.17, LENGTH = 760, HILL = 64, REST = 0.1;   // 24 places round the rim, 15 people, the rest is the visitor's side
  const { sin, cos, exp, tan, hypot, min, max, abs, PI } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), ease = (now, goal, d, tau) => now + (goal - now) * (1 - exp(-d / tau));
  const $ = q => document.querySelector(q), bench = $('#bench'), small = innerWidth < 700;
  const people = Array.from({ length: N }, (_, i) => { const a = (i - 7) * TURN, tall = 1.42 + 0.36 * Arc.chance(i * 3 + 2); return { a, tall, reach: tall * 1.2, x: sin(a) * (R + 0.1), z: -cos(a) * (R + 0.1) }; });

  /* ---------- The page: words and cards take the shape of the cloth ---------- */
  Flow.style(`
    .hero.board, .install.board { background: none; } .finder { background: rgb(7 21 36 / 0.94); border-color: rgb(120 170 210 / 0.22); } .pegbar.board { background: rgb(9 30 54 / 0.94); }
    .tabs button { color: #A9C0D4; } .tabs button:hover { color: #fff; border-color: #35597D; } .tabs button:active { background: #13395F; } .tabs button[aria-pressed="true"] { color: #fff; } .pill { background: #1D62A8 !important; } .tabs .move { background: #0F2F52; color: #fff; border-color: #35597D; }
    #compare-h > :last-child, #install-h > :last-child { display: block; } .ch { display: inline-block; will-change: transform; white-space: pre; } .wd { display: inline-block; white-space: nowrap; }
    .title { grid-template-columns: minmax(0, 440px) minmax(0, 510px); justify-content: space-between; gap: 8px 56px; } .hero > .wrap { padding-block: clamp(26px, 3.2vw, 42px) 24px; } .title h1 { text-align: center; font-size: clamp(42px, 7.9vw, 101px); }
    .lede p { color: #DCE9F4; } .lede p, .slate, .say, .made-up { text-shadow: 0 1px 14px rgb(3 14 28 / 0.75); } .say { text-shadow: 0 0 3px rgb(3 14 28 / 0.9), 0 0 10px rgb(3 14 28 / 0.9), 0 0 18px rgb(3 14 28 / 0.8); } .slate { border: 0; color: #DCE9F4; } .made-up { color: #DCE9F4; }
    .lean { float: left; width: 130px; height: 215px; shape-outside: polygon(0 0, 14px 12%, 25px 28%, 30px 48%, 26px 68%, 14px 86%, 0 100%); } .lede .actions { clear: left; }
    .board .btn.secondary { background: rgb(9 30 54 / 0.55); }
    .compare { position: relative; padding-top: 34vh; } .compare h2, .install h2, .galleryhead { color: #F3F8FC; text-shadow: none; }
    .compare h2 { max-width: 14ch; margin-left: 6%; font-size: clamp(36px, 6.2vw, 80px); } .picks { margin-left: 9%; gap: 10px; } .picks label { border-color: #6C90B0; color: #E4EDF2; background: rgb(9 30 54 / 0.72); border-radius: 99px; } .picks label:hover { color: #fff; border-color: #A9C0D4; } .picks label:active { background: #13395F; }
    .picks label:has(:checked) { background: #DCE9F4; border-color: #DCE9F4; color: #0B2A4A; }
    .pair > p { color: #DCE9F4; margin-left: 9%; } .pair > p q { color: #fff; } .compare .note { color: #DCE9F4; margin-left: 4%; } .compare .note a, .pair > p a { color: #9FD0F7; } .stage:not(:modal) { border-radius: 18px; box-shadow: 0 40px 90px -20px rgb(2 8 18 / 0.8); }
    .install { margin-top: 0; } .install > .wrap { display: block; padding-block: 58vh 0; } .install > .wrap > div:first-child { width: min(100%, 560px); margin-left: auto; margin-right: 2%; } .install h2 { font-size: clamp(40px, 6.6vw, 86px); } .install p { color: #DCE9F4; } .install .lean { height: 300px; }
    .install, .compare, #gallery { text-shadow: 0 1px 14px rgb(3 14 28 / 0.75); } .btn, .stage, .sheet, .picks label:has(:checked), .copy { text-shadow: none; } .sheets { --rule: #A4DDED; }
    .jobs { width: 100vw; margin-left: calc(50% - 50vw); margin-top: 8vh; height: 330vh; } .ring { position: sticky; top: 0; height: 100vh; height: 100svh; overflow: clip; }
    .jobs ol { columns: auto; margin: 0; position: absolute; inset: 0; } .jobs li { position: absolute; left: 0; top: 0; padding: 0; border: 0; white-space: nowrap; font-size: 26px; line-height: 1; font-weight: 700; letter-spacing: -0.02em; color: #C6D9E9; transform-origin: 50% 0; text-shadow: 0 1px 10px rgb(3 14 28 / 0.9); } .jobs li::before { display: none; } .jobs li { opacity: 0; } .jobs li.up { color: #fff; }
    .jobs h3 { position: absolute; left: 0; right: 0; bottom: 92px; margin: 0; text-align: center; font-size: clamp(30px, 4vw, 50px); letter-spacing: -0.03em; line-height: 1; color: #fff; } .jobs .ring > p { position: absolute; left: 0; right: 0; bottom: 34px; margin: 0 auto; text-align: center; }
    .finder { margin-top: 45vh; } #gallery { padding-top: 24vh; } .galleryhead { max-width: 17ch; margin-left: 5%; font-size: clamp(34px, 5.4vw, 70px); }
    #tried, #eggs, #q-status, #none { color: #DCE9F4; margin-left: 5%; width: fit-content; } #eggs summary, #none button { color: #9FD0F7; } #eggs li.got { color: #fff; } #eggs li { border-color: #35597D; } #none button { border-color: #9FD0F7; } #none button:hover { background: #13395F; }
    .sheets section > :not(.grid) { color: #E4EDF2; } .sheets .label { width: fit-content; padding: 11px 16px; border-radius: 99px; background: rgb(9 30 54 / 0.9); text-shadow: none; } .sheets .label::after { display: none; } section[data-section] { padding-top: 120px; } .sheets { max-width: 1030px; margin-inline: auto; margin-top: 60px; isolation: isolate; } .sheet { border-radius: 14px; box-shadow: 0 30px 70px -24px rgb(2 8 18 / 0.85); }
    .support { background: none; border: 0; margin-top: 34vh; } .support h2 { color: #fff; font-size: clamp(30px, 4vw, 48px); letter-spacing: -0.03em; } .support p, .foot { color: #DCE9F4; } .support > a:not(.btn), .foot a { color: #9FD0F7; }
    @media (min-width: 1620px) { .sheets { max-width: none; width: 1480px; margin-left: calc(50% - 740px); } }
    @media (max-width: 960px) { .title { grid-template-columns: minmax(0, 1fr); } }
    @media (max-width: 760px) { .lean { display: none; } .compare h2, .picks, .pair > p, .compare .note, .galleryhead, #tried, #eggs, #q-status { margin-left: 0; } .title h1 { text-align: left; font-size: 13.2vw; margin-bottom: 21svh; } .install > .wrap > div:first-child { margin-right: 0; } .jobs { height: 420vh; } .jobs h3 { bottom: 78px; } .jobs .ring > p { bottom: 26px; } .compare { padding-top: 22vh; } }
    .sheets { min-height: 100vh; }   /* space.js empties the list for a moment while it lays the cards; without this the page would jump up */
    @media (min-width: 1240px) { .lede .actions { margin-left: -14px; } .slate { margin-left: -30px; } .bench { margin-right: -30px; } .slot { width: 88%; margin-left: auto; margin-right: -34px; } .compare .note { position: relative; width: fit-content; max-width: 58ch; margin: -16px 0 0 3%; padding: 14px 20px; border-radius: 14px 26px 26px 26px; background: rgb(9 30 54 / 0.9); pointer-events: none; } .compare .note a { pointer-events: auto; } }
    /* Until the row of groups is fixed to the top it is a string of single buttons riding the same wave as the cards. */
    .tabs { display: flow-root; } .tabs .wrap { padding-block: 22px; margin-block: -16px; } .tabs .pill { top: 22px; } @media (prefers-reduced-motion: no-preference) { .tabs button { transition: translate 420ms cubic-bezier(0.16, 1, 0.3, 1), background 160ms ease-out; } } .tabs .wrap button { translate: 0 0; }
    .finder.loose { background: none; border-color: transparent; } .loose .pill { opacity: 0; } .loose .tabs .wrap button { border-radius: 99px; background: rgb(9 30 54 / 0.94); translate: 0 var(--ride, 0); } .loose .tabs .wrap button[aria-pressed="true"] { background: #1D62A8; }
    .jobs.still { height: auto; } .still .ring { position: relative; } .lede .word { color: #FFDC93; }
    @media (max-width: 760px) { .still ol { inset: auto 20px 170px; display: flex; flex-wrap: wrap; justify-content: center; gap: 12px 20px; } .still li { position: static; opacity: 1; color: #fff; font-size: 20px; } }
  `);
  // A heading whose letters can follow a curve. A screen reader gets the plain sentence.
  function bend(el) {
    const words = [], said = Object.assign(document.createElement('span'), { className: 'sr', textContent: el.textContent.replace(/\s+/g, ' ').trim() }), seen = document.createElement('span'); seen.setAttribute('aria-hidden', 'true'); seen.append(...el.childNodes);
    const walk = document.createTreeWalker(seen, NodeFilter.SHOW_TEXT), texts = []; while (walk.nextNode()) texts.push(walk.currentNode);
    texts.forEach(t => t.replaceWith(...t.data.split(/(\s+)/).filter(Boolean).map(w => { if (!w.trim()) return ' '; const s = Object.assign(document.createElement('span'), { className: 'wd' }); s.append(...[...w].map(c => { const l = Object.assign(document.createElement('span'), { className: 'ch', textContent: c }); words.push({ l }); return l; })); return s; })));
    el.append(said, seen);
    const bent = { el, words, measure() { const W = el.clientWidth || 1; words.forEach(w => { w.x = (w.l.offsetLeft + w.l.offsetWidth / 2 - el.offsetLeft) / W * 2 - 1; }); bent.W = W; } }; bent.measure(); return bent;
  }
  const headline = bend($('.title h1')), titles = ['#compare-h', '#install-h', '.galleryhead', '#support-h'].map(q => bend($(q)));
  $('.lede').prepend(Object.assign(document.createElement('i'), { className: 'lean' }));
  if (!small) document.querySelectorAll('.picks label').forEach((l, i) => { l.style.translate = `0 ${(12 * sin(i * 1.25 + 0.4)).toFixed(1)}px`; });
  const jobs = $('.jobs'), ring = Object.assign(document.createElement('div'), { className: 'ring' }); ring.append(...jobs.childNodes); jobs.append(ring); jobs.classList.toggle('still', calm.matches || World.failed); const names = [...ring.querySelectorAll('li')];
  const shaded = [jobs.classList.contains('still') && small ? '.ring ol' : '.none', '.title h1', '.lede', '#compare-h > :last-child', '#install-h > :last-child', '.foot > :last-child', '.slate', '.throw', '.say', '.made-up', '#compare-h', '.compare .picks', '.compare .note', '.install > .wrap > div', '.ring h3', '.ring > p', '.galleryhead', '#tried', '#eggs', '.support', '.foot'].map(q => $(q)).concat([...document.querySelectorAll('.pair > p')]).filter(Boolean);
  const inView = new Set(), eye = new IntersectionObserver(l => (l.forEach(e => e.isIntersecting ? inView.add(e.target) : inView.delete(e.target)), calm.matches && World.render()), { rootMargin: '80px' }); shaded.forEach(e => eye.observe(e));
  // The lanes swing as far as the room beside them allows (space.js only limits the swing to one side, so cards could overlap).
  const lane = $('.sheets'); Arc.start({ get wave() { const W = lane.clientWidth, n = W < 1040 ? 2 : W < 1500 ? 3 : 4; return W < 640 ? 0 : min(WAVE, max(0, (W - n * 400) / 2 + 16) / W); }, length: LENGTH, swing: 0.2, sink: 2.2, turn: 38, fog: 1.4 });

  // Three repairs to the cards from space.js. It applies the lens to the whole way down the page, so a card far down a long group is drawn
  // thousands of pixels too high and is then never counted as near: here every card gets a lens of its own, and nearness comes from the layout.
  // And where the swing would push two neighbours over each other, they move apart until there is a gap.
  function part(cards, W) {
    cards.forEach(c => { c.to = c.x; }); for (let n = 0; n < 40; n++) { let clear = true; for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) { const a = cards[i], b = cards[j]; if (a.y > b.y + b.h || b.y > a.y + a.h) continue;
      const [l, r] = a.x + a.w / 2 < b.x + b.w / 2 ? [a, b] : [b, a], over = l.to + l.w + 20 - r.to; if (over < 0.5) continue; clear = false; l.to = max(0, l.to - over / 2); r.to = min(W - r.w, r.to + over / 2); } if (clear) break; }
  }
  const laid = new Map(), sign = cards => cards.reduce((n, [, c]) => (n * 31 + c.x * 7 + c.y + c.w * 3 + c.h) % 1e9, cards.length);
  function repair() {
    const flat = lane.classList.contains('flat'), H = innerHeight, groups = new Map();
    for (const [s, c] of Arc.state) { if (s.hidden) continue; const g = flat ? lane : s.parentElement; if (!groups.has(g)) groups.set(g, g.offsetParent ? [] : null); groups.get(g)?.push([s, c]); }
    for (const [g, cards] of groups) { if (!cards) continue; const raised = new Set(), top = g.getBoundingClientRect().top, mark = sign(cards); if (laid.get(g) !== mark) { if (g.clientWidth >= 640 && g.clientWidth < 1040) cards.forEach(([, c]) => { if (c.x + c.w / 2 > g.clientWidth / 2) { c.y -= 140; raised.add(c); } }); laid.set(g, sign(cards)); part(cards.map(e => e[1]), g.clientWidth); }
      for (const [s, c] of cards) { const y = top + c.y; if (y < H * 1.7 && y + c.h > -H * 0.7) Flow.near.add(s); const m = /^perspective\(1300px\) translate3d\(([^,]+)px, ([^,]+), ([^)]+)\)(.*)/.exec(s.style.transform); if (m) s.style.transform = `translate(${(+m[1] + c.to - c.x).toFixed(2)}px, ${(parseFloat(m[2]) - (raised.has(c) ? 140 : 0)).toFixed(2)}px) perspective(1300px) translateZ(${m[3]})${m[4]}`; } }
  }
  // A new group: go to its cards, not to the big heading above them.
  const gallery = $('#gallery'), before = window.show; window.show = (...a) => { const r = before(...a); gallery.style.scrollMarginTop = `${gallery.getBoundingClientRect().top - lane.getBoundingClientRect().top + 10}px`; setTimeout(() => { gallery.style.scrollMarginTop = ''; }); return r; };
  Flow.add({ draw: repair }); if (calm.matches) { new MutationObserver(repair).observe(lane, { subtree: true, attributeFilter: ['style'] }); repair(); }

  // A group chosen while the row still floats: go to its cards then too (site.js only does so once the row is fixed).
  const finder = $('.finder'); finder.querySelectorAll('.tabs .wrap button').forEach((b, i) => b.style.setProperty('--ride', `${(11 * sin(i * 0.9 + 0.5)).toFixed(1)}px`));
  const loosen = () => finder.classList.toggle('loose', finder.getBoundingClientRect().top > 60); let floating = false; finder.addEventListener('click', () => { floating = finder.getBoundingClientRect().top > $('.pegbar').offsetHeight; }, true); finder.addEventListener('click', e => { if (floating && e.target.closest('[data-tab]')) gallery.scrollIntoView({ behavior: 'instant' }); });

  /* ---------- What the people do ---------- */
  let own = false, chosen = false, fill = 0, low = 0, gather = 0, wind = 0, flat = 0, slow = -1, tiredAt = 0, pullAt = -9, wasPlain = false, wasJobs = false, clock = 0, reached = 0, surge = 0;
  const lift = new Float32Array(SLOTS), goal = new Float32Array(SLOTS), speed = new Float32Array(SLOTS), hand = { x: 0, z: 0, on: 0, g: 0 };
  ['pointerdown', 'keydown'].forEach(k => bench.addEventListener(k, e => { if (e.isTrusted) own = true; }, true));
  let away = 0; new IntersectionObserver(([e]) => { away = e.isIntersecting ? 0 : 0.01; }).observe(bench);   // nobody chose Generic: put it back once the bench is out of sight
  // The surface itself: a small wave field. Every pull and every passing hand sends a wave through it, and they meet in the middle.
  const G = 64, CELL = R * 2.12 / G, now = new Float32Array(G * G), vel = new Float32Array(G * G), inside = new Float32Array(G * G);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) inside[j * G + i] = clamp((1.02 - hypot(i + 0.5 - G / 2, j + 0.5 - G / 2) * CELL / R) * 9);
  const push = (x, z, v, wide) => { const ci = x / CELL + G / 2, cj = z / CELL + G / 2, r = Math.ceil(wide / CELL * 2.2); for (let j = max(1, ci && Math.floor(cj - r)); j < min(G - 1, cj + r); j++) for (let i = max(1, Math.floor(ci - r)); i < min(G - 1, ci + r); i++) vel[j * G + i] += v * exp(-((i - ci) ** 2 + (j - cj) ** 2) * CELL * CELL / wide / wide) * inside[j * G + i]; };
  function ripple(d) {
    const c = 27 / CELL / CELL * d, k = exp(-d / 0.75), h = exp(-d / 0.9);
    for (let j = 1; j < G - 1; j++) for (let q = j * G + 1; q < j * G + G - 1; q++) if (inside[q]) vel[q] = (vel[q] + (now[q - 1] + now[q + 1] + now[q - G] + now[q + G] - 4 * now[q]) * c) * k;
    for (let q = 0; q < G * G; q++) if (inside[q]) now[q] = (now[q] + vel[q] * d) * h * inside[q] ** 0.02;
  }
  const slotOf = i => (i - 7 + SLOTS) % SLOTS;   // slot 0 is straight ahead, on the far side
  function step(d, t) {
    clock = t; if (away && !own && bench.classList.contains('plain') && (away += d) > 0.4) { away = 0.01; bench.querySelector('[data-side="1"]').click(); }
    const plain = bench.classList.contains('plain'), pinned = place.pin;
    if (plain !== wasPlain) { wasPlain = plain; pullAt = t; }
    const u = clamp(place.u * 1.32 - 0.02), inJobs = pinned > 0.02, near = clamp((place.u - 0.74) / 0.18);
    low = ease(low, inJobs ? REST : 0, d, 0.5); let sum = 0; reached = 0;
    for (let i = 0; i < N; i++) {
      const s = slotOf(i), order = [7, 2, 11, 4, 13, 0, 9, 6, 14, 1, 10, 5, 12, 3, 8][i]; let g;
      if (inJobs) { const here = u * N > i + 0.35; g = plain ? (here && u * N < i + 1.35 ? 0.85 : REST) : here ? 1 : REST; if (here) reached = i + 1; }
      else if (plain) { const q = (t - pullAt - 2.2) % 6.4; g = i === 6 && q > 0 && q < 1.7 ? 1 : 0; }   // one person tries alone, again and again
      else g = t - pullAt > 0.05 + order * 0.035 ? 1 : lift[s] > 0.5 ? 1 : 0;
      const before = lift[s]; lift[s] = ease(lift[s], g, d, g > lift[s] ? 0.14 : 0.55); speed[s] = (lift[s] - before) / d; const p = people[i];
      if (abs(speed[s]) > 0.02) push(p.x * 0.86, p.z * 0.86, speed[s] * d * (plain ? 2.4 : 4.2), 0.55);
      sum += inJobs ? clamp((lift[s] - REST) / (1 - REST)) : lift[s];
    }
    // In the jobs part the wave runs on round the visitor's side last, and then you are under it.
    const m = sum / N; for (let s = 8; s < SLOTS - 7; s++) { const g = inJobs ? REST + (1 - REST) * clamp((place.u - 0.72 - (16 - s) * 0.006) / 0.18) * (plain ? 0.7 : 1) : plain ? 0 : m; lift[s] = ease(lift[s], g, d, 0.3); }
    const full = inJobs ? m ** 4 * (0.3 + 0.7 * near) : m, was = fill; fill = ease(fill, full, d, full > fill ? 0.3 : inJobs ? 0.7 : 1.5); surge = ease(surge, max(0, fill - was) / d, d, 0.3); gather = ease(gather, m, d, 0.4); flat = ease(flat, plain ? 1 : 0, d, plain ? 0.9 : 0.35);
    hand.on = ease(hand.on, World.pointer.inside && hand.hit ? 1 : 0, d, hand.hit ? 0.22 : 0.6); const px = hand.x, pz = hand.z; hand.x = ease(px, hand.gx ?? 0, d, 0.16); hand.z = ease(pz, hand.gz ?? 0, d, 0.16);
    if (hypot(hand.x, hand.z) < R) push(hand.x, hand.z, min(3, hypot(hand.x - px, hand.z - pz) / d) * d * 0.9, 0.5);
    ripple(d);
  }

  /* ---------- Where the visitor is. Everything swings on sines round the circle, then along a winding valley of cloth ---------- */
  const place = { y: scrollY, u: 0, pin: 0 }; let marks = null;
  const top = e => e.getBoundingClientRect().top + scrollY;
  function measure() {
    const vh = innerHeight, c = top($('.compare')), i = top($('#install-h')), j = top(jobs), e = j + jobs.offsetHeight - vh, g = top($('#gallery')), wide = innerWidth / vh;
    marks = { j, e, g, vh, keys: [   // scroll, angle round the circle, distance from its middle, height, point looked at (x, y, z), half the picture's width as a slope
      wide < 1 ? [0, 0.2, 9.7, 1.4, 0.1, 2.55, 0, 0.72] : [0, 0.2, 7.4, 0.9, 0.55, 3.1, 0, 0.8], [c - vh * 0.35, -0.2, 8.8, 5.4, 0, 1.9, -1, 0.74], [c + vh * 0.5, -0.6, 8.5, 3.2, 0, 2.1, 0, 0.78], [i - vh * 0.75, -0.9, 9.2, 1.9, 0, 2.0, 0, 0.8],
      [i + vh * 0.15, -0.55, 8.6, 1.0, 0.9, 2.05, 0, 0.92], [j, -0.12, 7.6, 1.55, 0, 1.0, -1.5, 1.0], [j + (e - j) * 0.6, 0.06, 7, 1.6, 0, 1.4, -1.8, 1.12], [j + (e - j) * 0.85, 0.05, 6.3, 1.0, 0, 1.95, -1.9, 1.22], [e, 0, 5.8, 0.9, 0, 2.15, -2, 1.27],
      [e + vh * 0.5, 0.22, 2.6, 1.15, 0.7, 2.3, -5, 1.1], [e + vh * 0.98, 2.96, 3.6, 1.35, 0.8, 1.9, -12, 0.95], [g + vh * 0.2, PI, 15, 4.6, 0, 1.5, -30, 0.85] ].map((k, n, all) => { if (n && k[0] <= all[n - 1][0]) k[0] = all[n - 1][0] + 1; return k; }), wide };
    [headline, ...titles].forEach(h => h.measure());
  }
  const spline = (y, f) => { const K = marks.keys; let i = 0; while (i < K.length - 2 && y > K[i + 1][0]) i++; const a = K[max(0, i - 1)], b = K[i], c = K[i + 1], d = K[min(K.length - 1, i + 2)], w = c[0] - b[0], s = clamp((y - b[0]) / w), m0 = (c[f] - a[f]) / (c[0] - a[0] || 1) * w, m1 = (d[f] - b[f]) / (d[0] - b[0] || 1) * w; return (2 * s ** 3 - 3 * s * s + 1) * b[f] + (s ** 3 - 2 * s * s + s) * m0 + (3 * s * s - 2 * s ** 3) * c[f] + (s ** 3 - s * s) * m1; };
  const valley = z => 5.2 * sin((z + 20) / HILL * PI * 2);
  let view, project, spot, aim, slopes, last = 0;
  function look() {
    if (!marks) measure(); const goal = scrollY, dt = min(0.05, max(0.001, (performance.now() - last) / 1000)); last = performance.now();
    place.y = calm.matches || abs(goal - place.y) > marks.vh * 1.6 ? goal : ease(place.y, goal, dt, 0.11); const { j, e, vh, keys, wide } = marks, y = World.failed || calm.matches && abs(place.y - e) < vh * 0.55 ? e : place.y, aspect = innerWidth / innerHeight, end = keys.at(-1);
    place.u = calm.matches || World.failed ? 1 : clamp((y - j) / max(1, e - j)); place.pin = clamp((y - j + vh * 0.75) / (vh * 0.3)) * (1 - clamp((y - e - vh * 0.7) / (vh * 0.5)));
    const drift = calm.matches ? 0 : clock, P = World.pointer; let slope = spline(y, 7);
    // While the cloth lies low the eye goes up, to look down on it.
    if (y >= end[0]) { const far = (y - end[0]) / (LENGTH * 2 * PI) * HILL, z = -end[2] - far, open = 1 - exp(-far / 8); spot = [valley(z) * open + P.x * 0.35, 4.6 + 0.5 * sin(far / 11), z]; aim = [valley(z - 15) * open, 1.5 + 0.4 * sin(far / 17), z - 15]; slope = end[7]; }
    else { const down = (1 - fill) * exp(-((y / vh) ** 2) * 1.5), a = spline(y, 1) + 0.035 * sin(drift * 0.23) + P.x * 0.03, r = spline(y, 2) + (wide < 1 ? 0 : 1.4) * down; spot = [sin(a) * r, spline(y, 3) + 0.06 * sin(drift * 0.31) + 2 * down, cos(a) * r]; aim = [spline(y, 4), spline(y, 5) - (wide < 1 ? 0 : 2.1) * down, spline(y, 6)]; }
    const pin = clamp((y - j + vh * 0.5) / (vh * 0.5)) * (1 - clamp((y - e) / (vh * 0.5))), narrow = aspect < 1;
    if (narrow) { slope *= 0.62; aim[1] += (1.2 * clamp(y / vh - 1) + 1.6 * clamp((y - j + vh * 0.95) / (vh * 0.35))) * (1 - pin) * (y < e);   // less bare ground on a tall screen
      if (pin) { const at = clamp(place.u * 1.36 * N - 0.6, 0.4, N - 1.4), n = Math.floor(at), way = i => Math.atan2(people[i].x - spot[0], spot[2] - people[i].z), back = clamp((place.u - 0.82) / 0.16), w = (way(n) + (way(n + 1) - way(n)) * (at - n)) * pin * (1 - back * back * (3 - 2 * back)); const dx = aim[0] - spot[0], dz = aim[2] - spot[2]; aim = [spot[0] + dx * cos(w) - dz * sin(w), aim[1] - 0.35 * pin, spot[2] + dx * sin(w) + dz * cos(w)]; slope += (0.37 - slope) * pin; } }
    slopes = [slope, slope / aspect]; view = M.look(spot, aim); project = M.mul(M.lens(2 * Math.atan(slope / aspect), aspect, 0.08, 220), view);
    // The hand under the cloth: where the pointer's line meets the surface.
    const f = [-view[2], -view[6], -view[10]], r = [view[0], view[4], view[8]], up = [view[1], view[5], view[9]], dir = f.map((v, n) => v + r[n] * P.x * slopes[0] + up[n] * P.y * slopes[1]); let s = 0, above = 0; hand.hit = false; const hill = spot[2] < -9, near = hill ? 1 : max(0.2, hypot(spot[0], spot[2]) - R);
    for (let n = 0; n < 60; n++) { s = near + n * (hill ? 0.6 : 0.22); const x = spot[0] + dir[0] * s, z = spot[2] + dir[2] * s, q = hypot(x, z) / R; if (!hill && q > 1) { above = 0; continue; } const over = Math.sign(spot[1] + dir[1] * s - (hill ? 1 : 0.03 + fill * (1.7 + 2.3 * (1 - q ** 2.6)))); if (above && over !== above) { hand.hit = true; hand.gx = x; hand.gz = z; break; } above = over; }
  }
  const onScreen = (x, y, z) => { const m = project, w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5, 0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5, w]; };
  const sample = (x, z) => { const i = clamp(Math.floor(x / CELL + G / 2), 1, G - 2), j = clamp(Math.floor(z / CELL + G / 2), 1, G - 2), q = j * G + i; return (now[q] * 2 + now[q - 1] + now[q + 1] + now[q - G] + now[q + G]) / 6; };
  function words() {
    loosen();
    if (scrollY < innerHeight) { const rise = fill, tall = headline.W < 700 ? 9 : 34; for (const w of headline.words) { const x = w.x, y = -tall * rise * (cos(x * 1.45) - 0.42) - 16 * sample(x * 3.4, -1.2), turn = tall * rise * 1.45 * sin(x * 1.45) / headline.W * 2 * 57.3; w.l.style.transform = `translateY(${y.toFixed(2)}px) rotate(${turn.toFixed(2)}deg)`; } }
    for (const h of titles) { const b = h.el.getBoundingClientRect(); if (b.bottom < -80 || b.top > innerHeight + 80) continue; const p = (b.top / innerHeight - 0.4) * 2.2, A = h.W < 500 ? 5 : 11; for (const w of h.words) { const q = w.x * 3.1 + p; w.l.style.transform = `translateY(${(A * sin(q)).toFixed(2)}px) rotate(${(A * 3.1 * cos(q) / h.W * 2 * 57.3).toFixed(2)}deg)`; } }
    if (!(small && jobs.classList.contains('still')) && (World.failed || place.y > marks.j - innerHeight && place.y < marks.e + innerHeight)) {
      const b = World.failed ? { top: 0, bottom: innerHeight } : ring.getBoundingClientRect(), W = innerWidth, H = innerHeight, show = calm.matches && !World.failed ? +(b.top < H * 0.55 && b.bottom > H * 0.45) : min(clamp((H * 0.2 - b.top) / (H * 0.2)), clamp((b.bottom - H * 0.88) / (H * 0.09)));
      // From the far middle outwards: the outer ones stand nearer, so where two names would meet the outer one gives way downwards.
      for (const i of [7, 6, 8, 5, 9, 4, 10, 3, 11, 2, 12, 1, 13, 0, 14]) {
        const li = names[i], p = people[i], [x, y, w] = onScreen(p.x * 1.03, 0, p.z * 1.03), big = clamp(6.4 / w, 0.58, W < 700 ? 0.88 : 1.15), up = clamp((lift[slotOf(i)] - REST) / (1 - REST)); li.w ??= li.offsetWidth; const half = li.w / 2 * big;
        p.w = w; p.big = big; p.half = half; p.sx = W < 700 ? x * W : clamp(x * W, half + 14, W - half - 14); p.sy = y * H + 7 + (calm.matches && !World.failed ? b.top : 0) + (W < 700 && i % 2 ? 28 * big : 0); const q = people[i + Math.sign(7 - i)];
        if (i !== 7 && q.w > 0.3) { const meet = clamp((half + q.half + 20 - abs(p.sx - q.sx)) / 14); p.sy = max(p.sy, q.sy + 25 * big * meet - 90 * (1 - meet)); }
        p.show = w < 0.3 || p.sx < -90 || p.sx > W + 90 ? 0 : show; li.classList.toggle('up', up > 0.4); li.style.opacity = p.show.toFixed(2); li.style.transform = `translate(${(p.sx - li.w / 2).toFixed(1)}px, ${(p.sy - b.top).toFixed(1)}px) scale(${(big * (0.92 + 0.1 * up)).toFixed(3)})`;
      }
    }
  }
  const settle = () => { look(); words(); };
  addEventListener('resize', () => { names.forEach(l => { l.w = undefined; }); measure(); if (calm.matches) requestAnimationFrame(settle); }); new ResizeObserver(() => { measure(); if (calm.matches) settle(); }).observe(document.body); document.fonts.ready.then(measure);
  if (calm.matches) { lift.fill(1); fill = gather = 1; addEventListener('scroll', () => requestAnimationFrame(settle), { passive: true }); new MutationObserver(() => { const plain = bench.classList.contains('plain'); lift.fill(plain ? 0 : 1); fill = gather = plain ? 0 : 1; flat = plain ? 1 : 0; settle(); World.render(); }).observe(bench, { attributeFilter: ['class'] }); }
  measure(); settle();
  if (World.failed) { Flow.style('html { background: radial-gradient(120% 70% at 50% 100%, #3B4F66, transparent 70%) fixed, linear-gradient(#071524, #0F2F52) fixed; } .compare { padding-top: 12vh; } .install > .wrap { padding-top: 18vh; } .jobs { margin-top: 0; } @media (max-width: 760px) { .title h1 { margin-bottom: 12px; } }'); World.start({ step }, () => {}); Flow.add({ draw: settle }); return; }

  /* ---------- Light, cloth, air ---------- */
  const HEAD = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2D;
  uniform vec3 cam; uniform float time, fill, flatten, under; uniform vec4 hand; uniform vec3 warmth;
  const float R = ${R}.; const vec3 SUN = normalize(vec3(-.42,.2,-1.)); const vec3 SKYLIGHT = normalize(vec3(-.25,.9,-.55));
  float h1(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
  vec3 sky(vec3 d){ float h = max(d.y, 0.), s = max(dot(d, SUN), 0.); vec3 c = mix(vec3(.060,.125,.215), vec3(.007,.022,.062), 1.-exp(-h*4.2));
    return c + vec3(1.,.40,.15)*(pow(s,9.)*.26*exp(-h*6.) + pow(s,60.)*.85*exp(-h*7.)); }
  // Low mist: thick on the ground, thin above it. Plus distance haze.
  vec3 air(vec3 c, vec3 p){ vec3 v = p-cam; float l = length(v); vec3 d = v/l; float k = d.y/.9, low = .055*exp(-max(cam.y,0.)/.9)*(abs(k*l) < .001 ? l : (1.-exp(-clamp(k*l,-30.,30.)))/k);
    float f = 1.-exp(-pow(l*.026,2.)); c = mix(c, sky(normalize(vec3(d.x,max(d.y,.03),d.z))), f); return mix(c, sky(normalize(vec3(d.x,max(d.y,.12),d.z)))*.95, 1.-exp(-clamp(low,0.,3.))); }
  // The patches of the cloth. Lying flat they are a plain check. Lifted, the lines give way and every patch has its own colour.
  vec2 give(vec2 p){ return p + (1.-flatten)*vec2(.42*sin(p.y*.83+.4)+.2*sin(p.y*1.7+p.x*.6), .40*sin(p.x*.77+1.1)+.22*sin(p.x*1.53-p.y*.5)); }
  vec3 patches(vec2 q, float k){ vec2 i = floor(q), f = fract(q); float n = h1(i+3.7), m = h1(i.yx+11.3);
    vec3 c = mix(vec3(.018,.075,.21), vec3(.045,.19,.40), n); c = mix(c, vec3(.95,.50,.10), step(.80,m)); c = mix(c, vec3(.72,.085,.055), step(.905,m)); c = mix(c, vec3(.33,.55,.68), step(.70,m)*step(m,.80));
    vec3 even = mix(vec3(.030,.095,.215), vec3(.095,.225,.40), mod(i.x+i.y,2.)); return mix(c, even, k); }
  float top(vec2 p){ float r = min(1., length(p)/R); return fill*(1.7+2.35*(1.-pow(r,2.6))); }
  `;
  const SEAM = `
  float seam(vec2 q){ vec2 f = abs(fract(q-.5)-.5), w = max(fwidth(q),vec2(.0005)); vec2 l = (1.-smoothstep(vec2(.012), vec2(.012)+w*1.4, f))*min(vec2(1.), .02/w+.12); return max(l.x,l.y); }
  `;
  // The same patches with soft edges, one pixel wide, and one mean colour where they get smaller than a pixel.
  const PATCH = SEAM + `
  vec3 patched(vec2 q, float k){ vec2 w = max(fwidth(q),vec2(1e-4)), b = floor(q+.5), t = clamp((q-b)/w+.5,0.,1.); vec3 c = mix(mix(patches(b-.5,k),patches(b+vec2(.5,-.5),k),t.x),mix(patches(b+vec2(-.5,.5),k),patches(b+.5,k),t.x),t.y); return mix(c, mix(vec3(.223,.208,.297),vec3(.062,.160,.307),k), smoothstep(.55,1.6,max(w.x,w.y))); }
  `;
  const HILLS = `
  vec3 hills(vec2 p){ // height and slope
    float a = ${(PI * 2 / HILL).toFixed(6)}, v = 5.2*sin((p.y+20.)*a), dv = 5.2*a*cos((p.y+20.)*a), x = p.x-v; vec3 h = vec3(0.);
    float s1 = p.x*.23+p.y*.11+.6, s2 = p.y*.27-p.x*.09+2., s3 = p.x*.41-p.y*.35, s4 = p.x*.13+p.y*.52+1.;
    h += vec3(sin(s1), .23*cos(s1), .11*cos(s1))*1.25; h += vec3(sin(s2), -.09*cos(s2), .27*cos(s2))*1.05; h += vec3(sin(s3), .41*cos(s3), -.35*cos(s3))*.36; h += vec3(sin(s4), .13*cos(s4), .52*cos(s4))*.22; h.x += 1.9;
    float g = exp(-x*x/46.), e = 1.-g*.86; vec2 de = .86*g*2.*x/46.*vec2(1., -dv); h = vec3(h.x*e, h.yz*e + h.x*de); h += vec3(x*x*.010/(1.+abs(x)*.06), 0., 0.);
    h.yz += vec2(1., -dv)*(.02*x/(1.+abs(x)*.06)); float r = length(p), y = 1.-exp(-pow(max(r-8.,0.)*.15,2.)); return h*y; }`;
  const shape = World.program('', HEAD + `
  uniform sampler2D field; uniform float lift[${SLOTS}]; uniform float reach[${SLOTS}]; uniform float low, mean; out vec4 o;
  float wave(vec2 p){ vec2 u = (p/(R*2.12)+.5)*${G}.-.5, i = floor(u), f = u-i, a = f*f, b = a*f; vec2 w0 = (1.-3.*f+3.*a-b)/6., w1 = (4.-6.*a+3.*b)/6., w3 = b/6., w2 = 1.-w0-w1-w3, g0 = w0+w1, g1 = w2+w3, h0 = (i-1.+w1/g0+.5)/${G}., h1 = (i+1.+w3/g1+.5)/${G}.;
    return g0.y*(g0.x*texture(field,h0).r+g1.x*texture(field,vec2(h1.x,h0.y)).r)+g1.y*(g0.x*texture(field,vec2(h0.x,h1.y)).r+g1.x*texture(field,h1).r); }
  float height(vec2 p){ float r = length(p)/R, a = atan(p.x,-p.y)/6.2831853*${SLOTS}.; a = mod(a+${SLOTS}.,${SLOTS}.); int i = int(a); float f = a-float(i), s = f*f*(3.-2.*f); int j = (i+1)%${SLOTS};
    float e0 = lift[i], e1 = lift[j], rim = mix(e0*reach[i], e1*reach[j], s), hold = mix(e0,e1,s), q = min(r,1.), in_ = 1.-q, edge = exp(-in_*R/(.75+fill*1.4));
    float tight = pow(.5+.5*cos(6.2831853*f), 1.6);                      // a ridge runs in from every pair of hands, and the edge hangs between them
    float h = mix(fill*mean*1.72 + (1.-fill)*low*1.15, rim, edge) + fill*2.35*(1.-pow(q,2.6));
    h += hold*(tight-.42)*(.20*exp(-in_*3.4)+.05*exp(-in_*1.3))*smoothstep(.12,.5,q);
    h += fill*(.085*sin(p.x*.9+time*.42+p.y*.5)+.06*sin(p.y*1.33-time*.31+1.)+.035*sin((p.x-p.y)*1.9+time*.53))*(1.-q*q*.6);
    h += (1.-fill)*(1.-flatten*.8)*.05*(sin(p.x*2.3+1.)*sin(p.y*1.9)+.6*sin(p.x*1.1-p.y*2.7)); h += wave(p)*smoothstep(1.04,.8,r);
    vec2 d = p-hand.xy; h += hand.z*(.62+.2*fill)*exp(-dot(d,d)/.95); return max(h,.02+.01*vn(p*2.)); }
  void main(){ vec2 p = (gl_FragCoord.xy/320.-.5)*R*2.12; float e = .035, h = height(p); o = vec4(h, (height(p+vec2(e,0))-height(p-vec2(e,0)))/(2.*e), (height(p+vec2(0,e))-height(p-vec2(0,e)))/(2.*e), 1.); }`);
  const cloth = World.program(HEAD + `
  uniform mat4 vp; uniform sampler2D form; uniform vec2 mesh; out vec3 w; out vec2 g;
  void main(){ int c = gl_VertexID%6, q = gl_VertexID/6; vec2 id = vec2(q%int(mesh.x), q/int(mesh.x)) + vec2(c==1||c==2||c==4 ? 1 : 0, c==2||c==4||c==5 ? 1 : 0);
    float a = id.x/mesh.x*6.2831853, r = pow(id.y/mesh.y,.85), s = a/6.2831853*${SLOTS}.; g = vec2(sin(a),-cos(a))*r*R*(1.-.022*r*r*(.5-.5*cos(6.2831853*s))); w = vec3(g.x, texture(form, g/(R*2.12)+.5).r, g.y); gl_Position = vp*vec4(w,1.); }`,
  HEAD + PATCH + `
  uniform sampler2D form; in vec3 w; in vec2 g; out vec4 o;
  void main(){ vec4 s = texture(form, g/(R*2.12)+.5); vec2 q = give(g)*.92; float edge = length(g)/R;
    float a1 = vn(g*vec2(3.1,9.)+vec2(0.,time*.1)), b1 = vn(g.yx*vec2(3.7,8.)+7.); float ang = atan(g.x,-g.y), pleat = vn(vec2(ang*23.,edge*2.2+3.))+.5*vn(vec2(ang*51.,edge*3.1)); vec2 crease = (vec2(a1,b1)-.5)*.18*(1.-.55*flatten) + vec2(cos(ang),sin(ang))*(pleat-.75)*.62*edge*edge*(1.-.8*flatten);
    vec3 V = normalize(cam-w), up = normalize(vec3(-s.y+crease.x,1.,-s.z+crease.y)); float side = dot(up,V) > 0. ? 1. : -1.; vec3 n = up*side;
    vec3 c = patched(q, flatten*.93); float line = seam(q)*step(edge,.987), hem = smoothstep(.986,.9872,edge);
    c = mix(c, c*.35+vec3(.02,.035,.06), hem*.6);
    vec3 through = pow(c, vec3(1.25))*1.25+c*.12; through *= (1.-line*.66-hem*.6)*(.74+.36*pleat); vec3 seen = mix(c, c*.45+vec3(.10,.16,.22), line*.55);
    // Light on the outside: blue evening from above, the low sun from behind. Light on the inside: the warm air under the dome.
    float ns = dot(up,SUN); vec3 outside = vec3(.20,.31,.50)*(.45+.55*up.y) + vec3(2.5,1.10,.42)*max(ns,0.); outside = mix(outside, vec3(1.05,1.12,1.25), flatten*.8*(1.-under));
    vec3 lamp = vec3(0.,.75,-.4)-w; float ld = dot(lamp,lamp); vec3 inside = warmth*(fill*5.2/(1.+ld*.20)*(.35+.65*max(dot(-up,lamp/sqrt(ld)),0.))) + vec3(.035,.06,.10) + fill*vec3(1.25,1.35,1.45)*(.12+1.25*exp(-dot(w-vec3(0.,1.2,2.6),w-vec3(0.,1.2,2.6))*.115));
    inside += warmth*(1.-fill)*(1.9*smoothstep(.22,1.7,w.y));   // light comes in wherever somebody lifts the edge
    vec2 hd = g-hand.xy; float palm = hand.z*exp(-dot(hd,hd)/1.0); inside += vec3(1.35,.66,.25)*palm*(1.2+.6*fill);
    vec3 lit = side > 0. ? seen*outside*.85 + through*inside : seen*inside*.55 + through*(outside*1.75 + warmth*.9*fill*max(0.,up.y));
    if (side < 0.) lit *= .12+.88*smoothstep(.08,.55,w.y);   // no light gets under an edge that lies on the ground
    if (side < 0.) lit += (c*2.6+vec3(.10,.05,.02))*vec3(1.35,.72,.34)*palm;   // seen from below, the hand is a warm spot on the cloth
    float rimlight = pow(max(0.,1.-abs(dot(n,V))),3.5); lit += (side > 0. ? sky(reflect(-V,n))*.55 : through*.6)*rimlight;
    vec3 H = normalize(V+SUN); if (side > 0.) lit += vec3(1.,.62,.36)*pow(max(dot(n,H),0.),22.)*.10*(.6+a1);
    o = vec4(air(lit, w), 1.); }`);
  const land = World.program(HEAD + HILLS + `
  uniform mat4 vp; uniform vec2 mesh, face; out vec3 w;
  void main(){ int c = gl_VertexID%6, q = gl_VertexID/6; vec2 id = (vec2(q%int(mesh.x), q/int(mesh.x)) + vec2(c==1||c==2||c==4 ? 1 : 0, c==2||c==4||c==5 ? 1 : 0))/mesh;
    float a = (id.x*2.-1.)*1.9, r = .15+95.*pow(id.y,2.3); vec2 g = cam.xz + r*(face*cos(a)+vec2(-face.y,face.x)*sin(a)); vec2 d = g-hand.xy; w = vec3(g.x, hills(g).x + hand.w*1.1*exp(-dot(d,d)/5.), g.y); gl_Position = vp*vec4(w,1.); }`,
  HEAD + PATCH + HILLS + `
  in vec3 w; out vec4 o;
  void main(){ vec2 g = w.xz; vec3 h = hills(g); vec2 d = g-hand.xy; float palm = hand.w*exp(-dot(d,d)/5.); h.yz += -2.*d/5.*palm*1.1; float r = length(g), yard = smoothstep(6.2,10.,r); yard *= mix(1., smoothstep(2.5,6.5,distance(cam,w)), smoothstep(16.,9.,length(cam.xz)));
    float a1 = vn(g*vec2(1.3,3.1)), b1 = vn(g.yx*vec2(1.7,2.9)+5.); vec3 V = normalize(cam-w), n = normalize(vec3(-h.y+(a1-.5)*.16,1.,-h.z+(b1-.5)*.16)); vec2 q = give(g*.6)*.75; float line = seam(q);
    vec3 c = mix(vec3(.035,.055,.085)*(.75+.5*vn(g*1.7)), patched(q, flatten*.6), yard);
    float ns = dot(n,SUN); vec3 outside = vec3(.17,.27,.44)*(.35+.65*n.y)+vec3(2.6,1.1,.40)*max(ns,0.);
    // Light under the hills: here and there people are lifting from below.
    float under_ = pow(.5+.5*sin(g.x*.31+1.7)*sin(g.y*.23+.4),5.)*smoothstep(.6,2.2,h.x)*yard; vec3 through = pow(c,vec3(1.2))*(1.-line*.7);
    vec3 lit = mix(c,c*.5+vec3(.08,.13,.18),line*.5*yard)*outside*.8 + through*(warmth*under_*4.5*(1.-flatten) + vec3(3.4,1.5,.5)*palm*yard + vec3(1.,.5,.22)*pow(max(-dot(n,V)*0.+dot(-V,SUN),0.),3.)*yard*.9);
    // Under the raised dome the patches throw their colours on the ground.
    if (r < R*1.3) { vec2 to = SKYLIGHT.xz/SKYLIGHT.y*top(g); vec3 pool = vec3(0.); float spin = 6.283*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); for (int i = 0; i < 9; i++) { float k = float(i)*2.399+spin, q_ = sqrt((float(i)+.5)/9.)*.85; pool += patches(give(g+to+q_*vec2(cos(k),sin(k)))*.92, flatten); } float in_ = 1.-smoothstep(R*.80,R*1.12,r); lit += c*in_*fill*(pool/9.*13. + warmth*3.2/(1.+r*r*.12)); lit *= 1.-.5*in_*(1.-fill)*smoothstep(R*1.1,R*.9,r); }
    lit += sky(reflect(-V,n))*pow(max(0.,1.-max(dot(n,V),0.)),4.)*.4; lit *= mix(1.,mix(.42,1.,smoothstep(9.,24.,r)),yard); o = vec4(air(lit,w),1.); }`);
  const back = World.program('', HEAD + `
  uniform vec3 f, r, u; uniform vec2 size; out vec4 o; void main(){ vec2 p = gl_FragCoord.xy/size*2.-1.; vec3 d = normalize(f+r*p.x+u*p.y); float cl = vn(vec2(atan(d.x,-d.z)*3.,d.y*16.)+vec2(time*.012,0.)); cl = cl*.6+.4*vn(vec2(atan(d.x,-d.z)*7.,d.y*34.)-vec2(time*.02,0.));
    vec3 c = sky(d); c += (cl-.5)*c*.55*exp(-max(d.y,0.)*5.); o = vec4(c,1.); }`);
  // The people, seen against the light. Each is one flat shape built from round parts, always turned to the visitor.
  const crowd = World.program(HEAD + `
  uniform mat4 vp; uniform vec4 who; uniform vec3 side; out vec2 q; out vec3 w; void main(){ vec2 c = vec2(gl_VertexID&1, gl_VertexID>>1); q = vec2((c.x-.5)*1.7, c.y*2.35-.05); w = who.xyz+side*q.x+vec3(0,q.y,0); gl_Position = vp*vec4(w,1.); }`,
  HEAD + `
  uniform vec4 who; uniform vec3 pose, side; in vec2 q; in vec3 w; out vec4 o;   // pose: height of the hands, how far lifted, which person
  float bar(vec2 p, vec2 a, vec2 b, float r0, float r1){ vec2 d = b-a; float t = clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*t)-mix(r0,r1,t); }
  float join(float a, float b, float k){ float h = max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
  void main(){ float H = who.w, up = pose.y, id = pose.z; vec2 p = q; float lean = (h1(vec2(id,2.))-.5)*.10*H; p.x -= lean*smoothstep(0.,H,p.y)*(1.-up*.5); vec2 m = vec2(abs(p.x),p.y);
    float stand = .075+.035*h1(vec2(id,5.)), dress = step(.55,h1(vec2(id,9.)));
    float b = bar(p, vec2(0.,.52*H), vec2(0.,.76*H), .092*H, .100*H); b = join(b, bar(m, vec2(.05*H,.50*H), vec2(stand*H,.035*H), .062*H, .036*H), .05*H); b = join(b, bar(m, vec2(stand*H,.025*H), vec2(stand*H+.045*H,.018*H), .028*H, .020*H), .03*H);
    if (dress > .5) b = join(b, bar(p, vec2(0.,.60*H), vec2(0.,.34*H), .09*H, .165*H), .04*H);
    b = join(b, bar(p, vec2(0.,.80*H), vec2(0.,.87*H), .036*H, .034*H), .05*H);
    vec2 sh = vec2(.105*H,.775*H), ha = vec2(mix(.20,.15,up)*H, pose.x), mid = (sh+ha)*.5, el = mid+vec2(.09*H*(1.-.55*up)+.02*H, -.02*H*(1.-up)); b = join(b, min(bar(m,sh,el,.040*H,.031*H), bar(m,el,ha,.031*H,.026*H)), .045*H);
    vec2 hc = vec2(lean*.0,.925*H+.012*H*up); float hd = length((p-hc)*vec2(1.12,1.))-.078*H; float hair = h1(vec2(id,13.)); hd = join(hd, length(p-hc-vec2(0.,.012*H))-.083*H, .02*H); if (hair > .6) hd = join(hd, length(p-hc-vec2(.05*H,.085*H))-.036*H, .02*H); else if (hair > .3) hd = join(hd, bar(p,hc+vec2(0.,.01*H),hc-vec2(0.,.10*H),.085*H,.072*H), .03*H);
    float s = min(b,hd), aa = fwidth(s)*.8+.001, alpha = 1.-smoothstep(-aa,aa,s); if (alpha < .01) discard;
    vec3 coat = h1(vec2(id,21.)) > .5 ? vec3(.05,.10,.17) : h1(vec2(id,23.)) > .5 ? vec3(.17,.045,.04) : vec3(.16,.10,.04);
    vec2 dir = normalize(vec2(dFdx(s),dFdy(s))+1e-6); float rim = smoothstep(-.017*H,0.,s)*pow(max(dot(dir,normalize(vec2(dot(SUN,side)*1.5,.75))),0.),1.5), near = smoothstep(1.75,2.35,distance(cam.xz,who.xz)); vec3 c = coat*(.10+.16*q.y/H) + rim*(vec3(1.2,.55,.22)*(.35+fill*.5)*(.4+.6*smoothstep(-.2,.5,-p.x)) + coat*fill*2.);
    o = vec4(air(c,w), alpha*near); }`);
  // The air under the dome: coloured light falls through it from every patch.
  const beams = World.program('', HEAD + `
  uniform vec3 f, r, u; uniform vec2 size; uniform sampler2D form; out vec4 o; float roof(vec2 p){ return texture(form, p/(R*2.12)+.5).r; }
  void main(){ vec2 s = gl_FragCoord.xy/size*2.-1.; vec3 d = normalize(f+r*s.x+u*s.y); o = vec4(0.); float a = dot(d.xz,d.xz), b = dot(cam.xz,d.xz), c = dot(cam.xz,cam.xz)-R*R*.97, k = b*b-a*c; if (k < 0. || fill < .02) return; k = sqrt(k); float t0 = max(0.,(-b-k)/a), t1 = (-b+k)/a; if (t1 <= 0.) return;
    if (d.y < 0.) t1 = min(t1, -cam.y/d.y); if (t1 <= t0) return; float open = t0 > 0. ? smoothstep(-.02,.35,roof(cam.xz+d.xz*t0)-cam.y-d.y*t0) : step(cam.y,roof(cam.xz)); if (open <= 0.) return;
    float j = fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), dt = (t1-t0)/9.; vec3 sum = vec3(0.);
    for (int i = 0; i < 9; i++) { vec3 p = cam+d*(t0+(float(i)+j)*dt); float h = roof(p.xz)-p.y; if (h < 0.) break; vec3 c = patches(give(p.xz+SKYLIGHT.xz/SKYLIGHT.y*h)*.92, flatten); vec3 l = vec3(0.,.75,-.4)-p; sum += c*.36*exp(-h*.10) + warmth*.30/(1.+dot(l,l)*.55); }
    float g = .55+.45*vn(d.xy*5.+time*.05); o = vec4(sum*dt*.105*fill*g*open, 1.); }`);
  const add = World.program('', HEAD + `
  uniform sampler2D src; uniform vec2 size; out vec4 o; void main(){ vec2 u = gl_FragCoord.xy/size, e = 2.2/size; vec3 c = texture(src,u).rgb*2.; for (int i = 0; i < 8; i++) { float a = float(i)*.7854; c += texture(src,u+e*vec2(cos(a),sin(a))*(1.+float(i%2))).rgb; } o = vec4(c/10.,1.); }`);
  // Dark mist gathers behind the words, so they can be read when the cloth is at its brightest.
  const veil = World.program('', HEAD + `
  uniform vec4 box[16]; uniform float force[17], count, ratio; uniform vec2 size; out vec4 o;
  void main(){ vec2 p = gl_FragCoord.xy/size; p.x *= ratio; float k = 0., n = vn(p*4.+time*.03)*.6+vn(p*9.-time*.04)*.4; for (int i = 0; i < 16; i++) { if (float(i) >= count) break; vec4 b = box[i]; vec2 d = abs(p-b.xy)/(b.zw+vec2(.065,.06)); float l = pow(pow(d.x,4.)+pow(d.y,4.),.25)*(.67+.34*n); k = 1.-(1.-k)*(1.-force[i]*exp(-pow(l,4.5))); } o = vec4(vec3(.005,.019,.046), min(k,.98)); }`);
  const wavefield = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, wavefield); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, G, G, 0, gl.RED, gl.FLOAT, now); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  const form = World.target(320, 320), none = gl.createVertexArray(), lifted = new Float32Array(SLOTS), reaches = new Float32Array(SLOTS).fill(1.75); people.forEach((p, i) => { reaches[slotOf(i)] = p.reach; }); lifted.size = reaches.size = 1;
  // Smooth edges: draw into four samples per pixel, then hand the result to World.
  let fine = null, haze = null;
  function smooth(w, h) { if (fine?.w === w && fine.h === h) return; fine?.drop(); const fb = gl.createFramebuffer(), rb = [gl.RGBA16F, gl.DEPTH_COMPONENT24].map((k, i) => { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, k, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, i ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, b); return b; }); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; fine = { fb, w, h, ok, drop() { gl.deleteFramebuffer(fb); rb.forEach(b => gl.deleteRenderbuffer(b)); } }; }
  const boxes = new Float32Array(64), force = new Float32Array(17); boxes.size = 4; force.size = 1;   // 17, because World.set takes sixteen numbers for a matrix
  World.start({ step, glow: 0.075, cut: 0.62, expo: 1.0, }, s => {
    look(); if (!calm.matches) words();
    const out = gl.getParameter(gl.FRAMEBUFFER_BINDING), time = calm.matches ? 12 : s.t, strong = hand.on * (calm.matches ? 0 : 1), hill = clamp((-spot[2] - 6) / 6);
    const basis = { f: [-view[2], -view[6], -view[10]], r: [view[0], view[4], view[8]].map(v => v * slopes[0]), u: [view[1], view[5], view[9]].map(v => v * slopes[1]) };
    const common = p => p.use().set('cam', spot).set('time', time).set('fill', fill).set('flatten', flat).set('hand', [hand.x, hand.z, strong * (1 - hill), strong * hill]).set('under', clamp(low / REST)).set('warmth', [1.0, 0.50, 0.20].map(v => v * (1 + surge * 0.55))).set('vp', project);
    gl.bindVertexArray(none); lifted.set(lift);
    gl.disable(gl.DEPTH_TEST); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, wavefield); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, G, G, gl.RED, gl.FLOAT, now);
    World.into(form); common(shape).set('lift[0]', lifted).set('reach[0]', reaches).set('low', low).set('mean', gather).tex('field', wavefield, 0); World.quad();
    if (spot[2] > -7) { const w = s.w >> 1, h = s.h >> 1; if (haze?.w !== w || haze.h !== h) { haze?.drop(); haze = World.target(w, h); } World.into(haze); common(beams).set('f', basis.f).set('r', basis.r).set('u', basis.u).set('size', [w, h]).tex('form', form.tex, 0); World.quad(); }
    smooth(s.w, s.h); gl.bindFramebuffer(gl.FRAMEBUFFER, fine.ok ? fine.fb : out); gl.viewport(0, 0, s.w, s.h);
    common(back).set('f', basis.f).set('r', basis.r).set('u', basis.u).set('size', [s.w, s.h]); World.quad(); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    const fl = hypot(basis.f[0], basis.f[2]) || 1; common(land).set('mesh', [180, 150]).set('face', [basis.f[0] / fl, basis.f[2] / fl]); gl.drawArrays(gl.TRIANGLES, 0, 180 * 150 * 6);
    if (spot[2] > -40) {
      common(cloth).set('mesh', [432, 64]).tex('form', form.tex, 0); gl.drawArrays(gl.TRIANGLES, 0, 432 * 64 * 6);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE); common(crowd); const sl = hypot(basis.r[0], basis.r[2]); crowd.set('side', [basis.r[0] / sl, 0, basis.r[2] / sl]);
      people.map((p, i) => [hypot(p.x - spot[0], p.z - spot[2]), p, i]).sort((a, b) => b[0] - a[0]).forEach(([, p, i]) => { const a = lift[slotOf(i)]; crowd.set('who', [p.x, 0, p.z, p.tall]).set('pose', [max(a * p.reach + 0.02, p.tall * 0.4), clamp((a - 0.35) / 0.65), i]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); });
      gl.disable(gl.DEPTH_TEST); if (spot[2] > -7) { gl.blendFunc(gl.ONE, gl.ONE); add.use().set('size', [s.w, s.h]).tex('src', haze.tex, 0); World.quad(); }
    }
    if (fine.ok) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fine.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, out); gl.blitFramebuffer(0, 0, s.w, s.h, 0, 0, s.w, s.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, out); }
    let n = 0; const H = innerHeight, W = innerWidth; for (const e of inView) { const b = e.getBoundingClientRect(); if (n < 10 && b.height) { force[n] = e === headline.el ? (W < 700 ? 0.86 : 0.76) : e.matches('.ring > p, .lede') ? 0.985 : 0.945; boxes.set([(b.left + b.width / 2) / H, 1 - (b.top + b.height / 2) / H, b.width / 2 / H, max(0, b.height / 2 / H - (e === headline.el ? 0.03 : 0))], 4 * n++); } }
    if (place.pin) for (let i = 0; i < N && n < 16; i += 3) { const three = people.slice(i, i + 3).filter(p => p.show > 0.02); if (!three.length) continue; const l = max(-40, min(...three.map(p => p.sx - p.half))), r = min(W + 40, max(...three.map(p => p.sx + p.half))), t = min(...three.map(p => p.sy)), u = max(...three.map(p => p.sy + 26 * p.big)); force[n] = 0.955 * three[0].show; boxes.set([(l + r) / 2 / H, 1 - (t + u) / 2 / H, max(0, (r - l) / 2 / H - 0.02), max(0, (u - t) / 2 / H - 0.012)], 4 * n++); }
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); if (n) { common(veil).set('box[0]', boxes).set('force[0]', force).set('count', n).set('ratio', s.aspect).set('size', [s.w, s.h]); World.quad(); }
    gl.disable(gl.BLEND); gl.bindVertexArray(null);
  });
})();
