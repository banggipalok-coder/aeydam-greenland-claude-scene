// Mesin WebGL2 mini, tanpa library. Matriks kolom-mayor.
export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(...a), norm: (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};
export const mat = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
  persp(fov, asp, n, f) { const t = 1 / Math.tan(fov * Math.PI / 360); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); },
  ortho(e, n, f) { return new Float32Array([1 / e, 0, 0, 0, 0, 1 / e, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]); },
  view(pos, look, roll = 0) {
    const z = V.norm(V.sub(pos, look)); let x = V.norm(V.cross(Math.abs(z[1]) > .999 ? [0, 0, 1] : [0, 1, 0], z)), y = V.cross(z, x);
    if (roll) { const c = Math.cos(roll), s = Math.sin(roll), x2 = V.add(V.mul(x, c), V.mul(y, s)); y = V.add(V.mul(y, c), V.mul(x, -s)); x = x2; }
    const m = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, pos), -V.dot(y, pos), -V.dot(z, pos), 1]); return { m, x, y, z };
  },
  trs(p, ry, s, rx = 0, rz = 0) { // Ry * Rx * Rz * S
    const [cy, sy, cx, sx, cz, sz] = [Math.cos(ry), Math.sin(ry), Math.cos(rx), Math.sin(rx), Math.cos(rz), Math.sin(rz)], S = Array.isArray(s) ? s : [s, s, s];
    return [(cy * cz + sy * sx * sz) * S[0], cx * sz * S[0], (-sy * cz + cy * sx * sz) * S[0], 0, (-cy * sz + sy * sx * cz) * S[1], cx * cz * S[1], (sy * sz + cy * sx * cz) * S[1], 0, sy * cx * S[2], -sx * S[2], cy * cx * S[2], 0, p[0], p[1], p[2], 1];
  },
};
export const rng = (seed) => { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };

export function makeGL(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, alpha: false });
  if (!gl) throw new Error('WebGL2 tidak tersedia');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('EXT_color_buffer_float tidak tersedia');
  gl.getExtension('OES_texture_float_linear');
  const G = { gl };
  G.prog = (vs, fs, name = '') => {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(t); gl.shaderSource(s, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n' + src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader ' + name + ': ' + gl.getShaderInfoLog(s)); gl.attachShader(p, s);
    }
    ['aP', 'aN', 'aU', 'aM', 'iM0', 'iM1', 'iM2', 'iM3', 'iC'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link ' + name + ': ' + gl.getProgramInfoLog(p));
    const loc = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i); loc[u.name.replace('[0]', '')] = { l: gl.getUniformLocation(p, u.name), t: u.type, n: u.size }; }
    return { p, loc };
  };
  G.use = (P, U) => { gl.useProgram(P.p); P.unit = 0; G.set(P, U); };
  G.set = (P, U) => {
    for (const k in U) { const L = P.loc[k]; if (!L) continue; const v = U[k];
      switch (L.t) {
        case gl.FLOAT: L.n > 1 ? gl.uniform1fv(L.l, v) : gl.uniform1f(L.l, v); break;
        case gl.INT: case gl.BOOL: gl.uniform1i(L.l, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(L.l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(L.l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(L.l, v); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(L.l, false, v); break;
        case gl.SAMPLER_2D: { L.u = L.u ?? (P.nu = (P.nu ?? -1) + 1); gl.activeTexture(gl.TEXTURE0 + L.u); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(L.l, L.u); break; }
      } }
  };
  /** v: Float32Array per titik [pos3, normal3, uv2, mat4]; idx: Uint32Array; inst: [mat4 + warna4] */
  G.mesh = (v, idx, inst) => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 4, 32]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 48, o); });
    const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    const M = { vao, n: idx.length, count: 0 };
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib);
    for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(4 + i); gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 80, i * 16); gl.vertexAttribDivisor(4 + i, 1); }
    M.inst = (a) => { gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, a instanceof Float32Array ? a : new Float32Array(a), gl.DYNAMIC_DRAW); M.count = a.length / 20; };
    M.titik = (a) => { gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW); };
    M.inst(inst || [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 1, 1, 1]); return M;
  };
  G.draw = (M) => { if (!M.count) return; gl.bindVertexArray(M.vao); gl.drawElementsInstanced(gl.TRIANGLES, M.n, gl.UNSIGNED_INT, 0, M.count); };
  G.tex = (src, o = {}) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (src && src.data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, src.w, src.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src.data);
    else if (src) { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); }
    if (src) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const w = o.clamp ? gl.CLAMP_TO_EDGE : gl.REPEAT; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); return t;
  };
  G.depthTex = (w, h, cmp) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT32F, w, h, 0, gl.DEPTH_COMPONENT, gl.FLOAT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t;
  };
  G.fbo = (w, h, o = {}) => {
    const F = { w, h, f: gl.createFramebuffer() }; gl.bindFramebuffer(gl.FRAMEBUFFER, F.f);
    if (o.color !== false) { F.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, F.t); o.ldr ? gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null) : gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, F.t, 0); } else { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
    if (o.depth) { F.d = G.depthTex(w, h); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, F.d, 0); }
    const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (st !== gl.FRAMEBUFFER_COMPLETE) throw new Error('fbo ' + st); return F;
  };
  G.bind = (F) => { gl.bindFramebuffer(gl.FRAMEBUFFER, F ? F.f : null); gl.viewport(0, 0, F ? F.w : canvas.width, F ? F.h : canvas.height); };
  const fsv = gl.createVertexArray(); G.full = () => { gl.bindVertexArray(fsv); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  G.FSV = `out vec2 vU; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vU=p*.5+.5; gl_Position=vec4(p,0.,1.);} `;
  return G;
}
