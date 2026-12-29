// Makes ../manbun.js (what a page loads) from ../manbun.src.js (what you edit), with the minifier that Astro has already put in site/node_modules: node build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { minifySync } from '../../../../site/node_modules/rolldown/dist/utils-index.mjs';
const at = (f) => new URL('../' + f, import.meta.url), r = minifySync('manbun.js', readFileSync(at('manbun.src.js'), 'utf8'));
if (r.errors.length) throw new Error(r.errors.map((e) => e.message).join('\n'));
const out = '/* Built from manbun.src.js by tools/build.mjs. window.Manbun(wordElement, { pages: { generic, care }, say }) -> { show, light, rest, stop } */\n' + r.code.trim() + '\n';
writeFileSync(at('manbun.js'), out); console.log(Buffer.byteLength(out), 'bytes');
