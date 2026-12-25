import { STRIDE } from './shapes.js';
import { BARE_FS, CORNER, SOLID_VS, SOLID_FS } from './solid.js';
const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 c; layout(location=2) in vec3 m; layout(location=3) in vec3 p2; layout(location=4) in vec3 c2; layout(location=5) in vec3 m2;   // the second three: what this point is turning into
// m: size, phase, order. The tens of the size say what kind of point it is: 0 a soft dot, 2 a light with rays, 3 the moon
uniform vec4 cam, view, at, look, anim; uniform vec2 spin, size; out vec3 col; flat out float kind; out float solid; uniform float turn;                    // cam: yaw sin/cos, pitch sin/cos  view: cx cy k dist  at: xyz scale  look: grow light time twinkle  anim: scatter fade tilt from (nothing below that order shows)
void main(){
  float on = clamp((look.x*1.12 - m.z)/.12, 0., 1.)*clamp((m.z - anim.w*1.12)/.12 + 1., 0., 1.); on = on*on*(3.-2.*on); float go = clamp(turn*1.6 - m.y*.6, 0., 1.); go = go*go*(3.-2.*go); float fly = sin(go*3.14159);
  vec3 q = mix(p, p2, go); { float a = fly*1.1; q.xz = mat2(cos(a), sin(a), -sin(a), cos(a))*q.xz*(1. + fly*.35); q.y += fly*(m2.y - .5)*.5; } float away = 1.-on;
  if (away > 0. || anim.x > 0.) { float a = away*3.2; q.xz = mat2(cos(a), sin(a), -sin(a), cos(a))*q.xz*(1. + away*.9); q.y -= away*.5; vec3 d = fract(sin(vec3(m.y*91.7, m.y*37.3+m.z, m.y*53.1+m.z*3.)*127.1)*43758.5) - .5; q += d*anim.x; }
  q.xy = mat2(cos(anim.z), sin(anim.z), -sin(anim.z), cos(anim.z))*q.xy; q.xz = mat2(spin.y, spin.x, -spin.x, spin.y)*q.xz; q = q*at.w + at.xyz;
  float X = q.x*cam.y + q.z*cam.x, Z = q.z*cam.y - q.x*cam.x, Y = q.y*cam.w - Z*cam.z, D = Z*cam.w + q.y*cam.z, near = view.w - D;
  float k = view.w/max(1., near), ka = floor(m.x*.1 + .001), kb = floor(m2.x*.1 + .001); vec2 s = (view.xy + vec2(X, Y)*view.z*k); kind = turn > .5 ? kb : ka;
  float some = fract(m.y*37.7), glint = ka < .5 ? step(.87, some)*pow(max(0., sin(look.z*(.5 + some*1.5) + m.y*251.)), 70.) : 0.;                  // now and then one of them catches the light
  gl_Position = near < 1. ? vec4(9., 9., 9., 1.) : vec4(s/size*2. - 1., min(.999, near/12. - 1.004), 1.); float px = mix(m.x - ka*10., m2.x - kb*10., go)*at.w*view.z*k*look.w*(1. + glint*.8); gl_PointSize = clamp(px, 1.3, 420.);
  float tw = .78 + .22*sin(look.z*(1.3 + m.y*2.6) + m.y*40.), depth = kind == 3. ? 1. : clamp(.80 + D*.16, .28, 1.25);
  float seen = (1. - smoothstep(4.6, 6.4, D))*on*anim.y; solid = seen*min(1., look.y); col = mix(c, c2, go)*(kind == 3. ? 1. : tw*(1. + glint*3.4))*depth*look.y*(kind == 3. ? 1. : seen)*min(1., px/1.3);
}`;
const FS = `#version 300 es
precision highp float; in vec3 col; flat in float kind; in float solid; out vec4 o;
float bright(vec3 v){ return max(v.r, max(v.g, v.b)); }
float spot(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); vec4 h = fract(sin(vec4(0., 1., 57., 58.) + dot(i, vec2(1., 57.)))*43758.5); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
void main(){
  vec2 d = gl_PointCoord*2. - 1.; float r = dot(d, d);
  if (kind < .5) { if (r > 1.) discard; float a = 1. - r; a = a*a*.8 + .5*exp(-r*9.); vec3 v = col*a; o = vec4(v, min(.55, bright(v)*.5)); return; }
  if (kind > 2.5) { if (r > 1.) discard; float m = smoothstep(.30, .72, spot(d*2.3 + 4.) * .65 + spot(d*5.1 + 9.)*.35), e = smoothstep(1., .94, r)*solid; o = vec4(col*(1. - m*.24)*(.84 + .16*sqrt(1. - r))*e, e); return; }
  vec2 a = abs(d), q = abs(vec2(d.x + d.y, d.x - d.y))*.7071; float ray = exp(-a.y*30.)*pow(max(0., 1. - a.x), 3.) + exp(-a.x*30.)*pow(max(0., 1. - a.y), 3.) + .32*(exp(-q.y*38.)*pow(max(0., 1. - q.x*1.7), 3.) + exp(-q.x*38.)*pow(max(0., 1. - q.y*1.7), 3.));
  vec3 v = mix(col, vec3(bright(col)), .6*exp(-r*26.))*(exp(-r*30.)*1.5 + exp(-r*8.)*.30*max(0., 1. - r) + ray*.62); if (bright(v) < .004) discard; o = vec4(v, min(.5, bright(v)*.4)); }`;

const FLAT = `#version 300 es
out vec2 uv; void main(){ uv = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.); gl_Position = vec4(uv*2. - 1., 0., 1.); }`;
const BLUR = `#version 300 es
precision mediump float; in vec2 uv; uniform sampler2D t; uniform vec3 d; out vec4 o;                     // d: how far to look, and whether only what is bright may spill over
void main(){ o = texture(t, uv)*.227 + (texture(t, uv + d.xy*1.385) + texture(t, uv - d.xy*1.385))*.316 + (texture(t, uv + d.xy*3.231) + texture(t, uv - d.xy*3.231))*.0703; o.rgb *= mix(1., smoothstep(.14, .72, max(o.r, max(o.g, o.b))), d.z); }`;
// solid things from the room they were drawn in, laid over the land where they are nearer than it
const MEET = `#version 300 es
precision highp float; uniform sampler2D t; uniform highp sampler2D deep; out vec4 o; float at(ivec2 p) { return texelFetch(deep, p, 0).r; }
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); o = texelFetch(t, p, 0); if (o.a <= .002) discard; float d = at(p); if (d >= 1.) d = min(min(at(p + ivec2(1, 0)), at(p - ivec2(1, 0))), min(at(p + ivec2(0, 1)), at(p - ivec2(0, 1)))); gl_FragDepth = min(d, .99999); }`;
const COPY = `#version 300 es
precision mediump float; in vec2 uv; uniform sampler2D t; out vec4 o; void main(){ o = texture(t, uv); }`;
const MIX = `#version 300 es
precision mediump float; in vec2 uv; uniform sampler2D t, near, far; uniform float glow; out vec4 o;
void main(){ vec4 a = texture(t, uv); vec3 g = (texture(near, uv).rgb*.75 + texture(far, uv).rgb*.95)*glow; vec3 c = (a.rgb + g)*1.12; c = c/pow(1. + pow(c, vec3(5.)), vec3(.2)); c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)))*43758.5453) - .5)/190.; o = vec4(c, max(a.a, min(.35, max(g.r, max(g.g, g.b))*.5))); }`;

/** The night itself: deep blue at the edge of the land, nearly black above, two curtains of northern light that hands can push (wind), and the shine round the moon. Small and soft, so it is drawn small. */
const SKY = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec4 v, moon; uniform vec3 at; uniform float wind[25];                    // v: aspect, time, how solid, how much northern light  moon: x y size light  at: sideways, where the land begins, warmth
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(h1(i), h1(i + 1.), f); }
float push(float x){ float p = clamp(x, 0., .9999)*24.; int i = int(p); float f = fract(p); f = f*f*(3.-2.*f); return mix(wind[i], wind[i + 1], f); }
vec3 curtain(vec2 p, float t, float s, vec3 lo, vec3 hi){
  float w = push(uv.x), base = .50 + .06*s + .080*sin(p.x*1.9 + t*.10 + s*2.4) + .045*sin(p.x*4.3 - t*.13 + s*1.3) + .018*sin(p.x*9. + t*.21) + w*.13, h = p.y - base, q = p.x + .05*sin(h*9. + t*.3) + w*.09;
  float ray = (.30 + .70*n1(q*15. + s*31. + t*.22))*(.62 + .38*n1(q*47. - t*.5)), a = smoothstep(-.022, .03, h)*exp(-max(h, 0.)*(3.6 + 4.*n1(q*6. + s*3.)))*ray*(.12 + .88*smoothstep(.22, .74, n1(p.x*1.5 + t*.04 + s*7.)))*(1. + min(2.4, abs(w)*3.2));
  return mix(lo, hi, smoothstep(.02, .32, h))*a; }
void main(){
  float y = (uv.y - at.y)/(1. - at.y); vec2 p = vec2(uv.x*v.x + at.x, uv.y); vec3 c = mix(vec3(.082, .122, .215), vec3(.036, .046, .088), smoothstep(-.05, .55, y)); c = mix(c, vec3(.022, .024, .038), smoothstep(.45, 1.05, y)); c += vec3(.17, .085, .035)*exp(-abs(y)*8.)*at.z;
  vec3 A = curtain(p, v.y, 0., vec3(.07, .80, .42), vec3(.27, .17, .78))*.60 + curtain(p*vec2(.8, 1.) + vec2(3.7, -.02), v.y*.8, 1., vec3(.05, .55, .66), vec3(.58, .16, .66))*.40; A *= v.w*(1. - .62*smoothstep(.66, .84, uv.y)*exp(-pow((uv.x - .5)/.24, 2.)));
  float d = distance(vec2(uv.x*v.x, uv.y), moon.xy)/moon.z; vec3 add = A + vec3(.62, .72, .95)*(exp(-d*.42)*.13 + exp(-max(0., d - .8)*1.5)*.22)*moon.w; o = vec4(c*v.z + add, max(v.z, min(.6, max(add.r, max(add.g, add.b))*.7))); }`;

/** Draws clouds of light points. Nothing here knows what they mean. */
export class Lamp {
  constructor(canvas, glow = 0, smooth = false) {
    this.glow = glow;
    this.cv = canvas; const g = this.g = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: smooth, depth: true, powerPreference: 'high-performance' }); if (!g) return;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.setup(); }); this.setup();
  }
  get ok() { return !!this.g && !this.lost && (this.up || this.finish()); }
  /** The graphics card takes a second or two to learn all this. It does so on the side: until it is done nothing is drawn, and nothing has to wait. */
  setup() {
    const g = this.g, make = (v, f) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); g.attachShader(p, x); } g.linkProgram(p); return p; };
    this.side = g.getExtension('KHR_parallel_shader_compile'); this.up = false; this.made = new Map(); this.pairs = this.wild = null; this.jobs = { light: make(VS, FS), firm: make(SOLID_VS, SOLID_FS), bare: make(SOLID_VS, BARE_FS), ...this.glow && { blur: make(FLAT, BLUR), copy: make(FLAT, COPY), meet: make(FLAT, MEET), mix: make(FLAT, MIX), sky: make(FLAT, SKY) } };
  }
  finish() {
    const g = this.g, J = this.jobs, all = Object.values(J), at = (p, names) => ({ p, ...Object.fromEntries(names.map(n => [n, g.getUniformLocation(p, n)])) }); if (this.side && !all.every(p => g.getProgramParameter(p, this.side.COMPLETION_STATUS_KHR))) return false;
    const bad = g.isContextLost() ? null : all.find(p => !g.getProgramParameter(p, g.LINK_STATUS)); if (bad) { console.warn('The scene cannot be drawn here.', g.getProgramInfoLog(bad), ...g.getAttachedShaders(bad).map(x => g.getShaderInfoLog(x))); this.g = null; return false; }
    this.p = J.light; this.u = at(J.light, ['cam', 'view', 'at', 'look', 'anim', 'spin', 'turn', 'size']); this.firm = at(J.firm, ['cam', 'view', 'at', 'pose', 'size', 'mood', 'hearth', 'clip']); this.bare = at(J.bare, ['cam', 'view', 'at', 'pose', 'size', 'mood', 'hearth', 'clip']);
    this.soft = this.glow ? { blur: at(J.blur, ['t', 'd']), copy: at(J.copy, ['t']), meet: at(J.meet, ['t', 'deep']), mix: at(J.mix, ['t', 'near', 'far', 'glow']), sky: at(J.sky, ['v', 'moon', 'at', 'wind']), none: g.createVertexArray(), maps: null } : null;      // light spills over: the picture is shrunk, blurred twice and laid back on itself
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); return this.up = true;
  }
  maps(w, h) {
    const g = this.g, old = this.soft.maps; if (old && old[0].w === w && old[0].h === h) return old; old?.forEach(m => { g.deleteTexture(m.t); g.deleteFramebuffer(m.f); }); this.soft.deep?.forEach(b => g.deleteRenderbuffer(b)); this.forget(); if (this.soft.room) g.deleteFramebuffer(this.soft.room);
    const M = this.soft.maps = [1, 4, 4, 10, 10, 3].map(k => { const m = { w: Math.max(1, Math.round(w / k)), h: Math.max(1, Math.round(h / k)), t: g.createTexture(), f: g.createFramebuffer() }; g.bindTexture(g.TEXTURE_2D, m.t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, m.w, m.h, 0, g.RGBA, g.UNSIGNED_BYTE, null); for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b); g.bindFramebuffer(g.FRAMEBUFFER, m.f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, m.t, 0); return m; });
    // solid things are drawn in a room of their own, four looks to a pixel, then laid into the picture together with how far away they are
    const store = (kind, many) => { const b = g.createRenderbuffer(); g.bindRenderbuffer(g.RENDERBUFFER, b); if (many) g.renderbufferStorageMultisample(g.RENDERBUFFER, 4, kind, w, h); else g.renderbufferStorage(g.RENDERBUFFER, kind, w, h); return b; }, [far, paint, deep] = this.soft.deep = [store(g.DEPTH_COMPONENT24), store(g.RGBA8, true), store(g.DEPTH_COMPONENT24, true)];
    g.bindFramebuffer(g.FRAMEBUFFER, M[0].f); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, far); this.soft.room = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, this.soft.room); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.RENDERBUFFER, paint); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, deep); return M;
  }
  end() { this.finishing(); if (this.solid) { const g = this.g; g.bindFramebuffer(g.FRAMEBUFFER, null); g.colorMask(false, false, false, true); g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT); g.colorMask(true, true, true, true); } }      // solid: on black instead of see-through, for a picture to keep
  finishing() {
    const g = this.g; g.disable(g.DEPTH_TEST); if (!this.glow) return; const { blur, mix, none, maps: M } = this.soft; g.disable(g.BLEND); g.bindVertexArray(none); g.useProgram(blur.p); g.activeTexture(g.TEXTURE0);
    const pass = (from, to, x, y, only = 0) => { g.bindFramebuffer(g.FRAMEBUFFER, M[to].f); g.viewport(0, 0, M[to].w, M[to].h); g.bindTexture(g.TEXTURE_2D, M[from].t); g.uniform3f(blur.d, x / M[to].w, y / M[to].h, only); g.drawArrays(g.TRIANGLES, 0, 3); };
    pass(0, 1, 1, 0, 1); pass(1, 2, 0, 1); pass(2, 3, 1.2, 0); pass(3, 4, 0, 1.2);
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, M[0].w, M[0].h); g.useProgram(mix.p); [[0, 't'], [2, 'near'], [4, 'far']].forEach(([m, n], i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, M[m].t); g.uniform1i(mix[n], i); }); g.uniform1f(mix.glow, this.glow); g.drawArrays(g.TRIANGLES, 0, 3); g.enable(g.BLEND);
  }
  /** Behind everything else. Drawn small, twenty times a second, and stretched over the picture every time. */
  night(n) {
    if (!this.glow || !this.ok) return; const g = this.g, { sky, copy, none, maps: M } = this.soft, S = M[5]; g.disable(g.BLEND); g.bindVertexArray(none); g.activeTexture(g.TEXTURE0);
    if (S.for !== M[0].w || !(this.time - this.nightAt < .048) || this.time < this.nightAt) { S.for = M[0].w; this.nightAt = this.time; g.bindFramebuffer(g.FRAMEBUFFER, S.f); g.viewport(0, 0, S.w, S.h); g.useProgram(sky.p); g.uniform4f(sky.v, S.w / S.h, this.time, n.solid, n.aurora); g.uniform4f(sky.moon, n.moon.x, n.moon.y, n.moon.r, n.moon.light); g.uniform3f(sky.at, n.shift, n.land, n.warm); g.uniform1fv(sky.wind, n.wind); g.drawArrays(g.TRIANGLES, 0, 3); g.bindFramebuffer(g.FRAMEBUFFER, M[0].f); g.viewport(0, 0, M[0].w, M[0].h); }
    g.useProgram(copy.p); g.bindTexture(g.TEXTURE_2D, S.t); g.drawArrays(g.TRIANGLES, 0, 3); g.enable(g.BLEND); g.useProgram(this.p);
  }
  mesh(data) {
    let m = this.made.get(data); if (m) return m; const g = this.g, vao = g.createVertexArray(), buf = g.createBuffer(); g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferData(g.ARRAY_BUFFER, data.v, g.STATIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, data.e, g.STATIC_DRAW); for (let i = 0; i < 4; i++) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 3, g.FLOAT, false, CORNER * 4, i * 12); } let lo = 1e9, hi = -1e9, wide = 0; for (let i = 0; i < data.v.length; i += CORNER) { lo = Math.min(lo, data.v[i + 1]); hi = Math.max(hi, data.v[i + 1]); wide = Math.max(wide, Math.hypot(data.v[i], data.v[i + 2])); } m = { vao, buf, n: data.e.length, mid: (lo + hi) / 2, tall: (hi - lo) / 2, wide }; this.made.set(data, m); return m;
  }
  /** Solid things, with a true front and back. They go in before the lights around them, so that each hides what is behind it. hearth: where the lit tree stands, and how bright. still: what never moves, such as the land. */
  solids(list, hearth = [0, 0, 0], still = null) {
    if (!this.ok) return; const g = this.g, w = this.cv.width, h = this.cv.height, own = this.glow ? this.soft : null; g.disable(g.BLEND); g.enable(g.DEPTH_TEST); g.activeTexture(g.TEXTURE0);
    if (!own) this.shapes(still ? [still, ...list] : list, hearth);
    else {
      const M = own.maps, land = still && this.kept(still, hearth, w, h), side = list.length && (own.side ||= this.place(w, h)); if (land?.stale) { land.stale = false; this.develop([still], hearth, land, w, h); } if (side) this.develop(list, hearth, side, w, h);
      if (land) { g.bindFramebuffer(g.READ_FRAMEBUFFER, land.f); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, M[0].f); g.blitFramebuffer(0, 0, w, h, 0, 0, w, h, g.DEPTH_BUFFER_BIT, g.NEAREST); }
      g.bindFramebuffer(g.FRAMEBUFFER, M[0].f); g.enable(g.BLEND); g.bindVertexArray(own.none);
      if (land) { g.disable(g.DEPTH_TEST); g.useProgram(own.copy.p); g.bindTexture(g.TEXTURE_2D, land.t); g.drawArrays(g.TRIANGLES, 0, 3); g.enable(g.DEPTH_TEST); }
      if (side) { g.useProgram(own.meet.p); g.bindTexture(g.TEXTURE_2D, side.t); g.uniform1i(own.meet.t, 0); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, side.d); g.uniform1i(own.meet.deep, 1); g.activeTexture(g.TEXTURE0); g.drawArrays(g.TRIANGLES, 0, 3); }
    } g.enable(g.BLEND); g.depthMask(false); g.useProgram(this.p);
  }
  /** Drawn in a room where every dot is looked at four times, so that edges are smooth, then taken out of it. How far away things are is put down in a round of its own: getting that out of the room costs Windows more than drawing it again. */
  develop(list, hearth, to, w, h) {
    const g = this.g, own = this.soft; g.bindFramebuffer(g.FRAMEBUFFER, own.room); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); this.shapes(list, hearth);
    g.bindFramebuffer(g.READ_FRAMEBUFFER, own.room); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, to.f); g.blitFramebuffer(0, 0, w, h, 0, 0, w, h, g.COLOR_BUFFER_BIT, g.NEAREST);
    g.bindFramebuffer(g.FRAMEBUFFER, to.f); g.clear(g.DEPTH_BUFFER_BIT); g.colorMask(false, false, false, false); this.shapes(list, hearth, this.bare); g.colorMask(true, true, true, true);
  }
  shapes(list, hearth, b = this.firm) {
    const g = this.g; g.useProgram(b.p); g.uniform4f(b.cam, ...this.eye.cam); g.uniform4f(b.view, ...this.eye.view); g.uniform2f(b.size, ...this.eye.size); g.uniform4f(b.hearth, hearth[0], hearth[1], 0, hearth[2]);
    for (const { mesh, x = 0, y = 0, z = 0, scale = 1, spin = 0, tilt = 0, light = 1, solid = 1, haze = 0, low = -99, high = 99 } of list) { const m = this.mesh(mesh); g.bindVertexArray(m.vao); g.uniform4f(b.at, x, y, z, scale); g.uniform4f(b.pose, Math.sin(spin), Math.cos(spin), Math.sin(tilt), Math.cos(tilt)); g.uniform4f(b.mood, light, solid, this.time, haze); g.uniform2f(b.clip, low, high); g.drawElements(g.TRIANGLES, m.n, g.UNSIGNED_INT, 0); }
  }
  /** The land does not move. It is drawn once and kept, together with how far away each dot is, and drawn anew only when we look another way or the light on it changes. */
  kept(item, hearth, w, h) {
    const g = this.g, own = this.soft, now = [...this.eye.cam, ...this.eye.view.map(v => v / 640), ...hearth.map(v => v / 40), (item.solid ?? 1) / 20]; let L = own.land;
    if (!L) L = own.land = { ...this.place(w, h), was: null, stale: true };
    if (!L.was || now.some((v, i) => Math.abs(v - L.was[i]) > 1.2e-4)) { L.was = now; L.stale = true; } return L;
  }
  /** A picture together with how far away each of its dots is. */
  place(w, h) {
    const g = this.g, L = { t: g.createTexture(), d: g.createTexture(), f: g.createFramebuffer() }; g.bindFramebuffer(g.FRAMEBUFFER, L.f);
    for (const [t, kind, form, type, part] of [[L.t, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, g.COLOR_ATTACHMENT0], [L.d, g.DEPTH_COMPONENT24, g.DEPTH_COMPONENT, g.UNSIGNED_INT, g.DEPTH_ATTACHMENT]]) { g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, kind, w, h, 0, form, type, null); for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.NEAREST], [g.TEXTURE_MAG_FILTER, g.NEAREST], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b); g.framebufferTexture2D(g.FRAMEBUFFER, part, g.TEXTURE_2D, t, 0); } return L;
  }
  forget() { const g = this.g; for (const k of ['land', 'side']) { const L = this.soft[k]; if (L) { g.deleteTexture(L.t); g.deleteTexture(L.d); g.deleteFramebuffer(L.f); this.soft[k] = null; } } }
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
    const g = this.g, w = this.cv.width, h = this.cv.height; this.time = time; if (this.glow) { const m = this.maps(w, h); g.bindFramebuffer(g.FRAMEBUFFER, m[0].f); } g.viewport(0, 0, w, h); g.disable(g.DEPTH_TEST); g.depthMask(true); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.useProgram(this.p);
    const W = w / this.k, H = 720; this.unit = cam.unit * cam.zoom; const e = this.eye = { cam: [Math.sin(cam.yaw), Math.cos(cam.yaw), Math.sin(cam.pitch), Math.cos(cam.pitch)], view: [cam.cx, H - cam.cy, this.unit, cam.dist], size: [W, H] };
    g.uniform4f(this.u.cam, ...e.cam); g.uniform4f(this.u.view, ...e.view); g.uniform2f(this.u.size, ...e.size);
  }
  /** For points that change every frame. */
  loose(data, n) {
    if (!n) return; const g = this.g; if (!this.wild) { this.wild = this.cloud(data); } g.bindBuffer(g.ARRAY_BUFFER, this.wild.buf); g.bufferData(g.ARRAY_BUFFER, data, g.DYNAMIC_DRAW); this.wild.n = n; this.draw(data);
  }
  draw(data, { x = 0, y = 0, z = 0, scale = 1, grow = 1, from = 0, light = 1, spin = 0, scatter = 0, fade = 1, tilt = 0, into = null, turn = 0 } = {}) {
    if (light * fade <= .004 || !data.length) return; const g = this.g, m = into ? this.pair(data, into) : this.cloud(data), u = this.u; g.bindVertexArray(m.vao);
    g.uniform4f(u.at, x, y, z, scale); g.uniform4f(u.look, grow, light, this.time, this.k); g.uniform4f(u.anim, scatter, fade, tilt, from); g.uniform1f(u.turn, into ? turn : 0); g.uniform2f(u.spin, Math.sin(spin), Math.cos(spin)); g.drawArrays(g.POINTS, 0, m.n);
  }
}
