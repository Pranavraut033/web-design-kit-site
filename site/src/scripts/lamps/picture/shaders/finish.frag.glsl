#version 300 es
precision highp float;
uniform sampler2D scene, glow;
uniform vec2 px;
uniform float amount, expo;
out vec4 o;

float h(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec2 u = gl_FragCoord.xy * px;
  vec3 c = (texture(scene, u).rgb + texture(glow, u).rgb * amount) * expo;
  c = clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.);
  c = pow(c, vec3(1. / 2.2));
  o = vec4(c + (h(gl_FragCoord.xy) - .5) / 160., 1.);   // the grain hides bands in the fog
}
