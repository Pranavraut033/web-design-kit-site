in vec3 P;
out vec4 o;
uniform sampler2D twin;
uniform vec2 px;

void main() {
  vec3 v = normalize(eye.xyz - P);
  vec2 q = P.xz;
  float wide = .42, id = floor(q.x / wide), x = fract(q.x / wide), len = 3.1,
    row = floor((q.y + hash(vec2(id, 3.)) * len) / len),
    y = fract((q.y + hash(vec2(id, 3.)) * len) / len);
  float fw = fwidth(q.x) / wide * 1.2;
  float gap = smoothstep(.0, .012 + fw, x) * smoothstep(.0, .012 + fw, 1. - x)
    * smoothstep(0., .004 + fwidth(q.y) / len, y);
  gap = mix(gap, .93, smoothstep(.15, .6, fw));

  float tone = .6 + .65 * hash(vec2(id, row)),
    grain = texture(air, vec3(q.x * 2.6, q.y * .16, id * .37)).r,
    worn = texture(air, vec3(q * .21, .4)).r,
    scuff = smoothstep(.62, .8, texture(air, vec3(q * vec2(1.1, .7), .8)).r);
  vec3 alb = vec3(.085, .058, .04) * tone * (.6 + .7 * grain) * mix(.3, 1., gap) + scuff * .02;
  float rough = clamp(.36 + .3 * worn - .1 * grain + .2 * (1. - gap), .25, .9);
  vec3 n = normalize(vec3((grain - .5) * .07 + (x - .5) * .03, 1., (texture(air, vec3(q * 1.9, .2)).r - .5) * .05));
  vec3 c = lit(P, n, v, alb, rough, 0., 0., true);
  float f = .05 + .95 * pow(1. - max(dot(n, v), 0.), 5.);

  vec2 u = gl_FragCoord.xy * px + n.xz * vec2(.16, .1);
  vec3 m = vec3(0.);
  for (int k = 0; k < 6; k++) {
    float a = float(k) * 2.4;
    m += texture(twin, u + vec2(cos(a), sin(a) * 1.8) * sqrt(float(k) + .3) * .006 * (.5 + rough)).rgb;
  }
  c += m / 6. * min(1., f * 2.2) * (1. - .6 * worn) * gap;
  c += alb * vec3(.06, .1, .17) * mood.y + dull(alb * 1.1, n, v);
  o = vec4(c, dot(P - eye.xyz, fwd.xyz));
}
