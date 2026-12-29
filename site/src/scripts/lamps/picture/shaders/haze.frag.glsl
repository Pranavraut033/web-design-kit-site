// For each lamp, find where the line of sight is inside its cone, and add up the light there. Things in the way cut shafts out of it.
uniform sampler2D scene;
uniform vec2 px;
out vec4 o;

void main() {
  vec2 u = gl_FragCoord.xy * px;
  vec3 D = ray(u);
  float z = min(texture(scene, u).a, 24.), l = length(D), far = z * l;
  D /= l;
  vec3 E = eye.xyz, sum = vec3(0.);
  ivec2 g = ivec2(gl_FragCoord.xy) & 3;
  float b = (float((g.x ^ g.y) & 1) * 2. + float(g.y & 1)) * 4.
    + float(((g.x ^ g.y) >> 1) & 1) * 2. + float((g.y >> 1) & 1);
  b = (b + .5) / 16.;
  if (D.y < 0.) far = min(far, -E.y / D.y);

  for (int i = 0; i < 15; i++) {
    vec3 col = Lc[i].rgb;
    if (col.r + col.g + col.b < .02) continue;
    vec3 A = Ld[i].xyz, co = E - Lp[i].xyz;
    float c2 = Lp[i].w * Lp[i].w, da = dot(D, A), ca = dot(co, A), a = da * da - c2,
      h = da * ca - dot(D, co) * c2, c = ca * ca - dot(co, co) * c2, q = h * h - a * c;
    if (q < 0.) continue;
    q = sqrt(q);
    float t0 = (-h - q) / a, t1 = (-h + q) / a, lo = min(t0, t1), hi = max(t0, t1);
    if (a > 0.) {
      if (da > 0.) { lo = hi; hi = far; }
      else hi = lo, lo = 0.;
    }
    lo = max(lo, 0.);
    hi = min(hi, far);
    if (hi <= lo) continue;
    if (ca + da * (lo + hi) * .5 < 0.) continue;

    const int S = 6;
    float dt = (hi - lo) / float(S), got = 0.;
    for (int k = 0; k < S; k++) {
      float t = lo + (float(k) + b) * dt;
      vec3 p = E + D * t, w = p - Lp[i].xyz;
      float d2 = dot(w, w), inv = inversesqrt(d2), cs = dot(w, A) * inv,
        on = smoothstep(Lp[i].w, mix(Lp[i].w, Ld[i].w, .9), cs);
      if (on <= 0.) continue;
      on *= on * (.55 + .45 * smoothstep(Ld[i].w, 1., cs));
      float thick = (.42 + .75 * exp(-max(p.y, 0.) * .8))
        * (.1 + 2.1 * texture(air, p * vec3(.115, .15, .115)).r
          * texture(air, p * .31).r * 2.);
      float co2 = -dot(w, D) * inv, ph = .42 + .4 / pow(1.42 - 1.18 * co2, 1.5);
      got += on * thick * ph * seen(i, p) * exp(-.07 * (t + d2 * inv)) / (d2 + .25);
    }
    sum += col * Lc[i].w * got * dt;
  }
  o = vec4(sum * mood.w, z);
}
