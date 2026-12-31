const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const scene = $('.scene'), books = $$('.book'), dates = $$('.dates button'), status = $('.status');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let vote = null, night = null, settled = false;

const marks = (n, you) => '<i></i>'.repeat(n) + (you ? '<i class="you"></i>' : '');
const list = (a) => a.length < 2 ? a[0] : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);

function render() {
  const tally = books.map((b) => {
    const mine = b === vote, others = +b.dataset.votes, n = others + mine;
    b.setAttribute('aria-pressed', mine);
    // rebuild only on change, so the dropped bookmark animates once
    const html = marks(others, mine), m = b.querySelector('.marks');
    if (m.dataset.k !== html) { m.dataset.k = html; m.innerHTML = html; }
    b.querySelector('.count').textContent = n === 1 ? '1 vote' : n + ' votes';
    return { title: b.dataset.title, n };
  });
  const top = Math.max(...tally.map((t) => t.n)), leaders = tally.filter((t) => t.n === top);
  const book = leaders.length === 1 ? leaders[0].title : null;

  for (const d of dates) {
    const mine = d === night;
    d.setAttribute('aria-pressed', mine);
    d.querySelector('.seats').innerHTML = [0, 1, 2, 3, 4, 5].map((i) => `<i class="${i < 3 ? 'on' : i === 3 && mine ? 'you' : ''}"></i>`).join('');
    d.querySelector('.count').textContent = `${3 + mine} of 6 can`;
  }

  const was = settled;
  settled = !!(book && night);
  scene.classList.toggle('lit', settled);
  scene.dataset.month = night ? night.dataset.month : 'none';
  if (settled && !was) pull(9);

  status.textContent = settled ? `Settled: ${book}, ${night.dataset.long}, 7pm.`
    : !vote ? (night ? `Night chosen. The book is still tied: tap one to vote.` : status.textContent)
    : !book ? `A tie: ${list(leaders.map((t) => t.title))}. Move your bookmark to decide it.`
    : `${book} it is. Now pick a night.`;

  // the same choices further down the page
  $$('.tally li').forEach((li, i) => {
    li.querySelector('i').style.setProperty('--n', tally[i].n);
    li.querySelector('b').textContent = tally[i].n;
    li.classList.toggle('win', tally[i].title === book);
  });
  const shown = night || dates[0];
  $('.ring-date').textContent = shown.dataset.long.replace(/^\S+ /, '');
  $('.ring-count').textContent = `${3 + !!night} of 6 chairs taken`;
  $$('.chairs i').forEach((c, i) => c.className = i < 3 ? 'on' : i === 3 && night ? 'you' : '');
  $('.card-book').textContent = book || 'Your book';
  $('.card-date').textContent = night ? `${night.dataset.long}, 7pm` : 'your night, 7pm';
  flameCalm = !!book;
}

books.forEach((b) => b.addEventListener('click', () => { vote = b; render(); }));
dates.forEach((d) => d.addEventListener('click', () => { night = d; render(); }));

// The lamp chain: a damped pendulum that comes to rest a little off straight (one kinked link).
const chain = $('.chain'), flame = $('.flame'), curtain = $('.curtain path'), patch = $('.patch');
const REST = 4;
let angle = REST, speed = 0, flameCalm = false;
function pull(kick) { if (!reduced.matches && !held) speed += kick * 14; }
$('.lamp').addEventListener('click', () => {
  pull(9);
  if (!settled) status.textContent = !vote ? 'The lamp waits for a book. Cast your vote.'
    : !night ? 'The lamp waits for a night. Pick one below.' : 'The lamp waits: the vote is still tied.';
});

let held = false, seen = true, last = 0, t = 0, carry = 0;
const still = $('.still');
still.addEventListener('click', () => { held = !held; still.textContent = held ? 'Let the room move' : 'Hold the room still'; });
new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(scene);

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, .1); last = now;
  if (!seen || held || reduced.matches) return;
  for (carry += dt; carry > 1 / 120; carry -= 1 / 120) {
    speed += (-60 * (angle - REST) - 1.1 * speed) / 120;
    angle += speed / 120;
  }
  t += dt;
  chain.style.transform = `rotate(${angle}deg)`;
  // flame: upright when one book leads, ducking when everyone is talking at once
  const a = flameCalm ? .12 : 1;
  const duck = a * (Math.sin(t * 11) + Math.sin(t * 17.3) + Math.sin(t * 5.1)) / 3;
  flame.style.transform = `skewX(${duck * 26}deg) scaleY(${1 - Math.abs(duck) * .45 + .04 * Math.sin(t * 2.3)})`;
  // curtain: a slow belly out and back, with still spells
  const gust = Math.max(0, Math.sin(t * .42) + .5 * Math.sin(t * .97) - .2);
  const x = gust * 24;
  curtain.setAttribute('d', `M0 0H62C${56 + x * .6} 70 ${66 + x} 130 ${58 + x} ${196 - x * .4}C${40 + x * .6} ${190 - x * .2} 20 200 0 194Z`);
  // June sun: creeps up and left, reddens, loses its bottom edge
  const s = Math.min(t / 70, 1);
  patch.style.transform = `translate(${-s * 45}%, ${-s * 30}%)`;
  patch.style.setProperty('--late', s);
  patch.style.clipPath = `polygon(22% 0, 100% 8%, ${78 + 22 * s * .6}% ${100 - 55 * s}%, ${s * 12}% ${90 - 55 * s}%)`;
}

// iOS shows :active only when something listens for touch
document.addEventListener('touchstart', () => {}, { passive: true });
status.textContent = 'Persuasion and Middlemarch are tied. Tap a book to vote.';
render();
requestAnimationFrame((n) => { last = n; requestAnimationFrame(frame); });
