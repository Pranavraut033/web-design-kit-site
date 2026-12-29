/* Manbun, the pickiest in the room, lives on a heading. Source of manbun.js, which is this file made small: see tools/build.sh.
   window.Manbun(wordElement, { pages: { generic, care }, say }) -> { show('generic' | 'care'), light({ x, y, warmth, level }), rest(on), stop() }
   One body with bones of fixed length. Acts only set goals; springs and planted feet do the moving, so any act can be broken off anywhere.
   Units: 1 is one unit of the drawing, x to the right, y UP from the baseline of the word, z towards the visitor. */
(() => {
  // How high the ink of a letter stands, 1/100 em per 1/40 em of width. Made by tools/measure-tops.mjs from the heading font.
  const TOPS = {
    M: '0 0 0 66 66 66 66 66 66 66 66 66 65 58 51 44 38 31 24 19 26 33 40 47 54 61 66 66 66 66 66 66 66 66 66 0 0 0 0',
    a: '0 17 41 45 48 50 51 52 53 54 54 54 54 54 54 53 53 52 50 48 44 21 0 0',
    n: '0 0 53 53 53 53 53 53 37 44 48 51 52 53 54 54 54 54 53 52 51 48 44 31 0 0',
    b: '0 0 72 72 72 72 72 72 72 43 47 50 52 53 54 54 54 54 53 52 51 48 46 41 30 0',
    u: '0 0 53 53 53 53 53 53 53 15 13 12 12 12 14 18 53 53 53 53 53 53 53 0 0 0',
  };
  // The head, drawn twice with the same points: seen from the side (the chosen sketch) and from the front (left and right alike).
  // Everything between is a mix of the two, and the other side is the mirror image, so turning never swaps a picture.
  const HEAD = {
    bun: ['M162 48C146 34 150 6 173 2C196 -2 214 14 210 35C206 55 180 64 162 48Z', '108 16 88 0 98 -32 125 -32 152 -32 162 0 142 16 134 23 116 23 108 16'],
    coil: ['M172 40C165 27 175 14 189 17M180 43C192 42 199 35 198 26', '112 6 107 -8 113 -20 121 -22 138 6 143 -8 137 -20 129 -22'],
    earF: ['M88 104C86 96 76 94 74 103C73 114 78 128 85 127C88 126 89 118 88 104Z', '72 104 69 95 58 94 56 103 55 114 60 128 68 127 71 126 72 118 72 104'],
    face: ['M74 56C66 70 63 84 65 97C62 103 61 114 65 122C67 128 66 131 67 137C69 153 78 164 94 168C114 171 142 156 154 140L166 128L168 70L140 40L96 38Z', '72 62 66 74 65 86 66 97 65 103 65 114 67 122 68 128 69 131 70 137 75 156 98 170 125 171 152 170 175 156 180 137 183 122 184 97 178 62 125 38'],
    hair: ['M72 70C67 42 90 25 120 26C164 27 193 56 190 98C189 122 185 140 174 150C166 145 163 134 164 122L156 118C158 104 156 94 150 84C152 72 144 62 130 58C118 50 98 46 86 52C78 56 75 62 72 70Z', '69 116 56 68 80 22 125 22 170 22 194 68 181 116 181 116 181 116 181 116 178 112 176 104 176 98 176 98 175 84 172 76 165 70 154 60 140 57 125 57 110 57 96 60 85 70 78 76 74 84 69 116'],
    strands: ['M96 42C116 36 138 38 154 47M124 48C138 49 148 52 156 55M154 78C158 71 162 67 167 63', '88 55 95 42 104 35 113 31 125 49 125 43 125 39 125 35 162 55 155 42 146 35 137 31'],
    tie: ['M152 44C156 36 166 36 172 43C177 49 179 56 175 62C168 65 154 56 152 44Z', '106 23 107 15 116 14 125 14 134 14 143 15 144 23 138 31 112 31 106 23'],
    ear: ['M154 106C156 95 170 93 174 103C177 114 170 129 161 128C155 127 153 119 154 106Z', '178 104 181 95 192 94 194 103 195 114 190 128 182 127 179 126 178 118 178 104'],
    earLine: ['M161 106C166 102 170 107 166 114', '184 106 188 101 191 107 187 115'],
    eyeF: ['M70 98C72 87 92 86 95 98C94 110 74 111 70 98Z', '86 100 89 87 112 87 116 100 113 113 90 114 86 100'],
    eyeN: ['M108 99C110 85 138 84 142 99C139 113 112 114 108 99Z', '134 100 138 87 161 87 164 100 160 114 137 113 134 100'],
    browF: ['M69 84C76 77 86 76 95 80C97 84 94 87 91 86C84 83 77 84 72 88C69 89 67 86 69 84Z', '84 85 91 77 104 76 113 80 116 84 113 87 110 86 102 83 93 83 87 88 84 89 82 87 84 85'],
    browN: ['M107 78C117 68 134 66 146 74C149 78 146 81 143 80C132 75 121 77 112 84C108 86 104 82 107 78Z', '137 80 146 76 159 77 166 85 168 87 166 89 163 88 157 83 148 83 140 86 137 87 134 84 137 80'],
    noseShade: ['M101 94C99 106 96 114 101 126C93 129 85 127 87 120C92 112 98 104 101 94Z', '125 112 128 116 131 121 132 125 128 127 122 127 118 125 119 121 122 116 125 112'],
    nose: ['M100 92C98 104 89 113 85 121C84 128 93 130 100 127', '115 118 114 125 119 128 125 128 131 128 136 125 135 118'],
  };
  for (const k in HEAD) { const a = HEAD[k][0]; HEAD[k] = { cmd: a.match(/[A-Z]/g), a: a.match(/-?\d+/g).map(Number), f: HEAD[k][1].split(' ').map(Number) }; }

  const INK = '#2B1022', RED = [228, 85, 63], RED2 = [181, 52, 47], LIT = [247, 132, 99], LEG = [146, 38, 54], LEG2 = [104, 26, 44], LEGLIT = [192, 66, 74],
    SKIN = [246, 197, 146], SKIN2 = [224, 154, 102], SKINLIT = [255, 222, 180], SHOE = [240, 194, 90], SHOE2 = [196, 146, 58];
  const UPPER = 62, FORE = 62, THIGH = 88, SHIN = 88, REACH = (THIGH + SHIN) * 0.982, TALL = 189;
  const { sin, cos, min, max, abs, hypot, sqrt, atan2, PI, sign, exp, random } = Math, RAD = PI / 180;
  const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, glide = (s) => s * s * s * (s * (s * 6 - 15) + 10);
  const blend = (a, b, t) => `rgb(${a.map((v, i) => mix(v, b[i], t).toFixed(0))})`, n1 = (v) => v.toFixed(1);
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + (b[2] || 0) * k];
  const between = (a, b) => a + random() * (b - a), one = (list) => list[random() * list.length | 0];

  // Two bones from a to c. `bend` turns the direction from a to c into the side the joint goes to. Returns the joint and where the end really is.
  function bones(a, c, l1, l2, bend, who, h) {
    let d = add(c, a, -1), n = hypot(...d) || 1e-6; const most = l1 + l2, soft = most * (who.curl == null ? 0.985 : 0.88), far = n < soft ? n : soft + (most * 0.985 - soft) * (1 - exp((soft - n) / (most * 0.12))), near = max(far, abs(l1 - l2) + 4);
    d = d.map((v) => v / n); const end = add(a, d, near), along = (l1 * l1 - l2 * l2 + near * near) / (2 * near), out = sqrt(max(0, l1 * l1 - along * along));
    // a joint swings round to its new side, also when hand and shoulder nearly meet and the side is hard to tell
    const flat = (v) => add(v, d, -(v[0] * d[0] + v[1] * d[1] + v[2] * d[2])), to = flat(bend(d)), p = who.side ? add(flat(who.side), to, h * 9) : to, m = hypot(...p) || 1e-6;
    who.side = p.map((v) => v / m);
    return [add(add(a, d, along), p, out / m), end];
  }
  // A closed soft form through the middles between its points.
  function blob(q) {
    const m = q.map((p, i) => { const n = q[(i + 1) % q.length]; return `${n1((p[0] + n[0]) / 2)} ${n1((p[1] + n[1]) / 2)}`; });
    return `M${m[0]}` + m.map((_, i) => { const k = (i + 1) % q.length; return `Q${n1(q[k][0])} ${n1(q[k][1])} ${m[k]}`; }).join('') + 'Z';
  }
  // The jumper: height above the hip, then how far it reaches to the back, to the front, and to each side when seen from the front.
  const TRUNK = [[-27, 26, 25, 27], [-18, 34, 31, 34], [4, 32, 31, 33], [34, 35, 29, 33], [62, 42, 27, 39], [84, 36, 23, 40], [98, 18, 14, 19]];
  // A limb: discs along the bones and the strips between them, so it keeps its shape from every side. `cut` leaves the root open.
  function limb(pts, r, more = 0, cut = 0, dx = 0, dy = 0) {
    let s = '';
    pts.forEach((p, i) => {
      const R = r[i] + more, x = p[0] + dx, y = -p[1] + dy;
      if (!cut || i) s += `M${n1(x - R)} ${n1(y)}a${n1(R)} ${n1(R)} 0 1 0 ${n1(2 * R)} 0a${n1(R)} ${n1(R)} 0 1 0 ${n1(-2 * R)} 0Z`;
      const q = pts[i + 1]; if (!q) return;
      let ax = x, ay = y, ra = R; const bx = q[0] + dx, by = -q[1] + dy, rb = r[i + 1] + more, k = i ? 0 : cut;
      ax = mix(ax, bx, k); ay = mix(ay, by, k); ra = mix(ra, rb, k);
      const l = hypot(bx - ax, by - ay); if (l < 0.5) return;
      const nx = -(by - ay) / l, ny = (bx - ax) / l;
      s += `M${n1(ax + nx * ra)} ${n1(ay + ny * ra)}L${n1(bx + nx * rb)} ${n1(by + ny * rb)}L${n1(bx - nx * rb)} ${n1(by - ny * rb)}L${n1(ax - nx * ra)} ${n1(ay - ny * ra)}Z`;
    });
    return s;
  }

  let count = 0;
  window.Manbun = (word, options = {}) => {
    const still = matchMedia('(prefers-reduced-motion: reduce)'), id = 'manbun' + ++count, text = word.textContent.trim(), before = [...word.childNodes];

    // ---------- The heading ----------
    // The letters become boxes that can tilt. The word itself stays one text: a hidden copy is read aloud, the letters are what is seen and selected.
    const spoken = Object.assign(document.createElement('span'), { textContent: text });
    spoken.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;user-select:none;-webkit-user-select:none';
    const shown = document.createElement('span'); shown.setAttribute('aria-hidden', 'true');
    const letters = [...text].map((ch) => { const el = Object.assign(document.createElement('span'), { textContent: ch }); el.style.display = 'inline-block'; return { ch, el, a: 0, va: 0, ga: 0, w: 9, z: 0.5, dip: 0, vd: 0, gd: 0, side: 1 }; });
    shown.append(...letters.map((l) => l.el));
    const oldStyle = word.style.cssText; word.style.position = 'relative'; word.style.zIndex = '0'; word.style.whiteSpace = 'nowrap'; word.style.display ||= 'inline-block';
    const probe = document.createElement('span'); probe.style.cssText = 'display:inline-block;width:0;height:0';

    const NS = 'http://www.w3.org/2000/svg';
    const el = (name, attrs = {}, parent) => { const n = document.createElementNS(NS, name); for (const k in attrs) n.setAttribute(k, attrs[k]); parent?.append(n); return n; };
    const layer = (z) => { const s = el('svg', { 'aria-hidden': 'true', width: 1, height: 1 }); s.style.cssText = `position:absolute;left:0;overflow:visible;pointer-events:none;z-index:${z}`; return s; };
    const back = layer(-1), front = layer(1), rootB = el('g', {}, back), rootF = el('g', {}, front), stage = el('g', {}, rootF);
    const defs = el('defs', {}, rootF), hole = el('rect', { x: -4000, y: -4000, width: 9000, height: 4000 }, el('clipPath', { id: id + 'hole' }, defs));
    el('g', { 'clip-path': `url(#${id}hole)`, id: id + 'behind' }, rootB);
    const behindBox = rootB.firstChild, body = el('g', { style: 'pointer-events:auto;cursor:pointer' }, rootF), shadow = el('g', { fill: '#071022' });
    stage.append(shadow);

    let K = 1, E = 200, H = [], wide = 0, base = 0, seat = 0;   // K: pixels in a unit; E: units in an em; H: height of the ground, every 2 units
    const lastOf = () => letters[letters.length - 1];
    function measure() {
      const size = parseFloat(getComputedStyle(word).fontSize);
      K = max(size * 0.0044, 0.56); E = size / K;
      word.append(probe); base = probe.offsetTop + probe.offsetHeight; probe.remove();
      letters.forEach((l) => {
        l.x = l.el.offsetLeft / K; l.wide = l.el.offsetWidth / K;
        const t = (TOPS[l.ch] || '0 ' + '54 '.repeat(max(1, l.wide / E * 40 - 2)) + '0').trim().split(' ').map((v) => v * E / 100);
        l.top = (x) => t[clamp(x / E * 40 | 0, 0, t.length - 1)] || 0;
        const ink = t.map((v, i) => v > E * 0.25 ? i : -1).filter((i) => i >= 0);
        l.l = ink[0] * E / 40; l.r = (ink.at(-1) + 1) * E / 40;
      });
      wide = lastOf().x + lastOf().wide; H = [];
      for (let x = 0; x < wide; x += 2) H.push(max(0, ...letters.map((l) => x >= l.x && x < l.x + l.wide ? l.top(x - l.x) : 0)));
      seat = lastOf().x + lastOf().r - 19;
      for (const s of [back, front]) s.style.top = base + 'px';
      rootB.setAttribute('transform', `scale(${K})`); rootF.setAttribute('transform', `scale(${K})`);
      hole.setAttribute('height', 4000);
    }
    const ground = (x) => H[x / 2 | 0] || 0;
    const tallest = (a, b) => { let m = 0; for (let x = min(a, b); x <= max(a, b); x += 2) m = max(m, ground(x)); return m; };
    // A place on a letter follows that letter when it tilts or gives.
    function spot(l, x, y) {
      const px = l.a > 0 ? l.r : l.l, s = sin(l.a * RAD), c = cos(l.a * RAD), dx = x - px;
      return [l.x + px + dx * c + y * s, y * c - dx * s - l.dip, 0];
    }
    // The nearest place that carries a whole foot: flat enough, solid in the middle.
    function hold(x, not) {
      let best = null, least = 1e9;
      for (let c = max(14, x - 46); c <= min(wide - 14, x + 46); c += 2) {
        const l = letters.find((q) => c >= q.x + q.l && c <= q.x + q.r); if (!l || l === not) continue;
        const top = tallest(c - 11, c + 13); let on = 0; for (let q = c - 12; q <= c + 14; q += 2) on += ground(q) > top - 7;
        const cost = abs(c - x) + (14 - on) * 5 + (ground(c) < top - 4 ? 40 : 0);
        if (cost < least) { least = cost; best = { l, x: c - l.x, y: top, at: c }; }
      }
      return best || { l: lastOf(), x: seat - lastOf().x, y: ground(seat), at: seat };
    }

    // ---------- The body ----------
    // name: [start, stiffness (rad/s), damping]. Eyes lead, the head follows, the trunk comes last.
    const S = {}, T = { px: [0, 12, 1], py: [0, 13, 1], tall: [TALL, 9, 0.95], yaw: [0, 7.5, 0.95], lean: [0, 8.5, 0.82], bend: [0, 8, 0.9], tilt: [0, 8, 0.8], twist: [0, 7, 0.9],
      hy: [0, 9, 0.92], hp: [0, 10, 0.85], roll: [0, 8.5, 0.72], ex: [0, 30, 1], ey: [0, 30, 1], lidN: [0, 34, 1], lidF: [0, 34, 1], brN: [0, 17, 0.75], brF: [0, 17, 0.75], frown: [0, 15, 0.9], mouth: [-0.4, 14, 0.9], smirk: [0, 14, 0.9], squash: [0, 20, 0.35] };
    for (const k in T) S[k] = { v: T[k][0], g: T[k][0], s: 0, w: T[k][1], z: T[k][2] };
    const set = (goals) => { for (const k in goals) S[k].g = goals[k]; };
    const move = (s, h, g = s.g) => { s.s += (s.w * s.w * (g - s.v) - 2 * s.z * s.w * s.s) * h; s.v += s.s * h; };
    // Feet and hands travel from the pose and speed they have to a goal that may itself move; at the end they sit on it exactly.
    const mover = (o) => ({ p: [0, 0, 0], v: [0, 0, 0], from: [0, 0, 0], v0: [0, 0, 0], goal: () => [0, 0, 0], t: 1, dur: 1, arc: [0, 0], ...o });
    const feet = [0, 1].map((i) => mover({ i, mode: 'hang', h: 0, vh: 0, gh: 0, air: 1, yaw: 0, yaw0: 0, yaw1: 0, lift: 0, swing: 0, lev: 0 }));
    const hands = [0, 1].map((i) => mover({ i, ang: -90, va: 0, curl: 0.4, fold: 0, thumb: 0, bend: 0, out: 0, g: { curl: 0.4, fold: 0, thumb: 0, bend: 0, out: 0, abs: null } }));
    function go(m, goal, dur, arc = [0, 0]) { m.from = [...m.p]; m.v0 = m.v.map((v) => clamp(v, -900, 900)); m.goal = goal; m.t = 0; const g = goal(); m.dur = max(dur, hypot(g[0] - m.p[0], g[1] - m.p[1]) / 480); m.arc = arc; }
    function carry(m, h, ease = [0, 1, 0, 1]) {
      m.t = min(1, m.t + h / m.dur); const s = m.t, g = m.goal(), hop = 16 * s * s * (1 - s) * (1 - s), k = m.dur * s * (1 - s) ** 3;
      const e = [glide(clamp((s - ease[0]) / (ease[1] - ease[0]))), glide(clamp((s - ease[2]) / (ease[3] - ease[2]))), glide(s)], was = m.p;
      m.p = g.map((v, i) => mix(m.from[i], v, e[i]) + m.v0[i] * k + (i < 2 ? m.arc[i] * hop : 0));
      m.v = m.p.map((v, i) => (v - was[i]) / h);
    }

    let seated = false, behind = true, climbed = 0, J = null, ramp = null, gaze = null, face = 1, clock = 0, blink = 0, nextBlink = 2, bun = { x: 0, y: 0, vx: 0, vy: 0, lx: 0, ly: 0 }, breath = 0;
    const near = () => S.yaw.v > 0 ? 1 : 0, pick = (w) => w === 'N' ? near() : w === 'F' ? 1 - near() : w;

    // Where every joint is now.
    function solve() {
      const t = S.yaw.v * RAD, f = [sin(t), 0, cos(t)], l = [cos(t), 0, -sin(t)], L = S.lean.v * RAD, ts = t + S.twist.v * RAD, ls = [cos(ts), 0, -sin(ts)];
      const up = [f[0] * sin(L) + l[0] * S.tilt.v / 60, cos(L), f[2] * sin(L)], P = [S.px.v, S.py.v, 0];
      const j = { ...J, f, l, up, P, s: clamp(f[0] * 2.2, -1, 1) };
      j.mid = add(add(P, up, 32), f, -S.bend.v); j.chest = add(P, up, 60 + breath); j.neck = add(add(P, up, 90 + breath), f, 5);
      j.sh = [1, -1].map((q) => add(add(P, up, 74 + breath), ls, q * 25)); j.hip = [1, -1].map((q) => add(P, l, q * 11));
      const hy = S.hy.v; j.hs = hy < 0 ? 1 : -1; j.hk = min(1.12, abs(hy));
      j.pivot = [mix(125, 146, j.hk), mix(164, 160, j.hk)]; j.turn = (S.roll.v + S.hp.v * hy * 13) * RAD;
      j.head = (x, y, dx = 0, dy = 0) => { const X = j.hs * (x - j.pivot[0]) + dx, Y = -(y - j.pivot[1]) + dy, c = cos(j.turn), s = sin(j.turn); return [j.neck[0] + X * c + Y * s, j.neck[1] + Y * c - X * s, 0]; };
      j.eyes = j.head(mix(125, 105, j.hk), 100);
      J = j; return j;
    }
    // Legs and arms, once the feet and hands are where they should be.
    function reach(j, H = 1) {
      j.ankle = []; j.knee = []; j.elbow = []; j.wrist = [];
      feet.forEach((m, i) => {
        m.air += ((m.mode !== 'touch') - m.air) * (1 - exp(-H * 12));   // toes up in the air lift the heel clear of the ground
        const h = m.h * RAD, fx = sin(m.yaw * RAD), f = -16 * cos(h) + 17 * sin(h), u = 16 * sin(h) + 17 * cos(h) + (h < 0 ? 14 * sin(-h) * m.air : 0);
        const want = [m.p[0] + f * fx, m.p[1] + u, j.hip[i][2]], [k, e] = bones(j.hip[i], want, THIGH, SHIN, (d) => [-d[1] * j.f[0], j.f[0] * d[0], -d[1] * j.f[2]], m, H);   // a knee goes forward under the hip and up in front of it, never the other way
        j.knee[i] = k; j.ankle[i] = e; m.slip = hypot(e[0] - want[0], e[1] - want[1]); m.at = [e[0] - f * fx, e[1] - u];
      });
      hands.forEach((m, i) => {
        const q = i ? -1 : 1, o = 1 - m.out, side = q * (1.35 - o), pole = (d) => [d[1] * j.f[0] * o + j.l[0] * side, -j.f[0] * d[0] * o - 0.15, d[1] * j.f[2] * o + j.l[2] * side];
        [j.elbow[i], j.wrist[i]] = bones(j.sh[i], m.q || m.p, UPPER, FORE, pole, m, H);
      });
    }

    function tick(h) {
      clock += h;
      // letters: a tilt with weight, and a small give under a foot
      letters.forEach((l) => {
        l.va += (l.w * l.w * (l.ga - l.a) - 2 * l.z * l.w * l.va) * h; l.a += l.va * h;
        l.vd += (500 * (l.gd - l.dip) - 22 * l.vd) * h; l.dip += l.vd * h;
      });
      pagesTick(h);
      if (ramp) { ramp.t = min(1, ramp.t + h / ramp.dur); S.px.g = mix(ramp.from, ramp.to, ramp.soft ? glide(ramp.t) : ramp.t); }
      // eyes and head
      const j0 = J || solve();
      let look = gaze && gaze();
      if (free && !quiet && pointer && hypot(pointer[0] - j0.eyes[0], pointer[1] - j0.eyes[1]) < 420) look = pointer;
      if (look) {
        const dx = (look[0] - j0.eyes[0]) / 170, dy = (look[1] - j0.eyes[1]) / 230;
        S.hy.g = clamp(dx, -1.08, 1.08); S.hp.g = clamp(-dy, -0.7, 1);
        S.ex.g = clamp((dx - S.hy.v) * 1.5 + S.hy.v * 0.62, -1.15, 1.15); S.ey.g = clamp(-dy * 1.3, -1, 1);
      }
      if (!quiet) { breath = 0.9 * sin(clock * 1.7); if (clock > nextBlink) { blink = clock + 0.11; nextBlink = clock + (random() < 0.15 ? 0.28 : between(2.2, 6.5)); } }
      const shut = clock < blink;
      const planted = feet.filter((m) => m.mode === 'plant');
      if (!seated && !behind && planted.length) {   // the hip goes with the lower foot and never farther than the legs are long
        let y = min(...planted.map((m) => m.lev)) + S.tall.v; const x = S.px.g;
        planted.forEach((m) => { y = min(y, m.lev + 17 + sqrt(max(900, REACH * REACH - (abs(m.goal()[0] - x) * 0.92) ** 2)) - 3); });
        S.py.g = y;
      }
      for (const k in S) { if (k[0] === 'l' && k[1] === 'i') move(S[k], h, shut ? 14 : S[k].g); else move(S[k], h); }
      // feet
      feet.forEach((m) => {
        const up = m.mode === 'plant' && m.goal()[1] > m.from[1] + 8, down = m.mode === 'plant' && m.goal()[1] < m.from[1] - 8;
        carry(m, h, up ? [0.2, 1, 0, 0.7] : down ? [0, 0.8, 0.3, 1] : undefined);
        m.yaw = mix(m.yaw0, m.yaw1, glide(m.t));
        let gh = m.gh;
        if (m.mode === 'plant') {
          const ahead = (S.px.v - m.p[0]) * sign(sin(m.yaw * RAD) || 1);
          gh = m.t < 1 ? m.stride * (m.t < 0.45 ? 34 * sin(m.t / 0.45 * PI) : -13 * sin((m.t - 0.45) / 0.55 * PI)) : seated ? 0 : clamp((ahead - 24) * 0.75, 0, 36);
          if (m.t === 1 && !m.landed) { m.landed = true; m.l.vd += 34; }
        }
        m.vh += (900 * (gh - m.h) - 54 * m.vh) * h; m.h += m.vh * h;
      });
      let j = solve();
      // whatever the springs want, a standing leg is not stretched: heel first, then the hip comes down
      planted.forEach((m) => {
        if (m.t < 1 || behind) return;
        for (let n = 0; n < 5; n++) {
          const hh = m.h * RAD, a = [m.p[0] + (-16 * cos(hh) + 17 * sin(hh)) * sin(m.yaw * RAD), m.p[1] + 16 * sin(hh) + 17 * cos(hh)], hip = j.hip[m.i], dx = a[0] - hip[0], most = a[1] + sqrt(max(0, REACH * REACH - dx * dx));
          if (hip[1] <= most) break;
          const trailing = (S.px.v - m.p[0]) * sin(m.yaw * RAD) > 10;
          if (trailing && m.h < 44) m.h += min(6, (hip[1] - most) * 1.2); else { S.py.v -= hip[1] - most; S.py.s = min(S.py.s, 0); j = solve(); break; }
        }
      });
      hands.forEach((m, i) => {
        carry(m, h); const r2 = (m.p[0] - j.sh[i][0]) ** 2 + (m.p[1] - j.sh[i][1]) ** 2; m.q = r2 < 1296 && !behind ? add(m.p, [j.s, 0, 0], 36 - r2 / 36) : m.p;   // a hand passes in front of its shoulder, not through it
        for (const k in m.g) if (k !== 'abs') m[k] += (m.g[k] - m[k]) * (1 - exp(-h * 13));
      });
      reach(j, h);
      // the hand hangs on behind the forearm and swings into place
      hands.forEach((m, i) => {
        const a = atan2(j.wrist[i][1] - j.elbow[i][1], j.wrist[i][0] - j.elbow[i][0]) / RAD, want = m.g.abs == null ? a + m.bend * j.s : j.s < 0 ? 180 - m.g.abs : m.g.abs;
        const d = ((want - m.ang) % 360 + 540) % 360 - 180; m.va += (340 * d - 24 * m.va) * h; m.ang += m.va * h;
      });
      // the bun is a weight on a soft stalk
      const b = j.head(mix(125, 185, j.hk), mix(-6, 31, j.hk));
      if (!bun.set) { bun.set = 1; bun.lx = b[0]; bun.ly = b[1]; }
      const ax = (b[0] - bun.lx) / h, ay = (b[1] - bun.ly) / h; bun.lx = b[0]; bun.ly = b[1];
      bun.vx += (-330 * bun.x - 11 * (bun.vx + ax * 0.5) - 5 * ax) * h; bun.vy += (-420 * bun.y - 12 * (bun.vy + ay * 0.5) - 5 * ay) * h;
      bun.x = clamp(bun.x + bun.vx * h, -11, 11); bun.y = clamp(bun.y + bun.vy * h, -8, 8);
      if (act) run(h);
    }

    // ---------- The drawing ----------
    const P = {}, mk = (name, attrs, parent) => P[name] = el('path', attrs, parent), line = { fill: 'none', stroke: INK, 'stroke-width': 3.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
    const G = {}; for (const k of ['leg0', 'leg1', 'arm0', 'arm1', 'neck', 'trunk', 'head']) G[k] = el('g', {}, body);
    // A form with an edge of light on the lamp's side and an edge of shade on the other, both cut out of the form itself.
    const forms = {};
    function form(name, parent, a, b, c) {
      el('path', {}, el('clipPath', { id: id + name }, defs)); const g = el('g', { 'clip-path': `url(#${id}${name})` }, parent);
      forms[name] = { clip: document.createElementNS(NS, 'path'), lit: el('path', { fill: blend(b, b, 0) }, g), mid: el('path', { fill: blend(a, a, 0) }, g), dim: el('path', { fill: blend(c, c, 0), 'fill-rule': 'evenodd' }, g), c: [a, b, c] };
      forms[name].clip = defs.lastChild.firstChild;
    }
    for (const i of [0, 1]) {
      for (const k of ['ink', 'fill', 'lit']) mk('leg' + k + i, k === 'ink' ? { fill: INK } : {}, G['leg' + i]);
      mk('shoe' + i, { stroke: INK, 'stroke-width': 2.2 }, G['leg' + i]); mk('sole' + i, { fill: INK, stroke: INK, 'stroke-width': 1.5, 'stroke-linejoin': 'round' }, G['leg' + i]);
      for (const k of ['ink', 'fill', 'lit']) mk('arm' + k + i, k === 'ink' ? { fill: INK } : {}, G['arm' + i]);
      const g = G['hand' + i] = el('g', {}, G['arm' + i]);
      mk('palmInk' + i, { fill: INK }, g);
      for (let n = 3; n >= 0; n--) { mk(`fi${i}${n}`, { ...line, 'stroke-width': 11.6 }, g); mk(`fs${i}${n}`, { ...line, 'stroke-width': 7.6 }, g); }
      mk('palm' + i, {}, g); mk('ti' + i, { ...line, 'stroke-width': 12 }, g); mk('ts' + i, { ...line, 'stroke-width': 8 }, g); mk('cuffInk' + i, { ...line }, G['arm' + i]);
    }
    mk('neck', { fill: blend(SKIN2, SKIN2, 0) }, G.neck);
    mk('trunkInk', { fill: INK, stroke: INK, 'stroke-width': 2.8 }, G.trunk); form('trunk', G.trunk, RED, LIT, RED2); mk('collar', { fill: blend(RED, LIT, 0.25), stroke: INK, 'stroke-width': 2.8 }, G.trunk);
    mk('earF', { fill: blend(SKIN2, SKIN, 0.4) }, G.head);
    const topknot = el('g', {}, G.head); form('bun', topknot, RED, LIT, RED2); mk('coil', line, topknot);
    form('face', G.head, SKIN, SKINLIT, SKIN2); form('hair', G.head, RED, LIT, RED2);
    mk('strands', { ...line, 'stroke-width': 2.6 }, G.head); mk('tie', { fill: blend(SHOE, SHOE, 0) }, G.head); mk('ear', { fill: blend(SKIN, SKIN, 0) }, G.head); mk('earLine', { ...line, 'stroke-width': 2.6 }, G.head);
    for (const k of ['F', 'N']) {
      const c = el('path', {}, el('clipPath', { id: id + 'eye' + k }, defs)), g = el('g', { 'clip-path': `url(#${id}eye${k})` }, G.head);
      P['eyeClip' + k] = c; mk('white' + k, { fill: '#FFF6E6' }, g); P['pupil' + k] = el('circle', { fill: INK }, g); P['glint' + k] = el('circle', { fill: '#FFF6E6' }, g); mk('lid' + k, { fill: '#EBB07C', stroke: INK, 'stroke-width': 3.4 }, g);
    }
    mk('browF', { fill: INK }, G.head); mk('browN', { fill: INK }, G.head); mk('noseShade', { fill: blend(SKIN2, SKIN2, 0) }, G.head); mk('nose', line, G.head); mk('mouth', line, G.head);

    let lamp = { x: -0.62, y: -0.78, warmth: 0.35, level: 1 }, order = '';
    const put = (n, d) => { P[n].setAttribute('d', d); };
    function shape(name, d, a, b) {
      const F = forms[name], l = lamp, t = (n) => `translate(${n1(-l.x * n)} ${n1(-l.y * n)})`;
      F.clip.setAttribute('d', d); F.lit.setAttribute('d', d); F.mid.setAttribute('d', d); F.mid.setAttribute('transform', t(a));
      F.dim.setAttribute('d', d + 'M-9e3 -9e3H9e3V9e3H-9e3Z'); F.dim.setAttribute('transform', t(-b));
    }
    function draw() {
      const j = J, s = j.s, away = [-lamp.x, -lamp.y], f = j.f[0]; const all = [];
      const depth = (z) => clamp(0.5 - z / 24);   // 0 on the near side, 1 on the far side
      for (const i of [0, 1]) {
        // leg and shoe
        const d = depth(j.hip[i][2]), m = feet[i], leg = [j.hip[i], j.knee[i], add(j.ankle[i], add(j.knee[i], j.ankle[i], -1), 0.12)], rl = [23, 18.5, 13.5];
        const D = limb(leg, rl); all.push(D);
        put('legink' + i, limb(leg, rl, 2.6, 0.3)); put('legfill' + i, D); P['legfill' + i].setAttribute('fill', blend(LEG, LEG2, d));
        put('leglit' + i, limb(leg, rl.map((r) => r * 0.17), 0, 0.25, lamp.x * 15, lamp.y * 15)); P['leglit' + i].setAttribute('fill', blend(LEGLIT, LEG, d));
        const a = j.ankle[i], h = -m.h * RAD, fx = sin(m.yaw * RAD), fz = abs(cos(m.yaw * RAD)) * (fx < 0 ? -1 : 1);
        const q = (u, v) => { const x = (u) * cos(-h) + (v - 17) * sin(-h), y = -(u) * sin(-h) + (v - 17) * cos(-h); return `${n1(a[0] + x * fx + (u - 8) / 24 * 10 * fz)} ${n1(-(a[1] + y))}`; };
        const shoe = `M${q(-15, 5)}C${q(-16, 14)} ${q(-14, 24)} ${q(-13, 31)}L${q(13, 32)}C${q(13, 23)} ${q(21, 21)} ${q(28, 18)}C${q(36, 15)} ${q(37, 9)} ${q(36, 5)}Z`;
        all.push(shoe); put('shoe' + i, shoe); P['shoe' + i].setAttribute('fill', blend(SHOE, SHOE2, d)); put('sole' + i, `M${q(-15, 6)}L${q(36, 6)}C${q(37, 2)} ${q(35, 0)} ${q(32, 0)}L${q(-12, 0)}C${q(-15, 0)} ${q(-16, 2)} ${q(-15, 6)}Z`);
        // arm
        const e = j.elbow[i], w = j.wrist[i], o = j.sh[i], da = depth(o[2] * 0.8), arm = [o, e, w], ra = [17, 15, 11.5], A = limb(arm, ra); all.push(A);
        put('armink' + i, limb(arm, ra, 2.6, 0.3)); put('armfill' + i, A); P['armfill' + i].setAttribute('fill', blend(RED, RED2, da));
        put('armlit' + i, limb(arm, ra.map((r) => r * 0.24), 0, 0.2, lamp.x * 10, lamp.y * 10)); P['armlit' + i].setAttribute('fill', blend(LIT, RED, da));
        // hand: x along it, y towards the thumb
        if (behind) { w[0] = hands[i].p[0]; w[1] = hands[i].p[1]; } const n = hands[i], g = n.ang * RAD, cx = cos(g), sx = sin(g), side = clamp(s + (i ? 0.9 : -0.9) * (1 - abs(s)), -1, 1) || 0.01, H2 = (x, y) => [w[0] + x * cx - y * side * sx, w[1] + x * sx + y * side * cx], h2 = (x, y) => { const v = H2(x, y); return `${n1(v[0])} ${n1(-v[1])}`; };
        const palm = [H2(3, 0), H2(12, 1), H2(17, -1)], rp = [9, 11.5, 11], skin = blend(SKIN, SKIN2, da * 0.45); all.push(limb(palm, rp));
        put('palmInk' + i, limb(palm, rp, 2)); put('palm' + i, limb(palm, rp)); P['palm' + i].setAttribute('fill', skin);
        for (let k = 0; k < 4; k++) {
          const u = k - 1.5, fold = k ? n.fold : 0, c = clamp(n.curl * (k ? 1 : 1 - n.fold) + (n.tap?.[k] || 0)), long = [21, 24, 22, 17][k] * (1 - 0.62 * c);
          const bx = mix(20 - abs(u) * 1.5, 19 - 7.6 * (k - 1), fold), by = mix(-u * 6.2, -6, fold), dir = mix(-u * 0.12, -1.62, fold), bow = c * -0.5 * (1 - fold);
          const mx = bx + cos(dir) * long * 0.55, my = by + sin(dir) * long * 0.55, tx = mx + cos(dir + bow) * long * 0.45, ty = my + sin(dir + bow) * long * 0.45, F = `M${h2(bx, by)}Q${h2(mx, my)} ${h2(tx, ty)}`;
          put(`fi${i}${k}`, F); put(`fs${i}${k}`, F); P[`fs${i}${k}`].setAttribute('stroke', skin);
        }
        const td = mix(0.75, 1.62, n.thumb), tl = mix(15, 22, n.thumb), th = `M${h2(8, 6)}Q${h2(8 + cos(td + 0.3) * tl * 0.6, 6 + sin(td + 0.3) * tl * 0.6)} ${h2(9 + cos(td) * tl, 6 + sin(td) * tl)}`;
        put('ti' + i, th); put('ts' + i, th); P['ts' + i].setAttribute('stroke', skin);
        const cl = hypot(w[0] - e[0], w[1] - e[1]) || 1, ux = (w[0] - e[0]) / cl, uy = (w[1] - e[1]) / cl;
        put('cuffInk' + i, `M${n1(w[0] - uy * 10.5)} ${n1(-(w[1] + ux * 10.5))}Q${n1(w[0] + ux * 5)} ${n1(-(w[1] + uy * 5))} ${n1(w[0] + uy * 10.5)} ${n1(-(w[1] - ux * 10.5))}`);
      }
      // trunk
      const open = abs(j.f[2]) ** 1.5, sideOf = (q) => TRUNK.map(([v, bk, fr, wide]) => {
        const c = v < 34 ? add(add(j.P, j.up, v), j.f, -S.bend.v * v / 34) : add(add(j.P, j.up, v), j.f, -S.bend.v * max(0, 1 - (v - 34) / 50)), w = mix(mix(bk, fr, 0.5 + 0.5 * q * s), wide, open) * q;
        return [c[0] + j.up[1] * w, -(c[1] - j.up[0] * w)];
      });
      const D = blob([...sideOf(-1), ...sideOf(1).reverse()]); all.push(D);
      put('trunkInk', D); shape('trunk', D, 5, 13);
      
      const c = add(j.P, j.up, 84 + breath), cw = mix(17, 21, open), ca = [j.up[1], -j.up[0]], cp = (u, v) => `${n1(c[0] + ca[0] * u + j.up[0] * v)} ${n1(-(c[1] + ca[1] * u + j.up[1] * v))}`;
      put('collar', `M${cp(-cw, 4)}C${cp(-cw, 14)} ${cp(cw, 14)} ${cp(cw, 4)}C${cp(cw, -9)} ${cp(-cw, -9)} ${cp(-cw, 4)}Z`);
      put('neck', limb([add(j.neck, j.up, -8), j.head(mix(125, 143, j.hk), 140)], [15, 16]));
      // head
      const k = j.hk, dy = -S.hp.v * 6, R = {};
      const morph = (name, ox = 0, oy = 0, rot = 0, cx = 0, cy = 0) => {
        const m = HEAD[name]; let d = '', at = 0; const c2 = cos(rot), s2 = sin(rot);
        for (const cmd of m.cmd) { d += cmd; for (let n = cmd === 'C' ? 3 : cmd === 'Z' ? 0 : 1; n--; at += 2) { let x = mix(m.f[at], m.a[at], k), y = mix(m.f[at + 1], m.a[at + 1], k); if (rot) { const X = x - cx, Y = y - cy; x = cx + X * c2 - Y * s2; y = cy + X * s2 + Y * c2; } const p = j.head(x + ox, y + oy); d += `${n1(p[0])} ${n1(-p[1])} `; } }
        return R[name] = d;
      };
      const bx = bun.x * j.hs, by = -bun.y, sq = S.squash.v;
      shape('bun', morph('bun', bx, by), 5, 9); put('coil', morph('coil', bx * 1.1, by * 1.1)); if (abs(sq) > 0.01) { const b = j.head(mix(125, 165, k), mix(14, 46, k)); topknot.setAttribute('transform', `translate(${n1(b[0])} ${n1(-b[1])}) scale(${(1 + sq * 0.5).toFixed(3)} ${(1 - sq).toFixed(3)}) translate(${n1(-b[0])} ${n1(b[1])})`); } else topknot.removeAttribute('transform');
      shape('face', morph('face'), 3, 9); shape('hair', morph('hair'), 6, 9); all.push(R.bun, R.face, R.hair);
      for (const n of ['earF', 'strands', 'tie', 'ear', 'earLine']) put(n, morph(n));
      const eye = (n, c, r, lid, wx) => {
        const d = morph('eye' + n, 0, dy); P['eyeClip' + n].setAttribute('d', d); put('white' + n, d);
        const g = clamp(S.ex.v * -j.hs, -1.2, 1.2), p = j.head(c[0] + g * wx, c[1] + 2 + dy + S.ey.v * 4.5), q = j.head(c[0] + g * wx + lamp.x * 3 * j.hs, c[1] + dy + S.ey.v * 4.5 + lamp.y * 2.4);
        P['pupil' + n].setAttribute('cx', n1(p[0])); P['pupil' + n].setAttribute('cy', n1(-p[1])); P['pupil' + n].setAttribute('r', r); P['glint' + n].setAttribute('cx', n1(q[0])); P['glint' + n].setAttribute('cy', n1(-q[1])); P['glint' + n].setAttribute('r', r * 0.27);
        const e = (x, y) => { const p = j.head(c[0] + x, c[1] + y + dy); return `${n1(p[0])} ${n1(-p[1])}`; }, y = lid - 1.5;
        put('lid' + n, `M${e(-24, -40)}L${e(-24, y + 1)}Q${e(0, y - 4)} ${e(24, y + 1)}L${e(24, -40)}Z`);
      };
      eye('F', [mix(101, 82.5, k), mix(100, 99, k)], mix(7.3, 6.5, k), S.lidF.v, mix(8, 6, k)); eye('N', [mix(149, 125, k), 100], mix(7.3, 7.5, k), S.lidN.v, mix(8, 10, k));
      const part = min(1, k * 1.6);   // one brow up and a crooked mouth belong to a side: seen from the front both sides are alike
      const both = (S.brN.v + S.brF.v) / 2, bN = mix(both, S.brN.v, part), bF = mix(both, S.brF.v, part), fr = S.frown.v * RAD * 9;
      put('browF', morph('browF', 0, dy - bF * 8, fr, mix(98, 82, k), 82)); put('browN', morph('browN', 0, dy - bN * 8, -fr, mix(152, 127, k), 78));
      put('noseShade', morph('noseShade', 0, dy * 1.3)); P.noseShade.setAttribute('opacity', clamp(0.35 + lamp.x * j.hs * -1.2 * k).toFixed(2)); put('nose', morph('nose', 0, dy * 1.3));
      const mx = mix(125, 97, k), my = mix(146, 141.5, k) + dy, mw = mix(15, 14, k), sm = S.mouth.v, sk = S.smirk.v * part, mo = (x, y) => { const p = j.head(mx + x, my + y); return `${n1(p[0])} ${n1(-p[1])}`; };
      put('mouth', `M${mo(-mw, -sm * 3.4)}C${mo(-mw * 0.4, sm * 3.2)} ${mo(mw * 0.4, sm * 3.2)} ${mo(mw, -sm * 3.4 - sk * 6)}`);
      // what is in front of what
      const over = [0, 1].map((i) => (j.elbow[i][2] + j.wrist[i][2]) / 2 > -7), farLeg = j.hip[0][2] < j.hip[1][2] ? 0 : 1, farArm = j.sh[0][2] < j.sh[1][2] ? 0 : 1;
      const names = []; if (!seated && !over[farArm]) names.push('arm' + farArm); names.push('leg' + farLeg, 'leg' + (1 - farLeg)); if (seated && !over[farArm]) names.push('arm' + farArm); if (!over[1 - farArm]) names.push('arm' + (1 - farArm));
      names.push('neck', 'trunk'); if (over[farArm] && !hands[farArm].top) names.push('arm' + farArm); names.push('head'); if (over[farArm] && hands[farArm].top) names.push('arm' + farArm); if (over[1 - farArm]) names.push('arm' + (1 - farArm));
      if (order !== names.join()) { order = names.join(); body.append(...names.map((n) => G[n])); }
      // the layer behind the letters, while Manbun is still coming up; the hands are already over the edge
      const home = behind ? behindBox : rootF; if (body.parentNode !== home) { home.append(body); }
      for (const i of [0, 1]) { const g = G['hand' + i], h = behind ? rootF : G['arm' + i]; if (g.parentNode !== h) h === rootF ? h.append(g) : h.insertBefore(g, P['cuffInk' + i]); if (behind) g.setAttribute('opacity', hands[i].seen ? 1 : 0); else g.removeAttribute('opacity'); }
      all.forEach((d, i) => (shadow.children[i] || el('path', {}, shadow)).setAttribute('d', behind ? '' : d)); shadow.setAttribute('transform', `translate(${n1(away[0] * 17)} ${n1(away[1] * 17)})`); shadow.setAttribute('opacity', (0.3 * lamp.level).toFixed(2));
      letters.forEach((l) => {
        const t = abs(l.a) < 0.004 && abs(l.dip) < 0.02 ? '' : `translateY(${(l.dip * K).toFixed(2)}px) rotate(${l.a.toFixed(3)}deg)`;
        if (l.t !== t) { l.el.style.transformOrigin = `${n1((l.a > 0 ? l.r : l.l) * K)}px ${n1(base - l.el.offsetTop)}px`; l.el.style.transform = l.t = t; }
      });
      pagesDraw();
    }

    // ---------- The pages on their cables ----------
    let sheets = [];
    function lower(kind) {
      const L = lastOf(), i = letters.length - 2, u = letters[i], e = kind === 'generic';
      const a = e ? L.x + L.l - 4 : letters[i - 1].x + letters[i - 1].l + E * 0.19, w = e ? E * 0.98 : L.x + L.l + E * 0.13 - a;
      const p = { kind, w, h: w * 0.68, x: a, y: 900, vy: 0, r: 0, vr: 0, clear: e ? (x) => x < a - 52 : (x) => x > a + w + 14, land: tallest(e ? L.x : u.x, e ? L.x + L.wide : u.x + u.wide) + 1, state: 'down', wait: true, on: e ? [L] : [u, L], pivot: e ? L.x + L.r - 3 : a + w };
      p.g = el('g', {}); stage.append(p.g); p.dark = el('rect', { width: w, height: p.h, rx: 9, fill: '#071022', opacity: 0.3 }, p.g);
      p.cable = el('path', { ...line, stroke: '#8FA9C6', 'stroke-width': 1.8 }); stage.prepend(p.cable); p.t = el('g', {}, p.g);
      const art = options.pages[kind], v = el('svg', { viewBox: art.getAttribute('viewBox'), width: w, height: p.h, y: -p.h, preserveAspectRatio: 'none' }, p.t); v.innerHTML = art.innerHTML;
      el('rect', { y: -p.h, width: w, height: p.h, fill: 'none', stroke: INK, 'stroke-width': 2.5 }, p.t);
      sheets.push(p); return p;
    }
    // A place on a page, from its lower left corner. A page being tipped turns about the edge of the last letter.
    const onPage = (p, x, y) => { const s = sin(p.r), c = cos(p.r), dx = p.x + x - p.pivot; return [p.pivot + dx * c + y * s + (p.dx || 0), p.y + y * c - dx * s, 0]; };
    function pagesTick(h) {
      sheets = sheets.filter((p) => {
        if (p.state === 'down' || p.state === 'up') {
          if (p.wait && p.clear(S.px.v) && !seated && !behind) p.wait = false; const g = p.state === 'up' ? 1100 : p.wait ? p.land + 190 : p.land, w = p.state === 'up' ? 2.6 : 4.2;
          p.vy += (w * w * (g - p.y) - 2 * w * p.vy) * h; p.y += p.vy * h;
          const down = p.y - p.land < 1.5 && p.state === 'down'; if (down !== !!p.down) { p.down = down; p.on.forEach((l) => { l.gd = down ? 1.6 : 0; }); }
          p.vr += (-30 * p.r - 2.4 * p.vr - (down ? 0 : p.vy * 0.0007)) * h; p.r += p.vr * h; if (down) p.r *= 0.96;
        } else if (p.state === 'tip') {   // past its balance it goes by itself
          p.vr += (p.r > 0.2 ? 7.5 * sin(p.r) : 60 * (p.push - p.r) - 14 * p.vr) * h; p.r += p.vr * h;
          if (p.r > 1.25) { p.state = 'fall'; p.vy = -60; p.vx = 120; p.on.forEach((l) => { l.gd = 0; }); }
        } else if (p.state === 'fall') { p.vy -= 1150 * h; p.y += p.vy * h; p.dx = (p.dx || 0) + p.vx * h; p.vr *= 1 - 0.4 * h; p.r += p.vr * h; }
        if (p.state === 'tip' || p.state === 'fall') p.loose = min(1, (p.loose || 0) + h * 1.1);
        if (p.y > -1500 && (p.state !== 'up' || p.y < 1000)) return true;
        p.on.forEach((l) => { l.gd = 0; }); p.g.remove(); p.cable.remove(); return false;
      });
    }
    function pagesDraw() {
      sheets.forEach((p) => {
        const o = onPage(p, 0, 0), t = `rotate(${n1(p.r / RAD)})`; p.t.setAttribute('transform', `translate(${n1(o[0])} ${n1(-o[1])}) ${t}`);
        p.dark.setAttribute('transform', `translate(${n1(o[0] - lamp.x * 17)} ${n1(-o[1] - lamp.y * 17)}) ${t} translate(0 ${n1(-p.h)})`);
        const up = glide(p.loose || 0) * 1300, a = p.loose ? [p.x + p.w * 0.16, p.land + p.h + up] : onPage(p, p.w * 0.16, p.h), b = p.loose ? [p.x + p.w * 0.84, p.land + p.h + up] : onPage(p, p.w * 0.84, p.h);
        p.cable.setAttribute('d', `M${n1(a[0])} ${n1(-a[1])}L${n1(mix(a[0], p.x + p.w * 0.16, 0.5))} -2400M${n1(b[0])} ${n1(-b[1])}L${n1(mix(b[0], p.x + p.w * 0.84, 0.5))} -2400`);
      });
    }

    // ---------- Acting ----------
    // An act is a generator. It yields seconds to wait, or a question to wait for. Dropping it is all it takes to break it off.
    let act = null, wait = 0, free = false, quiet = false, pointer = null, dead = false, seen = false, mark = false, asked = 0;
    const play = (g) => { for (const m of feet) if (m.mode === 'touch') { const p = m.p; m.goal = () => p; }  // whatever the foot was on may move away now
      for (const p of sheets) if (p.state === 'tip') p.push = 0.5; else if (p.state !== 'fall') p.state = 'up';
      act = g; wait = 0; free = false; mark = false; };
    function run(h) {
      if (typeof wait === 'function' ? !wait() : (wait -= h) > 0) return;
      const r = act.next(); if (r.done) act = null; else wait = r.value;
    }
    const at = (l, x, y) => () => spot(l, x, y);
    function plant(m, x, dur = 0.44, yaw = face * 66, lift = 0) {
      const to = hold(x), y0 = m.p[1], top = tallest(m.p[0], to.at) + 9;
      m.mode = 'plant'; m.l = to.l; m.lev = to.y; m.landed = false; m.stride = clamp(abs(to.at - m.p[0]) / 70); m.yaw0 = m.yaw; m.yaw1 = yaw;
      go(m, at(to.l, to.x, to.y), dur, [0, max(12, lift, min(top - max(y0, to.y), 60))]);
      return to.at;
    }
    const dangle = (i, far = 0) => () => { const f = J.f[0], n = feet[i]; return [J.hip[i][0] + f * (82 + 16 + far * 5) + f * n.swing * 26, J.hip[i][1] - 98 + abs(n.swing) * 7 - far * 3, 0]; };
    // A hand, by name or by side: N is the one nearer to the visitor
    function hand(w, goal, g = {}, dur = 0.55, arc) { const m = hands[pick(w)]; m.top = !!g.top; m.g = { curl: 0.35, fold: 0, thumb: 0, bend: 0, out: 0, abs: null, ...g }; m.tap = null; go(m, goal, dur, arc); return m; }
    const from = (i, f, u, l = 0) => () => add(add([J.sh[i][0], J.sh[i][1] + u, J.sh[i][2]], J.f, f), J.l, (i ? -1 : 1) * l);
    const hang = (w, dur = 0.7) => { const i = pick(w), q = i ? -1 : 1; hand(i, () => { const step = seated ? 0 : clamp((feet[i].p[0] - S.px.v) * sign(J.f[0] || 1), -60, 60) * -0.62; return add(add([J.sh[i][0], J.sh[i][1] - 113 + abs(step) * 0.28, J.sh[i][2]], J.f, 9 + step), J.l, q * 9); }, { curl: 0.42, bend: 10 }, dur, J.wrist && J.wrist[i][1] > J.sh[i][1] - 60 ? [J.s * 40, 0] : undefined); };
    const chin = (dur = 0.7) => hand('N', () => [J.neck[0] + J.s * 15, J.neck[1] - 21, 20], { curl: 0.66, fold: 1, abs: 99 }, dur);
    const onKnee = (w, dur = 0.7) => { const i = pick(w); hand(i, () => add(J.knee[i], [J.f[0] * -19, 23, J.f[2] * 6]), { curl: 0.45, abs: -56, thumb: 0.1 }, dur); };
    const onHip = (w, dur = 0.6) => { const i = pick(w); hand(i, () => add(add(add(J.P, J.l, (i ? -1 : 1) * 30), J.f, -15), [0, 20, 0]), { curl: 0.55, abs: -48, out: 0.3 }, dur); };
    const back2 = (w, dur = 0.7) => { const i = pick(w); hand(i, () => add(add(J.P, J.f, -40), [0, 34, 0]), { curl: 0.7, bend: -50 }, dur); };
    const calm = { lidN: 0, lidF: 0, brN: 0, brF: 0, frown: 0, mouth: -0.4, smirk: 0, roll: 0 }, dry = { ...calm, brN: 0.9, brF: -0.5, frown: 0.4, lidF: 3, lidN: 1, mouth: -0.8 };
    const ahead = () => [J.eyes[0] + sign(J.f[0] || 1) * 300, J.eyes[1] - 40], me = () => [J.eyes[0] + 4, J.eyes[1] - 8];
    const upright = { tall: TALL, lean: 3, bend: 0, tilt: 0, twist: 0 };
    const midfeet = () => (feet[0].goal()[0] + feet[1].goal()[0]) / 2;
    const shift = (to, dur, soft) => { ramp = { from: S.px.g, to, t: 0, dur, soft }; };

    function* standUp() {   // from the seat, from behind the letters, or with a foot in the air
      if (behind) yield* climb();
      if (seated) {
        ramp = null; free = false; const [n, f] = [near(), 1 - near()], top = ground(seat);
        // leans forward, pushes off with the hands and slides back, so that there is room for the feet
        set({ lean: 34, bend: 6, twist: 0, roll: 0, yaw: 50 }); gaze ||= ahead; hand(n, () => [seat - 40, top + 9, 20], { curl: 0.1, abs: -96, bend: 0 }, 0.4); hang(f, 0.5); yield 0.2;
        shift(seat - 60, 0.34, true); S.py.g = top + 36; yield 0.14;
        if (feet[f].mode !== 'plant') { plant(feet[f], seat + 9, 0.5, 50, 0); feet[f].arc = [30, 26]; yield 0.26; }
        S.py.g = top + 26;
        if (feet[n].mode !== 'plant') { plant(feet[n], seat - 6, 0.5, 50, 0); feet[n].arc = [34, 34]; yield 0.44; }
        S.px.g = midfeet() - 14; ramp = null; S.py.g = top + 64; set({ lean: 46 }); yield 0.2;
        seated = false; S.tall.v = S.py.v - min(feet[0].lev, feet[1].lev); S.tall.s = S.py.s; set({ tall: TALL }); yield 0.24;
        set({ lean: 2 }); hang(n, 0.6); yield 0.3;
      }
      S.lean.w = T.lean[1]; S.roll.w = T.roll[1]; S.py.w = T.py[1];
      let low = false;
      if (feet.every((m) => m.mode !== 'plant')) {   // lying: up on the hands first
        const top = ground(S.px.v); ramp = null; S.px.g = S.px.v; set({ lean: 48, roll: 0, py: top + 104 }); yield 0.34; low = true; S.tall.v = 104; S.tall.s = 0; set({ tall: 130 });
      }
      for (const m of feet) m.swing = 0;
      for (const m of feet) if (m.mode !== 'plant') { plant(m, S.px.v + face * (m.i === near() ? -14 : 16), low ? 0.5 : 0.36); if (low) m.arc = [-75, 0]; yield 0.36; }
    }
    function* walk(x, facing) {
      if (behind || seated || feet.some((m) => m.mode !== 'plant')) yield* standUp();
      x = clamp(x, 34, wide - 16);
      const d = sign(x - midfeet()) || 1, far = abs(x - midfeet()); facing ??= far > 26 ? d : face;
      if (facing !== d && far > 190) { yield* walk(x, d); yield* walk(x, facing); return; }   // a step or two back is fine, a whole walk is done forwards
      const turning = facing !== face; face = facing;
      if (far < 14 && !turning) return;
      set(upright); hang(0, 0.6); hang(1, 0.6);
      if (turning) { gaze = () => [S.px.v + face * 260, J.eyes[1] - 60]; S.twist.g = facing * 16; yield 0.16; S.yaw.g = facing * 30; } else S.yaw.g = facing * 60;
      let m = feet[0].goal()[0] * d < feet[1].goal()[0] * d ? feet[0] : feet[1], k = 0;
      const first = feet[1 - m.i].goal()[0];
      shift(mix(S.px.g, first, 0.75), 0.2, true); S.tilt.g = 0; yield 0.17;   // the weight goes onto the other foot before this one can leave
      for (let left = 2; left && k++ < 30;) {
        const stance = feet[1 - m.i], sx = stance.goal()[0], need = (x + d * 15 - sx) * d; let to;
        if (left < 2) { to = x - d * 15; left = 0; } else if (need <= 88) { to = sx + d * max(26, need); left = 1; } else to = sx + d * min(82, max(50, need / Math.ceil(need / 82)));
        const rise = abs(hold(to).y - m.lev) > 12, dur = (rise ? 0.56 : 0.45) + (turning && k < 2 ? 0.05 : 0);
        const got = plant(m, to, dur);
        S.yaw.g = face * (left ? 60 : 50); if (k > 1) S.twist.g = 0; S.lean.g = left ? 6 * d * face : 2;
        if (left < 2 && !left) shift((got + sx) / 2, dur * 0.95, false); else shift((got + sx) / 2 + d * 5, dur, false);
        if (k === 1) gaze = () => [S.px.v + face * 240, J.eyes[1] - 90];
        yield dur * 0.94; m = stance;
      }
      set({ lean: 2, twist: 0 }); yield 0.12;
    }
    function* sit() {
      if (seated) { shift(seat - 3, 0.5, true); S.py.g = ground(seat) + 25; for (const m of feet) if (m.mode !== 'hang') { m.mode = 'hang'; m.gh = -4; m.yaw0 = m.yaw; m.yaw1 = 58; go(m, dangle(m.i, m.i === near() ? 0 : 1), 0.5, [26, 24]); yield 0.3; } return; }
      yield* walk(seat - 2, 1);
      face = 1; const top = ground(seat); gaze = () => [seat + 120, top - 60];
      set({ yaw: 52, lean: 40, bend: 7, tall: 130 }); shift(seat - 58, 0.5, true); const n = 1; hand(n, () => [seat - 66, top + 9, 20], { curl: 0.1, abs: -96 }, 0.6); hang(0, 0.6); yield 0.34;
      seated = true; S.py.g = top + 25; S.py.w = 8.5; yield 0.5;
      const rear = feet[0].goal()[0] > feet[1].goal()[0] ? 0 : 1; for (const i of [rear, 1 - rear]) { const m = feet[i]; if (i !== rear) shift(seat - 3, 0.5, true); m.mode = 'hang'; m.gh = -4; m.yaw0 = m.yaw; m.yaw1 = 58; go(m, dangle(i, i ? 0 : 1), 0.62, [30, 40]); yield 0.3; }
      set({ lean: 18 }); S.py.w = 13; yield 0.34;
    }
    // Two ways to sit: chin in hand with the elbow on the knee, or both hands down and an eye on the heading.
    const ponder = [() => [J.eyes[0] + 300, J.eyes[1] - 90], () => [J.eyes[0] + 190, J.eyes[1] - 170]], guard = [() => [J.eyes[0] - 260, J.eyes[1] - 170], () => [J.eyes[0] - 220, J.eyes[1] - 110]];
    const seatPose = (alert, look) => { set({ yaw: alert ? 40 : 50, lean: alert ? 16 : 32, bend: alert ? 3 : 10, twist: 0, tilt: 0, ...calm }); if (alert) onKnee('N', 0.8); else chin(0.8); onKnee('F', 0.7); gaze = look || one(alert ? guard : ponder); };
    function* rest(sec) { seatPose(random() < 0.4); free = true; yield sec; free = false; }

    function* climb() {
      const x = letters[letters.length - 2].x + letters[letters.length - 2].wide - 6, top = tallest(x - 70, x + 60), i0 = [x + 78, x - 78].map((q) => hold(q));
      const grip = (i) => hand(i, () => { const p = spot(i0[i].l, i0[i].x, i0[i].y); return [p[0], p[1] + 5, 12]; }, { curl: 0.35, abs: J.s < 0 ? 270 : -90 }, 0.3);
      if (climbed < 1) {
        set({ px: x, py: -290, yaw: 0.6, lean: 0, hy: 0.02, tall: 150, lidN: -1, lidF: -1 }); for (const k of ['px', 'py', 'yaw']) { S[k].v = S[k].g; S[k].s = 0; }
        feet.forEach((m, i) => { m.mode = 'hang'; m.t = 1; m.goal = () => [J.hip[i][0], J.hip[i][1] - 168, 0]; m.gh = 40; m.yaw = m.yaw0 = m.yaw1 = i ? 12 : -12; });
        hands.forEach((m, i) => { m.p = [i0[i].at, top - 34, 12]; m.v = [0, 0, 0]; m.ang = -90; m.seen = 0; }); solve(); climbed = 1; bun.set = 0; yield 0.25;
      }
      for (const i of [1, 0]) if (!hands[i].seen || hands[i].t < 1) { hands[i].seen = 1; grip(i); yield i ? 0.42 : 0.5; }
      if (climbed < 2) { for (const k of [3, 2, 1, 0]) { hands[0].tap = [0, 0, 0, 0]; hands[0].tap[k] = 0.45; yield 0.07; } hands[0].tap = null; yield 0.45; climbed = 2; }
      if (climbed < 3) {   // the bun, then only the eyes
        gaze = () => [x, top - 40]; S.py.w = 5; set({ py: top - 178 }); yield 0.75; set({ py: top - 142, brN: 0.5, brF: 0.5 }); yield 0.75;
        gaze = () => [x - 260, top + 30]; yield 0.75; gaze = () => [x + 240, top - 60]; yield 0.6; gaze = me; yield 0.55; climbed = 3;
      }
      gaze = () => [x, top - 90]; S.py.w = 7; set({ py: top - 146, ...calm, frown: 0.7, mouth: -0.9 }); yield 0.24;
      set({ py: top + 26, lean: 26 }); hands.forEach((m) => { m.g.out = 0.7; }); yield 0.62;
      set({ px: x - 6 }); plant(feet[1], x - 12, 0.62, -14, 34); feet[1].arc = [-26, 26]; yield 0.5; S.py.g = top + 48; plant(feet[0], x + 24, 0.62, 14, 34); feet[0].arc = [24, 30]; yield 0.6;
      set({ px: midfeet() }); S.py.w = 13; S.tall.v = S.py.v - min(feet[0].lev, feet[1].lev); S.tall.s = 0; behind = false; climbed = 4; set({ tall: TALL, ...calm }); yield 0.14; set({ lean: 3 }); hang(0, 0.6); hang(1, 0.6); yield 0.5;
    }

    // One letter has slipped. On which side can it be reached, and is there a flank to push or only a raised corner to press?
    const crooked = () => letters.find((l) => abs(l.ga) > 0.5);
    function way(l) {
      const i = letters.indexOf(l); let best = null;
      for (const side of [1, -1]) { const n = letters[i + side]; if (!n) continue; const show = l.top(side > 0 ? l.r - 6 : l.l + 6) - n.top(side > 0 ? n.l + 12 : n.r - 14); if (!best || show > best.show + E * 0.05) best = { side, show, n }; }
      best.push = best.show > E * 0.1; return best;
    }
    function slip(l, much = 6.5) { const w = way(l); l.w = 6; l.z = 0.4; l.ga = l.much = much * (w.push ? w.side : -w.side); }
    const watch = (l) => () => spot(l, l.wide / 2, l.top(l.wide / 2));
    function* fix(l) {
      const { side, push, show } = way(l), edge = l.x + (side > 0 ? l.r : l.l), turn = -side; let a0 = l.ga;
      gaze = watch(l); yield 0.28; set({ ...dry, lean: S.lean.g - 9 }); if (seated) hang('N', 0.5); yield 0.75;                        // notices it, from the seat
      set({ lidF: 4.5, lidN: 3.5, frown: 0.9 }); yield 0.55; set(calm);
      const post = edge + side * (push ? 100 : 64);
      yield* walk(post, turn); gaze = watch(l);
      // looks: bends down to it, hands on the knees
      set({ lean: 40, bend: 7, tall: 158, ...dry }); shift(midfeet() + side * 14, 0.4, true); onKnee('N', 0.5); onKnee('F', 0.5); yield 0.65; set({ roll: turn * -11 }); yield 0.75; set({ roll: turn * 7 }); yield 0.45;
      // pushes
      const m = feet[(feet[0].goal()[0] - feet[1].goal()[0]) * turn > 0 ? 0 : 1], other = feet[1 - m.i], c = push ? [side > 0 ? l.r + 1 : l.l - 1, l.top(side > 0 ? l.r - 6 : l.l + 6) - show + min(35, show * 0.95)] : [side > 0 ? l.r - 17 : l.l + 17, tallest(edge - 24, edge + 24)];
      set({ roll: 0, lean: 4, bend: 0, tall: TALL - 14 }); hang('N', 0.45); hang('F', 0.45); shift(other.goal()[0] + side * 4, 0.3, true); yield 0.3;
      const touch = (up, dur) => { m.mode = 'touch'; m.gh = push ? show > 36 ? -76 : -34 : up ? -14 : 0; m.yaw0 = m.yaw; m.yaw1 = turn * 78; go(m, () => { const p = spot(l, c[0], c[1]); return [p[0] + (push && up ? side * 26 : 0), p[1] + (!push && up ? 34 : push && up ? 8 : 0), 0]; }, dur, [0, up ? 30 : 0]); };
      touch(1, 0.42); set({ lean: -16, tall: push ? 172 : TALL, yaw: turn * 70, frown: 1.2, mouth: -1, lidN: 4, lidF: 4, brN: 0, brF: -0.4 });
      hand('N', from(pick('N'), 38, -58, 10), { curl: 1, bend: 20, out: 0.4 }, 0.5); hand('F', from(pick('F'), -44, -50, 16), { curl: 0.2, bend: -25, out: 0.5 }, 0.5); yield 0.52;
      touch(0, 0.24); yield 0.24;
      l.w = 13; l.z = 1; set({ lean: push ? -27 : 15, tall: push ? 160 : TALL - 24 }); shift(S.px.g + turn * (push ? 9 : 12), 0.5, true);
      l.ga = a0 * 0.86; yield 0.42; l.ga = a0 * 0.93; set({ squash: 0 }); yield 0.16; l.ga = a0 * 0.72; yield 0.3;    // it resists
      l.w = 11; l.z = 0.62; l.ga = a0 * 0.2; set({ lean: push ? -7 : 20 }); shift(S.px.g + turn * 9, 0.3, true); yield 0.42;                     // it gives
      // steps back, tilts the head, takes the measure with a flat hand, one eye shut
      plant(m, post - turn * 4, 0.42); set({ ...upright, ...calm, yaw: turn * 56 }); hang('N', 0.5); hang('F', 0.5); shift(post, 0.4, true); yield 0.46;
      gaze = watch(l); const home = post + side * (letters.includes(l) && post + side * 44 > 40 && post + side * 44 < wide - 34 ? 40 : 0); yield* walk(home, turn); gaze = watch(l);
      set({ lean: -6, roll: turn * 13, brN: 0.6 }); yield 0.7;
      onHip('F'); hand('N', () => { const e = J.eyes, g = watch(l)(), d = hypot(g[0] - e[0], g[1] - e[1]) || 1; return [e[0] + (g[0] - e[0]) / d * 112, e[1] + (g[1] - e[1]) / d * 80 - 18, 30]; }, { curl: 0, thumb: 0.2, abs: 90 }, 0.6);
      set({ roll: turn * -4, lidF: 14, lidN: 2, brF: -0.6, lean: 6 }); yield 0.8; hands[near()].g.abs = 82; yield 0.55; set({ ...dry, roll: turn * -10 }); yield 0.5;            // not sure
      hang('N', 0.5); hang('F', 0.5); yield* walk(post, turn); gaze = watch(l); shift(other.goal()[0] + side * 3, 0.24, true); yield 0.22;
      touch(1, 0.34); set({ lean: -6, frown: 0.6 }); yield 0.38; a0 = 0; touch(0, 0.12); yield 0.1; l.w = 17; l.z = 0.32; l.ga = 0; l.va -= sign(l.a) * 14; yield 0.14;    // one more tap
      plant(m, post - turn * 5, 0.42); set({ ...upright, ...calm }); shift(post, 0.4, true); yield 0.75;
      set({ hp: 0.5, mouth: 0.35, smirk: 0.4, lidN: 3, lidF: 3 }); back2('N', 0.6); gaze = null; yield 0.3; set({ hp: 0 }); yield 0.7;
      set(calm); hang('N'); hang('F'); yield 0.5;
    }

    // ---------- Small habits ----------
    const habits = {
      *drum() { const m = hands[1 - near()]; for (let r = 0; r < 2; r++) { for (const k of [3, 2, 1, 0]) { m.tap = [0, 0, 0, 0]; m.tap[k] = 0.55; yield 0.085; } m.tap = null; yield between(0.25, 0.6); } },
      *foot() { const m = feet[near()], n = between(3, 6) | 0; const t0 = clock; for (let t = 0; t < n * 1.3; t = clock - t0) { m.swing = sin(t * PI * 2 / 1.3) * 0.5 * min(1, t, n * 1.3 - t); yield 0; } m.swing = 0; },
      *retie() {
        set({ lean: 12, bend: 2, hp: 0.6, lidN: 6, lidF: 6 }); gaze = null; const to = (q) => () => J.head(mix(125, 178, J.hk) + q * 24 * J.s * J.hs * J.hs, mix(22, 52, J.hk), bun.x, bun.y);
        hand('N', to(1), { curl: 0.5, abs: 120, out: 1, top: true }, 0.75, [0, 10]); hand('F', to(-1), { curl: 0.5, abs: 60, out: 1, top: false }, 0.75, [0, 10]); yield 0.85;
        for (let r = 0; r < 2; r++) { S.squash.g = 0.2; set({ roll: r ? 5 : -5 }); yield 0.24; S.squash.g = -0.1; yield 0.2; } S.squash.g = 0.24; yield 0.22; S.squash.g = 0; yield 0.25;
        set({ roll: 0, hp: 0, lidN: 0, lidF: 0 }); seatPose(); yield 0.9;
      },
      *read() {   // lies down on the letters and reads the text below upside down
        if ((document.documentElement.clientWidth - word.getBoundingClientRect().right) / K < 84) return;   // no room beside the word
        yield* walk(seat - 30, 1); const top = ground(seat), hip = seat - 104; gaze = () => [seat + 60, top - 80];
        for (const [i, x] of [[1, seat - 82], [0, seat - 68]]) hand(i, () => [x, top + 8, 10], { curl: 0.15, abs: -80, out: 0.2 }, 0.6);
        set({ lean: 72, tall: 118, bend: 6 }); shift(seat - 74, 0.5, true); yield 0.55;
        S.lean.w = S.roll.w = 6;
        for (const m of [feet[0], feet[1]]) { m.mode = 'touch'; m.gh = 40; go(m, () => [J.hip[m.i][0] - 92, J.hip[m.i][1] + 66 + m.swing * 22, 0], 0.8, [-75, -10]); set({ lean: 86 }); S.py.g = top + 34; S.py.w = 6; shift(hip, 0.7, true); yield 0.28; }
        gaze = null; set({ hy: 0.95, hp: 0, ...dry, roll: 132, ex: -0.6, ey: -0.6 }); yield 1.1;
        const t0 = clock; let next = 0, x = 0.6;
        for (let t = 0; t < 3.4; t = clock - t0) { feet[0].swing = sin(t * 3.1) * min(1, t, 3.4 - t); feet[1].swing = -feet[0].swing * 0.7; if (t > next) { S.ex.g = x = -x; next = t + between(0.4, 0.7); } yield 0; }
        set({ brN: 1.2, lidN: -2 }); yield 0.6; set({ ...calm, roll: 0 }); yield* standUp();
      },
      *stroll() {   // an inspection: to the far end, a look back, and home
        gaze = () => [60, J.eyes[1] - 120]; yield 0.4; yield* walk(letters[0].x + letters[0].l + 30, -1); back2('N'); back2('F'); set({ lean: 8, ...dry }); gaze = () => [J.eyes[0] - 200, J.eyes[1] - 250]; yield 1.5;
        set(calm); hang('N'); hang('F'); yield 0.6; yield* walk(S.px.v + 34, 1); gaze = () => [J.eyes[0] + 300, J.eyes[1] - 120]; onHip('N'); yield 1.5;
      },
    };
    let last = '';
    function* life() {
      if (behind) yield* standUp();
      if (!asked && !crooked()) { slip(letters[3] || letters[0]); asked = 1; }
      for (;;) {
        const l = crooked(); if (l) yield* fix(l);
        yield* sit(); seatPose(); yield 0.9; yield* rest(between(2.6, 6.5));
        for (let n = 1 + (random() * 3 | 0); n--;) {
          const names = Object.keys(habits).filter((k) => k !== last && (k !== 'stroll' || random() < 0.5)); last = one(names); yield* habits[last](); if (!seated) { yield* sit(); seatPose(); yield 0.8; }
          yield* rest(between(3, 9));
        }
        const loose = letters.filter((q) => q !== lastOf()); slip(one(loose), between(5, 6.8)); yield between(0.35, 0.8);
      }
    }
    function* after() { if (quiet) { yield* sit(); seatPose(); yield 1.2; return; } yield* life(); }

    // ---------- The visitor asks ----------
    function* judge(kind) {
      const p = lower(kind), L = lastOf(), e = kind === 'generic'; for (const n of feet) n.swing = 0; S.lean.w = T.lean[1]; S.roll.w = T.roll[1]; S.squash.g = 0;
      gaze = () => onPage(p, p.w / 2, p.h * 0.4); if (!behind) set({ ...calm, brN: 0.6, brF: 0.4 }); if (seated) hang('N', 0.4); yield 0.35;
      if (e) {
        const x = L.x + L.l - 100; if (!seated && S.px.v < x) face = 1;
        yield* walk(x, 1); gaze = () => onPage(p, p.w * 0.4, p.h * 0.55); onHip('F'); hang('N', 0.5); set({ yaw: 54, ...calm }); yield () => p.y - p.land < 26;
        set({ ...dry, lean: 16, bend: 5 }); chin(0.6); yield 0.5; options.say?.(kind); set({ roll: 9 }); yield 1.1; set({ roll: -3, lidN: 6, lidF: 6, lean: -4 }); yield 0.5; gaze = me; mark = true; yield 0.75;
        const m = feet[0], o = feet[1]; gaze = () => onPage(p, p.w / 2, p.h * 0.7); hang('N', 0.5); shift(o.goal()[0] - 2, 0.32, true); set({ ...calm, tall: TALL - 10 }); yield 0.3;
        const c = p.h * 0.5, touch = (gap, dur) => { m.mode = 'touch'; m.gh = -72; m.yaw0 = m.yaw; m.yaw1 = 78; go(m, () => add(onPage(p, -2, c), [-gap, gap * 0.1, 0]), dur, [0, 0]); };
        touch(30, 0.5); set({ lean: -12, yaw: 70 }); hand('N', from(1, 30, -66, 12), { curl: 0.9, bend: 20, out: 0.4 }, 0.5); yield 0.55; touch(0, 0.16); yield 0.16;
        p.state = 'tip'; p.push = 0.1; set({ lean: -18 }); yield 0.3; p.push = 0.34; set({ lean: -12 }); yield () => p.r > 0.2;
        plant(m, L.x - 34, 0.55); set({ ...upright, yaw: 56 }); shift(midfeet(), 0.45, true); hang('F', 0.6); yield 0.5; gaze = () => { const q = onPage(p, p.w / 2, 0); return [q[0], max(q[1], -300)]; };
        set({ lean: 12 }); yield 0.8; set({ lean: 2, lidN: 5, lidF: 5, mouth: 0.1 }); gaze = null; yield 0.6; set(calm);
      } else {
        const x = max(p.x + p.w + 40, L.x + L.wide * 0.55); yield* walk(min(x, seat - 2), -1); gaze = () => onPage(p, p.w * 0.6, p.h * 0.55); yield () => p.y - p.land < 26;
        set({ ...dry, lean: 20, bend: 6, tall: TALL - 16 }); chin(0.6); onHip('F'); yield 0.8; options.say?.(kind); set({ roll: -9 }); yield 1.1; set({ lean: 34, tall: TALL - 34, lidN: 3, lidF: 3, brN: 0.2, brF: 0.2, roll: -3 }); gaze = () => onPage(p, p.w * 0.3, p.h * 0.7); yield 1.3; gaze = () => onPage(p, p.w * 0.75, p.h * 0.4); yield 1.1;
        set({ ...calm, brN: 0.4, brF: 0.4, mouth: 0.55, lean: 6, tall: TALL }); yield 0.6; hang('N', 0.5); hang('F', 0.5);
        yield* sit(); seatPose(true); set({ mouth: 0.6, lidN: 1.5, lidF: 1.5 }); gaze = () => onPage(p, p.w * 0.6, p.h * 0.6); yield 1.4; mark = true; yield 6.5; set(calm); p.state = quiet ? p.state : 'up';
      }
      yield* after();
    }
    const clear = () => { sheets.forEach((p) => { p.g.remove(); p.cable.remove(); }); sheets = []; };
    let turnOf = random() * 4 | 0;
    function* poked() {
      if (behind) { yield* after(); return; }
      gaze = me; yield 0.3;
      const kind = turnOf++ % 4, n = near();
      if (kind === 0) { set({ ...dry, brN: 1.3 }); yield 1.1; blink = clock + 0.3; yield 0.7; }                                  // a long look, a slow blink
      if (kind === 1) { set(dry); hand(n, from(n, 40, -14, 16), { curl: 0.1, abs: 70 }, 0.4); yield 0.45; for (let r = 0; r < 2; r++) { hands[n].g.abs = -10; yield 0.16; hands[n].g.abs = 75; yield 0.2; } gaze = ahead; yield 0.4; }   // off you go
      if (kind === 2) { set({ ...dry, lidN: 5, lidF: 5 }); gaze = ahead; hand(n, from(n, 34, 6, 12), { curl: 1, fold: 1, abs: 92 }, 0.4); yield 1.3; }   // one finger: not now
      if (kind === 3) { set({ ...dry, brN: 0.9, brF: 0.9, lean: S.lean.g - 12 }); hand(n, () => J.head(mix(125, 190, J.hk), mix(10, 40, J.hk), bun.x, bun.y), { curl: 0.4, abs: 110, out: 1, top: true }, 0.45); yield 0.6; S.squash.g = 0.12; yield 0.2; S.squash.g = 0; yield 0.8; }   // the bun is still there
      set(calm); if (seated) seatPose(); else { set(upright); hang(n, 0.5); } yield 0.5; yield* after();
    }

    // ---------- Running ----------
    let frame = 0, then = 0;
    function loop(now) {
      frame = 0; const dt = min(0.05, then ? (now - then) / 1000 : 1 / 60); then = now;
      const n = Math.ceil(dt * 240 - 1e-6); for (let i = 0; i < n; i++) tick(dt / n);
      draw();
      if (quiet && !act && clock > calmAt) return void (then = 0);   // sitting still: nothing left to draw
      if (act) calmAt = clock + 2.5; wake();
    }
    let calmAt = 0;
    const wake = () => { if (!dead && seen && !document.hidden && !still.matches) frame ||= requestAnimationFrame(loop); else { cancelAnimationFrame(frame); frame = then = 0; } };
    // Without motion the same acts are played to their telling pose before anything is drawn.
    function pose(g) { clear(); play(g); const was = quiet; quiet = true; blink = 0; for (let n = 0; n < 9600 && act && !mark; n++) tick(1 / 240); act = null; for (let n = 0; n < 480; n++) tick(1 / 240); quiet = was; draw(); }
    function skipArrival() {   // simply there, on the seat
      const was = quiet; quiet = true; blink = 0; act = ramp = null; free = false; behind = false; climbed = 4; seated = true; face = 1; const top = ground(seat); const settle = () => { for (const k in S) { S[k].v = S[k].g; S[k].s = 0; } };
      set({ px: seat - 3, py: top + 25, yaw: 50 }); settle(); solve();
      feet.forEach((m, i) => { m.mode = 'hang'; m.gh = m.h = -4; m.yaw = m.yaw0 = m.yaw1 = 58; m.goal = dangle(i, i ? 0 : 1); m.t = 1; m.v0 = [0, 0, 0]; m.p = m.goal(); }); reach(J);
      seatPose(false, ponder[0]); settle(); hands.forEach((m) => { m.t = 1; m.v0 = [0, 0, 0]; }); for (let n = 0; n < 500; n++) tick(1 / 240); quiet = was;
    }
    function* sitDown() { yield* sit(); seatPose(); yield 1; }
    const start = () => { if (dead) return; if (still.matches) { clear(); letters.forEach((l) => { l.ga = l.a = l.va = 0; }); act = null; skipArrival(); draw(); } else if (!act) play(after()); wake(); };
    // After a change of size every place on the letters is a new one, so Manbun is put back on the seat.
    function lay() { const e = E, k = K, w = wide; measure(); if (e === E && k === K && abs(w - wide) < 1) return; if (begun) { clear(); skipArrival(); if (!still.matches) play(after()); draw(); wake(); } }

    word.replaceChildren(spoken, shown, back, front); measure();
    let begun = false;
    const eyeOn = new IntersectionObserver(([e]) => { if (!e.isIntersecting || begun) return; begun = true; eyeOn.disconnect(); solve(); start(); options.first?.(); }, { threshold: 0.6 });
    // Manbun stands far above the word, so the acts go on until the head has left the window too
    const near2 = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }, { rootMargin: '0px 0px 350px 0px' });
    const sized = new ResizeObserver(() => lay()), onMove = (e) => { if (e.pointerType === 'touch') return; const m = rootF.getScreenCTM(); if (!m) return; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); pointer = [p.x, -p.y]; }, gone = () => { pointer = null; };
    const hit = () => { if (still.matches || behind) return; play(poked()); wake(); }, vis = () => wake(), changed = () => { if (begun) start(); };
    document.fonts?.ready.then(() => { if (!dead) { lay(); eyeOn.observe(word); near2.observe(word); sized.observe(word); } });
    addEventListener('pointermove', onMove, { passive: true }); document.documentElement.addEventListener('pointerleave', gone); body.addEventListener('click', hit); document.addEventListener('visibilitychange', vis); still.addEventListener('change', changed);

    const api = {
      show(kind) { if (dead || !options.pages?.[kind]) return; if (still.matches) { pose(judge(kind)); return; } if (!begun) return; play(judge(kind)); wake(); },
      light(o) { lamp = { ...lamp, ...o }; const n = hypot(lamp.x, lamp.y) || 1; lamp.x /= n; lamp.y /= n; for (const f of Object.values(forms)) { const [a, b, c] = f.c, w = b.map((v, i) => v + [6, 0, -26][i] * lamp.warmth); f.lit.setAttribute('fill', blend(a, w, clamp(lamp.level))); f.dim.setAttribute('fill', blend(a, c, clamp(0.35 + lamp.level * 0.65))); } if (J && J.knee) draw(); },
      rest(on = true) { quiet = on; free = false; if (still.matches || dead || !begun) return; if (on) letters.forEach((l) => { l.ga = 0; }); play(on ? sitDown() : life()); calmAt = clock + 2.5; wake(); },
      stop() { dead = true; cancelAnimationFrame(frame); eyeOn.disconnect(); near2.disconnect(); sized.disconnect(); removeEventListener('pointermove', onMove); document.documentElement.removeEventListener('pointerleave', gone); document.removeEventListener('visibilitychange', vis); still.removeEventListener('change', changed); word.replaceChildren(...before); word.style.cssText = oldStyle; },
    };
    if (options.debug) api.debug = { get J() { return J; }, feet, letters, get behind() { return behind; } };   // for tools/check.mjs
    api.start = (name) => { const run = { walk: habits.stroll, habit: function* () { for (const k of ['drum', 'foot', 'retie', 'read']) { yield* habits[k](); yield 0.8; } }, fix: function* () { slip(letters[3] || letters[0]); yield 0.5; yield* fix(crooked()); } }[name]; skipArrival(); if (run && !still.matches) play((function* () { yield 0.6; yield* run(); yield* after(); })()); };
    api.light({});
    return api;
  };
})();
