// 3. "There is always one". The page starts lined up. Somebody rings the thing that is too tidy, it is moved, and the ring gets one stroke through it.
(() => {
  const $ = s => document.querySelector(s), done = new Set(), later = (f, ms) => setTimeout(f, calm.matches ? 0 : ms);
  Flow.style(`
    html, body { overflow-x: clip; } .hero { position: relative; z-index: 0; } .title h1 { font-size: clamp(44px, 8.8vw, 122px); position: relative; } .title h1 .line { width: fit-content; }
    .title h1, .title h1 .line, .compare .slot, .compare h2, .install h2, .galleryhead, .bench .room { position: relative; } .bench { z-index: 1; } .compare h2 { z-index: 1; margin-bottom: 44px; }
    .hero > .wrap { padding-bottom: 60px; } .compare h2, .install h2, .galleryhead { font-size: clamp(36px, 6.6vw, 92px); line-height: 0.96; width: fit-content; max-width: 13ch; }
    #gallery { max-width: 1500px; }
    .ring { position: absolute; pointer-events: none; overflow: visible; color: #D8323F; z-index: 3; } .board .ring { color: #FF9C8F; }
    .ring path { fill: none; stroke: currentColor; stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 1; stroke-dashoffset: 1; }
    .ring.drawn path:nth-child(1) { stroke-dashoffset: 0; transition: stroke-dashoffset 620ms cubic-bezier(0.5, 0.1, 0.4, 1); } .ring.struck path:nth-child(2) { stroke-dashoffset: 0; transition: stroke-dashoffset 200ms ease-out; }
    @media (max-width: 960px) { .title h1 { font-size: clamp(40px, 12.4vw, 110px); } } @media (prefers-reduced-motion: reduce) { .ring path { transition: none !important; } }`);
  // Drawn as a hand draws it: the end runs past the start, and a tail goes out to the margin.
  function ring(host, [px, py], seed, through) {
    const W = host.offsetWidth + px * 2, H = host.offsetHeight + py * 2, s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const pt = (x, y, k) => `${((x + (Loose.chance(seed * 7 + k) - 0.5) * 6) / 100 * W).toFixed(1)} ${((y + (Loose.chance(seed * 7 + k + 0.5) - 0.5) * 6) / 100 * H).toFixed(1)}`;
    s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('class', 'ring'); s.setAttribute('aria-hidden', 'true'); s.style.cssText = `left:${-px}px;top:${-py}px;width:${W}px;height:${H}px`;
    s.innerHTML = `<path pathLength="1" d="M${pt(62, 3, 1)} C${pt(20, -6, 2)} ${pt(-3, 22, 3)} ${pt(1, 54, 4)} C${pt(5, 98, 5)} ${pt(46, 104, 6)} ${pt(72, 96, 7)} C${pt(104, 86, 8)} ${pt(106, 22, 9)} ${pt(80, 7, 10)} C${pt(68, -1, 11)} ${pt(50, -2, 12)} ${pt(38, 5, 13)}"/><path pathLength="1" d="${through ? `M${pt(2, 70, 14)} L${pt(101, 36, 15)}` : `M${(W * 0.955 - 30).toFixed(1)} ${(H * 0.5 + 24).toFixed(1)} l60 -46`}"/>`;
    host.append(s); s.getBoundingClientRect(); return s;
  }
  function correct(host, pad, fix, seed, through) { const s = ring(host, pad, seed, through); s.classList.add('drawn'); later(fix, 820); later(() => s.classList.add('struck'), 1500); }
  const once = (el, f, threshold = 0.5) => el && new IntersectionObserver((e, o) => { if (e.some(i => i.isIntersecting)) { o.disconnect(); f(); } }, { threshold }).observe(el);
  const fixed = (el, dx, dy, a, more) => { const p = Pieces.add(el, 0, 0, 0, more); return () => { Object.assign(p, { dx, dy, a0: a }); const k = innerWidth < 960 ? p.phone ?? 0.35 : 1; p.gx = dx * k; p.gy = dy * k; p.ga = a * Math.max(k, 0.5); if (calm.matches) { p.x = p.gx; p.y = p.gy; p.a = p.ga; p.live = true; p.el.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${p.a}deg)`; } }; };

  const low = $('.hero h1 .line:last-child'), room = $('.bench .room'), moveLow = fixed(low, 90, 10, -2.6), moveRoom = fixed(room, 30, 14, 3, { face: () => $('.app').matches(':hover') || $('.app').contains(document.activeElement) }), moveTop = fixed($('.hero h1 .line'), -16, 0, 0);
  later(() => { const em = low.querySelector('em'); em.style.position = 'relative'; em.style.display = 'inline-block'; correct(em, [22, 6], () => { moveLow(); later(moveTop, 140); later(moveRoom, 300); }, 4, true); }, 1100);
  const slot = $('.compare .slot'), ch = $('.compare h2'), moveSlot = fixed(slot, 46, -10, 1.3, { phone: 0, face: () => slot.matches(':hover') || slot.contains(document.activeElement) }), moveCh = fixed(ch, 0, 26, -2.2);
  once(ch, () => correct(ch, [34, 22], () => { moveCh(); later(moveSlot, 160); }, 9), 0.9);
  const ih = $('.install h2'), moveIh = fixed(ih, 30, 0, -3); once(ih, () => correct(ih, [34, 24], moveIh, 12), 0.9);
  const gh = $('.galleryhead'), moveGh = fixed(gh, 60, 0, 1.5); once(gh, () => correct(gh, [34, 24], moveGh, 15), 0.9);

  // In every handful of cards one leans out, but only after somebody has ringed it.
  const picked = n => n % 4 === 2, lean = n => (Loose.chance(n) > 0.5 ? 1 : -1) * (3 + Loose.chance(n + 1) * 2);
  Loose.start({ pull: 110, drag: 13, gap: n => picked(n) ? 64 : 26, turn: (n, phone) => done.has(n) ? lean(n) * (phone ? 0.5 : 1) : 0, shift: () => 0 });
  sheets.forEach((s, n) => { if (picked(n)) once(s, () => { const w = s.querySelector('h3'); w.style.position = 'relative'; w.style.flex = 'none'; w.style.marginRight = 'auto'; correct(w, [14, 10], () => { done.add(n); Loose.lay(); }, n); }, 0.6); });
})();
