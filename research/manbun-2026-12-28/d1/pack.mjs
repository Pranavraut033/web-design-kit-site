// Makes manbun.js from manbun.src.js: comments and spaces go, local names become short. Nothing else changes. Edit the .src.js, then:
//   node pack.mjs            Uses the parser inside the Playwright copy that gdpr-audit keeps.
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { readFileSync, writeFileSync } from 'node:fs';
const { babelParse, traverse } = createRequire(import.meta.url)(homedir() + '/.cache/gdpr-audit/node_modules/playwright/lib/transform/babelBundle.js');
const here = new URL('.', import.meta.url), code = readFileSync(new URL('manbun.src.js', here), 'utf8');
const ast = babelParse(code, 'manbun.src.js', false), walk = traverse.default || traverse;

const free = new Set(['do', 'if', 'in', 'of', 'as', 'is']), scopes = [];
walk(ast, {
  Scope(p) { scopes.push(p.scope); },
  Identifier(p) { if (!p.scope.hasBinding(p.node.name, true)) free.add(p.node.name); },
});
// Outer names keep out of the way of everything inside them; scopes beside each other use the same names again
const letters = 'abcdefghijklmnopqrstuvwxyz', big = letters.toUpperCase(), two = [...letters + big].flatMap((a) => [...letters + big].map((b) => a + b)), edits = new Map(), given = new Map();
for (const scope of scopes) {
  const taken = new Set(free); let deep = 0; for (let q = scope.parent; q; q = q.parent) { deep++; for (const name of given.get(q.uid) || []) taken.add(name); }
  const names = (deep < 4 ? [...big, ...two] : [...letters, ...two]).filter((x) => !taken.has(x)), mine = [];
  const uses = Object.values(scope.bindings).map((b) => [b.identifier, ...b.referencePaths.map((r) => r.node), ...b.constantViolations.flatMap((v) => Object.values(v.getBindingIdentifiers?.() || {}).concat(v.node.argument || []).filter((i) => i.name === b.identifier.name))]);
  uses.sort((x, y) => y.length - x.length).forEach((list, i) => { mine.push(names[i]); for (const { start, end } of list) edits.set(start, { end, to: names[i] }); });
  given.set(scope.uid, mine);
}
walk(ast, { ObjectProperty({ node: q }) { if (!q.shorthand) return; const v = q.value.type === 'AssignmentPattern' ? q.value.left : q.value, e = edits.get(v.start); if (e) e.to = `${v.name}:${e.to}`; } });

// Copies strings, templates and patterns untouched; outside of them drops comments and every space that is not needed
const keep = []; walk(ast, { enter({ node: q }) { if (['StringLiteral', 'TemplateElement', 'RegExpLiteral'].includes(q.type)) keep.push([q.start, q.end]); } });
const kept = new Map(keep.filter(([a, b]) => b > a)); let out = '';
const put = (s) => { const a = out.at(-1), b = s[0]; if (gap && ((/[\w$]/.test(a) && /[\w$]/.test(b)) || (/[+\-/]/.test(a) && a === b))) out += ' '; else if (gap === 2 && /[)\]}\w`']/.test(a) && /[\w$[({`']/.test(b)) out += '\n'; out += s; gap = 0; };
let gap = 0;
for (let i = 0; i < code.length;) {
  if (kept.has(i)) { const e = kept.get(i); put(code.slice(i, e)); i = e; continue; }
  if (edits.has(i)) { const { end, to } = edits.get(i); put(to); i = end; continue; }
  if (code.startsWith('//', i)) { while (code[i] !== '\n') i++; continue; }
  if (code.startsWith('/*', i)) { i = code.indexOf('*/', i) + 2; continue; }
  if (/\s/.test(code[i])) { gap = Math.max(gap, code[i] === '\n' ? 2 : 1); i++; continue; }
  const small = /^0(\.\d+)/.exec(code.slice(i, i + 12)); if (small && !/[\w$.]/.test(code[i - 1])) { put(small[1]); i += small[0].length; continue; }
  const word = /^[\w$]+/.exec(code.slice(i, i + 40)); put(word ? word[0] : code[i]); i += word ? word[0].length : 1;
}
out = '/* Manbun, on the heading. Made by pack.mjs from manbun.src.js: change that file, not this one. */\n' + out.replace(/;\}/g, '}').replace(/,([\]}])/g, '$1').trim() + '\n';
babelParse(out, 'manbun.js', false); writeFileSync(new URL('manbun.js', here), out);
console.log(`${code.length} -> ${Buffer.byteLength(out)} bytes`);
