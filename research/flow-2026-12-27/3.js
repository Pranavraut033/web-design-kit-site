// 3. Let it ride down on the air. No scenery: paper is laid, never placed.
{
Flow.style('.sheet, .stage { transform-origin: 50% 0; }');
// The near edge touches first. The rest floats, slides a hair to the right, and is down.
const lay = (el, wait = 0, big = 1) => el.animate([
  { transform: `perspective(1200px) translate(${-7 * big}px, ${54 * big}px) rotateX(${-17 * big}deg) rotateZ(${0.7 * big}deg)` },
  { transform: `perspective(1200px) translate(${3 * big}px, 0) rotateX(${2.2 * big}deg)`, offset: 0.7, easing: 'ease-in-out' },
  { transform: 'none' }], { duration: 820, delay: wait, easing: 'cubic-bezier(0.16, 0.84, 0.3, 1)', fill: 'backwards' });
if (!calm.matches) {
  const first = new Set(sheets.filter(s => s.getBoundingClientRect().top < innerHeight)), held = new Map();
  // Held up in the air as its edge comes in at the bottom, let go once enough of it is on screen to be watched.
  const letGo = el => { held.get(el)?.play(); held.delete(el); land.unobserve(el); };
  const land = new IntersectionObserver(items => items.forEach(i => { if (i.isIntersecting) letGo(i.target); }), { rootMargin: '0px 0px -130px 0px' });
  const come = new IntersectionObserver(items => items.forEach(i => {
    if (!i.isIntersecting) return; const el = i.target; come.unobserve(el);
    if (first.has(el) || i.boundingClientRect.top < innerHeight * 0.6) return;       // already in view, or reached by a jump
    const a = lay(el, el.classList.contains('sheet') ? Flow.column(el) * 80 : 0, el.matches('h2') ? 0.25 : el.matches('.jobs') ? 0.6 : 1);
    a.pause(); held.set(el, a); land.observe(el); setTimeout(letGo, 1200, el);
  }));
  [...sheets, ...document.querySelectorAll('.compare > h2, .compare .slot, .install h2, .jobs, .galleryhead, .faq, .support')].forEach(e => come.observe(e));
  const title = document.querySelector('.title h1'), lines = [...title.querySelectorAll('.line')];
  (lines.some(l => getComputedStyle(l).display === 'inline') ? [title] : lines).forEach((l, i) => lay(l, i * 110, 0.6));       // on a phone the lines run on, so the title comes down whole
  lay(document.getElementById('app'), 240, 0.8);
  // A new group or a search: the sheets for it are laid down one after the other.
  Flow.onChange(list => list.forEach((s, i) => { come.unobserve(s); held.get(s)?.cancel(); held.delete(s); lay(s, i * 70); }));
}
}
