#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
precision highp sampler3D;

// mood: grey work light, how many lamps burn, nothing, haze
layout(std140) uniform Lights {
  mat4 Lm[16];
  vec4 Lp[16];
  vec4 Ld[16];
  vec4 Lc[16];
  vec4 eye, fwd, side, lens, mood;
};
