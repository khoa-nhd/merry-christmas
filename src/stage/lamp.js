import { STRIDE } from './shapes.js';
const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 c; layout(location=2) in vec3 m; layout(location=3) in vec3 p2; layout(location=4) in vec3 c2; layout(location=5) in vec3 m2;   // the second three: what this point is turning into
// m: size, phase, order
uniform vec4 cam, view, at, look, anim; uniform vec2 spin, size; out vec3 col; uniform float turn;                    // cam: yaw sin/cos, pitch sin/cos  view: cx cy k dist  at: xyz scale  look: grow light time twinkle  anim: scatter fade tilt from (nothing below that order shows)
void main(){
  float on = clamp((look.x*1.12 - m.z)/.12, 0., 1.)*clamp((m.z - anim.w*1.12)/.12 + 1., 0., 1.); on = on*on*(3.-2.*on); float go = clamp(turn*1.6 - m.y*.6, 0., 1.); go = go*go*(3.-2.*go); float fly = sin(go*3.14159);
  vec3 q = mix(p, p2, go); { float a = fly*1.1; q.xz = mat2(cos(a), sin(a), -sin(a), cos(a))*q.xz*(1. + fly*.35); q.y += fly*(m2.y - .5)*.5; } float away = 1.-on;
  if (away > 0. || anim.x > 0.) { float a = away*3.2; q.xz = mat2(cos(a), sin(a), -sin(a), cos(a))*q.xz*(1. + away*.9); q.y -= away*.5; vec3 d = fract(sin(vec3(m.y*91.7, m.y*37.3+m.z, m.y*53.1+m.z*3.)*127.1)*43758.5) - .5; q += d*anim.x; }
  q.xy = mat2(cos(anim.z), sin(anim.z), -sin(anim.z), cos(anim.z))*q.xy; q.xz = mat2(spin.y, spin.x, -spin.x, spin.y)*q.xz; q = q*at.w + at.xyz;
  float X = q.x*cam.y + q.z*cam.x, Z = q.z*cam.y - q.x*cam.x, Y = q.y*cam.w - Z*cam.z, D = Z*cam.w + q.y*cam.z, near = view.w - D;
  float k = view.w/max(1., near); vec2 s = (view.xy + vec2(X, Y)*view.z*k);
  gl_Position = near < 1. ? vec4(9., 9., 9., 1.) : vec4(s/size*2. - 1., 0., 1.); float px = mix(m.x, m2.x, go)*at.w*view.z*k*look.w; gl_PointSize = clamp(px, 1.3, 260.);
  float tw = .78 + .22*sin(look.z*(1.3 + m.y*2.6) + m.y*40.), depth = clamp(.80 + D*.16, .28, 1.25);
  col = mix(c, c2, go)*tw*depth*(1. - smoothstep(4.6, 6.4, D))*look.y*on*anim.y*min(1., px/1.3);
}`;
const FS = `#version 300 es
precision mediump float; in vec3 col; out vec4 o;
void main(){ vec2 d = gl_PointCoord*2.-1.; float r = dot(d,d); if (r > 1.) discard; float a = (1.-r); a = a*a*.8 + .5*exp(-r*9.); vec3 v = col*a; o = vec4(v, min(.55, max(v.r, max(v.g, v.b))*.5)); }`;

const FLAT = `#version 300 es
out vec2 uv; void main(){ uv = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.); gl_Position = vec4(uv*2. - 1., 0., 1.); }`;
const BLUR = `#version 300 es
precision mediump float; in vec2 uv; uniform sampler2D t; uniform vec2 d; out vec4 o;
void main(){ o = texture(t, uv)*.227 + (texture(t, uv + d*1.385) + texture(t, uv - d*1.385))*.316 + (texture(t, uv + d*3.231) + texture(t, uv - d*3.231))*.0703; }`;
const MIX = `#version 300 es
precision mediump float; in vec2 uv; uniform sampler2D t, near, far; uniform float glow; out vec4 o;
void main(){ vec4 a = texture(t, uv); vec3 g = (texture(near, uv).rgb*.75 + texture(far, uv).rgb*.95)*glow; vec3 c = a.rgb + g; c = 1. - exp(-c*1.35); o = vec4(c, max(a.a, min(.35, max(g.r, max(g.g, g.b))*.5))); }`;

/** Draws clouds of light points. Nothing here knows what they mean. */
export class Lamp {
  constructor(canvas, glow = 0) {
    this.glow = glow;
    this.cv = canvas; const g = this.g = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!g) return;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.setup(); }); this.setup();
  }
  get ok() { return !!this.g && !this.lost; }
  setup() {
    const g = this.g, sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(x)); return x; };
    const p = this.p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p); g.useProgram(p);
    this.soft = this.glow ? this.lens() : null; g.useProgram(p); this.u = Object.fromEntries(['cam', 'view', 'at', 'look', 'anim', 'spin', 'turn', 'size'].map(n => [n, g.getUniformLocation(p, n)])); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); this.made = new Map();
  }
  /** Light spills over: the picture is shrunk, blurred twice and laid back on itself. */
  lens() {
    const g = this.g, prog = (f, names) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, FLAT], [g.FRAGMENT_SHADER, f]]) { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); g.attachShader(p, x); } g.linkProgram(p); return { p, ...Object.fromEntries(names.map(n => [n, g.getUniformLocation(p, n)])) }; };
    return { blur: prog(BLUR, ['t', 'd']), mix: prog(MIX, ['t', 'near', 'far', 'glow']), none: g.createVertexArray(), maps: null };
  }
  maps(w, h) {
    const g = this.g, old = this.soft.maps; if (old && old[0].w === w && old[0].h === h) return old; old?.forEach(m => { g.deleteTexture(m.t); g.deleteFramebuffer(m.f); });
    return this.soft.maps = [1, 4, 4, 10, 10].map(k => { const m = { w: Math.max(1, Math.round(w / k)), h: Math.max(1, Math.round(h / k)), t: g.createTexture(), f: g.createFramebuffer() }; g.bindTexture(g.TEXTURE_2D, m.t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, m.w, m.h, 0, g.RGBA, g.UNSIGNED_BYTE, null); for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b); g.bindFramebuffer(g.FRAMEBUFFER, m.f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, m.t, 0); return m; });
  }
  end() {
    if (!this.glow) return; const g = this.g, { blur, mix, none, maps: M } = this.soft; g.disable(g.BLEND); g.bindVertexArray(none); g.useProgram(blur.p); g.activeTexture(g.TEXTURE0);
    const pass = (from, to, x, y) => { g.bindFramebuffer(g.FRAMEBUFFER, M[to].f); g.viewport(0, 0, M[to].w, M[to].h); g.bindTexture(g.TEXTURE_2D, M[from].t); g.uniform2f(blur.d, x / M[to].w, y / M[to].h); g.drawArrays(g.TRIANGLES, 0, 3); };
    pass(0, 1, 1, 0); pass(1, 2, 0, 1); pass(2, 3, 1.2, 0); pass(3, 4, 0, 1.2);
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, M[0].w, M[0].h); g.useProgram(mix.p); [[0, 't'], [2, 'near'], [4, 'far']].forEach(([m, n], i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, M[m].t); g.uniform1i(mix[n], i); }); g.uniform1f(mix.glow, this.glow); g.drawArrays(g.TRIANGLES, 0, 3); g.enable(g.BLEND);
  }
  cloud(data) {
    let m = this.made.get(data); if (m) return m; const g = this.g, vao = g.createVertexArray(), buf = g.createBuffer(); g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW);
    for (let i = 0; i < 3; i++) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 3, g.FLOAT, false, STRIDE * 4, i * 12); } m = { vao, buf, n: data.length / STRIDE }; this.made.set(data, m); return m;
  }
  /** Two clouds of the same size, side by side, so one can turn into the other. */
  pair(a, b) {
    const g = this.g, all = this.pairs ||= new Map(); let row = all.get(a); if (!row) all.set(a, row = new Map()); let m = row.get(b); if (m) return m; const vao = g.createVertexArray(), bufs = [this.cloud(a).buf, this.cloud(b).buf]; g.bindVertexArray(vao);
    bufs.forEach((q, n) => { g.bindBuffer(g.ARRAY_BUFFER, q); for (let i = 0; i < 3; i++) { g.enableVertexAttribArray(n * 3 + i); g.vertexAttribPointer(n * 3 + i, 3, g.FLOAT, false, STRIDE * 4, i * 12); } }); row.set(b, m = { vao, n: Math.min(a.length, b.length) / STRIDE }); return m;
  }
  resize(cap = 1.25) { const d = Math.min(devicePixelRatio || 1, cap), c = this.cv; c.width = Math.round(c.clientWidth * d); c.height = Math.round(c.clientHeight * d); this.k = c.height / 720; }
  begin(cam, time) {
    const g = this.g, w = this.cv.width, h = this.cv.height; this.time = time; if (this.glow) { const m = this.maps(w, h); g.bindFramebuffer(g.FRAMEBUFFER, m[0].f); } g.viewport(0, 0, w, h); g.clearColor(0, 0, 0, this.solid ? 1 : 0); g.clear(g.COLOR_BUFFER_BIT); g.useProgram(this.p);
    const W = w / this.k, H = 720; g.uniform4f(this.u.cam, Math.sin(cam.yaw), Math.cos(cam.yaw), Math.sin(cam.pitch), Math.cos(cam.pitch));
    this.unit = cam.unit * cam.zoom; g.uniform4f(this.u.view, cam.cx, H - cam.cy, this.unit, cam.dist); g.uniform2f(this.u.size, W, H);
  }
  /** For points that change every frame. */
  loose(data, n) {
    if (!n) return; const g = this.g; if (!this.wild) { this.wild = this.cloud(data); } g.bindBuffer(g.ARRAY_BUFFER, this.wild.buf); g.bufferData(g.ARRAY_BUFFER, data, g.DYNAMIC_DRAW); this.wild.n = n; this.draw(data);
  }
  draw(data, { x = 0, y = 0, z = 0, scale = 1, grow = 1, from = 0, light = 1, spin = 0, scatter = 0, fade = 1, tilt = 0, into = null, turn = 0 } = {}) {
    if (light * fade <= .004) return; const g = this.g, m = into ? this.pair(data, into) : this.cloud(data), u = this.u; g.bindVertexArray(m.vao);
    g.uniform4f(u.at, x, y, z, scale); g.uniform4f(u.look, grow, light, this.time, this.k); g.uniform4f(u.anim, scatter, fade, tilt, from); g.uniform1f(u.turn, into ? turn : 0); g.uniform2f(u.spin, Math.sin(spin), Math.cos(spin)); g.drawArrays(g.POINTS, 0, m.n);
  }
}
