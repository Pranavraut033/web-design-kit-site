// "The whole crew has a lamp": a dark stage the evening before opening night. Fifteen jobs, fifteen lamps on one hanging bar.
// Classic script. Uses Flow (../flow-2026-12-27/core.js), World and Arc (space.js) and names from site/site.js.
(() => {
  const $ = q => document.querySelector(q), el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
  const bench = $('#bench'), hero = $('.hero'), compare = $('.compare'), install = $('.install'), jobs = $('.jobs'), finder = $('.finder'), app = $('#app'), h1 = $('.title h1');
  const names = [...jobs.querySelectorAll('li')], N = names.length, FOLLOW = 15;   // FOLLOW: the sixteenth lamp, the one in the visitor's hand
  const mix = (a, b, k) => a + (b - a) * k, mix3 = (a, b, k) => a.map((v, i) => mix(v, b[i], k)), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = x => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));
  const sag = u => (Math.cosh(1.6 * u) - 1) / (Math.cosh(1.6) - 1);   // a hanging cable, 0 in the middle and 1 at both ends

  // ---------- The page's own words and boxes ----------
  Flow.style(`
    html { background: #050d18; overflow-x: clip; }
    .pegbar { background: rgb(7 17 30 / 0.99); }
    .hero, .install { background: none; } .hero { --board-line: #3d5a78; }
    .pegbar, .hero, .install { --on-board-2: #c3d3e2; }
    .hero > .wrap { max-width: 1240px; padding-block: 0; }
    .title { grid-template-columns: minmax(0, 1fr) 452px; grid-template-rows: auto auto 1fr; gap: 0 40px; min-height: calc(100svh - var(--bar)); }
    .title h1 { grid-column: 1; margin-top: clamp(110px, 17.2svh, 164px); max-width: 7.6em; font-size: clamp(42px, 6.7vw, 94px); line-height: 0.98; text-wrap: balance; }
    .title h1 .line { display: inline; }
    .bend { display: inline-block; will-change: transform; }
    .title h1 .bend { transition: color 1.1s cubic-bezier(0.16, 1, 0.3, 1) var(--late); }
    .unlit .title h1 .bend { color: #ccd0d4; transition-duration: 0.5s; } .unlit .title h1 em .bend { color: #c9b98e; }
    .lede { position: relative; width: fit-content; padding-top: 30px; } .lede p { max-width: 31ch; font-size: 18px; line-height: 1.42; } .lede .actions { margin-top: 20px; }
    .slate { width: fit-content; border: 0; margin-top: 20px; padding: 0; position: relative; }
    .bench { grid-column: 2; grid-row: 1 / 4; margin-top: clamp(96px, 15svh, 132px); position: relative; }
    .bench .room { height: 396px; } .bench .say { min-height: 3em; font-size: 15px; }
    .bench .made-up { max-width: 52ch; margin-top: 20px; } .bench .app { z-index: 1; } .bench .made-up { z-index: 2; }
    /* Most of the shade under words is made in the picture ("pool" in the last shader): the light itself is weaker there. This is only the last bit, over the glow. */
    .lede::before, .title h1::before, .throw::before, .say::before, .slate::before, .made-up::before, .shade::before { content: ""; position: absolute; z-index: -1; inset: -10px -24px; pointer-events: none; border-radius: 40px; filter: blur(20px); background: rgb(5 12 22 / var(--shade, 0.16)); }
    .title h1, .throw, .say, .slate, .made-up, .shade { position: relative; z-index: 0; }
    .title h1 { width: fit-content; } .made-up::before { --shade: 0.24; inset: -2px -18px -8px; filter: blur(13px); } .bench .made-up { color: #fff; } .title h1 { z-index: 1; } .title h1::before { content: none; } .throw::before { inset: 20px 10px; } .throw > span { opacity: 1; } .lede { z-index: 0; }
    /* The app is one of the pieces on the stage: a thick card with its own edge, and the lamps catch that edge. */
    .bench:not(.plain) .app { border-radius: 16px; box-shadow: inset 0 1px 0 #fff, 0 7px 0 #d9c39c, 0 8px 1px #8a6a3c, 0 0 0 1px rgb(255 236 190 / 0.5), 0 -10px 60px rgb(255 190 96 / 0.34), 0 34px 60px rgb(0 4 10 / 0.7); transition: box-shadow 1.2s cubic-bezier(0.16, 1, 0.3, 1); }
    .plain .app { box-shadow: 0 16px 40px rgb(0 0 0 / 0.3); }
    .open-stage { height: 78svh; }

    .compare { position: relative; max-width: 1240px; padding-top: 24px; } .compare h2 { max-width: 12em; margin-left: 5%; }
    .compare h2, .install h2, .galleryhead { color: #fff; --shade: 0.16; }
    .compare .picks { margin-left: 9%; } .compare .picks label:not(:has(:checked)) { color: #d3e0ec; border-color: #55708c; background: rgb(6 15 27 / 0.8); } .compare .picks label:has(:checked) { background: var(--brass); border-color: var(--brass); color: var(--on-brass); }
    .pair > p { margin-left: 9%; color: #c3d3e2; position: relative; z-index: 0; } .pair > p q { color: #fff; } .pair > p::before, .compare .note::before, .install > .wrap > div:first-child::before, #eggs::before, #tried::before, #q-status:not(:empty)::before, #none::before, #gallery .label::before, .foot::before { content: ""; position: absolute; z-index: -1; pointer-events: none; inset: -8px -24px; border-radius: 40px; filter: blur(20px); background: rgb(5 12 22 / 0.16); }
    .stage:not(:modal) { border-radius: 16px; border-color: rgb(255 236 200 / 0.35); box-shadow: 0 8px 0 rgb(120 132 146 / 0.55), 0 0 70px rgb(255 190 110 / 0.16), 0 50px 90px rgb(0 4 10 / 0.7); }
    .compare .note { margin-left: 9%; max-width: 66ch; color: #c3d3e2; position: relative; z-index: 0; } .compare .note a { color: var(--brass); }

    .install { margin-top: 26svh; } .install > .wrap { display: block; padding-block: 0; max-width: 1240px; }
    .install > .wrap > div:first-child { position: relative; z-index: 0; width: min(100%, 520px); margin-left: 3%; }
    .install p { max-width: 46ch; }
    .jobs { position: relative; height: var(--run, 300svh); margin: 34svh calc(50% - 50vw) 0; width: 100vw; }
    .rig { position: sticky; top: 0; height: 100svh; overflow-x: clip; }
    .rig h3 { position: absolute; left: 0; right: 0; bottom: 74px; margin: 0; text-align: center; font-size: clamp(30px, 4.4vw, 58px); letter-spacing: -0.035em; line-height: 1; font-weight: 780; }
    .rig > p { position: absolute; left: 0; right: 0; bottom: 18px; margin: 0; max-width: none; text-align: center; }
    .rig > p a { position: relative; padding: 10px 16px; border-radius: 22px; background: rgb(6 15 27 / 0.82); }
    .rig ol { columns: auto; margin: 0; }
    .rig li { position: absolute; left: 0; top: 0; padding: 0; border: 0; line-height: 1; white-space: nowrap; color: #a9bbcc; transition: color 0.9s cubic-bezier(0.16, 1, 0.3, 1), text-shadow 0.9s cubic-bezier(0.16, 1, 0.3, 1); text-shadow: 0 0 10px #050d18, 0 0 4px #050d18; }
    .rig li::before { display: block; width: auto; margin-bottom: 5px; font-size: 11px; text-align: center; color: inherit; }
    .rig li.lit { color: #fff; text-shadow: 0 0 22px var(--gel), 0 0 6px #050d18; }

    .rig li::after { content: ""; position: absolute; z-index: -1; inset: -6px -14px -10px; border-radius: 14px; filter: blur(8px); background: rgb(5 12 22 / 0.54); } .install { margin-top: 52svh; }
    .finder { background: none; border-color: transparent; transition: background-color 0.5s cubic-bezier(0.16, 1, 0.3, 1), translate 220ms ease-out, top 220ms ease-out; } .finder.stuck { background: rgb(7 17 30 / 0.97); border-color: #22384f; }
    /* Until the row of groups sticks to the top it is loose labels on a wave, with no band behind it. */
    .finder .tabs button { transition: transform 0.7s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.5s; } .finder:not(.stuck) .tabs button:not([aria-pressed="true"]) { background: rgb(7 17 30 / 0.84); border-radius: 18px; transform: translateY(calc(var(--bob, 0) * 5px)); }
    .finder { --muted: #b4c6d6; --text: #fff; --border: #35506b; --surface: #0f2236; --surface-2: #16304a; --primary: #F0C25A; --on-primary: #1A1206; }
    #gallery { position: relative; } .sheets { isolation: isolate; }
    .galleryhead { max-width: 13em; margin-top: 22svh; position: relative; } .shade.galleryhead { z-index: 1; }
    #eggs, #tried, #q-status, #none, .foot, #gallery .label { color: #c3d3e2; position: relative; z-index: 0; } #eggs summary, .foot a, #none button { color: var(--brass); } #none button { border-color: var(--brass); } .eggs li { border-color: #35506b; } .eggs li.got { color: #fff; }
    #gallery .label { --rule: transparent; font: 750 clamp(26px, 3.4vw, 44px)/1.05 var(--sans); letter-spacing: -0.03em; text-transform: none; color: #fff; margin-bottom: 36px; }
    #eggs, #tried, #gallery .label { width: fit-content; }
    .sheets { clear: both; margin-top: 56px; --across: min(calc(100vw - 48px), 1440px); width: var(--across); margin-left: calc(50% - var(--across) / 2); } #gallery section[data-section] { padding: 0; margin: 0; } #gallery .label { margin-top: 0; }
    @media (min-width: 1000px) { .galleryhead { width: 9.2em; } #eggs, #tried { float: right; clear: right; width: 340px; } #eggs { margin-top: calc(clamp(32px, 4.6vw, 58px) * -2.6); } #eggs-start { min-height: 0; } #tried { margin-top: -66px; } #tried::before { content: none; } #eggs::before { bottom: -96px; } }
    .sheet { box-shadow: 0 5px 0 rgb(120 132 146 / 0.5), 0 0 44px rgb(255 196 120 / 0.13), 0 30px 60px rgb(0 4 10 / 0.6); border-radius: 12px; }
    .foot { padding-top: 90px; }
    /* The last card is made like the bakery app: warm, thick, its edge in the lamps, and not in the middle. */
    .support { --surface: #FFFAF0; --text: #35231A; --muted: #705B4C; --primary: #A8431F; --on-primary: #fff; color: #35231A; color-scheme: light; position: relative; z-index: 1; width: min(100%, 760px); margin-left: min(17%, calc(100% - min(100%, 760px))); border: 0; border-radius: 18px 18px 18px 6px; box-shadow: inset 0 1px 0 #fff, 0 7px 0 #d9c39c, 0 8px 1px #8a6a3c, 0 -10px 60px rgb(255 190 96 / 0.3), 0 34px 60px rgb(0 4 10 / 0.7); }
    @media (min-width: 1000px) { .foot > * { transform: translateY(calc(var(--bob, 0) * 9px)); } .foot { row-gap: 30px; } }
    .nolight .jobs, .nolight .rig { height: 46svh; min-height: 330px; } .nolight .jobs { margin-top: 12svh; } .nolight .install { margin-top: 18svh; } .nolight .open-stage { height: 14svh; }
    .cable { position: absolute; inset: 0; width: 100%; height: 100%; } .cable path { fill: none; stroke: #6f859b; stroke-width: 2; }
    .nolight .rig h3 { z-index: 1; } .nolight .rig li::after { inset: 100% auto auto 50%; width: 130px; height: 120px; margin: 8px 0 0 -65px; border-radius: 0; filter: none; background: radial-gradient(50% 100% at 50% 0, var(--gel), transparent); opacity: 0.42; }
    .nolight body { background: radial-gradient(60% 50% at 70% 20%, #1b3a5a, transparent), radial-gradient(50% 40% at 20% 70%, #33240f, transparent), #050d18 !important; background-attachment: fixed !important; }
    @media (max-width: 999px) {
      .title { grid-template-columns: minmax(0, 1fr); grid-template-rows: none; } .bench, .slate { grid-column: 1; grid-row: auto; }
      .title h1 { margin-top: 118px; font-size: clamp(44px, 12.4vw, 84px); } .lede p { font-size: 17px; max-width: 44ch; }
      .bench { margin-top: 6px; } .bench .room { height: 424px; } .slate { margin-top: 28px; }
      .open-stage { height: 74svh; } .nolight .jobs, .nolight .rig { height: 78svh; } .compare h2, .compare .picks, .pair > p, .compare .note { margin-left: 0; }
      .rig h3 { bottom: 64px; }
    }
    @media (prefers-reduced-motion: reduce) { .title h1 .bend, .rig li, .bench .app { transition: none !important; } }
  `);
  hero.append(Object.assign(el('div', 'open-stage')));
  const rig = el('div', 'rig'); rig.append(...jobs.childNodes); jobs.append(rig);
  // Big headings ride a wave, word by word. The words stay one text for a screen reader.
  const bent = [h1, $('#compare-h'), $('#install-h'), $('.rig h3'), $('.galleryhead')].map(h => {
    const walk = document.createTreeWalker(h, NodeFilter.SHOW_TEXT), texts = []; while (walk.nextNode()) texts.push(walk.currentNode);
    const words = []; texts.forEach(t => { if (!t.data.trim()) return; const bits = document.createDocumentFragment(); t.data.split(/(\s+)/).forEach(w => { if (!w) return; if (/^\s+$/.test(w)) bits.append(' '); else { const s = el('span', 'bend'); s.textContent = w; s.style.setProperty('--late', words.length * 0.13 + 's'); words.push(s); bits.append(s); } }); t.replaceWith(bits); });
    if (h !== h1) h.classList.add('shade'); return { h, words };
  });
  function bend() {
    bent.forEach(({ h, words }) => { const size = parseFloat(getComputedStyle(h).fontSize), long = size * 6.2, high = size * 0.13;
      words.map(w => [w, w.offsetLeft + w.offsetWidth / 2, w.offsetTop]).forEach(([w, x, y]) => { const a = x / long * Math.PI * 2 + y / size * 0.55; w.style.transform = `translateY(${(high * Math.sin(a)).toFixed(1)}px) rotate(${(Math.atan(high * Math.cos(a) * 6.283 / long) * 57.3).toFixed(2)}deg)`; }); });
  }
  // ---------- The cards: where they lie, and how they travel ----------
  // Arc (space.js) has lanes of one width. Here every card has its own width and settles as high as it can near a slow double sine,
  // so there are no columns, nothing overlaps, and the next group begins beside the end of the last one. Uses Arc's state and chance.
  const box = $('.sheets'), { state, chance } = Arc, tops = new Map(), slot = document.querySelectorAll('.compare .slot'), wave = y => 0.62 * Math.sin(y / 690) + 0.38 * Math.sin(y / 1117 + 1);
  let asked = false, was = -1, kept = '', laid = []; const live = new Set();
  function lay() {
    asked = false; const flat = box.classList.contains('flat'), w0 = box.clientWidth, one = w0 < 640;
    const G = flat ? [[box, sheets.filter(s => !s.hidden)]] : [...box.querySelectorAll('section[data-section]:not([hidden]) .grid')].map(g => [g, [...g.children].filter(s => state.has(s) && !s.hidden), g.parentElement.querySelector('.label')]);
    const key = [w0, flat, ...G.map(([, c]) => c.map(s => state.get(s).i))].join(), same = key === kept; kept = key;   // the same cards keep their place from left to right, so opening one only moves what is below it
    let nth = 0; if (!same) for (const [, cards] of G) for (const s of cards) { const c = state.get(s), q = nth++ % 13; c.w = one ? w0 : Math.round(Math.min(w0, q === 4 || q === 10 ? clamp(w0 * 0.44, 420, 600) : clamp(w0 * (0.25 + 0.16 * chance(c.i)), Math.min(316, (w0 - 22) / 2 | 0), 480))); s.style.width = c.w + 'px'; }
    const heads = G.map(([, cards, label]) => { cards.forEach(s => { state.get(s).h = s.offsetHeight; }); return label ? [label.offsetWidth, label.offsetHeight + (one ? 26 : 34)] : [0, 0]; });
    const put = [], foot = (x, w, gap) => put.reduce((m, p) => p.x < x + w + gap && p.x + p.w + gap > x ? Math.max(m, p.end) : m, 0); let last = null, end = 0, again = false;
    // The highest free place, near the curve, without leaving slits that no card fits. A card may give up some width to fit in.
    const least = Math.min(316, (w0 - 22) / 2 | 0), settle = (want, min, low, gap, aim, pull) => { let best; const far = Math.max(0, w0 - min); for (let q = 0; q < far + 13; q += 13) { const x = Math.min(q, far), y = Math.max(low, foot(x, min, 22) + gap); let l = 0, r = w0; for (const p of put) if (p.end + gap > y) { if (p.x + p.w <= x) l = Math.max(l, p.x + p.w + 22); else r = Math.min(r, p.x - 22); }
      const w = Math.min(want, r - x), lost = [x - l, r - x - w].reduce((m, q) => m + (q < least + 22 ? q : 0), 0), cost = y + pull * Math.abs(x + w / 2 - aim(y)) + 0.6 * lost + 0.5 * (want - w) + (/* no column: not the same left edge as the card above */ put.some(p => Math.abs(p.x - x) < 24 && y - p.end < gap + 60) ? 130 : 0); if (!best || cost < best.cost) best = { x, y, w, cost }; } return best; };
    G.forEach(([el, cards, label], g) => {
      let top = 0, low = 0;
      if (label) { const [lw, lh] = heads[g], at = one ? { x: 0, y: end + (g ? 70 : 0) } : settle(lw, lw, g ? end - 260 : 0, g ? 60 : 0, () => w0 * (0.5 + 0.42 * Math.sin(g * 2.3 - 1.9)), g ? 0.16 : 1); label.style.marginLeft = at.x + 'px'; put.push({ x: at.x - 12, w: lw + 24, end: at.y + lh - 34 }); top = at.y + lh; low = at.y + (one ? lh : 10); if (last) last.el.style.height = Math.max(1, at.y - last.top) + 'px'; }
      cards.forEach((s, n) => { const c = state.get(s), gap = 30 + 34 * chance(c.i + 4), start = one ? low : low + (n < 3 ? 44 * (1 - Math.cos(n * 2.1 + 0.4)) : 0);
        const at = one ? { x: 0, y: Math.max(low, end && n ? end + 38 : low) } : same ? { x: c.x, y: Math.max(start, foot(c.x, c.w, 22) + gap) } : settle(c.w, Math.min(c.w, least), start, gap, y => w0 * (0.5 + 0.34 * wave(y)), 0.3);
        if (at.w && at.w !== c.w) { c.w = at.w; s.style.width = at.w + 'px'; again = true; } c.x = at.x; c.y = at.y - top; put.push({ x: at.x, w: c.w, end: at.y + c.h }); if (put.length > 16) put.shift();   // cards further back are long covered
        end = Math.max(end, at.y + c.h); });
      last = { el, top };
    });
    if (last) last.el.style.height = Math.max(1, end - last.top) + 'px';
    if (again) return lay();   // some cards got narrower and so taller: drop them all once more, from the same places
    tops.clear(); laid = []; G.forEach(([el, cards]) => { const top = el.getBoundingClientRect().top + scrollY; tops.set(el, top); cards.forEach(s => laid.push([s, top])); }); was = -1; travel(true);
  }
  // How a thing goes by: out of the fog on a curve, turning to face you, flat and still while it can be used, then round and away.
  const sway3 = (mid, h, side, across, still) => {
    const u = mid / innerHeight, a = still ? 0 : Math.max(0, Math.abs(u) - Math.max(0.2, h / innerHeight / 2 - 0.16)), e = Math.sign(u), bow = Math.sin(Math.min(1.6, a) * Math.PI * 0.62), sink = Math.exp(Math.min(1.1, a) * 2.2) - 1, slim = innerWidth < 640;
    return { a, x: side * across * (slim ? 0.1 : 0.2) * bow * bow, y: e * sink * 26, z: -sink * (slim ? 60 : 130), rx: -e * 16 * (1 - Math.exp(-a * 2)), ry: -side * (slim ? 12 : 38) * (1 - Math.exp(-a * 2.6)), rz: side * e * 5 * bow };
  };
  const pin = (e, q) => { e.style.transform = `perspective(1300px) translate3d(${q.x.toFixed(2)}px, ${q.y.toFixed(2)}px, ${q.z.toFixed(2)}px) rotateX(${q.rx.toFixed(2)}deg) rotateY(${q.ry.toFixed(2)}deg) rotateZ(${q.rz.toFixed(2)}deg)`; };
  function place(s) {
    const c = state.get(s), el = box.classList.contains('flat') ? box : s.parentElement, top = tops.get(el); if (top === undefined) return;
    const side = c.x + c.w / 2 < el.clientWidth / 2 ? -1 : 1, q = sway3(top + c.y + c.h / 2 - scrollY - innerHeight * 0.54, c.h, side, el.clientWidth, calm.matches || s.contains(document.activeElement)); let op = Math.exp(-((q.a * 1.45) ** 2)); q.x += c.x; q.y += c.y;
    if (c.birth) { const n = Math.max(0, World.time - c.birth - c.wait), k = Math.exp(-n * 4.2); if (k < 0.004) c.birth = 0; else { q.x += side * el.clientWidth * 0.3 * k * Math.cos(n * 3.1); q.y += 240 * k * Math.sin(n * 3.1 + 0.6); q.z -= 620 * k; q.ry += side * 60 * k; op *= 1 - Math.exp(-n * 5); } }   // new cards curl in and settle
    pin(s, q); s.style.opacity = op.toFixed(3); s.style.zIndex = 100 - Math.round(Math.min(1.5, q.a) * 60); s.style.pointerEvents = op < 0.35 ? 'none' : ''; c.a = q.a;
  }
  function travel(all) {
    const still = Math.abs(scrollY - was) < 0.4; was = scrollY;
    if (all) live.clear();   // worked out from the layout itself, so a card is never missing after a long jump
    laid.forEach(([s, top]) => { const c = state.get(s), y = top + c.y - scrollY, near = y < innerHeight * 1.5 && y + c.h > -innerHeight * 0.5; if (all || near || live.has(s)) { const f = near && s.contains(document.activeElement); if (all || !still || c.birth || f !== c.focus) { c.focus = f; place(s); } } if (near) live.add(s); else live.delete(s); });
    if (!still && !calm.matches) slot.forEach(e => { const p = e.parentElement, b = p.offsetParent && p.getBoundingClientRect(); if (b && b.bottom > -300 && b.top < innerHeight + 300) pin(e, sway3(b.bottom - e.offsetHeight / 2 - innerHeight * 0.54, e.offsetHeight, 1, 380, e.contains(document.activeElement))); });
  }
  const relay = () => { if (!asked) { asked = true; requestAnimationFrame(lay); } };
  lay(); { const size = new ResizeObserver(relay); sheets.forEach(s => size.observe(s)); size.observe(document.body); addEventListener('resize', relay); }
  document.fonts.ready.then(() => { kept = ''; lay(); });
  { const original = window.show; window.show = function (...a) { const out = original.apply(this, a); lay(); return out; }; }
  Flow.onChange(cards => { if (calm.matches) return; cards.forEach((s, n) => Object.assign(state.get(s), { birth: World.time || 0.001, wait: 0.35 * (1 - Math.exp(-n * 0.45)) })); travel(true); });
  { const e = document.getElementById(location.hash.slice(1)); if (e?.classList.contains('sheet')) e.scrollIntoView({ behavior: 'instant' }); }
  if (!calm.matches) Flow.add({ draw: () => travel(false) });
  // The row of groups, and the names on the cable, know where they are on the page.
  document.querySelectorAll('.tabs button:not(.move), .foot > *').forEach((b, i) => b.style.setProperty('--bob', (0.72 * Math.sin(i * 0.95) + 0.28 * Math.sin(i * 2.2)).toFixed(2)));
  const list = rig.querySelector('ol');
  function follow() {
    finder.classList.toggle('stuck', finder.getBoundingClientRect().top <= $('.pegbar').offsetHeight + 2); if (calm.matches || World.failed) return;
    // The names come down onto the bar when it is in place, so they never cross the lit card.
    const off = Math.max(0, jobs.getBoundingClientRect().top), v = ease(1 - off / (innerHeight * 0.3)); list.style.transform = off ? `translateY(${(-off - 60 * (1 - v) ** 2).toFixed(1)}px)` : ''; list.style.opacity = v.toFixed(3);
  }
  follow(); addEventListener('scroll', follow, { passive: true }); addEventListener('resize', follow);


  // ---------- The lever: whose hand was it? ----------
  let theirs = false; ['pointerdown', 'keydown', 'focusin'].forEach(k => bench.addEventListener(k, () => { theirs = true; }, true));
  const unlit = () => bench.classList.contains('plain'), wake = () => { if (unlit() && !theirs) bench.querySelector('[data-side="1"]').click(); };
  new IntersectionObserver(([e]) => { if (!e.isIntersecting && e.boundingClientRect.top < 0) wake(); }).observe($('#lever'));   // the lever is out of reach, so the crew takes over
  let turned = 0, clock = 0; const swing = Array.from({ length: 16 }, () => ({ x: 0, z: 0, vx: 0, vz: 0 }));
  const lever = () => { document.documentElement.classList.toggle('unlit', unlit()); turned = clock; swing.forEach((s, i) => { s.vx += (i % 2 ? 0.5 : -0.4); s.vz += 0.35 * Math.sin(i * 2.3); });
    if (calm.matches) World.render(); };
  new MutationObserver(lever).observe(bench, { attributeFilter: ['class'] });

  // ---------- Where the camera stands, by place on the page ----------
  let W = innerWidth, H = innerHeight, small = W < 1000, shots = [], Y = {};
  const topOf = e => e.getBoundingClientRect().top + scrollY;
  function measure() {
    W = document.documentElement.clientWidth; H = innerHeight; small = W < 1000; jobs.style.setProperty('--run', calm.matches ? '170svh' : small ? '320svh' : '330svh');
    Y = { bench: topOf(bench), open: topOf($('.open-stage')), cmp: topOf(compare), slot: topOf(compare) + compare.offsetHeight * 0.5, inst: topOf(install), jobs: topOf(jobs), end: topOf(jobs) + jobs.offsetHeight, gal: topOf(finder) };
    // az: angle round the pieces. far: distance. up: eye height. sx, sy: slides the picture inside the frame. asm: 0 the pieces stand apart, 1 put together. rigged: which bar the lamps hang on.
    const S = small ? [
      { y: 0, az: 0, far: 12.5, up: 1.7, sx: 0, sy: -0.55, asm: 0, turn: 0, rigged: 0, hero: 1 },
      { y: Math.max(200, topOf(bench) - H * 0.78), az: 0.16, far: 12, up: 1.6, sx: -0.12, sy: -0.06, asm: 0, turn: 0.2, rigged: 0, hero: 0.6 },
      { y: Y.open - H * 0.4, az: -0.14, far: 17, up: 1.7, sx: -0.04, sy: -0.12, asm: 0, turn: 0.3, rigged: 0 },
    ] : [
      { y: 0, az: 0, far: 9.6, up: 1.75, sx: 0.13, sy: -0.2, asm: 0, turn: 0, rigged: 0, hero: 1 },
      { y: Y.open - H * 0.12, az: -0.42, far: 8.1, up: 1.35, sx: 0, sy: -0.12, asm: 0, turn: -0.25, rigged: 0 },
    ];
    S.push({ y: Y.slot - H * 0.5, az: 0.62, far: 10.5, up: 2.2, sx: -0.1, sy: 0.2, asm: 0, turn: 0.4, rigged: 0.1 },
      { y: Y.inst - H * (small ? 0.6 : 0.22), az: -0.34, far: small ? 12 : 10.4, up: 1.5, sx: small ? -0.1 : 0.54, sy: small ? 0.0 : -0.2, asm: 0.06, turn: 0.5, rigged: 0.6 },
      { y: Y.jobs - H * 0.32, az: -0.12, far: small ? 13 : 9.2, up: 1.55, sx: 0.04, sy: small ? -0.4 : -0.22, asm: 1, turn: 0.5, rigged: 0.8 },
      { y: Y.jobs - 4, az: 0, far: small ? 14 : 9.4, up: 1.6, sx: 0, sy: small ? -0.53 : -0.22, asm: 1, turn: 0.42, rigged: 1 },
      { y: Y.end - H, az: 0, far: small ? 14 : 9.4, up: 1.6, sx: 0, sy: small ? -0.53 : -0.22, asm: 1, turn: -0.4, rigged: 1 },
      { y: Y.gal + H * 0.4, az: 0.2, far: small ? 12 : 14.5, up: 2.1, sx: small ? 0 : 0.13, sy: -0.1, asm: 1, turn: 0.05, rigged: 2 });
    S.forEach(q => { q.hero ??= 0; }); shots = S.sort((a, b) => a.y - b.y); compose(); hang(); names.forEach((li, i) => { const c = cable(i, 1); li.style.fontSize = (small ? clamp(W / 27, 13, 20) : clamp(W / 1280 * mix(15.5, 21, Math.abs(c.u) ** 1.6), 13, 30)).toFixed(1) + 'px';
      const drop = small ? -22 : -26; li.style.transform = `translate(${c.x.toFixed(1)}px, ${(c.y + drop).toFixed(1)}px) translate(-50%, -100%) rotate(${c.a.toFixed(3)}rad)`; });
    bend();
  }
  // The first picture: the pieces hang in the gap between the words and the app, one below the other along a sine, each one whole. Measured on the page, so it fits any width.
  const HERO = [];
  function compose() {
    const v = view(shots[0]), box = e => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, y: b.top + scrollY, b: b.bottom + scrollY }; }, words = box($('.lede')), right = box(bench).l, top = box(h1), sw = box($('.throw'));
    const wide = [3.5, 2.2, 2, 1, 3, 2.1], tall = [2.4, 0.8, 0.98, 1, 0.56, 1.3], one = (i, x, y, w, d, turn) => { const s = w / W * 2 * d * v.T * v.asp / wide[i], p = v.at(x, y, d); p[1] = Math.max(p[1], tall[i] * s / 2 + 0.03); HERO[i] = [p, turn, s]; };
    if (small) { const x = W - Math.min(74, W * 0.19), g = top.y; one(5, x, g + 12, W * 0.27, 11.6, [-0.3, -0.05, 0.06]); one(2, x + 6, g + 142, W * 0.2, 11, [-0.2, -0.1, -0.1]); one(0, W * 0.5, sw.y + 60, W * 0.66, 13.4, [0.1, -0.12, 0.03]); one(1, W * 0.8, sw.y - 4, W * 0.3, 11.2, [0.2, -0.1, -0.06]); one(4, W * 0.24, sw.b - 6, W * 0.4, 11, [0.1, -0.1, 0.08]); }
    else { const l = words.r, g = right - l, x = l + g * 0.5, y = words.y; const cy = y - parseFloat(getComputedStyle(h1).fontSize) * 0.98, past = Math.max(...bent[0].words.map(e => box(e)).filter(q => q.b > cy - g * 0.13 && q.y < cy + g * 0.13).map(q => q.r), 0), pw = Math.min(g * 0.54, Math.max(g * 0.36, right - past - 34));   // the panel keeps clear of the line beside it
      one(5, right - 12 - pw / 2, cy, pw, 9.3, [-0.22, -0.02, 0.05]); one(0, x + g * 0.04, y + H * 0.155, g * 0.86, 10.8, [0.24, -0.1, -0.035]); one(2, x - g * 0.12, y + H * 0.06, g * 0.54, 8.9, [0.24, -0.14, 0.1]); one(4, x + g * 0.05, y + H * 0.185, g * 0.72, 8.7, [0.12, -0.12, -0.07]); one(1, x - g * 0.03, Math.min(H - 84, y + H * 0.31), g * 0.66, 8.3, [0.2, -0.12, 0.05]); }
  }
  const failed = World.failed, FOV = () => small ? 0.72 : 0.6;
  function shot(y) {
    let i = 0; while (i < shots.length - 2 && y > shots[i + 1].y) i++; const a = shots[i], b = shots[i + 1], k = ease((y - a.y) / Math.max(1, b.y - a.y)), o = {}; for (const q in a) o[q] = mix(a[q], b[q], k);
    if (y > b.y) { const q = (y - b.y) / H; o.az += 0.3 * Math.sin(q * 0.23) + 0.1 * Math.sin(q * 0.61); o.up += 0.5 * (1 - Math.cos(q * 0.31)); o.turn = o.az + 0.5 * Math.sin(q * 0.23 + 0.4) - 0.19; }
    return o;
  }
  function view(o, drift = 0) {
    const az = o.az + drift, eye = [Math.sin(az) * o.far, o.up, Math.cos(az) * o.far], fwd = [-Math.sin(az), 0, -Math.cos(az)], right = [Math.cos(az), 0, -Math.sin(az)], T = Math.tan(FOV() / 2), asp = W / H;
    return { eye, fwd, right, T, asp, sx: o.sx, sy: o.sy,
      at: (px, py, d) => { const x = (px / W * 2 - 1 - o.sx) * d * T * asp, y = (1 - py / H * 2 - o.sy) * d * T; return [eye[0] + right[0] * x + fwd[0] * d, eye[1] + y, eye[2] + right[2] * x + fwd[2] * d]; },
      to: p => { const q = p.map((v, i) => v - eye[i]), d = q[0] * fwd[0] + q[2] * fwd[2], x = (q[0] * right[0] + q[2] * right[2]) / (d * T * asp) + o.sx, y = q[1] / (d * T) + o.sy; return [(x + 1) / 2 * W, (1 - y) / 2 * H, d]; } };
  }
  // The bar is drawn once in screen pixels for each place, then hung in the space at that point. So a name and its lamp share one curve.
  const rows = () => small ? [5, 5, 5] : [15];
  function curve(r, u, k) {   // k: 0 hero, 1 the jobs, 2 the gallery
    const R = rows().length, s = sag(u);
    if (k === 1) { const v = u * (0.84 + 0.16 * u * u); return small ? { x: W * (0.5 + 0.405 * u), y: 104 + r * H * 0.165 + 20 * (1 - s), d: mix(12.6 - r * 0.3, 9.6, s) } : { x: W * (0.5 + 0.455 * v), y: H * 0.165 + H * 0.1 * (1 - s), d: mix(12, 6.6, s ** 0.8) }; }
    if (k === 2) return { x: W * (0.5 + 0.62 * u + (r - 1) * 0.08 * (R > 1)), y: H * (0.1 + 0.05 * r + 0.12 * (1 - s)), d: mix(15, 11, s) };
    return small ? { x: W * (0.5 + (0.5 + r * 0.06) * u), y: 53 + r * 17 + 14 * (1 - s), d: mix(17 - r * 1.2, 10, s) } : { x: W * (0.5 + 0.55 * u), y: 47 + H * 0.034 * (1 - s), d: mix(12.6, 5.2, s ** 0.8) };
  }
  const seat = i => { const R = rows(); let r = 0; while (i >= R[r]) i -= R[r++]; return [r, R[r] > 1 ? i / (R[r] - 1) * 2 - 1 : 0]; };
  const cable = (i, k) => { const [r, u] = seat(i), p = curve(r, u, k), q = curve(r, u + 0.01, k); return { ...p, u, a: Math.atan2(q.y - p.y, q.x - p.x) }; };
  const CUT = 28; let hung = [];
  function hang() { const eyes = [shots[0], shots.find(s => s.rigged === 1), shots.at(-1)].map(s => view(s)); hung = [0, 1, 2].map(k => rows().map((n, r) => Array.from({ length: CUT + 1 }, (_, j) => { const p = curve(r, j / CUT * 2 - 1, k); return eyes[k].at(p.x, p.y, p.d); }))); }
  function bar(r, u, k) { const f = clamp((u + 1) / 2) * CUT, j = Math.min(CUT - 1, f | 0), a = k | 0, b = Math.min(2, a + 1), q = k - a, p = s => mix3(hung[s][r][j], hung[s][r][j + 1], f - j); return q ? mix3(p(a), p(b), q) : p(a); }

  // ---------- Fifteen lamps ----------
  // gel: the colour in the frame. aim: where on the pieces. power: how hard. Warm from the left, cool from the right, gold last.
  const LAMPS = [['#fff0dc', [-0.9, 1.6, 0.4], 1.0], ['#ffd08a', [-1.6, 0.7, 0.6], 0.9], ['#ff9a6b', [0.2, 2.0, -0.4], 0.95], ['#ffe2bd', [-2.4, 0.2, 1.4], 0.7], ['#ffb347', [-0.7, 2.4, -0.3], 1.1],
    ['#7db4ff', [0.5, 1.2, -0.5], 1.4], ['#e8f2ff', [-0.2, 0.9, 0.2], 1.0], ['#ff8a4a', [1.0, 2.2, -0.2], 1.2], ['#ffc48c', [0.3, 0.4, 1.0], 1.0], ['#fff6ea', [-1.2, 1.2, 0.2], 0.9],
    ['#6fc3ff', [1.5, 1.6, -0.4], 1.3], ['#9fe0d6', [2.6, 0.3, 1.0], 0.7], ['#4d8dff', [0.8, 0.8, 0.4], 1.5], ['#dbe9ff', [-0.4, 1.7, 0.4], 0.9], ['#ffcf5c', [0.6, 1.4, 0.5], 1.3]]
    .map(([gel, aim, power]) => ({ gel: [1, 3, 5].map(i => (parseInt(gel.slice(i, i + 2), 16) / 255) ** 3.1), aim, power }));
  names.forEach((li, i) => li.style.setProperty('--gel', `rgb(${LAMPS[i].gel.map(v => Math.round(v ** 0.45 * 255)).join(' ')} / 0.9)`));
  const ORDER = [7, 5, 0, 12, 14, 8, 2, 10, 4, 1, 13, 6, 3, 9, 11], heat = new Float32Array(16), goal = new Float32Array(16); let grey = 1, knob = 1, moved = [0, 1.5, 0], before = 0;
  function goals() {
    const y = scrollY, p = (y - Y.jobs) / Math.max(1, Y.end - H - Y.jobs), dull = unlit();
    const place = y > Y.end - H * 0.35 ? 'gallery' : y > Y.jobs - H * 0.3 ? 'jobs' : 'stage';
    for (let i = 0; i < N; i++) {
      if (place === 'jobs') goal[i] = dull ? +(i === 0 && p > 0) : +(calm.matches || failed || p * (N + 1.6) > i + 0.15 );
      else if (dull) goal[i] = 0; else goal[i] = calm.matches || clock - turned > (theirs ? 1 : 0.45) * (0.12 + 0.115 * ORDER.indexOf(i)) ? 1 : 0;
      names[i].classList.toggle('lit', failed || place === 'jobs' && !!goal[i]);
    }
    goal[FOLLOW] = dull ? 0 : 1; return { place, dull, p };
  }
  // A filament: slow to warm, slower to die. Red goes first and leaves last, because colour and light both come from its heat.
  const filament = h => { const b = h ** 2.6; return [b * (0.25 + 0.75 * h ** 0.4), b * h ** 1.5, b * h ** 3.2]; };
  let screen = [];
  function step(d, t) {
    clock = t; const { place, dull } = goals(), k = tau => 1 - Math.exp(-d / tau);
    for (let i = 0; i < 16; i++) { heat[i] += (goal[i] - heat[i]) * k(goal[i] > heat[i] ? 0.34 : 0.62);
      const s = swing[i], w = 2.3 + 0.37 * Math.sin(i * 5.1), push = Flow.scrolled(i * 0.02) * 0.00022, q = screen[i];
      let ax = -w * w * s.x - 0.62 * s.vx + 0.05 * Math.sin(t * 0.83 + i), az = -w * w * s.z - 0.62 * s.vz + push + 0.06 * Math.sin(t * 0.61 + i * 1.7);
      if (q && World.pointer.inside) { const dx = (World.pointer.tx + 1) / 2 * W - q[0], dy = (1 - World.pointer.ty) / 2 * H - q[1], near = Math.exp(-(dx * dx + dy * dy) / 2600); s.vx += World.pointer.vx * near * d * 16; s.vz += World.pointer.vy * near * d * 16; }
      s.vx = clamp(s.vx + ax * d, -1.6, 1.6); s.vz = clamp(s.vz + az * d, -1.6, 1.6); s.x += s.vx * d; s.z += s.vz * d; }
    grey += ((dull ? 1 : 0) - grey) * k(dull ? 0.1 : 0.7); knob += ((dull ? -1 : 1) - knob) * k(0.16);
  }

  document.documentElement.classList.toggle('nolight', failed);
  measure(); const again = new ResizeObserver(() => requestAnimationFrame(measure)); again.observe(document.body); addEventListener('resize', measure); document.fonts.ready.then(measure);
  if (failed || calm.matches) { const still = () => { goals(); }; still(); addEventListener('scroll', still, { passive: true }); }
  if (failed) {   // no picture: the cable is drawn flat, and each name keeps a soft light of its own colour under it
    const cord = () => { rig.querySelector('.cable')?.remove(); const draw = rows().map((_, r) => Array.from({ length: 41 }, (_, j) => { const p = curve(r, j / 20 - 1, 1); return `${j ? 'L' : 'M'}${p.x.toFixed(1)} ${(p.y - 14).toFixed(1)}`; }).join('')).join(''); rig.insertAdjacentHTML('afterbegin', `<svg class="cable" aria-hidden="true"><path d="${draw}"/></svg>`); };
    cord(); addEventListener('resize', cord); return;
  }

  // ---------- Solid things ----------
  const { gl, M } = World, data = [], num = 9;   // position, normal, matrix index, colour index, kind
  // A slab with rounded corners (one radius each) and a rounded edge, in the middle of its own space.
  function slab(w, h, d, R, r, at = [0, 0, 0], m = 0, c = 0, fine = 9, kind = 0, tilt = 0) {
    const rad = Array.isArray(R) ? R : [R, R, R, R], out = [], B = fine > 4 ? 6 : 3, rings = [], ct = Math.cos(tilt), st = Math.sin(tilt);
    [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], q) => { for (let j = 0; j <= fine; j++) { const a = (q + j / fine) * Math.PI / 2; out.push([sx * (w / 2 - rad[q]), sy * (h / 2 - rad[q]), Math.cos(a), Math.sin(a), rad[q]]); } });
    for (const side of [1, -1]) for (let j = 0; j <= B; j++) { const f = (side > 0 ? j : B - j) / B * Math.PI / 2, off = r * (1 - Math.sin(f)); rings.push(out.map(([x, y, nx, ny, q]) => [x + nx * (q - off), y + ny * (q - off), side * (d / 2 - r * (1 - Math.cos(f))), nx * Math.sin(f), ny * Math.sin(f), side * Math.cos(f)])); }
    const put = v => { const y = v[1] * ct - v[2] * st, z = v[1] * st + v[2] * ct, b = v[4] * ct - v[5] * st, e = v[4] * st + v[5] * ct; data.push(v[0] + at[0], y + at[1], z + at[2], v[3], b, e, m, c, kind); }, n = out.length;
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const a = rings[i][j], b = rings[i][(j + 1) % n], e = rings[i + 1][j], f = rings[i + 1][(j + 1) % n]; [a, e, b, b, e, f].forEach(put); }
    for (const [ring, s] of [[rings[0], 1], [rings.at(-1), -1]]) for (let j = 0; j < n; j++) { const a = ring[j], b = ring[(j + 1) % n], mid = [0, 0, s * d / 2, 0, 0, s]; (s > 0 ? [mid, a, b] : [mid, b, a]).forEach(put); }
  }
  function lathe(profile, m, c, seg = 28) { for (let i = 0; i < profile.length - 1; i++) { const [z0, r0] = profile[i], [z1, r1] = profile[i + 1], l = Math.hypot(z1 - z0, r1 - r0) || 1, nr = (z1 - z0) / l, nz = -(r1 - r0) / l;
    for (let j = 0; j < seg; j++) { const p = (k, z, r) => { const a = k / seg * 6.28319, x = Math.cos(a), y = Math.sin(a); return [x * r, y * r, z, x * nr, y * nr, nz, m, c, 0]; }; [p(j, z0, r0), p(j, z1, r1), p(j + 1, z0, r0), p(j + 1, z0, r0), p(j, z1, r1), p(j + 1, z1, r1)].forEach(v => data.push(...v)); } } }
  const count = () => data.length / num, part = f => { const from = count(); f(); return [from, count() - from]; };
  const IVORY = 0, BRASS = 1, BLUE = 2, CLAY = 3, STEEL = 4, CAN = 5, INK = 6;
  const pieces = part(() => {
    slab(3.5, 2.4, 0.3, 0.34, 0.1, [0, 0, 0], 0, IVORY, 12);
    slab(2.2, 0.8, 0.42, 0.4, 0.15, [0, 0, 0], 1, BRASS, 16); slab(1.06, 0.15, 0.12, 0.075, 0.045, [0, 0, 0.23], 1, IVORY, 10);
    slab(2.0, 0.98, 0.36, 0.49, 0.13, [0, 0, 0], 2, CLAY, 16); slab(0.78, 0.78, 0.34, 0.39, 0.13, [0, 0, 0.26], 3, IVORY, 18);
    slab(3.0, 0.2, 0.2, 0.1, 0.09, [0, 0, 0], 4, STEEL, 10); slab(1.9, 0.22, 0.22, 0.11, 0.1, [-0.56, 0, 0.012], 4, BRASS, 10); slab(0.56, 0.56, 0.4, 0.28, 0.12, [0.42, 0, 0.06], 4, IVORY, 18);
    slab(2.1, 1.3, 0.32, [0.4, 0.4, 0.07, 0.4], 0.07, [0, 0, 0], 5, BLUE, 12); [[1.3, 0.28], [1.5, 0], [0.8, -0.28]].forEach(([w, y]) => slab(w, 0.12, 0.08, 0.06, 0.03, [(w - 1.5) / 2, y, 0.17], 5, IVORY, 6));
  });
  const boxes = part(() => slab(1, 1, 0.02, 0.02, 0.005, [0, 0, 0], 0, INK, 2));
  const can = part(() => { lathe([[-0.36, 0], [-0.36, 0.1], [-0.3, 0.15], [-0.22, 0.155], [-0.215, 0.14], [-0.17, 0.14], [-0.165, 0.16], [-0.02, 0.165], [0.12, 0.19], [0.13, 0.215], [0.19, 0.215], [0.19, 0.18], [0.11, 0.175]], 0, CAN);
    slab(0.36, 0.2, 0.012, 0.03, 0.004, [0, 0.28, 0.27], 0, CAN, 2, 0, -0.9); slab(0.36, 0.2, 0.012, 0.03, 0.004, [0, -0.28, 0.27], 0, CAN, 2, 0, 0.9); });
  const yoke = part(() => { slab(0.03, 0.42, 0.05, 0.01, 0.006, [0.235, 0.15, 0], 0, STEEL, 2); slab(0.03, 0.42, 0.05, 0.01, 0.006, [-0.235, 0.15, 0], 0, STEEL, 2); slab(0.5, 0.03, 0.05, 0.01, 0.006, [0, 0.36, 0], 0, STEEL, 2); slab(0.09, 0.14, 0.12, 0.02, 0.01, [0, 0.45, 0], 0, STEEL, 2); });
  const lens = part(() => { for (let j = 0; j < 32; j++) { const p = k => [Math.cos(k / 32 * 6.28319), Math.sin(k / 32 * 6.28319)], a = p(j), b = p(j + 1); data.push(0, 0, 0.16, 0, 0, 1, 0, 0, 0, a[0] * 0.18, a[1] * 0.18, 0.13, a[0], a[1], 1, 0, 0, 0, b[0] * 0.18, b[1] * 0.18, 0.13, b[0], b[1], 1, 0, 0, 0); } });
  const buffer = (arr, use) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, use); return b; };
  const shape = (arr, use = gl.STATIC_DRAW) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); const b = buffer(arr, use); [[3, 0], [3, 12], [3, 24]].forEach(([n, off], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, num * 4, off); }); gl.bindVertexArray(null); return { v, b }; };
  const solids = shape(new Float32Array(data)), rope = shape(new Float32Array(3 * 64 * 36 * num), gl.DYNAMIC_DRAW);
  // The drape: a wide curved wall of cloth. Its folds are three sines whose lengths do not divide evenly.
  const drape = (() => { const a = [], U = 420, V = 10; for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]].forEach(([x, y]) => a.push((i + x) / U * 2 - 1, (j + y) / V)); const v = gl.createVertexArray(); gl.bindVertexArray(v); buffer(new Float32Array(a), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); return { v, n: a.length / 2 }; })();
  const air = (() => {   // a block of cloud that repeats, for the haze
    const S = 40, out = new Uint8Array(S * S * S), f = new Float32Array(S * S * S); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const [n, amp] of [[4, 0.55], [8, 0.3], [20, 0.15]]) { const g = Float32Array.from({ length: n ** 3 }, rnd), G = (x, y, z) => g[(x % n) + (y % n) * n + (z % n) * n * n]; let q = 0;
      for (let z = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++, q++) { const c = [x, y, z].map(v => v / S * n), i = c.map(Math.floor), s = c.map((v, k) => { const t = v - i[k]; return t * t * (3 - 2 * t); }); let v = 0; for (let k = 0; k < 8; k++) v += G(i[0] + (k & 1), i[1] + (k >> 1 & 1), i[2] + (k >> 2)) * (k & 1 ? s[0] : 1 - s[0]) * (k & 2 ? s[1] : 1 - s[1]) * (k & 4 ? s[2] : 1 - s[2]); f[q] += v * amp; } }
    for (let i = 0; i < f.length; i++) out[i] = clamp((f[i] - 0.28) / 0.44) * 255;
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, S, S, S, 0, gl.RED, gl.UNSIGNED_BYTE, out); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR)); return t;
  })();
  const TILE = 512, atlas = gl.createTexture(), dark = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, TILE * 4, TILE * 4);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR));
  gl.bindFramebuffer(gl.FRAMEBUFFER, dark); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, atlas, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  // ---------- Light ----------
  const HEAD = `#version 300 es
    precision highp float; precision highp int; precision highp sampler2DShadow; precision highp sampler3D;
    layout(std140) uniform Lights { mat4 Lm[16]; vec4 Lp[16]; vec4 Ld[16]; vec4 Lc[16]; vec4 eye, fwd, side, lens, mood; };   // mood: grey work light, how many lamps burn, time, haze
    `, BODY = `layout(std140) uniform Bodies { mat4 Pm[48]; };
    `, LIGHT = `uniform sampler2DShadow atlas; uniform sampler3D air;
    float seen(int i, vec3 p){ vec4 q = Lm[i]*vec4(p,1.); return texture(atlas, q.xyz/q.w); }
    float seenSoft(int i, vec3 p, float r){ vec4 q = Lm[i]*vec4(p,1.); vec3 c = q.xyz/q.w; float s = 0.; for(int k=0;k<8;k++){ float a = float(k)*2.4+.6; s += texture(atlas, c + vec3(cos(a),sin(a),0.)*sqrt(float(k)+.5)*r); } return s/8.; }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5453); }
    // Satin paint, brass or cloth under up to sixteen lamps.
    vec3 lit(vec3 p, vec3 n, vec3 v, vec3 alb, float rough, float metal, float cloth, bool soft){
      vec3 f0 = mix(vec3(.045), alb, metal), sum = vec3(0.); float a2 = rough*rough; a2 *= a2; float nv = max(dot(n,v), .04);
      for(int i=0;i<16;i++){ vec3 c = Lc[i].rgb; if(c.r+c.g+c.b < .004) continue; vec3 L = Lp[i].xyz - p; float d2 = dot(L,L); L *= inversesqrt(d2); float on = smoothstep(Lp[i].w, Ld[i].w, dot(-L, Ld[i].xyz)); if(on <= 0.) continue;
        float nl = dot(n,L), wrap = cloth > 0. ? max(0., nl*.7+.3) : max(nl, 0.); if(wrap <= 0.) continue; 
        float s = soft ? seenSoft(i, p + n*.03, .0011) : seen(i, p + n*.03); if(s <= 0.) continue;
        vec3 h = normalize(L+v); float nh = max(dot(n,h),0.), vh = max(dot(v,h),0.), q = nh*nh*(a2-1.)+1., D = a2/(3.1416*q*q), G = .5/mix(2.*max(nl,.02)*nv, max(nl,.02)+nv, a2>0.?rough*rough:0.); vec3 F = f0+(1.-f0)*pow(1.-vh,5.);
        sum += c*on*s*exp(-sqrt(d2)*.05)/d2*(alb*(1.-metal)*wrap*.318*(1.-F) + min(D*G*max(nl,0.),12.)*F*(1.-cloth) + cloth*alb*pow(1.-nv,3.)*wrap*.9); }
      return sum; }
    // One work light on the ceiling: no colour, no side, no shadow.
    vec3 dull(vec3 alb, vec3 n, vec3 v){ return vec3(dot(alb, vec3(.3,.59,.11)))*(.62+.22*n.y+.2*max(dot(n,v),0.))*mood.x; }
    // What the paint mirrors: the blue house above, the warm bar of lamps, the dark boards.
    vec3 room(vec3 r){ float up = r.y; return mix(vec3(.012,.01,.01), vec3(.03,.06,.12), smoothstep(-.2,.7,up))*(.4+.6*mood.y) + vec3(1.,.72,.42)*mood.y*.55*exp(-pow((up-.42-.12*r.x*r.x)/.09,2.)) + vec3(.35,.4,.45)*mood.x*smoothstep(.1,.9,up)*.4; }
    `;
  const depthOnly = World.program(HEAD + BODY + `layout(location=0) in vec3 p; layout(location=2) in vec3 k; uniform int base, stride; uniform mat4 cam; void main(){ gl_Position = cam*(Pm[int(k.x)+base+gl_InstanceID*stride]*vec4(p,1.)); }`, `#version 300 es
    precision lowp float; void main(){}`);
  const solid = World.program(HEAD + BODY + `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 k; uniform int base, stride; uniform mat4 cam; out vec3 P, Nn, Q; flat out int C, I; 
    void main(){ I = gl_InstanceID; mat4 m = Pm[int(k.x)+base+gl_InstanceID*stride]; vec4 w = m*vec4(p,1.); P = w.xyz; Q = p; Nn = mat3(m)*n; C = int(k.y); gl_Position = cam*w; }`, HEAD + LIGHT + `in vec3 P, Nn, Q; flat in int C, I; out vec4 o; uniform vec3 paint[7]; uniform vec2 skin[7];
    void main(){ vec3 n = normalize(Nn), v = normalize(eye.xyz-P); float z = dot(P-eye.xyz, fwd.xyz); if(dot(n,v) < 0. && C == 5) n = -n; vec3 alb = paint[C]; float rough = skin[C].x, metal = skin[C].y;
      float smear = texture(air, Q*vec3(.9,.5,.9)).r, grain = texture(air, Q*6.3).r; rough *= .88+.24*smear; alb *= .95+.07*grain; n = normalize(n + (vec3(grain, smear, texture(air, Q*5.1+.3).r)-.5)*.012);
      vec3 c = lit(P, n, v, alb, rough, metal, 0., true), r = reflect(-v,n), f0 = mix(vec3(.045), alb, metal); float f = pow(1.-max(dot(n,v),0.),5.);
      c += room(r)*(f0+(1.-f0)*f*.5*(1.-rough)); c += alb*(1.-metal)*(vec3(.022,.034,.055)*(.6+.4*n.y) + vec3(.05,.03,.015)*max(-n.y,0.) + vec3(.2,.17,.14)*max(dot(n,v),0.))*mood.y; c += dull(alb, n, v);
      if(C >= 4) c = min(c, vec3(1.6)); o = vec4(c, z); }`);
  const glass = World.program(HEAD + BODY + `layout(location=0) in vec3 p; layout(location=1) in vec3 n; uniform int base, stride; uniform mat4 cam; out vec3 P, F; out vec2 q; flat out int I; void main(){ mat4 m = Pm[base+gl_InstanceID*stride]; vec4 w = m*vec4(p,1.); P = w.xyz; q = p.xy/.18; F = normalize(m[2].xyz); I = gl_InstanceID; gl_Position = cam*w; }`, HEAD + `in vec3 P, F; in vec2 q; flat in int I; out vec4 o; uniform vec4 glowing[16];
    void main(){ vec3 v = normalize(eye.xyz-P); float r = length(q), face = max(dot(F,v),0.), rings = .8+.2*cos(r*22.), coil = exp(-pow(abs(q.y+.12*sin(q.x*26.))/.13,2.))*smoothstep(.5,.3,abs(q.x));
      vec3 g = glowing[I].rgb; vec3 c = g*(rings*(1.1-.6*r*r)*(.35+5.*pow(face,7.)) + coil*3.5) + vec3(.012,.016,.022)*(rings*.4+.6)*(1.+mood.x*5.); o = vec4(c, dot(P-eye.xyz, fwd.xyz)); }`);
  const cloth = World.program(HEAD + `layout(location=0) in vec2 a; uniform mat4 cam; out vec3 P, Nn; out float hue;
    vec3 at(vec2 q){ float s = q.x*31., t = mood.z, y = q.y*9.5; float open = .55+.45*exp(-y*.35), f = (.24*sin(s*2.3+.5*sin(s*.31))+.11*sin(s*5.17+1.3)+.3*sin(s*.43+.7))*open + .035*sin(s*1.1+t*.42+y*.5)+.03*sin(s*.37-t*.27+y*.3); float ang = q.x*2.15, R = 8.6+f; return vec3(sin(ang)*R, y, -cos(ang)*R+.4); }
    void main(){ P = at(a); vec3 dx = at(a+vec2(.0009,0.))-P, dy = at(a+vec2(0.,.01))-P; Nn = normalize(cross(dx,dy)); hue = a.x; gl_Position = cam*vec4(P,1.); }`, HEAD + LIGHT + `in vec3 P, Nn; in float hue; out vec4 o;
    void main(){ vec3 n = normalize(Nn), v = normalize(eye.xyz-P); if(dot(n,v)<0.) n = -n; float nap = texture(air, P*vec3(2.1,.35,2.1)).r; vec3 alb = vec3(.045,.13,.27)*(.75+.5*nap);
      vec3 c = lit(P, n, v, alb, .8, 0., 1., false)*1.5; float foot = exp(-P.y*.42);
      c += alb*vec3(.35,.62,1.)*foot*mood.y*(.35+.65*max(0.,dot(n, normalize(vec3(-P.x*.2,-.35,1.)))))*.85; c += alb*vec3(1.,.55,.28)*foot*foot*mood.y*.35*max(0.,.5+.5*sin(hue*9.+1.)); c += dull(alb*.62+.012, n, v)*exp(-P.y*.07); o = vec4(c, dot(P-eye.xyz, fwd.xyz)); }`);
  const boards = World.program(HEAD + `out vec3 P; uniform mat4 cam; void main(){ vec2 q = vec2(gl_VertexID&1, gl_VertexID>>1)*2.-1.; P = vec3(q.x*18., 0., q.y*14.+1.); gl_Position = cam*vec4(P,1.); }`, HEAD + LIGHT + `in vec3 P; out vec4 o; uniform sampler2D twin; uniform vec2 px;
    void main(){ vec3 v = normalize(eye.xyz-P); vec2 q = P.xz; float wide = .42, id = floor(q.x/wide), x = fract(q.x/wide), len = 3.1, row = floor((q.y+hash(vec2(id,3.))*len)/len), y = fract((q.y+hash(vec2(id,3.))*len)/len); float fw = fwidth(q.x)/wide*1.2;
      float gap = smoothstep(.0, .012+fw, x)*smoothstep(.0, .012+fw, 1.-x)*smoothstep(0.,.004+fwidth(q.y)/len, y); gap = mix(gap, .93, smoothstep(.15,.6,fw));
      float tone = .6+.65*hash(vec2(id,row)), grain = texture(air, vec3(q.x*2.6, q.y*.16, id*.37)).r, worn = texture(air, vec3(q*.21,.4)).r, scuff = smoothstep(.62,.8,texture(air, vec3(q*vec2(1.1,.7),.8)).r);
      vec3 alb = vec3(.085,.058,.04)*tone*(.6+.7*grain)*mix(.3,1.,gap)+scuff*.02; float rough = clamp(.36+.3*worn-.1*grain+.2*(1.-gap), .25, .9);
      vec3 n = normalize(vec3((grain-.5)*.07+(x-.5)*.03, 1., (texture(air, vec3(q*1.9,.2)).r-.5)*.05));
      vec3 c = lit(P, n, v, alb, rough, 0., 0., true); float f = .05+.95*pow(1.-max(dot(n,v),0.),5.);
      vec2 u = gl_FragCoord.xy*px + n.xz*vec2(.16,.1); vec3 m = vec3(0.); for(int k=0;k<6;k++){ float a = float(k)*2.4; m += texture(twin, u+vec2(cos(a),sin(a)*1.8)*sqrt(float(k)+.3)*.006*(.5+rough)).rgb; } c += m/6.*min(1.,f*2.2)*(1.-.6*worn)*gap;
      c += alb*vec3(.06,.1,.17)*mood.y + dull(alb*1.1, n, v); o = vec4(c, dot(P-eye.xyz, fwd.xyz)); }`);
  const RAY = `vec3 ray(vec2 u){ return fwd.xyz + side.xyz*((u.x*2.-1.-lens.z)*lens.x*lens.y) + vec3(0.,1.,0.)*((u.y*2.-1.-lens.w)*lens.x); }
    `;
  // Haze: for each lamp, find where the line of sight is inside its cone, and add up the light there. Things in the way cut shafts out of it.
  const haze = World.program('', HEAD + LIGHT + RAY + `uniform sampler2D scene; uniform vec2 px; uniform float share; out vec4 o;
    void main(){ vec2 u = gl_FragCoord.xy*px; vec3 D = ray(u); float z = min(texture(scene,u).a, 24.), l = length(D), far = z*l; D /= l; vec3 E = eye.xyz, sum = vec3(0.); ivec2 g = ivec2(gl_FragCoord.xy)&3; float b = (float((g.x^g.y)&1)*2.+float(g.y&1))*4.+float(((g.x^g.y)>>1)&1)*2.+float((g.y>>1)&1); b = (b+.5)/16.;
      if(D.y < 0.) far = min(far, -E.y/D.y);
      for(int i=0;i<16;i++){ vec3 col = Lc[i].rgb; if(col.r+col.g+col.b < .02) continue; vec3 A = Ld[i].xyz, co = E-Lp[i].xyz; float c2 = Lp[i].w*Lp[i].w, da = dot(D,A), ca = dot(co,A), a = da*da-c2, h = da*ca-dot(D,co)*c2, c = ca*ca-dot(co,co)*c2, q = h*h-a*c; if(q < 0.) continue; q = sqrt(q);
        float t0 = (-h-q)/a, t1 = (-h+q)/a, lo = min(t0,t1), hi = max(t0,t1); if(a > 0.){ if(da > 0.){ lo = hi; hi = far; } else hi = lo, lo = 0.; } lo = max(lo,0.); hi = min(hi,far); if(hi <= lo) continue; if(ca+da*(lo+hi)*.5 < 0.) continue;
        const int S = 9; float dt = (hi-lo)/float(S), got = 0.; for(int k=0;k<S;k++){ float t = lo+(float(k)+b)*dt; vec3 p = E+D*t, w = p-Lp[i].xyz; float d2 = dot(w,w), inv = inversesqrt(d2), cs = dot(w,A)*inv, on = smoothstep(Lp[i].w, mix(Lp[i].w, Ld[i].w, .9), cs); if(on <= 0.) continue; on *= on*(.55+.45*smoothstep(Ld[i].w,1.,cs));
          float thick = (.42+.75*exp(-max(p.y,0.)*.8))*(.1+2.1*texture(air, p*vec3(.115,.15,.115)+vec3(mood.z*.0065,-mood.z*.0045,mood.z*.004)).r*texture(air, p*.31+vec3(-mood.z*.011,0.,mood.z*.007)).r*2.); float co2 = -dot(w,D)*inv, ph = .42+.4/pow(1.42-1.18*co2, 1.5);
          got += on*thick*ph*seen(i,p)*exp(-.07*(t+d2*inv))/(d2+.25); }
        sum += col*Lc[i].w*got*dt; }
      o = vec4(sum*mood.w, z); }`);
  const smooth = World.program('', `#version 300 es
    precision highp float; uniform sampler2D src; out vec4 o; void main(){ ivec2 q = ivec2(gl_FragCoord.xy), top = textureSize(src,0)-1; float z = texelFetch(src,q,0).a, w = 0.; vec3 c = vec3(0.); for(int y=-1;y<3;y++) for(int x=-1;x<3;x++){ vec4 s = texelFetch(src, clamp(q+ivec2(x,y),ivec2(0),top), 0); float k = 1./(.02+abs(s.a-z)/z); c += s.rgb*k; w += k; } o = vec4(c/w, z); }`);
  const join = World.program('', HEAD + RAY + `uniform sampler2D scene, beams; uniform vec2 px; uniform vec4 pool[10]; uniform float tall, thin, cap; out vec4 o;
    void main(){ vec2 u = gl_FragCoord.xy*px; vec4 s = texture(scene,u); float z = min(s.a,40.); vec3 D = ray(u); float h = eye.y+D.y*z, f = 1.-exp(-pow(z*thin,2.)); f *= .55+.45*exp(-max(h,0.)*.35);
      vec3 blue = vec3(.012,.03,.062)*mood.y+vec3(.004,.008,.015), c = s.rgb*exp(-z*.028); c = mix(c, blue+vec3(.05,.053,.057)*mood.x, f*(.9-.45*mood.x)); vec2 g = u*vec2(textureSize(beams,0))-.5; ivec2 q = ivec2(floor(g)), top = textureSize(beams,0)-1; g -= vec2(q); vec3 b = vec3(0.); float w = 0.; for(int k=0;k<4;k++){ ivec2 d = ivec2(k&1,k>>1); vec4 t = texelFetch(beams, clamp(q+d,ivec2(0),top), 0); vec2 e = mix(1.-g, g, vec2(d)); float m = (e.x*e.y+.001)/(.01+abs(t.a-z)/z); b += t.rgb*m; w += m; } c += b/w;
      // Where words stand, strong light is held down and weak light is left alone, so there is no patch to see.
      vec2 at = vec2(gl_FragCoord.x, tall-gl_FragCoord.y)/tall; float m = 0.; for(int i=0;i<10;i++){ vec2 d = max(abs(at-pool[i].xy)-pool[i].zw, 0.)/.1; m = max(m, step(.001,pool[i].z)*exp(-dot(d,d))); } float l = max(c.r,max(c.g,c.b)); c *= mix(1., cap/(cap+l), m); o = vec4(c,1.); }`);
  const PAINT = new Float32Array([0.80, 0.75, 0.66, 0.90, 0.56, 0.13, 0.022, 0.12, 0.42, 0.60, 0.13, 0.055, 0.42, 0.43, 0.45, 0.07, 0.075, 0.085, 0.05, 0.035, 0.02]); PAINT.size = 3;
  const SKIN = new Float32Array([0.42, 0, 0.3, 0.12, 0.34, 0, 0.36, 0, 0.52, 0.9, 0.5, 0.3, 0.5, 0]); SKIN.size = 2;

  const lights = new Float32Array(16 * 16 + 48 * 4 + 20), bodies = new Float32Array(48 * 16), ubo = [lights, bodies].map((a, i) => { const b = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, b); gl.bufferData(gl.UNIFORM_BUFFER, a.byteLength, gl.DYNAMIC_DRAW); return b; });
  for (const q of [depthOnly, solid, glass, cloth, boards, haze, join]) { q.use(); [['Lights', 0], ['Bodies', 1]].forEach(([n, i]) => { const at = gl.getUniformBlockIndex(q.p, n); if (at !== gl.INVALID_INDEX) gl.uniformBlockBinding(q.p, at, i); }); [['atlas', 6], ['air', 7]].forEach(([n, i]) => { const at = gl.getUniformLocation(q.p, n); if (at) gl.uniform1i(at, i); }); }
  const whole = (q, name, v) => gl.uniform1i(q[name] ??= gl.getUniformLocation(q.p, name), v);

  // ---------- Where the pieces stand ----------
  const pose = (p, [ry, rx, rz], s = 1) => { const [a, b, c, d, e, f] = [Math.cos(ry), Math.sin(ry), Math.cos(rx), Math.sin(rx), Math.cos(rz), Math.sin(rz)], S = Array.isArray(s) ? s : [s, s, s];
    return [(a * e + b * d * f) * S[0], c * f * S[0], (-b * e + a * d * f) * S[0], 0, (-a * f + b * d * e) * S[1], c * e * S[1], (b * f + a * d * e) * S[1], 0, b * c * S[2], -d * S[2], a * c * S[2], 0, p[0], p[1], p[2], 1]; };
  // Apart: position, turn (round, forward, sideways), size. Together: the same, measured on the card's face.
  const APART = [[[0.35, 1.5, -1.0], [0.16, -0.08, -0.05], 1], [[-1.15, 0.42, 1.25], [0.34, -0.12, 0.03], 1], [[2.3, 2.62, -0.2], [-0.3, -0.06, 0.13], 0.95], null, [[1.75, 0.5, 1.5], [-0.24, -0.14, 0.1], 0.88], [[-2.0, 2.72, -0.1], [0.36, -0.04, -0.07], 1]];
  // Which piece each lamp was hung for, while they still stand apart: 0 card, 1 button, 2 toggle, 4 slider, 5 speech panel.
  const FOR = [4, 2, 5, 5, 0, 5, 0, 2, 0, 4, 5, 4, 0, 5, 1], middle = i => bodies.subarray(FOR[i] * 16 + 12, FOR[i] * 16 + 15);
  const FACE = [[0, 0, 0], [0.78, -0.62, 0.3], [1.05, 0.62, 0.27], null, [0.9, 0.02, 0.27], [-0.66, 0.2, 0.32]], FIT = [1, 0.58, 0.46, 0, 0.4, 0.72];
  const mul = (a, b) => M.mul(a, b);
  function setPieces(o, t) {
    const turn = o.turn, home = pose([0, 1.72, 0], [turn * o.asm, -0.05, 0]);
    APART.forEach((far, i) => { if (!far) return; const g = ease(o.hero), near = HERO[i], lift = Math.sin(g * Math.PI), a = [mix3(far[0], near[0], g).map((v, j) => v + lift * [0.5 * (i % 2 ? 1 : -1), 0.35, 0.5][j]), mix3(far[1], near[1], g), mix(far[2], near[2], g)], k = ease(o.asm * 1.55 - i * 0.11), still = 1 - k, sw = 0.012 * Math.sin(t * (0.41 + i * 0.07) + i * 2) + 0.007 * Math.sin(t * 0.93 + i), f = FACE[i], b = [0, 1, 2].map(r => home[r] * f[0] + home[4 + r] * f[1] + home[8 + r] * f[2] + home[12 + r]), arc = Math.sin(k * Math.PI);
      const p = mix3(a[0], b, k); p[1] += arc * (0.5 + 0.12 * i); p[2] += arc * (0.7 - 0.2 * i); p[0] += arc * 0.5 * (i % 2 ? 1 : -1);
      const r = mix3(a[1], [turn * o.asm, -0.05, 0], k); r[2] += sw * still * (i === 5 || i === 4 ? 2.2 : 0.6); r[0] += arc * (i % 2 ? 1.1 : -0.9) + sw * still;
      bodies.set(pose(p, r, mix(a[2], FIT[i], k)), i * 16); });
    bodies.set(mul(bodies.subarray(32, 48), pose([knob * 0.51, 0, 0], [0, 0, 0])), 48);
  }

  let big, fog, fog2, twin; const HAZE = 3;
  function targets(w, h) {
    if (big && big.w === w && big.h === h) return; if (big) { gl.deleteFramebuffer(big.fb); big.rb.forEach(r => gl.deleteRenderbuffer(r)); [big.flat, fog, fog2, twin].forEach(t => t.drop()); }
    const fb = gl.createFramebuffer(), rb = [gl.createRenderbuffer(), gl.createRenderbuffer()]; gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    [[gl.RGBA16F, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].forEach(([f, a], i) => { gl.bindRenderbuffer(gl.RENDERBUFFER, rb[i]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, rb[i]); });
    big = { fb, rb, w, h, flat: World.target(w, h) }; const a = Math.ceil(w / HAZE), b = Math.ceil(h / HAZE); fog = World.target(a, b); fog2 = World.target(a, b); twin = World.target(a, b, true);
  }
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  // A frame whose z axis points along d.
  const facing = (p, d, s, roll = 0) => { const x = unit(cross([0, 1, 0], d)), y = cross(d, x), c = Math.cos(roll), q = Math.sin(roll), X = x.map((v, i) => v * c + y[i] * q), Yy = y.map((v, i) => v * c - x[i] * q); return [...X.map(v => v * s), 0, ...Yy.map(v => v * s), 0, ...d.map(v => v * s), 0, ...p, 1]; };
  const ropes = new Float32Array(3 * 64 * 36 * num), BLOCK = 6, MAXBOX = 9; let glowing = new Float32Array(64); glowing.size = 4; let boxesNow = 0;

  // The words on screen, as boxes in units of the screen's height, for the last shader.
  const pools = new Float32Array(40), spoken = [...document.querySelectorAll('.lede, .throw, .say, .slate, .made-up, .compare h2, .compare .picks, .pair > p, .compare .note, .install > .wrap > div:first-child, .rig h3, .rig > p, .galleryhead, #eggs, #tried, #q-status, #none, #gallery .label, .foot')]; pools.size = 4;
  function shade() {
    pools.fill(0); let n = 0; const add = (l, t, r, b) => { if (n < 10 && r > l && b > 0 && t < H) pools.set([(l + r) / 2 / H, (t + b) / 2 / H, (r - l) / 2 / H, (b - t) / 2 / H], 4 * n++); };
    if (scrollY < H) { const lines = new Map(); bent[0].words.forEach(w => { const b = w.getBoundingClientRect(), k = w.offsetTop, q = lines.get(k); lines.set(k, q ? [Math.min(q[0], b.left), Math.min(q[1], b.top), Math.max(q[2], b.right), Math.max(q[3], b.bottom)] : [b.left, b.top, b.right, b.bottom]); }); lines.forEach(q => add(q[0], q[1] + 8, q[2] - 8, q[3] - 8)); }
    for (const e of spoken) { const b = e.getBoundingClientRect(); if (b.width) add(b.left, b.top, b.right, b.bottom); }
  }

  function draw(s) {
    const home = gl.getParameter(gl.FRAMEBUFFER_BINDING), t = calm.matches ? 0 : s.t, state = goals();
    if (calm.matches) { heat.set(goal); grey = +state.dull; knob = state.dull ? -1 : 1; }
    targets(s.w, s.h); const o = shot(scrollY), cam = view(o, calm.matches ? 0 : 0.018 * Math.sin(t * 0.23) + 0.011 * Math.sin(t * 0.37) - s.pointer.x * 0.03), { eye, fwd, right, T, asp } = cam;
    const P = M.lens(FOV(), asp, 0.3, 60); P[8] = -o.sx; P[9] = -o.sy; const C = mul(P, M.look(eye, eye.map((v, i) => v + fwd[i])));
    setPieces(o, t);
    // The page's own boxes stand in the light too: they are not drawn, but they cut shafts out of the haze behind them.
    boxesNow = 0; const shadowed = [app, ...document.querySelectorAll('.stage[open]'), ...live]; for (const e of shadowed) { if (boxesNow >= MAXBOX) break; const b = e.getBoundingClientRect(); if (!b.width || b.bottom < 0 || b.top > H || (e !== app && !e.matches('.stage') && +e.style.opacity < 0.3)) continue; const d = e === app ? o.far - 0.9 : o.far - 1.4, m = cam.at(b.left + b.width / 2, b.top + b.height / 2, d), w = b.width / W * 2 * d * T * asp, h = b.height / H * 2 * d * T; bodies.set(pose(m, [Math.atan2(-fwd[0], -fwd[2]), 0, 0], [w, h, 1]), (BLOCK + boxesNow++) * 16); }
    // Lamps.
    const R = rows(), burn = [], k = o.rigged, wide = k > 1 ? k - 1 : 0; let total = 0, at = 0, cams = [];
    for (let i = 0; i < 16; i++) {
      let p, d, c, half;
      if (i === FOLLOW) { const away = o.far - 0.6, wander = [0.35 * Math.sin(t * 0.37) + 0.2 * Math.sin(t * 0.83), 0.1 + 0.3 * Math.sin(t * 0.53)], use = s.pointer.inside && !calm.matches, m = cam.at((use ? s.pointer.x : wander[0]) * W / 2 + W / 2, H / 2 - (use ? s.pointer.y : wander[1]) * H / 2, away);
        m[1] = Math.max(0.1, m[1]); const e = 1 - Math.exp(-Math.min(0.1, t - before) / 0.23); before = t; moved = calm.matches ? m : mix3(moved, m, e); p = [eye[0] - right[0] * 3.2 + fwd[0] * 0.6, 5.6, eye[2] - right[2] * 3.2 + fwd[2] * 0.6]; d = unit(moved.map((v, j) => v - p[j])); half = 0.095; c = [1, 0.9, 0.72].map(v => v * 560 * heat[i] ** 2); }
      else { const [r, u] = seat(i), b = bar(r, u, k), q = swing[i], L = LAMPS[i], size = small ? mix(0.74, 0.62, clamp(k)) : mix(1, 0.92, clamp(k)), hook = 0.43 * size; p = [b[0] + Math.sin(q.z) * hook * right[0], b[1] - hook * Math.cos(q.z) * Math.cos(q.x), b[2] + Math.sin(q.x) * hook];
        const m = middle(i), a = o.asm; let aim = mix3([m[0] + 0.35 * Math.sin(i * 2.1), m[1] + 0.15 + 0.25 * Math.sin(i * 1.3), m[2]], L.aim, ease(a * 1.4)); if (wide) { const f = t * 0.11, g = [5.2 * Math.sin(f * 1.31 + i * 1.9) + 2.4 * Math.sin(f * 0.77 + i), 0.4 + 0.8 * Math.sin(f + i), 2.6 + 2.2 * Math.cos(f * 0.9 + i * 1.3)]; aim = mix3(aim, g, wide); }
        d = unit(aim.map((v, j) => v - p[j])); d = unit([d[0] + q.z * 0.9 * right[0], d[1], d[2] + q.x * 0.9]); half = mix(0.15, 0.34, Math.abs(u) ** 2) + 0.02 * Math.sin(i * 2.7) + 0.02 * wide; const f = filament(heat[i]); c = f.map((v, j) => v * L.gel[j] * L.power * mix(32, 44, Math.abs(u)) * mix(1, 0.68, clamp(k)) * (1 - 0.35 * wide)); total += heat[i] ** 2.6 / N;
        glowing.set(f.map((v, j) => v * mix(1, L.gel[j], 0.6) * 9 + (j ? 0 : 0.6 * heat[i] * (1 - heat[i]))), i * 4); screen[i] = cam.to(p);
        bodies.set(facing(p, unit(mix3(d, unit(eye.map((v, j) => v - p[j])), (small ? 0.5 : 0.2) * clamp(k))), size), (16 + i) * 16); const flat = unit([d[0], 0, d[2]]); bodies.set(facing(p, flat, size, 0), (32 + i) * 16); }
      const co = Math.cos(half * 1.12), ci = Math.cos(half * 0.62), V = M.look(p, p.map((v, j) => v + d[j]), Math.abs(d[1]) > 0.97 ? [0, 0, 1] : [0, 1, 0]), Z = M.lens(half * 2.4, 1, 0.5, 26), m = mul(Z, V), tx = i & 3, ty = i >> 2; cams[i] = m;
      lights.set(mul([0.125, 0, 0, 0, 0, 0.125, 0, 0, 0, 0, 0.5, 0, (tx + 0.5) / 4, (ty + 0.5) / 4, 0.5, 1], m), i * 16); lights.set([...p, co], 256 + i * 4); lights.set([...d, ci], 320 + i * 4); lights.set([...c, i === FOLLOW ? 0.42 : mix(1, mix(0.16, 0.3, clamp(k)) + 0.5 * wide, Math.abs(seat(i)[1]))], 384 + i * 4); burn[i] = c[0] + c[1] + c[2] > 0.02;
    }
    lights.set([...eye, 1, ...fwd, 0, ...right, 0, T, asp, o.sx, o.sy, grey, 0.14 * (1 - grey) + 0.86 * total, t, mix(small ? 0.1 : 0.13, small ? 0.075 : 0.105, wide)], 448);
    [lights, bodies].forEach((a, i) => { gl.bindBufferBase(gl.UNIFORM_BUFFER, i, ubo[i]); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, a); });
    // The bar itself.
    let n = 0; const tube = (a, b, r) => { const d = unit(b.map((v, i) => v - a[i])), x = unit(cross([0, 1, 0.01], d)), y = cross(d, x); for (let j = 0; j < 6; j++) { const q = [j, j + 1].map(v => { const g = v / 6 * 6.28319; return x.map((w, i) => w * Math.cos(g) + y[i] * Math.sin(g)); }), put = (c, e) => { ropes.set([c[0] + e[0] * r, c[1] + e[1] * r, c[2] + e[2] * r, ...e, 0, STEEL, 0], n); n += num; }; put(a, q[0]); put(b, q[0]); put(a, q[1]); put(a, q[1]); put(b, q[0]); put(b, q[1]); } };
    R.forEach((_, r) => { let a = bar(r, -1, k); for (let j = 1; j <= CUT; j++) { const b = bar(r, j / CUT * 2 - 1, k); tube(a, b, 0.032); a = b; } }); const wires = clamp(o.asm * 2 - 0.8); if (wires) for (const x of [-1.45, 1.45]) { const b = bodies, q = [0, 1, 2].map(j => b[j] * x + b[4 + j] * 1.18 + b[12 + j]); tube(q, [q[0], 11, q[2]], 0.011 * wires); }
    // While they stand apart, whatever is in the air hangs from the grid too: panel, toggle, slider.
    const loose = clamp(1 - o.asm * 3); if (loose) for (const [i, w, h, c] of [[5, 0.72, 0.64, 0], [2, 0.36, 0.47, -0.3], [4, 1.25, 0.09, 0]].slice(0, small ? 2 : 3)) for (const x of [c - w, c + w]) { const b = i * 16, q = [0, 1, 2].map(j => bodies[b + j] * x + bodies[b + 4 + j] * h + bodies[b + 12 + j]); tube(q, [q[0], 11, q[2]], 0.0065 * loose * (i === 4 ? clamp(1 - 3 * o.hero) : 1)); }
    gl.bindBuffer(gl.ARRAY_BUFFER, rope.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, ropes.subarray(0, n));

    // 1. What each lamp can see.
    gl.bindVertexArray(solids.v); gl.bindFramebuffer(gl.FRAMEBUFFER, dark); gl.viewport(0, 0, TILE * 4, TILE * 4); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 4); depthOnly.use(); whole(depthOnly, 'stride', 1);
    for (let i = 0; i < 16; i++) if (burn[i]) { gl.viewport((i & 3) * TILE, (i >> 2) * TILE, TILE, TILE); depthOnly.set('cam', cams[i]); whole(depthOnly, 'base', 0); gl.drawArrays(gl.TRIANGLES, ...pieces); if (boxesNow) { whole(depthOnly, 'base', BLOCK); gl.drawArraysInstanced(gl.TRIANGLES, ...boxes, boxesNow); } }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_3D, air);

    const things = c => { gl.bindVertexArray(solids.v); solid.use().set('cam', c).set('paint[0]', PAINT).set('skin[0]', SKIN); whole(solid, 'stride', 1); whole(solid, 'base', 0); gl.drawArrays(gl.TRIANGLES, ...pieces); whole(solid, 'base', 16); gl.drawArraysInstanced(gl.TRIANGLES, ...can, N); whole(solid, 'base', 32); gl.drawArraysInstanced(gl.TRIANGLES, ...yoke, N);
      whole(solid, 'base', 47); gl.bindVertexArray(rope.v); gl.drawArrays(gl.TRIANGLES, 0, n / num); gl.bindVertexArray(solids.v); glass.use().set('cam', c).set('glowing[0]', glowing); whole(glass, 'base', 16); whole(glass, 'stride', 1); gl.drawArraysInstanced(gl.TRIANGLES, ...lens, N); gl.bindVertexArray(drape.v); cloth.use().set('cam', c); gl.drawArrays(gl.TRIANGLES, 0, drape.n); };
    bodies.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], 47 * 16); gl.bindBufferBase(gl.UNIFORM_BUFFER, 1, ubo[1]); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, bodies);
    // 2. The stage upside down, small, for the shine on the boards.
    World.into(twin); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); things(mul(C, [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
    // 3. The stage.
    gl.bindFramebuffer(gl.FRAMEBUFFER, big.fb); gl.viewport(0, 0, s.w, s.h); gl.clearColor(0.002, 0.005, 0.01, 40); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); things(C);
    boards.use().set('cam', C).set('px', [1 / s.w, 1 / s.h]).tex('twin', twin.tex, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, big.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, big.flat.fb); gl.blitFramebuffer(0, 0, s.w, s.h, 0, 0, s.w, s.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    // 4. The haze, then everything together.
    gl.disable(gl.DEPTH_TEST); World.into(fog); haze.use().set('px', [1 / fog.w, 1 / fog.h]).tex('scene', big.flat.tex, 0); World.quad(); World.into(fog2); smooth.use().tex('src', fog.tex, 0); World.quad(); shade();
    gl.bindFramebuffer(gl.FRAMEBUFFER, home); gl.viewport(0, 0, s.w, s.h); join.use().set('px', [1 / s.w, 1 / s.h]).set('pool[0]', pools).set('tall', s.h).set('thin', small ? 0.044 : 0.062).set('cap', small ? 0.08 : 0.13).tex('scene', big.flat.tex, 0).tex('beams', fog2.tex, 1); World.quad();
  }
  addEventListener('pointerdown', e => { screen.forEach((q, i) => { const near = Math.exp(-((e.clientX - q[0]) ** 2 + (e.clientY - q[1]) ** 2) / 5000); swing[i].vx += 1.4 * near * (e.clientX < q[0] ? -1 : 1); swing[i].vz += 1.4 * near; }); }, { passive: true });
  World.start({ step, cut: 1.1, glow: 0.12, expo: 1.05, scale: devicePixelRatio > 1.2 ? 0.8 : 1 }, draw);
})();
