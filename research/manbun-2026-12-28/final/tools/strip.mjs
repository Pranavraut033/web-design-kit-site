// Lays stepped time out as sheets of frames, to read a movement in one picture. No browser; the letters are blocks (see stage.mjs).
//   node strip.mjs '{"act":"walk","from":0,"to":8,"fps":3,"out":"/tmp/a.jpg"}' ...   more keys: size, page, left, seed, zoom, cut [x, y, w, h] in pixels from the baseline, run {"3.5":"m.show('care')"}
import { stage } from './stage.mjs';
import { createRequire } from 'node:module';
const sharp = createRequire(new URL('../../../../site/', import.meta.url))('sharp');
for (const { from = 0, to, fps = 3, out, zoom = 0.5, cut = [-60, -330, 660, 400], run = {}, ...o } of process.argv.slice(2).map(JSON.parse)) {
  const s = stage(o), at = Object.entries(run).map(([t, code]) => [Math.round(t * 60), new Function('m', 's', code)]), W = 1560, w = cut[2] * zoom + 3, h = cut[3] * zoom + 3, row = Math.floor(W / w), cells = []; let f = 0, n = 0;
  for (let t = from; t <= to + 1e-6; t += 1 / fps, n++) { while (f < Math.round(t * 60)) { at.forEach(([k, go]) => { if (k === f) go(s.m, s); }); s.frame(); f++; } cells.push(s.svg([n % row * w, Math.floor(n / row) * h, n], cut, zoom, t.toFixed(2))); }
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Math.ceil(n / row) * h}">${cells.join('')}</svg>`), { limitInputPixels: false, unlimited: true }).jpeg({ quality: 88 }).toFile(out);
}
