in vec3 P, Nn;
in float hue;
out vec4 o;

void main() {
  vec3 n = normalize(Nn), v = normalize(eye.xyz - P);
  if (dot(n, v) < 0.) n = -n;
  float nap = texture(air, P * vec3(2.1, .35, 2.1)).r;
  vec3 alb = vec3(.045, .13, .27) * (.75 + .5 * nap);
  vec3 c = lit(P, n, v, alb, .8, 0., 1., false) * 1.5;
  float foot = exp(-P.y * .42);
  c += alb * vec3(.35, .62, 1.) * foot * mood.y
    * (.35 + .65 * max(0., dot(n, normalize(vec3(-P.x * .2, -.35, 1.))))) * .85;
  c += alb * vec3(1., .55, .28) * foot * foot * mood.y * .35 * max(0., .5 + .5 * sin(hue * 9. + 1.));
  c += dull(alb * .62 + .012, n, v) * exp(-P.y * .07);
  o = vec4(c, dot(P - eye.xyz, fwd.xyz));
}
