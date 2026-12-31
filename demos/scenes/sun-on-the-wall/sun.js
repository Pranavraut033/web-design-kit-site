// Where the sun stands and how strong it is. No drawing in here, so it can be run and checked on its own.
export const PLACE = { lat: 50, lon: 15, zone: 1, day: 9796.5 }; // 28 October 2026, 0:00 UT; central European time, summer time is over
export const FACES = 175;                       // the window looks this way, degrees from north: nearly south
const R = Math.PI / 180;

// h: clock time in hours. The short formula of the Astronomical Almanac, good to about a hundredth of a degree.
export function sunAt(h, place = PLACE) {
  const n = place.day + (h - place.zone) / 24, L = 280.46 + 0.9856474 * n, g = (357.528 + 0.9856003 * n) * R;  // days since noon on 1 January 2000
  const far = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, tilt = (23.439 - 4e-7 * n) * R, dec = Math.asin(Math.sin(tilt) * Math.sin(far));
  const H = ((18.697374558 + 24.06570982441908 * n) % 24 * 15 + place.lon) * R - Math.atan2(Math.cos(tilt) * Math.sin(far), Math.cos(far)), lat = place.lat * R;
  const up = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H);
  const south = Math.sin(lat) * Math.cos(dec) * Math.cos(H) - Math.cos(lat) * Math.sin(dec), west = Math.cos(dec) * Math.sin(H);
  let alt = Math.asin(up) / R;
  alt += alt > -0.9 ? 1.02 / Math.tan((alt + 10.3 / (alt + 5.11)) * R) / 60 : 0; // the air bends low light upwards (Saemundsson)
  return { alt, az: 180 + Math.atan2(west, south) / R, dec: dec / R };
}
// first and last moment the upper edge of the sun is above a flat horizon
export function riseAndSet() {
  const cross = (a, b) => { for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if ((sunAt(m).alt > -0.27) === (sunAt(b).alt > -0.27)) b = m; else a = m; } return (a + b) / 2; };
  return [cross(3, 12), cross(21, 12)];
}
// direct sunlight on a surface turned to the sun, thousands of lux in red, green, blue: what is left after the air
export function sunColour(alt) {
  if (alt < -0.4) return [0, 0, 0];
  const a = Math.max(alt, 0), m = 1 / (Math.sin(a * R) + 0.50572 * (a + 6.07995) ** -1.6364); // Kasten and Young: 1 overhead, 38 at the horizon
  const thin = [0.155, 0.2, 0.3];                 // lost once through clear air and light haze; broad red, green and blue, so the low sun is orange, not laser red
  const disc = Math.min(1, Math.max(0, (alt + 0.27) / 0.53));                                 // the disc itself rising over the edge
  return thin.map((k, i) => [128, 128, 138][i] * Math.exp(-k * m) * disc);
}
// light from the clear sky on open ground, thousands of lux, from bright day down to the end of dusk
const SKY = [[-9, 0.0004], [-6, 0.0035], [-4, 0.028], [-2, 0.16], [0, 0.55], [2, 1.25], [5, 2.9], [10, 5.6], [20, 9.6], [30, 12.6]];
export function skyLight(alt) {
  const i = Math.min(SKY.length - 2, Math.max(0, SKY.findIndex((s) => s[0] > alt) - 1)), [a, x] = SKY[i], [b, y] = SKY[i + 1];
  return Math.exp(Math.log(x) + (Math.log(y) - Math.log(x)) * Math.min(1, Math.max(0, (alt - a) / (b - a))));
}
// unit vector to the sun in the room: x out through the window, y up, z away from the far wall
export function toSun(h) {
  const { alt, az } = sunAt(h), d = (az - FACES) * R, c = Math.cos(alt * R);
  return [c * Math.cos(d), Math.sin(alt * R), c * Math.sin(d)];
}
export const clockText = (h) => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
