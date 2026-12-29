uniform sampler2DShadow atlas;
uniform sampler3D air;

float seen(int i, vec3 p) {
  vec4 q = Lm[i] * vec4(p, 1.);
  return texture(atlas, q.xyz / q.w);
}

// The key light shines all round, and what its picture does not show has nothing in the way.
bool outside(int i, vec4 q) {
  return i == 15 && (q.w < .5 || any(greaterThan(abs(q.xy / q.w - .875), vec2(.12))));
}

float seenSoft(int i, vec3 p, float r) {
  vec4 q = Lm[i] * vec4(p, 1.);
  if (outside(i, q)) return 1.;
  vec3 c = q.xyz / q.w;
  float s = 0.;
  for (int k = 0; k < 4; k++) {
    float a = float(k) * 2.4 + .6;
    s += texture(atlas, c + vec3(cos(a), sin(a), 0.) * sqrt(float(k) + .5) * r);
  }
  return s / 4.;
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453);
}

// Satin paint, brass or cloth under up to sixteen lamps.
vec3 lit(vec3 p, vec3 n, vec3 v, vec3 alb, float rough, float metal, float cloth, bool soft) {
  vec3 f0 = mix(vec3(.045), alb, metal), sum = vec3(0.);
  float a2 = rough * rough;
  a2 *= a2;
  float nv = max(dot(n, v), .04);
  for (int i = 0; i < 16; i++) {
    vec3 c = Lc[i].rgb;
    if (c.r + c.g + c.b < .004) continue;
    vec3 L = Lp[i].xyz - p;
    float d2 = dot(L, L);
    L *= inversesqrt(d2);
    float on = smoothstep(Lp[i].w, Ld[i].w, dot(-L, Ld[i].xyz));
    if (on <= 0.) continue;
    float nl = dot(n, L), wrap = cloth > 0. ? max(0., nl * .7 + .3) : max(nl, 0.);
    if (wrap <= 0.) continue;
    float s = soft || i == 15 ? seenSoft(i, p + n * .03, .0011) : seen(i, p + n * .03);
    if (s <= 0.) continue;
    vec3 h = normalize(L + v);
    float nh = max(dot(n, h), 0.), vh = max(dot(v, h), 0.), q = nh * nh * (a2 - 1.) + 1.,
      D = a2 / (3.1416 * q * q),
      G = .5 / mix(2. * max(nl, .02) * nv, max(nl, .02) + nv, a2 > 0. ? rough * rough : 0.);
    vec3 F = f0 + (1. - f0) * pow(1. - vh, 5.);
    if (i < 15) c *= .55;   // the key light says what is light and what is shade
    sum += c * on * s * exp(-sqrt(d2) * .05) / d2
      * (alb * (1. - metal) * wrap * .318 * (1. - F)
        + min(D * G * max(nl, 0.), 12.) * F * (1. - cloth)
        + cloth * alb * pow(1. - nv, 3.) * wrap * .9);
  }
  return sum;
}

// One work light on the ceiling: no colour, no side, no shadow.
vec3 dull(vec3 alb, vec3 n, vec3 v) {
  return vec3(dot(alb, vec3(.3, .59, .11))) * (.62 + .22 * n.y + .2 * max(dot(n, v), 0.)) * mood.x;
}

// What the paint mirrors: the blue house above, the warm bar of lamps, the dark boards.
vec3 room(vec3 r) {
  float up = r.y;
  return mix(vec3(.012, .01, .01), vec3(.03, .06, .12), smoothstep(-.2, .7, up)) * (.4 + .6 * mood.y)
    + vec3(1., .72, .42) * mood.y * .55 * exp(-pow((up - .42 - .12 * r.x * r.x) / .09, 2.))
    + vec3(.35, .4, .45) * mood.x * smoothstep(.1, .9, up) * .4;
}
