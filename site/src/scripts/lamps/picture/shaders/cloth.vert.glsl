layout(location=0) in vec2 a;
uniform mat4 cam;
out vec3 P, Nn;
out float hue;

vec3 at(vec2 q) {
  float s = q.x * 31., y = q.y * 9.5;
  float open = .55 + .45 * exp(-y * .35),
    f = (.24 * sin(s * 2.3 + .5 * sin(s * .31)) + .11 * sin(s * 5.17 + 1.3) + .3 * sin(s * .43 + .7)) * open
      + .035 * sin(s * 1.1 + y * .5) + .03 * sin(s * .37 + y * .3);
  float ang = q.x * 2.15, R = 8.6 + f;
  return vec3(sin(ang) * R, y, -cos(ang) * R + .4);
}

void main() {
  P = at(a);
  vec3 dx = at(a + vec2(.0009, 0.)) - P, dy = at(a + vec2(0., .01)) - P;
  Nn = normalize(cross(dx, dy));
  hue = a.x;
  gl_Position = cam * vec4(P, 1.);
}
