layout(location=0) in vec3 p;
layout(location=2) in vec3 k;
uniform int base;
uniform mat4 cam;

void main() {
  gl_Position = cam * (Pm[int(k.x) + base + gl_InstanceID] * vec4(p, 1.));
}
