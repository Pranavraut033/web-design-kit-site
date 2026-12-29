#version 300 es
precision highp float;
uniform sampler2D src;
out vec4 o;

void main() {
  ivec2 q = ivec2(gl_FragCoord.xy), top = textureSize(src, 0) - 1;
  float z = texelFetch(src, q, 0).a, w = 0.;
  vec3 c = vec3(0.);
  for (int y = -1; y < 3; y++) for (int x = -1; x < 3; x++) {
    vec4 s = texelFetch(src, clamp(q + ivec2(x, y), ivec2(0), top), 0);
    float k = 1. / (.02 + abs(s.a - z) / z);
    c += s.rgb * k;
    w += k;
  }
  o = vec4(c / w, z);
}
