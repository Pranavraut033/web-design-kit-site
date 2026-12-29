// The stage behind the home page and the gallery, the evening before opening night: fifteen lamps on one hanging cable. Plain WebGL2, no library. Without WebGL there is no cable, and the jobs are a list (html.nolight).
// With reduced motion there is one still picture for each place on the page.
// Nothing happens when the other files are loaded: all of it starts here, in this order.
import { bringSheet, calm, landing, setArrange, sheets } from '../shared.ts';
import { lay, layAgain } from './cards.ts';
import { go, goDark, settle, still, wake } from './clock.ts';
import { watchHand } from './hand.ts';
import { splitHeadings } from './headings.ts';
import { startJobs } from './jobs.ts';
import { colourNames, settleLamps } from './lamps.ts';
import { lever, watchLever } from './lever.ts';
import { follow, look, measure } from './measure.ts';
import { canvas, home, root, stage, world } from './page.ts';
import { knock } from './physics.ts';
import { buildPicture } from './picture/index.ts';
import { addMarker, moveMarker } from './tabs-marker.ts';

// Asked for at once, because the page is laid out differently without it. A machine without a graphics chip gets none.
const gl = canvas.getContext('webgl2',
  { alpha: false, antialias: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
stage.dark = !gl?.getExtension('EXT_color_buffer_float');
root.classList.toggle('nolight', stage.dark);

splitHeadings();
addMarker();
watchLever(() => {
  knock();
  if (calm.matches) still();
});
colourNames();
startJobs(go);
if (home) watchHand();
for (const type of ['wheel', 'pointerdown', 'keydown', 'resize']) {
  addEventListener(type, wake, { passive: true, capture: true });
}

measure();
lay(true);
look();
follow();
setArrange(() => {
  lay(true);
  moveMarker();
  if (calm.matches) still();
});
// site.ts went there before this layout stood.
const target = landing();
if (target?.matches('.sheet')) bringSheet(target);
else target?.scrollIntoView({ behavior: 'instant' });

const sheetSizes = new ResizeObserver(layAgain);
for (const e of [...sheets, document.body]) sheetSizes.observe(e);
const partSizes = new ResizeObserver(() => requestAnimationFrame(() => {
  measure();
  go();
}));
for (const e of [...home ? [home.hero, home.compare, home.meet, home.library, home.install] : [], world]) partSizes.observe(e);
addEventListener('resize', () => moveMarker(true));
document.fonts.ready.then(() => {
  measure();
  moveMarker(true);
  lay(true);
});
addEventListener('scroll', go, { passive: true });
go();
calm.addEventListener('change', settle);
canvas.addEventListener('webglcontextlost', () => { if (!stage.dark) goDark(); });

// Manbun is loaded when its section comes near.
if (home) {
  const near = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    near.disconnect();
    import('../manbun/index.ts').catch(console.error);
  }, { rootMargin: '100% 0px' });
  near.observe(home.meet);
}

async function light(gl: WebGL2RenderingContext) {
  try {
    const draw = await buildPicture(gl);
    if (stage.dark) return;
    stage.paint = draw;
    lever.turned = stage.clock;
    wake();
    look();
    if (calm.matches) settleLamps();
    draw();
    world.classList.add('on');
  } catch (e) {
    console.error(e);
    if (!stage.dark) goDark();
  }
}
// After the first paint, so the words and buttons do not wait for it. It fades in over a ground of the same darkness.
if (gl && !stage.dark) requestAnimationFrame(() => setTimeout(() => light(gl)));
