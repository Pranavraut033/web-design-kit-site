// Manbun on a make-believe page, without a browser: just enough of the DOM for manbun.js, time that is stepped by hand, and letters
// drawn as blocks with the outline of their tops. Used by strip.mjs and check.mjs, which stay quick on a busy machine.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../manbun.src.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
export const TOPS = new Function('return ' + src.match(/TOPS = (\{[\s\S]*?\n  \});/)[1])();
class El {
  constructor(name) { this.name = name; this.at = {}; this.children = []; this.style = {}; this.parentNode = null; this.offsetTop = 0; this.offsetHeight = 0; this.offsetLeft = 0; this.offsetWidth = 0; }
  setAttribute(k, v) { this.at[k] = String(v); } getAttribute(k) { return this.at[k] ?? null; } removeAttribute(k) { delete this.at[k]; }
  insertBefore(n, ref) { n.remove(); const i = ref ? this.children.indexOf(ref) : -1; if (i < 0) this.children.push(n); else this.children.splice(i, 0, n); n.parentNode = this; }
  append(...l) { l.forEach((n) => this.insertBefore(n)); } prepend(n) { this.insertBefore(n, this.children[0]); } replaceChildren(...l) { this.children = []; this.append(...l); }
  remove() { const p = this.parentNode; if (p) p.children = p.children.filter((c) => c !== this); this.parentNode = null; }
  get firstChild() { return this.children[0]; } get lastChild() { return this.children.at(-1); } get childNodes() { return this.children; }
  closest() { return this; } addEventListener(k, f) { this['on' + k] = f; } removeEventListener() {} getBoundingClientRect() { return { left: this.left || 0, right: (this.left || 0) + this.offsetWidth, bottom: 0 }; }
  getScreenCTM() { return { inverse: () => null }; }
  toString() { return `<${this.name}${Object.entries(this.at).map(([k, v]) => ` ${k}="${v}"`).join('')}>${this.innerHTML || ''}${this.children.join('')}</${this.name}>`; }
}
const art = (id) => { const m = html.match(new RegExp(`<svg id="${id}" viewBox="([^"]+)">([\\s\\S]*?)</svg>`)), e = new El('svg'); e.at.viewBox = m[1]; e.innerHTML = m[2]; return e; };
export function stage({ size = 152, page = 1280, left = 445, act = '', seed = 12345, reduced = false, begin = true } = {}) {
  let q = [], id = 0, now = 1000, s = seed; const word = new El('span'), said = []; word.textContent = 'Manbun'; word.left = left;
  const layout = (z) => { size = z; let x = 0; for (const e of word.children) if (e.textContent) { e.offsetLeft = Math.round(x); const w = (TOPS[e.textContent].split(' ').length / 40 - 0.045 - 0.012) * z; e.offsetWidth = Math.round(w); x += w; } word.offsetWidth = Math.round(x); };
  const put = word.replaceChildren.bind(word); word.replaceChildren = (...l) => { put(...l); layout(size); };
  const add = word.append.bind(word); word.append = (...l) => { l.forEach((n) => { if (!n.textContent && n.name === 'span') n.offsetTop = Math.round(size * 0.78); }); add(...l); };
  const math = Object.create(Math, Object.getOwnPropertyDescriptors(Math)); math.random = () => (s = s * 16807 % 2147483647) / 2147483647;
  const on = {}, listen = (k, f) => { (on[k] ||= []).push(f); }, doc = { documentElement: Object.assign(new El('html'), { clientWidth: page }), hidden: false, fonts: { ready: { then: (f) => f() } }, createRange: () => ({ setStart() {}, setEndBefore() {}, getBoundingClientRect: () => ({ width: 1, right: left + size * 2.2, bottom: doc.documentElement.clientWidth <= 800 ? -999 : 0 }) }), createElementNS: (_, n) => new El(n), createElement: (n) => new El(n), addEventListener: listen, removeEventListener() {} };
  const media = { matches: reduced, addEventListener() {}, removeEventListener() {} }, win = {};
  let watch = []; class Late { constructor(f) { this.f = f; } observe() { watch.push(this); } disconnect() {} }
  class Sized { constructor(f) { win.sized = f; } observe() {} disconnect() {} }
  new Function('window', 'document', 'matchMedia', 'getComputedStyle', 'IntersectionObserver', 'ResizeObserver', 'requestAnimationFrame', 'cancelAnimationFrame', 'Math', 'addEventListener', 'removeEventListener', src)(win, doc, () => media, () => ({ fontSize: size + 'px' }), Late, Sized, (f) => { q.push([++id, f]); return id; }, (i) => { q = q.filter((x) => x[0] !== i); }, math, listen, () => {});
  let m; const first = () => { if (act && act !== 'arrive') { m.start(act); if (act === 'generic' || act === 'care') m.show(act); } };
  m = win.Manbun(word, { pages: { generic: art('art-generic'), care: art('art-care') }, say: (k) => said.push(k), debug: true, first });
  const view = () => { const l = watch; watch = []; l.forEach((o) => o.f([{ isIntersecting: true }])); }; if (begin) view();
  return {
    m, word, said, view, doc, on, frame() { now += 1000 / 60; const r = q; q = []; r.forEach((x) => x[1](now)); }, get idle() { return !q.length; }, resize(z, w = page, l = left) { word.left = l; doc.documentElement.clientWidth = w; layout(z); win.sized(); }, random: math.random,
    click() { const find = (e) => e.onclick ? e : e.children.map(find).find(Boolean); find(word).onclick({}); },
    // one frame as SVG, in the pixels of the page, 0 0 at the left end of the baseline
    svg(n, [x, y, w, h], zoom, note) {
      const base = Math.round(size * 0.78), ls = word.children.filter((e) => e.textContent).map((e) => {
        const t = TOPS[e.textContent].split(' ').map(Number), c = size / 40, o = (e.style.transformOrigin || '0 0').split(' ').map(parseFloat), g = /translateY\((.*?)px\) rotate\((.*?)deg/.exec(e.style.transform || '') || [0, 0, 0];
        return `<path fill="#fbfdfe" fill-opacity=".9" transform="translate(${e.offsetLeft} ${+g[1]}) rotate(${g[2]} ${o[0]} 0)" d="${t.map((v, i) => v ? `M${i * c} 0V${-v * size / 100}h${c + 0.3}V0Z` : '').join('')}"/>`;
      }).join(''), layers = word.children.filter((e) => e.name === 'svg').map(String); void base;
      return `<svg x="${n[0]}" y="${n[1]}" width="${w * zoom}" height="${h * zoom}" viewBox="${x} ${y} ${w} ${h}"><path fill="#17305c" d="M${x} ${y}h${w}v${h}h${-w}z"/>${(layers[0] + ls + layers[1]).replaceAll('manbun1', 'f' + n[2] + '_').replace(/width="1" height="1"/g, 'width="1" height="1" overflow="visible"')}<text x="${x + 4}" y="${y + 13 / zoom}" font-size="${12 / zoom}" fill="#fd0">${note}</text></svg>`;
    },
  };
}
