// The picture. buildPicture() makes everything it needs, in pieces so the page stays free, and gives back the function that draws
// one picture.
import { fieldOfView, shotAt, viewOf } from '../camera.ts';
import { N } from '../lamps.ts';
import { canvas, seen, size } from '../page.ts';
import { differs, lights, glowing, seenBy, setLights } from './beams.ts';
import { bodies, CANS, FIXED, FORKS, hasMoved, setPieces } from './bodies.ts';
import { makeCloud } from './cloud.ts';
import { lens, look, multiply } from './matrix.ts';
import { programMaker, wait } from './program.ts';
import { buildRopes, ropes, ropesEnd } from './ropes.ts';
import { makePrograms } from './shaders.ts';
import { makeDrape, makeSolids, NUM } from './solids.ts';
import { targetKeeper, type Target } from './targets.ts';
import { pools } from './words.ts';

// By colour number (solids.ts). PAINT: red, green and blue. SKIN: how rough, how much of a metal.
const PAINT = new Float32Array([
  0.80, 0.75, 0.66,  0.90, 0.56, 0.13,  0.022, 0.12, 0.42,  0.60, 0.13, 0.055,  0.42, 0.43, 0.45,  0.07, 0.075, 0.085,]);
const SKIN = new Float32Array([0.42, 0,  0.3, 0.12,  0.34, 0,  0.36, 0,  0.52, 0.9,  0.5, 0.3]);
const TILE = 512;                          // the side of one lamp's picture of distances
const MIRROR = [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const ATLAS_SLOT = 6, AIR_SLOT = 7;        // textures 0 and 1 change from pass to pass, these two stay

/** A buffer of corners with `sizes` numbers for each of its inputs. */
function makeShape(gl: WebGL2RenderingContext, corners: Float32Array, use: GLenum, sizes: number[]) {
  const array = gl.createVertexArray(), all = sizes.reduce((a, b) => a + b);
  gl.bindVertexArray(array);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, corners, use);
  let offset = 0;
  sizes.forEach((n, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, n, gl.FLOAT, false, all * 4, offset * 4);
    offset += n;
  });
  gl.bindVertexArray(null);
  return { array, buffer, count: corners.length / all };
}

/** What each lamp can see, side by side in one picture of distances. */
function makeAtlas(gl: WebGL2RenderingContext) {
  const texture = gl.createTexture(), frame = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, TILE * 4, TILE * 4);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { texture, frame };
}

function makeBlock(gl: WebGL2RenderingContext, bytes: number) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.UNIFORM_BUFFER, buffer);
  gl.bufferData(gl.UNIFORM_BUFFER, bytes, gl.DYNAMIC_DRAW);
  return buffer;
}

export async function buildPicture(gl: WebGL2RenderingContext): Promise<() => boolean> {
  const { program, ready } = programMaker(gl);
  const { depthOnly, solid, glass, cloth, boards, haze, smooth, join, down, up, finish } = makePrograms(program);
  await wait(0);
  const things = makeSolids();
  const solids = makeShape(gl, things.corners, gl.STATIC_DRAW, [3, 3, 2]), rope = makeShape(gl, ropes, gl.DYNAMIC_DRAW, [3, 3, 2]);
  await wait(0);
  const drape = makeShape(gl, makeDrape(), gl.STATIC_DRAW, [2]);
  await wait(0);
  const air = makeCloud(gl), atlas = makeAtlas(gl);
  await ready();

  const blocks = [
    { name: 'Lights', data: lights, buffer: makeBlock(gl, lights.byteLength) },
    { name: 'Bodies', data: bodies, buffer: makeBlock(gl, bodies.byteLength) },
  ];
  for (const p of [depthOnly, solid, glass, cloth, boards, haze, join]) {
    p.use().whole('atlas', ATLAS_SLOT).whole('air', AIR_SLOT);
    blocks.forEach(({ name }, i) => {
      const at = gl.getUniformBlockIndex(p.handle, name);
      if (at !== gl.INVALID_INDEX) gl.uniformBlockBinding(p.handle, at, i);
    });
  }
  const targets = targetKeeper(gl);

  const into = (frame: WebGLFramebuffer | null, w: number, h: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.viewport(0, 0, w, h);
  };
  const intoTarget = (t: Target) => into(t.frame, t.w, t.h);
  const quad = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  const pixel = (t: { w: number; h: number }) => [1 / t.w, 1 / t.h];

  function drawDistances(lamps: Set<number>) {
    gl.activeTexture(gl.TEXTURE0 + ATLAS_SLOT);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindVertexArray(solids.array);
    gl.bindFramebuffer(gl.FRAMEBUFFER, atlas.frame);
    gl.enable(gl.SCISSOR_TEST);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.5, 4);
    depthOnly.use();
    for (const i of lamps) {
      const x = (i & 3) * TILE, y = (i >> 2) * TILE;
      gl.viewport(x, y, TILE, TILE);
      gl.scissor(x, y, TILE, TILE);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      depthOnly.matrix('cam', seenBy[i].camera).whole('base', 0);
      gl.drawArrays(gl.TRIANGLES, ...things.pieces);
    }
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.POLYGON_OFFSET_FILL);
  }

  /** Everything solid but the boards. */
  function drawThings(camera: Float32Array) {
    gl.bindVertexArray(solids.array);
    solid.use().matrix('cam', camera).vec3('paint[0]', PAINT).vec2('skin[0]', SKIN).whole('base', 0);
    gl.drawArrays(gl.TRIANGLES, ...things.pieces);
    solid.whole('base', CANS);
    gl.drawArraysInstanced(gl.TRIANGLES, ...things.can, N);
    solid.whole('base', FORKS);
    gl.drawArraysInstanced(gl.TRIANGLES, ...things.fork, N);
    solid.whole('base', FIXED);
    gl.bindVertexArray(rope.array);
    gl.drawArrays(gl.TRIANGLES, 0, ropesEnd / NUM);
    gl.bindVertexArray(solids.array);
    glass.use().matrix('cam', camera).vec4('glowing[0]', glowing).whole('base', CANS);
    gl.drawArraysInstanced(gl.TRIANGLES, ...things.glass, N);
    gl.bindVertexArray(drape.array);
    cloth.use().matrix('cam', camera);
    gl.drawArrays(gl.TRIANGLES, 0, drape.count);
  }

  // What the last picture was made from. When it is the same again, there is nothing to draw.
  const facts = [lights, bodies, glowing, pools].map(now => ({ now, before: new Float32Array(now.length) }));
  const stale = new Set<number>();   // the lamps whose picture of distances is out of date
  let drawn: Target | null = null;
  function changed() {
    if (!facts.some(({ now, before }) => differs(now, before, 0.0006))) return false;
    for (const { now, before } of facts) before.set(now);
    return true;
  }

  /** Draws the picture. false: nothing in it had changed. */
  function draw() {
    const shot = shotAt(seen.scroll), view = viewOf(shot);
    const { eye, forward } = view, frustum = lens(fieldOfView(), view.aspect, 0.3, 60);
    frustum[8] = -shot.slideX;
    frustum[9] = -shot.slideY;
    const camera = multiply(frustum, look(eye, [eye[0] + forward[0], eye[1] + forward[1], eye[2] + forward[2]]));

    setPieces(shot);
    for (const i of setLights(shot, view, hasMoved())) stale.add(i);
    const { stage: big, flat, whole, fog, clear, twin, glows } = targets();
    if (!changed() && whole === drawn && !stale.size) return false;
    drawn = whole;
    blocks.forEach(({ data, buffer }, i) => {
      gl.bindBufferBase(gl.UNIFORM_BUFFER, i, buffer);
      gl.bufferSubData(gl.UNIFORM_BUFFER, 0, data);
    });
    buildRopes(shot);
    gl.bindBuffer(gl.ARRAY_BUFFER, rope.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, ropes.subarray(0, ropesEnd));

    // 1. What each lamp can see.
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    drawDistances(stale);
    stale.clear();
    gl.activeTexture(gl.TEXTURE0 + ATLAS_SLOT);
    gl.bindTexture(gl.TEXTURE_2D, atlas.texture);
    gl.activeTexture(gl.TEXTURE0 + AIR_SLOT);
    gl.bindTexture(gl.TEXTURE_3D, air);

    // 2. The stage upside down, small, for the shine on the boards.
    intoTarget(twin);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawThings(multiply(camera, MIRROR));

    // 3. The stage.
    into(big.frame, big.w, big.h);
    gl.clearColor(0.002, 0.005, 0.01, 40);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawThings(camera);
    boards.use().matrix('cam', camera).vec2('px', pixel(big)).texture('twin', twin.texture, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, big.frame);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flat.frame);
    gl.blitFramebuffer(0, 0, big.w, big.h, 0, 0, big.w, big.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);

    // 4. The haze, and both together, with the light held down behind words.
    gl.disable(gl.DEPTH_TEST);
    intoTarget(fog);
    haze.use().vec2('px', pixel(fog)).texture('scene', flat.texture, 0);
    quad();
    intoTarget(clear);
    smooth.use().texture('src', fog.texture, 0);
    quad();
    intoTarget(whole);
    join.use().vec2('px', pixel(whole)).vec4('pool[0]', pools).number('tall', big.h)
      .number('thin', size.small ? 0.044 : 0.062).number('cap', size.small ? 0.08 : 0.13)
      .texture('scene', flat.texture, 0).texture('beams', clear.texture, 1);
    quad();

    // 5. The glow.
    down.use();
    glows.forEach((glow, i) => {
      intoTarget(glow);
      down.vec2('px', pixel(glow)).number('cut', i ? 0 : 1.1).texture('src', (i ? glows[i - 1] : whole).texture, 0);
      quad();
    });
    up.use();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = glows.length - 1; i > 0; i--) {
      intoTarget(glows[i - 1]);
      up.vec2('px', pixel(glows[i - 1])).vec2('sp', pixel(glows[i])).texture('src', glows[i].texture, 0);
      quad();
    }
    gl.disable(gl.BLEND);
    into(null, canvas.width, canvas.height);
    finish.use().vec2('px', pixel(big)).number('amount', 0.12).number('expo', 1.05)
      .texture('scene', whole.texture, 0).texture('glow', glows[0].texture, 1);
    quad();
    return true;
  }
  return draw;
}
