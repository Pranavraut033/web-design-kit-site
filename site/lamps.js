// The stage behind the home page and the gallery, the evening before opening night: fifteen jobs, fifteen lamps on one hanging cable,
// and the sheets that travel through their light. The gallery has no hero, switch or jobs, the home page has no groups: what is
// missing is null here. Loaded after site.js, whose names it uses: sheets, sections, bench, finderEl, bar, calm, arrange, bringSheet, landing. Plain WebGL2, no library. Without WebGL the cable is drawn flat (html.nolight). With reduced
// motion there is one still picture for each place on the page.
(() => {
  const $ = q => document.querySelector(q), root = document.documentElement, world = $('.world'), canvas = $('#world');
  const hero = $('.hero'), compare = $('.compare'), install = $('.install'), jobs = $('.jobs'), rig = $('.rig'), h1 = $('.title h1'), app = $('#app'), meet = $('.meet'), library = $('.library');
  const names = [...document.querySelectorAll('.rig li')], N = 15, FOLLOW = 15;   // FOLLOW: the sixteenth lamp, the one in the visitor's hand
  const mix = (a, b, k) => a + (b - a) * k, mix3 = (a, b, k) => a.map((v, i) => mix(v, b[i], k)), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = x => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));
  const near = (d, tau) => 1 - Math.exp(-d / tau);                    // the share of the way that is covered in d seconds
  const sag = u => (Math.cosh(1.6 * u) - 1) / (Math.cosh(1.6) - 1);   // a hanging cable: 0 in the middle, 1 at both ends
  const topOf = e => e.getBoundingClientRect().top + scrollY;
  // Asked for at once, because the page is laid out differently without it. A machine without a graphics chip gets none.
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  let dark = !gl || !gl.getExtension('EXT_color_buffer_float');       // no picture: the cable is a line, and the names are simply lit
  root.classList.toggle('nolight', dark);
  let W = innerWidth, H = innerHeight, small = W < 1000, clock = 0, lively = 0, paint = null;   // lively: when something last happened (ms); paint: draws the picture, once it is ready
  const wake = () => { lively = performance.now(); };

  // ---------- Big headings ride a wave, word by word ----------
  // The words stay one text for a screen reader. The headline has its spans in the template, so it does not wrap anew.
  const bent = ['.title h1', '.galleryhead', '#compare-h', '#meet-h', '#library-h', '#install-h', '.rig h3'].map($).filter(Boolean).map(h => {
    if (h !== h1) { h.classList.add('shade'); h.replaceChildren(...h.textContent.trim().split(/\s+/).flatMap((w, i) => [i ? ' ' : '', Object.assign(document.createElement('span'), { className: 'bend', textContent: w })])); }
    const words = [...h.querySelectorAll('.bend')];
    words.forEach((w, i) => w.style.setProperty('--late', i * 0.13 + 's'));
    return { h, words };
  });
  const bend = () => bent.forEach(({ h, words }) => {
    const size = parseFloat(getComputedStyle(h).fontSize), long = size * 6.2, high = size * 0.13;
    words.map(w => [w, w.offsetLeft + w.offsetWidth / 2, w.offsetTop]).forEach(([w, x, y]) => {
      const a = x / long * Math.PI * 2 + y / size * 0.55;
      w.style.transform = `translateY(${(high * Math.sin(a)).toFixed(1)}px) rotate(${(Math.atan(high * Math.cos(a) * 6.283 / long) * 57.3).toFixed(2)}deg)`;
    });
  });

  // ---------- The sheets: where they lie ----------
  // Mostly two beside each other, never level, both swinging together along a slow double sine. Now and then a large one has the
  // stage to itself, and a small one slips in as a third. `left` and `top` say where a sheet lies, `transform` only how it travels.
  // The shares of the stage they take, over and over. Any two but the large one (0.56) fit beside each other; the wings (0.34 and 0.28) leave room for a small one (0.27) between them, and for the wave.
  const WIDTHS = [0.46, 0.37, 0.34, 0.28, 0.27, 0.28, 0.34, 0.45, 0.56, 0.42, 0.35, 0.34, 0.28, 0.27, 0.28, 0.34, 0.47, 0.4], WINGS = [0.34, 0.28];
  const LEAST_PX = 332, LARGE_PX = 690, ONE_PX = 760, GAP_PX = 24, LEVEL_PX = 56, UNEVEN_PX = 80;   // no demo needs more than LEAST_PX; below ONE_PX there is one column; tops differ by LEVEL_PX or up to UNEVEN_PX more
  const box = $('.sheets'), spot = new Map(sheets.map((s, i) => [s, { i, x: 0, y: 0, w: 0, h: 0, top: 0, hold: 0, birth: 0, wait: 0 }])), live = new Set();
  spot.forEach((c, s) => { s.append(c.haze = Object.assign(document.createElement('i'), { className: 'haze' })); });
  const chance = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }, wave = y => 0.62 * Math.sin(y / 690) + 0.38 * Math.sin(y / 1117 + 1);
  let asked = false, kept = '', shown = [], marks = [], wideAll = 0, leftAll = 0;   // marks: where on the page each group begins. wideAll, leftAll: the box all sheets lie in
  // The sheet that has to stay where it is on the screen while others change: the one in use, or else the first whose top can be seen.
  function holding() {
    const on = shown.filter(s => live.has(s)), at = s => spot.get(s).top - scrollY;
    return on.find(s => s.contains(document.activeElement)) || on.find(s => s.matches(':hover')) || (topOf(box) > scrollY ? null : on.find(s => at(s) >= 0 && at(s) < H) || on.find(s => at(s) < 0 && at(s) + spot.get(s).h > 0));   // with the start of the gallery on the screen, the start stands still
  }
  function lay(changed) {
    asked = false; box.classList.add('laid'); box.style.height = '';
    const S = box.clientWidth, one = S < ONE_PX, flat = box.classList.contains('flat');
    const groups = flat ? [[box, sheets.filter(s => !s.hidden)]] : sections.filter(s => !s.hidden).map(s => { const g = s.querySelector('.grid'); return [g, [...g.children], s.querySelector('.label')]; });
    const first = !kept, was = changed || topOf(box) > scrollY + H * 0.5 ? null : holding(),   // coming from above nothing needs holding, and it would stop a smooth scroll
      wasTop = was && spot.get(was).top; shown = groups.flatMap(g => g[1]);
    const key = [S, flat, ...shown.map(s => spot.get(s).i)].join(), same = key === kept; kept = key;
    if (!same) shown.forEach((s, n) => { const c = spot.get(s), share = WIDTHS[n % WIDTHS.length]; c.fixed = false; c.large = !one && share > 0.5; c.little = !one && share === 0.27; c.outer = WINGS.includes(share);
      c.w = Math.round(one ? S < 520 ? S : S * (0.74 + 0.16 * chance(c.i)) : clamp(S * share, Math.min(LEAST_PX, (S - GAP_PX) / 2), LARGE_PX)); s.style.width = c.w + 'px'; s.classList.toggle('wide', c.w >= 440); });
    shown.forEach(s => { spot.get(s).h = s.offsetHeight; });
    const labels = groups.map(([g, , label]) => label ? [Math.min(S, label.offsetWidth), g.offsetTop - label.offsetTop] : [0, 0]);

    let put = [], end = 0, last = null, wing = null, step = LEVEL_PX; marks = [];   // put: what already lies there; end: the lowest edge so far; step: how far this one's top is from its neighbours'
    const under = (x, w) => put.reduce((m, p) => p.x < x + w + GAP_PX && p.x + p.w + GAP_PX > x ? Math.max(m, p.end) : m, -99);
    const unlevel = y => { put.forEach(p => { if (p.end > y && Math.abs(p.y - y) < step) y = p.y + step; }); return y; };
    const add = (x, w, y, h) => { put.push({ x, w, y, end: y + h }); if (put.length > 18) put.shift(); };   // those further back are long covered
    // On the left or on the right, as high as it can, and as far from the edge as the wave and the neighbour allow.
    function aside(right, w, low, gap, outer) {
      const y = unlevel(Math.max(low, under(right ? S - w : 0, w) + gap)), beside = put.filter(p => p.end + gap > y), room = S * (outer ? 0.05 : 0.1), swing = room * (0.5 + 0.5 * wave(y));
      return { y, right, x: right ? Math.min(S - w, Math.max(S - w - room + swing, ...beside.map(p => p.x + p.w + GAP_PX))) : Math.max(0, Math.min(swing, ...beside.map(p => p.x - GAP_PX - w))) };
    }
    const higher = (w, low, gap) => { const a = aside(false, w, low, gap), b = aside(true, w, low, gap); return a.y <= b.y ? a : b; };
    // A small one takes the highest gap anywhere and stands in the middle of it.
    function slip(w, low, gap) {
      let best; for (let x = 0; x <= S - w; x += 14) { const y = unlevel(Math.max(low, under(x, w) + gap)); if (!best || y < best.y - 1) best = { x, y }; }
      const beside = put.filter(p => p.end + gap > best.y), l = Math.max(0, ...beside.filter(p => p.x < best.x).map(p => p.x + p.w + GAP_PX)), r = Math.min(S, ...beside.filter(p => p.x > best.x).map(p => p.x - GAP_PX));
      return { y: best.y, x: clamp((l + r - w) / 2, l, Math.max(l, l + S * 0.12)) };
    }
    groups.forEach(([g, cards, label], n) => {
      let top = 0, low = 0;                              // the next group begins beside the end of the last one
      if (label) {
        const [w, h] = labels[n], at = one ? { x: 0, y: n ? end + 70 : 0 } : higher(w, n ? Math.max(last.top + 1, end - 260) : 0, n ? 60 : 0);
        marks.push(at.y); label.style.marginLeft = at.x + 'px'; add(at.x - 12, w + 24, at.y, h - 30); top = at.y + h; low = at.y + (one ? h : 12);
        if (last) last.g.style.height = at.y - last.top + 'px';
      }
      cards.forEach((s, m) => {
        const c = spot.get(s), gap = 26 + 22 * chance(c.i + 4); let at; step = LEVEL_PX + UNEVEN_PX * chance(c.i + 9);
        if (one) { const y = m ? end + 38 : Math.max(low, end); at = { y, x: (S - c.w) * (0.5 + 0.5 * wave(y)) }; }
        else if (c.fixed) at = { x: c.x, y: unlevel(Math.max(low, under(c.x, c.w) + gap)) };   // it has been seen: it keeps its place from left to right
        else if (c.large) { const x = (S - c.w) * (0.5 + 0.45 * wave(end)); at = { x, y: Math.max(low, end - 220, under(x, c.w) + gap) }; }
        else if (c.little) at = slip(c.w, low, gap);
        else if (c.outer) { at = aside(wing ? !wing.right : higher(c.w, low, gap).right, c.w, low, gap, true); wing = wing ? null : at; }   // one wing on each side
        else at = higher(c.w, low, gap);
        c.x = Math.round(at.x); c.y = Math.round(at.y - top);
        if (c.large) add(0, S, at.y, c.h * 0.35);        // nothing beside its upper half
        add(c.x, c.w, at.y, c.h); end = Math.max(end, at.y + c.h); c.top = at.y;
        s.style.left = c.x + 'px'; s.style.top = c.y + 'px';
      });
      last = { g, top };
    });
    if (last) last.g.style.height = Math.max(1, end - last.top) + 'px';
    const base = topOf(box); wideAll = S; leftAll = box.getBoundingClientRect().left; marks = marks.map(y => base + y); shown.forEach(s => { const c = spot.get(s); c.top = Math.round(base + c.top); });
    if (was && shown.includes(was) && spot.get(was).top !== wasTop) scrollBy({ top: spot.get(was).top - wasTop, behavior: 'instant' });
    travel(true);
    if (!same && changed && !first && !calm.matches) queueMicrotask(() => {   // after site.js has moved the page to them, new sheets curl in one after the other
      gust = 0; before = scrollY; shown.filter(s => { const c = spot.get(s); return c.top < scrollY + H && c.top + c.h > scrollY; }).forEach((s, n) => Object.assign(spot.get(s), { birth: clock || 0.001, wait: 0.35 * near(n, 2.2) }));
      travel(true); wake();
    });
  }
  const relay = () => { if (!asked) { asked = true; requestAnimationFrame(() => lay()); } };

  // ---------- How a thing goes by ----------
  // Out of the fog on a curve, turning to face you, flat and still while it can be used, then round and away.
  let before = scrollY, gust = 0, drawn = -1, pressed = false, hand = null;   // gust: how fast the page is being scrolled, smoothed. hand: where the mouse is, also inside a demo
  function sway(mid, h, side, across, hold, rest) {   // rest: the share of the middle of the screen in which it stays flat; a hand on it makes it flat anywhere
    const u = mid / H, whole = u < 0 ? 0.54 - 120 / H - h / H / 2 : 0.46 - h / H / 2;   // whole: up to here all of it is on the screen, under the bars
    const a = (1 - hold) * Math.max(0, Math.abs(u) - rest * Math.max(0.2, h / H / 2 - 0.16, whole)), e = Math.sign(u), bow = Math.sin(Math.min(1.6, a) * Math.PI * 0.62), sink = Math.exp(Math.min(1.1, a) * 2.2) - 1, slim = W < 640;
    return { a, x: side * across * (slim ? 0.1 : 0.2) * bow * bow, y: e * sink * 26, z: -sink * (slim ? 60 : 130), rx: -e * 16 * near(a, 0.5), ry: -side * (slim ? 12 : 38) * near(a, 0.385), rz: side * e * 5 * bow };
  }
  const pin = (e, q) => { e.style.transform = q.a || q.z ? `perspective(1300px) translate3d(${q.x.toFixed(2)}px, ${q.y.toFixed(2)}px, ${q.z.toFixed(2)}px) rotateX(${q.rx.toFixed(2)}deg) rotateY(${q.ry.toFixed(2)}deg) rotateZ(${q.rz.toFixed(2)}deg)` : 'none'; };
  function place(s, from) {
    const c = spot.get(s), S = wideAll, side = c.x + c.w / 2 < S / 2 ? -1 : 1, q = sway(c.top + c.h / 2 - from - H * 0.54, c.h, side, S, calm.matches ? 1 : c.hold, small ? 0.8 : 0.5);
    let seen = Math.exp(-((q.a * 1.45) ** 2));
    if (c.birth) {
      const n = Math.max(0, clock - c.birth - c.wait), k = Math.exp(-n * 4.2);
      if (k < 0.004) c.birth = 0;
      else { q.x += side * S * 0.3 * k * Math.cos(n * 3.1); q.y += 240 * k * Math.sin(n * 3.1 + 0.6); q.z -= 620 * k; q.ry += side * 60 * k; seen *= 1 - Math.exp(-n * 5); }
    }
    // It goes dark in the fog and only the last of it is see-through, so no lamp shines through its words.
    pin(s, q); c.haze.style.opacity = (1 - seen).toFixed(3); s.style.opacity = Math.min(1, seen / 0.4).toFixed(3); s.style.zIndex = 100 - Math.round(Math.min(1.5, q.a) * 60); s.style.pointerEvents = seen < 0.35 ? 'none' : '';
  }
  const slots = [...document.querySelectorAll('.compare .slot')];
  function travel(all, d = 0) {
    const from = scrollY, still = Math.abs(from - drawn) < 0.4; drawn = from;   // read once: after a style is written each reading costs the browser a new look at all of them
    if (all) live.forEach(s => { if (s.hidden || !shown.includes(s)) live.delete(s); });
    shown.forEach(s => {
      const c = spot.get(s), y = c.top - from, close = y < H * 1.5 && y + c.h > -H * 0.5, on = live.has(s);
      // Under the hand means where the sheet lies, not where it is drawn: coming flat it must not slip away from the hand.
      const want = +(close && (s.contains(document.activeElement) || !!hand && hand.y > y && hand.y < y + c.h && hand.x > leftAll + c.x && hand.x < leftAll + c.x + c.w));
      const turn = on ? pressed ? 0 : (want - c.hold) * near(d, 0.12) : want - c.hold;   // the sheet in use comes to lie flat, but not under a finger that is down
      const held = c.hold; c.hold = !pressed && Math.abs(want - held) < 0.01 ? want : held + turn;
      if (all || close && (!on || !still) || on && (!close || c.birth || c.hold !== held)) place(s, from);
      if (close !== on) { s.style.willChange = close ? 'transform, opacity' : ''; if (close) { live.add(s); c.fixed = true; } else live.delete(s); }
    });
    if (all) sheets.forEach(s => { if (!live.has(s)) s.style.willChange = ''; });
    if (!calm.matches && !still) slots.forEach(e => { const b = e.parentElement.offsetParent && e.parentElement.getBoundingClientRect();
      if (b && b.bottom > -300 && b.top < H + 300) pin(e, sway(b.bottom - e.offsetHeight / 2 - H * 0.54, e.offsetHeight, 1, 380, +e.contains(document.activeElement), 1)); });
  }

  // ---------- The row of groups ----------
  // The marker behind the chosen group is pulled across like a boat on a rope: the front goes first and the back follows.
  const pill = Object.assign(document.createElement('i'), { className: 'pill' }), goalOf = () => { const b = $('.tabs [aria-pressed="true"]'); return b ? [b.offsetLeft, b.offsetLeft + b.offsetWidth] : [0, 0]; };
  pill.setAttribute('aria-hidden', 'true'); $('.tabs .wrap')?.prepend(pill);
  let [left, right] = goalOf(), ends = [left, right], speedL = 0, speedR = 0;
  const drawPill = () => { pill.style.transform = `translateX(${left.toFixed(2)}px)`; pill.style.width = (right - left).toFixed(2) + 'px'; pill.classList.toggle('going', Math.abs(ends[0] - left) + Math.abs(ends[1] - right) > 12); };
  const setPill = jump => { ends = goalOf(); if (jump === true || calm.matches) { [left, right] = ends; speedL = speedR = 0; drawPill(); } };
  function stepPill(d) {
    const on = ends[0] + ends[1] > left + right, kl = on ? 190 : 420, kr = on ? 420 : 190;
    speedL += (kl * (ends[0] - left) - 1.7 * Math.sqrt(kl) * speedL) * d; speedR += (kr * (ends[1] - right) - 1.7 * Math.sqrt(kr) * speedR) * d; left += speedL * d; right += speedR * d;
  }
  drawPill();
  document.querySelectorAll('.tabs button:not(.move), .foot > *').forEach((b, i) => b.style.setProperty('--bob', (0.72 * Math.sin(i * 0.95) + 0.28 * Math.sin(i * 2.2)).toFixed(2)));
  const list = $('.rig ol');
  function follow() {
    finderEl?.classList.toggle('stuck', finderEl.getBoundingClientRect().top <= bar.offsetHeight + 30);
    if (!list) return;
    if (calm.matches || dark) { list.style.transform = list.style.opacity = ''; return; }
    // The names come down onto the cable when it is in place, so they never cross the lit card.
    const off = Math.max(0, jobs.getBoundingClientRect().top), v = ease(1 - off / (H * 0.3));
    list.style.transform = off ? `translateY(${(-off - 60 * (1 - v) ** 2).toFixed(1)}px)` : ''; list.style.opacity = v.toFixed(3);
  }

  // ---------- The lever: whose hand was it? ----------
  let theirs = false, turned = 0; const swing = Array.from({ length: 16 }, () => ({ x: 0, z: 0, vx: 0, vz: 0 }));
  const unlit = () => !!bench?.classList.contains('plain');
  if (bench) {
    ['pointerdown', 'keydown', 'focusin'].forEach(k => bench.addEventListener(k, () => { theirs = true; }, true));
    // Nobody touched it and it is out of reach now: the crew puts it back, so the rest of the page is seen with the kit.
    const putBack = () => { if (unlit() && !theirs && $('#lever').getBoundingClientRect().bottom <= 0) bench.querySelector('[data-side="1"]').click(); };
    new IntersectionObserver(putBack).observe($('#lever'));
    new MutationObserver(() => {
      root.classList.toggle('unlit', unlit()); turned = clock; wake();
      swing.forEach((s, i) => { s.vx += i % 2 ? 0.5 : -0.4; s.vz += 0.35 * Math.sin(i * 2.3); });   // the knock of the switch goes through the cable
      if (calm.matches) still();
      putBack();                                           // it may swing just after it has left the screen
    }).observe(bench, { attributeFilter: ['class'] });
  }

  // ---------- Where the camera stands, by place on the page ----------
  let shots = [], Y = {}, cues = [], mark = [0, 1, 0];   // cues: from which place on which lamps lead. mark: where on the stage Manbun will stand
  function measure() {
    W = root.clientWidth; H = world.clientHeight; small = W < 1000; painted = -1;
    // az: angle round the pieces. far: distance. up: eye height. sx, sy: slides the picture inside the frame. asm: 0 the pieces stand apart, 1 put together.
    // turn: how far they are turned. rigged: which cable the lamps hang on (0 hero, 1 jobs, 2 gallery). hero: 1 while the pieces hang between the words and the app. meet: 1 while the lamps point at Manbun's place.
    shots = (hero ? homeShots() : [
      { y: 0, az: -0.16, far: small ? 12 : 12.5, up: 1.9, sx: small ? 0.1 : 0.3, sy: small ? -0.2 : -0.16, asm: 1, turn: -0.3, rigged: 2 },
      { y: H * 1.6, az: -0.1, far: small ? 12.2 : 13, up: 1.95, sx: small ? 0.08 : 0.27, sy: small ? -0.19 : -0.15, asm: 1, turn: -0.24, rigged: 2 },
    ]).map(s => ({ hero: 0, meet: 0, ...s })).sort((a, b) => a.y - b.y);
    if (meet) { const s = shots.find(s => s.meet), b = $('#manbun').getBoundingClientRect(); mark = view(s).at(b.left + b.width / 2, b.top + scrollY + b.height * 0.55 - s.y, s.far - 0.8); }
    compose(); hang(); bend(); if (dark) cord();
    names.forEach((li, i) => {
      const c = cable(i, 1); li.style.fontSize = (small ? clamp(W / 27, 13, 20) : clamp(W / 1280 * mix(15.5, 21, Math.abs(c.u) ** 1.6), 13, 30)).toFixed(1) + 'px';
      li.style.transform = `translate(${c.x.toFixed(1)}px, ${(c.y + (small ? -22 : -26)).toFixed(1)}px) translate(-50%, -100%) rotate(${c.a.toFixed(3)}rad)`;
    });
  }
  function homeShots() {
    const middle = e => topOf(e) + e.offsetHeight / 2 - H / 2;
    Y = { bench: topOf(bench), open: topOf($('.open-stage')), slot: topOf(compare) + compare.offsetHeight * 0.5, meet: middle($('#manbun')), lib: topOf(library), inst: topOf(install), jobs: topOf(jobs), end: topOf(jobs) + jobs.offsetHeight };
    cues = [[Y.meet - H * 0.55, [0, 3, 8, 9, 14]], [Y.lib - H * 0.5, [1, 5, 7, 10, 12, 2]], [Y.inst - H * 0.6, [4, 6, 8, 11, 13, 14]]];
    const side = small ? 14 : 9.4, low = small ? -0.53 : -0.22;
    return [...small ? [
      { y: 0, az: 0, far: 12.5, up: 1.7, sx: 0, sy: -0.55, asm: 0, turn: 0, rigged: 0, hero: 1 },
      { y: Math.max(200, Y.bench - H * 0.78), az: 0.16, far: 12, up: 1.6, sx: -0.12, sy: -0.06, asm: 0, turn: 0.2, rigged: 0, hero: 0.6 },
      { y: Y.open - H * 0.4, az: -0.14, far: 17, up: 1.7, sx: -0.04, sy: -0.12, asm: 0, turn: 0.3, rigged: 0 },
    ] : [
      { y: 0, az: 0, far: 9.6, up: 1.75, sx: 0.13, sy: -0.2, asm: 0, turn: 0, rigged: 0, hero: 1 },
      { y: Y.open - H * 0.12, az: -0.42, far: 8.1, up: 1.35, sx: 0, sy: -0.12, asm: 0, turn: -0.25, rigged: 0 },
    ],
      { y: Y.slot - H * 0.5, az: 0.62, far: 10.5, up: 2.2, sx: -0.1, sy: 0.2, asm: 0, turn: 0.4, rigged: 0.1 },
      { y: Y.meet, az: -0.1, far: small ? 13 : 9.8, up: 1.5, sx: small ? 0 : 0.36, sy: small ? -0.2 : -0.3, asm: 0, turn: 0, rigged: 0.25, meet: 1 },
      { y: Y.lib + H * 0.2, az: 0.5, far: small ? 13 : 12, up: 2.4, sx: small ? 0 : -0.3, sy: 0.05, asm: 0, turn: 0.4, rigged: 0.4 },
      { y: Y.inst - H * (small ? 0.6 : 0.22), az: -0.34, far: small ? 12 : 10.4, up: 1.5, sx: small ? -0.1 : 0.62, sy: small ? 0 : -0.2, asm: 0.06, turn: 0.5, rigged: 0.6 },
      { y: Y.jobs - H * 0.32, az: -0.12, far: small ? 13 : 9.2, up: 1.55, sx: 0.04, sy: small ? -0.4 : -0.22, asm: 1, turn: 0.5, rigged: 0.8 },
      { y: Y.jobs - 4, az: 0, far: side, up: 1.6, sx: 0, sy: low, asm: 1, turn: 0.42, rigged: 1 },
      { y: Y.end - H, az: 0, far: side, up: 1.6, sx: 0, sy: low, asm: 1, turn: -0.4, rigged: 1 },
      { y: root.scrollHeight - H, az: 0.24, far: small ? 12 : 12.5, up: 1.9, sx: small ? 0 : -0.3, sy: small ? 0.1 : -0.1, asm: 1, turn: 0.5, rigged: 2 },
    ];
  }
  const FOV = () => small ? 0.72 : 0.6;
  function shot(y) {
    let i = 0; while (i < shots.length - 2 && y > shots[i + 1].y) i++;
    const a = shots[i], b = shots[i + 1], k = ease((y - a.y) / Math.max(1, b.y - a.y)), o = {};
    for (const q in a) o[q] = mix(a[q], b[q], k);
    if (y > b.y) { const q = (y - b.y) / H; o.az += 0.05 * Math.sin(q * 0.16); o.turn += 0.06 * Math.sin(q * 0.16); o.far += 0.25 * Math.sin(q * 0.11); }   // behind the cards of the gallery it hardly stirs: they are what people came for
    return o;
  }
  // From the page to the stage (at: a point d away behind a pixel) and back (to).
  function view(o, drift = 0) {
    const az = o.az + drift, eye = [Math.sin(az) * o.far, o.up, Math.cos(az) * o.far], fwd = [-Math.sin(az), 0, -Math.cos(az)], right = [Math.cos(az), 0, -Math.sin(az)], T = Math.tan(FOV() / 2), asp = W / H;
    return { eye, fwd, right, T, asp,
      at: (px, py, d) => { const x = (px / W * 2 - 1 - o.sx) * d * T * asp, y = (1 - py / H * 2 - o.sy) * d * T; return [eye[0] + right[0] * x + fwd[0] * d, eye[1] + y, eye[2] + right[2] * x + fwd[2] * d]; },
      to: p => { const q = p.map((v, i) => v - eye[i]), d = q[0] * fwd[0] + q[2] * fwd[2]; return [((q[0] * right[0] + q[2] * right[2]) / (d * T * asp) + o.sx + 1) / 2 * W, (1 - q[1] / (d * T) - o.sy) / 2 * H]; } };
  }
  // The first picture: the pieces hang in the gap between the words and the app, one below the other along a sine, each one whole. Measured on the page, so it fits any width.
  const HERO = [], WIDE = [3.5, 2.2, 2, 1, 3, 2.1], TALL = [2.4, 0.8, 0.98, 1, 0.56, 1.3];
  function compose() {
    if (!hero) return;
    const v = view(shots[0]), rect = e => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, y: b.top + scrollY, b: b.bottom + scrollY }; }, words = rect($('.lede')), top = rect(h1).y, sw = rect($('.throw'));
    const one = (i, x, y, w, d, turn) => { const s = w / W * 2 * d * v.T * v.asp / WIDE[i], p = v.at(x, y, d); p[1] = Math.max(p[1], TALL[i] * s / 2 + 0.03); HERO[i] = [p, turn, s]; };   // never sunk into the boards
    if (small) {
      const x = W - Math.min(74, W * 0.19);
      one(5, x, top + 12, W * 0.27, 11.6, [-0.3, -0.05, 0.06]); one(2, x + 6, top + 142, W * 0.2, 11, [-0.2, -0.1, -0.1]); one(0, W * 0.5, sw.y + 60, W * 0.66, 13.4, [0.1, -0.12, 0.03]);
      one(1, W * 0.8, sw.y - 4, W * 0.3, 11.2, [0.2, -0.1, -0.06]); one(4, W * 0.24, sw.b - 6, W * 0.4, 11, [0.1, -0.1, 0.08]); return;
    }
    const l = words.r, r = rect(bench).l, g = r - l, x = l + g * 0.5, y = words.y, cy = y - parseFloat(getComputedStyle(h1).fontSize) * 0.98;
    const past = Math.max(0, ...bent[0].words.map(rect).filter(q => q.b > cy - g * 0.13 && q.y < cy + g * 0.13).map(q => q.r)), pw = Math.min(g * 0.54, Math.max(g * 0.36, r - past - 34));   // the panel keeps clear of the line beside it
    one(5, r - 12 - pw / 2, cy, pw, 9.3, [-0.22, -0.02, 0.05]); one(0, x + g * 0.04, y + H * 0.155, g * 0.86, 10.8, [0.24, -0.1, -0.035]); one(2, x - g * 0.12, y + H * 0.06, g * 0.54, 8.9, [0.24, -0.14, 0.1]);
    one(4, x + g * 0.05, y + H * 0.185, g * 0.72, 8.7, [0.12, -0.12, -0.07]); one(1, x - g * 0.03, Math.min(H - 84, y + H * 0.31), g * 0.66, 8.3, [0.2, -0.12, 0.05]);
  }
  // The cable is worked out in screen pixels for each place, then hung in the space at that point. So a name and its lamp share one curve.
  const rows = () => small ? [5, 5, 5] : [15];
  function curve(r, u, k) {   // k: 0 hero, 1 the jobs, 2 the gallery
    const s = sag(u);
    if (k === 1) { const v = u * (0.84 + 0.16 * u * u); return small ? { x: W * (0.5 + 0.405 * u), y: (H < 500 ? 118 : 104) + r * H * 0.165 + 20 * (1 - s), d: mix(12.6 - r * 0.3, 9.6, s) } : { x: W * (0.5 + 0.455 * v), y: H * 0.165 + H * 0.1 * (1 - s), d: mix(12, 6.6, s ** 0.8) }; }
    if (k === 2) return { x: W * (0.5 + 0.62 * u + (small ? (r - 1) * 0.08 : 0)), y: H * ((hero ? 0.1 : 0.055) + 0.05 * r + (hero ? 0.12 : 0.035) * (1 - s)), d: mix(15, 11, s) };   // at the top of the gallery they hang above the heading
    return small ? { x: W * (0.5 + (0.5 + r * 0.06) * u), y: 53 + r * 17 + 14 * (1 - s), d: mix(17 - r * 1.2, 10, s) } : { x: W * (0.5 + 0.55 * u), y: 47 + H * 0.034 * (1 - s), d: mix(12.6, 5.2, s ** 0.8) };
  }
  const seat = i => { const R = rows(); let r = 0; while (i >= R[r]) i -= R[r++]; return [r, i / (R[r] - 1) * 2 - 1]; };
  const cable = (i, k) => { const [r, u] = seat(i), p = curve(r, u, k), q = curve(r, u + 0.01, k); return { ...p, u, a: Math.atan2(q.y - p.y, q.x - p.x) }; };
  const CUTS = 28; let hung = [];
  function hang() { const eyes = [0, 1, 2].map(k => view(shots.find(s => s.rigged === k) || shots[0])); hung = [0, 1, 2].map(k => rows().map((_, r) => Array.from({ length: CUTS + 1 }, (_, j) => { const p = curve(r, j / CUTS * 2 - 1, k); return eyes[k].at(p.x, p.y, p.d); }))); }
  function along(r, u, k) { const f = clamp((u + 1) / 2) * CUTS, j = Math.min(CUTS - 1, f | 0), a = k | 0, q = k - a, p = s => mix3(hung[s][r][j], hung[s][r][j + 1], f - j); return q ? mix3(p(a), p(a + 1), q) : p(a); }
  function cord() {
    if (!rig) return;
    rig.querySelector('.cable')?.remove();
    const d = rows().map((_, r) => Array.from({ length: 41 }, (_, j) => { const p = curve(r, j / 20 - 1, 1); return `${j ? 'L' : 'M'}${p.x.toFixed(1)} ${(p.y - 14).toFixed(1)}`; }).join('')).join('');
    rig.insertAdjacentHTML('afterbegin', `<svg class="cable" aria-hidden="true"><path d="${d}"/></svg>`);
  }

  // ---------- Fifteen lamps ----------
  // gel: the colour in the frame. aim: where on the pieces. power: how hard. Warm from the left, cool from the right, gold last.
  const LAMPS = [['#fff0dc', [-0.9, 1.6, 0.4], 1.0], ['#ffd08a', [-1.6, 0.7, 0.6], 0.9], ['#ff9a6b', [0.2, 2.0, -0.4], 0.95], ['#ffe2bd', [-2.4, 0.2, 1.4], 0.7], ['#ffb347', [-0.7, 2.4, -0.3], 1.1],
    ['#7db4ff', [0.5, 1.2, -0.5], 1.4], ['#e8f2ff', [-0.2, 0.9, 0.2], 1.0], ['#ff8a4a', [1.0, 2.2, -0.2], 1.2], ['#ffc48c', [0.3, 0.4, 1.0], 1.0], ['#fff6ea', [-1.2, 1.2, 0.2], 0.9],
    ['#6fc3ff', [1.5, 1.6, -0.4], 1.3], ['#9fe0d6', [2.6, 0.3, 1.0], 0.7], ['#4d8dff', [0.8, 0.8, 0.4], 1.5], ['#dbe9ff', [-0.4, 1.7, 0.4], 0.9], ['#ffcf5c', [0.6, 1.4, 0.5], 1.3]]
    .map(([gel, aim, power]) => ({ gel: [1, 3, 5].map(i => (parseInt(gel.slice(i, i + 2), 16) / 255) ** 3.1), aim, power }));
  names.forEach((li, i) => li.style.setProperty('--gel', `rgb(${LAMPS[i].gel.map(v => Math.round(v ** 0.45 * 255)).join(' ')} / 0.9)`));
  const ORDER = [7, 5, 0, 12, 14, 8, 2, 10, 4, 1, 13, 6, 3, 9, 11], heat = new Float32Array(16), goal = new Float32Array(16);   // ORDER: who switches on first
  const pointer = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, inside: false }, trail = new Float32Array(64);   // trail: the last half second of gust; lamps further along hear of it later
  let grey = 1, knob = 1, screen = [], tail = 0;         // grey: the work light. knob: the toggle among the pieces. screen: where each lamp is on the screen
  function goals() {
    const p = (scrollY - Y.jobs) / Math.max(1, Y.end - H - Y.jobs), dull = unlit(), onCable = scrollY > Y.jobs - H * 0.3 && scrollY <= Y.end - H * 0.35;
    const group = scrollY < H * 0.3 ? 0 : marks.filter(y => y < scrollY + H * 0.5).length, cue = scrollY > Y.jobs ? null : cues.findLast(([y]) => scrollY > y)?.[1];   // each group and each part of the home page has lamps that lead
    for (let i = 0; i < N; i++) {
      if (onCable) goal[i] = dull ? +(i === 0 && p > 0) : +(calm.matches || p * (N + 1.6) > i + 0.15);   // the generic way: one person does it all
      else goal[i] = ((cue ? !cue.includes(i) : group && (i + group) % 3) ? 0.55 : 1) * (!dull && (calm.matches || clock - turned > (theirs ? 1 : 0.45) * (0.12 + 0.115 * ORDER.indexOf(i))));
      names[i]?.classList.toggle('lit', dark || onCable && !!goal[i]);
    }
    goal[FOLLOW] = +!dull; if (!paint) goal.fill(0);     // they warm up in front of the visitor
  }
  function step(d) {
    clock += d;
    gust += (clamp((scrollY - before) / frameTime, -2600, 2600) - gust) * near(d, 0.07); tail = (tail + 1) & 63; trail[tail] = gust;   // a wheel comes in jumps, a hand does not
    const k = near(d, 0.18), { x, y } = pointer; pointer.x += (pointer.tx - x) * k; pointer.y += (pointer.ty - y) * k; pointer.vx = (pointer.x - x) / d; pointer.vy = (pointer.y - y) / d;
    stepPill(d); if (!paint) return;
    for (let i = 0; i < 16; i++) {
      heat[i] += (goal[i] - heat[i]) * near(d, goal[i] > heat[i] ? 0.34 : 0.62);
      const s = swing[i], w = 2.3 + 0.37 * Math.sin(i * 5.1), push = trail[(tail - Math.round(i * 2.4) + 64) & 63] * (hero ? 0.00022 : 0.00006), q = screen[i];
      const ax = -w * w * s.x - 0.62 * s.vx + 0.05 * Math.sin(clock * 0.83 + i), az = -w * w * s.z - 0.62 * s.vz + push + 0.06 * Math.sin(clock * 0.61 + i * 1.7);
      if (q && pointer.inside) { const by = Math.exp(-(((pointer.tx + 1) / 2 * W - q[0]) ** 2 + ((1 - pointer.ty) / 2 * H - q[1]) ** 2) / 2600); s.vx += pointer.vx * by * d * 16; s.vz += pointer.vy * by * d * 16; }
      s.vx = clamp(s.vx + ax * d, -1.6, 1.6); s.vz = clamp(s.vz + az * d, -1.6, 1.6); s.x += s.vx * d; s.z += s.vz * d;
    }
    grey += (unlit() - grey) * near(d, unlit() ? 0.1 : 0.7); knob += ((unlit() ? -1 : 1) - knob) * near(d, 0.16);
  }

  // ---------- The clock ----------
  // The browser stops calling frame() in a hidden tab, so nothing is drawn there.
  const STEP = 1 / 120, FULL_MS = 14, IDLE_MS = 30, REST_MS = 2000;   // full rate is about 60 pictures a second, also on a faster screen; half of that once nothing has moved for REST_MS
  let last = 0, rest = 0, frameTime = STEP, pictured = 0, painted = -1, share = 1, slow = 0, count = -30, frozen = false, ticking = false;
  let sum = 0, was = 0, good = 1, vain = 0, moot = false, again = true, crawl = 0;   // was: how long 50 frames took before the last step that helped, at the size `good`. vain: steps since then. moot: the screen or the processor sets the pace
  // Fifty frames have been watched. A coarser picture must make them shorter, or it is taken back: a screen of 30 pictures a second looks slow too.
  function judge() {
    if (slow <= 14) was = vain = 0;
    else if (was && sum > was * 0.92 && ++vain > 1) { share = good; moot = true; painted = -1; frozen = sum > 50 * 42; }   // painted: a frozen picture is drawn once more, in its size
    else { if (!was || sum <= was * 0.92) { was = sum; good = share; vain = 0; } if (share > 0.5) share *= 0.8; else frozen = true; }
  }
  function frame(now) {
    if (calm.matches) { ticking = false; settle(); return; }   // here too: Chrome does not always send the change event
    const gap = now - last; last = now; frameTime = clamp(gap / 1000, 0.001, 0.05); rest += frameTime; goals();
    while (rest >= STEP) { rest -= STEP; step(STEP); }
    before = scrollY; travel(false, frameTime); follow();
    if (paint) { crawl = gap < 200 ? 0 : crawl + 1; if (crawl > 5) goDark(); }   // far too slow for any size
    if (Math.abs(speedL) + Math.abs(speedR) + Math.abs(ends[0] - left) + Math.abs(ends[1] - right) > 0.05) drawPill();
    if (paint && !document.querySelector('dialog:modal') && getComputedStyle(world).visibility === 'visible') {   // an example shown big, or lights out, covers all of it
      const warming = heat.some((h, i) => Math.abs(h - goal[i]) > 0.02), idle = now - lively > REST_MS && !warming;
      if (now - pictured > (idle ? IDLE_MS : FULL_MS) - 1 && (!frozen || warming || scrollY !== painted)) { pictured = now; painted = scrollY; paint(); }
      // A slower machine gets a coarser picture, not a slower page. When even that is too much, the picture moves only with the page and the lever.
      if (now - lively > REST_MS && again && (share < 1 || frozen)) { again = frozen = moot = false; share = 1; was = vain = 0; }   // it may have been a passing load: one more try, after a rest
      if (idle || frozen || moot) slow = count = sum = 0;
      else if (gap < 200 && ++count > 0) { sum += gap; slow += gap > 24; if (count >= 50) { judge(); slow = count = sum = 0; } }
    }
    requestAnimationFrame(frame);
  }
  // Reduced motion: no clock. One finished picture after everything that changes the place or the light.
  let due = false;
  const still = () => { if (!due) { due = true; requestAnimationFrame(() => { due = false; goals(); heat.set(goal); grey = +unlit(); knob = unlit() ? -1 : 1; follow(); paint?.(); }); } };

  // ---------- Start ----------
  addEventListener('pointermove', e => { pointer.tx = e.clientX / W * 2 - 1; pointer.ty = 1 - e.clientY / H * 2; pointer.inside = true; }, { passive: true });
  const reach = e => { hand = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null; if (!e.buttons) pressed = false; };
  ['pointermove', 'pointerover'].forEach(t => addEventListener(t, reach, { passive: true }));
  root.addEventListener('pointerleave', () => { hand = null; });
  const LETS_GO = ['pointerup', 'pointercancel', 'dragend'], letGo = () => { pressed = false; };
  // What happens inside a demo stays in its frame, so each frame tells of the hand too.
  frames.forEach(f => f.addEventListener('load', () => {
    const inner = f.contentWindow;
    inner.addEventListener('pointerdown', () => { pressed = true; }, true); LETS_GO.forEach(t => inner.addEventListener(t, letGo, true));
    inner.addEventListener('pointermove', e => { const b = f.getBoundingClientRect(); reach({ pointerType: e.pointerType, buttons: e.buttons, clientX: b.left + e.clientX, clientY: b.top + e.clientY }); }, { passive: true, capture: true });
  }));
  addEventListener('pointerdown', e => {
    pressed = true;
    screen.forEach((q, i) => { const by = Math.exp(-((e.clientX - q[0]) ** 2 + (e.clientY - q[1]) ** 2) / 5000); swing[i].vx += 1.4 * by * (e.clientX < q[0] ? -1 : 1); swing[i].vz += 1.4 * by; });
  }, { passive: true, capture: true });
  LETS_GO.forEach(t => addEventListener(t, letGo, true));
  ['scroll', 'wheel', 'pointermove', 'pointerdown', 'keydown', 'resize'].forEach(t => addEventListener(t, wake, { passive: true, capture: true }));
  measure(); lay(true); follow();
  arrange = () => { lay(true); setPill(); if (calm.matches) still(); };
  { const e = landing(); if (e) e.matches('.sheet') ? bringSheet(e) : e.scrollIntoView({ behavior: 'instant' }); }   // site.js went there before this layout stood
  { const size = new ResizeObserver(relay); [...sheets, document.body].forEach(e => size.observe(e)); }
  { const size = new ResizeObserver(() => requestAnimationFrame(() => { measure(); if (calm.matches) still(); })); [hero, compare, meet, library, install, world].forEach(e => e && size.observe(e)); }
  addEventListener('resize', () => setPill(true));
  document.fonts.ready.then(() => { measure(); setPill(true); relay(); });
  function go() {
    if (calm.matches) still(); else if (!ticking) { ticking = true; requestAnimationFrame(now => { last = lively = now; frame(now); }); }
  }
  addEventListener('scroll', go, { passive: true }); go();
  function settle() {                                    // the lamps stay as they are, only the moving begins or ends
    spot.forEach(c => { c.birth = 0; }); if (calm.matches) slots.forEach(e => { e.style.transform = ''; });
    turned = clock - 9; drawn = -1; travel(true); setPill(true); go();
  }
  calm.addEventListener('change', settle);
  // The picture is lost, or could not be made: the page goes on without it, and what is on the screen stays there.
  function goDark() {
    const e = document.elementFromPoint(W / 2, H / 2), y = e?.getBoundingClientRect().top;
    dark = true; paint = null; root.classList.add('nolight'); measure(); lay(); follow(); goals();
    if (e) scrollBy({ top: e.getBoundingClientRect().top - y, behavior: 'instant' });
  }
  canvas.addEventListener('webglcontextlost', () => { if (!dark) goDark(); });
  // After the first paint, so the words and buttons do not wait for it. It fades in over a ground of the same darkness.
  if (!dark) requestAnimationFrame(() => setTimeout(() => light().then(draw => {
    if (dark) return;
    paint = draw; turned = clock; wake(); if (calm.matches) { goals(); heat.set(goal); grey = +unlit(); }
    paint(); world.classList.add('on');
  }).catch(e => { console.error(e); if (!dark) goDark(); })));

  // ---------- The picture ----------
  // light() builds everything the picture needs, in pieces so the page stays free, and gives back the function that draws one picture.
  async function light() {
    const pause = () => new Promise(r => setTimeout(r)), made = [];
    const QUAD = `#version 300 es
      void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
    // Handed over without waiting for the result; `ready` below asks for that. mat: a 4x4 matrix. set: a number, a vector, or a list (name ends in [0], v.size numbers each). whole: an integer.
    function program(vs, fs) {
      const p = gl.createProgram(), parts = [[gl.VERTEX_SHADER, vs || QUAD], [gl.FRAGMENT_SHADER, fs]].map(([k, src]) => { const s = gl.createShader(k); gl.shaderSource(s, src.trim()); gl.compileShader(s); gl.attachShader(p, s); return s; });
      gl.linkProgram(p); made.push({ p, parts });
      const found = {}, at = name => found[name] ??= gl.getUniformLocation(p, name);
      return { p, use() { gl.useProgram(p); return this; }, mat(name, v) { gl.uniformMatrix4fv(at(name), false, v); return this; }, whole(name, v) { gl.uniform1i(at(name), v); return this; },
        set(name, v) { const list = name.endsWith('[0]'); if (typeof v === 'number') gl.uniform1f(at(name), v); else gl[`uniform${list ? v.size : v.length}fv`](at(name), v); return this; },
        tex(name, t, unit) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(at(name), unit); return this; } };
    }
    function target(w, h, depth) {
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      let rb; if (depth) { rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); }
      return { tex, fb, w, h, drop() { gl.deleteTexture(tex); gl.deleteFramebuffer(fb); if (rb) gl.deleteRenderbuffer(rb); } };
    }
    const into = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null); gl.viewport(0, 0, t ? t.w : canvas.width, t ? t.h : canvas.height); }, quad = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
    // Column-major 4x4 matrices.
    const M = {
      mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; },
      lens(fov, aspect, near, far) { const f = 1 / Math.tan(fov / 2), n = 1 / (near - far); return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * n, -1, 0, 0, 2 * far * near * n, 0]); },
      look(e, c, u = [0, 1, 0]) { const s = (a, b) => a.map((v, i) => v - b[i]), x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], n = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
        const z = n(s(e, c)), r = n(x(u, z)), y = x(z, r); return new Float32Array([r[0], y[0], z[0], 0, r[1], y[1], z[1], 0, r[2], y[2], z[2], 0, -d(r, e), -d(y, e), -d(z, e), 1]); }
    };

    const HEAD = `#version 300 es
      precision highp float; precision highp int; precision highp sampler2DShadow; precision highp sampler3D;
      layout(std140) uniform Lights { mat4 Lm[16]; vec4 Lp[16]; vec4 Ld[16]; vec4 Lc[16]; vec4 eye, fwd, side, lens, mood; };   // mood: grey work light, how many lamps burn, time, haze
      `, BODY = `layout(std140) uniform Bodies { mat4 Pm[48]; };
      `, LIGHT = `uniform sampler2DShadow atlas; uniform sampler3D air;
      float seen(int i, vec3 p){ vec4 q = Lm[i]*vec4(p,1.); return texture(atlas, q.xyz/q.w); }
      float seenSoft(int i, vec3 p, float r){ vec4 q = Lm[i]*vec4(p,1.); vec3 c = q.xyz/q.w; float s = 0.; for(int k=0;k<8;k++){ float a = float(k)*2.4+.6;
        s += texture(atlas, c + vec3(cos(a),sin(a),0.)*sqrt(float(k)+.5)*r); } return s/8.; }
      float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5453); }
      // Satin paint, brass or cloth under up to sixteen lamps.
      vec3 lit(vec3 p, vec3 n, vec3 v, vec3 alb, float rough, float metal, float cloth, bool soft){
        vec3 f0 = mix(vec3(.045), alb, metal), sum = vec3(0.); float a2 = rough*rough; a2 *= a2; float nv = max(dot(n,v), .04);
        for(int i=0;i<16;i++){ vec3 c = Lc[i].rgb; if(c.r+c.g+c.b < .004) continue; vec3 L = Lp[i].xyz - p; float d2 = dot(L,L); L *= inversesqrt(d2); float on = smoothstep(Lp[i].w, Ld[i].w, dot(-L, Ld[i].xyz));
          if(on <= 0.) continue;
          float nl = dot(n,L), wrap = cloth > 0. ? max(0., nl*.7+.3) : max(nl, 0.); if(wrap <= 0.) continue;
          float s = soft ? seenSoft(i, p + n*.03, .0011) : seen(i, p + n*.03); if(s <= 0.) continue;
          vec3 h = normalize(L+v); float nh = max(dot(n,h),0.), vh = max(dot(v,h),0.), q = nh*nh*(a2-1.)+1., D = a2/(3.1416*q*q), G = .5/mix(2.*max(nl,.02)*nv, max(nl,.02)+nv, a2>0.?rough*rough:0.);
            vec3 F = f0+(1.-f0)*pow(1.-vh,5.);
          sum += c*on*s*exp(-sqrt(d2)*.05)/d2*(alb*(1.-metal)*wrap*.318*(1.-F) + min(D*G*max(nl,0.),12.)*F*(1.-cloth) + cloth*alb*pow(1.-nv,3.)*wrap*.9); }
        return sum; }
      // One work light on the ceiling: no colour, no side, no shadow.
      vec3 dull(vec3 alb, vec3 n, vec3 v){ return vec3(dot(alb, vec3(.3,.59,.11)))*(.62+.22*n.y+.2*max(dot(n,v),0.))*mood.x; }
      // What the paint mirrors: the blue house above, the warm bar of lamps, the dark boards.
      vec3 room(vec3 r){ float up = r.y;
        return mix(vec3(.012,.01,.01), vec3(.03,.06,.12), smoothstep(-.2,.7,up))*(.4+.6*mood.y) + vec3(1.,.72,.42)*mood.y*.55*exp(-pow((up-.42-.12*r.x*r.x)/.09,2.)) + vec3(.35,.4,.45)*mood.x*smoothstep(.1,.9,up)*.4; }
      `;
    const depthOnly = program(HEAD + BODY + `layout(location=0) in vec3 p; layout(location=2) in vec3 k; uniform int base; uniform mat4 cam; void main(){ gl_Position = cam*(Pm[int(k.x)+base+gl_InstanceID]*vec4(p,1.)); }`, `#version 300 es
      precision lowp float; void main(){}`);
    const solid = program(HEAD + BODY + `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 k; uniform int base; uniform mat4 cam; out vec3 P, Nn, Q; flat out int C;
      void main(){ mat4 m = Pm[int(k.x)+base+gl_InstanceID]; vec4 w = m*vec4(p,1.); P = w.xyz; Q = p; Nn = mat3(m)*n; C = int(k.y); gl_Position = cam*w; }`,
      HEAD + LIGHT + `in vec3 P, Nn, Q; flat in int C; out vec4 o; uniform vec3 paint[7]; uniform vec2 skin[7];
      void main(){ vec3 n = normalize(Nn), v = normalize(eye.xyz-P); float z = dot(P-eye.xyz, fwd.xyz); if(dot(n,v) < 0. && C == 5) n = -n; vec3 alb = paint[C]; float rough = skin[C].x, metal = skin[C].y;
        float smear = texture(air, Q*vec3(.9,.5,.9)).r, grain = texture(air, Q*6.3).r; rough *= .88+.24*smear; alb *= .95+.07*grain; n = normalize(n + (vec3(grain, smear, texture(air, Q*5.1+.3).r)-.5)*.012);
        vec3 c = lit(P, n, v, alb, rough, metal, 0., true), r = reflect(-v,n), f0 = mix(vec3(.045), alb, metal); float f = pow(1.-max(dot(n,v),0.),5.);
        c += room(r)*(f0+(1.-f0)*f*.5*(1.-rough)); c += alb*(1.-metal)*(vec3(.022,.034,.055)*(.6+.4*n.y) + vec3(.05,.03,.015)*max(-n.y,0.) + vec3(.2,.17,.14)*max(dot(n,v),0.))*mood.y; c += dull(alb, n, v);
        if(C >= 4) c = min(c, vec3(1.6)); o = vec4(c, z); }`);
    const glass = program(HEAD + BODY + `layout(location=0) in vec3 p; layout(location=1) in vec3 n; uniform int base; uniform mat4 cam; out vec3 P, F; out vec2 q; flat out int I; void main(){ mat4 m = Pm[base+gl_InstanceID]; vec4 w = m*vec4(p,1.); P = w.xyz; q = p.xy/.18; F = normalize(m[2].xyz); I = gl_InstanceID; gl_Position = cam*w; }`,
      HEAD + `in vec3 P, F; in vec2 q; flat in int I; out vec4 o; uniform vec4 glowing[16];
      void main(){ vec3 v = normalize(eye.xyz-P); float r = length(q), face = max(dot(F,v),0.), rings = .8+.2*cos(r*22.), coil = exp(-pow(abs(q.y+.12*sin(q.x*26.))/.13,2.))*smoothstep(.5,.3,abs(q.x));
        vec3 g = glowing[I].rgb; vec3 c = g*(rings*(1.1-.6*r*r)*(.35+5.*pow(face,7.)) + coil*3.5) + vec3(.012,.016,.022)*(rings*.4+.6)*(1.+mood.x*5.); o = vec4(c, dot(P-eye.xyz, fwd.xyz)); }`);
    const cloth = program(HEAD + `layout(location=0) in vec2 a; uniform mat4 cam; out vec3 P, Nn; out float hue;
      vec3 at(vec2 q){ float s = q.x*31., t = mood.z, y = q.y*9.5;
        float open = .55+.45*exp(-y*.35), f = (.24*sin(s*2.3+.5*sin(s*.31))+.11*sin(s*5.17+1.3)+.3*sin(s*.43+.7))*open + .035*sin(s*1.1+t*.42+y*.5)+.03*sin(s*.37-t*.27+y*.3); float ang = q.x*2.15, R = 8.6+f;
        return vec3(sin(ang)*R, y, -cos(ang)*R+.4); }
      void main(){ P = at(a); vec3 dx = at(a+vec2(.0009,0.))-P, dy = at(a+vec2(0.,.01))-P; Nn = normalize(cross(dx,dy)); hue = a.x; gl_Position = cam*vec4(P,1.); }`,
      HEAD + LIGHT + `in vec3 P, Nn; in float hue; out vec4 o;
      void main(){ vec3 n = normalize(Nn), v = normalize(eye.xyz-P); if(dot(n,v)<0.) n = -n; float nap = texture(air, P*vec3(2.1,.35,2.1)).r; vec3 alb = vec3(.045,.13,.27)*(.75+.5*nap);
        vec3 c = lit(P, n, v, alb, .8, 0., 1., false)*1.5; float foot = exp(-P.y*.42);
        c += alb*vec3(.35,.62,1.)*foot*mood.y*(.35+.65*max(0.,dot(n, normalize(vec3(-P.x*.2,-.35,1.)))))*.85; c += alb*vec3(1.,.55,.28)*foot*foot*mood.y*.35*max(0.,.5+.5*sin(hue*9.+1.));
          c += dull(alb*.62+.012, n, v)*exp(-P.y*.07); o = vec4(c, dot(P-eye.xyz, fwd.xyz)); }`);
    const boards = program(HEAD + `out vec3 P; uniform mat4 cam; void main(){ vec2 q = vec2(gl_VertexID&1, gl_VertexID>>1)*2.-1.; P = vec3(q.x*18., 0., q.y*14.+1.); gl_Position = cam*vec4(P,1.); }`,
      HEAD + LIGHT + `in vec3 P; out vec4 o; uniform sampler2D twin; uniform vec2 px;
      void main(){ vec3 v = normalize(eye.xyz-P); vec2 q = P.xz;
        float wide = .42, id = floor(q.x/wide), x = fract(q.x/wide), len = 3.1, row = floor((q.y+hash(vec2(id,3.))*len)/len), y = fract((q.y+hash(vec2(id,3.))*len)/len); float fw = fwidth(q.x)/wide*1.2;
        float gap = smoothstep(.0, .012+fw, x)*smoothstep(.0, .012+fw, 1.-x)*smoothstep(0.,.004+fwidth(q.y)/len, y); gap = mix(gap, .93, smoothstep(.15,.6,fw));
        float tone = .6+.65*hash(vec2(id,row)), grain = texture(air, vec3(q.x*2.6, q.y*.16, id*.37)).r, worn = texture(air, vec3(q*.21,.4)).r, scuff = smoothstep(.62,.8,texture(air, vec3(q*vec2(1.1,.7),.8)).r);
        vec3 alb = vec3(.085,.058,.04)*tone*(.6+.7*grain)*mix(.3,1.,gap)+scuff*.02; float rough = clamp(.36+.3*worn-.1*grain+.2*(1.-gap), .25, .9);
        vec3 n = normalize(vec3((grain-.5)*.07+(x-.5)*.03, 1., (texture(air, vec3(q*1.9,.2)).r-.5)*.05));
        vec3 c = lit(P, n, v, alb, rough, 0., 0., true); float f = .05+.95*pow(1.-max(dot(n,v),0.),5.);
        vec2 u = gl_FragCoord.xy*px + n.xz*vec2(.16,.1); vec3 m = vec3(0.); for(int k=0;k<6;k++){ float a = float(k)*2.4; m += texture(twin, u+vec2(cos(a),sin(a)*1.8)*sqrt(float(k)+.3)*.006*(.5+rough)).rgb;
          } c += m/6.*min(1.,f*2.2)*(1.-.6*worn)*gap;
        c += alb*vec3(.06,.1,.17)*mood.y + dull(alb*1.1, n, v); o = vec4(c, dot(P-eye.xyz, fwd.xyz)); }`);
    const RAY = `vec3 ray(vec2 u){ return fwd.xyz + side.xyz*((u.x*2.-1.-lens.z)*lens.x*lens.y) + vec3(0.,1.,0.)*((u.y*2.-1.-lens.w)*lens.x); }
      `;
    // Haze: for each lamp, find where the line of sight is inside its cone, and add up the light there. Things in the way cut shafts out of it.
    const haze = program('', HEAD + LIGHT + RAY + `uniform sampler2D scene; uniform vec2 px; out vec4 o;
      void main(){ vec2 u = gl_FragCoord.xy*px; vec3 D = ray(u); float z = min(texture(scene,u).a, 24.), l = length(D), far = z*l; D /= l; vec3 E = eye.xyz, sum = vec3(0.); ivec2 g = ivec2(gl_FragCoord.xy)&3;
        float b = (float((g.x^g.y)&1)*2.+float(g.y&1))*4.+float(((g.x^g.y)>>1)&1)*2.+float((g.y>>1)&1); b = (b+.5)/16.;
        if(D.y < 0.) far = min(far, -E.y/D.y);
        for(int i=0;i<16;i++){ vec3 col = Lc[i].rgb; if(col.r+col.g+col.b < .02) continue; vec3 A = Ld[i].xyz, co = E-Lp[i].xyz;
          float c2 = Lp[i].w*Lp[i].w, da = dot(D,A), ca = dot(co,A), a = da*da-c2, h = da*ca-dot(D,co)*c2, c = ca*ca-dot(co,co)*c2, q = h*h-a*c; if(q < 0.) continue; q = sqrt(q);
          float t0 = (-h-q)/a, t1 = (-h+q)/a, lo = min(t0,t1), hi = max(t0,t1); if(a > 0.){ if(da > 0.){ lo = hi; hi = far; } else hi = lo, lo = 0.; } lo = max(lo,0.); hi = min(hi,far); if(hi <= lo) continue;
            if(ca+da*(lo+hi)*.5 < 0.) continue;
          const int S = 9; float dt = (hi-lo)/float(S), got = 0.; for(int k=0;k<S;k++){ float t = lo+(float(k)+b)*dt; vec3 p = E+D*t, w = p-Lp[i].xyz;
            float d2 = dot(w,w), inv = inversesqrt(d2), cs = dot(w,A)*inv, on = smoothstep(Lp[i].w, mix(Lp[i].w, Ld[i].w, .9), cs); if(on <= 0.) continue; on *= on*(.55+.45*smoothstep(Ld[i].w,1.,cs));
            float thick = (.42+.75*exp(-max(p.y,0.)*.8))*(.1+2.1*texture(air, p*vec3(.115,.15,.115)+vec3(mood.z*.0065,-mood.z*.0045,mood.z*.004)).r*texture(air, p*.31+vec3(-mood.z*.011,0.,mood.z*.007)).r*2.);
              float co2 = -dot(w,D)*inv, ph = .42+.4/pow(1.42-1.18*co2, 1.5);
            got += on*thick*ph*seen(i,p)*exp(-.07*(t+d2*inv))/(d2+.25); }
          sum += col*Lc[i].w*got*dt; }
        o = vec4(sum*mood.w, z); }`);
    const smooth = program('', `#version 300 es
      precision highp float; uniform sampler2D src; out vec4 o; void main(){ ivec2 q = ivec2(gl_FragCoord.xy), top = textureSize(src,0)-1; float z = texelFetch(src,q,0).a, w = 0.; vec3 c = vec3(0.);
        for(int y=-1;y<3;y++) for(int x=-1;x<3;x++){ vec4 s = texelFetch(src, clamp(q+ivec2(x,y),ivec2(0),top), 0); float k = 1./(.02+abs(s.a-z)/z); c += s.rgb*k; w += k; } o = vec4(c/w, z); }`);
    const join = program('', HEAD + RAY + `uniform sampler2D scene, beams; uniform vec2 px; uniform vec4 pool[10]; uniform float tall, thin, cap; out vec4 o;
      void main(){ vec2 u = gl_FragCoord.xy*px; vec4 s = texture(scene,u); float z = min(s.a,40.); vec3 D = ray(u); float h = eye.y+D.y*z, f = 1.-exp(-pow(z*thin,2.)); f *= .55+.45*exp(-max(h,0.)*.35);
        vec3 blue = vec3(.012,.03,.062)*mood.y+vec3(.004,.008,.015), c = s.rgb*exp(-z*.028); c = mix(c, blue+vec3(.05,.053,.057)*mood.x, f*(.9-.45*mood.x)); vec2 g = u*vec2(textureSize(beams,0))-.5;
          ivec2 q = ivec2(floor(g)), top = textureSize(beams,0)-1; g -= vec2(q); vec3 b = vec3(0.); float w = 0.; for(int k=0;k<4;k++){ ivec2 d = ivec2(k&1,k>>1);
          vec4 t = texelFetch(beams, clamp(q+d,ivec2(0),top), 0); vec2 e = mix(1.-g, g, vec2(d)); float m = (e.x*e.y+.001)/(.01+abs(t.a-z)/z); b += t.rgb*m; w += m; } c += b/w;
        // Where words stand, strong light is held down and weak light is left alone, so there is no patch to see.
        vec2 at = vec2(gl_FragCoord.x, tall-gl_FragCoord.y)/tall; float m = 0.; for(int i=0;i<10;i++){ vec2 d = max(abs(at-pool[i].xy)-pool[i].zw, 0.)/.1; m = max(m, step(.001,pool[i].z)*exp(-dot(d,d)));
          } float l = max(c.r,max(c.g,c.b)); c *= mix(1., cap/(cap+l), m); o = vec4(c,1.); }`);
    const PAINT = new Float32Array([0.80, 0.75, 0.66, 0.90, 0.56, 0.13, 0.022, 0.12, 0.42, 0.60, 0.13, 0.055, 0.42, 0.43, 0.45, 0.07, 0.075, 0.085, 0.05, 0.035, 0.02]); PAINT.size = 3;
    const SKIN = new Float32Array([0.42, 0, 0.3, 0.12, 0.34, 0, 0.36, 0, 0.52, 0.9, 0.5, 0.3, 0.5, 0]); SKIN.size = 2;
    // The glow: bright parts are halved in size six times and added up again. Then everything is brought into the range of a screen.
    const down = program('', `#version 300 es
      precision highp float; uniform sampler2D src; uniform vec2 px; uniform float cut; out vec4 o;
      void main(){ vec2 u = gl_FragCoord.xy * px; vec2 d = px * .5; vec3 c = (texture(src,u+d*vec2(-1,-1)).rgb+texture(src,u+d*vec2(1,-1)).rgb+texture(src,u+d*vec2(-1,1)).rgb+texture(src,u+d).rgb)*.25;
        float l = max(c.r,max(c.g,c.b)); o = vec4(c * (cut > 0. ? smoothstep(cut*.6, cut*1.6, l) : 1.), 1.); }`);
    const up = program('', `#version 300 es
      precision highp float; uniform sampler2D src; uniform vec2 px; uniform vec2 sp; out vec4 o;
      void main(){ vec2 u = gl_FragCoord.xy * px; vec3 c = texture(src,u).rgb*4.; for(int i=0;i<4;i++){ vec2 a = i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1); c += texture(src,u+a*sp).rgb*2.;
        vec2 b = i==0?vec2(1,1):i==1?vec2(-1,1):i==2?vec2(1,-1):vec2(-1,-1); c += texture(src,u+b*sp).rgb; } o = vec4(c/16.,1.); }`);
    const finish = program('', `#version 300 es
      precision highp float; uniform sampler2D scene, glow; uniform vec2 px; uniform float amount, expo, time; out vec4 o;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))+time)*43758.5453); }
      void main(){ vec2 u = gl_FragCoord.xy*px; vec3 c = (texture(scene,u).rgb + texture(glow,u).rgb*amount)*expo;
        c = clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.); c = pow(c, vec3(1./2.2)); o = vec4(c + (h(gl_FragCoord.xy)-.5)/160., 1.); }`);   // the grain hides bands in the fog
    await pause();

    // Solid things. For each corner: position, normal, matrix index, colour index.
    const data = [], NUM = 8, TAU = 6.28319;
    // A slab with rounded corners (one radius each) and a rounded edge, in the middle of its own space.
    function slab(w, h, d, R, r, at = [0, 0, 0], m = 0, c = 0, fine = 9, tilt = 0) {
      const rad = Array.isArray(R) ? R : [R, R, R, R], out = [], B = fine > 4 ? 6 : 3, rings = [], ct = Math.cos(tilt), st = Math.sin(tilt);
      [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], q) => {
        for (let j = 0; j <= fine; j++) { const a = (q + j / fine) * TAU / 4; out.push([sx * (w / 2 - rad[q]), sy * (h / 2 - rad[q]), Math.cos(a), Math.sin(a), rad[q]]); }
      });
      for (const side of [1, -1]) for (let j = 0; j <= B; j++) {
        const f = (side > 0 ? j : B - j) / B * TAU / 4, off = r * (1 - Math.sin(f));
        rings.push(out.map(([x, y, nx, ny, q]) => [x + nx * (q - off), y + ny * (q - off), side * (d / 2 - r * (1 - Math.cos(f))), nx * Math.sin(f), ny * Math.sin(f), side * Math.cos(f)]));
      }
      const put = v => data.push(v[0] + at[0], v[1] * ct - v[2] * st + at[1], v[1] * st + v[2] * ct + at[2], v[3], v[4] * ct - v[5] * st, v[4] * st + v[5] * ct, m, c), n = out.length;
      for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n, a = rings[i][j], b = rings[i][k], e = rings[i + 1][j], f = rings[i + 1][k]; [a, e, b, b, e, f].forEach(put); }
      for (const [ring, s] of [[rings[0], 1], [rings.at(-1), -1]]) for (let j = 0; j < n; j++) { const a = ring[j], b = ring[(j + 1) % n], mid = [0, 0, s * d / 2, 0, 0, s]; (s > 0 ? [mid, a, b] : [mid, b, a]).forEach(put); }
    }
    // A shape turned on a lathe, from pairs of place and radius.
    function lathe(profile, m, c, seg = 28) {
      for (let i = 0; i < profile.length - 1; i++) {
        const [z0, r0] = profile[i], [z1, r1] = profile[i + 1], l = Math.hypot(z1 - z0, r1 - r0) || 1, nr = (z1 - z0) / l, nz = -(r1 - r0) / l;
        const p = (k, z, r) => { const a = k / seg * TAU, x = Math.cos(a), y = Math.sin(a); return [x * r, y * r, z, x * nr, y * nr, nz, m, c]; };
        for (let j = 0; j < seg; j++) [p(j, z0, r0), p(j, z1, r1), p(j + 1, z0, r0), p(j + 1, z0, r0), p(j, z1, r1), p(j + 1, z1, r1)].forEach(v => data.push(...v));
      }
    }
    const corners = () => data.length / NUM, part = f => { const from = corners(); f(); return [from, corners() - from]; };
    const IVORY = 0, BRASS = 1, BLUE = 2, CLAY = 3, STEEL = 4, CAN = 5, INK = 6, O = [0, 0, 0];
    const pieces = part(() => {                          // what the crew builds: a card, a button, a toggle with its knob, a slider and a speech panel
      slab(3.5, 2.4, 0.3, 0.34, 0.1, O, 0, IVORY, 12);
      slab(2.2, 0.8, 0.42, 0.4, 0.15, O, 1, BRASS, 16); slab(1.06, 0.15, 0.12, 0.075, 0.045, [0, 0, 0.23], 1, IVORY, 10);
      slab(2.0, 0.98, 0.36, 0.49, 0.13, O, 2, CLAY, 16); slab(0.78, 0.78, 0.34, 0.39, 0.13, [0, 0, 0.26], 3, IVORY, 18);
      slab(3.0, 0.2, 0.2, 0.1, 0.09, O, 4, STEEL, 10); slab(1.9, 0.22, 0.22, 0.11, 0.1, [-0.56, 0, 0.012], 4, BRASS, 10); slab(0.56, 0.56, 0.4, 0.28, 0.12, [0.42, 0, 0.06], 4, IVORY, 18);
      slab(2.1, 1.3, 0.32, [0.4, 0.4, 0.07, 0.4], 0.07, O, 5, BLUE, 12); [[1.3, 0.28], [1.5, 0], [0.8, -0.28]].forEach(([w, y]) => slab(w, 0.12, 0.08, 0.06, 0.03, [(w - 1.5) / 2, y, 0.17], 5, IVORY, 6));
    });
    const boxes = part(() => slab(1, 1, 0.02, 0.02, 0.005, O, 0, INK, 2));
    const can = part(() => {                             // one lamp with its two flaps, then the fork that holds it, then its glass
      lathe([[-0.36, 0], [-0.36, 0.1], [-0.3, 0.15], [-0.22, 0.155], [-0.215, 0.14], [-0.17, 0.14], [-0.165, 0.16], [-0.02, 0.165], [0.12, 0.19], [0.13, 0.215], [0.19, 0.215], [0.19, 0.18], [0.11, 0.175]], 0, CAN);
      [1, -1].forEach(s => slab(0.36, 0.2, 0.012, 0.03, 0.004, [0, 0.28 * s, 0.27], 0, CAN, 2, -0.9 * s));
    });
    const yoke = part(() => { [[0.03, 0.42, 0.05, 0.235, 0.15], [0.03, 0.42, 0.05, -0.235, 0.15], [0.5, 0.03, 0.05, 0, 0.36], [0.09, 0.14, 0.12, 0, 0.45]].forEach(([w, h, d, x, y]) => slab(w, h, d, 0.01, 0.006, [x, y, 0], 0, STEEL, 2)); });
    const lens = part(() => { for (let j = 0; j < 32; j++) { data.push(0, 0, 0.16, 0, 0, 1, 0, 0); [j, j + 1].forEach(k => { const x = Math.cos(k / 32 * TAU), y = Math.sin(k / 32 * TAU); data.push(x * 0.18, y * 0.18, 0.13, x, y, 1, 0, 0); }); } });
    const buffer = (arr, use) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, use); return b; };
    function shape(arr, use, sizes) {
      const v = gl.createVertexArray(), all = sizes.reduce((a, b) => a + b); gl.bindVertexArray(v); const b = buffer(arr, use); let off = 0;
      sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, all * 4, off * 4); off += n; }); gl.bindVertexArray(null); return { v, b, n: arr.length / all };
    }
    const solids = shape(new Float32Array(data), gl.STATIC_DRAW, [3, 3, 2]), ropes = new Float32Array(3 * 64 * 36 * NUM), rope = shape(ropes, gl.DYNAMIC_DRAW, [3, 3, 2]);
    await pause();
    const drape = (() => {                               // a wide curved wall of cloth; the shader gives it its folds
      const a = [], U = 420, V = 10;
      for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) for (const [x, y] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) a.push((i + x) / U * 2 - 1, (j + y) / V);
      return shape(new Float32Array(a), gl.STATIC_DRAW, [2]);
    })();
    await pause();
    const air = gl.createTexture();                      // a block of cloud that repeats, for the haze and for the grain of everything
    {
      const S = 40, sum = new Float32Array(S ** 3), out = new Uint8Array(S ** 3); let seed = 7; const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (const [n, amp] of [[4, 0.55], [8, 0.3], [20, 0.15]]) {
        const g = Float32Array.from({ length: n ** 3 }, chance), line = Array.from({ length: S }, (_, v) => { const i = Math.floor(v / S * n), t = v / S * n - i; return [i, (i + 1) % n, t * t * (3 - 2 * t)]; }); let q = 0;
        for (const [z0, z1, tz] of line) for (const [y0, y1, ty] of line) for (const [x0, x1, tx] of line) {
          const at = (y, z) => { const r = (y + z * n) * n; return g[r + x0] + (g[r + x1] - g[r + x0]) * tx; }, a = at(y0, z0), b = at(y0, z1);
          sum[q++] += amp * mix(a + (at(y1, z0) - a) * ty, b + (at(y1, z1) - b) * ty, tz);
        }
      }
      sum.forEach((v, i) => { out[i] = clamp((v - 0.28) / 0.44) * 255; });
      gl.bindTexture(gl.TEXTURE_3D, air); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, S, S, S, 0, gl.RED, gl.UNSIGNED_BYTE, out);
      [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR));
    }
    // What each lamp can see, side by side in one picture of distances.
    const TILE = 512, atlas = gl.createTexture(), sight = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, TILE * 4, TILE * 4);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR));
    gl.bindFramebuffer(gl.FRAMEBUFFER, sight); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, atlas, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    // The shaders are ready when the browser says so; only then is it asked whether they are right.
    const asks = gl.getExtension('KHR_parallel_shader_compile');
    while (asks && !gl.isContextLost() && made.some(({ p }) => !gl.getProgramParameter(p, asks.COMPLETION_STATUS_KHR))) await new Promise(r => setTimeout(r, 30));
    made.forEach(({ p, parts }) => { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('lamps.js: ' + [gl.getProgramInfoLog(p), ...parts.map(s => gl.getShaderInfoLog(s))].join(' ')); });

    // bodies: the matrices of the pieces (0 to 5), of the page's own boxes (from BLOCK), of the lamps (16), their forks (32) and of things that stand where they were made (47)
    const lights = new Float32Array(16 * 16 + 48 * 4 + 20), bodies = new Float32Array(48 * 16), BLOCK = 6, MAX_BOXES = 9;
    const ubo = [lights, bodies].map(a => { const b = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, b); gl.bufferData(gl.UNIFORM_BUFFER, a.byteLength, gl.DYNAMIC_DRAW); return b; });
    for (const q of [depthOnly, solid, glass, cloth, boards, haze, join]) {
      q.use().whole('atlas', 6).whole('air', 7);
      ['Lights', 'Bodies'].forEach((name, i) => { const at = gl.getUniformBlockIndex(q.p, name); if (at !== gl.INVALID_INDEX) gl.uniformBlockBinding(q.p, at, i); });
    }

    // Where the pieces stand
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
    function pose(p, [ry, rx, rz], s = 1) {
      const [a, b, c, d, e, f] = [Math.cos(ry), Math.sin(ry), Math.cos(rx), Math.sin(rx), Math.cos(rz), Math.sin(rz)], S = Array.isArray(s) ? s : [s, s, s];
      return [(a * e + b * d * f) * S[0], c * f * S[0], (-b * e + a * d * f) * S[0], 0, (-a * f + b * d * e) * S[1], c * e * S[1], (b * f + a * d * e) * S[1], 0, b * c * S[2], -d * S[2], a * c * S[2], 0, ...p, 1];
    }
    const facing = (p, d, s) => { const x = unit(cross([0, 1, 0], d)), y = cross(d, x); return [...x.map(v => v * s), 0, ...y.map(v => v * s), 0, ...d.map(v => v * s), 0, ...p, 1]; };   // its z axis points along d
    const spotOn = (i, x, y) => [0, 1, 2].map(j => bodies[i * 16 + j] * x + bodies[i * 16 + 4 + j] * y + bodies[i * 16 + 12 + j]);   // a point on a piece
    // Apart: position, turn (round, forward, sideways), size. Together: FACE, a place on the card, and FIT, the size there. Number 3 is the knob of the toggle.
    const APART = [[[0.35, 1.5, -1.0], [0.16, -0.08, -0.05], 1], [[-1.15, 0.42, 1.25], [0.34, -0.12, 0.03], 1], [[2.3, 2.62, -0.2], [-0.3, -0.06, 0.13], 0.95], null, [[1.75, 0.5, 1.5], [-0.24, -0.14, 0.1], 0.88], [[-2.0, 2.72, -0.1], [0.36, -0.04, -0.07], 1]];
    const FACE = [[0, 0, 0], [0.78, -0.62, 0.3], [1.05, 0.62, 0.27], null, [0.9, 0.02, 0.27], [-0.66, 0.2, 0.32]], FIT = [1, 0.58, 0.46, 0, 0.4, 0.72];
    const FOR = [4, 2, 5, 5, 0, 5, 0, 2, 0, 4, 5, 4, 0, 5, 1];   // which piece each lamp was hung for, while they still stand apart
    function setPieces(o, t) {
      const together = [o.turn * o.asm, -0.05, 0], home = pose([0, 1.72, 0], together), g = ease(o.hero), lift = Math.sin(g * Math.PI);
      APART.forEach((far, i) => {
        if (!far) return;
        const by = i % 2 ? 1 : -1, hero = HERO[i] || far, f = FACE[i], from = mix3(far[0], hero[0], g).map((v, j) => v + lift * [0.5 * by, 0.35, 0.5][j]), to = [0, 1, 2].map(r => home[r] * f[0] + home[4 + r] * f[1] + home[8 + r] * f[2] + home[12 + r]);
        const k = ease(o.asm * 1.55 - i * 0.11), arc = Math.sin(k * Math.PI), loose = (1 - k) * (0.012 * Math.sin(t * (0.41 + i * 0.07) + i * 2) + 0.007 * Math.sin(t * 0.93 + i));   // one after the other, over an arc
        const p = mix3(from, to, k), r = mix3(mix3(far[1], hero[1], g), together, k);
        p[0] += arc * 0.5 * by; p[1] += arc * (0.5 + 0.12 * i); p[2] += arc * (0.7 - 0.2 * i); r[0] += arc * (i % 2 ? 1.1 : -0.9) + loose; r[2] += loose * (i > 3 ? 2.2 : 0.6);
        bodies.set(pose(p, r, mix(mix(far[2], hero[2], g), FIT[i], k)), i * 16);
      });
      bodies.set(M.mul(bodies.subarray(32, 48), pose([knob * 0.51, 0, 0], O)), 48);
    }
    bodies.set(pose(O, O), 47 * 16);

    // The pictures it is made from, in the size of the window times `share`
    const HAZE = 3; let big = null;                      // the haze and the mirror image are drawn this many times smaller
    function targets() {
      const r = Math.min(devicePixelRatio || 1, 1.5) * share * (devicePixelRatio > 1.2 ? 0.8 : 1), w = Math.max(2, Math.round(W * r)), h = Math.max(2, Math.round(H * r));
      if (big && big.w === w && big.h === h) return;
      canvas.width = w; canvas.height = h;
      if (big) { gl.deleteFramebuffer(big.fb); big.rb.forEach(q => gl.deleteRenderbuffer(q)); [big.flat, big.whole, big.fog, big.clear, big.twin, ...big.glows].forEach(t => t.drop()); }
      const fb = gl.createFramebuffer(), rb = [gl.createRenderbuffer(), gl.createRenderbuffer()], a = Math.ceil(w / HAZE), b = Math.ceil(h / HAZE); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      [[gl.RGBA16F, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].forEach(([f, to], i) => {
        gl.bindRenderbuffer(gl.RENDERBUFFER, rb[i]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, to, gl.RENDERBUFFER, rb[i]);
      });
      big = { fb, rb, w, h, flat: target(w, h), whole: target(w, h), fog: target(a, b), clear: target(a, b), twin: target(a, b, true), glows: [1, 2, 3, 4, 5, 6].map(i => target(Math.max(2, w >> i), Math.max(2, h >> i))) };
    }

    // The words on screen, as boxes in units of the screen's height, for the shader that holds the light down there
    const pools = new Float32Array(40), glowing = new Float32Array(64); pools.size = glowing.size = 4;
    const spoken = document.querySelectorAll('.lede, .throw, .say, .slate, .made-up, .compare h2, .compare .picks, .pair > p, .compare .note, .words, .install > .wrap > :first-child, .rig h3, .rig > p, #eggs, #tried, #q-status, #none, #gallery .label, .foot');
    function shade() {
      pools.fill(0); let n = 0;
      const add = (l, t, r, b) => { if (n < 10 && r > l && b > 0 && t < H) pools.set([(l + r) / 2 / H, (t + b) / 2 / H, (r - l) / 2 / H, (b - t) / 2 / H], 4 * n++); };
      if (scrollY < H) {                                 // the headline line by line, so the light between the lines stays
        const lines = new Map();
        bent[0].words.forEach(w => { const b = w.getBoundingClientRect(), k = w.offsetTop, q = lines.get(k); lines.set(k, q ? [Math.min(q[0], b.left), Math.min(q[1], b.top), Math.max(q[2], b.right), Math.max(q[3], b.bottom)] : [b.left, b.top, b.right, b.bottom]); });
        lines.forEach(q => add(q[0], q[1] + 8, q[2] - 8, q[3] - 8));
      }
      for (const e of spoken) { const b = e.getBoundingClientRect(); if (b.width) add(b.left, b.top, b.right, b.bottom); }
    }
    let edge = 0;
    function tube(a, b, r) {
      const d = unit(b.map((v, i) => v - a[i])), x = unit(cross([0, 1, 0.01], d)), y = cross(d, x), put = (c, e) => { ropes.set([c[0] + e[0] * r, c[1] + e[1] * r, c[2] + e[2] * r, ...e, 0, STEEL], edge); edge += NUM; };
      for (let j = 0; j < 6; j++) { const [p, q] = [j, j + 1].map(v => x.map((w, i) => w * Math.cos(v / 6 * TAU) + y[i] * Math.sin(v / 6 * TAU))); put(a, p); put(b, p); put(a, q); put(a, q); put(b, p); put(b, q); }
    }

    // One picture
    const filament = h => { const b = h ** 2.6; return [b * (0.25 + 0.75 * h ** 0.4), b * h ** 1.5, b * h ** 3.2]; };   // slow to warm, slower to die; red goes first and leaves last, because colour and light both come from its heat
    const differs = (a, b, by) => a.some((v, i) => Math.abs(v - b[i]) > by);
    const seenBy = Array.from({ length: 16 }, () => ({ cam: new Float32Array(16), round: -1 })), stood = new Float32Array((BLOCK + MAX_BOXES) * 16);   // from where each lamp last looked, and at what
    let round = 0, boxCount = 0, moved = [0, 1.5, 0], drawnAt = 0;   // moved: where the follow spot points
    function draw() {
      const t = calm.matches ? 0 : clock, since = Math.min(0.1, clock - drawnAt); drawnAt = clock; targets();
      const o = shot(scrollY), cam = view(o, calm.matches ? 0 : 0.018 * Math.sin(t * 0.23) + 0.011 * Math.sin(t * 0.37) - pointer.x * 0.03), { eye, fwd, right, T, asp } = cam;
      const P = M.lens(FOV(), asp, 0.3, 60); P[8] = -o.sx; P[9] = -o.sy; const C = M.mul(P, M.look(eye, eye.map((v, i) => v + fwd[i])));
      setPieces(o, t);
      // The page's own boxes stand in the light too: they are not drawn, but they cut shafts out of the haze behind them.
      const boxesWere = boxCount; boxCount = 0;
      for (const e of [...app ? [app] : [], ...document.querySelectorAll('.stage[open]'), ...live]) {
        if (boxCount >= MAX_BOXES) break;
        const b = e.getBoundingClientRect(); if (!b.width || b.bottom < 0 || b.top > H || +(e.style.opacity || 1) < 0.3) continue;
        const d = o.far - (e === app ? 0.9 : 1.4); bodies.set(pose(cam.at(b.left + b.width / 2, b.top + b.height / 2, d), [Math.atan2(-fwd[0], -fwd[2]), 0, 0], [b.width / W * 2 * d * T * asp, b.height / H * 2 * d * T, 1]), (BLOCK + boxCount++) * 16);
      }
      if (boxCount !== boxesWere || differs(stood, bodies, 0.003)) { round++; stood.set(bodies.subarray(0, stood.length)); }
      const k = o.rigged, onJobs = clamp(k), wide = Math.max(0, k - 1), look = []; let total = 0;   // look: the lamps whose view has to be drawn anew
      for (let i = 0; i < 16; i++) {
        let p, d, c, half, reach;
        if (i === FOLLOW) {
          const [x, y] = pointer.inside && !calm.matches ? [pointer.x, pointer.y] : [0.35 * Math.sin(t * 0.37) + 0.2 * Math.sin(t * 0.83), 0.1 + 0.3 * Math.sin(t * 0.53)], to = cam.at((x + 1) * W / 2, (1 - y) * H / 2, o.far - 0.6);
          to[1] = Math.max(0.1, to[1]); moved = calm.matches ? to : mix3(moved, to, near(since, 0.23));
          p = [eye[0] - right[0] * 3.2 + fwd[0] * 0.6, 5.6, eye[2] - right[2] * 3.2 + fwd[2] * 0.6]; d = unit(moved.map((v, j) => v - p[j])); half = 0.095; reach = 0.42; c = [1, 0.9, 0.72].map(v => v * 560 * heat[i] ** 2);
        } else {
          const [r, u] = seat(i), b = along(r, u, k), q = swing[i], L = LAMPS[i], size = small ? mix(0.74, 0.62, onJobs) : mix(1, 0.92, onJobs), hook = 0.43 * size, m = spotOn(FOR[i], 0, 0), f = filament(heat[i]);
          p = [b[0] + Math.sin(q.z) * hook * right[0], b[1] - hook * Math.cos(q.z) * Math.cos(q.x), b[2] + Math.sin(q.x) * hook];
          let aim = mix3([m[0] + 0.35 * Math.sin(i * 2.1), m[1] + 0.15 + 0.25 * Math.sin(i * 1.3), m[2]], L.aim, ease(o.asm * 1.4));
          if (o.meet) aim = mix3(aim, [mark[0] + 0.5 * Math.sin(i * 2.1), mark[1] + 0.5 * Math.sin(i * 1.3), mark[2]], o.meet);
          if (wide) { const w = t * 0.11; aim = mix3(aim, [5.2 * Math.sin(w * 1.31 + i * 1.9) + 2.4 * Math.sin(w * 0.77 + i), 0.4 + 0.8 * Math.sin(w + i), 2.6 + 2.2 * Math.cos(w * 0.9 + i * 1.3)], wide); }   // along the gallery they roam
          d = unit(aim.map((v, j) => v - p[j])); d = unit([d[0] + q.z * 0.9 * right[0], d[1], d[2] + q.x * 0.9]); half = mix(0.15, 0.34, u * u) + 0.02 * Math.sin(i * 2.7) + 0.02 * wide; reach = mix(1, mix(0.16, 0.3, onJobs) + 0.5 * wide, Math.abs(u));
          c = f.map((v, j) => v * L.gel[j] * L.power * mix(32, 44, Math.abs(u)) * mix(1, 0.68, onJobs) * (1 - 0.35 * wide)); total += heat[i] ** 2.6 / N;
          glowing.set(f.map((v, j) => v * mix(1, L.gel[j], 0.6) * 9 + (j ? 0 : 0.6 * heat[i] * (1 - heat[i]))), i * 4); screen[i] = cam.to(p);
          bodies.set(facing(p, unit(mix3(d, unit(eye.map((v, j) => v - p[j])), (small ? 0.5 : 0.2) * onJobs)), size), (16 + i) * 16); bodies.set(facing(p, unit([d[0], 0, d[2]]), size), (32 + i) * 16);
        }
        const was = seenBy[i], now = M.mul(M.lens(half * 2.4, 1, 0.5, 26), M.look(p, p.map((v, j) => v + d[j]), Math.abs(d[1]) > 0.97 ? [0, 0, 1] : [0, 1, 0]));
        if (c[0] + c[1] + c[2] > 0.02 && (was.round !== round || differs(now, was.cam, 0.002))) { was.cam = now; was.round = round; look.push(i); }
        lights.set(M.mul([0.125, 0, 0, 0, 0, 0.125, 0, 0, 0, 0, 0.5, 0, ((i & 3) + 0.5) / 4, ((i >> 2) + 0.5) / 4, 0.5, 1], was.cam), i * 16);
        lights.set([...p, Math.cos(half * 1.12)], 256 + i * 4); lights.set([...d, Math.cos(half * 0.62)], 320 + i * 4); lights.set([...c, reach], 384 + i * 4);
      }
      lights.set([...eye, 1, ...fwd, 0, ...right, 0, T, asp, o.sx, o.sy, grey, 0.14 * (1 - grey) + 0.86 * total, t, mix(small ? 0.1 : 0.13, small ? 0.075 : 0.105, wide)], 448);
      [lights, bodies].forEach((a, i) => { gl.bindBufferBase(gl.UNIFORM_BUFFER, i, ubo[i]); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, a); });
      // The cable, the wires of the card, and while they stand apart the wires of whatever hangs in the air: panel, toggle, slider.
      edge = 0; rows().forEach((_, r) => { let a = along(r, -1, k); for (let j = 1; j <= CUTS; j++) { const b = along(r, j / CUTS * 2 - 1, k); tube(a, b, 0.032); a = b; } });
      const up2 = (q, r) => tube(q, [q[0], 11, q[2]], r), wires = clamp(o.asm * 2 - 0.8), loose = clamp(1 - o.asm * 3);
      if (wires) [-1.45, 1.45].forEach(x => up2(spotOn(0, x, 1.18), 0.011 * wires));
      if (loose) [[5, 0.72, 0.64, 0], [2, 0.36, 0.47, -0.3], [4, 1.25, 0.09, 0]].slice(0, small ? 2 : 3).forEach(([i, w, h, c]) => [c - w, c + w].forEach(x => up2(spotOn(i, x, h), 0.0065 * loose * (i === 4 ? clamp(1 - 3 * o.hero) : 1))));
      gl.bindBuffer(gl.ARRAY_BUFFER, rope.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, ropes.subarray(0, edge));

      // 1. What each lamp can see.
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
      if (look.length) {
        gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindVertexArray(solids.v); gl.bindFramebuffer(gl.FRAMEBUFFER, sight); gl.enable(gl.SCISSOR_TEST); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 4); depthOnly.use();
        for (const i of look) {
          const tile = [(i & 3) * TILE, (i >> 2) * TILE, TILE, TILE]; gl.viewport(...tile); gl.scissor(...tile); gl.clear(gl.DEPTH_BUFFER_BIT);
          depthOnly.mat('cam', seenBy[i].cam).whole('base', 0); gl.drawArrays(gl.TRIANGLES, ...pieces); if (boxCount) { depthOnly.whole('base', BLOCK); gl.drawArraysInstanced(gl.TRIANGLES, ...boxes, boxCount); }
        }
        gl.disable(gl.SCISSOR_TEST); gl.disable(gl.POLYGON_OFFSET_FILL);
      }
      gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_3D, air);
      const things = c => {
        gl.bindVertexArray(solids.v); solid.use().mat('cam', c).set('paint[0]', PAINT).set('skin[0]', SKIN).whole('base', 0); gl.drawArrays(gl.TRIANGLES, ...pieces);
        solid.whole('base', 16); gl.drawArraysInstanced(gl.TRIANGLES, ...can, N); solid.whole('base', 32); gl.drawArraysInstanced(gl.TRIANGLES, ...yoke, N);
        solid.whole('base', 47); gl.bindVertexArray(rope.v); gl.drawArrays(gl.TRIANGLES, 0, edge / NUM);
        gl.bindVertexArray(solids.v); glass.use().mat('cam', c).set('glowing[0]', glowing).whole('base', 16); gl.drawArraysInstanced(gl.TRIANGLES, ...lens, N);
        gl.bindVertexArray(drape.v); cloth.use().mat('cam', c); gl.drawArrays(gl.TRIANGLES, 0, drape.n);
      };
      const { w, h, flat, whole, fog, clear, twin, glows } = big, px = t => [1 / t.w, 1 / t.h];
      // 2. The stage upside down, small, for the shine on the boards.
      into(twin); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); things(M.mul(C, [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
      // 3. The stage.
      into(big); gl.clearColor(0.002, 0.005, 0.01, 40); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); things(C);
      boards.use().mat('cam', C).set('px', px(big)).tex('twin', twin.tex, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, big.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flat.fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      // 4. The haze, and both together, with the light held down behind words.
      gl.disable(gl.DEPTH_TEST); into(fog); haze.use().set('px', px(fog)).tex('scene', flat.tex, 0); quad(); into(clear); smooth.use().tex('src', fog.tex, 0); quad(); shade();
      into(whole); join.use().set('px', px(whole)).set('pool[0]', pools).set('tall', h).set('thin', small ? 0.044 : 0.062).set('cap', small ? 0.08 : 0.13).tex('scene', flat.tex, 0).tex('beams', clear.tex, 1); quad();
      // 5. The glow.
      down.use(); glows.forEach((g, i) => { into(g); down.set('px', px(g)).set('cut', i ? 0 : 1.1).tex('src', (i ? glows[i - 1] : whole).tex, 0); quad(); });
      up.use(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = glows.length - 1; i > 0; i--) { into(glows[i - 1]); up.set('px', px(glows[i - 1])).set('sp', px(glows[i])).tex('src', glows[i].tex, 0); quad(); }
      gl.disable(gl.BLEND); into(null); finish.use().set('px', px(big)).set('amount', 0.12).set('expo', 1.05).set('time', t % 7).tex('scene', whole.tex, 0).tex('glow', glows[0].tex, 1); quad();
    }
    return draw;
  }
})();
