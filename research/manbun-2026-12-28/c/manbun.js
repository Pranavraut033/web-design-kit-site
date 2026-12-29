/* Manbun, candidate C: the one on the heading. window.Manbun_c(element) -> { face(name), stop() } */
(() => {
  const ART = `<svg class="mbc" xmlns="http://www.w3.org/2000/svg" viewBox="0 -16 300 400" overflow="visible" role="img" aria-label="Manbun, a grown-up with a red bun, sits with legs crossed and chin on hand, looking hard at your work." style="--red:#E4553F;--red-shade:#B5342F;--red-lit:#F78463;--skin:#F6C592;--skin-shade:#E09A66;--lid:#EBB07C;--ink:#2B1022;--light:#FFF6E6;--brass:#F0C25A"><style>.mbc .r{fill:var(--red)}.mbc .rs{fill:var(--red-shade)}.mbc .rl{fill:var(--red-lit)}.mbc .s{fill:var(--skin)}.mbc .ss{fill:var(--skin-shade)}.mbc .d{fill:var(--lid)}.mbc .i{fill:var(--ink)}.mbc .l{fill:none;stroke:var(--ink);stroke-width:3.4;stroke-linecap:round;stroke-linejoin:round}.mbc .t{stroke-width:2.6}.mbc .b{fill:var(--brass)}.mbc .w{fill:var(--light)}</style><path data-p="shadow" opacity=".2" d="M124 262L172 262C170 300 168 326 167 352C172 362 168 372 160 372L122 372L122 354L70 354C78 344 94 344 100 330Z"/><g data-p="body"><path class="rs" d="M126 250C152 250 164 262 163 280C162 302 158 322 157 342L137 342C135 318 130 296 122 274Z"/><path class="b" d="M137 338L158 338C160 348 161 355 160 361L112 361C108 353 116 349 124 347C132 345 137 344 137 338Z"/><path class="i" d="M111 359L161 359C162 364 161 366 158 366L116 366C112 366 110 363 111 359Z"/><path class="r" d="M148 166C152 158 168 148 184 148C216 154 246 206 246 246C246 262 236 271 216 271L150 262L166 232C168 210 158 190 148 166Z"/><path class="rs" d="M197 152C226 170 246 210 246 246C246 262 236 271 214 271C238 246 226 190 197 152Z"/><path class="rs" d="M160 241C184 234 202 222 209 204C219 216 224 232 219 243C214 250 190 248 160 246Z"/><path class="r" d="M214 271C186 273 154 270 129 265C124 286 118 306 113 328L89 326C83 296 81 264 86 240C89 224 102 218 120 222C150 230 184 242 214 243C232 246 232 268 214 271Z"/><path class="rl" d="M89 300C84 274 82 254 87 240C90 230 97 224 106 222C96 232 90 246 91 268C91 280 91 290 89 300Z"/><path class="b" d="M89 322L114 324C116 334 115 342 112 348L64 342C62 334 70 332 78 331C86 330 89 328 89 322Z"/><path class="i" d="M63 340L113 346C113 351 111 353 107 353L69 348C64 347 62 344 63 340Z"/><path class="l" d="M212 271C186 272 156 270 129 265C126 278 123 288 120 298"/><path class="ss" d="M140 134L162 118L171 140L170 158C164 164 152 166 146 162Z"/><path class="r" d="M146 170C142 160 152 152 162 150C174 146 182 140 190 146C195 150 196 154 194 157C186 170 164 178 146 170Z"/><path class="l" d="M151 169C166 172 184 167 193 156"/></g><g data-p="hand-left"><path class="rs" d="M168 202C150 208 128 211 108 211L106 232C130 234 156 230 172 224Z"/><path class="s" d="M110 210C96 206 83 211 77 221C72 231 70 245 70 255C70 261 78 262 79 256C78 264 87 267 89 260C89 267 98 267 99 259L103 244C108 241 111 236 112 230Z"/><path class="l t" d="M79 256L83 239M89 260L93 242M99 259L103 244"/></g><g data-p="head"><g data-p="bun"><path class="r" d="M162 48C146 34 150 6 173 2C196 -2 214 14 210 35C206 55 180 64 162 48Z"/><path class="rl" d="M159 40C150 26 158 8 174 5C182 4 188 5 193 8C176 8 164 18 163 30C162 34 161 38 159 40Z"/><path class="rs" d="M198 9C210 17 213 26 210 35C206 55 180 62 165 50C190 50 204 32 198 9Z"/><path class="l" d="M172 40C165 27 175 14 189 17M180 43C192 42 199 35 198 26"/></g><path class="s" d="M74 56C66 70 63 84 65 97C62 103 61 114 65 122C67 128 66 131 67 137C69 153 78 164 94 168C114 171 142 156 154 140L166 128L168 70L140 40L96 38Z"/><path class="ss" d="M162 116C154 140 130 160 100 168C122 173 146 156 156 140L166 128Z"/><path class="r" d="M72 70C67 42 90 25 120 26C164 27 193 56 190 98C189 122 185 140 174 150C166 145 163 134 164 122L156 118C158 104 156 94 150 84C152 72 144 62 130 58C118 50 98 46 86 52C78 56 75 62 72 70Z"/><path class="rl" d="M71 62C70 42 90 27 118 27C128 27 138 29 146 32C116 30 90 38 80 53C75 56 73 58 71 62Z"/><path class="rs" d="M176 56C194 84 194 130 174 150C166 145 163 136 164 124C180 112 186 84 176 56Z"/><path class="l t" d="M96 42C116 36 138 38 154 47M124 48C138 49 148 52 156 55M154 78C158 71 162 67 167 63"/><path class="b" d="M152 44C156 36 166 36 172 43C177 49 179 56 175 62C168 65 154 56 152 44Z"/><path class="s" d="M154 106C156 95 170 93 174 103C177 114 170 129 161 128C155 127 153 119 154 106Z"/><path class="l t" d="M161 106C166 102 170 107 166 114"/><clipPath id="IDl"><path d="M70 98C72 87 92 86 95 98C94 110 74 111 70 98Z"/></clipPath><clipPath id="IDr"><path d="M108 99C110 85 138 84 142 99C139 113 112 114 108 99Z"/></clipPath><g clip-path="url(#IDl)"><path class="w" d="M66 80H100V116H66Z"/><g data-p="pupil-left"><circle class="i" cx="79" cy="101" r="6.5"/><circle class="w" cx="77" cy="99.5" r="1.7"/></g><g data-p="lid-left"><path class="d" d="M64 40H102V97Q84 94 64 98Z"/><path class="l" d="M64 98Q84 94 102 97"/></g></g><g clip-path="url(#IDr)"><path class="w" d="M104 80H146V118H104Z"/><g data-p="pupil-right"><circle class="i" cx="119" cy="102" r="7.5"/><circle class="w" cx="116.5" cy="100.5" r="2"/></g><g data-p="lid-right"><path class="d" d="M102 40H148V98Q124 93 102 98Z"/><path class="l" d="M102 98Q124 93 148 98"/></g></g><g data-p="brow-left"><path class="i" d="M69 84C76 77 86 76 95 80C97 84 94 87 91 86C84 83 77 84 72 88C69 89 67 86 69 84Z"/></g><g data-p="brow-right"><path class="i" d="M107 78C117 68 134 66 146 74C149 78 146 81 143 80C132 75 121 77 112 84C108 86 104 82 107 78Z"/></g><path class="ss" d="M101 94C99 106 96 114 101 126C93 129 85 127 87 120C92 112 98 104 101 94Z"/><path class="l" d="M100 92C98 104 89 113 85 121C84 128 93 130 100 127"/><g data-p="mouth"><path class="l" d="M83 143C92 140 102 140 111 142"/></g></g><g data-p="hand-right"><path class="r" d="M206 172C218 200 184 236 138 254C122 259 109 249 110 234C111 218 113 208 115 197L147 197C145 206 143 212 141 218C162 206 176 190 182 176Z"/><path class="rl" d="M115 199L122 199C119 214 115 226 118 244C112 240 110 236 110 232C111 218 113 208 115 199Z"/><path class="l" d="M182 180C176 194 160 208 141 218C143 210 144 206 146 199M112 244C116 254 126 258 138 254C170 242 198 222 207 200M115 198C126 201 138 201 147 198"/><path class="s" d="M116 199C116 194 112 191 108 188C101 188 99 181 103 177C95 175 94 167 99 164C95 158 99 151 106 151C116 151 126 152 131 148L157 158L157 160C157 176 149 186 146 199C138 202 126 202 116 199Z"/><path class="ss" d="M157 156C158 176 149 186 146 199L136 201C139 186 152 176 157 156Z"/><g data-p="finger"><path class="s" d="M131 148C137 143 137 132 141 122C145 112 157 115 156 126C155 138 157 148 157 160"/><path class="l t" d="M131 148C137 143 137 132 141 122C145 112 157 115 156 126C155 138 157 148 157 160"/></g><path class="l t" d="M106 151C99 151 95 158 99 164C108 167 116 167 124 164M99 164C94 167 95 175 103 177C111 179 118 179 125 175M103 177C99 181 101 188 108 188C112 188 116 187 119 185M106 151C116 151 126 152 131 148M142 163C145 160 146 156 145 152"/></g></svg>`;
  // Per pose: head turn, x, y; lids (up is open); pupils x, y; brows y and turn, left then right; arm; finger; mouth as seven y values and x shift
  const FACES = {
    rest:        { hr: 0,  hx: 0,  hy: 0,  ll: 0,   lr: 0,   px: 0,  py: 0, bl: 0,  bt: 0,  br: 0,  bu: 0,  arm: 0,  fin: 0, m0: 143, m1: 140, m2: 140, m3: 142, mx: 0 },
    unimpressed: { hr: 8,  hx: 4,  hy: 8,  ll: 5.5, lr: 3.5, px: 13, py: -1, bl: 6,  bt: 6,  br: -9, bu: 7,  arm: 1.5, fin: 0, m0: 148, m1: 138, m2: 141, m3: 139, mx: 3 },
    pleased:     { hr: -4, hx: -4, hy: -9, ll: -2.5, lr: -3, px: -1, py: 2, bl: -4, bt: -3, br: -4, bu: 1,  arm: -1.5, fin: 0, m0: 142, m1: 145, m2: 147, m3: 135, mx: 1 },
  };
  // stiffness and damping: eyes lead, the head follows, the bun arrives last and settles
  const K = { p: [380, 36], l: [420, 38], b: [230, 25], m: [200, 25], h: [105, 18], a: [90, 18], f: [420, 30], bun: [95, 8] };
  let count = 0;
  window.Manbun_c = (element) => {
    const id = 'mbc' + (++count);
    element.innerHTML = ART.replace(/ID([lr])\b/g, id + '$1');
    const part = {}, v = { ...FACES.rest, bun: 0 }, speed = {}, timers = new Set();
    element.querySelectorAll('[data-p]').forEach((n) => { part[n.dataset.p] = n; });
    const mouth = part.mouth.firstElementChild, still = matchMedia('(prefers-reduced-motion: reduce)');
    let to = FACES.rest, shut = 0, tap = 0, frame = 0, last = 0, seen = true, dead = false;
    for (const k in v) speed[k] = 0;
    const draw = () => {
      const set = (n, t) => part[n].setAttribute('transform', t), f = (x) => x.toFixed(2);
      set('head', `translate(${f(v.hx)} ${f(v.hy)}) rotate(${f(v.hr)} 150 160)`);
      set('bun', `rotate(${f((v.bun - v.hr) * 1.8 - speed.hy * 0.05)} 163 52)`);
      set('lid-left', `translate(0 ${f(v.ll)})`); set('lid-right', `translate(0 ${f(v.lr)})`);
      set('pupil-left', `translate(${f(v.px * 0.75)} ${f(v.py)})`); set('pupil-right', `translate(${f(v.px)} ${f(v.py)})`);
      set('brow-left', `translate(0 ${f(v.bl)}) rotate(${f(v.bt)} 82 82)`); set('brow-right', `translate(0 ${f(v.br)}) rotate(${f(v.bu)} 127 76)`);
      set('hand-right', `rotate(${f(v.arm)} 122 248)`);
      // the tip leans away and the root stays put, so the outline never breaks at the knuckle
      const t = v.fin, bend = `M131 148C137 143 ${f(137 + t * 0.35)} 132 ${f(141 + t * 0.8)} 122C${f(145 + t)} ${f(112 + t * 0.3)} ${f(157 + t)} ${f(115 + t * 0.3)} ${f(156 + t * 0.85)} 126C${f(155 + t * 0.5)} 138 157 148 157 160`;
      for (const p of part.finger.children) p.setAttribute('d', bend);
      mouth.setAttribute('d', `M${f(83 + v.mx)} ${f(v.m0)}C${f(92 + v.mx)} ${f(v.m1)} ${f(102 + v.mx)} ${f(v.m2)} ${f(111 + v.mx)} ${f(v.m3)}`);
    };
    const goal = (k) => k === 'bun' ? v.hr : k === 'll' || k === 'lr' ? (shut ? 14 : to[k]) : k === 'fin' ? to.fin + tap : to[k];
    const snap = () => { shut = tap = 0; for (const k in to) { v[k] = to[k]; speed[k] = 0; } v.bun = v.hr; speed.bun = 0; draw(); };
    const step = (now) => {
      frame = 0;
      let left = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60), busy = false;
      last = now;
      while (left > 1e-4) {
        const h = Math.min(left, 1 / 240); left -= h;
        for (const k in v) {
          const [stiff, damp] = K[k === 'bun' ? k : k === 'arm' ? 'a' : k[0]];
          speed[k] += (stiff * (goal(k) - v[k]) - damp * speed[k]) * h; v[k] += speed[k] * h;
        }
      }
      for (const k in v) if (Math.abs(goal(k) - v[k]) > 0.01 || Math.abs(speed[k]) > 0.05) busy = true;
      draw();
      if (busy && seen) frame = requestAnimationFrame(step); else last = 0;
    };
    const wake = () => { if (dead || !seen) return; if (still.matches) snap(); else frame ||= requestAnimationFrame(step); };
    const after = (ms, f) => { const t = setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); };
    const blink = () => { shut = 1; wake(); after(105, () => { shut = 0; wake(); if (Math.random() < 0.18) after(130, () => { shut = 1; wake(); after(95, () => { shut = 0; wake(); }); }); }); };
    // the one idle habit: the finger drums on the cheek, twice, when it feels like it
    const drum = () => { [0, 250].forEach((t) => after(t, () => { tap = 9; wake(); after(95, () => { tap = 0; wake(); }); })); };
    const often = (from, spread, f) => { const next = () => after(from + Math.random() * spread, () => { f(); next(); }); next(); };
    const idle = () => {
      timers.forEach(clearTimeout); timers.clear(); shut = tap = 0;
      if (seen && !dead && !still.matches && !document.hidden) { often(2100, 4300, blink); often(4200, 5200, drum); }
      wake();
    };
    const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (!seen) { cancelAnimationFrame(frame); frame = last = 0; } idle(); });
    watch.observe(element); still.addEventListener('change', idle); document.addEventListener('visibilitychange', idle);
    draw(); idle();
    return {
      face(name) { if (dead || !FACES[name]) return; to = FACES[name]; wake(); },
      stop() { dead = true; cancelAnimationFrame(frame); timers.forEach(clearTimeout); timers.clear(); watch.disconnect(); still.removeEventListener('change', idle); document.removeEventListener('visibilitychange', idle); },
    };
  };
})();
