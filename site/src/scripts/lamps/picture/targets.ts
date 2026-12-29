// The pictures the picture is made from, in the size of the window times pace.share.
import { pace } from '../pace.ts';
import { canvas, size } from '../page.ts';

export interface Target { texture: WebGLTexture; frame: WebGLFramebuffer; w: number; h: number; drop(): void }
/** `stage`: smooth-edged, the solid things are drawn into it. `flat`: the same as a texture. `whole`: with the haze. */
interface Targets {
  stage: { frame: WebGLFramebuffer; buffers: WebGLRenderbuffer[]; w: number; h: number };
  flat: Target; whole: Target;
  fog: Target; clear: Target; twin: Target;
  glows: Target[];
}

const HAZE = 3;   // the haze and the mirror image are drawn this many times smaller

function makeTarget(gl: WebGL2RenderingContext, w: number, h: number, withDepth = false): Target {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  const frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  let depth: WebGLRenderbuffer | undefined;
  if (withDepth) {
    depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  }
  return {
    texture, frame, w, h,
    drop() {
      gl.deleteTexture(texture);
      gl.deleteFramebuffer(frame);
      if (depth) gl.deleteRenderbuffer(depth);
    },
  };
}

function makeStage(gl: WebGL2RenderingContext, w: number, h: number) {
  const frame = gl.createFramebuffer(), buffers = [gl.createRenderbuffer(), gl.createRenderbuffer()];
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  [[gl.RGBA16F, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].forEach(([format, place], i) => {
    gl.bindRenderbuffer(gl.RENDERBUFFER, buffers[i]);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, format, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, place, gl.RENDERBUFFER, buffers[i]);
  });
  return { frame, buffers, w, h };
}

function drop(gl: WebGL2RenderingContext, t: Targets) {
  gl.deleteFramebuffer(t.stage.frame);
  t.stage.buffers.forEach(b => gl.deleteRenderbuffer(b));
  [t.flat, t.whole, t.fog, t.clear, t.twin, ...t.glows].forEach(q => q.drop());
}

/** Gives the targets for the size of now. New ones are made only when it has changed. */
export function targetKeeper(gl: WebGL2RenderingContext) {
  let now: Targets | null = null;
  return (): Targets => {
    const ratio = Math.min(devicePixelRatio || 1, 1) * 0.9 * pace.share;
    const w = Math.max(2, Math.round(size.width * ratio)), h = Math.max(2, Math.round(size.height * ratio));
    if (now && now.stage.w === w && now.stage.h === h) return now;
    canvas.width = w;
    canvas.height = h;
    if (now) drop(gl, now);
    const a = Math.ceil(w / HAZE), b = Math.ceil(h / HAZE);
    return now = {
      stage: makeStage(gl, w, h),
      flat: makeTarget(gl, w, h), whole: makeTarget(gl, w, h),
      fog: makeTarget(gl, a, b), clear: makeTarget(gl, a, b), twin: makeTarget(gl, a, b, true),
      glows: [1, 2, 3, 4, 5, 6].map(i => makeTarget(gl, Math.max(2, w >> i), Math.max(2, h >> i))),
    };
  };
}
