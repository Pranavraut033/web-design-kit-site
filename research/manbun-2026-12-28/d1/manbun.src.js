/* Manbun, on the heading. window.Manbun(wordElement, { act }) -> { show('generic' | 'care'), light({ x, y, warmth, level }), rest(on), stop() }
   The word must read "Manbun". The body is a small skeleton with depth: joints have x (right), y (down) and z (towards the visitor), and are
   drawn flat. Lengths are in body units; one unit is `S` pixels. */
(() => {
  // How high the top of each letter lies, in thousandths of an em, every 0.02 em. Printed by bake.mjs. 0 is a gap.
  const TOPS = {
    M: [0,0,0,660,660,660,660,660,660,660,660,660,660,660,660,659,603,548,493,438,382,327,0,0,0,0,308,365,421,478,534,591,647,660,660,660,660,660,660,660,660,660,660,660,0,0,0,0],
    a: [0,0,383,428,457,479,495,508,517,525,531,535,538,540,542,542,541,540,537,533,528,520,510,495,475,443,383,0,0,0],
    n: [0,0,0,528,528,528,528,528,528,528,373,426,466,492,510,523,531,537,540,542,542,540,536,530,521,508,489,462,416,0,0,0],
    b: [0,0,0,720,720,720,720,720,720,720,720,406,452,483,504,518,528,535,538,540,540,538,534,528,519,507,492,471,443,403,326,0],
    u: [0,0,0,528,528,528,528,528,528,528,528,0,0,0,0,0,0,0,0,0,0,528,528,528,528,528,528,528,528,0,0,0],
  };
  const { sin, cos, abs, min, max, hypot, atan2, acos, sqrt, exp, sign, floor, PI, random } = Math;
  const mix = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), smooth = (x) => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); };
  const n = (v) => +v.toFixed(2), P = (x, y) => `${n(x)} ${n(y)}`, turnBy = (x, y, a) => [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)], any = (list) => list[random() * list.length | 0];

  // ---------- Measures of the body ----------
  const THIGH = 88, SHIN = 84, LEG = THIGH + SHIN, SOLE = 22.5, HIP = 14, SPINE = 104, SHOULDER = 34, UPPER = 66, FORE = 60, TOE = 30, HEEL = 10, STRIDE = 82, SEAT = 25;

  // ---------- The head: the face of the sketch (turned three quarters to the left) and the same face from the front ----------
  // Both have the same number of points, so a turn is a blend. From the front everything is its own mirror, so crossing the middle shows no change.
  const sym = (half) => [...half, ...half.slice(0, -1).reverse().map(([x, y]) => [252 - x, y])], flip = (pts) => pts.map(([x, y]) => [252 - x, y]);
  const pts = (s) => s.trim().split(/\s+/).map((p) => p.split(',').map(Number));
  const NEAR = { ear: pts('174,104 176,95 188,94 189,104 190,115 184,126 178,126 174,125 173,116 174,104'), brow: pts('136,79 145,71 157,71 167,78'), eye: pts('136,99 138,86 163,86 166,99 163,112 139,112 136,99'), hole: pts('179,107 183,102 186,108 182,115'), s1: pts('166,56 160,44 150,36 138,31'), s2: pts('144,43 141,39 137,35 133,32') };
  const SHAPES = {   // [turned, front]
    face: [pts('118,36 100,36 84,42 74,56 66,70 63,84 65,97 62,103 61,114 65,122 67,128 66,131 67,137 69,153 78,164 94,168 114,171 142,156 154,140 160,134 165,131 166,128 168,112 169,100 168,90 168,78 166,66 160,56 150,42 136,36 118,36'), sym(pts('126,34 106,34 88,42 80,58 74,72 72,86 72,98 71,106 71,114 73,122 74,128 74,132 76,138 82,156 104,170 126,170'))],
    hair: [pts('120,26 102,25 90,30 82,37 74,45 70,56 72,70 73,67 74,65 75,63 77,58 80,55 86,52 98,46 118,50 130,58 144,62 152,72 150,84 156,94 160,108 163,122 163,134 166,145 174,150 185,140 189,122 190,98 193,56 164,27 120,26'), sym(pts('126,22 106,22 88,32 79,48 70,64 66,84 69,104 72,104 74,102 76,98 77,86 80,74 90,62 100,52 114,48 126,48'))],
    bun: [pts('178,1 163,1 150,11 150,27 150,44 163,59 180,59 197,59 210,47 211,30 211,13 196,1 178,1'), sym(pts('126,-20 108,-20 94,-7 94,11 94,29 108,42 126,42'))],
    curlA: [pts('172,40 165,27 175,14 189,17'), pts('113,20 105,8 112,-5 124,-6')], curlB: [pts('198,26 199,35 192,42 180,43'), pts('128,-6 140,-5 147,8 139,20')],
    earN: [pts('154,106 156,95 170,93 174,103 177,114 170,129 161,128 155,127 153,119 154,106'), NEAR.ear], earF: [flip(NEAR.ear).map(([x, y]) => [x + 14, y]), flip(NEAR.ear)],
    holeN: [pts('161,106 166,102 170,107 166,114'), NEAR.hole], holeF: [flip(NEAR.hole).map(([x, y]) => [x + 14, y]), flip(NEAR.hole)],
    s1: [pts('96,42 116,36 138,38 154,47'), flip(NEAR.s1)], s2: [pts('124,48 138,49 148,52 156,55'), flip(NEAR.s2)], s3: [pts('154,78 158,71 162,67 167,63'), NEAR.s2], s4: [pts('173,98 178,88 178,78 174,69'), NEAR.s1],
    eyeN: [pts('108,99 110,85 138,84 142,99 139,113 112,114 108,99'), NEAR.eye], eyeF: [pts('95,98 92,86 72,87 70,98 74,111 94,110 95,98'), flip(NEAR.eye)],
    nose: [pts('100,92 98,104 89,113 85,121 84,128 93,130 100,127'), pts('115,115 114,124 119,128 126,128 133,128 138,124 137,115')],
  };
  const path = (p, close = '') => `M${P(...p[0])}` + p.slice(1).map(([x, y], i) => (i % 3 ? ' ' : 'C') + P(x, y)).join('') + close;
  const morph = (name, k) => SHAPES[name][1].map(([x, y], i) => [mix(x, SHAPES[name][0][i][0], k), mix(y, SHAPES[name][0][i][1], k)]);
  // lids: up is open. brows: height and turn, far then near. mouth: four heights and a shift
  const FACES = {
    rest: { ll: 0, lr: 0, bl: 0, bt: 0, br: 0, bu: 0, m0: 0, m1: 0, m2: 0, m3: 0, mx: 0 },
    unimpressed: { ll: 5, lr: 3, bl: 6, bt: 6, br: -9, bu: 7, m0: 5, m1: -2, m2: 1, m3: -3, mx: 3 },
    pleased: { ll: -1, lr: -1.5, bl: -4, bt: -3, br: -5, bu: 1, m0: -2, m1: 5, m2: 7, m3: -7, mx: 1 },
    narrow: { ll: 4, lr: 4.5, bl: 7, bt: 5, br: 6, bu: -5, m0: 1, m1: -1, m2: -2, m3: 0, mx: -2 },
    notice: { ll: -5, lr: -6, bl: -3, bt: -2, br: -12, bu: -2, m0: 1, m1: 0, m2: 0, m3: 0, mx: 0 },
  };
  // Per finger: root x, root y, angle, length; the thumb is last. x runs along the hand, +y is the side away from the thumb.
  const HANDS = {
    relax: [[15,-7,.12,12],[17,-2.3,.16,13],[16,2.4,.24,11],[13,6.8,.4,8],[5,-7,-.35,14]],
    flat: [[16,-3,.05,15],[18,-1,.1,16],[17,1,.15,14],[14,3,.25,11],[7,-3,.3,12]],
    fist: [[15,-7,.9,5],[16,-2.3,.9,5],[15,2.4,.9,5],[12,6.8,.9,4],[9,-8,.7,10]],
    chin: [[17,-6,-.06,29],[15,2,1.42,15],[7,3,1.46,15],[-1,3,1.5,12],[8,-3,.5,5]],
    peek: [[2,-8,0,13],[2,-2.7,0,16],[2,2.7,0,15],[2,8,0,11],[0,-12,-.5,3]],
    over: [[2,-8,0,-13],[2,-2.7,0,-16],[2,2.7,0,-15],[2,8,0,-11],[0,-12,-.5,3]],
    pinch: [[15,-6,.35,14],[17,-2,.4,14],[16,2.4,.5,11],[13,6,.7,8],[7,-7,.35,15]],
  };
  const COLOURS = { red: '#E4553F', redS: '#B5342F', redL: '#F78463', leg: '#A92E38', legS: '#7C1F30', legL: '#D6504A', skin: '#F6C592', skinS: '#E09A66', lid: '#EBB07C', ink: '#2B1022', white: '#FFF6E6', brass: '#F0C25A', brassS: '#C98F33' };
  const PAGES = {   // 220 by 150
    generic: '<path fill="#fff" d="M0 0h220v150H0z"/><path fill="url(#mbg)" d="M0 0h220v84H0z"/><g fill="#fff"><rect x="50" y="20" width="120" height="11" rx="5.5"/><rect x="70" y="39" width="80" height="6" rx="3" opacity=".7"/><rect x="82" y="55" width="56" height="16" rx="8"/></g><g fill="#EDE9FE"><rect x="16" y="96" width="56" height="42" rx="9"/><rect x="82" y="96" width="56" height="42" rx="9"/><rect x="148" y="96" width="56" height="42" rx="9"/></g><g fill="#A78BFA"><circle cx="44" cy="109" r="6"/><circle cx="110" cy="109" r="6"/><circle cx="176" cy="109" r="6"/><path d="M28 122h32v4H28zM94 122h32v4H94zM160 122h32v4h-32z"/></g>',
    care: '<path fill="#21382E" d="M0 0h220v150H0z"/><path fill="#E9DFC6" d="M0 122C60 112 150 116 220 126V150H0Z"/><path fill="#8F4A20" d="M92 118C82 70 118 40 160 42C204 44 224 74 214 121C180 130 124 130 92 118Z"/><path fill="#C9742F" d="M92 112C86 70 118 40 160 42C200 44 218 70 212 108C176 118 130 120 92 112Z"/><path d="M118 66Q134 78 132 100M144 53Q163 72 160 101M174 52Q192 70 190 98" stroke="#F4D9A4" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M18 30H78M18 46H60" stroke="#F4E9CF" stroke-width="10" stroke-linecap="round"/><path d="M18 66H64M18 76H52" stroke="#A9BDA9" stroke-width="4" stroke-linecap="round"/><path d="M18 98H50" stroke="#F0B84A" stroke-width="13" stroke-linecap="round"/>',
  };

  // ---------- Drawing helpers ----------
  const capsule = ([x, y], r, [u, v], q) => {   // two circles and the skin around them, always wound the same way, so that several make one shape
    const d = hypot(u - x, v - y);
    if (d <= abs(r - q) + 0.01) { if (q > r) { x = u; y = v; r = q; } return `M${P(x - r, y)}a${n(r)} ${n(r)} 0 1 1 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 1 ${n(-2 * r)} 0Z`; }
    const a = atan2(v - y, u - x), b = acos((r - q) / d), at = (cx, cy, s, t) => P(cx + s * cos(t), cy + s * sin(t));
    return `M${at(x, y, r, a + b)}A${n(r)} ${n(r)} 0 ${b < PI / 2 ? 1 : 0} 1 ${at(x, y, r, a - b)}L${at(u, v, q, a - b)}A${n(q)} ${n(q)} 0 ${b > PI / 2 ? 1 : 0} 1 ${at(u, v, q, a + b)}Z`;
  };
  const chain = (p, r) => p.slice(1).map((q, i) => capsule(p[i], r[i], q, r[i + 1])).join('');
  const ik = (a, b, l1, l2, pole, kept, near) => {   // the middle joint, bent towards `pole`; the far end comes nearer when it is out of reach
    let d = b.map((v, i) => v - a[i]), long = hypot(...d) || 1; const reach = clamp(long, abs(l1 - l2) + 3, (l1 + l2) * 0.997); d = d.map((v) => v / long);
    const along = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach), dot = pole[0] * d[0] + pole[1] * d[1] + pole[2] * d[2];
    let side = pole.map((v, i) => v - dot * d[i]); const w = hypot(...side) || 1, up = sqrt(max(0, l1 * l1 - along * along)); side = side.map((v) => v / w); if (kept) { if (side.reduce((s, v, i) => s + v * kept[i], 0) < -0.3) side = [d[1] * kept[2] - d[2] * kept[1], d[2] * kept[0] - d[0] * kept[2], d[0] * kept[1] - d[1] * kept[0]]; side = side.map((v, i) => mix(kept[i], v, near)); const k = side[0] * d[0] + side[1] * d[1] + side[2] * d[2]; side = side.map((v, i) => v - k * d[i]); const z = hypot(...side) || 1; side.forEach((v, i) => { kept[i] = side[i] = v / z; }); } side = side.map((v) => v * up);
    return [a.map((v, i) => v + d[i] * along + side[i]), a.map((v, i) => v + d[i] * reach)];
  };

  const css = `.mb{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none;z-index:3}
.mb .fig{pointer-events:auto;cursor:pointer}.mb .ln{fill:none;stroke:var(--ink);stroke-linecap:round;stroke-linejoin:round;stroke-width:3.4}
.mb-l{display:inline-block;position:relative;white-space:pre;transform-origin:0 0}`;

  window.Manbun = (word, { act = '', onSay = () => {} } = {}) => {
    const NS = 'http://www.w3.org/2000/svg', text = word.textContent.trim(), still = matchMedia('(prefers-reduced-motion: reduce)');
    if (!document.getElementById('mb-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'mb-css', textContent: css }));
    const heading = word.closest('h1,h2,h3') || word, named = heading.getAttribute('aria-label');

    // ---------- The letters ----------
    let S = 1, em = 100, base = 0, END = 0, HOME = 0;
    word.style.position = 'relative';
    let kept;
    const flat = (on) => { const w = word.style; if (on) { kept = [w.transform, w.transition]; w.transition = w.transform = 'none'; } else { w.transform = kept[0]; word.getBoundingClientRect(); w.transition = kept[1]; } };   // measured straight; put back without a transition
    const node = [...word.childNodes].find((c) => c.nodeType === 3), spot = [];
    const measureText = () => { flat(true); const o = word.getBoundingClientRect().left, z = parseFloat(getComputedStyle(word).fontSize); [...text].forEach((_, i) => { const r = document.createRange(), at = node.data.indexOf(text); r.setStart(node, at + i); r.setEnd(node, at + i + 1); spot[i] = (r.getBoundingClientRect().left - o) / z; }); flat(false); };
    const letters = [...text].map((ch, i) => ({ ch, el: Object.assign(document.createElement('span'), { className: 'mb-l', textContent: ch }), a: 0, s: 0, t: 0, w: 17, z: 0.35, dy: 0, ds: 0, tops: TOPS[ch] }));
    // heights in units above the baseline at x (units, in the word), with the letter it belongs to
    const place = (x) => { for (let i = 0; i < letters.length; i++) { const L = letters[i], u = (x - L.x) * S / em, k = floor(u / 0.02); if (k >= 0 && k < L.tops.length && L.tops[k]) return { L, i, lx: x - L.x, h: L.tops[k] / 1000 * em / S }; } return null; };
    const world = (L, lx, h) => { const [x, y] = turnBy(lx - L.wide / 2, -h, L.a); return [L.x + L.wide / 2 + x, y + L.dy]; };   // y is measured from the baseline
    // A foot (its ankle at x, pointing to `dir`) may stand here if heel and ball rest on one level
    const hold = (x, dir) => {
      const o = place(x), b = place(x + dir * 15); if (!o || !b) return null;
      let h = 0; for (let d = -8; d <= 30; d += 4) { const q = place(x + d * dir); if (q) h = max(h, q.h); }
      return h - min(o.h, b.h) > 0.05 * em / S ? null : { L: o.L, lx: o.lx, h };
    };
    const holdNear = (x, dir, from = -1e9, to = 1e9) => { for (let d = 0; d < 160; d += 2) for (const s of [1, -1]) { const q = x + d * s; if (q < from || q > to) continue; const f = hold(q, dir); if (f) return f; } return hold(x, dir) || { L: letters[0], lx: letters[0].wide / 2, h: letters[0].tops[10] / 1000 * em / S }; };
    const topAt = (x) => { let h = 0; for (let d = -10; d <= 10; d += 5) { const q = place(x + d); if (q) h = max(h, q.h); } return h; };

    // ---------- The picture ----------
    const svg = document.createElementNS(NS, 'svg'), id = 'mb' + (random() * 1e6 | 0);
    svg.setAttribute('class', 'mb'); svg.setAttribute('aria-hidden', 'true');
    const el = {}, g = (name, inner = '', more = '') => `<g data-p="${name}"${more}>${inner}</g>`, p = (name, fill, more = '') => `<path data-p="${name}" fill="${fill && `var(--${fill})`}"${more}/>`, line = (name, more = '') => `<path data-p="${name}" class="ln"${more}/>`;
    const clipTo = (name) => `<clipPath id="${id}${name}"><path data-p="${name}C"/></clipPath>`, lit = (name, a, b, c) => clipTo(name) + p(name, a) + `<g clip-path="url(#${id}${name})">${p(name + 'S', b, ' fill-rule="evenodd"')}${c ? p(name + 'L', c, ' fill-rule="evenodd" class="lit"') : ''}</g>`;
    const limb = (name, c) => p(name + 'I', 'ink') + p(name + 'S', c + 'S') + p(name + 'B', c) + p(name + 'L', c + 'L', ' class="lit"');
    const hand = (i) => g('palm' + i, `<path data-p="palmI${i}" fill="var(--ink)"/>` + p('palmB' + i, 'skin')), fingers = (i) => g('fing' + i, line('fingI' + i, ' style="stroke-width:12.6"') + line('fingB' + i, ' style="stroke-width:8;stroke:var(--skin)"') + line('fingL' + i, ' style="stroke-width:1.9"'));
    const leg = (i) => g('leg' + i, limb('leg' + i, 'leg') + g('shoe' + i, p('shoeB' + i, 'brass') + p('shoeS' + i, 'brassS') + line('sole' + i, ' style="stroke-width:7"') + line('shoeL' + i, ' style="stroke-width:2.4"')));
    const arm = (i) => g('arm' + i, hand(i) + fingers(i) + limb('arm' + i, 'red'));
    const eye = (e) => `<clipPath id="${id}eye${e}"><path data-p="eye${e}"/></clipPath><g clip-path="url(#${id}eye${e})"><path fill="var(--white)" d="M40 60H200V130H40Z"/><g data-p="pup${e}"><circle fill="var(--ink)" r="7.3"/><circle data-p="spark${e}" fill="var(--white)" cx="-2.2" cy="-1.8" r="2"/></g><g data-p="lid${e}">${p('lidB' + e, 'lid')}${line('lidL' + e)}</g></g>`;
    svg.innerHTML = `<defs><linearGradient id="mbg" x2="1" y2="1"><stop stop-color="#7C3AED"/><stop offset="1" stop-color="#3B82F6"/></linearGradient><clipPath id="${id}word">${letters.map(() => '<path data-l/>').join('')}</clipPath><clipPath id="${id}edge"><path data-p="edge"/></clipPath></defs>
      <g clip-path="url(#${id}word)"><path data-p="shadow" fill="#050B1C"/></g><g data-p="scale">${g('pages')}<g class="fig" data-p="fig">${g('all', arm(0) + leg(0) + leg(1) + g('trunk', lit('torso', 'red', 'redS', 'redL') + line('hem')) + arm(1) + g('head',
      g('neck', p('neckB', 'skinS')) + g('skull', g('bunG', lit('bun', 'red', 'redS', 'redL') + line('curlA') + line('curlB')) + g('earFG', p('earF', 'skin') + line('holeF', ' style="stroke-width:2.6"')) + lit('face', 'skin', 'skinS') +
      lit('hair', 'red', 'redS', 'redL') + [1, 2, 3, 4].map((i) => line('s' + i, ' style="stroke-width:2.6"')).join('') + '<ellipse data-p="tie" fill="var(--brass)" rx="13.5" ry="8.5"/>' + g('earNG', p('earN', 'skin') + line('holeN', ' style="stroke-width:2.6"')) +
      g('mien', eye('F') + eye('N') + line('browF', ' style="stroke-width:8.6"') + line('browN', ' style="stroke-width:9"') + p('noseS', 'skinS') + line('nose') + line('mouth')))) + g('collar', p('collarS', 'redS') + p('collarB', 'red') + line('collarL')))}</g></g>`;
    svg.querySelectorAll('[data-p]').forEach((e) => { el[e.dataset.p] = e; });
    const tops = [...svg.querySelectorAll('[data-l]')], last = new Map(), set = (name, k, v) => { const key = name + k; if (last.get(key) !== v) { last.set(key, v); el[name].setAttribute(k, v); } }, d = (name, v) => set(name, 'd', v);

    // ---------- Things that move ----------
    // A channel is a spring from wherever it is, at whatever speed it has. `go` gives it a timed curve instead, which also starts from the present speed.
    const chan = (v, w = 9, z = 1) => ({ v, s: 0, t: v, w, z });
    const go = (c, to, T) => { c.t = to; c.plan = { v: c.v, s: c.s, to, T: T * hurry, at: 0 }; };
    const curve = (q) => { const k = min(1, q.at / q.T), a = q.to - q.v, b = q.s * q.T, k2 = k * k, k3 = k2 * k, k4 = k3 * k, k5 = k4 * k;   // fifth power: given start and speed, ends at rest
      return [q.v + b * k + (10 * a - 6 * b) * k3 + (8 * b - 15 * a) * k4 + (6 * a - 3 * b) * k5, (b + 3 * (10 * a - 6 * b) * k2 + 4 * (8 * b - 15 * a) * k3 + 5 * (6 * a - 3 * b) * k4) / q.T]; };
    const tick = (c, h) => { if (c.plan) { c.plan.at += h; [c.v, c.s] = curve(c.plan); if (c.plan.at >= c.plan.T) c.plan = null; } else { c.s += (c.w * c.w * (c.t - c.v) - 2 * c.z * c.w * (c.s - (c.ff || 0))) * h; c.v += c.s * h; } };
    const C = { px: chan(0, 11), py: chan(0, 13), low: chan(0, 11), yaw: chan(0, 7), lean: chan(0.04, 9), side: chan(0, 8), curl: chan(0.1, 8), twist: chan(0, 9), hx: chan(0, 8.5), hy: chan(0, 9), hr: chan(0, 8, 0.8), gx: chan(0, 20), gy: chan(0, 20), bun: chan(0, 11, 0.3), shade: chan(0, 6), shrug: chan(0, 9), shut: chan(0, 38) };
    for (const k in FACES.rest) C[k] = chan(0, 14);
    const side = (i) => (i ? -1 : 1);
    const foot = [0, 1].map((i) => ({ i, mode: 'free', x: chan(0, 10, 0.8), y: chan(0, 10, 0.8), pitch: chan(0, 11), yaw: 0, z: chan(45, 13), kept: [0, 0, 1], a: chan(0.1, 6), b: chan(0.1, 5, 0.25), goal: () => [C.px.v, C.py.v + 150] }));
    const hands = [0, 1].map((i) => ({ i, x: chan(0, 13, 0.75), y: chan(0, 13, 0.75), z: chan(0, 13), bend: chan(0, 13), flip: chan(1, 13), out: chan(0.5, 9), down: chan(0, 9), fwd: chan(-1, 9), f: HANDS.relax.map((q) => q.map((v) => v)), pose: 'relax', at: null, tap: chan(0, 34), kept: [0, 0, -1] }));
    let hurry = 1, sit = 'hang', now = 0, seen = false, dead = false, quiet = false, gaze = null, look = [0, 0, 0], pointer = null, behind = 0, page = null, gone = [], sun = [-0.6, -0.8], level = 1;
    const B = { neck: [0, 0, 0], chest: [0, 0], sh: [[0, 0, 0], [0, 0, 0]], hip: [[0, 0, 0], [0, 0, 0]], head: [0, 0], knee: [] };
    const fwd = (a = C.yaw.v) => [sin(a), 0, cos(a)], lat = (a = C.yaw.v) => [cos(a), 0, -sin(a)];
    const face = (name) => { for (const k in FACES[name]) C[k].t = FACES[name][k]; }, body = (o) => { for (const k in o) { C[k].t = o[k]; C[k].plan = null; } };

    // Where the hands go: `free` is measured from the shoulder (forward, down, out), `at` is a fixed place in the word or a moving one
    const free = (i, [a, b, c], pose = 'relax', bend = 0.15) => Object.assign(hands[i], { rel: [a, b, c], at: null, pose, turn: null, wrist: bend }), touch = (i, at, pose, turn, w = 15) => { Object.assign(hands[i], { at, pose, turn }); hands[i].x.w = hands[i].y.w = w; };
    const elbows = (i, f, dn, out) => { hands[i].fwd.t = f; hands[i].down.t = dn; hands[i].out.t = out; };
    const hang = () => { for (const i of [0, 1]) { free(i, [4, 119, 10]); hands[i].x.w = hands[i].y.w = 13; elbows(i, -1, 0, 0.45); } };
    const headAt = (x, y) => { const [u, v] = turnBy((x - B.pivot[0]) * -B.m, y - B.pivot[1], C.hr.v); return [B.head[0] + u, B.head[1] + v]; };

    // ---------- Feet ----------
    const dirOf = (f) => (sin(f.yaw) < 0 ? -1 : 1), span = (f) => abs(sin(f.yaw));
    const ankle = (f, a = f.pitch.v) => {   // of a foot that stands: heel up turns it about the ball, toes up about the heel
      const [x, y] = world(f.on.L, f.on.lx, f.on.h), arm = a > 0 ? TOE * span(f) : -HEEL, [u, v] = turnBy(-arm, -SOLE, a);
      return [x + dirOf(f) * (arm + u), y + v];
    };
    const plant = (f, on) => { f.mode = 'plant'; f.on = on; f.goal = null; };
    const swing = (f, on, T, { yaw = C.yaw.t, land = 0, lift = 10, roll = 0 } = {}) => {
      T *= hurry; const g0 = { ...f, on, yaw }; const [x1, y1] = ankle(g0, land);
      f.fly = { on, T, at: 0, yaw0: f.yaw, yaw, x: { v: f.x.v, s: f.x.s, to: x1, T, at: 0 }, y: { v: f.y.v, s: f.y.s, to: y1, T, at: 0 }, p: { v: f.pitch.v, s: 0, to: land, T, at: 0 }, lift, roll, y1 }; f.mode = 'swing'; f.goal = null;
      for (let tries = 0; tries < 14; tries++) {   // high enough to clear every top on the way
        let ok = true;
        for (let k = 0.12; k < 0.9; k += 0.06) { const q = { ...f.fly.x, at: k * T }, r = { ...f.fly.y, at: k * T }, x = curve(q)[0], y = curve(r)[0] - f.fly.lift * 16 * k * k * (1 - k) * (1 - k); if (-topAt(x + 12 * sign(sin(yaw))) - 4 < y + SOLE && topAt(x)) ok = false; }
        if (ok) break; f.fly.lift += 7;
      }
    };
    const dangle = (i) => { const f = foot[i], s = abs(sin(C.yaw.v)), dir = sin(C.yaw.v) < 0 ? -1 : 1, h = B.hip[i]; return [h[0] + dir * s * (THIGH * cos(f.a.v) + SHIN * sin(f.b.v)), h[1] + THIGH * sin(f.a.v) + SHIN * cos(f.b.v)]; };
    const loose = (i, goal, pitch = 0.25, w = 10) => { const f = foot[i]; f.mode = 'free'; f.goal = goal || (() => dangle(i)); f.pitch.t = pitch; f.x.w = f.y.w = w; f.x.plan = f.y.plan = null; };

    // ---------- One step of the body, 1/240 s ----------
    const reachMax = LEG * 0.985;
    const physics = (h) => {
      now += h;
      for (const L of letters) { L.s += (L.w * L.w * (L.t - L.a) - 2 * L.z * L.w * L.s) * h; L.a += L.s * h; L.ds += (-900 * L.dy - 22 * L.ds) * h; L.dy += L.ds * h; }
      for (const k in C) if (k !== 'py' && k !== 'px') tick(C[k], h);
      for (const f of foot) {
        tick(f.a, h); tick(f.b, h); f.z.t = sit === 'hang' ? 45 : sit === 'sit' && f.mode !== 'free' ? 34 : 0; tick(f.z, h);
        if (f.mode === 'swing') {
          const q = f.fly; q.at += h; q.x.at = q.y.at = q.p.at = q.at; const k = min(1, q.at / q.T), up = 16 * k * k * (1 - k) * (1 - k);
          const ox = f.x.v, oy = f.y.v; f.x.v = curve(q.x)[0]; f.y.v = curve(q.y)[0] - q.lift * up; f.x.s = (f.x.v - ox) / h; f.y.s = (f.y.v - oy) / h;
          f.pitch.v = curve(q.p)[0] + q.roll * up; f.yaw = mix(q.yaw0, q.yaw, smooth(k));
          if (k >= 1) { plant(f, q.on); f.x.s = f.y.s = 0; q.on.L.ds += 34; }
        }
      }
      C.shade.t = behind ? 0 : 1;
      // hips
      if (sit === 'stand') {
        const up = foot.map((f) => { const on = f.mode === 'free' ? null : f.mode === 'swing' ? f.fly.on : f.on; if (!on) return null; const [x, y] = ankle({ ...f, on, yaw: f.mode === 'swing' ? f.fly.yaw : f.yaw }, 0); return { x, y, k: f.mode === 'swing' ? f.fly.at / f.fly.T : 1 }; });
        const [a, b] = up, gap = a && b ? abs(a.x - b.x) / 2 + 6 : 0, top = (q) => q.y - sqrt(max(3600, (LEG * (q.k < 1 ? 0.96 : 0.972)) ** 2 - (q.k < 1 ? gap : q.x - C.px.v) ** 2));
        let y = a && b ? mix(top(a), top(b), clamp((C.px.v - a.x) / (abs(b.x - a.x) < 1 ? 1 : b.x - a.x))) : top(a || b);
        if (a && b) for (const q of [a, b]) if (q.k < 1) y = max(y, mix(y, top(q), smooth((q.k - 0.3) * 1.9)));   // sink in time for a step down
        C.py.t = y - 6 + C.low.v;
      }
      tick(C.px, h); tick(C.py, h);
      const F = fwd(), R = lat(), hipsAt = () => { for (const i of [0, 1]) B.hip[i] = [C.px.v + R[0] * HIP * side(i), C.py.v + 6, R[2] * HIP * side(i)]; };
      hipsAt();
      for (const f of foot) if (f.mode === 'plant') {
        const far = (a) => { const [x, y] = ankle(f, a); return hypot(x - B.hip[f.i][0], y - B.hip[f.i][1]) - reachMax; };
        let a = f.pitch.v * exp(-h * 13); f.pitch.s = 0;
        if (far(a) > 0 && dirOf(f) * (f.x.v - C.px.v) < 6) { let lo = max(0, a), hi = 1.05; if (far(hi) > 0) a = hi; else { for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; far(m) > 0 ? lo = m : hi = m; } a = hi; } a = min(a, f.pitch.v + h * 9); }
        f.pitch.v = a; [f.x.v, f.y.v] = ankle(f);
        const over = far(a); if (over > 0) { const dx = f.x.v - B.hip[f.i][0], y = f.y.v - sqrt(max(0, reachMax ** 2 - dx * dx)) - 6; if (y > C.py.v) { C.py.v += (y - C.py.v) * 0.3; hipsAt(); } }
        f.x.s = f.y.s = 0;
      } else if (f.mode === 'free') {
        const [x, y] = f.goal(); f.x.t = x; f.y.t = y; f.x.ff = f.y.ff = 0; tick(f.x, h); tick(f.y, h); tick(f.pitch, h); f.yaw += (C.yaw.v - f.yaw) * (1 - exp(-h * 12));
        const dx = f.x.v - B.hip[f.i][0], dy = f.y.v - B.hip[f.i][1], l = hypot(dx, dy); if (l > reachMax) { const X = B.hip[f.i][0] + dx / l * reachMax, Y = B.hip[f.i][1] + dy / l * reachMax; f.x.s += (X - f.x.v) / h; f.y.s += (Y - f.y.v) / h; f.x.v = X; f.y.v = Y; }
      }
      for (const f of foot) { const i = f.i, bow = 0.3 * (1 - abs(F[0])); [B.knee[i], f.end] = ik(B.hip[i], [f.x.v, f.y.v, B.hip[i][2] + f.z.v], THIGH, SHIN, [F[0] + R[0] * side(i) * bow, -0.12 - f.z.v / 40, F[2] + R[2] * side(i) * bow], f.kept, 1 - exp(-h * 24)); }
      // spine and head
      const l = C.lean.v, s = C.side.v, old = [...B.neck], T = lat(C.yaw.v + C.twist.v);
      B.neck = [0, 1, 2].map((k) => [C.px.v, C.py.v, 0][k] + SPINE * (F[k] * sin(l) * cos(s) + (k === 1 ? -cos(l) * cos(s) : 0) + (k === 0 ? sin(s) : 0)));
      B.vel = B.neck.map((v, k) => (v - old[k]) / h);
      const down = B.neck.map((v, k) => ([C.px.v, C.py.v, 0][k] - v) / SPINE);
      for (const i of [0, 1]) B.sh[i] = B.neck.map((v, k) => v + down[k] * (15 - C.shrug.v) + T[k] * SHOULDER * side(i));
      const was = B.head[0], ws = B.hs || 0;
      B.head = [B.neck[0] + F[0] * (-5 + 16 * sin(max(0, l))), B.neck[1] - 9 * cos(l)]; B.hs = (B.head[0] - was) / h;
      if (abs(B.hs - ws) < 60) C.bun.s -= (B.hs - ws) * 0.011; C.bun.t = C.hr.v; C.bun.s -= C.py.s * 0.02 * h * 60 * 0.12;
      see();
      const yaw = C.yaw.v + C.hx.v, raw = clamp(sin(clamp(yaw, -1.5, 1.5)) / 0.8, -1.1, 1.1), k = 1.3 * raw * abs(raw) / (abs(raw) + 0.3); B.k = k;   // eased where the two sides meet, so nothing bounces as the face passes the front
      B.m = k < 0 ? -1 : 1;
      B.pivot = [mix(126, 151, abs(k)), mix(157, 151, abs(k))];
      // hands
      for (const q of hands) {
        const r = q.rel, sh = B.sh[q.i], goal = q.at ? q.at() : sh.map((v, k) => v + F[k] * r[0] + (k === 1 ? r[1] : 0) + R[k] * r[2] * side(q.i));
        if (!q.at && sit === 'stand') { const f = foot[q.i], o = foot[1 - q.i]; if (f.mode !== 'free' && o.mode !== 'free') { const s = (o.x.v - f.x.v) * 0.5 * q.sway; goal[0] += s; goal[1] -= abs(s) * 0.22; } }
        const len = hypot(goal[0] - sh[0], goal[1] - sh[1]), most = (UPPER + FORE) * 0.985; if (!behind && len > most) for (const j of [0, 1]) goal[j] = mix(sh[j], goal[j], most / len);
        ['x', 'y', 'z'].forEach((k, j) => { q[k].t = goal[j] ?? 0; q[k].ff = q.at ? 0 : B.vel[j] * 0.93; tick(q[k], h); });
        for (const k of ['flip', 'out', 'down', 'fwd', 'tap']) tick(q[k], h);
        const pole = [0, 1, 2].map((k) => F[k] * q.fwd.v + (k === 1 ? q.down.v : 0) + R[k] * side(q.i) * q.out.v);
        [q.elbow, q.end] = ik(sh, [q.x.v, q.y.v, q.z.v], UPPER, FORE, pole, q.kept, 1 - exp(-h * 14));
        if (!behind) { q.x.v = q.end[0]; q.y.v = q.end[1]; }
        const a = atan2(q.end[1] - q.elbow[1], q.end[0] - q.elbow[0]); q.fa = a;
        let want = q.turn === null ? q.wrist * -q.flip.t : (typeof q.turn === 'function' ? q.turn() : q.turn) - a; want = atan2(sin(want), cos(want)); q.bend.t = want; tick(q.bend, h);
        const near = 1 - exp(-h * 15); q.f.forEach((f, i) => f.forEach((v, j) => { f[j] += (HANDS[q.pose][i][j] - v) * near; }));
      }
      if (sit !== 'hang') for (const q of hands) q.flip.t = C.yaw.v < 0 ? -1 : 1;
      for (const o of [page, ...gone]) o?.step(h);
      gone = gone.filter((o) => !o.done);
    };
    // Eyes first, then the head, turn towards what is looked at
    const see = () => {
      let at = typeof gaze === 'function' ? gaze() : gaze, pull = 0.8;
      if (!at && pointer && hypot(pointer[0] - B.head[0], pointer[1] - B.head[1] + 60) < 460 && now - pointer[2] < 6) { at = pointer; pull = 0.62; }
      if (at) {
        const dx = at[0] - B.head[0], dy = at[1] - (B.head[1] - 55), a = atan2(dx, 150), room = sit === 'sit' ? 0.95 : 1.35, rel = clamp(a * pull - C.yaw.v, -room, room);
        C.hx.t = rel; C.hy.t = clamp(dy / 260, -0.7, 1); C.gx.t = clamp((a - (C.yaw.v + C.hx.v)) * 1.3, -1, 1); C.gy.t = clamp(dy / 150 - C.hy.v * 0.6, -0.8, 1);
      } else { C.hx.t = look[0]; C.hy.t = look[1]; C.gx.t = look[2]; C.gy.t = 0; }
      C.hr.t = tilt + (C.yaw.v < 0 ? -1 : 1) * C.hy.t * 0.12;
    };
    let tilt = 0;

    // ---------- Draw ----------
    const tri = (name, pt, r, thick = 2.3) => {
      const [x, y] = sun; d(name + 'I', chain(pt, r.map((v, i) => (i ? v + thick : v * 0.6)))); d(name + 'S', chain(pt, r));
      d(name + 'B', chain(pt.map((q, i) => [q[0] + x * r[i] * 0.17, q[1] + y * r[i] * 0.17]), r.map((v) => v * 0.83)));
      d(name + 'L', pt.slice(1).map((q, i) => { const a = pt[i], w = hypot(q[0] - a[0], q[1] - a[1]) || 1, nx = -(q[1] - a[1]) / w, ny = (q[0] - a[0]) / w, m = nx * x + ny * y, o = m * 0.66, t = 0.17 * abs(m) + 0.001, u = (k, rr) => [mix(a[0], q[0], k) + nx * rr * o, mix(a[1], q[1], k) + ny * rr * o]; return capsule(u(0.16, r[i]), r[i] * t, u(0.86, r[i + 1]), r[i + 1] * t); }).join(''));
    };
    const crescent = (name, shape, [x, y], dark, light) => { const o = 'M-2e3-3e3H5e3V3e3H-2e3Z' + shape; d(name, shape); d(name + 'C', shape); d(name + 'S', o); set(name + 'S', 'transform', `translate(${P(x * dark, y * dark)})`); if (light) { d(name + 'L', o); set(name + 'L', 'transform', `translate(${P(-x * light, -y * light)})`); } };
    let order = -1;
    const draw = () => {
      const F = fwd(), R = lat(), shade = [];
      letters.forEach((L, i) => { const t = `translate(${n(L.wide * S / 2)}px,${n(L.dy * S + base)}px) rotate(${n(L.a * 57.2958)}deg) translate(${n(-L.wide * S / 2)}px,${n(-base)}px)`; if (L.was !== t) { L.was = t; L.el.style.transform = abs(L.a) + abs(L.dy) < 1e-4 ? '' : t; tops[i].setAttribute('transform', `translate(${P((L.x + L.wide / 2) * S, base + L.dy * S)}) rotate(${n(L.a * 57.2958)}) translate(${P(-L.wide * S / 2, 0)})`); } });
      // far limbs go behind the trunk; from the front none is covered, so that is where they change places
      const far = F[0] >= 0 ? 0 : 1; if (order !== far) { order = far; const a = el.all, o = 1 - far; a.prepend(el['arm' + far], el['leg' + far], el['leg' + o]); a.append(el['arm' + o]); }
      foot.forEach((f, i) => {
        const end = f.end, pt = [B.hip[i], B.knee[i], end], r = [22, 15.5, 11]; tri('leg' + i, pt, r, i === far ? 0 : 2.3); shade.push(chain(pt, r));
        const k = span(f), on = f.mode === 'plant' ? f.on.L.a : 0, dir = dirOf(f), q = (x, y, X, Y) => P(mix(x, X, k), mix(y, Y, k));
        set('shoe' + i, 'transform', `translate(${P(end[0], end[1])}) rotate(${n(on * 57.3)}) scale(${dir} 1) rotate(${n(f.pitch.v * 57.2958)})`);
        d('shoeB' + i, `M${q(0, -9, 0, -9)}C${q(-5, -9, -5, -9)} ${q(-9, -9, -9, -9)} ${q(-12, -9, -12, -9)}C${q(-13, 0, -13, 0)} ${q(-14, 9, -14, 9)} ${q(-14, 17, -14, 17)}H${n(mix(14, 38, k))}C${q(14, 9, 39, 4)} ${q(13, 0, 15, 9)} ${q(12, -9, 13, -9)}Z`);
        d('shoeS' + i, `M${q(-14, 17, -14, 17)}C${q(-14, 12, -14, 12)} ${q(-13, 5, -13, 5)} ${q(-13, 0, -13, 0)}C${q(-9, 10, -6, 12)} ${q(6, 13, 18, 13)} ${q(14, 13, 38, 13)}V17Z`);
        d('sole' + i, `M${n(mix(-11, -11.5, k))} 19H${n(mix(11, 35, k))}`); d('shoeL' + i, `M${q(-12, -9, -12, -9)}Q${q(0, -5, 0, -6)} ${q(12, -9, 13, -9)}`);
        const [u, v] = turnBy(TOE * k * dir, 14, f.pitch.v * dir); shade.push(capsule(end, 13, [end[0] + u, end[1] + v], 9));
      });
      // trunk: a stack of ellipses along a bent spine, wide from the front, narrower from the side
      const a = [C.px.v, C.py.v], b = B.neck, L = [], Q = [], bulge = C.curl.v * 60 + C.lean.v * 14, T = lat(C.yaw.v + C.twist.v);
      for (const [t, wide, deep, f] of [[-0.1, 30, 26, 2], [0.02, 35, 32, 2], [0.3, 35, 32, 4], [0.6, 37, 30, 2], [0.84, 37, 26, 0], [0.99, 18, 16, 0]]) {
        const along = [(b[0] - a[0]) / SPINE, (b[1] - a[1]) / SPINE], w = hypot(...along) || 1, u = [along[0] / w, along[1] / w], bow = -bulge * sin(PI * clamp(t)) + f, X = t > 0.5 ? T : R;
        const c = [mix(a[0], b[0], t) + F[0] * bow * abs(u[1]), mix(a[1], b[1], t) + F[0] * bow * u[0]], hw = hypot(X[0] * wide, X[2] * deep);
        L.push([c[0] + u[1] * hw, c[1] - u[0] * hw]); Q.push([c[0] - u[1] * hw, c[1] + u[0] * hw]);
      }
      const ring = [...L, ...Q.reverse()], N = ring.length, at = (i) => ring[(i + N) % N];
      const trunk = `M${P(...ring[0])}` + ring.map((_, i) => { const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; return `C${P(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)} ${P(p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)} ${P(...p2)}`; }).join('') + 'Z';
      crescent('torso', trunk, sun, 9, 3.5); shade.push(trunk);
      const e0 = ring[0], e1 = ring[N - 1], dn = [(a[0] - b[0]) / SPINE * 5, (a[1] - b[1]) / SPINE * 5]; d('hem', `M${P(mix(e0[0], e1[0], 0.06), mix(e0[1], e1[1], 0.06))}Q${P((e0[0] + e1[0]) / 2 + dn[0] * 1.6, (e0[1] + e1[1]) / 2 + dn[1] * 1.6)} ${P(mix(e0[0], e1[0], 0.94), mix(e0[1], e1[1], 0.94))}`);
      // arms and hands
      hands.forEach((q, i) => {
        const pt = [B.sh[i], q.elbow, q.end], r = [16.5, 13.5, 11]; tri('arm' + i, pt, r); shade.push(chain(pt, r));
        const A = q.fa + q.bend.v, o = behind ? [q.x.v, q.y.v] : q.end, loc = (x, y) => { const [u, v] = turnBy(x + 5, y * q.flip.v, A); return [o[0] + u, o[1] + v]; };
                const palm = [loc(1, 0), loc(12, 0)]; d('palmI' + i, capsule(palm[0], 10, palm[1], 12.4)); d('palmB' + i, capsule(palm[0], 8, palm[1], 10));
        let strokes = '', seams = ''; q.f.forEach(([x, y, t, len], j) => { if (!j) t -= q.tap.v; const e = loc(x + len * cos(t), y + len * sin(t)), s = loc(x, y); strokes += `M${P(...s)}L${P(...e)}`; if (j < 3 || (j === 4)) { const off = j === 4 ? 0 : 4.3 , c = (k) => loc(x + len * k * cos(t) - sin(t) * off, y + len * k * sin(t) + cos(t) * off); if (j !== 4) seams += `M${P(...c(-0.15))}L${P(...c(0.92))}`; } });
        d('fingI' + i, strokes); d('fingB' + i, strokes); d('fingL' + i, seams);
      });
      const cl = behind ? `url(#${id}edge)` : 'none'; for (const [k, v] of [['head', cl], ['trunk', cl], ['collar', cl], ['leg0', cl], ['leg1', cl]]) set(k, 'clip-path', v);
      for (const i of [0, 1]) { for (const k of ['armI', 'armS', 'armB', 'armL', 'palm']) set(k === 'palm' ? k + i : `arm${i}${k[3]}`, 'clip-path', cl); set('fing' + i, 'clip-path', behind && hands[i].f[1][3] > 0 ? cl : 'none'); }
      drawHead(shade);
      if (behind) { const L0 = behind.L, top = L0.tops.map((v, k) => [k, v]).filter(([, v]) => v), x = (k) => L0.x + (k + 0.5) * 0.02 * em / S; d('edge', `M-900 -1500V${n(-0.53 * em / S)}H${n(x(top[0][0]))}` + top.map(([k, v]) => `L${P(x(k), -max(500, v) / 1000 * em / S)}`).join('') + `V${n(-0.53 * em / S)}H3000V-1500Z`); }
      for (const o of [page, ...gone]) o?.draw(shade);
      set('shadow', 'd', shade.join('')); set('shadow', 'transform', `translate(${P(-sun[0] * 20 * S, base - sun[1] * 13 * S)}) scale(${n(S)})`); set('shadow', 'opacity', n(0.3 * level * C.shade.v));
    };
    const drawHead = (shade) => {
      const k = abs(B.k), m = B.m, [hx, hy] = B.head, F = fwd(), tip = [hx + sin(C.hr.v) * 26, hy - 24], nb = [B.neck[0], B.neck[1] - 4];
      d('neckB', capsule(nb, 13, tip, 14)); shade.push(capsule([hx, hy - 60], 58, [hx, hy - 60], 58));
      const u = atan2(B.neck[0] - C.px.v, C.py.v - B.neck[1]), c = [B.neck[0] + sin(u) * 1, B.neck[1] - cos(u) * 1], roll = (w, dy) => { const [x, y] = turnBy(w, dy, u * 0.8); return [c[0] + x, c[1] + y]; };
      d('collarS', capsule(roll(-14, 2), 9.5, roll(14, 2), 9.5)); d('collarB', capsule(roll(-13 + sun[0] * 1.5, 0.6), 8, roll(12, 0.6), 8)); d('collarL', `M${P(...roll(-17, 9))}Q${P(...roll(0, 15))} ${P(...roll(17, 9))}`);
      set('skull', 'transform', `translate(${P(hx, hy)}) rotate(${n(C.hr.v * 57.2958)}) scale(${-m} 1) translate(${P(-B.pivot[0], -B.pivot[1])})`);
      const [lx, ly] = turnBy(...sun, -C.hr.v), sun2 = [lx * -m, ly], y = C.hy.v, M = (name) => morph(name, k);
      crescent('face', path(M('face'), 'Z'), sun2, 8); crescent('hair', path(M('hair'), 'Z'), sun2, 11, 5); crescent('bun', path(M('bun'), 'Z'), sun2, 11, 5);
      for (const s of ['curlA', 'curlB', 's1', 's2', 's3', 's4', 'holeN', 'holeF', 'nose']) d(s, path(M(s)));
      for (const s of ['earN', 'earF', 'eyeN', 'eyeF']) d(s, path(M(s), 'Z'));
      set('earNG', 'transform', `translate(0 ${n(-6 * y)})`); set('earFG', 'transform', `translate(0 ${n(-6 * y)})`);
      set('tie', 'transform', `translate(${P(mix(126, 163, k), mix(22, 54, k) - 3 * y)}) rotate(${n(48 * k)})`);
      set('bunG', 'transform', `translate(0 ${n(-6 * y)}) rotate(${n((C.bun.v - C.hr.v) * 57.3 * -m + wring)} ${P(mix(126, 163, k), mix(24, 52, k))})`);
      set('mien', 'transform', `translate(${n(-3 * y * k)} ${n(11 * y)})`);
      const v = (a) => C[a].v, even = (a, b) => (C[a].v + C[b].v) / 2;
      for (const [e, lid, by, bt, cx, cy, fx, w, fw] of [['N', 'lr', 'br', 'bu', 125, 100, 151, 24, 22], ['F', 'll', 'bl', 'bt', 82.5, 99, 101, 20, 22]]) {
        const x = mix(fx, cx, k), W = mix(fw, w, k), other = lid === 'lr' ? 'll' : 'lr', shut = clamp(mix(even(lid, other), v(lid), k) + C.shut.v * 14, -9, 15), yy = 98 + shut, pr = e === 'F' ? mix(1, 0.88, k) : 1, bo = by === 'br' ? 'bl' : 'br', bto = bt === 'bu' ? 'bt' : 'bu';
        set('pup' + e, 'transform', `translate(${P(x + v('gx') * -m * (W - 13), cy + 2 + v('gy') * 4)}) scale(${n(pr)})`); set('spark' + e, 'cx', n(sun2[0] * 3.4));
        d('lidB' + e, `M${P(x - W, 60)}H${n(x + W)}V${n(yy)}Q${P(x, yy - 5)} ${P(x - W, yy)}Z`); d('lidL' + e, `M${P(x - W, yy)}Q${P(x, yy - 5)} ${P(x + W, yy)}`);
        const S2 = { N: [pts('111,81 120,72 133,70 143,76'), NEAR.brow], F: [pts('92,82.5 86,79 79,80 73,85'), farBrow] }[e], q = S2[1].map(([a, b], i) => [mix(a, S2[0][i][0], k), mix(b, S2[0][i][1], k)]);
        d('brow' + e, path(q)); set('brow' + e, 'transform', `translate(0 ${n(mix(even(by, bo), v(by), k))}) rotate(${n(v(bt) * k)} ${P(x, 80)})`);
      }
      d('noseS', 'M101 94C99 106 96 114 101 126C93 129 85 127 87 120C92 112 98 104 101 94Z'); set('noseS', 'opacity', n(clamp((k - 0.55) * 2.2) * clamp(-sun2[0] * 1.6)));
      const o = v('mx'), my = [mix(145, 143, k) + mix(even('m0', 'm3'), v('m0'), k), mix(142, 140, k) + mix(even('m1', 'm2'), v('m1'), k), mix(142, 140, k) + mix(even('m1', 'm2'), v('m2'), k), mix(145, 142, k) + mix(even('m0', 'm3'), v('m3'), k)], mx = [[112, 83], [121, 92], [131, 102], [140, 111]].map(([a, b]) => mix(a, b + o, k));
      d('mouth', `M${P(mx[0], my[0])}C${P(mx[1], my[1])} ${P(mx[2], my[2])} ${P(mx[3], my[3])}`);
    };
    let wring = 0; const farBrow = flip(NEAR.brow);
    // ---------- The page on its cables ----------
    const GROUND = () => -0.54 * em / S;
    const hangPage = (kind, x, w) => {
      const node = document.createElementNS(NS, 'g'), z = w / 220, high = 150 * z; el.pages.append(node);
      node.innerHTML = `<path data-c d="M34 4V-2400M186 4V-2400" stroke="#8FA9C6" stroke-width="2.5"/><g clip-path="inset(0 round 9px)">${PAGES[kind]}</g>`;
      const o = { kind, x, w, high, y: chan(-1500 / S, 9), a: chan(0.05, 2.4, 0.16), rope: chan(0, 5), down: false, mode: 'hang', done: false,
        lower() { go(o.y, GROUND(), 1.9); o.a.s = 0.12; },
        lift() { o.mode = 'hang'; o.rope.v = 0; if (o.y.v < 0) { go(o.y, -1600 / S, 1.5); o.leave = true; } },
        step(h) {
          if (o.mode === 'hang') { tick(o.y, h); tick(o.a, h); if (o.y.v > GROUND() - 12 && !o.leave) o.a.v *= exp(-h * 14); o.down = !o.leave && !o.y.plan && o.y.v > GROUND() - 2; if (o.leave && !o.y.plan) o.done = true; }
          else { tick(o.rope, h);
            if (o.mode === 'tip') { if (o.a.v > 0.3) o.a.s += 9 * sin(o.a.v + 0.1) * h; o.a.v += o.a.s * h; const [cx, cy] = turnBy(-o.w / 2, 0, o.a.v); o.x = o.edge + cx; o.y.v = GROUND() + cy; if (o.a.v > 1.25) { o.mode = 'fall'; o.vx = 130; o.y.s = 190; } }
            else if (o.mode === 'fall') { o.y.s += 1500 * h; o.y.v += o.y.s * h; o.x += o.vx * h; o.a.v += o.a.s * h * 0.8; if (o.y.v > 3000 / S) o.done = true; } }
          if (o.done) node.remove();
        },
        draw(shade) { node.setAttribute('transform', `translate(${P(o.x, o.y.v)}) rotate(${n(o.a.v * 57.3)}) scale(${n(z)}) translate(-110 -150)`); node.firstChild.setAttribute('transform', `translate(0 ${n(-o.rope.v * 2400)})`);
          const c = [[-w / 2, 0], [w / 2, 0], [w / 2, -high], [-w / 2, -high]].map(([x, y]) => turnBy(x, y, o.a.v)); shade.push(`M${c.map(([x, y]) => P(o.x + x, o.y.v + y)).join('L')}Z`); } };
      return o;
    };
    const clearPage = () => { if (page) { if (page.mode === 'hang') page.lift(); else page.a.s = max(page.a.s, 0.9); gone.push(page); page = null; } };   // one that is being tipped goes over by itself

    // ---------- Acts. Each is a generator that only sets goals: a number waits, a function waits until it is true. Dropping one leaves body and speeds as they are. ----------
    let act0 = null, wait = 0, until = null;
    const run = (g) => { act0 = g; wait = 0; until = null; };
    const think = (h) => {
      if (!act0) return; if (wait > 0) { wait -= h; return; } if (until && !until()) return; until = null;
      const r = act0.next(); if (r.done) act0 = null; else if (typeof r.value === 'function') until = r.value; else wait = (r.value || 0) * hurry;
    };
    const facing = () => (C.yaw.t < 0 ? -1 : 1), standing = () => foot.every((f) => f.mode === 'plant'), mid = () => (foot[0].x.v + foot[1].x.v) / 2;
    const calmBody = () => { body({ lean: 0.05, side: 0, curl: 0.1, twist: 0, low: 0, shrug: 0 }); look = [0, 0.08, 0]; gaze = null; tilt = 0; wring = 0; };
    function* step(i, on, T, o = {}) {
      const f = foot[i], s = foot[1 - i], [x1] = ankle({ ...f, on, yaw: o.yaw ?? C.yaw.t }, 0), from = C.px.t, to = (x1 + s.x.v) / 2 + (o.over || 0);
      swing(f, on, T * 0.84, o); T *= hurry; const t0 = now;
      yield () => { const k = min(1, (now - t0) / T); C.px.t = mix(from, to, k); C.px.ff = k < 1 ? (to - from) / T : 0; return k >= 1; };
    }
    function* turn(dir) {
      if (facing() === dir && abs(C.yaw.t) > 0.7) return;
      look = [dir * 0.5, 0.1, dir]; yield 0.12; C.low.t = 7; go(C.yaw, dir * 1.12, 0.62);
      const lead = (foot[0].x.v > foot[1].x.v ? 0 : 1) ^ (dir < 0 ? 1 : 0), c = mid();
      C.px.t = foot[lead].x.v; yield 0.1;
      yield* step(1 - lead, holdNear(c - dir * 9, dir), 0.36, { yaw: dir * 1.12, lift: 7 });
      yield* step(lead, holdNear(c + dir * 9, dir), 0.36, { yaw: dir * 1.12, lift: 7 });
      C.low.t = 0; look = [0, 0.1, 0];
    }
    const pick = (from, dir, want) => { let best = null, cost = 1e9; for (let x = 20; x <= 104; x += 2) { const c = abs(x - want) + (x > want ? 6 : 0); if (c < cost) { const on = hold(from + dir * x, dir); if (on) { best = on; cost = c; } } } return best; };
    function* walk(x) {
      const dir = x > mid() ? 1 : -1; if (abs(x - mid()) < 22) return;
      calmBody(); hang(); yield* turn(dir);
      body({ lean: 0.09 }); look = [0, 0.16, 0]; let i = foot[0].x.v * dir < foot[1].x.v * dir ? 0 : 1, first = true;
      C.px.t = foot[1 - i].x.v + dir * 4; C.low.t = 5; yield 0.2;
      for (;;) {
        const s = foot[1 - i], left = dir * (x - s.x.v); if (left < 14) break;
        const on = pick(s.x.v, dir, min(STRIDE, left)); if (!on) break;
        const [x1] = ankle({ ...foot[i], on }, 0), rise = abs(on.h - s.on.h) > 14;
        C.twist.t = side(i) * 0.16; C.low.t = 0;
        yield* step(i, on, (first ? 0.6 : 0.52) * (rise ? 1.35 : 1), { land: abs(x1 - s.x.v) > 40 ? -0.24 : 0, lift: 9, roll: 0.25 }); i = 1 - i; first = false;
      }
      C.twist.t = 0; body({ lean: 0.05 });
      const s = foot[1 - i]; yield* step(i, holdNear(s.x.v - dir * 17, dir, s.x.v - 60, s.x.v + 60), 0.46, { lift: 7 }); C.low.t = 0; look = [0, 0.08, 0]; yield 0.15;
    }
    // Get to the feet from anywhere: seated, or half way over the edge
    function* up() {
      calmBody(); for (const L of letters) if (L.pressed) { L.t = 0; L.pressed = false; }
      if (sit === 'stand') { yield standFeet; hang(); return; }
      if (sit === 'hang') { yield* climb(); return; }
      const x = HOME - 8, on = [0, 1].map((i) => holdNear(x + (i ? 9 : -9), 1, 0, HOME + 4));
      const bow = roomy() ? 1 : 0.55; body({ lean: 0.62 * bow, curl: 0.25 }); look = [0, 0.3, 0]; touch(0, () => [C.px.v - 26, GROUND() - 6], 'flat', 0.15); free(1, [36, 62, 6]);
      go(C.py, GROUND() - SEAT, 0.3); yield 0.22;
      for (const i of [1, 0]) if (foot[i].mode !== 'plant') { swing(foot[i], on[i], 0.46, { lift: 24 }); C.side.t = i ? -0.08 : 0; yield 0.27; }
      yield () => standing(); C.lean.t = 0.85 * bow; go(C.px, mid() + 2, 0.42); yield 0.2;
      go(C.py, GROUND() - 128, 0.55); yield 0.16; hang(); yield 0.34; sit = 'stand'; C.px.t = mid(); C.lean.t = 0.05; C.curl.t = 0.1; yield 0.4;
    }
    const standFeet = () => {   // set down whatever foot is in the air, near to where it is
      for (const f of foot) if (f.mode === 'free') { const o = foot[1 - f.i], c = o.mode === 'free' ? C.px.v : o.mode === 'swing' ? o.fly.x.to : o.x.v, d = facing(); swing(f, holdNear(clamp(f.x.v, c - 34, c + 34) + (abs(f.x.v - c) < 8 ? -14 * d : 0), d), 0.36, { lift: 4 }); }
      C.px.ff = 0; if (standing()) { C.px.t = mid(); return true; } return false;
    };
    const chinPoint = () => [B.head[0] + facing() * mix(-24, 16, clamp(B.k * facing())), B.head[1] + 41];
    const REST = { lean: 0.6, curl: 0.42, side: 0, twist: 0, low: 0, shrug: 0 };
    const settle = () => {   // the seat of the sketch: chin on one hand, elbow towards the knee
      body(REST); go(C.yaw, 0.98, 0.5); look = [-0.36, 0.12, -0.35]; gaze = null; tilt = 0.03; wring = 0;
      touch(1, chinPoint, 'chin', () => -PI / 2 + C.hr.v - 0.1, 13); elbows(1, 0.35, 1, 0.1);
      touch(0, () => [B.knee[0][0] - 22, B.knee[0][1] - 24], 'flat', 0.5, 13); elbows(0, -0.7, 0.4, 0.3);
      foot[0].a.t = 0.1; foot[0].b.t = 0.24; foot[0].b.z = foot[1].b.z = quiet ? 0.7 : 0.25; foot[1].a.t = -0.06; foot[1].b.t = -0.04;
      loose(0, null, 0.3); loose(1, null, 0.12);
    };
    function* sitDown() {
      if (sit === 'sit') { if (C.py.plan || foot.some((f) => f.mode !== 'free')) go(C.py, GROUND() - SEAT, 0.4), go(C.px, HOME - 14, 0.4); settle(); yield 0.5; return; }
      yield* walk(HOME); yield* turn(1);
      if (abs(mid() - HOME) > 12) { const on = [0, 1].map((i) => holdNear(HOME + (i ? 9 : -9), 1, 0, HOME + 20)); yield* step(0, on[0], 0.34); yield* step(1, on[1], 0.34); }
      look = [0.1, 0.5, 0.2]; C.lean.t = 0.3; free(0, [-20, 95, 14]); free(1, [34, 86, 8]); yield 0.25;
      sit = 'sit'; C.px.ff = 0; body({ lean: roomy() ? 0.72 : 0.45, curl: 0.3 }); go(C.px, HOME - 14, 0.95); go(C.py, GROUND() - SEAT, 0.95); yield 0.3;
      touch(0, () => [HOME - 60, GROUND() - 6], 'flat', 0.1); yield 0.42;
      foot[1].a.t = -0.06; foot[1].b.t = 0.1; loose(1, null, 0.2, 9); yield 0.26; loose(0, null, 0.3, 9); yield 0.34;
      last1(); settle(); yield 0.7;
    }
    const last1 = () => { letters.at(-1).ds += 60; foot[0].b.s += 1.6; foot[1].b.s += 1.1; };
    const home = () => {   // seated at once, for a changed page or for reduced motion
      behind = 0; sit = 'sit'; hurry = 1; for (const L of letters) L.a = L.s = L.t = 0; clearPage(); C.px.plan = C.py.plan = null;
      C.px.v = C.px.t = HOME - 14; C.py.v = C.py.t = GROUND() - SEAT; settle(); C.yaw.plan = null; C.yaw.v = 0.98; for (const f of foot) f.yaw = 0.98; for (let k = 0; k < 350; k++) physics(1 / 120);
    };

    const hide = () => {
        const L = letters[2], c = L.x + L.wide / 2, top = GROUND(); behind = { L }; sit = 'hang'; C.yaw.v = C.yaw.t = 0; C.px.v = C.px.t = c; C.py.v = C.py.t = top + 330; foot.forEach((f, i) => { loose(i, () => [B.hip[i][0] + side(i) * 6, B.hip[i][1] + 150]); f.yaw = 0; });
        hands.forEach((h, i) => { h.flip.v = h.flip.t = side(i); h.x.v = c + side(i) * 42; h.y.v = top + 50; h.x.s = h.y.s = 0; touch(i, () => [c + side(i) * 42, top + 50], 'peek', -PI / 2); });
    };
    function* climb() {
      if (!behind) { if (standing()) { yield* rise(); return; } hide(); }   // broken off after the edge was cleared, or never begun
      const L = behind.L, c = L.x + L.wide / 2, top = GROUND();
      calmBody(); const grip = (i) => { touch(i, () => [c + side(i) * 42, top + 9], hands[i].pose, -PI / 2, 14); hands[i].flip.t = side(i); elbows(i, -0.3, 0.6, 1); };
      if (C.py.v > top + 200) {   // fingers, bun, eyes
        for (const i of [0, 1]) if (!behind[i]) { grip(i); hands[i].pose = 'peek'; hands[i].f.forEach((f, j) => { f.splice(0, 4, ...HANDS.peek[j]); }); yield 0.24; behind[i] = 1; hands[i].pose = 'over'; yield 0.3; }
        if (hurry === 1) {   // nobody is waiting
          yield 0.35; look = [0, -0.1, 0]; face('narrow'); go(C.py, top + 214, 0.8); yield 1; go(C.py, top + 163, 0.7); yield 0.75;
        face('rest'); look = [-0.3, 0, -1]; yield 0.7; look = [0.34, 0.05, 1]; yield 0.75; look = [0, 0.15, 0]; C.shut.t = 1; yield 0.12; C.shut.t = 0; yield 0.3;
        }
      }
      for (const i of [0, 1]) { grip(i); hands[i].pose = 'over'; behind[i] = 1; }
      if (C.py.v > top + 60) { go(C.py, C.py.v + 14, 0.26); yield 0.24; } C.lean.t = 0.32; look = [0, 0.3, 0];
      if (!foot.some((f) => f.mode === 'plant')) { go(C.py, top - 30, 0.95); yield 0.72; }
      const on = [0, 1].map((i) => holdNear(c + side(i) * 19, 1, c - 40, c + 40));
      C.side.t = -0.12; if (foot[0].mode !== 'plant') { swing(foot[0], on[0], 0.42, { yaw: 0, lift: 8 }); yield 0.4; } C.side.t = 0.06; go(C.py, top - 62, 0.5); go(C.px, mix(ankle({ ...foot[0], on: on[0], yaw: 0 }, 0)[0], c, 0.5), 0.4);
      if (foot[1].mode !== 'plant') { swing(foot[1], on[1], 0.42, { yaw: 0, lift: 8 }); yield 0.44; }
      yield standing; behind = 0; yield* rise();
    }
    function* rise() {
      calmBody(); C.lean.t = 0.3; yield 0.08; go(C.py, GROUND() - 150, 0.6); go(C.px, mid(), 0.5); hang(); yield 0.5;
      sit = 'stand'; calmBody(); C.yaw.t = 0.0; yield 0.6;
    }
    
    // ---------- The main act: a crooked letter ----------
    const slip = (L, a) => { L.w = 7; L.z = 0.4; L.t = a; L.s += a * 3; };
    const corner = (L, dir) => { const e = L.tops.map((v, k) => [k, v]).filter(([, v]) => v > 0.86 * max(...(dir > 0 ? L.tops.slice(0, 12) : L.tops.slice(-14)))), [k, v] = dir > 0 ? e[0] : e.at(-1); return world(L, (k + 0.5) * 0.02 * em / S + dir * 4, v / 1000 * em / S); };
    const middle = (L) => () => world(L, L.wide / 2, 0.4 * em / S);
    function* fix(L) {
      const j = letters.indexOf(L), dir = j === letters.length - 1 || L.a > 0 ? 1 : -1, by = letters[j - dir], a0 = L.a;   // the corner that sticks up is on the side of the neighbour
      gaze = middle(L); yield 0.45; face('notice'); if (sit === 'sit') { C.lean.t = 0.42; tilt = -0.05; } yield 0.9; face('narrow'); yield 0.6;
      yield* up(); gaze = null;
      const edge = corner(L, dir)[0], stand = holdNear(edge - dir * 62, dir, by.x - 40, by.x + by.wide + 40), x = world(stand.L, stand.lx, 0)[0];
      yield* walk(x + dir * 8); yield* turn(dir); gaze = middle(L); face('narrow'); C.lean.t = 0.2; tilt = dir * 0.13; yield 0.7; tilt = -dir * 0.1; yield 0.55; tilt = 0;
      const i = dir > 0 ? 1 : 0, s = foot[1 - i], over = () => corner(L, dir);   // the leg nearer to the visitor does it
      if (abs(s.x.v - x) > 26) yield* step(1 - i, holdNear(x, dir), 0.36);
      function* press(high, hard) {
        C.px.t = s.x.v - dir * 5; C.low.t = 6; elbows(0, -1, 0, 0.9); elbows(1, -1, 0, 0.9); free(1 - i, [26, 78, 44], 'relax', 0.5); free(i, [-26, 84, 34], 'relax', -0.3); yield 0.28;
        let lift = high; loose(i, () => { const [x, y] = over(); return [x - dir * 22, y - SOLE - lift]; }, -0.2, 13); C.lean.t = -0.06; C.low.t = 2; yield 0.5;
        foot[i].pitch.t = 0.06; lift = 0; foot[i].x.w = foot[i].y.w = 24; yield 0.2; L.pressed = true;
        C.lean.t = 0.26; C.px.t = s.x.v + dir * 13; C.low.t = 10; const t0 = now; L.z = 0.9; L.w = 20;
        yield () => { const k = (now - t0) / hard; L.t = a0 * hardness * (1 - 0.14 * smooth(k) + 0.012 * sin(now * 46) * smooth(k)); return k >= 1; };
      }
      let hardness = 1; const start = L.a / a0; hardness = start;
      yield* press(56, 0.6);
      L.w = 15; L.z = 0.26; L.t = a0 * 0.16; L.ds += 70; C.low.t = 15; yield 0.5;   // it gives, not quite all the way
      const back = holdNear(s.x.v - dir * 18, dir); C.low.t = 0; C.lean.t = 0.05; hang(); swing(foot[i], back, 0.44, { lift: 12 }); C.px.t = s.x.v - dir * 6; yield standing;
      const far = pick(mid(), -dir, 48); if (far) { yield* step(1 - i, far, 0.5, { lift: 7 }); yield* step(i, holdNear(foot[1 - i].x.v + dir * 17, dir), 0.42, { lift: 7 }); }
      L.pressed = false; free(1 - i, [30, 52, -6], 'fist'); elbows(1 - i, -0.4, 1, 0.5);   // steps back, tilts the head, checks again
      yield 0.35; tilt = dir * 0.2; yield 0.75; tilt = -dir * 0.12; C.lean.t = 0.16; face('unimpressed'); yield 0.8; tilt = 0; hang();
      if (far) { yield* step(1 - i, holdNear(s.x.v + dir * 46, dir, by.x - 40, by.x + by.wide + 40), 0.46, { lift: 7 }); yield* step(i, holdNear(s.x.v - dir * 16, dir), 0.4, { lift: 7 }); }
      hardness = L.a / a0; if (abs(corner(L, dir)[0] - s.x.v) < 125) { yield* press(16, 0.12); }
      L.w = 24; L.z = 0.4; L.t = 0; L.pressed = false; yield 0.32;
      hang(); C.low.t = 0; C.lean.t = 0.04; swing(foot[i], holdNear(s.x.v - dir * 18, dir), 0.42, { lift: 12 }); C.px.t = s.x.v - dir * 8; yield standing;
      face('pleased'); C.px.t = mid(); yield 0.8; look = [-dir * 0.5, 0, 0]; gaze = null; C.hy.t = 0.3; yield 0.7; face('rest');
    }

    // ---------- Small habits ----------
    const seated = {
      *drum() { for (const k of [0, 1, 0, 2]) { if (k === 2) { yield 0.35; continue; } hands[1].tap.t = 0.34; yield 0.1; hands[1].tap.t = 0; yield 0.17; } },
      *kick() { foot[0].b.w = 4.2; foot[0].b.z = 0.12; foot[0].b.s += 2.6; yield 3.4; foot[0].b.z = 0.3; },
      *retie() { yield* retie(); settle(); yield 0.6; },
      *read() {   // hangs over the edge and reads the text below upside down
        for (const i of [0, 1]) { touch(i, () => [B.knee[i][0] - 14, B.knee[i][1] - 19], 'flat', 0.7, 13); elbows(i, -0.6, -0.4, 0.8); } C.lean.t = 0.4; yield 0.4;
        body({ lean: 1.5, curl: 0.55 }); C.yaw.t = 1.12; tilt = 1.45; face('narrow'); foot[0].b.t = -0.3; foot[1].b.t = -0.2; yield 1.2;
        for (const t of [-0.1, 0.35, -0.1, 0.35]) { look = [t, 0.1, t < 0 ? 0.7 : -0.9]; yield 0.75; }
        face('unimpressed'); yield 0.7; settle(); face('rest'); yield 1.2;
      },
    };
    const lift = () => { for (const i of [0, 1]) free(i, [58, 10, 26], 'pinch'); };   // in front of the chest, on the way up or down
    function* retie() {   // both hands up, pull twice, let go: the bun answers
      const knot = (dx, dy) => () => headAt(mix(126, 163, abs(B.k)) + dx, mix(24, 54, abs(B.k)) + dy); tilt = facing() * 0.24; look = [look[0], 0.4, 0]; C.lean.t = min(C.lean.t, 0.3); lift(); yield 0.2; C.shrug.t = 17;
      touch(1, knot(-12, 17), 'pinch', () => -PI / 2 - 0.35 * facing(), 12); touch(0, knot(-24, 6), 'pinch', () => -PI / 2 - 0.9 * facing(), 12); for (const i of [0, 1]) elbows(i, 0.5, -0.5, 1); face('narrow'); yield 0.75;
      for (const s of [1, -1, 1.4]) { const t0 = now; yield () => { const k = (now - t0) / 0.26; wring = 13 * s * sin(PI * clamp(k)); return k >= 1; }; yield 0.07; }
      wring = 0; C.bun.s += 4.5; C.shrug.t = 0; lift(); yield 0.2; hang(); tilt = 0; yield 0.3; face('rest'); look = [0, 0.05, 0]; yield 0.35;
    }
    function* wander() {
      yield* up(); const spots = letters.slice(0, -1), L = any(spots); yield* walk(L.x + L.wide * 0.45); C.yaw.t = facing() * 0.5; look = [0, 0, 0]; yield 1.4;
      if (random() < 0.6) yield* retie(); else { look = [facing() * 0.6, 0.6, 0]; yield 1.6; } C.yaw.t = facing() * 1.12; yield 0.5; yield* sitDown();
    }

    // ---------- Answers ----------
    const answers = [
      function* () { gaze = null; look = [-C.yaw.v * 0.9, 0.05, 0]; face('notice'); yield 0.9; face('unimpressed'); yield 1.1; },                                      // one brow
      function* () { look = [C.yaw.v * 0.25, -0.35, 0.8]; C.gy.t = -1; C.shut.t = 0.55; yield 1.5; C.shut.t = 0; },                                                      // looks away
      function* () { const i = facing() > 0 ? 1 : 0; free(i, [44, 34, 14], 'flat', 1); elbows(i, -0.2, 1, 0.5); face('unimpressed'); look = [-C.yaw.v * 0.7, 0.1, 0]; yield 0.42; for (const k of [0, 1]) { hands[i].wrist = -0.75; yield 0.17; hands[i].wrist = 0.9; yield 0.19; } yield 0.4; },   // off you go
      function* () { C.bun.s += 5; look = [-C.yaw.v * 0.8, 0.2, 0]; face('narrow'); C.low.t = 6; yield 0.2; C.low.t = 0; yield 1; },                                      // the bun was fine before
    ];
    let lastAnswer = -1;
    function* answer() { let k; do k = random() * answers.length | 0; while (k === lastAnswer); lastAnswer = k; if (sit === 'stand') yield standFeet; yield* answers[k](); face('rest'); if (sit === 'sit') settle(); else { calmBody(); hang(); } yield 0.6; yield* life(sit === 'sit'); }
    const LINES = { generic: 'Purple to blue. Any name fits on it, so no name does.', care: 'Only a bakery could use this one. Leave it alone.' };
    let mark = false; const say = (kind) => onSay(LINES[kind]);
    const width = () => max(1.12 * em, 96) / S;
    function* generic() {
      const w = width(), edge = END - 5, left = edge - w; clearPage(); const o = page = hangPage('generic', edge - w / 2, w); o.edge = edge; go(o.y, GROUND() - 330, 1.1); gaze = () => [o.x, o.y.v - o.high / 2]; if (sit !== 'hang') yield 0.35;
      const eyes = gaze; yield* up(); gaze = eyes; yield* walk(left - 62); o.lower(); yield* turn(1); gaze = eyes; yield () => o.down; letters.at(-1).ds += 60; letters.at(-2).ds += 40;
      face('rest'); C.lean.t = 0.16; yield 0.4; face('unimpressed'); say('generic'); tilt = 0.12; yield 0.35; mark = true; yield 1.1; tilt = 0;
      const s = foot[0], f = foot[1]; if (abs(s.x.v - (left - 66)) > 16) yield* step(0, holdNear(left - 66, 1), 0.4);
      C.px.t = s.x.v - 6; C.low.t = 8; free(0, [30, 76, 44], 'relax', 0.4); free(1, [-30, 80, 36], 'relax', -0.3); yield 0.3;
      o.mode = 'tip'; o.a.v = o.a.s = 0; o.rope.t = 1; let push = 0; const spotOn = () => { const [x, y] = turnBy(-o.w, -min(84, o.high * 0.62), o.a.v); return [o.edge + x - 17 + (push ? 0 : -16), GROUND() + y + 6]; };
      loose(1, spotOn, -0.95, 12); C.lean.t = -0.16; yield 0.5; push = 1; f.x.w = f.y.w = 22; yield 0.2;
      C.low.t = 4; C.px.t = s.x.v + 9; C.lean.t = -0.22; const t0 = now; yield () => { const k = (now - t0) / 0.75; o.a.s = 0; o.a.v = 0.05 * smooth(k * 2) + 0.27 * smooth((k - 0.45) / 0.55); return k >= 1; };   // it resists, then goes
      o.a.s = 0.75; yield 0.22; C.low.t = 0; hang(); C.lean.t = 0.05; swing(f, holdNear(s.x.v + 18, 1), 0.46, { lift: 10 }); C.px.t = s.x.v + 7; yield standing;
      gone.push(o); page = null; C.lean.t = 0.2; gaze = () => [o.x, min(o.y.v, 120)]; yield 0.7; gaze = null; look = [-0.5, 0.05, 0]; yield 0.8; face('rest'); yield* sitDown(); yield 3; yield* life(true);
    }
    function* care() {
      const w = width(), right = END - max(96, 0.4 * em / S); clearPage(); const o = page = hangPage('care', right - w / 2, w); go(o.y, GROUND() - 330, 1.1); const eyes = gaze = () => [o.x, o.y.v - o.high / 2];
      if (sit !== 'hang') yield 0.35; yield* up(); gaze = eyes; yield* walk(HOME - 2); o.lower(); yield* turn(-1); gaze = eyes; yield () => o.down; letters.at(-2).ds += 60; letters.at(-3).ds += 50;
      face('rest'); yield 0.7; C.lean.t = 0.3; face('narrow'); touch(0, chinPoint, 'chin', () => -PI / 2 + C.hr.v + 0.1, 11); elbows(0, 0.2, 1, 0.3); yield 1.2; tilt = -0.16; yield 0.9; tilt = 0.08; C.lean.t = 0.36; yield 1; tilt = 0;
      face('notice'); yield 0.45; face('pleased'); say('care'); C.lean.t = 0.08; yield 1.2; yield* sitDown(); gaze = eyes; look = [-0.6, 0.1, -0.8]; mark = true; face('pleased'); yield 7; clearPage(); face('rest'); gaze = null; yield* life(true);
    }

    // What happens when nobody asks for anything. Long, uneven pauses; every so often a letter has slipped.
    const crooked = () => letters.find((L) => abs(L.t) > 0.02);
    function* life(rested) {
      let sinceFix = rested ? 0 : 9;
      for (;;) {
        if (page) clearPage(); hurry = quiet ? 0.55 : 1;
        if (quiet) { yield* sitDown(); act0 = null; return; }
        const L = crooked(); if (L && sinceFix) { yield* fix(L); sinceFix = 0; yield* sitDown(); continue; }
        if (sit !== 'sit') yield* sitDown();
        yield 3 + random() * random() * 9; sinceFix++;
        if (sinceFix > 2 && random() < 0.6 && !L) { slip(any(letters.slice(0, -1)), -(0.09 + random() * 0.045)); yield 1 + random() * 2; continue; }
        if (random() < 0.24) yield* wander(); else yield* seated[any(['drum', 'drum', 'kick', 'retie', roomy() ? 'read' : 'drum'])]();
      }
    }
    const roomy = () => (document.documentElement.clientWidth - svg.getBoundingClientRect().left) / S - END > 215;   // to lean out beside the word
    let blink = 2, open = 0;
    const eyelids = (h) => { blink -= h; if (blink < 0) { open = 0.11; blink = random() < 0.16 ? 0.26 : 2 + random() * 4.5; C.shut.t = 1; } if (open > 0 && (open -= h) <= 0) C.shut.t = 0; };

    // ---------- Measuring and running ----------
    const measure = () => {
      em = parseFloat(getComputedStyle(word).fontSize); S = max(0.56, em * 0.0041); flat(true);
      letters.forEach((L) => { L.el.style.transform = ''; L.el.style.marginLeft = ''; }); const o = word.getBoundingClientRect();
      let shift = 0; letters.forEach((L, i) => { const m = spot[i] * em - (L.el.getBoundingClientRect().left - o.left); shift = m; L.el.style.marginLeft = `${(m / em).toFixed(4)}em`; });   // the pairs keep their kerning
      const probe = Object.assign(document.createElement('span'), { style: 'display:inline-block' }); word.append(probe); base = probe.getBoundingClientRect().bottom - o.top; probe.remove();
      // the shadow falls on the upper rim of the letters only, so the clip needs no more than that
      letters.forEach((L, i) => { const r = L.el.getBoundingClientRect(); L.x = (r.left - o.left) / S; L.wide = L.tops.length * 0.02 * em / S; L.was = '';
const at = (k, dy) => P((k + 0.5) * 0.02 * em, (0.11 * dy - L.tops[k] / 1000) * em); let rim = '', run = [];
        [...L.tops, 0].forEach((h, k) => { if (h) run.push(k); else if (run.length) { rim += `M${run.map((q) => at(q, 0)).join('L')}L${run.reverse().map((q) => at(q, 1)).join('L')}Z`; run = []; } });
        tops[i].setAttribute('d', rim); });
      flat(false); const z = letters.at(-1), k = z.tops.findLastIndex((v) => v); END = z.x + (k + 1) * 0.02 * em / S; HOME = END - 38; set('scale', 'transform', `translate(0 ${n(base)}) scale(${n(S)})`);
    };
    let frame = 0, before = 0, begun = false, over = 0;
    const loop = (t) => {
      frame = 0; if (dead || !seen || document.hidden || still.matches) { before = 0; return; }
      over += min(0.05, before ? (t - before) / 1000 : 1 / 60); before = t;
      while (over >= 1 / 240) { think(1 / 240); eyelids(1 / 240); physics(1 / 240); over -= 1 / 240; }
      draw(); if (quiet && !act0 && !page && !gone.length && sit === 'sit') { C.shut.t = 0; if (!C.shut.v || abs(C.shut.v) < 0.01 && foot.every((f) => abs(f.b.s) * 90 + abs(f.x.s) < 2)) return void (before = 0); }
      frame = requestAnimationFrame(loop);
    };
    const wake = () => {
      if (dead) return; if (!begun && seen) { begun = true; start(); }
      if (still.matches) { if (begun) { act0 = null; home(); draw(); } } else if (seen && !frame) frame = requestAnimationFrame(loop);
    };
    const acts = { *walk() { sit = 'stand'; placeAt(HOME); yield 0.6; yield* walk(letters[0].x + 60); yield 0.5; yield* walk(HOME); yield* life(); }, *fix() { home(); letters[1].a = letters[1].t = -0.13; yield 0.6; yield* fix(letters[1]); yield* sitDown(); yield* life(true); }, *habit() { home(); yield 0.5; for (const k of ['drum', 'kick', 'retie', ...(roomy() ? ['read'] : [])]) { yield* seated[k](); yield 0.8; } yield* wander(); yield* life(true); }, *generic() { home(); yield 0.5; yield* generic(); }, *care() { home(); yield 0.5; yield* care(); } };
    const placeAt = (x) => { behind = 0; C.yaw.v = C.yaw.t = 1.12; foot.forEach((f, i) => { f.yaw = 1.12; f.pitch.v = 0; plant(f, holdNear(x + (i ? 9 : -9), 1)); }); calmBody(); hang(); C.px.v = C.px.t = x; C.py.v = GROUND() - 187; for (let k = 0; k < 300; k++) physics(1 / 240); };
    const start = () => {
      if (still.matches) return; if (quiet) { home(); return; } if (acts[act]) { const g = acts[act](); act = ''; run(g); return; }
      slip(letters[1], -0.13); letters[1].a = -0.13; hide(); run((function* () { yield 0.5; yield* climb(); yield 0.35; yield* life(false); })());
    };
    const showNow = (kind) => {
      if (dead || !PAGES[kind]) return; begun = true; mark = false; hurry = 0.78;
      for (const h of hands) h.tap.t = 0;
      C.shut.t = 0; face('rest'); run(kind === 'care' ? care() : generic());
      if (still.matches) { home(); run(kind === 'care' ? care() : generic()); mark = false; for (let k = 0; k < 4800 && !mark; k++) { think(1 / 120); physics(1 / 120); } act0 = null; for (let k = 0; k < 120; k++) physics(1 / 120); draw(); } else wake();
    }, show = (kind) => ready.then(() => showNow(kind));
    const light = ({ x = -0.6, y = -0.8, warmth = 0.4, level: v = 1 } = {}) => {   // x and y point from Manbun to the lamp
      const w = hypot(x, y) || 1; sun = [x / w, y / w]; level = clamp(v);
      const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), blend = (a, b, k) => a.map((q, i) => mix(q, b[i], k));
      for (const k in COLOURS) { let c = hex(COLOURS[k]); if (k.endsWith('L')) c = blend(c, [255, 200, 110], (clamp(warmth) - 0.4) * 0.5); if (k !== 'ink') c = blend(c, [22, 32, 66], (1 - level) * 0.5); svg.style.setProperty('--' + k, `rgb(${c.map((q) => q | 0)})`); }
      if (begun && !frame) draw();
    };

    // ---------- Begin ----------
    const see1 = new IntersectionObserver(([e]) => { seen = e.isIntersecting; before = 0; if (seen) wake(); }, { threshold: 0.6 }), onHide = () => { before = 0; if (!document.hidden) wake(); };
    const onMove = (e) => { if (still.matches || quiet) return; const r = svg.getBoundingClientRect(); pointer = [(e.clientX - r.left) / S, (e.clientY - r.top - base) / S, now]; };
    const onStill = () => { cancelAnimationFrame(frame); frame = 0; if (begun && !still.matches) run(life(true)); wake(); };
    const grow = new ResizeObserver(() => { const w = parseFloat(getComputedStyle(word).fontSize); if (abs(w - em) < 0.01) return; measure(); if (begun) { home(); if (!still.matches) run(life(true)); draw(); } });
    const ready = document.fonts.ready.then(() => {
      if (dead) return; measureText(); heading.setAttribute('aria-label', heading.textContent.trim().replace(/\s+/g, ' ')); node.replaceWith(...letters.map((L) => L.el)); word.append(svg);
      hands.forEach((h) => { h.sway = 1; h.rel = [4, 119, 10]; h.wrist = 0.15; h.turn = null; }); light(); measure(); grow.observe(word); see1.observe(word); document.addEventListener('visibilitychange', onHide); addEventListener('pointermove', onMove, { passive: true }); still.addEventListener('change', onStill);
      el.fig.addEventListener('click', () => { if (still.matches || sit === 'hang') return; clearPage(); face('rest'); run(answer()); wake(); });
    });
    return {
      show, light, ready,
      rest(on = true) { quiet = on; hurry = on ? 0.55 : 1; if (!begun || still.matches) return; if (on && behind && !behind[0]) { act0 = null; home(); } else if (on) { for (const L of letters) { L.t = 0; L.w = 14; L.z = 0.6; } pointer = null; clearPage(); face('rest'); run((function* () { if (sit !== 'sit') yield* up(); yield* sitDown(); act0 = null; })()); } else run(life(true)); wake(); },
      stop() { dead = true; cancelAnimationFrame(frame); grow.disconnect(); see1.disconnect(); document.removeEventListener('visibilitychange', onHide); removeEventListener('pointermove', onMove); still.removeEventListener('change', onStill); if (svg.isConnected) { svg.remove(); word.replaceChildren(text); named === null ? heading.removeAttribute('aria-label') : heading.setAttribute('aria-label', named); } },
      // for check.mjs only: run the same clock without waiting for frames
      _: { C, B, foot, hands, letters, tick(s) { for (let k = 0; k < s * 240; k++) { think(1 / 240); eyelids(1 / 240); physics(1 / 240); this.each?.(); } draw(); }, pause() { dead = true; cancelAnimationFrame(frame); frame = 0; }, go() { dead = false; seen = false; }, begin(a) { dead = false; seen = false; act = a; begun = true; start(); }, get sit() { return sit; }, get S() { return S; }, get page() { return page; }, show: showNow, get busy() { return !!act0; } },
    };
  };
})();
