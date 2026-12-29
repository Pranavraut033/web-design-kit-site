uniform sampler2D scene, beams;
uniform vec2 px;
uniform vec4 pool[10];
uniform float tall, thin, cap;
out vec4 o;

void main() {
  vec2 u = gl_FragCoord.xy * px;
  vec4 s = texture(scene, u);
  float z = min(s.a, 40.);
  vec3 D = ray(u);
  float h = eye.y + D.y * z, f = 1. - exp(-pow(z * thin, 2.));
  f *= .55 + .45 * exp(-max(h, 0.) * .35);
  vec3 blue = vec3(.012, .03, .062) * mood.y + vec3(.004, .008, .015), c = s.rgb * exp(-z * .028);
  c = mix(c, blue + vec3(.05, .053, .057) * mood.x, f * (.9 - .45 * mood.x));

  vec2 g = u * vec2(textureSize(beams, 0)) - .5;
  ivec2 q = ivec2(floor(g)), top = textureSize(beams, 0) - 1;
  g -= vec2(q);
  vec3 b = vec3(0.);
  float w = 0.;
  for (int k = 0; k < 4; k++) {
    ivec2 d = ivec2(k & 1, k >> 1);
    vec4 t = texelFetch(beams, clamp(q + d, ivec2(0), top), 0);
    vec2 e = mix(1. - g, g, vec2(d));
    float m = (e.x * e.y + .001) / (.01 + abs(t.a - z) / z);
    b += t.rgb * m;
    w += m;
  }
  c += b / w;

  // Where words stand, strong light is held down and weak light is left alone, so there is no patch to see.
  vec2 at = vec2(gl_FragCoord.x, tall - gl_FragCoord.y) / tall;
  float m = 0.;
  for (int i = 0; i < 10; i++) {
    vec2 d = max(abs(at - pool[i].xy) - pool[i].zw, 0.) / .1;
    m = max(m, step(.001, pool[i].z) * exp(-dot(d, d)));
  }
  float l = max(c.r, max(c.g, c.b));
  c *= mix(1., cap / (cap + l), m);
  o = vec4(c, 1.);
}
