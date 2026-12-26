// A hand that does not exist: bones, skin, nails, a forearm in a sleeve, seen by a cheap webcam in a dim room, at the size a real player's hand really has there.
// Because every joint is known, the hand tracking can be judged against the truth. Open tests/manual/rig.html through tools/serve.py; `film` below is used by the test scripts.
// Units are centimetres. Camera at the origin, x right, y down, z away. Hand space: x to the thumb, y to the fingers, z out of the palm.
export const CAM = { W: 1280, H: 720, f: 930, fps: 30, shutter: .028 };
const D2R = Math.PI / 180, mix = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const KNUCKLE = [[2.7, 8.7, 0], [.7, 9.1, -.15], [-1.3, 8.6, -.1], [-3.1, 7.6, .1]], BONE = [[4.4, 2.6, 2.1], [4.9, 3.0, 2.2], [4.5, 2.8, 2.2], [3.5, 2.1, 1.9]], FAT = [[.98, .86, .78, .68], [1.0, .88, .8, .7], [.95, .83, .75, .66], [.83, .72, .65, .57]], THUMB = { at: [2.3, 1.9, .9], bone: [4.2, 3.2, 2.5], fat: [1.45, 1.15, 1.02, .84] };
// every finger: [spread, knuckle, middle joint, end joint] in degrees; thumb: where its tip wants to be
const FOLD = [0, 80, 102, 62], thumbOver = J => add(mixv(J[10], J[11], .45), [.9, 0, 1.75]), mixv = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
export const POSES = {
  open: { f: [[7, 8, 12, 6], [1, 5, 10, 5], [-6, 7, 12, 6], [-14, 10, 14, 8]], thumb: () => [8.2, 6.6, 1.6] },
  loose: { f: [[4, 24, 30, 16], [0, 28, 34, 18], [-3, 32, 38, 20], [-8, 34, 40, 22]], thumb: () => [6.4, 7.4, 3.2] },
  fist: { f: [FOLD, FOLD, FOLD, FOLD], thumb: thumbOver },
  point: { f: [[1, 6, 7, 4], [0, 74, 102, 60], [0, 80, 102, 62], [0, 82, 100, 60]], thumb: thumbOver },
  aim: { f: [[1, 10, 14, 8], [0, 62, 88, 50], [0, 70, 92, 54], [0, 74, 92, 52]], thumb: J => add(mixv(J[6], J[7], .35), [.5, -.2, 1.35]) },      // pointing at ease: the thumb rests along the finger
  two: { f: [[8, 6, 7, 4], [-7, 5, 6, 4], [0, 78, 102, 62], [0, 80, 100, 60]], thumb: J => add(mixv(J[14], J[15], .5), [1.2, 0, 1.7]) },
  pinch: { f: [[2, 50, 46, 22], [0, 26, 26, 14], [-3, 20, 22, 12], [-9, 16, 20, 10]], thumb: J => add(J[8], [.15, -.55, 1.32]) },
  ready: { f: [[4, 28, 34, 16], [0, 20, 22, 12], [-3, 18, 20, 12], [-9, 16, 20, 10]], thumb: () => [6.0, 8.2, 4.4] },      // finger and thumb apart, about to pinch
};
/** The 21 joints in hand space for a mixture of poses, numbered like MediaPipe's. */
export function bones(weights) {
  const names = Object.keys(weights).filter(k => weights[k] > 1e-4), sum = names.reduce((s, k) => s + weights[k], 0), J = Array(21); J[0] = [0, 0, 0];
  for (let i = 0; i < 4; i++) {
    const a = [0, 1, 2, 3].map(q => names.reduce((s, k) => s + POSES[k].f[i][q] * weights[k], 0) / sum * D2R); let p = J[5 + i * 4] = KNUCKLE[i], bend = 0;
    for (let q = 0; q < 3; q++) { bend += a[q + 1]; p = J[6 + i * 4 + q] = add(p, [Math.sin(a[0]) * Math.cos(bend), Math.cos(a[0]) * Math.cos(bend), Math.sin(bend)], BONE[i][q]); }
  }
  const want = names.reduce((s, k) => add(s, POSES[k].thumb(J), weights[k] / sum), [0, 0, 0]); let c = [THUMB.at, add(THUMB.at, unit([.78, .55, .45]), 4.2), [0, 0, 0], [0, 0, 0]]; c[2] = add(c[1], unit([.6, .75, .3]), 3.2); c[3] = add(c[2], unit([.45, .85, .25]), 2.5);
  for (let n = 0; n < 24; n++) { c[3] = want; for (let i = 2; i > 0; i--) c[i] = add(c[i + 1], unit(sub(c[i], c[i + 1])), THUMB.bone[i]); c[0] = THUMB.at; for (let i = 0; i < 3; i++) c[i + 1] = add(c[i], unit(sub(c[i + 1], c[i])), THUMB.bone[i]); }
  for (let i = 0; i < 4; i++) J[1 + i] = c[i]; return J;
}
/** Hand space to camera space. pitch: the fingers lean towards the camera; yaw: turned about the upright; roll: in the picture. All in degrees. */
export function turned({ yaw = 0, pitch = 0, roll = 0 }) {
  const [cy, sy, cp, sp, cr, sr] = [yaw, pitch, roll].flatMap(a => [Math.cos(a * D2R), Math.sin(a * D2R)]), rx = ([x, y, z]) => [x, y * cp - z * sp, y * sp + z * cp], ry = ([x, y, z]) => [x * cy + z * sy, y, -x * sy + z * cy], rz = ([x, y, z]) => [x * cr - y * sr, x * sr + y * cr, z]; return v => rz(ry(rx([v[0], -v[1], -v[2]])));
}
export const seen = ([x, y, z]) => [CAM.W / 2 + CAM.f * x / z, CAM.H / 2 + CAM.f * y / z];
/** Everything about one hand at one moment: joints in the picture (0..1), the true gap between the finger and thumb skin in cm. */
export function truth(h) {
  const J = bones(h.pose), R = turned(h), P = J.map(j => add(R(j), h.at)), q = P.map(seen).map(([x, y]) => [x / CAM.W, y / CAM.H]), mean = [5, 9, 13, 17].reduce((s, k) => [s[0] + q[k][0] / 4, s[1] + q[k][1] / 4], [0, 0]); return { q, palm: mean, tip: q[8], thumb: q[4], gap: len(sub(J[8], J[4])) - FAT[0][3] - THUMB.fat[3], near: CAM.f / P[9][2], w: J };
}

// ---------- the picture ----------
const N = 25, HEAD = `#version 300 es
precision highp float; precision highp int;`;
const HAND = HEAD + `
uniform vec4 A[${N}], B[${N}]; uniform vec3 nail[5], ro, elbow; uniform mat3 R; uniform vec2 jit; uniform vec4 lens; uniform vec3 skin, cloth; uniform float dim; in vec2 uv; out vec4 o;
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float cap(vec3 p, int i) { vec3 a = A[i].xyz, b = B[i].xyz, d = b - a; float h = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return length(p - a - d * h) - mix(A[i].w, B[i].w, h); }
float palm(vec3 p) { float d = cap(p, 15); for (int i = 16; i < 22; i++) d = smin(d, cap(p, i), 1.15); return smin(d, cap(p, 22), 1.6); }
float map(vec3 p) { float q = palm(p), d = q; for (int f = 0; f < 5; f++) { float e = cap(p, f * 3); e = smin(e, cap(p, f * 3 + 1), .2); e = smin(e, cap(p, f * 3 + 2), .2); d = min(d, smin(q, e, f == 4 ? .9 : .5)); } return min(d, cap(p, 23)); }
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main() {
  vec2 px = uv * vec2(${CAM.W}., ${CAM.H}.) + jit; vec3 rd = normalize(transpose(R) * vec3((px.x - lens.x) / lens.z, (px.y - lens.y) / lens.z, 1.)); float t = lens.w; bool hit = false;
  for (int i = 0; i < 70; i++) { float d = map(ro + rd * t); if (d < .012) { hit = true; break; } t += d * .92; if (t > lens.w + 70.) break; } if (!hit) discard;
  vec3 p = ro + rd * t; vec2 e = vec2(.02, -.02); vec3 n = normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx)), key = normalize(transpose(R) * vec3(-.45, -.78, -.52)), eye = -rd;
  int who = 0; float best = 1e9; for (int i = 0; i < 24; i++) { float d = cap(p, i); if (d < best) { best = d; who = i; } }
  float ao = 1., sh = 1.; for (int i = 1; i < 5; i++) { float h = .22 * float(i); ao -= max(0., h - map(p + n * h)) * .62 / float(i); } ao = clamp(ao, .25, 1.); { float s = .25; for (int i = 0; i < 16; i++) { float d = map(p + n * .08 + key * s); sh = min(sh, 7. * d / s); if (d < .02) { sh = 0.; break; } s += clamp(d, .15, 1.2); if (s > 14.) break; } sh = clamp(sh, 0., 1.); }
  vec3 base = skin * (.93 + .16 * noise(p * 1.4)) * (.96 + .08 * noise(p * 7.)); float shine = .10;
  if (who < 15) {                                                                // fingers: creases over every joint, redder ends, a nail
    int f = who / 3, s = who - f * 3; vec3 d = normalize(B[who].xyz - A[who].xyz); float a = dot(p - A[who].xyz, d), b = dot(p - B[who].xyz, d); float line = 0.; if (s > 0) line = max(line, 1. - smoothstep(.0, .11, abs(a))); if (s < 2) line = max(line, 1. - smoothstep(.0, .11, abs(b))); if (s > 0) line = max(line, .5 - smoothstep(.0, .14, abs(a - .28)) * .5); base *= 1. - .30 * line;
    if (s == 2) { base *= mix(vec3(1.), vec3(1.08, .93, .90), smoothstep(-.9, .3, b)); vec3 m = nail[f]; float up = dot(n, m), side = length(cross(d, p - B[who].xyz - m * dot(p - B[who].xyz, m))) ; if (up > .52 && b > -1.05 && b < .38) { base = mix(base, skin * vec3(1.16, 1.08, 1.08) + .05, .75); shine = .55; } }
  } else if (who < 22) {                                                         // the palm: three lines, a softer middle, knuckles on the back
    if (p.z > .35) { float l1 = abs(p.y - (6.9 - .10 * (p.x + 1.) * (p.x + 1.))), l2 = abs(p.y - (5.2 + .28 * p.x)), l3 = abs(length(p.xy - vec2(3.6, 1.6)) - 3.5); float l = min(min(l1, l2), l3); base *= 1. - .27 * (1. - smoothstep(.03, .16, l)); base *= mix(vec3(1.05, .96, .94), vec3(1.), smoothstep(1., 4., length(p.xy - vec2(-.3, 4.6)))); } else base *= .94;
  }
  if (who == 23) { base = cloth * (.85 + .3 * noise(p * vec3(2., 5., 2.))) * (.9 + .2 * noise(p * 14.)); shine = 0.; }
  float dif = dot(n, key), wrap = clamp((dif + .35) / 1.35, 0., 1.); vec3 up = transpose(R) * vec3(0., -1., 0.), front = transpose(R) * vec3(.1, .25, -1.);
  vec3 light = vec3(1.0, .93, .82) * 1.05 * mix(vec3(wrap * wrap), vec3(clamp(dif, 0., 1.)), .5) * mix(vec3(.55, .32, .28) * .35, vec3(1.), sh) + vec3(.62, .72, .95) * .30 * clamp(dot(n, normalize(front)), 0., 1.) * ao + mix(vec3(.17, .15, .14), vec3(.30, .30, .32), .5 + .5 * dot(n, up)) * ao;
  float sp = pow(clamp(dot(n, normalize(key + eye)), 0., 1.), 26.) * shine * sh; o = vec4((base * light + sp) * dim, 1.);
}`;
const VERT = HEAD + `
in vec2 p; out vec2 uv; void main() { uv = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;
const ROOM = HEAD + `
uniform sampler2D t, who; uniform vec2 sway; uniform float dim; in vec2 uv; out vec4 o; void main() { vec4 a = texture(t, uv), b = texture(who, uv + sway); vec3 c = pow(mix(a.rgb, b.rgb, b.a), vec3(2.2)); o = vec4(c * dim, 1.); }`;
const SUM = HEAD + `
uniform sampler2D t; uniform float k; in vec2 uv; out vec4 o; void main() { o = vec4(texture(t, vec2(uv.x, 1. - uv.y)).rgb * k, 1.); }`;
const WEBCAM = HEAD + `
uniform sampler2D t; uniform float seed, grain, gain; in vec2 uv; out vec4 o;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031 + seed * .0137); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float g(vec2 p) { return h(p) + h(p + 17.3) + h(p + 41.7) - 1.5; }
void main() {
  vec2 d = 1. / vec2(${CAM.W}., ${CAM.H}.), q = vec2(uv.x, 1. - uv.y), px = floor(uv * vec2(${CAM.W}., ${CAM.H}.)); vec3 c = texture(t, q).rgb * .40; for (int i = 0; i < 4; i++) { vec2 e = vec2(float(i % 2) * 2. - 1., float(i / 2) * 2. - 1.); c += texture(t, q + e * d * .85).rgb * .15; }
  c *= gain * (1. - .32 * dot(uv - .5, uv - .5) * 2.); c = pow(clamp(c, 0., 1.), vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), .25);
  float soft = (g(px) + .5 * (g(px + vec2(1., 0.)) + g(px + vec2(0., 1.)))) * .6; c += grain * (soft * vec3(1.) + .45 * vec3(g(px + 91.), g(px + 133.), g(px + 211.))) * (1.25 - .6 * c); o = vec4(c, 1.);
}`;
/** A plain room and somebody sitting in it, drawn by hand. */
function room(seed = 3) {
  let s = seed; const r = () => (s = s * 16807 % 2147483647) / 2147483647, make = f => { const c = document.createElement('canvas'); c.width = CAM.W; c.height = CAM.H; f(c.getContext('2d')); return c; };
  const wall = make(g => {
    const l = g.createLinearGradient(0, 0, CAM.W, CAM.H); l.addColorStop(0, '#8f897c'); l.addColorStop(.55, '#7d776b'); l.addColorStop(1, '#5d5850'); g.fillStyle = l; g.fillRect(0, 0, CAM.W, CAM.H);
    g.fillStyle = '#cfd6da'; g.fillRect(70, 60, 190, 270); g.fillStyle = '#f2f4f2'; g.fillRect(84, 74, 76, 242); g.fillRect(172, 74, 76, 242); g.fillStyle = '#6c5a48'; for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#8b7c68' : '#75664f'; g.fillRect(262 + i * 9, 40, 9, 420); }
    g.fillStyle = '#4c3f33'; g.fillRect(905, 90, 320, 14); g.fillRect(905, 230, 320, 14); g.fillRect(905, 370, 320, 14); for (const y of [90, 230, 370]) { let x = 915; while (x < 1200) { const w = 10 + r() * 22, h = 70 + r() * 58; g.fillStyle = `hsl(${r() * 360 | 0} ${18 + r() * 38 | 0}% ${22 + r() * 42 | 0}%)`; g.fillRect(x, y - h, w, h); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + w * .3, y - h * .8, w * .4, 5); x += w + 1 + (r() < .12 ? 26 : 0); } }
    g.fillStyle = '#39424a'; g.fillRect(430, 40, 150, 105); g.fillStyle = '#7e8d8f'; g.fillRect(440, 50, 130, 85); g.strokeStyle = '#566'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(445 + i * 22, 130); g.lineTo(470 + i * 20, 60 + r() * 50); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 560, CAM.W, 160); g.fillStyle = '#4a4036'; g.fillRect(0, 610, CAM.W, 110);
  });
  const person = make(g => {                                                     // shoulders in a grey jumper, neck, a head without a face
    g.translate(700, 0); const cl = g.createLinearGradient(-190, 380, 200, 720); cl.addColorStop(0, '#5b6169'); cl.addColorStop(1, '#3a3f46'); g.fillStyle = cl; g.beginPath(); g.moveTo(-210, 720); g.bezierCurveTo(-205, 520, -150, 440, -52, 420); g.lineTo(52, 420); g.bezierCurveTo(150, 440, 205, 520, 215, 720); g.fill();
    g.strokeStyle = 'rgba(20,22,26,.35)'; g.lineWidth = 5; for (const [x, y, a, b] of [[-150, 560, -120, 700], [-60, 470, -30, 640], [70, 480, 50, 660], [150, 560, 130, 700]]) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + a) / 2 + 18, (y + b) / 2, a, b); g.stroke(); }
    const sk = g.createRadialGradient(-20, 240, 10, 0, 280, 130); sk.addColorStop(0, '#c79a7e'); sk.addColorStop(1, '#8f664e'); g.fillStyle = '#90694f'; g.fillRect(-36, 350, 72, 90); g.fillStyle = sk; g.beginPath(); g.ellipse(0, 285, 72, 96, 0, 0, 7); g.fill(); g.fillStyle = '#1d1a19'; g.beginPath(); g.ellipse(0, 226, 80, 58, 0, Math.PI * .98, Math.PI * 2.02); g.fill(); g.fillRect(-80, 222, 16, 52); g.fillRect(64, 222, 16, 52);
    g.fillStyle = 'rgba(40,24,20,.55)'; g.beginPath(); g.ellipse(-28, 282, 12, 5, 0, 0, 7); g.ellipse(28, 282, 12, 5, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(120,60,50,.6)'; g.beginPath(); g.ellipse(0, 334, 20, 6, 0, 0, 7); g.fill();
  }); return { wall, person };
}
export class Rig {
  constructor(canvas = document.createElement('canvas')) {
    canvas.width = CAM.W; canvas.height = CAM.H; const g = this.g = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false }); this.cv = canvas; g.getExtension('EXT_color_buffer_float'); g.getExtension('OES_texture_float_linear');
    const prog = fs => { const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, fs]]) { const q = g.createShader(k); g.shaderSource(q, s); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(q)); g.attachShader(p, q); } g.bindAttribLocation(p, 0, 'p'); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = g.getUniformLocation(p, n); } return { p, u }; };
    this.hand = prog(HAND); this.room = prog(ROOM); this.sum = prog(SUM); this.cam = prog(WEBCAM); const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    const target = () => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA16F, CAM.W, CAM.H); for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.LINEAR); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE); const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); return { t, f }; };
    this.one = target(); this.all = target(); const { wall, person } = room(), tex = c => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, c); for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.LINEAR); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE); return t; }; this.wall = tex(wall); this.person = tex(person);
  }
  drawHand(h, jit, dim) {
    const { g, hand: { p, u } } = this, J = bones(h.pose), R = turned(h), cols = [R([1, 0, 0]), R([0, 1, 0]), R([0, 0, 1])], A = [], B = [], put = (a, ra, b, rb) => { A.push(...a, ra); B.push(...b, rb); }, inv = v => cols.map(c => c[0] * v[0] + c[1] * v[1] + c[2] * v[2]);
    for (let i = 0; i < 4; i++) for (let s = 0; s < 3; s++) put(J[5 + i * 4 + s], FAT[i][s], J[6 + i * 4 + s], FAT[i][s + 1]); for (let s = 0; s < 3; s++) put(J[1 + s], THUMB.fat[s], J[2 + s], THUMB.fat[s + 1]);
    const elbow = inv(sub(h.elbow || add(h.at, [9, 24, 7]), h.at)), arm = unit(elbow); put([.2, .4, 0], 2.0, [.9, 5, 0], 1.6); for (let i = 0; i < 4; i++) put([(1.4 - i) * .9, .9, 0], 1.35, add(KNUCKLE[i], [0, -.4, -.05]), 1.12 - i * .05); put([1.9, 1.7, .9], 1.5, [3.0, 4.6, 1.0], 1.15); put([-1.9, 1.6, .45], 1.35, [-2.8, 5.2, .35], 1.15); put([0, .4, 0], 2.25, add([0, 0, 0], arm, 12), 2.9); put(add([0, 0, 0], arm, h.sleeve ?? 7.5), 3.9, add([0, 0, 0], arm, 27), 5.0);
    const pts = [...J, add([0, 0, 0], arm, 27)].map(j => add(R(j), h.at)).filter(q => q[2] > 5), xs = pts.map(q => seen(q)[0]), ys = pts.map(q => seen(q)[1]), pad = 7 * CAM.f / Math.min(...pts.map(q => q[2])), x0 = clamp(Math.floor(Math.min(...xs) - pad), 0, CAM.W), x1 = clamp(Math.ceil(Math.max(...xs) + pad), 0, CAM.W), y0 = clamp(Math.floor(Math.min(...ys) - pad), 0, CAM.H), y1 = clamp(Math.ceil(Math.max(...ys) + pad), 0, CAM.H); if (x1 <= x0 || y1 <= y0) return;
    g.useProgram(p); g.enable(g.SCISSOR_TEST); g.scissor(x0, CAM.H - y1, x1 - x0, y1 - y0); g.uniform4fv(u.A, new Float32Array([...A, ...Array(N * 4 - A.length).fill(0)])); g.uniform4fv(u.B, new Float32Array([...B, ...Array(N * 4 - B.length).fill(0)])); const back = (a, b, m) => { const d = unit(sub(b, a)); let n = [m[0] - d[0] * (m[0] * d[0] + m[1] * d[1] + m[2] * d[2]), 0, 0]; const k = m[0] * d[0] + m[1] * d[1] + m[2] * d[2]; n = unit(sub(m, [d[0] * k, d[1] * k, d[2] * k])); return n; }; const nails = []; for (let i = 0; i < 4; i++) { const a = J[7 + i * 4], b = J[8 + i * 4], d = unit(sub(b, a)); nails.push(...unit([0, d[2], -d[1]])); } nails.push(...back(J[3], J[4], [.55, -.25, -.8]));
    g.uniform3fv(u.nail, new Float32Array(nails)); g.uniform3f(u.ro, ...inv(sub([0, 0, 0], h.at))); g.uniformMatrix3fv(u.R, false, new Float32Array(cols.flat())); g.uniform2f(u.jit, ...jit); g.uniform4f(u.lens, CAM.W / 2, CAM.H / 2, CAM.f, Math.max(4, Math.min(...pts.map(len)) - 9)); g.uniform3f(u.skin, ...(h.skin || [.60, .37, .25])); g.uniform3f(u.cloth, ...(h.cloth || [.11, .12, .14])); g.uniform1f(u.dim, dim); g.drawArrays(g.TRIANGLES, 0, 3); g.disable(g.SCISSOR_TEST);
  }
  /** One exposure: the scene over the time the shutter is open. scene(t) → { hands: [...], sway }. */
  shoot(scene, t, { shutter = CAM.shutter, grain = .020, gain = 1.0, dim = .85, n = 9 } = {}) {
    const g = this.g, bind = (tex, unit) => { g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, tex); }; g.viewport(0, 0, CAM.W, CAM.H); g.bindFramebuffer(g.FRAMEBUFFER, this.all.f); g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT);
    for (let i = 0; i < n; i++) {
      const s = scene(t + ((i + .5) / n - .5) * shutter), jit = [(i * .618 % 1) - .5 + .5, (i * .381 % 1) - .5 + .5]; g.bindFramebuffer(g.FRAMEBUFFER, this.one.f); g.useProgram(this.room.p); bind(this.wall, 0); bind(this.person, 1); g.uniform1i(this.room.u.t, 0); g.uniform1i(this.room.u.who, 1); g.uniform2f(this.room.u.sway, ...(s.sway || [0, 0])); g.uniform1f(this.room.u.dim, dim); g.drawArrays(g.TRIANGLES, 0, 3);
      for (const h of [...s.hands].sort((a, b) => b.at[2] - a.at[2])) this.drawHand(h, jit, dim); g.bindFramebuffer(g.FRAMEBUFFER, this.all.f); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.useProgram(this.sum.p); bind(this.one.t, 0); g.uniform1i(this.sum.u.t, 0); g.uniform1f(this.sum.u.k, 1 / n); g.drawArrays(g.TRIANGLES, 0, 3); g.disable(g.BLEND);
    }
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.useProgram(this.cam.p); bind(this.all.t, 0); g.uniform1i(this.cam.u.t, 0); g.uniform1f(this.cam.u.seed, (t * 977) % 311); g.uniform1f(this.cam.u.grain, grain); g.uniform1f(this.cam.u.gain, gain); g.drawArrays(g.TRIANGLES, 0, 3);
  }
}
