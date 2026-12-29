out vec3 P;
uniform mat4 cam;

void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  P = vec3(q.x * 18., 0., q.y * 14. + 1.);
  gl_Position = cam * vec4(P, 1.);
}
