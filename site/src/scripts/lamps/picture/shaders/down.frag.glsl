#version 300 es
precision highp float;
uniform sampler2D src;
uniform vec2 px;
uniform float cut;
out vec4 o;

void main() {
  vec2 u = gl_FragCoord.xy * px;
  vec2 d = px * .5;
  vec3 c = (texture(src, u + d * vec2(-1, -1)).rgb + texture(src, u + d * vec2(1, -1)).rgb
    + texture(src, u + d * vec2(-1, 1)).rgb + texture(src, u + d).rgb) * .25;
  float l = max(c.r, max(c.g, c.b));
  o = vec4(c * (cut > 0. ? smoothstep(cut * .6, cut * 1.6, l) : 1.), 1.);
}
