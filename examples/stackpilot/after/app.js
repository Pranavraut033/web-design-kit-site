// Example data only: daily api cost, two weeks from a Monday.
const RATE = [18,18,19,18,19,12,11, 18,19,47,49,48,38,37];
const PR = {7:'415', 9:'418', 11:'421'};
const CAUSE = 9;
const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const CHANGE = '<mark>#418 Turn off response cache</mark>, merged Wednesday 14:05';

function message(i) {
  const d = DAYS[i % 7];
  if (i < 7) return `${d}, last week. An ordinary day: <strong>$${RATE[i]}</strong>.`;
  const more = RATE[i] - RATE[i - 7];
  if (i < CAUSE) return `${d}. About the same as last ${d}. ${PR[i] ? `#${PR[i]} merged and the meter did not move.` : 'Nothing to report.'}`;
  if (i === CAUSE) return `<strong>$${more} a day more</strong> than last ${d}. It started today, after <mark>#418 Turn off response cache</mark> was merged at 14:05.`;
  return `<strong>$${more} a day more</strong> than last ${d}. It started after ${CHANGE}.`;
}

// One drum per place; a drum only turns while the one to its right goes from 9 to 0.
function drum(v, p) {
  const u = 10 ** p;
  return (Math.floor(v / u) % 10) + (p ? Math.max(0, (v % u) - (u - 1)) : v % 1);
}
console.assert(drum(37, 0) === 7 && drum(37, 1) === 3 && Math.abs(drum(39.5, 1) - 3.5) < 1e-9, 'drum digits');

const $ = s => document.querySelector(s);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const input = $('#day'), say = $('#say'), canvas = $('.window canvas'), g = canvas.getContext('2d');
const mini = $('.mini'), miniDot = mini.querySelector('i'), stop = $('#stop');
$('.tape').hidden = $('.turn').hidden = mini.hidden = false;
stop.hidden = still.matches;

$('.days ol').innerHTML = RATE.map((r, i) =>
  `<li style="--v:${r}" class="${i >= CAUSE ? 'after' : ''}${i === CAUSE ? ' cause' : ''}"${PR[i] ? ` data-pr="#${PR[i]}"` : ''}>${'MTWTFSS'[i % 7]}</li>`).join('');

const drums = $('.drums');
drums.innerHTML = '<b>$</b>' + '<i><span>0\n1\n2\n3\n4\n5\n6\n7\n8\n9\n0</span></i>'.repeat(2);
const strips = drums.querySelectorAll('span');

const period = r => 126 / r;                 // seconds per turn: $18 is 7 s, $47 under 3 s
let target = RATE[13], shown = target, speed = 2 * Math.PI / period(target), angle = 2.2, paused = false, seen = true, last = 0, raf = 0;

function disc() {
  const W = canvas.width, cx = W / 2, cy = 74, rx = 272, ry = 52, thick = 30;
  g.clearRect(0, 0, W, canvas.height);
  g.fillStyle = '#767d77';
  g.beginPath(); g.ellipse(cx, cy + thick, rx, ry, 0, 0, Math.PI * 2); g.fill();
  g.fillRect(cx - rx, cy, rx * 2, thick);
  const face = g.createLinearGradient(cx - rx, 0, cx + rx, 0);
  face.addColorStop(0, '#8f968f'); face.addColorStop(.35, '#f1f3ec'); face.addColorStop(1, '#9aa19a');
  g.fillStyle = face;
  g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#3d443f'; g.lineWidth = 3;
  for (let k = 0; k < 90; k++) {
    const t = angle + k * Math.PI / 45, s = Math.sin(t);
    if (s <= 0) continue;
    const x = cx + rx * Math.cos(t), y = cy + ry * s;
    g.globalAlpha = .25 + .5 * s;
    g.beginPath(); g.moveTo(x, y + 5); g.lineTo(x, y + thick - 4); g.stroke();
  }
  g.globalAlpha = .55;
  // stamped strokes round the face, so the turning shows between passes of the mark
  for (let k = 0; k < 48; k++) {
    const t = angle + k * Math.PI / 24, c = Math.cos(t), s = Math.sin(t);
    g.beginPath(); g.moveTo(cx + rx * .86 * c, cy + ry * .86 * s); g.lineTo(cx + rx * .95 * c, cy + ry * .95 * s); g.stroke();
  }
  g.globalAlpha = 1;
  g.fillStyle = '#3d443f'; g.beginPath(); g.ellipse(cx, cy, 16, 4, 0, 0, Math.PI * 2); g.fill();
  // the black mark, on the face and down the rim
  const a = angle % (Math.PI * 2), pt = (t, dy) => [cx + rx * Math.cos(t), cy + ry * Math.sin(t) + dy];
  g.fillStyle = '#0b0c0b';
  g.beginPath(); g.moveTo(cx, cy); g.ellipse(cx, cy, rx, ry, 0, a, a + .34); g.closePath(); g.globalAlpha = .82; g.fill(); g.globalAlpha = 1;
  if (Math.sin(a + .17) > 0) {
    g.beginPath(); g.moveTo(...pt(a, 0)); g.lineTo(...pt(a + .34, 0)); g.lineTo(...pt(a + .34, thick)); g.lineTo(...pt(a, thick)); g.fill();
  }
}

function paint() {
  strips.forEach((s, n) => s.style.transform = `translateY(${-drum(shown, 1 - n) * 100 / 11}%)`);
  disc();
  miniDot.style.transform = `rotate(${angle}rad)`;
}

function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  const want = paused ? 0 : 2 * Math.PI / period(target);
  // takes off quickly, runs on a little and settles
  speed += (want - speed) * Math.min(1, dt * (paused || want > speed ? 3 : .9));
  shown += (target - shown) * Math.min(1, dt * 6);
  if (Math.abs(target - shown) < .02) shown = target;
  angle += speed * dt;
  if (seen || !mini.hidden) paint();
  raf = (paused && speed < .02 && shown === target) ? 0 : requestAnimationFrame(frame);
}
const run = () => { if (!raf && !still.matches) { last = performance.now(); raf = requestAnimationFrame(frame); } };

function show(i) {
  target = RATE[i];
  input.setAttribute('aria-valuetext', `${DAYS[i % 7]}, ${i < 7 ? 'last' : 'this'} week, ${target} dollars`);
  $('#rate').textContent = `${target} dollars a day`;
  $('#turn').textContent = period(target).toFixed(1);
  mini.querySelector('span').textContent = `$${target} a day`;
  mini.setAttribute('aria-label', `Example meter: ${target} dollars a day. Go to the meter`);
  if (still.matches) { shown = target; paint(); } else run();
}

input.addEventListener('input', () => {
  const i = +input.value;
  show(i);
  say.innerHTML = message(i);
});

// A finger that lands on the days and then scrolls the page must not leave the day changed.
let before = input.value;
input.addEventListener('pointerdown', () => { before = input.value; });
input.addEventListener('pointercancel', () => { input.value = before; input.dispatchEvent(new Event('input')); });

stop.addEventListener('click', () => {
  paused = !paused;
  stop.setAttribute('aria-pressed', paused);
  stop.textContent = paused ? 'Start the wheel' : 'Stop the wheel';
  run();
});

// The small meter in the header takes over once the big one has scrolled away.
// Below the fold on a short screen is not "scrolled away": only above counts.
new IntersectionObserver(([e]) => { seen = e.isIntersecting; mini.style.visibility = !seen && e.boundingClientRect.top < 70 ? 'visible' : 'hidden'; }, { rootMargin: '-70px 0px 0px' }).observe($('.case'));
still.addEventListener('change', () => { stop.hidden = still.matches; if (still.matches) { cancelAnimationFrame(raf); raf = 0; shown = target; paint(); } else run(); });

input.value = 13;
show(13);
paint();
