// Small sums that everything on the stage uses. No page and no picture in here.

export type Vec3 = [x: number, y: number, z: number];

export const TAU = 6.28319;
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const mix3 = (a: Vec3, b: Vec3, k: number): Vec3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
export const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v));
export const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));
/** The share of the way that is covered in `seconds`. */
export const near = (seconds: number, tau: number) => 1 - Math.exp(-seconds / tau);

export const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: Vec3): Vec3 => {
  const length = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};
