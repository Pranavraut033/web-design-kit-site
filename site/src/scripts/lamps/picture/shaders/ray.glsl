vec3 ray(vec2 u) {
  return fwd.xyz
    + side.xyz * ((u.x * 2. - 1. - lens.z) * lens.x * lens.y)
    + vec3(0., 1., 0.) * ((u.y * 2. - 1. - lens.w) * lens.x);
}
