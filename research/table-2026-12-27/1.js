// 1. "One moved, so they all moved". A table with several people round it: nobody lines things up, everybody shifts what they own.
(() => {
  const hero = document.querySelector('.hero'), wrap = hero.querySelector('.title'), lines = [...hero.querySelectorAll('h1 .line')], $ = s => document.querySelector(s);
  Flow.style(`
    html { overflow-x: clip; } body { overflow-x: clip; }
    .hero { position: relative; z-index: 0; } .hero > .wrap { max-width: 1320px; padding-bottom: 96px; }
    .title h1 { font-size: clamp(44px, 9.1vw, 128px); line-height: 0.9; position: relative; z-index: 1; pointer-events: none; }
    .title h1 .line { width: fit-content; white-space: nowrap; pointer-events: auto; transform-origin: 30% 60%; }
    .title h1 em { display: inline-block; rotate: -1.3deg; padding: 0.02em 0.14em 0.1em; margin-left: 0.04em; background: var(--brass); color: var(--on-brass); }
    .lede, .bench .room, .bench .throw, .slate, .compare h2, .compare .slot, .install h2, .jobs { position: relative; } .lede { z-index: 2; } .bench { z-index: 1; }
    .app { border-radius: 3px; }
    .scrap { position: absolute; z-index: -1; pointer-events: auto; filter: drop-shadow(0 6px 10px rgb(4 16 30 / 0.35)); } .scrap i { display: block; width: 100%; height: 100%; }
    .edge { position: absolute; left: 0; right: 0; bottom: -1px; width: 100%; height: clamp(40px, 7vw, 100px); display: block; color: var(--bg); transform-origin: 0 100%; transition: transform 420ms cubic-bezier(0.3, 1.2, 0.5, 1); z-index: -1; }
    .lined .edge { transform: scaleY(0); }
    .compare { max-width: 1400px; padding-top: 0; } .compare h2 { z-index: 1; font-size: clamp(38px, 6.2vw, 92px); line-height: 0.94; } .pair > p { display: flow-root; } .compare .slot { clear: both; }
    @media (min-width: 961px) { .compare h2 { float: left; width: 7.4em; margin: -30px 56px 10px 0; } .picks { padding-top: 70px; } .compare .slot { width: 92%; margin-left: auto; margin-top: 8px; }
      .galleryhead { float: left; width: 8.6em; margin: 40px 60px 0 0; } #eggs, #tried { position: relative; top: 90px; } .sheets { clear: both; padding-top: 10px; } }
    .install { position: relative; z-index: 0; clip-path: polygon(0 5%, 38% 0, 100% 9%, 100% 94%, 55% 100%, 0 91%); transition: clip-path 420ms ease-out; } .lined .install { clip-path: polygon(0 0, 38% 0, 100% 0, 100% 100%, 55% 100%, 0 100%); }
    .install > .wrap { padding-block: clamp(90px, 11vw, 150px); } .install h2 { font-size: clamp(44px, 8vw, 116px); line-height: 0.9; }
    .jobs ol { columns: auto; display: flex; flex-wrap: wrap; gap: 14px 12px; } .jobs li { padding: 11px 16px; border: 0; background: #F4F8FA; color: #1E2931; font-size: 18px; box-shadow: 0 3px 8px rgb(4 16 30 / 0.35); } .jobs li::before { width: auto; margin-right: 9px; color: #536572; }
    .jobs li:nth-child(4n+2) { background: var(--brass); color: var(--on-brass); } .jobs li:nth-child(4n+2)::before { color: #4A3308; } .jobs li:nth-child(5n+4) { background: #BFDDEB; }
    #gallery { max-width: 1640px; } .galleryhead { font-size: clamp(36px, 6.4vw, 92px); line-height: 0.95; margin-top: 56px; }
    .label { display: block; width: fit-content; margin: 40px 0 30px; font: 780 clamp(26px, 3.6vw, 50px)/1 var(--sans); letter-spacing: -0.03em; text-transform: none; color: var(--text); } .label::after { display: none; }
    .sheet { border-radius: 2px; border-color: transparent; }
    @media (max-width: 960px) { .title h1 { font-size: clamp(40px, 13vw, 116px); } .title h1 .line { white-space: normal; } .hero > .wrap { padding-bottom: 80px; } }
    @media (prefers-reduced-motion: reduce) { .edge, .install { transition: none; } }`);

  // Offcuts of coloured paper somebody laid down to see. They carry nothing, so they are for the hand only.
  const scrap = (n, css, colour) => { const s = document.createElement('div'); s.className = 'scrap'; s.setAttribute('aria-hidden', 'true'); s.style.cssText = css; s.innerHTML = `<i style="background:${colour};clip-path:${torn(n, 3.2)}"></i>`; hero.append(s); return s; };
  const scraps = [
    scrap(3, 'right:-3vw;top:34%;width:40vw;height:44vw;max-height:520px', '#22609B'), scrap(8, 'left:30%;bottom:9%;width:min(300px,40vw);height:min(170px,24vw)', '#C8452F'), scrap(5, 'left:-5vw;top:48%;width:30vw;height:26vw;max-height:330px', '#113B66')];
  hero.insertAdjacentHTML('beforeend', '<svg class="edge" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" d="M0 34 L212 71 L468 22 L731 88 L1000 8 V101 H0Z"/></svg>');

  const T = { team: 'hero' }, add = Pieces.add;
  const top = add(lines[0], -14, 4, -2.4, T), low = add(lines[1], 74, -6, 1.3, T);
  const lede = add($('.lede'), 18, 34, -1.1, { ...T, phone: 0 }), room = add($('.bench .room'), 26, -2, 2.6, { ...T, face: () => $('.app').matches(':hover') || $('.app').contains(document.activeElement) });
  add($('.throw'), -34, 6, 0, T); add($('.slate'), 40, 30, -1.1, { ...T, phone: 0 });
  const loose = scraps.map((s, n) => add(s, [0, 0, 0][n], [0, 0, 0][n], [7, -11, -6][n], T));
  Pieces.slide(top); Pieces.slide(low); Pieces.slide(room, $('.app-head')); loose.forEach(p => Pieces.slide(p));

  add($('.compare h2'), 18, 0, -1.8); add($('.compare .slot'), 0, 6, -1.2, { phone: 0, face: () => $('.compare .slot').matches(':hover') || $('.compare .slot').contains(document.activeElement) });
  add($('.install h2'), -8, 0, -3); add($('.install .copy'), 22, 10, 1.2);
  document.querySelectorAll('.jobs li').forEach((li, n) => add(li, (Loose.chance(n + 2) - 0.5) * 22, (Loose.chance(n + 40) - 0.5) * 16, (Loose.chance(n + 7) - 0.5) * 13, { phone: 0.7, team: 'jobs' }));
  Pieces.all.filter(p => p.team === 'jobs').forEach(p => Pieces.slide(p));
  add($('.galleryhead'), 6, 0, -1.4); document.querySelectorAll('.label').forEach((l, n) => add(l, 20 + Loose.chance(n) * 90, 0, (Loose.chance(n + 3) - 0.5) * 4, { phone: 0.2 }));

  Loose.start({ pull: 88, drag: 13.5, turn: (n, phone) => { const a = (Loose.chance(n) - 0.5) * 2; return Math.sign(a) * (0.5 + Math.abs(a) * 2.4) * (phone ? 0.45 : 1); }, gap: n => 6 + Loose.chance(n + 5) * 38 });
  Flow.onChange(cards => { if (!Loose.square) Loose.arrive(cards); });
  followSwitch(plain => { Pieces.set(plain); Loose.set(plain); });
})();
