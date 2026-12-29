in vec3 P, F;
in vec2 q;
flat in int I;
out vec4 o;
uniform vec4 glowing[16];

void main() {
  vec3 v = normalize(eye.xyz - P);
  float r = length(q), face = max(dot(F, v), 0.), rings = .8 + .2 * cos(r * 22.),
    coil = exp(-pow(abs(q.y + .12 * sin(q.x * 26.)) / .13, 2.)) * smoothstep(.5, .3, abs(q.x));
  vec3 g = glowing[I].rgb;
  vec3 c = g * (rings * (1.1 - .6 * r * r) * (.35 + 5. * pow(face, 7.)) + coil * 3.5)
    + vec3(.012, .016, .022) * (rings * .4 + .6) * (1. + mood.x * 5.);
  o = vec4(c, dot(P - eye.xyz, fwd.xyz));
}
