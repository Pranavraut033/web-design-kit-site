in vec3 P, Nn, Q;
flat in int C;
out vec4 o;
uniform vec3 paint[6];
uniform vec2 skin[6];

void main() {
  vec3 n = normalize(Nn), v = normalize(eye.xyz - P);
  float z = dot(P - eye.xyz, fwd.xyz);
  if (dot(n, v) < 0. && C == 5) n = -n;
  vec3 alb = paint[C];
  float rough = skin[C].x, metal = skin[C].y;
  float smear = texture(air, Q * vec3(.9, .5, .9)).r, grain = texture(air, Q * 6.3).r;
  rough *= .88 + .24 * smear;
  alb *= .95 + .07 * grain;
  n = normalize(n + (vec3(grain, smear, texture(air, Q * 5.1 + .3).r) - .5) * .012);

  vec3 c = lit(P, n, v, alb, rough, metal, 0., false), r = reflect(-v, n), f0 = mix(vec3(.045), alb, metal);
  float f = pow(1. - max(dot(n, v), 0.), 5.);
  c += room(r) * (f0 + (1. - f0) * f * .5 * (1. - rough));
  c += alb * (1. - metal) * (vec3(.022, .034, .055) * (.6 + .4 * n.y)
    + vec3(.05, .03, .015) * max(-n.y, 0.)
    + vec3(.2, .17, .14) * max(dot(n, v), 0.)) * mood.y;
  c += dull(alb, n, v);
  if (C >= 4) c = min(c, vec3(1.6));
  o = vec4(c, z);
}
