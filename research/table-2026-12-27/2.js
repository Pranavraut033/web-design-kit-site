// 2. "Hand to hand". One page travels along a curved line from person to person, and each of them adds their part.
(() => {
  const hero = document.querySelector('.hero'), $ = s => document.querySelector(s), NS = 'http://www.w3.org/2000/svg';
  Flow.style(`
    html, body { overflow-x: clip; }
    .hero { position: relative; z-index: 0; clip-path: ellipse(120% 100% at 30% 0); } .hero > .wrap { max-width: 1320px; padding-bottom: 84px; }
    .title h1 { font-size: clamp(44px, 9vw, 126px); padding-block: 10px 34px; } .title h1 b { display: inline-block; font-weight: inherit; }
    .title em { color: var(--brass); }
    .lede::before { content: ""; float: left; width: 130px; height: 330px; shape-outside: ellipse(100% 52% at 0% 50%); }
    .lede .actions { clear: none; } .slate { border: 0; margin-top: 0; padding-left: 60px; }
    .app { border-radius: 28px 90px 28px 60px; padding: 24px 44px 24px 34px; }
    .compare { max-width: 1400px; padding-top: 10px; } .compare h2 { font-size: clamp(38px, 7vw, 100px); line-height: 0.94; max-width: 12ch; margin-left: 6vw; } .compare .picks { margin-left: 11vw; gap: 8px; } .picks label { border-radius: 99px; } .pair > p { margin-left: 13vw; max-width: 52ch; }
    .compare .slot { width: 94%; margin-left: 3%; } .compare .stage:not(:modal) { border-radius: 26px 120px 26px 26px; overflow: hidden; } .compare .stage:not(:modal) .stage-bar { padding-right: 84px; }
    .install { clip-path: polygon(${Array.from({ length: 41 }, (_, i) => `${i * 2.5}% calc(${44 + 40 * Math.sin(i / 40 * 6.6 + 0.5)}px)`).join(',')}, ${Array.from({ length: 41 }, (_, i) => `${100 - i * 2.5}% calc(100% - ${46 + 42 * Math.sin(i / 40 * 5.6 + 2)}px)`).join(',')}); }
    .install > .wrap { display: block; max-width: 1320px; padding-block: 150px 130px; } .install h2 { font-size: clamp(44px, 8vw, 112px); }
    .jobs { position: relative; margin-top: 60px; } .jobs h3 { font-size: clamp(28px, 4vw, 52px); letter-spacing: -0.03em; } .jobs ol { columns: auto; position: relative; height: 1860px; margin: 0; }
    .jobs ol, .doing { z-index: 2; } .jobs li { position: absolute; left: 0; top: 0; padding: 9px 18px 10px; border: 0; border-radius: 99px; background: #0F3963; color: #C9DCEC; font-size: 19px; white-space: nowrap; transition: background-color 220ms ease-out, color 220ms ease-out; } .jobs li::before { width: auto; margin-right: 9px; }
    .jobs li.did { background: var(--brass); color: var(--on-brass); } .jobs li.did::before { color: #4A3308; }
    .way { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; } .way path { fill: none; stroke: #4779A8; stroke-width: 3; stroke-linecap: round; } .way path + path { stroke: var(--brass); }
    .job { position: absolute; left: 0; top: 0; width: 230px; height: 290px; margin: -145px 0 0 -115px; padding: 20px; scale: 0.88; background: #fff; color: #222; box-shadow: 0 14px 30px rgb(4 16 30 / 0.45); overflow: hidden; font: 15px/1.35 Arial, sans-serif; z-index: 1; border-radius: 2px; transition: background-color 300ms, color 300ms; }
    .job * { transition: opacity 300ms, translate 420ms cubic-bezier(0.3, 1.4, 0.5, 1), rotate 420ms cubic-bezier(0.3, 1.4, 0.5, 1), scale 420ms cubic-bezier(0.3, 1.4, 0.5, 1), background-color 300ms, color 300ms, border-radius 300ms; }
    .job > * { position: absolute; margin: 0 !important; } .job p { color: inherit !important; } .job .note { left: 20px; top: 20px; width: 180px; font: 15px/1.4 var(--mono); color: #536572; } .job .h { left: 20px; top: 62px; width: 190px; font-size: 20px !important; line-height: 1.05; opacity: 0; } .job .pic { right: -14px; bottom: 60px; width: 170px; height: 120px; opacity: 0; scale: 0.6; } .job .sun { right: -46px; bottom: 28px; width: 210px; height: 210px; border-radius: 50%; border: 2px dashed #9AB8CC; opacity: 0; }
    .job .b { left: 20px; bottom: 24px; padding: 8px 12px; background: #ddd; font-size: 13px; opacity: 0; } .job .ok { right: 14px; top: 14px; width: 26px; height: 26px; border-radius: 50%; background: #1D7A46; color: #fff; display: grid; place-items: center; font-size: 15px; opacity: 0; }
    .job[data-n~="2"] .sun { opacity: 1; } .job[data-n~="3"] { background: #FBE7C2; color: #3A1D12; } .job[data-n~="3"] .sun { background: #E8743B; border-color: transparent; } .job[data-n~="4"] .note { opacity: 0; } .job[data-n~="4"] .h { opacity: 1; } .job[data-n~="5"] .pic { opacity: 1; } .job[data-n~="6"] .b { opacity: 1; }
    .job[data-n~="7"] .h { translate: 0 -40px; font: 800 33px/0.95 var(--sans) !important; letter-spacing: -0.03em; } .job[data-n~="8"] .pic { scale: 1; rotate: -9deg; } .job[data-n~="9"] .b { border-radius: 99px; padding: 10px 16px; } .job[data-n~="10"] .b { background: #A8431F; color: #fff; font-size: 15px; font-weight: 700; } .job[data-n~="14"] .ok { opacity: 1; }
    .doing { position: absolute; left: 0; top: 0; margin: 0 !important; width: max-content; max-width: 240px !important; font-size: 17px !important; line-height: 1.3; color: #fff !important; }
    #gallery { max-width: 1640px; } .galleryhead { font-size: clamp(36px, 6vw, 86px); line-height: 0.96; max-width: 13ch; margin-left: 8vw; }
    .label { width: fit-content; margin: 60px 0 30px 12vw; font: 780 clamp(26px, 3.6vw, 50px)/1 var(--sans); letter-spacing: -0.03em; text-transform: none; color: var(--text); } .label::after { display: none; } section[data-section]:nth-child(even) .label { margin-left: 44vw; }
    .sheet { border-radius: 22px; border-color: transparent; } .current { position: absolute; left: 0; top: 0; width: 100%; overflow: visible; pointer-events: none; } .current path { fill: none; stroke: #8FC4DE; stroke-width: 5; stroke-linecap: round; }
    @media (max-width: 960px) { .lede::before { display: none; } .slate { padding-left: 0; } .hero > .wrap { padding-bottom: 90px; } .title h1 { font-size: clamp(40px, 12.4vw, 110px); } .title h1 .line { display: inline; } .compare h2, .compare .picks, .pair > p, .galleryhead, .label, section[data-section]:nth-child(even) .label { margin-left: 0; } .job { scale: 0.72; } .compare .stage:not(:modal) { border-radius: 18px; } .compare .stage:not(:modal) .stage-bar { padding-right: 12px; } .app { border-radius: 24px; padding: 16px; } }`);

  // The headline rides a wave, word by word. The words stay ordinary text.
  const h1 = hero.querySelector('h1'), words = [];
  h1.querySelectorAll('.line').forEach(line => [...line.childNodes].forEach(n => { const make = (t, into) => { const b = document.createElement('b'); b.textContent = t; words.push(b); into.append(b); }; const w = n.textContent.trim().split(/\s+/); if (n.nodeType === 1) { n.textContent = ''; w.forEach((t, i) => { if (i) n.append(' '); make(t, n); }); } else { const f = document.createDocumentFragment(); w.forEach(t => { if (t) { make(t, f); f.append(' '); } }); n.replaceWith(f); } }));
  const wave = () => words.forEach(b => { b.style.transform = ''; const x = (b.offsetLeft + b.offsetWidth / 2) / innerWidth, k = innerWidth < 960 ? 0.4 : 1; b.style.transform = `translateY(${(-Math.sin(x * 5.4 + 0.2) * 20 * k).toFixed(1)}px) rotate(${(-Math.cos(x * 5.4 + 0.2) * 4 * k).toFixed(2)}deg)`; });
  wave(); document.fonts.ready.then(wave); addEventListener('resize', wave);

  // The fifteen jobs sit along the line, and the page is passed on as you scroll.
  const ADDS = ['Asks who it is for', 'Finds one thing to remember', 'Picks the colours', 'Writes the headline', 'Brings the picture', 'Makes it work', 'Gives every part its place', 'Lets the bread land', 'Makes it nice to press', 'Makes it easy to read', 'Makes it open fast', 'Helps people find it', 'Keeps visitors private', 'Looks one last time', 'Puts it online'];
  const ol = $('.jobs ol'), items = [...ol.children], svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'way'); svg.setAttribute('aria-hidden', 'true'); svg.innerHTML = '<path/><path/>'; ol.before(svg);
  const holder = document.createElement('div'); holder.style.position = 'relative'; ol.before(holder); holder.append(svg, ol);
  const paper = document.createElement('div'); paper.className = 'job'; paper.setAttribute('aria-hidden', 'true');
  paper.innerHTML = '<p class="note">Bakery. Open Saturday. People should order bread.</p><div class="sun"></div><svg class="pic" viewBox="0 0 44 31"><use href="#rye"/></svg><p class="h">Still warm on Saturday</p><span class="b">Order a loaf</span><span class="ok">✓</span>';
  const doing = document.createElement('p'); doing.className = 'doing'; doing.setAttribute('aria-hidden', 'true'); holder.append(paper, doing);
  const [way, gone] = svg.children; let stops = [], length = 0, at = 0, v = 0, turn = 0, vt = 0, now = -1;
  function route() {
    const W = holder.clientWidth, H = ol.offsetHeight, phone = W < 700, x = y => W * (0.5 + (phone ? 0.2 : 0.3) * Math.sin(y / H * Math.PI * 4 + 0.9));
    let d = ''; for (let i = 0; i <= 80; i++) d += (i ? 'L' : 'M') + x(i / 80 * H).toFixed(1) + ' ' + (i / 80 * H).toFixed(1);
    way.setAttribute('d', d); gone.setAttribute('d', d); length = way.getTotalLength(); stops = [];
    items.forEach((li, i) => { const y = (i + 0.7) / items.length * (H - 120) + 20, right = x(y) > W / 2, half = phone ? 96 : 150;
      let lo = 0, hi = length; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (way.getPointAtLength(m).y < y) lo = m; else hi = m; }
      stops.push({ s: lo, y }); const lx = right ? x(y) - half - li.offsetWidth : x(y) + half; li.style.transform = `translate(${Math.max(0, Math.min(W - li.offsetWidth, lx)).toFixed(1)}px, ${(y - 20).toFixed(1)}px)`; });
    if (now >= 0) { at = stops[now].s; place(); }
  }
  function place() { const p = way.getPointAtLength(at); paper.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) rotate(${turn.toFixed(2)}deg)`; gone.style.strokeDasharray = `${at} ${length}`; }
  function pass() {
    const y = innerHeight * 0.6 - holder.getBoundingClientRect().top; let n = 0; stops.forEach((s, i) => { if (y > s.y) n = i; });
    if (n === now) return; const jump = now < 0; now = n;
    paper.dataset.n = Array.from({ length: n + 1 }, (_, i) => i + 1).join(' '); items.forEach((li, i) => li.classList.toggle('did', i <= n));
    doing.textContent = ADDS[n]; const li = items[n], m = new DOMMatrix(li.style.transform); const right = way.getPointAtLength(stops[n].s).x > m.m41; doing.style.transform = `translate(${Math.max(0, Math.min(holder.clientWidth - doing.offsetWidth, right ? m.m41 + li.offsetWidth - doing.offsetWidth - 6 : m.m41 + 6))}px, ${m.m42 + 50}px)`;
    if (jump || calm.matches) { at = stops[n].s; turn = (n % 2 ? 1 : -1) * 3; place(); } else doing.animate({ opacity: [0, 0, 1] }, 420);
  }
  route(); pass(); addEventListener('resize', () => { route(); now = -1; pass(); }); addEventListener('scroll', pass, { passive: true }); document.fonts.ready.then(() => { route(); now = -1; pass(); });
  Flow.add({
    step(d) { if (now < 0) return; const goal = stops[now].s; v += (170 * (goal - at) - 20 * v) * d; at += v * d;            // pulled quickly, then it drags
      const lean = (now % 2 ? 1 : -1) * 3 + Math.max(-26, Math.min(26, v * 0.03)); vt += (90 * (lean - turn) - 12 * vt) * d; turn += vt * d; },
    draw() { if (Math.abs(v) + Math.abs(vt) > 0.4) place(); } });

  // The cards lie along the same line, and it runs on between them.
  const bend = y => Math.sin(y / 620 + 0.4), box = document.querySelector('.sheets');
  Loose.start({ pull: 88, drag: 17, keep: true, gap: n => 26 + Loose.chance(n) * 30, turn: (n, phone, y) => (phone ? 0.4 : 1) * -Math.cos(y / 620 + 0.4) * 2.6,
    edge: (y, W, w) => { const a = Math.min(170, Math.max(0, (W - w * 2) / 3)); return [a + a * bend(y + 250), W - a + a * bend(y + 250)]; },
    laid() { box.querySelectorAll('.current').forEach(c => c.remove()); document.querySelectorAll(box.classList.contains('flat') ? '.sheets' : 'section[data-section]:not([hidden]) .grid').forEach(g => { const H = parseFloat(g.style.height) || 0, W = g.clientWidth; if (!H) return; const c = document.createElementNS(NS, 'svg'); c.setAttribute('class', 'current'); c.setAttribute('aria-hidden', 'true'); c.setAttribute('height', H); let d = ''; for (let y = -60; y <= H + 60; y += 40) d += (y < 0 ? 'M' : 'L') + (W * 0.5 + W * 0.2 * bend(y + 250)).toFixed(1) + ' ' + y; c.innerHTML = `<path d="${d}"/>`; g.prepend(c); }); } });
  Flow.onChange(cards => Loose.arrive(cards));
})();
