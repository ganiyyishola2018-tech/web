import { CELLS, SPECKS } from "./sim";

const HEAD = "#version 300 es\nprecision highp float;\n";
/**
 * A cell is one flat card facing the camera. A stretched sphere always looks like an ellipse, so the card is that ellipse
 * and the shading comes from the distance to its centre. Blur is part of the card, which gives depth of field for free.
 */
const CELL_V = `${HEAD}
layout(location=0) in vec2 corner; layout(location=1) in vec3 at; layout(location=2) in vec4 shape; layout(location=3) in vec4 tint; layout(location=4) in float haze;
uniform vec2 lens; out vec2 q; out vec4 vTint; out float vBlur, vHaze;
void main(){ float pad = 1.06 + shape.w * 1.2; vec2 p = corner * pad * shape.x; q = corner * pad; p.y = corner.y * pad * shape.y;
  float c = cos(shape.z), s = sin(shape.z); vec2 o = at.xy + mat2(c, s, -s, c) * p;
  gl_Position = vec4(o * lens, 0.0, -at.z); vTint = tint; vBlur = shape.w; vHaze = haze; }`;
const CELL_F = `${HEAD}
in vec2 q; in vec4 vTint; in float vBlur, vHaze; out vec4 color;
void main(){ float r = length(q), aa = fwidth(r), soft = vBlur + aa, cover = 1.0 - smoothstep(1.0 - soft, 1.0 + soft, r); if (cover <= 0.0) discard;
  float z = sqrt(max(0.0, 1.0 - min(r, 1.0) * min(r, 1.0))), e = 1.0 - z, heat = vTint.a, blurry = clamp(vBlur * 2.6, 0.0, 1.0);
  float rim = mix(pow(e, 3.0), 0.55 * exp(-pow((r - 0.86) / (0.2 + vBlur), 2.0)), blurry) * (1.05 + 0.45 * heat);
  float membrane = pow(e, 9.0) * (1.0 - blurry) * 0.7;
  float nucleus = exp(-dot(q - vec2(0.1, 0.08), q - vec2(0.1, 0.08)) / (0.075 + vBlur * 0.2)) * (0.34 + 0.6 * heat) * (1.0 - 0.45 * blurry);
  vec3 light = vTint.rgb * (0.02 + 1.35 * rim + 1.2 * nucleus + 0.1 * heat) + mix(vTint.rgb, vec3(1.0), 0.45) * membrane;
  light = mix(light, vec3(0.012, 0.031, 0.039), vHaze);
  color = vec4(light * cover, cover * 0.8); }`;
const SPECK_V = `${HEAD}
layout(location=0) in vec3 at; layout(location=1) in vec3 tint; layout(location=2) in vec2 look; uniform vec2 lens; uniform float height; out vec3 c;
void main(){ gl_Position = vec4(at.xy * lens, 0.0, -at.z); float px = look.y * lens.y * height / max(0.1, -at.z); gl_PointSize = clamp(px, 1.6, 14.0); c = tint * look.x * min(1.0, px / 1.6) * smoothstep(1.5, 5.0, -at.z); }`;
const SPECK_F = `${HEAD}in vec3 c; out vec4 color; void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; color = vec4(c * exp(-dot(p, p) * 2.6), 0.0); }`;
const FULL_V = `${HEAD}out vec2 uv; void main(){ uv = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0); }`;
const GROUND_F = `${HEAD}in vec2 uv; uniform vec2 aspect; uniform float burst; out vec4 color;
void main(){ float d = length((uv - vec2(0.5, 0.54)) * aspect); color = vec4(mix(vec3(0.0118, 0.0196, 0.0275), vec3(0.016, 0.052, 0.068) + burst * vec3(0.0, 0.03, 0.018), exp(-d * d * 3.2)), 1.0); }`;
const BLUR_F = `${HEAD}in vec2 uv; uniform sampler2D src; uniform vec2 dir; uniform float cut; out vec4 color;
vec3 get(vec2 p){ vec3 c = texture(src, p).rgb; float m = max(c.r, max(c.g, c.b)); return c * smoothstep(cut, cut + 0.45, m + step(cut, 0.0)); }
void main(){ vec3 s = get(uv) * 0.227; s += (get(uv + dir * 1.385) + get(uv - dir * 1.385)) * 0.316; s += (get(uv + dir * 3.231) + get(uv - dir * 3.231)) * 0.0703; color = vec4(s, 1.0); }`;
const LAST_F = `${HEAD}in vec2 uv; uniform sampler2D src, glow; uniform float burst, time; out vec4 color;
float hash(vec2 p){ vec3 a = fract(vec3(p.xyx) * 0.1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
void main(){ vec2 c = uv - 0.5; float r2 = dot(c, c); vec2 k = c * r2 * (0.024 + 0.016 * burst);
  vec3 s = vec3(texture(src, uv + k).r, texture(src, uv).g, texture(src, uv - k).b) + texture(glow, uv).rgb * (0.30 + 0.30 * burst) * 2.2;
  float m = max(s.r, max(s.g, s.b)); s += max(0.0, m - 1.0) * 0.3;
  s *= 1.0 - 0.62 * smoothstep(0.12, 0.62, length(c * vec2(1.0, 0.92)) * 0.9);
  s += (hash(gl_FragCoord.xy + fract(time) * 431.0) - 0.5) * 0.034; color = vec4(s, 1.0); }`;

type Target = { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number };
export class Renderer {
  /** Per cell: centre, half length, half width, angle, blur, colour, heat, haze. Sorted from far to near by the caller. */
  cells = new Float32Array(CELLS * 12); specks = new Float32Array(SPECKS * 8); behind = 0;
  private g: WebGL2RenderingContext; private cell; private speck; private ground; private blur; private last;
  private cellBuf; private speckBuf; private cellVao; private speckVao; private none; private hdr: boolean; private targets: Target[] = [];
  constructor(canvas: HTMLCanvasElement) {
    const g = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance" });
    if (!g) throw new Error("WebGL2 is not available");
    this.g = g; this.hdr = !!g.getExtension("EXT_color_buffer_float") || !!g.getExtension("EXT_color_buffer_half_float");
    this.cell = this.program(CELL_V, CELL_F); this.speck = this.program(SPECK_V, SPECK_F); this.ground = this.program(FULL_V, GROUND_F); this.blur = this.program(FULL_V, BLUR_F); this.last = this.program(FULL_V, LAST_F);
    this.none = g.createVertexArray(); this.cellVao = g.createVertexArray(); g.bindVertexArray(this.cellVao);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    this.cellBuf = this.attributes(this.cells, 48, [[1, 3, 0], [2, 4, 12], [3, 4, 28], [4, 1, 44]], 1);
    this.speckVao = g.createVertexArray(); g.bindVertexArray(this.speckVao); this.speckBuf = this.attributes(this.specks, 32, [[0, 3, 0], [1, 3, 12], [2, 2, 24]], 0);
  }
  private attributes(data: Float32Array, stride: number, list: number[][], divisor: number) {
    const g = this.g, b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, data.byteLength, g.DYNAMIC_DRAW);
    for (const [at, size, offset] of list) { g.enableVertexAttribArray(at); g.vertexAttribPointer(at, size, g.FLOAT, false, stride, offset); g.vertexAttribDivisor(at, divisor); }
    return b;
  }
  private program(vert: string, frag: string) {
    const g = this.g, p = g.createProgram(), all: Record<string, WebGLUniformLocation | null> = {};
    for (const [type, text] of [[g.VERTEX_SHADER, vert], [g.FRAGMENT_SHADER, frag]] as const) { const s = g.createShader(type)!; g.shaderSource(s, text); g.compileShader(s); g.attachShader(p, s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s) ?? "shader"); g.deleteShader(s); }
    g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p) ?? "program");
    for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i)!.name; all[n] = g.getUniformLocation(p, n); }
    return { p, u: all };
  }
  resize(w: number, h: number) {
    const g = this.g; g.canvas.width = w; g.canvas.height = h;
    for (const t of this.targets) { g.deleteTexture(t.tex); g.deleteFramebuffer(t.fbo); }
    const q = (n: number) => Math.max(1, Math.round(n / 4));
    this.targets = [[w, h], [q(w), q(h)], [q(w), q(h)]].map(([tw, th]) => {
      const tex = g.createTexture()!, fbo = g.createFramebuffer()!; g.bindTexture(g.TEXTURE_2D, tex);
      g.texImage2D(g.TEXTURE_2D, 0, this.hdr ? g.RGBA16F : g.RGBA8, tw, th, 0, g.RGBA, this.hdr ? g.HALF_FLOAT : g.UNSIGNED_BYTE, null);
      for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
      g.bindFramebuffer(g.FRAMEBUFFER, fbo); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tex, 0); return { tex, fbo, w: tw, h: th };
    });
  }
  draw(lens: number, burst: number, time: number) {
    const g = this.g, [scene, a, b] = this.targets, ratio = scene.w / scene.h;
    const to = (t: Target | null) => { g.bindFramebuffer(g.FRAMEBUFFER, t?.fbo ?? null); g.viewport(0, 0, t?.w ?? scene.w, t?.h ?? scene.h); };
    const full = () => { g.bindVertexArray(this.none); g.drawArrays(g.TRIANGLES, 0, 3); };
    to(scene); g.disable(g.BLEND); g.useProgram(this.ground.p); g.uniform2f(this.ground.u.aspect, Math.max(1, ratio), Math.max(1, 1 / ratio)); g.uniform1f(this.ground.u.burst, burst); full();
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    g.bindBuffer(g.ARRAY_BUFFER, this.speckBuf); g.bufferSubData(g.ARRAY_BUFFER, 0, this.specks); g.bindBuffer(g.ARRAY_BUFFER, this.cellBuf); g.bufferSubData(g.ARRAY_BUFFER, 0, this.cells);
    const specks = (from: number, n: number) => { g.useProgram(this.speck.p); g.uniform2f(this.speck.u.lens, lens / ratio, lens); g.uniform1f(this.speck.u.height, scene.h); g.bindVertexArray(this.speckVao); g.drawArrays(g.POINTS, from, n); };
    specks(0, this.behind);
    g.useProgram(this.cell.p); g.uniform2f(this.cell.u.lens, lens / ratio, lens); g.bindVertexArray(this.cellVao); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, CELLS);
    specks(this.behind, SPECKS - this.behind);
    g.disable(g.BLEND); g.useProgram(this.blur.p); g.activeTexture(g.TEXTURE0); g.uniform1i(this.blur.u.src, 0);
    const blur = (from: Target, into: Target, x: number, y: number, cut: number) => { to(into); g.bindTexture(g.TEXTURE_2D, from.tex); g.uniform2f(this.blur.u.dir, x / into.w, y / into.h); g.uniform1f(this.blur.u.cut, cut); full(); };
    blur(scene, a, 1, 0, 0.42); blur(a, b, 0, 1, 0); blur(b, a, 2.2, 0, 0); blur(a, b, 0, 2.2, 0); blur(b, a, 4, 0, 0); blur(a, b, 0, 4, 0);
    to(null); g.useProgram(this.last.p); g.bindTexture(g.TEXTURE_2D, scene.tex); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, b.tex);
    g.uniform1i(this.last.u.src, 0); g.uniform1i(this.last.u.glow, 1); g.uniform1f(this.last.u.burst, burst); g.uniform1f(this.last.u.time, time); full();
  }
  dispose() { for (const t of this.targets) { this.g.deleteTexture(t.tex); this.g.deleteFramebuffer(t.fbo); } for (const p of [this.cell, this.speck, this.ground, this.blur, this.last]) this.g.deleteProgram(p.p); this.g.deleteBuffer(this.cellBuf); this.g.deleteBuffer(this.speckBuf); }
}
