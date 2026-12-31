// Shared by the looks: puts a shader into an element, and falls back to what the page already shows when it cannot.
import { ShaderMount } from '@paper-design/shaders';

export const rgba = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).concat(1);
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const still = matchMedia('(prefers-reduced-motion: reduce)');

export const sizing = { u_fit: 1, u_scale: 1, u_rotation: 0, u_originX: .5, u_originY: .5, u_offsetX: 0, u_offsetY: 0, u_worldWidth: 0, u_worldHeight: 0 };

export function load(src) {
  return new Promise((ok, no) => { const img = new Image(); img.onload = () => ok(img); img.onerror = () => no(new Error('no picture: ' + src)); img.src = src; });
}

// The library draws up to 8.3 million pixels by default, a 4K screen's worth. 1.6 million is plenty for a soft picture.
export function mount(el, shader, uniforms, { speed = 0, frame = 0, pixels = 1.6e6, ratio = 1, lost } = {}) {
  const m = new ShaderMount(el, shader, { ...sizing, ...uniforms }, undefined, speed, frame, ratio, pixels);
  m.canvasElement.setAttribute('aria-hidden', 'true');
  m.canvasElement.addEventListener('webglcontextlost', () => { m.dispose(); lost?.(); }, { once: true });
  return m;
}

// Instructions and controls keep their place while the picture is made, and go when there is none.
export function controls(on) {
  for (const id of ['how', 'tools']) { const el = document.getElementById(id); el.hidden = !on; el.classList.remove('wait'); }
}
