// The drawing, made anew from the joints for each picture. Edges of light and of shade are cut out of the forms themselves, on the side of
// the lamp and on the other.
import { clamp, mix, type Vec3 } from '../lamps/maths.ts';
import { bun, feet, hands, J, S, state } from './body.ts';
import { headPart, INK, LEG, LEG_LIT, LEG_SHADE, LID, PAPER, RED, RED_LIT, RED_SHADE, SHOE, SHOE_SHADE, SKIN, SKIN_LIT, SKIN_SHADE, TRUNK, type Part } from './figure.ts';
import { behindLetters, clip, figure, frontGroup, ID, shadow, svg } from './layers.ts';
import { drawLetters } from './letters.ts';
import { drawSheets } from './sheets.ts';
import { add, blend, blob, glide, limb, n1, RAD } from './sums.ts';

/** From Manbun to the lamp, y down, together 1 long; how warm it is, and how much of its light arrives. */
export const lamp = { x: -0.62, y: -0.78, warmth: 0.35, level: 1 };

// ---------- The paths ----------
const line = { fill: 'none', stroke: INK, 'stroke-width': 3.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
const skin = blend(SKIN, SKIN, 0), skinShade = blend(SKIN_SHADE, SKIN_SHADE, 0);
const G: Record<string, SVGElement> = {};
for (const name of ['leg0', 'leg1', 'arm0', 'arm1', 'neck', 'trunk', 'head']) G[name] = svg('g', {}, figure);
const P: Record<string, SVGElement> = {};
const path = (name: string, attributes: Record<string, string | number>, parent: SVGElement) => { P[name] = svg('path', attributes, parent); };

interface Form { clip: SVGElement; lit: SVGElement; face: SVGElement; dim: SVGElement; colours: [face: Vec3, lit: Vec3, shade: Vec3] }
const forms: Record<string, Form> = {};
function form(name: string, parent: SVGElement, face: Vec3, lit: Vec3, shade: Vec3) {
  const edge = clip(name), g = svg('g', { 'clip-path': `url(#${ID}${name})` }, parent);
  forms[name] = { clip: edge, lit: svg('path', {}, g), face: svg('path', { fill: blend(face, face, 0) }, g), dim: svg('path', { 'fill-rule': 'evenodd' }, g),
    colours: [face, lit, shade] };
}

for (const i of [0, 1]) {
  const leg = G['leg' + i], arm = G['arm' + i];
  for (const [part, parent] of [['leg', leg], ['arm', arm]] as const) {
    path(part + 'ink' + i, { fill: INK }, parent);
    path(part + 'fill' + i, {}, parent);
    path(part + 'lit' + i, {}, parent);
    if (part === 'arm') continue;
    path('shoe' + i, { stroke: INK, 'stroke-width': 2.2 }, leg);
    path('sole' + i, { fill: INK, stroke: INK, 'stroke-width': 1.5, 'stroke-linejoin': 'round' }, leg);
  }
  const hand = G['hand' + i] = svg('g', {}, arm);
  path('palmInk' + i, { fill: INK }, hand);
  for (const n of [3, 2, 1, 0]) {
    path(`fingerInk${i}${n}`, { ...line, 'stroke-width': 11.6 }, hand);
    path(`finger${i}${n}`, { ...line, 'stroke-width': 7.6 }, hand);
  }
  path('palm' + i, {}, hand);
  path('thumbInk' + i, { ...line, 'stroke-width': 12 }, hand);
  path('thumb' + i, { ...line, 'stroke-width': 8 }, hand);
  path('cuff' + i, line, arm);
}
path('neck', { fill: skinShade }, G.neck);
path('trunkInk', { fill: INK, stroke: INK, 'stroke-width': 2.8 }, G.trunk);
form('trunk', G.trunk, RED, RED_LIT, RED_SHADE);
path('collar', { fill: blend(RED, RED_LIT, 0.25), stroke: INK, 'stroke-width': 2.8 }, G.trunk);
path('earF', { fill: blend(SKIN_SHADE, SKIN, 0.4) }, G.head);
const topknot = svg('g', {}, G.head);
form('bun', topknot, RED, RED_LIT, RED_SHADE);
path('coil', line, topknot);
form('face', G.head, SKIN, SKIN_LIT, SKIN_SHADE);
form('hair', G.head, RED, RED_LIT, RED_SHADE);
path('strands', { ...line, 'stroke-width': 2.6 }, G.head);
path('tie', { fill: blend(SHOE, SHOE, 0) }, G.head);
path('ear', { fill: skin }, G.head);
path('earLine', { ...line, 'stroke-width': 2.6 }, G.head);
for (const side of ['F', 'N']) {
  P['eyeClip' + side] = clip('eye' + side);
  const eye = svg('g', { 'clip-path': `url(#${ID}eye${side})` }, G.head);
  path('white' + side, { fill: PAPER }, eye);
  P['pupil' + side] = svg('circle', { fill: INK }, eye);
  P['glint' + side] = svg('circle', { fill: PAPER }, eye);
  path('lid' + side, { fill: LID, stroke: INK, 'stroke-width': 3.4 }, eye);
}
path('browF', { fill: INK }, G.head);
path('browN', { fill: INK }, G.head);
path('noseShade', { fill: skinShade }, G.head);
path('nose', line, G.head);
path('mouth', line, G.head);

const put = (name: string, d: string) => { P[name].setAttribute('d', d); };
const fill = (name: string, colour: string) => { P[name].setAttribute('fill', colour); };
const point = (p: Vec3) => `${n1(p[0])} ${n1(-p[1])}`;
/** 0 on the near side, 1 on the far side. */
const depth = (z: number) => clamp(0.5 - z / 24);

let toned = '';
/** Gives the edges the colour of the lamp. */
function tone() {
  const now = `${lamp.warmth.toFixed(2)} ${lamp.level.toFixed(2)}`;
  if (now === toned) return;
  toned = now;
  const { warmth, level } = lamp;
  for (const { lit, dim, colours: [face, bright, shade] } of Object.values(forms)) {
    lit.setAttribute('fill', blend(face, [bright[0] + 6 * warmth, bright[1], bright[2] - 26 * warmth], clamp(level)));
    dim.setAttribute('fill', blend(face, shade, clamp(0.35 + level * 0.65)));
  }
}
function shape(name: string, d: string, lit: number, dim: number) {
  const f = forms[name], moved = (n: number) => `translate(${n1(-lamp.x * n)} ${n1(-lamp.y * n)})`;
  for (const e of [f.clip, f.lit, f.face]) e.setAttribute('d', d);
  f.face.setAttribute('transform', moved(lit));
  f.dim.setAttribute('d', d + 'M-9e3 -9e3H9e3V9e3H-9e3Z');
  f.dim.setAttribute('transform', moved(-dim));
}

// ---------- The parts. Each gives back the outlines that throw a shadow ----------
function drawLeg(i: number) {
  const far = depth(J.hip[i][2]), m = feet[i], ankle = J.ankle[i], widths = [23, 18.5, 13.5];
  const leg = [J.hip[i], J.knee[i], add(ankle, add(J.knee[i], ankle, -1), 0.12)], D = limb(leg, widths);
  put('legink' + i, limb(leg, widths, 2.6, 0.3));
  put('legfill' + i, D);
  fill('legfill' + i, blend(LEG, LEG_SHADE, far));
  put('leglit' + i, limb(leg, widths.map(r => r * 0.17), 0, 0.25, lamp.x * 15, lamp.y * 15));
  fill('leglit' + i, blend(LEG_LIT, LEG, far));
  const h = m.h * RAD, ahead = Math.sin(m.yaw * RAD), across = Math.abs(Math.cos(m.yaw * RAD)) * (ahead < 0 ? -1 : 1);
  const q = (u: number, v: number) => {   // from the ball of the foot: forward, up
    const x = u * Math.cos(h) + (v - 17) * Math.sin(h), y = -u * Math.sin(h) + (v - 17) * Math.cos(h);
    return `${n1(ankle[0] + x * ahead + (u - 8) / 24 * 10 * across)} ${n1(-(ankle[1] + y))}`;
  };
  const shoe = `M${q(-15, 5)}C${q(-16, 14)} ${q(-14, 24)} ${q(-13, 31)}L${q(13, 32)}C${q(13, 23)} ${q(21, 21)} ${q(28, 18)}C${q(36, 15)} ${q(37, 9)} ${q(36, 5)}Z`;
  put('shoe' + i, shoe);
  fill('shoe' + i, blend(SHOE, SHOE_SHADE, far));
  put('sole' + i, `M${q(-15, 6)}L${q(36, 6)}C${q(37, 2)} ${q(35, 0)} ${q(32, 0)}L${q(-12, 0)}C${q(-15, 0)} ${q(-16, 2)} ${q(-15, 6)}Z`);
  return [D, shoe];
}

function drawArm(i: number) {
  const elbow = J.elbow[i], wrist = J.wrist[i], shoulder = J.sh[i], far = depth(shoulder[2] * 0.8), widths = [17, 15, 11.5];
  const arm = [shoulder, elbow, wrist], D = limb(arm, widths);
  put('armink' + i, limb(arm, widths, 2.6, 0.3));
  put('armfill' + i, D);
  fill('armfill' + i, blend(RED, RED_SHADE, far));
  put('armlit' + i, limb(arm, widths.map(r => r * 0.24), 0, 0.2, lamp.x * 10, lamp.y * 10));
  fill('armlit' + i, blend(RED_LIT, RED, far));
  const m = hands[i];
  if (state.behind) [wrist[0], wrist[1]] = m.p;
  const palm = drawHand(i, wrist, blend(SKIN, SKIN_SHADE, far * 0.45));
  const l = Math.hypot(wrist[0] - elbow[0], wrist[1] - elbow[1]) || 1, ux = (wrist[0] - elbow[0]) / l, uy = (wrist[1] - elbow[1]) / l;
  put('cuff' + i, `M${n1(wrist[0] - uy * 10.5)} ${n1(-(wrist[1] + ux * 10.5))}Q${n1(wrist[0] + ux * 5)} ${n1(-(wrist[1] + uy * 5))} ${n1(wrist[0] + uy * 10.5)} ${n1(-(wrist[1] - ux * 10.5))}`);
  return [D, palm];
}
function drawHand(i: number, wrist: Vec3, colour: string) {
  const m = hands[i], c = Math.cos(m.ang * RAD), s = Math.sin(m.ang * RAD), side = clamp(J.s + (i ? 0.9 : -0.9) * (1 - Math.abs(J.s)), -1, 1) || 0.01;
  const at = (x: number, y: number): Vec3 => [wrist[0] + x * c - y * side * s, wrist[1] + x * s + y * side * c, 0], to = (x: number, y: number) => point(at(x, y));   // x along it, y towards the thumb
  const palm = [at(3, 0), at(12, 1), at(17, -1)], widths = [9, 11.5, 11], D = limb(palm, widths);
  put('palmInk' + i, limb(palm, widths, 2));
  put('palm' + i, D);
  fill('palm' + i, colour);
  for (let n = 0; n < 4; n++) {
    const u = n - 1.5, fold = n ? m.fold : 0, tap = m.tap?.[n] ?? 0, curl = clamp(m.curl * (n ? 1 : 1 - m.fold) + Math.max(0, tap));   // a tap below 0 lifts the finger
    const long = [21, 24, 22, 17][n] * (1 - 0.62 * curl) * (n ? 1 : 1 + m.fold * clamp(m.curl * 3 - 2.2) * 0.7);
    const x = mix(20 - Math.abs(u) * 1.5, 19 - 7.6 * (n - 1), fold), y = mix(-u * 6.2, -6, fold);
    const way = mix(-u * 0.12, -1.62, fold) + tap * (tap < 0 ? 0.9 : 0), bow = curl * -0.5 * (1 - fold);
    const mx = x + Math.cos(way) * long * 0.55, my = y + Math.sin(way) * long * 0.55;
    const finger = `M${to(x, y)}Q${to(mx, my)} ${to(mx + Math.cos(way + bow) * long * 0.45, my + Math.sin(way + bow) * long * 0.45)}`;
    put(`fingerInk${i}${n}`, finger);
    put(`finger${i}${n}`, finger);
    P[`finger${i}${n}`].setAttribute('stroke', colour);
  }
  const way = mix(0.75, 1.62, m.thumb), long = mix(15, 22, m.thumb);
  const thumb = `M${to(8, 6)}Q${to(8 + Math.cos(way + 0.3) * long * 0.6, 6 + Math.sin(way + 0.3) * long * 0.6)} ${to(9 + Math.cos(way) * long, 6 + Math.sin(way) * long)}`;
  put('thumbInk' + i, thumb);
  put('thumb' + i, thumb);
  P['thumb' + i].setAttribute('stroke', colour);
  return D;
}

function drawTrunk() {
  const { f, up, s } = J, open = Math.abs(f[2]) ** 1.5;
  const edge = (q: number) => TRUNK.map(([v, back, front, wide]): [number, number] => {
    const c = add(add(J.P, up, v), f, -S.bend.v * (v < 34 ? v / 34 : Math.max(0, 1 - (v - 34) / 50)));
    const w = mix(mix(back, front, 0.5 + 0.5 * q * s), wide, open) * q;
    return [c[0] + up[1] * w, -(c[1] - up[0] * w)];
  });
  const D = blob([...edge(-1), ...edge(1).reverse()]);
  put('trunkInk', D);
  shape('trunk', D, 5, 13);
  const c = add(J.P, up, 84 + state.breath), w = mix(17, 21, open);
  const at = (u: number, v: number) => `${n1(c[0] + up[1] * u + up[0] * v)} ${n1(-(c[1] - up[0] * u + up[1] * v))}`;
  put('collar', `M${at(-w, 4)}C${at(-w, 14)} ${at(w, 14)} ${at(w, 4)}C${at(w, -9)} ${at(-w, -9)} ${at(-w, 4)}Z`);
  put('neck', limb([add(J.neck, up, -8), J.head(mix(125, 143, J.hk), 140)], [15, 16]));
  return D;
}

/** A part of the head between its two drawings, turned round a point of its own if asked. */
function part(name: Part, dx = 0, dy = 0, turned = 0, cx = 0, cy = 0) {
  const { commands, side, front } = headPart[name], c = Math.cos(turned), s = Math.sin(turned);
  let d = '', at = 0;
  for (const command of commands) {
    d += command;
    for (let n = command === 'C' ? 3 : command === 'Z' ? 0 : 1; n--; at += 2) {
      let x = mix(front[at], side[at], J.hk), y = mix(front[at + 1], side[at + 1], J.hk);
      if (turned) [x, y] = [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
      d += point(J.head(x + dx, y + dy)) + ' ';
    }
  }
  return d;
}
function drawEye(side: 'F' | 'N', x: number, y: number, r: number, lid: number, reaches: number, dy: number) {
  const { hs } = J, d = part(`eye${side}`, 0, dy);
  put('eyeClip' + side, d);
  put('white' + side, d);
  const g = x + clamp(S.ex.v * hs, -1.2, 1.2) * reaches, down = dy + S.ey.v * 4.5;
  const dot = (name: string, at: Vec3, size: number) => {
    for (const [key, value] of [['cx', n1(at[0])], ['cy', n1(-at[1])], ['r', String(size)]]) P[name + side].setAttribute(key, value);
  };
  dot('pupil', J.head(g, y + 2 + down), r);
  dot('glint', J.head(g + lamp.x * 3 * hs, y + down + lamp.y * 2.4), r * 0.27);
  const edge = (u: number, v: number) => point(J.head(x + u, y + v + dy)), low = lid - 1.5;
  put('lid' + side, `M${edge(-24, -40)}L${edge(-24, low + 1)}Q${edge(0, low - 4)} ${edge(24, low + 1)}L${edge(24, -40)}Z`);
}
function drawHead() {
  const { hk, hs } = J, dy = -S.hp.v * 6, bx = bun.x * hs, by = -bun.y, flat = S.squash.v, knot = part('bun', bx, by), face = part('face'), hair = part('hair');
  shape('bun', knot, 5, 9);
  put('coil', part('coil', bx * 1.1, by * 1.1));
  if (Math.abs(flat) > 0.01) {
    const b = J.head(mix(125, 165, hk), mix(14, 46, hk));
    topknot.setAttribute('transform', `translate(${point(b)}) scale(${(1 + flat * 0.5).toFixed(3)} ${(1 - flat).toFixed(3)}) translate(${n1(-b[0])} ${n1(b[1])})`);
  } else topknot.removeAttribute('transform');
  shape('face', face, 3, 9);
  shape('hair', hair, 6, 9);
  for (const name of ['earF', 'strands', 'tie', 'ear', 'earLine'] as const) put(name, part(name));
  drawEye('F', mix(101, 82.5, hk), mix(100, 99, hk), mix(7.3, 6.5, hk), S.lidF.v, mix(8, 6, hk), dy);
  drawEye('N', mix(149, 125, hk), 100, mix(7.3, 7.5, hk), S.lidN.v, mix(8, 10, hk), dy);
  // One brow up and a crooked mouth belong to a side: seen from the front both sides are alike.
  const sided = Math.min(1, hk * 1.6), both = (S.brN.v + S.brF.v) / 2, frown = S.frown.v * RAD * 9;
  put('browF', part('browF', 0, dy - mix(both, S.brF.v, sided) * 8, frown, mix(98, 82, hk), 82));
  put('browN', part('browN', 0, dy - mix(both, S.brN.v, sided) * 8, -frown, mix(152, 127, hk), 78));
  put('noseShade', part('noseShade', 0, dy * 1.3));
  P.noseShade.setAttribute('opacity', clamp(0.35 + lamp.x * hs * -1.2 * hk).toFixed(2));
  put('nose', part('nose', 0, dy * 1.3));
  const w = mix(15, 14, hk), m = S.mouth.v, corner = S.smirk.v * sided;
  const at = (x: number, y: number) => point(J.head(mix(125, 97, hk) + x, mix(146, 141.5, hk) + dy + y));
  put('mouth', `M${at(-w, -m * 3.4)}C${at(-w * 0.4, m * 3.2)} ${at(w * 0.4, m * 3.2)} ${at(w, -m * 3.4 - corner * 6)}`);
  return [knot, face, hair];
}

// ---------- What is in front of what ----------
let order = '';
function sortParts() {
  const over = [0, 1].map(i => (J.elbow[i][2] + J.wrist[i][2]) / 2 > -7);
  const farLeg = J.hip[0][2] < J.hip[1][2] ? 0 : 1, farArm = J.sh[0][2] < J.sh[1][2] ? 0 : 1, nearArm = 1 - farArm, { seated } = state;
  const far = 'arm' + farArm, close = 'arm' + nearArm, top = hands[farArm].top;
  const names = [
    ...!seated && !over[farArm] ? [far] : [], 'leg' + farLeg, 'leg' + (1 - farLeg), ...seated && !over[farArm] ? [far] : [], ...over[nearArm] ? [] : [close],
    'neck', 'trunk', ...over[farArm] && !top ? [far] : [], 'head', ...over[farArm] && top ? [far] : [], ...over[nearArm] ? [close] : [],
  ];
  if (order === names.join()) return;
  order = names.join();
  figure.append(...names.map(name => G[name]));
}
/** Behind the letters while Manbun is still coming up; the hands are already over the edge. */
function sortLayers() {
  const { behind } = state, home = behind ? behindLetters : frontGroup;
  if (figure.parentNode !== home) home.append(figure);
  hands.forEach((m, i) => {
    const g = G['hand' + i], arm = G['arm' + i], fold = mix(-1, 1, glide(clamp((m.rise - 0.55) / 0.45))) || 0.01;
    const place = behind ? fold < 0 ? behindLetters : frontGroup : arm;
    if (g.parentNode !== place) place.insertBefore(g, place === arm ? P['cuff' + i] : null);
    if (behind) g.setAttribute('transform', `matrix(1 0 0 ${fold.toFixed(3)} 0 ${n1(-m.edge * (1 - fold) + 68 * (1 - glide(Math.min(1, m.rise / 0.6))))})`);
    else g.removeAttribute('transform');
  });
}

export function draw() {
  tone();
  const outlines = [...[0, 1].flatMap(i => [...drawLeg(i), ...drawArm(i)]), drawTrunk(), ...drawHead()];
  sortParts();
  sortLayers();
  const away = { x: -lamp.x, y: -lamp.y };
  outlines.forEach((d, i) => { (shadow.children[i] ?? svg('path', {}, shadow)).setAttribute('d', state.behind ? '' : d); });
  shadow.setAttribute('transform', `translate(${n1(away.x * 17)} ${n1(away.y * 17)})`);
  shadow.setAttribute('opacity', (0.3 * lamp.level * S.shade.v).toFixed(2));
  drawLetters();
  drawSheets(away);
}
