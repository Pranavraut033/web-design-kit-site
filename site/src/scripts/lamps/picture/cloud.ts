// A block of cloud that repeats, for the haze and for the grain of everything.
import { clamp, mix } from '../maths.ts';

const S = 40;

function cloudBlock() {
  const sum = new Float32Array(S ** 3), out = new Uint8Array(S ** 3);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [n, amount] of [[4, 0.55], [8, 0.3], [20, 0.15]]) {
    const grid = Float32Array.from({ length: n ** 3 }, random);
    /** Between which two points of the grid each cell lies, and how far. */
    const line = Array.from({ length: S }, (_, v) => {
      const i = Math.floor(v / S * n), t = v / S * n - i;
      return [i, (i + 1) % n, t * t * (3 - 2 * t)];
    });
    let q = 0;
    for (const [z0, z1, tz] of line) for (const [y0, y1, ty] of line) for (const [x0, x1, tx] of line) {
      const at = (y: number, z: number) => {
        const row = (y + z * n) * n;
        return grid[row + x0] + (grid[row + x1] - grid[row + x0]) * tx;
      };
      const a = at(y0, z0), b = at(y0, z1);
      sum[q++] += amount * mix(a + (at(y1, z0) - a) * ty, b + (at(y1, z1) - b) * ty, tz);
    }
  }
  sum.forEach((v, i) => { out[i] = clamp((v - 0.28) / 0.44) * 255; });
  return out;
}

export function makeCloud(gl: WebGL2RenderingContext) {
  const texture = gl.createTexture(), block = cloudBlock();
  gl.bindTexture(gl.TEXTURE_3D, texture);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, S, S, S, 0, gl.RED, gl.UNSIGNED_BYTE, block);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR);
  return texture;
}
