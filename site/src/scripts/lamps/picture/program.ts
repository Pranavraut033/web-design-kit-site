// Shaders into programs. They are handed over without waiting for the result; ready() asks for that.

export const wait = (ms: number) => new Promise<void>(done => setTimeout(done, ms));

export function programMaker(gl: WebGL2RenderingContext) {
  const made: { handle: WebGLProgram; parts: WebGLShader[] }[] = [];

  function compile(kind: GLenum, source: string) {
    const shader = gl.createShader(kind);
    if (!shader) throw new Error('lamps: no shader');        // the picture was lost while it was being built
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }

  function program(vertex: string, fragment: string) {
    const handle = gl.createProgram();
    const parts = ([[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const).map(([kind, source]) => {
      const shader = compile(kind, source);
      gl.attachShader(handle, shader);
      return shader;
    });
    gl.linkProgram(handle);
    made.push({ handle, parts });
    const found = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
      let place = found.get(name);
      if (place === undefined) found.set(name, place = gl.getUniformLocation(handle, name));
      return place;
    };
    return {
      handle,
      use() { gl.useProgram(handle); return this; },
      matrix(name: string, v: Float32Array) { gl.uniformMatrix4fv(at(name), false, v); return this; },
      whole(name: string, v: number) { gl.uniform1i(at(name), v); return this; },
      number(name: string, v: number) { gl.uniform1f(at(name), v); return this; },
      vec2(name: string, v: Float32List) { gl.uniform2fv(at(name), v); return this; },
      vec3(name: string, v: Float32List) { gl.uniform3fv(at(name), v); return this; },
      vec4(name: string, v: Float32List) { gl.uniform4fv(at(name), v); return this; },
      texture(name: string, texture: WebGLTexture, slot: number) {
        gl.activeTexture(gl.TEXTURE0 + slot);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(at(name), slot);
        return this;
      },
    };
  }

  /** The shaders are ready when the browser says so; only then is it asked whether they are right. */
  async function ready() {
    const asks = gl.getExtension('KHR_parallel_shader_compile');
    const busy = () => asks && !gl.isContextLost() && made.some(({ handle }) => !gl.getProgramParameter(handle,
      asks.COMPLETION_STATUS_KHR));
    while (busy()) await wait(30);
    for (const { handle, parts } of made) {
      if (gl.getProgramParameter(handle, gl.LINK_STATUS)) continue;
      throw new Error('lamps: ' + [gl.getProgramInfoLog(handle), ...parts.map(shader => gl.getShaderInfoLog(shader))].join(' '));
    }
  }
  return { program, ready };
}
