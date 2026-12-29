// Manbun, the portrait. window.Manbun_b(element) -> { face("rest" | "unimpressed" | "pleased"), stop() }
// Left and right are the viewer's. The markup and every pose live here; manbun.svg and unimpressed.svg are saved from it.
(() => {
  const POSES = {
    //            head turn/shift   upper lids     lower lids   gaze        brows: height, angle            mouth corners, middle, push
    rest:        { tilt: 0, x: 0, y: 0, ul: 6, ur: 8, ll: 9, lr: 9, gx: 0, gy: 0, bly: 2, bla: 2, bry: -7, bra: -2, ml: 0, mr: 0, mm: 0, mx: 0 },
    unimpressed: { tilt: 4, x: 4, y: -5, ul: 0, ur: 2, ll: 7, lr: 6, gx: -10, gy: 2, bly: 9, bla: 4, bry: -19, bra: -6, ml: 5, mr: 4, mm: -2, mx: -6 },
    pleased:     { tilt: -5, x: -5, y: 4, ul: 9, ur: 9, ll: 3, lr: 2, gx: -5, gy: 0, bly: -8, bla: -4, bry: -10, bra: 4, ml: -2, mr: -11, mm: 3, mx: 1 },
  };

  const MARKUP = `<svg class="mbb" xmlns="http://www.w3.org/2000/svg" viewBox="36 8 416 500" role="img" aria-label="Manbun: a calm face with heavy lids, one raised brow and dark hair tied in a high bun">
<style>:where(.mbb){--mbb-disc:#2A639C;--mbb-light:#F0AB70;--mbb-high:#FFD698;--mbb-mid:#D58552;--mbb-shade:#A24E40;--mbb-deep:#65283A;--mbb-rim:#74BBFF;--mbb-hair:#24173A;--mbb-hair-lit:#8A4432;--mbb-hair-mid:#4C2434;--mbb-eye:#FFF1DA;--mbb-iris:#3A1A25;--mbb-lip:#B65A48;--mbb-knit:#E0432F;--mbb-knit-mid:#B52B30;--mbb-knit-shade:#8B1D34;--mbb-coat:#16365F;--mbb-coat-lit:#F0C25A;--mbb-coat-dark:#0C1F3D}</style>
<defs>
<clipPath id="mbb-frame"><path d="M0 0H480V302H444A200 200 0 0 1 44 302H0Z"/></clipPath>
<clipPath id="mbb-face"><path d="M150 236C148 262 148 284 152 304C154 330 160 352 173 372C186 394 206 414 234 415C262 416 290 402 306 380C318 363 324 346 324 322L328 240C326 176 290 146 238 146C186 146 152 180 150 236Z"/></clipPath>
<clipPath id="mbb-el"><path data-k="el"/></clipPath><clipPath id="mbb-er"><path data-k="er"/></clipPath>
</defs>
<circle cx="244" cy="302" r="200" fill="var(--mbb-disc)"/>
<g clip-path="url(#mbb-frame)">
<g data-part="body">
<path fill="var(--mbb-coat)" d="M176 430C132 448 84 456 56 484C34 506 24 526 20 560H470C464 520 450 490 420 472C390 454 344 446 306 430Z"/>
<path fill="var(--mbb-coat-lit)" d="M176 430C132 448 84 456 56 484C34 506 24 526 20 560C44 510 76 482 112 468C138 458 160 450 176 430Z"/>
<path fill="var(--mbb-coat-dark)" d="M300 440C336 456 340 490 338 520H470C464 520 450 490 420 472C390 454 344 446 306 430Z"/>
<path fill="var(--mbb-rim)" d="M306 430C344 446 390 454 420 472C450 490 464 520 470 560C452 510 424 488 392 474C360 462 326 454 306 430Z"/>
<path fill="var(--mbb-knit-mid)" d="M170 436C176 470 188 500 206 530H286C302 500 312 470 314 436Z"/>
<path fill="var(--mbb-knit-shade)" d="M262 462C264 484 262 510 256 530H286C302 500 312 470 314 436Z"/>
<path fill="var(--mbb-deep)" d="M190 350H312V424H188Z"/>
<path fill="var(--mbb-knit)" d="M182 396C204 420 282 420 312 386C317 406 318 428 316 446C284 470 204 470 170 446C170 428 176 408 182 396Z"/>
<path fill="var(--mbb-knit-shade)" d="M182 396C204 420 282 420 312 386C317 406 318 428 316 446C302 458 284 463 262 464C270 446 270 430 262 418C230 422 200 416 180 402Z"/>
</g>
<g data-k="head" data-part="head">
<path fill="var(--mbb-hair)" d="M144 254C136 172 176 122 244 122C314 122 350 172 340 252C338 288 330 318 318 344L300 300L150 262Z"/>
<path fill="var(--mbb-shade)" d="M320 270C334 252 348 262 346 286C344 310 334 332 318 330Z"/>
<path fill="var(--mbb-deep)" d="M324 280C332 268 340 274 338 290C336 304 330 314 322 316Z"/>
<path fill="var(--mbb-rim)" d="M334 260C345 260 348 272 346 286C344 310 334 332 318 330C332 322 339 304 340 286C341 274 340 266 334 260Z"/>
<g clip-path="url(#mbb-face)">
<path fill="var(--mbb-light)" d="M140 140H340V420H140Z"/>
<path fill="var(--mbb-high)" d="M148 214C170 190 198 182 222 184C214 204 182 212 160 242L148 250ZM150 300C164 304 178 312 184 324C182 336 178 342 172 346C160 334 152 318 150 300Z"/>
<path fill="var(--mbb-mid)" d="M150 334C164 350 180 354 192 350C186 370 194 396 222 418H150Z"/>
<path fill="var(--mbb-shade)" d="M262 170C282 200 276 226 262 240C246 252 236 258 236 274C232 292 234 306 242 320C250 330 250 340 240 344C246 352 254 358 262 364C258 376 248 382 248 392C248 402 250 408 256 420H340V150Z"/>
<path fill="var(--mbb-rim)" d="M326 318C324 346 318 363 306 380C298 391 288 399 277 405C296 388 310 366 316 330Z"/>
<path fill="var(--mbb-light)" d="M254 314C268 306 284 305 296 308C290 328 278 346 268 354C260 342 254 328 254 314Z"/>
</g>
<path fill="var(--mbb-high)" d="M224 258C230 258 233 266 231 278C228 296 228 308 226 322C222 330 210 330 208 324C212 306 222 288 224 258Z"/>
<path fill="var(--mbb-deep)" d="M209 336C214 338 218 338 223 341C230 342 238 338 245 329C251 336 247 343 239 344C233 343 230 346.500 224 346.500C218 346 212 343 209 336Z"/>
<path fill="var(--mbb-hair)" d="M144 254C136 172 176 122 244 122C314 122 350 172 340 252L330 262C326 268 322 278 318 300C308 280 312 250 300 222C284 196 262 184 236 184C200 184 170 204 160 236C155 246 153 266 152 292C147 280 144 268 144 254Z"/>
<path fill="var(--mbb-hair-lit)" d="M144 254C136 172 176 122 244 122C206 142 178 172 170 206C158 222 154 238 150 256Z"/>
<path fill="var(--mbb-hair-mid)" d="M184 196C196 168 220 146 250 134C234 152 222 168 215 186C203 187 193 191 184 196ZM226 182C234 164 246 148 262 136C258 152 256 168 256 186C246 183 236 182 226 182Z"/>
<path fill="var(--mbb-rim)" d="M270 124C322 132 349 178 340 252L337 274L331 262C336 200 318 156 270 124Z"/>
<g data-part="eyes">
<g data-part="socket-left"><path fill="var(--mbb-mid)" d="M162 288C168 262 192 262 208 290C196 304 174 302 162 288Z"/></g>
<g data-part="socket-right"><path fill="var(--mbb-deep)" d="M244 290C256 262 286 260 298 284C286 302 260 304 244 290Z"/></g>
<g clip-path="url(#mbb-el)"><path fill="var(--mbb-eye)" d="M150 250H220V320H150Z"/><g data-k="pl" data-part="pupil-left"><circle cx="186" cy="286" r="12" fill="var(--mbb-iris)"/><path fill="var(--mbb-high)" d="M178 283.500L185 281.500L183 288Z"/></g></g>
<g clip-path="url(#mbb-er)"><path fill="#D9BDB4" d="M234 250H310V320H234Z"/><g data-k="pr" data-part="pupil-right"><circle cx="270" cy="285" r="12" fill="var(--mbb-iris)"/><path fill="var(--mbb-high)" d="M262 282L269 280L267 286.500Z"/></g></g>
<g data-part="lid-left"><path data-k="al" fill="var(--mbb-hair)"/></g><g data-part="lid-right"><path data-k="ar" fill="var(--mbb-hair)"/></g>
</g>
<g data-k="bl" data-part="brow-left"><path fill="var(--mbb-hair)" d="M152 262C160 247 182 242 211 247C215 252 214 262 209 265C190 259 170 257 152 262Z"/></g>
<g data-k="br" data-part="brow-right"><path fill="var(--mbb-hair)" d="M240 249C264 236 290 236 307 256C288 251 266 254 246 265C239 263 236 255 240 249Z"/></g>
<g data-part="mouth"><path data-k="mu" fill="var(--mbb-lip)"/><path data-k="mo" fill="var(--mbb-mid)"/><path data-k="mi" fill="var(--mbb-iris)"/></g>
<g data-k="bun" data-part="bun">
<path fill="var(--mbb-hair)" d="M238 142L246 116H292L300 140Z"/>
<path data-k="lock" fill="var(--mbb-rim)" d="M290 38C304 20 330 12 352 32C334 23 316 27 304 44Z"/>
<path fill="var(--mbb-hair)" d="M206 84C206 50 240 28 280 32C322 36 346 66 338 98C332 124 298 132 266 128C230 126 206 112 206 84Z"/>
<path fill="var(--mbb-hair-lit)" d="M252 127C222 122 206 106 206 84C206 54 234 34 266 32C240 48 226 74 236 98C242 110 250 118 262 127Z"/>
<path fill="var(--mbb-hair-mid)" d="M268 127C246 108 242 76 262 56C276 42 298 42 310 52C288 54 272 70 274 92C275 108 282 118 292 126Z"/>
<path fill="var(--mbb-rim)" d="M280 32C322 36 346 66 338 98C334 116 316 125 296 128C320 116 330 100 328 82C326 60 308 42 280 32Z"/>
<path fill="var(--mbb-knit)" d="M242 124C256 132 282 134 298 126L302 140C284 148 256 146 238 138Z"/>
<path fill="var(--mbb-knit-shade)" d="M276 131C284 130 292 129 298 126L302 140C294 144 284 145 276 145Z"/>
</g>
</g>
</g>
</svg>`;

  // An eye is two corners and two curves. Both lids, the opening and the lash line come from the same four numbers.
  const curve = (x0, y0, x1, y1, h) => `C${x0 + (x1 - x0) * .25} ${y0 - h} ${x0 + (x1 - x0) * .72} ${y1 - h} ${x1} ${y1}`;
  const EYES = { l: [207, 289, 163, 287], r: [245, 289, 297, 283] };
  const opening = ([a, b, c, d], up, low) => `M${a} ${b}${curve(a, b, c, d, up)}${curve(c, d, a, b, -low)}Z`;
  const lash = ([a, b, c, d], up) => { const s = Math.sign(c - a); return `M${a} ${b}${curve(a, b, c, d, up)}L${c + s * 2} ${d - 3}${curve(c + s, d - 3, a, b, up + 7)}Z`; };

  function draw(el, v) {
    const set = (k, d) => el[k].setAttribute('d', d.replace(/\d+\.\d+/g, (n) => (+n).toFixed(2)));
    const move = (k, t) => el[k].setAttribute('transform', t);
    const n = (x) => x.toFixed(2);
    move('head', `translate(${n(v.x)} ${n(v.y)}) rotate(${n(v.tilt)} 240 400)`);
    move('bun', `rotate(${n(v.bun)} 270 140)`);
    move('lock', `rotate(${n(v.lock)} 296 42)`);
    for (const s of ['l', 'r']) {
      const low = v['l' + s], up = v['u' + s] + (-low - v['u' + s]) * v.blink;
      set('e' + s, opening(EYES[s], up, low)); set('a' + s, lash(EYES[s], up));
      move('p' + s, `translate(${n(v.gx)} ${n(v.gy)})`);
    }
    move('bl', `translate(0 ${n(v.bly)}) rotate(${n(v.bla)} 208 256)`);
    move('br', `translate(0 ${n(v.bry)}) rotate(${n(v.bra)} 244 256)`);
    const x = v.mx, m = 365 + v.mm, a = 200 + x, ay = 364 + v.ml, b = 256 + x, by = 362 + v.mr;
    const back = `C${b - 12} ${m} ${236 + x} ${m} ${228 + x} ${m + 1}C${218 + x} ${m} ${212 + x} ${m} ${a} ${ay}Z`;
    set('mu', `M${a} ${ay}C${208 + x} ${m - 8} ${214 + x} ${m - 11} ${220 + x} ${m - 11}L${227 + x} ${m - 8}L${234 + x} ${m - 12}C${242 + x} ${m - 11} ${248 + x} ${m - 7} ${b} ${by}${back}`);
    set('mo', `M${a + 6} ${m + 2}C${212 + x} ${m + 16} ${240 + x} ${m + 17} ${b - 6} ${m + 1}Z`);
    set('mi', `M${a - 3} ${ay - 1}C${212 + x} ${m - 1} ${218 + x} ${m - 1} ${228 + x} ${m}C${236 + x} ${m - 1} ${b - 12} ${m - 2} ${b + 4} ${by - 2}C${b - 10} ${m + 4} ${238 + x} ${m + 4} ${228 + x} ${m + 4}C${216 + x} ${m + 4} ${210 + x} ${m + 3} ${a - 3} ${ay - 1}Z`);
  }

  const LABELS = {
    rest: 'Manbun: a calm face with heavy lids, one raised brow and dark hair tied in a high bun',
    unimpressed: 'Manbun, unimpressed: lids half down, one brow up, looking sideways',
    pleased: 'Manbun, pleased: brows eased and one corner of the mouth up',
  };
  // Spring speed (per second) and damping. Eyes lead, the head follows, the mouth comes last.
  const SPRING = { gx: [20, 1], gy: [20, 1], ul: [15, 1], ur: [15, 1], ll: [11, 1], lr: [11, 1], bly: [13, .75], bla: [13, .75], bry: [11, .7], bra: [11, .7],
    tilt: [7.5, .85], x: [7.5, .85], y: [7.5, .85], ml: [9, .9], mr: [9, .9], mm: [9, .9], mx: [9, .9] };
  const KEYS = Object.keys(SPRING);
  const between = (a, b) => a + Math.random() * (b - a);

  let copies = 0;
  window.Manbun_b = (host) => {
    const id = ++copies;   // two on one page must not share eye openings
    host.innerHTML = MARKUP.replace(/mbb-(frame|face|el|er)\b/g, `$&-${id}`);
    const svg = host.firstElementChild, el = {};
    host.querySelectorAll('[data-k]').forEach((e) => { el[e.dataset.k] = e; });
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const v = { ...POSES.rest, bun: 0, lock: 0, blink: 0 }, speed = { sway: 0, tip: 0 }, aim = { ...POSES.rest };
    KEYS.forEach((k) => { speed[k] = 0; });
    let pose = 'rest', sway = 0, tip = 0, glance = 0, onScreen = false, stopped = false, frame = 0, timer = 0, last = 0;
    let blinkAt = Infinity, blinkLength = 1, glanceAt = Infinity, glanceEnd = 0;

    const pull = (value, key, target, [w, z], dt) => { speed[key] += (w * w * (target - value) - 2 * z * w * speed[key]) * dt; return value + speed[key] * dt; };

    function step(dt) {
      let moving = 0;
      for (const k of KEYS) {
        // The idle glance: Manbun has noticed something at the edge of the screen, and lets it go.
        const target = POSES[pose][k] + (pose === 'rest' ? glance : glance * .4) * ({ gx: 8, bry: -5, tilt: -1.6, ul: -2 }[k] || 0);
        aim[k] += (target - aim[k]) * (1 - Math.exp(-dt * 22));   // softens the start, so a new pose never kicks
        v[k] = pull(v[k], k, aim[k], SPRING[k], dt);
        moving += Math.abs(target - v[k]) + Math.abs(speed[k]);
      }
      // The bun chases the head, and the loose hair chases the bun.
      const lean = v.tilt + v.x * .5;
      sway = pull(sway, 'sway', lean, [9, .32], dt); v.bun = (sway - lean) * 1.5;
      tip = pull(tip, 'tip', sway, [8, .28], dt); v.lock = (tip - sway) * 5;
      return moving + Math.abs(speed.sway) + Math.abs(speed.tip) + Math.abs(v.bun) > .06;
    }

    function blinkNow(now) {
      const t = (now - blinkAt) / blinkLength;
      if (t < 0) return 0;
      if (t > 300) { blinkAt = now + between(1800, 6500); blinkLength = 1; return 0; }
      const u = t < 90 ? t / 90 : t < 115 ? 1 : 1 - (t - 115) / 185;
      return u * u * (3 - 2 * u);
    }

    function tick(now) {
      frame = 0;
      const dt = Math.min(.034, (now - last) / 1000); last = now;
      if (now > glanceAt) { glance = 1; glanceEnd = now + between(900, 1500); glanceAt = Infinity; }
      if (glance && now > glanceEnd) { glance = 0; glanceAt = now + between(5000, 10000); }
      const a = step(dt / 2), b = step(dt / 2);
      v.blink = blinkNow(now);
      draw(el, v);
      if (a || b || v.blink) frame = requestAnimationFrame(tick);
      else timer = setTimeout(wake, Math.max(0, Math.min(blinkAt, glance ? glanceEnd : glanceAt) - now) + 1);   // nothing moves: no frames
    }

    function wake() {
      clearTimeout(timer);
      if (frame || stopped || still.matches || !onScreen || document.hidden) return;
      last = performance.now(); frame = requestAnimationFrame(tick);
    }

    // Runs on every change of who may move: off screen, tab hidden, reduced motion.
    function check() {
      cancelAnimationFrame(frame); clearTimeout(timer); frame = 0;
      const now = performance.now();
      blinkAt = now + between(1200, 3500); blinkLength = 1; glance = 0; glanceAt = now + between(3500, 7000);
      if (still.matches || !onScreen || document.hidden) {
        Object.assign(v, POSES[pose], { bun: 0, lock: 0, blink: 0 }); Object.assign(aim, POSES[pose]);
        for (const k in speed) speed[k] = 0;
        sway = tip = v.tilt + v.x * .5;
        draw(el, v);
      } else wake();
    }

    const watcher = new IntersectionObserver((e) => { onScreen = e[e.length - 1].isIntersecting; check(); });
    watcher.observe(host);
    still.addEventListener('change', check);
    document.addEventListener('visibilitychange', check);
    draw(el, v);

    return {
      face(name) {
        if (!POSES[name] || stopped) return;
        pose = name; svg.setAttribute('aria-label', LABELS[name]);
        if (still.matches || !onScreen || document.hidden) return check();
        const now = performance.now();
        glance = 0; glanceAt = now + between(6000, 10000);
        // Unimpressed gets one slow blink once the look has landed. An open blink is left to finish.
        if (now < blinkAt) { blinkAt = now + (name === 'unimpressed' ? 1300 : between(1500, 3000)); blinkLength = name === 'unimpressed' ? 2.4 : 1; }
        wake();
      },
      stop() {
        stopped = true; cancelAnimationFrame(frame); clearTimeout(timer);
        watcher.disconnect(); still.removeEventListener('change', check); document.removeEventListener('visibilitychange', check);
      },
    };
  };
})();
