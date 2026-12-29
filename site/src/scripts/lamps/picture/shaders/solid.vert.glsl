layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
layout(location=2) in vec3 k;
uniform int base;
uniform mat4 cam;
out vec3 P, Nn, Q;
flat out int C;

void main() {
  mat4 m = Pm[int(k.x) + base + gl_InstanceID];
  vec4 w = m * vec4(p, 1.);
  P = w.xyz;
  Q = p;
  Nn = mat3(m) * n;
  C = int(k.y);
  gl_Position = cam * w;
}
