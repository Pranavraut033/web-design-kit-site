// The sand itself: every grain is a thing with a place, a size and a colour. No drawing here, so it can be tested without a browser.
// Lengths in millimetres, time in seconds. A grain is either lying in a stack on one cell of the tray, or in the air.

// ---------- numbers to tune ----------
export const STEP = 1 / 120;                     // fixed step
export const CELL = 0.7;                         // one stack of grains for every 0.7 mm
const G = 9810;                                  // mm/s2
const SIZE = 0.64, SPREAD = 0.3;                // middle grain size, and how unequal they are
const PACK = 0.6;                                // share of a heap that is stone, the rest is air
const SLIP = Math.tan(41 * Math.PI / 180);       // a single step steeper than this lets a grain go. Steps are uneven, so a whole heap comes to lie at about 32 degrees
const RUB_TRAY = 0.5, RUB_SAND = 1.3, BOUNCE = 0.2; // dry friction on the tray and on other grains; what is left of a fall after it hits
const TIP_FLAT = 4.6, TIP_ROUND = 6;             // a fingertip: flat where it presses, round further out
const PUSH = 0.25;                               // how much of a shove goes the way of the hand, and not simply away from the finger
const LEFT_BEHIND = 0.05;                      // share of the lowest grains that slip through under the finger
const THROW_FROM = 260;                          // a hand slower than this throws nothing, mm/s
const EDGE = 0.35;                               // no grain's middle comes closer to the rim
const HAND_MAX = 2200;
const MOUND = Math.tan(17 * Math.PI / 180);       // sand on the move in front of the finger lies flatter than sand at rest
const FULL_MM = 7, FULL_SLIP = 0.12;            // the rim is 8 mm high: sand that stands higher than this runs flat, so a corner fills up and never stands above the rim
const HOLD_ON = 0.93;                            // the last grain on a cell that will be sand again mostly waits until another has come, or the new picture would first show as a hole
const LAG_S = 0.05;                              // the sand follows the hand piece by piece; further behind than this, it catches up
const KNOCK_MM = 70, KNOCK_FAR = 0.4, KNOCK_UP = 420, KNOCK_SIDE = 90, KNOCK_OUT = 14; // a tap: how wide its strongest part is, how much of it reaches the whole tray, speeds up, to any side and outwards
const HOP_MM = [1, 5.5], HOP_S = [0.022, 0.052], WAIT_S = 0.1; // the trembling tray: length and time of one hop, longest rest between two
const FRONT_S = 3.4, RAGGED_S = 0.9;               // the trembling takes hold of the sand from one side to the other in this time, and not evenly
const SHAKE_MAX_S = 20, ENOUGH = 0.0006;           // the tray stops when all but this share are home; the last few stay as strays

export const KIN = [0, 0, 1, 1, 1, 2, 2, 0, 2];     // which sands stand in for each other lower down: 0 dark, 1 warm, 2 pale. In the order of the box in picture.js

export function random(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function makeSand(w, d, count) {
  const rnd = random(5), nx = Math.round(w / CELL), nz = Math.round(d / CELL), cells = nx * nz; w = nx * CELL; d = nz * CELL; // whole cells up to the rim: one that no grain can reach would draw the sand to it for ever
  const F = () => new Float32Array(count), I = () => new Int32Array(count).fill(-1);
  // one journey per grain: from, to, when, how long, how high above the straight line, slowing down or not, turning from and to
  const x0 = F(), y0 = F(), z0 = F(), t0 = F(), x1 = F(), y1 = F(), z1 = F(), dur = F(), lift = F(), ease = F(), a0 = F(), a1 = F();
  const size = F(), thick = F(), colour = new Uint8Array(count), cellOf = I(), below = I(), home = I(), layer = new Uint8Array(count), hx = F(), hz = F(), vy = F(), kind = new Uint8Array(count); // kind 0 lying, 1 thrown, 2 hopping, 3 waiting to hop
  const top = new Int32Array(cells).fill(-1), height = new Float32Array(cells);
  for (let i = 0; i < count; i++) {
    const g = Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2832 * rnd());
    size[i] = Math.min(1.5, Math.max(0.28, SIZE * Math.exp(SPREAD * g))); thick[i] = Math.min(0.42 * size[i] ** 3 / (CELL * CELL * PACK), 0.75 * size[i]);
    a0[i] = a1[i] = (rnd() - 0.5) * 0.7;
  }
  let tick = 0, now = 0, end = 0, air = 0, walkers = 0, kick = -1, kickHard = 0, shaking = false, shakeFrom = 0, slot = null, work = null, strokes = 0;
  const changed = new Int32Array(count), isChanged = new Uint8Array(count); let changes = 0;
  const RING = 1024, ring = Array.from({ length: RING }, () => []), due = new Int32Array(count);  // who has something coming, and when; an entry whose time was changed since is passed over
  const wanted = new Uint8Array(cells), loose = new Int32Array(cells), isLoose = new Uint8Array(cells); let looseFrom = 0, looseMany = 0;

  const cellAt = (x, z) => Math.min(nx - 1, Math.max(0, x / CELL | 0)) + nx * Math.min(nz - 1, Math.max(0, z / CELL | 0));
  const off = (over) => EDGE + rnd() * Math.min(16, over * 0.4);  // the rim throws a little back, never twice the same
  const inX = (x) => (x < EDGE ? off(EDGE - x) : x > w - EDGE ? w - off(x - w + EDGE) : x), inZ = (z) => (z < EDGE ? off(EDGE - z) : z > d - EDGE ? d - off(z - d + EDGE) : z);
  const later = (i, s) => { due[i] = tick + Math.max(1, Math.min(RING - 1, Math.ceil(s / STEP))); ring[due[i] % RING].push(i); };
  const note = (i) => { if (!isChanged[i]) { isChanged[i] = 1; changed[changes++] = i; } };
  const loosen = (c) => { if (!isLoose[c]) { isLoose[c] = 1; loose[(looseFrom + looseMany++) % cells] = c; } };
  const at = [0, 0, 0];
  function where(i, t = now) {
    let u = dur[i] > 0 ? (t - t0[i]) / dur[i] : 1; u = u < 0 ? 0 : u > 1 ? 1 : u; const s = ease[i] ? 1 - (1 - u) * (1 - u) : u;
    at[0] = x0[i] + (x1[i] - x0[i]) * s; at[1] = y0[i] + (y1[i] - y0[i]) * s + 4 * lift[i] * u * (1 - u); at[2] = z0[i] + (z1[i] - z0[i]) * s; return at;
  }
  function go(i, x, y, z, s, up, slow, turn) {
    where(i); const u = dur[i] > 0 ? Math.min(1, Math.max(0, (now - t0[i]) / dur[i])) : 1; a0[i] += (a1[i] - a0[i]) * u;
    x0[i] = at[0]; y0[i] = at[1]; z0[i] = at[2]; t0[i] = now; x1[i] = x; y1[i] = y; z1[i] = z; dur[i] = s; lift[i] = up; ease[i] = slow;
    if (turn) a1[i] = Math.round((a0[i] + turn) / Math.PI) * Math.PI + (rnd() - 0.5) * 0.7; // it comes to lie on one of its two broad sides
    if (now + s > end) end = now + s; note(i);
  }
  const pile = new Int32Array(4096);
  function restack(c) { // everything in this stack sinks or rises to where it now lies
    let n = 0, y = 0; for (let i = top[c]; i >= 0 && n < 4096; i = below[i]) pile[n++] = i;
    while (n--) { const i = pile[n], to = y + 0.4 * size[i]; if (Math.abs(to - y1[i]) > 0.01) { const left = t0[i] + dur[i] - now; go(i, x1[i], to, z1[i], Math.max(0.045, left), 0, 1, 0); } y += thick[i]; }
    height[c] = y;
  }
  function lay(i, x, z, s, slow, turn) { // onto the stack; at home below those that belong above it
    const c = cellAt(x, z), mine = c === home[i] && shaking; let up = -1, j = top[c];
    if (mine) while (j >= 0 && (home[j] !== c || layer[j] > layer[i])) { up = j; j = below[j]; }
    below[i] = j; if (up < 0) top[c] = i; else below[up] = i; cellOf[i] = c; kind[i] = 0;
    let y = 0; for (; j >= 0; j = below[j]) y += thick[j];
    go(i, x, y + 0.4 * size[i], z, s, 0, slow, turn); height[c] += thick[i]; if (up >= 0) restack(c); if (!shaking || height[c] > 6) loosen(c);
    if (shaking && !mine) { kind[i] = 3; later(i, rest()); } else if (mine) walkers--;
  }
  const RINGS = []; for (const [a, b] of [[3, 0], [0, 3], [-3, 0], [0, -3], [2, 2], [2, -2], [-2, 2], [-2, -2], [3, 1], [3, -1], [-3, 1], [-3, -1], [1, 3], [1, -3], [-1, 3], [-1, -3], [1, 0], [-1, 0], [0, 1], [0, -1]]) RINGS.push(a, b, Math.hypot(a, b) * CELL);
  function take(i) { // out of its stack, from the top or from the middle
    const c = cellOf[i]; if (c < 0) return; let j = top[c];
    if (j === i) { top[c] = below[i]; height[c] = top[c] < 0 ? 0 : height[c] - thick[i]; } else { while (below[j] !== i) j = below[j]; below[j] = below[i]; restack(c); }
    cellOf[i] = -1; below[i] = -1; if (shaking && home[i] === c && kind[i] === 0) walkers++;
    if (shaking) { const t = top[c]; if (t >= 0 && kind[t] === 3) later(t, rest()); return; } // the next one is free to go. A trembling heap is fluid: slopes are looked at again when the tray is still
    const cx = c % nx, cz = c / nx | 0; for (let k = 0; k < 48; k += 3) { const X = cx + RINGS[k], Z = cz + RINGS[k + 1]; if (X >= 0 && Z >= 0 && X < nx && Z < nz) loosen(X + Z * nx); }
  }
  function fly(i, vx, up, vz, as) {
    take(i); where(i); const x = at[0], y = at[1], z = at[2]; let T = 2 * up / G, X = x, Z = z;
    for (let k = 0; k < 2; k++) { X = inX(x + vx * T); Z = inZ(z + vz * T); const drop = y - height[cellAt(X, Z)] - 0.4 * size[i]; T = STEP * Math.min(48, Math.ceil((up + Math.sqrt(Math.max(0, up * up + 2 * G * drop))) / G / STEP + 1e-6)); } // whole steps, or it would come down behind a quick finger
    X = inX(x + vx * T); Z = inZ(z + vz * T); go(i, X, height[cellAt(X, Z)] + 0.4 * size[i], Z, T, G * T * T / 8, 0, Math.PI * (1 + Math.floor(rnd() * 2)) * (rnd() < 0.5 ? -1 : 1)); vy[i] = up; kind[i] = as; air++; due[i] = tick + Math.round(T / STEP); ring[due[i] % RING].push(i);
  }
  function land(i) {
    air--; const was = kind[i], T = dur[i], vx = (x1[i] - x0[i]) / T, vz = (z1[i] - z0[i]) / T, v = Math.hypot(vx, vz), c = cellAt(x1[i], z1[i]);
    if (was === 2) return lay(i, x1[i], z1[i], 0.03, 1, 0);
    if (v < KNOCK_SIDE * 1.2 && !hand.down) { // a grain that comes down gently rolls into the hole beside it
      let X = x1[i], Z = z1[i], low = height[c] - 0.3; const a = rnd() * 6.283; for (let k = 0; k < 4; k++) { const qx = inX(x1[i] + CELL * 1.1 * Math.cos(a + k * 1.571)), qz = inZ(z1[i] + CELL * 1.1 * Math.sin(a + k * 1.571)), h = height[cellAt(qx, qz)]; if (h < low) { low = h; X = qx; Z = qz; } }
      return lay(i, X, Z, 0.04, 1, 0);
    }
    const soft = height[c] > 0.7, keep = soft ? 0.3 : 0.62;
    if (!soft && vy[i] * BOUNCE > 45) return fly(i, vx * keep, vy[i] * BOUNCE, vz * keep, 1);
    const s = v * keep, rub = (soft ? RUB_SAND : RUB_TRAY) * G; let far = s * s / (2 * rub); const ux = vx / v, uz = vz / v;
    for (let q = CELL; q < far; q += CELL) if (height[cellAt(inX(x1[i] + ux * q), inZ(z1[i] + uz * q))] > height[c] + 0.9) { far = q - CELL; break; } // it runs into a bank and stays there
    lay(i, inX(x1[i] + ux * far), inZ(z1[i] + uz * far), Math.max(0.03, s / rub), 1, far > 0.5 ? Math.PI * Math.min(3, Math.ceil(far / 2.5)) : 0);
  }
  function run() { // too steep: the uppermost grain goes down
    let many = Math.min(looseMany * 4, 9000); // a stack that is still too steep comes round again in the same step
    while (many-- > 0 && looseMany) {
      const c = loose[looseFrom]; looseFrom = (looseFrom + 1) % cells; looseMany--; isLoose[c] = 0; const i = top[c]; if (i < 0 || height[c] < 1.2) continue;
      if (shaking && home[i] === c) continue;
      const cx = c % nx, cz = c / nx | 0, turn = (rnd() * 16 | 0) * 3; let best = height[c] > FULL_MM ? FULL_SLIP : SLIP, k0 = -1;
      for (let n = 0; n < 60; n += 3) { const k = n < 48 ? (n + turn) % 48 : n, X = cx + RINGS[k], Z = cz + RINGS[k + 1]; if (X < 0 || Z < 0 || X >= nx || Z >= nz) continue;
        const s = (height[c] - height[X + Z * nx]) / RINGS[k + 2] * (n < 48 ? 1 : 0.3); if (s > best) { best = s; k0 = k; } }
      if (k0 < 0) continue;
      const l = RINGS[k0 + 2] / CELL, far = CELL * (k0 < 48 ? 1 + rnd() * 1.6 : 1), side = (rnd() - 0.5) * 1.1; let X = inX((cx + 0.5 + (rnd() - 0.5) * 0.9) * CELL + RINGS[k0] / l * far - RINGS[k0 + 1] / l * side), Z = inZ((cz + 0.5 + (rnd() - 0.5) * 0.9) * CELL + RINGS[k0 + 1] / l * far + RINGS[k0] / l * side);
      if (cellAt(X, Z) === c) { X = Math.min(w - 0.1, (cx + RINGS[k0] + 0.5) * CELL); Z = Math.min(d - 0.1, (cz + RINGS[k0 + 1] + 0.5) * CELL); } // against the rim there may be only one way
      take(i); lay(i, X, Z, Math.sqrt(2 * far / (G * 0.18)) + 0.02, 0, rnd() < 0.5 ? Math.PI : 0); loosen(c);
    }
  }

  // ---------- the hand ----------
  // The path of the hand is kept with its times and walked piece by piece, one piece for each step. So a stroke comes out alike however seldom the events arrive.
  const hand = { x: w * 0.15, z: d * 0.8, down: false, v: 0 }, path = [];
  const press = (x, z) => path.push({ x, z, s: 0, touch: true }), follow = (x, z, s) => path.push({ x, z, s: Math.max(0.001, Math.min(LAG_S, s)) }), release = () => { if (hand.down || path.length) path.push({ s: 0, lift: true }); };
  function walkHand() {
    let left = STEP, late = 0; for (const p of path) late += p.s; if (late > LAG_S) left *= late / LAG_S;
    if (!path.length) { if (hand.down && (air || looseMany)) plough(hand.x, hand.z, 0, 0, 0); return; } // what runs in under a finger that rests is pushed out again
    while (path.length) {
      const p = path[0]; if (p.lift) { hand.down = false; path.shift(); continue; }
      if (p.touch) { strokes++; hand.x = p.x; hand.z = p.z; hand.v = 0; hand.down = true; plough(p.x, p.z, 0, 0, 0); path.shift(); continue; }
      if (left <= 0) break; const dx = p.x - hand.x, dz = p.z - hand.z, l = Math.hypot(dx, dz); if (!p.met) { p.met = true; hand.v += (l / p.s - hand.v) * (hand.v ? 0.5 : 1); }
      const part = Math.min(1, left / p.s), n = Math.ceil(l * part / CELL), x = hand.x, z = hand.z, v = Math.min(HAND_MAX, hand.v);
      for (let k = 1; k <= n; k++) plough(x + dx * part * k / n, z + dz * part * k / n, dx / l, dz / l, v);
      hand.x = x + dx * part; hand.z = z + dz * part; left -= p.s; if (part < 1) { p.s *= 1 - part; break; } path.shift();
    }
  }
  const under = (r) => (r < TIP_FLAT ? 0 : (r - TIP_FLAT) ** 2 / (2 * TIP_ROUND)); // how high the finger is above the tray, this far from its middle
  const spotAt = [0, 0];
  function shove(x, z, px, pz, dx, dz) { // out from under the finger, then down the slope of what lies there already, until it holds
    let X = x + px, Z = z + pz, k = 0;
    for (; k < 40; k++) { X += dx * CELL; Z += dz * CELL; if (X < EDGE || Z < EDGE || X > w - EDGE || Z > d - EDGE) { const s = rnd() < 0.5 ? 1 : -1, t = dx; dx = -dz * s; dz = t * s; X = inX(X); Z = inZ(Z); } // at the rim it slips out sideways
      const r = Math.hypot(X - x, Z - z); if (height[cellAt(X, Z)] + 0.2 <= under(r)) break; }
    for (k = 0; k < 40; k++) { const l = Math.hypot(X - x, Z - z) || 1, ox = (X - x) / l, oz = (Z - z) / l, D = CELL * (1.4 + rnd()), h = height[cellAt(X, Z)]; let best = MOUND * D, bx = 0, bz = 0;
      for (let n = -2; n <= 2; n++) { const a = n * 0.7 + (rnd() - 0.5) * 0.6, C = Math.cos(a), S = Math.sin(a), qx = X + (ox * C - oz * S) * D, qz = Z + (oz * C + ox * S) * D; if (qx < EDGE || qz < EDGE || qx > w - EDGE || qz > d - EDGE) continue; const fall = h - height[cellAt(qx, qz)]; if (fall > best) { best = fall; bx = qx; bz = qz; } }
      if (!bx) break; X = bx; Z = bz; }
    spotAt[0] = X; spotAt[1] = Z;
  }
  function plough(x, z, mx, mz, v) {
    const R = 11, fx = Math.max(0, (x - R) / CELL | 0), tx = Math.min(nx - 1, (x + R) / CELL | 0), fz = Math.max(0, (z - R) / CELL | 0), tz = Math.min(nz - 1, (z + R) / CELL | 0), swift = Math.min(0.4, Math.max(0, (v - THROW_FROM) / 1500));
    for (let cz = fz; cz <= tz; cz++) for (let cx = fx; cx <= tx; cx++) {
      const c = cx + cz * nx; if (top[c] < 0) continue; let ex = (cx + 0.5) * CELL - x, ez = (cz + 0.5) * CELL - z; const r = Math.hypot(ex, ez); if (r > R) continue;
      const room = under(r); if (r > 0.01) { ex /= r; ez /= r; } else { ex = mx || 1; ez = mz; }
      for (let guard = 0; guard < 40; guard++) {
        const i = top[c]; if (i < 0 || height[c] - 0.45 * thick[i] <= room) break;
        if (below[i] < 0 && ((i * 7919 + strokes * 104729) % 997) / 997 < LEFT_BEHIND) break; // the same grains for the whole stroke, or each would be caught in the end
        let dx = ex + mx * PUSH + (rnd() - 0.5) * 0.5, dz = ez + mz * PUSH + (rnd() - 0.5) * 0.5; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        if (swift && rnd() < swift && ex * mx + ez * mz > 0.1) { const s = v * (1.05 + 0.45 * rnd()), side = v * ((ez * mx - ex * mz) * 0.6 + (rnd() - 0.5) * 0.7); fly(i, mx * s - mz * side, Math.min(420, v * (0.06 + 0.3 * rnd() * rnd())), mz * s + mx * side, 1); continue; } // always ahead of the finger, never back into the lane it has cleared
        shove(x, z, ex * r, ez * r, dx, dz); const X = spotAt[0], Z = spotAt[1], far = Math.hypot(X - x - ex * r, Z - z - ez * r); if (cellAt(X, Z) === c) break;
        take(i); lay(i, X, Z, Math.max(0.025, Math.min(0.14, far / Math.max(80, v * 1.2))), 0, rnd() < 0.6 ? Math.PI : 0);
      }
    }
  }
  function knock(x, z, hard = 1) { // a rap on the tray: the whole plate jumps, most where it was hit, and throws up what lies on it. Hardly anything goes outwards, or a few taps would bare the slate
    kick = now; kickHard = hard; end = Math.max(end, now + 0.3); const jump = [];
    for (let c = 0; c < cells; c++) { if (top[c] < 0) continue; const ex = (c % nx + 0.5) * CELL - x, ez = ((c / nx | 0) + 0.5) * CELL - z, r = Math.hypot(ex, ez), f = hard * (KNOCK_FAR + (1 - KNOCK_FAR) * Math.exp(-((r / KNOCK_MM) ** 2)));
      let deep = 0; for (let i = top[c]; i >= 0; i = below[i], deep++) if (rnd() < f * 0.85 * 0.7 ** deep) jump.push(i, f * 0.9 ** deep, ex / (r + 15), ez / (r + 15)); }
    for (let k = 0; k < jump.length; k += 4) { const i = jump[k], f = jump[k + 1], a = rnd() * 6.283, side = KNOCK_SIDE * f * Math.sqrt(rnd()); if (cellOf[i] >= 0) fly(i, jump[k + 2] * KNOCK_OUT + Math.cos(a) * side, KNOCK_UP * f * (0.2 + 0.8 * rnd()), jump[k + 3] * KNOCK_OUT + Math.sin(a) * side, 1); }
  }

  // ---------- pictures ----------
  // Grains of one colour are as good as each other, so each place is filled from close by: first inside the same cell, then in squares twice as large, and so on.
  // The two uppermost layers choose first. Those below only ask for dark, warm or pale: a finger will bring them up, but which brown lies there nobody can tell.
  function* match(s) { // one level at a time, so that no single picture has to wait for all of it
    const next = new Int32Array(count), many = 32; let grains = Int32Array.from({ length: count }, (_, i) => i);
    for (const deep of [0, 1]) {
      let places = Int32Array.from({ length: count }, (_, p) => p).filter((p) => (s.deep ? s.deep[p] : 0) === deep);
      for (let level = 0; places.length && level < 13; level++) {
        const q = CELL * 2 ** level, shift = level && level < 12, ox = shift ? rnd() * q : 0, oz = shift ? rnd() * q : 0, /* the last square holds the whole tray: with a shift its edge could cross the tray, and grains on either side would keep their old places */ wide = Math.ceil(w / q) + 1, head = new Int32Array(wide * (Math.ceil(d / q) + 1) * many).fill(-1), key = (x, z, k) => (((x + ox) / q | 0) + wide * ((z + oz) / q | 0)) * many + (deep ? KIN[k] : k);
        for (const i of grains) { const k = key(x1[i], z1[i], colour[i]); next[i] = head[k]; head[k] = i; }
        const open = []; for (const p of places) { const k = key(s.x[p], s.z[p], s.colour[p]), i = head[k]; if (i < 0) { open.push(p); continue; } head[k] = next[i]; next[i] = -2; home[i] = cellAt(s.x[p], s.z[p]); layer[i] = s.layer[p]; hx[i] = s.x[p]; hz[i] = s.z[p]; }
        grains = grains.filter((i) => next[i] !== -2); places = open; yield;
      }
    }
  }
  function put(s) { // straight to the finished picture, nothing seen on the way
    slot = s; work = null; path.length = 0; hand.down = false; kick = -1; for (const _ of match(s)); top.fill(-1); height.fill(0); for (const r of ring) r.length = 0; isLoose.fill(0); looseMany = 0; air = walkers = 0; shaking = false; kind.fill(0);
    const order = Int32Array.from({ length: count }, (_, i) => i).sort((a, b) => layer[a] - layer[b]);
    for (const i of order) { const c = home[i]; below[i] = top[c]; top[c] = i; cellOf[i] = c; x0[i] = x1[i] = hx[i]; z0[i] = z1[i] = hz[i]; y0[i] = y1[i] = height[c] + 0.4 * size[i]; a0[i] = a1[i]; t0[i] = now; dur[i] = 0; lift[i] = 0; height[c] += thick[i]; note(i); }
    end = now;
  }
  function settle(s) { // a drawn picture is never quite stable: let it slip once and take what is left as the picture
    put(s); calm(); while (looseMany) { step(); } const o = { x: x1.slice(), z: z1.slice(), colour: colour.slice(), layer: new Uint8Array(count), deep: new Uint8Array(count) };
    for (let c = 0; c < cells; c++) { let n = 0, from = 0; for (let i = top[c]; i >= 0; i = below[i]) n++; for (let i = top[c]; i >= 0; i = below[i]) { o.layer[i] = --n; o.deep[i] = +(from++ > 1); } } return o;
  }
  function walk(s = slot) { // the tray begins to tremble, and every grain that is not at home sets off
    slot = s; shaking = true; shakeFrom = now; walkers = count; work = match(s);
  }
  const rest = () => rnd() * WAIT_S * (now - shakeFrom > FRONT_S + 1.5 ? 0.4 : 1); // once all of it is loose, stragglers rest less
  const wave = [rnd() * 6, rnd() * 6, rnd() * 6]; // the front is ragged: some patches hold out longer
  function setsOff(x, z) {
    const far = Math.hypot(Math.max(hand.x, w - hand.x), Math.max(hand.z, d - hand.z)), lump = Math.sin(x / 17 + wave[0] + 1.7 * Math.sin(z / 23)) + Math.sin(z / 13 + wave[1] + 1.3 * Math.sin(x / 19 + wave[2]));
    return 0.05 + Math.max(0, FRONT_S * Math.hypot(x - hand.x, z - hand.z) / far + RAGGED_S * 0.5 * lump);
  }
  function setOff() {
    walkers = 0; wanted.fill(0); for (let i = 0; i < count; i++) wanted[home[i]] = 1;
    for (let i = 0; i < count; i++) if (kind[i] !== 1 && kind[i] !== 2) { if (cellOf[i] === home[i]) kind[i] = 0; else { walkers++; kind[i] = 3; later(i, setsOff(x1[i], z1[i]) + rnd() * rnd() * 0.8); } } else walkers++;
    for (let c = 0; c < cells; c++) { // those that stay sort themselves inside their stack
      let n = 0; for (let i = top[c]; i >= 0; i = below[i]) pile[n++] = i; if (n < 2) continue; const p = pile.subarray(0, n), rank = (i) => (home[i] === c ? layer[i] : 255); let sorted = true; for (let k = 1; k < n; k++) if (rank(p[k]) > rank(p[k - 1])) sorted = false;
      if (sorted) continue; const o = Array.from(p).sort((a, b) => rank(b) - rank(a)); top[c] = o[0]; for (let k = 0; k < n; k++) below[o[k]] = k + 1 < n ? o[k + 1] : -1; restack(c);
    }
  }
  function hop(i) {
    const c = cellOf[i]; if (top[c] !== i && rnd() < (kind[top[c]] === 3 ? 0.75 : 0.5)) { later(i, 0.02 + 1.2 * rest()); return; } // under others: its turn comes when they are gone, or it works its way out from under grains that stay
    if (wanted[c] && top[c] === i && below[i] < 0 && now - shakeFrom < SHAKE_MAX_S * 0.6 && rnd() < HOLD_ON) { later(i, 0.02 + rest()); return; }
    where(i); const dx = hx[i] - at[0], dz = hz[i] - at[2], far = Math.hypot(dx, dz); let l = HOP_MM[0] + (HOP_MM[1] - HOP_MM[0]) * rnd() ** 1.5, a = Math.atan2(dz, dx), T = HOP_S[0] + (HOP_S[1] - HOP_S[0]) * rnd();
    if (l >= far) l = far; else a += (rnd() + rnd() + rnd() - 1.5) * 1.5; // it does not know the way exactly
    const x = at[0], z = at[2]; take(i); const X = l === far ? hx[i] : inX(x + Math.cos(a) * l), Z = l === far ? hz[i] : inZ(z + Math.sin(a) * l);
    go(i, X, height[cellAt(X, Z)] + 0.4 * size[i], Z, T, G * T * T / 8, 0, rnd() < 0.5 ? Math.PI * (rnd() < 0.5 ? -1 : 1) : 0); kind[i] = 2; air++; later(i, T);
  }
  function step() {
    tick++; now = tick * STEP; walkHand(); const mine_ = ring[tick % RING]; ring[tick % RING] = [];
    for (const i of mine_) if (due[i] === tick) { if (kind[i] === 1 || kind[i] === 2) land(i); else if (kind[i] === 3) { if (shaking) hop(i); else kind[i] = 0; } }
    run(); if (work) { if (work.next().done) { work = null; setOff(); } } else if (shaking && (walkers <= count * ENOUGH || now - shakeFrom > SHAKE_MAX_S)) calm();
  }
  function calm() { shaking = false; work = null; for (let c = 0; c < cells; c++) if (height[c] > 1.2) loosen(c); }
  const still = () => !path.length && !air && !looseMany && !shaking && now >= end;
  return { nx, nz, w, d, count, x0, y0, z0, t0, x1, y1, z1, dur, lift, ease, a0, a1, size, colour, height, top, below, cellOf, home, kind, hand, changed, isChanged,
    step, still, press, follow, release, knock, place: put, settle, walk, where, calm,
    get now() { return now; }, get kickAge() { return kick < 0 ? 9 : now - kick; }, get kickHard() { return kickHard; }, get air() { return air; }, get walkers() { return walkers; }, get shaking() { return shaking; }, get shakeAge() { return now - shakeFrom; }, get changes() { return changes; }, clean() { for (let k = 0; k < changes; k++) isChanged[changed[k]] = 0; changes = 0; }, get slot() { return slot; } };
}
