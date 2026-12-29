#version 300 es
precision highp float;
uniform sampler2D src;
uniform vec2 px;
uniform vec2 sp;
out vec4 o;

void main() {
  vec2 u = gl_FragCoord.xy * px;
  vec3 c = texture(src, u).rgb * 4.;
  for (int i = 0; i < 4; i++) {
    vec2 a = i == 0 ? vec2(1, 0) : i == 1 ? vec2(-1, 0) : i == 2 ? vec2(0, 1) : vec2(0, -1);
    c += texture(src, u + a * sp).rgb * 2.;
    vec2 b = i == 0 ? vec2(1, 1) : i == 1 ? vec2(-1, 1) : i == 2 ? vec2(1, -1) : vec2(-1, -1);
    c += texture(src, u + b * sp).rgb;
  }
  o = vec4(c / 16., 1.);
}
