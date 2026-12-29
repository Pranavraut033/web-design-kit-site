// Presses the buttons, and Manbun, at random moments for 90 seconds of stepped time, at several sizes, and fails if a standing foot slides,
// a bone changes its length, a joint jumps from one frame to the next, a hand shows anywhere but at its grip during the arrival, the head
// leaves a phone's screen, an ankle folds flat, a body floats, a page asked for is forgotten or judged late, or Manbun is seldom still. node check.mjs (no browser, no server)
import { stage } from './stage.mjs';
const SLIDE = 0.05, BONE = 0.01, JUMP = 20, ANKLE = 64, far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));   // units of the drawing, for one frame of 1/60 s. JUMP: a hand at full speed (480 x 1.9 / 60 = 15) on a moving body
let bad = 0; const say = (ok, ...t) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', ...t); };
for (const [seed, size, page, left, act] of [[1, 152, 1280, 445, 'arrive'], [2, 152, 1280, 445, 'fix'], [3, 64, 1280, 200, 'arrive'], [4, 76, 390, 20, 'habit'], [5, 76, 390, 20, 'fix'], [6, 103, 768, 260, 'arrive'], [7, 60, 320, 20, 'walk'], [8, 60, 320, 20, 'arrive'], [9, 152, 1280, 445, 'care']]) {
  const s = stage({ size, page, left, act, seed: seed * 7919 + 3 }), D = s.m.debug, k = Math.max(size * 0.0044, 0.56), top = { slide: 0, bone: 0, jump: 0, stray: 0, edge: 0, float: 0 }; let ankle = 180, was = null, next = 600, behind = true, who = '', low = '';
  for (let f = 0; f < 5400; f++) {
    if (f >= next) { [() => s.m.show('generic'), () => s.m.show('care'), () => s.m.rest(true), () => s.m.rest(false), () => s.click()][s.random() * 5 | 0](); next = f + 20 + (s.random() ** 2 * 900 | 0); }
    s.frame(); const J = D.J; if (!J?.knee) continue;
    const now = [...J.knee, ...J.ankle, ...J.elbow, ...J.wrist, J.neck, J.P].map((p) => p.slice(0, 2));
    if (D.behind) { const n = D.letters[page <= 800 ? 5 : 2]; for (const m of D.hands) top.stray = Math.max(top.stray, n.x + n.l - m.p[0], m.p[0] - n.x - n.r); }   // every hand over the first n, from the first frame
    if (!D.behind) top.edge = Math.max(top.edge, -(left + J.head(65, 100)[0] * k), -(left + J.head(162, 100)[0] * k), -(left + J.head(212, 30)[0] * k), ...[65, 188].map((x) => left + J.head(x, 100)[0] * k - page));
    if (!D.behind && !D.seated && !D.feet.some((m) => m.mode === 'plant')) top.float++;
    for (const i of [0, 1]) {
      const m = D.feet[i]; if (m.mode === 'plant' && m.t === 1 && !D.behind) top.slide = Math.max(top.slide, far(m.at, m.goal().slice(0, 2)));
      const fx = Math.sin(m.yaw * Math.PI / 180); if (Math.abs(fx) > 0.8 && !D.behind) { const K = J.knee[i], A = J.ankle[i], a = 90 + m.h - Math.atan2((K[0] - A[0]) * Math.sign(fx), K[1] - A[1]) * 180 / Math.PI; if (a < ankle) { ankle = a; low = (f / 60).toFixed(2) + ' ' + m.mode; } }
      for (const [a, b, l] of [[J.hip[i], J.knee[i], 88], [J.knee[i], J.ankle[i], 88], [J.sh[i], J.elbow[i], 62]]) top.bone = Math.max(top.bone, Math.abs(far(a, b) - l));
    }
    if (was && !behind) now.forEach((p, i) => { const d = far(p, was[i]); if (d > top.jump) { top.jump = d; who = ['knee', 'ankle', 'elbow', 'wrist', 'neck', 'hip'][i / 2 | 0] + ' at ' + (f / 60).toFixed(2); } });
    was = now; behind = D.behind;
  }
  say(top.slide < SLIDE && top.bone < BONE && top.jump < JUMP && top.stray <= 0 && top.edge <= 0 && !top.float && ankle > ANKLE, `${page}, type ${size}, ${act}:`, Object.entries(top).map(([n, v]) => `${n} ${v.toFixed(2)}`).join('  '), who, ` ankle ${ankle.toFixed(0)} at ${low}`);
}
{ const s = stage({ begin: false }); s.m.show('generic'); s.view(); for (let f = 0; f < 1800; f++) s.frame(); say(s.said.join() === 'generic', 'a page asked for before the arrival is judged afterwards'); }
{ const s = stage(); for (let f = 0; f < 900; f++) s.frame(); s.resize(76, 390, 20); let e = ''; try { for (let f = 0; f < 600; f++) s.frame(); } catch (x) { e = x.message; } say(!e && !s.m.debug.behind, 'a new size while it is up', e); s.m.stop(); say(s.idle && !s.word.at['aria-label'] && !s.word.children.length, 'stop leaves nothing running and nothing behind'); }
{ const s = stage(); for (let f = 0; f < 60; f++) s.frame(); s.doc.hidden = true; s.on.visibilitychange[0](); say(s.idle, 'a hidden tab rests'); s.doc.hidden = false; s.on.visibilitychange[0](); say(!s.idle, 'and wakes'); s.m.rest(true); let f = 0; while (!s.idle && f++ < 3000) s.frame(); say(s.idle, `Sit still ends in stillness, after ${(f / 60).toFixed(1)} s`); }
// How long a visitor waits: for the line after a button, and for stillness after "Sit still"; and a click on Manbun does not lose the page
const sizes = [[152, 1280, 445], [76, 390, 20]], later = (o, at) => { const s = stage(o); for (let f = 0; f < at * 60; f++) s.frame(); return s; };
for (const [size, page, left] of sizes) for (const act of ['arrive', 'walk', 'fix', 'generic', 'care', 'still']) for (const at of [1, 3, 5]) {
  const t = []; for (const kind of ['generic', 'care']) { const s = later({ act, size, page, left, seed: 77 + at }, at), n = s.said.length; s.m.show(kind); let f = 0; while (s.said.length === n && f < 3600) { s.frame(); f++; } t.push(f / 60); }
  const s = later({ act, size, page, left, seed: 77 + at }, at); s.m.rest(true); let last = 0, was = null; for (let f = 0; f < 900; f++) { s.frame(); const J = s.m.debug.J, q = [J.P, J.neck, J.eyes, ...J.knee, ...J.wrist]; if (was && Math.max(...q.map((a, i) => far(a.slice(0, 2), was[i]))) > 0.3) last = f / 60; was = q.map((a) => a.slice(0, 2)); }
  say(Math.max(...t) < 6.5 && last < 3.6, `${page} ${act} ${at} s: line after ${t.map((v) => v.toFixed(1))} s, still after ${last.toFixed(1)} s`);
}
for (const [size, page, left] of sizes) for (const kind of ['generic', 'care']) for (const at of [0.5, 1, 1.8, 2, 4]) { const s = later({ act: 'still', size, page, left }, 1); s.m.show(kind); for (let f = 0; f < 900; f++) { if (f === at * 60) s.click(); s.frame(); } if (s.said.length !== 1) say(false, `${page} ${kind}, clicked after ${at} s: line said ${s.said.length} times`); }
// Two minutes of a visitor who does nothing: the share of half seconds in which no joint moves more than 0.25 units a frame, from the arrival on
const quietly = []; for (const [seed, size, page, left] of [11, 23, 42, 57, 77, 99].map((n) => [n, 152, 1280, 445]).concat([[5, 76, 390, 20], [6, 76, 390, 20]])) {
  const s = stage({ seed: seed * 7919 + 3, size, page, left }), fixed = []; let calm = 0, all = 0, sum = 0, was = null, tilt = -1;
  for (let f = 0; f < 7200; f++) { s.frame(); const D = s.m.debug, J = D.J; if (D.behind || !J.knee) continue; const q = [J.P, J.neck, J.eyes, ...J.knee, ...J.ankle, ...J.elbow, ...J.wrist].map((a) => a.slice(0, 2)); if (was) sum += Math.max(...q.map((a, i) => far(a, was[i]))); was = q; const t = D.letters.findIndex((l) => Math.abs(l.ga) > 2); if (t !== tilt) { tilt = t; if (t >= 0) fixed.push(D.letters[t].ch + t + '@' + (f / 60 | 0)); } if (f % 30 === 29) { all++; if (sum / 30 < 0.25) calm++; sum = 0; } }
  quietly.push(calm / all); console.log(`     ${page}, two minutes alone: still ${(100 * calm / all).toFixed(0)}%, letters that slipped ${fixed.join(' ')}`);
}
{ const mean = quietly.reduce((a, b) => a + b) / quietly.length; say(mean >= 0.65, `still for ${(100 * mean).toFixed(0)}% of the time on average`); }
process.exit(bad ? 1 : 0);
