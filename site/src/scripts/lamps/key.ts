// The key light: the one light behind everything on the page. It is never seen and never moves: up on the left, outside the picture.
// It lights the pieces and Manbun. The shadows of the cards and buttons fall the same way, as fixed tokens (--shadow-* in tokens.css).
import type { Vec3 } from './maths.ts';

/** Its place on the stage. */
export const KEY_AT: Vec3 = [-6, 9, 7];
/** The way to it from anywhere on the screen (y down, 1 long). */
export const TO_KEY = { x: -0.62, y: -0.78 };
