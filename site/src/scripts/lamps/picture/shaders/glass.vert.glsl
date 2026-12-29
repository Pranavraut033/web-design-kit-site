layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
uniform int base;
uniform mat4 cam;
out vec3 P, F;
out vec2 q;
flat out int I;

void main() {
  mat4 m = Pm[base + gl_InstanceID];
  vec4 w = m * vec4(p, 1.);
  P = w.xyz;
  q = p.xy / .18;
  F = normalize(m[2].xyz);
  I = gl_InstanceID;
  gl_Position = cam * w;
}
