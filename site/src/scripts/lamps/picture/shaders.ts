// All programs of the picture, put together from the parts in shaders/. HEAD brings the version line, so it is always first.
import type { programMaker } from './program.ts';
import BODIES from './shaders/bodies.glsl?raw';
import boardsFrag from './shaders/boards.frag.glsl?raw';
import boardsVert from './shaders/boards.vert.glsl?raw';
import clothFrag from './shaders/cloth.frag.glsl?raw';
import clothVert from './shaders/cloth.vert.glsl?raw';
import depthFrag from './shaders/depth.frag.glsl?raw';
import depthVert from './shaders/depth.vert.glsl?raw';
import downFrag from './shaders/down.frag.glsl?raw';
import finishFrag from './shaders/finish.frag.glsl?raw';
import glassFrag from './shaders/glass.frag.glsl?raw';
import glassVert from './shaders/glass.vert.glsl?raw';
import hazeFrag from './shaders/haze.frag.glsl?raw';
import HEAD from './shaders/head.glsl?raw';
import joinFrag from './shaders/join.frag.glsl?raw';
import LIGHT from './shaders/light.glsl?raw';
import QUAD from './shaders/quad.vert.glsl?raw';
import RAY from './shaders/ray.glsl?raw';
import smoothFrag from './shaders/smooth.frag.glsl?raw';
import solidFrag from './shaders/solid.frag.glsl?raw';
import solidVert from './shaders/solid.vert.glsl?raw';
import upFrag from './shaders/up.frag.glsl?raw';

export const makePrograms = (program: ReturnType<typeof programMaker>['program']) => ({
  depthOnly: program(HEAD + BODIES + depthVert, depthFrag),
  solid: program(HEAD + BODIES + solidVert, HEAD + LIGHT + solidFrag),
  glass: program(HEAD + BODIES + glassVert, HEAD + glassFrag),
  cloth: program(HEAD + clothVert, HEAD + LIGHT + clothFrag),
  boards: program(HEAD + boardsVert, HEAD + LIGHT + boardsFrag),
  haze: program(QUAD, HEAD + LIGHT + RAY + hazeFrag),
  smooth: program(QUAD, smoothFrag),
  join: program(QUAD, HEAD + RAY + joinFrag),
  // The glow: bright parts are halved in size six times and added up again. Then everything is brought into the range of a screen.
  down: program(QUAD, downFrag),
  up: program(QUAD, upFrag),
  finish: program(QUAD, finishFrag),
});
