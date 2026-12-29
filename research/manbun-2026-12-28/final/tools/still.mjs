// Writes ../manbun.svg: the resting pose as a picture of its own, for print and for pages without JavaScript. node still.mjs
import { writeFileSync } from 'node:fs';
import { stage } from './stage.mjs';
const s = stage({ act: 'still', reduced: true }), front = s.word.children.filter((e) => e.name === 'svg')[1].children[0], J = s.m.debug.J;
const [x, y] = [J.P[0], -J.P[1]]; front.removeAttribute('transform');
writeFileSync(new URL('../manbun.svg', import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${Math.round(x - 62)} ${Math.round(y - 268)} 208 400" role="img" aria-label="Manbun">${front}</svg>\n`.replaceAll('manbun1', 'm').replace(/ style="[^"]*"/g, ''));
