import { Lamp } from './lamp.js';
import { Camera } from './camera.js';
import * as S from './shapes.js';
import { GIANTS, giant } from './giants.js';
import { Trail } from './trail.js';
const TAU = Math.PI * 2, clamp01 = v => Math.max(0, Math.min(1, v)), ease = t => t * t * (3 - 2 * t);
// the points of each cloud appear in their own order; these turn a height on the tree (0 foot, 1 tip) into it
const needles = t => t * (1 - S.TREE.low / S.TREE.h) + S.TREE.low / S.TREE.h * clamp01(t / .08), along = t => clamp01((t - .02) / .9);

/** Turns something drawn on a small 2D canvas into points of light, about `wide` units across and centred. */
function fromDrawing(w, h, paint, { step, wide, color, size, deep = .1, seed = 5 }) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); paint(g); const d = g.getImageData(0, 0, w, h).data, out = [], r = S.random(seed), k = wide / w;
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) { const X = Math.min(w - 1, x + r() * step | 0), Y = Math.min(h - 1, y + r() * step | 0), i = (Y * w + X) * 4; if (d[i + 3] < 130) continue; const col = color ? color(r, X / w, Y / h) : [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]; out.push((X - w / 2) * k, (h / 2 - Y) * k, (r() - .5) * deep, ...col, size * (.8 + r() * .5), r(), clamp01(X / w * .8 + r() * .2)); }
  return new Float32Array(out);
}
const greeting = () => fromDrawing(1400, 260, g => { g.fillStyle = '#fff'; g.font = '400 190px Newsreader, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Merry Christmas', 700, 140, 1380); }, { step: 5, wide: 8, size: .042, deep: .08, color: r => { const k = r(); return k < .72 ? [1, .80 + .1 * r(), .5] : k < .86 ? [1, .3, .32] : [.4, .95, .6]; } });

/** Santa's sleigh and three reindeer, seen from the side, flying to the right. */
function deer(g, x, y, s, phase) {
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = g.strokeStyle = '#d99a5b'; g.lineCap = g.lineJoin = 'round';
  g.beginPath(); g.ellipse(0, 0, 34, 14, -.06, 0, TAU); g.fill(); g.beginPath(); g.ellipse(-22, 0, 16, 15, 0, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(20, -8); g.lineTo(40, -42); g.lineTo(52, -36); g.lineTo(36, 6); g.closePath(); g.fill(); g.beginPath(); g.ellipse(54, -42, 15, 7.5, .35, 0, TAU); g.fill();
  const leg = (px, a, b) => { g.lineWidth = 6; g.beginPath(); g.moveTo(px, 8); g.lineTo(px + Math.cos(a) * 24, 8 + Math.sin(a) * 24); g.lineWidth = 5; g.lineTo(px + Math.cos(a) * 24 + Math.cos(b) * 22, 8 + Math.sin(a) * 24 + Math.sin(b) * 22); g.stroke(); };
  leg(26, .35 + phase, .95); leg(20, .75 + phase, 1.5); leg(-26, 2.2 - phase, 2.9); leg(-20, 1.8 - phase, 2.5);
  g.strokeStyle = '#ffe0b0'; g.lineWidth = 3.4; for (const o of [0, 7]) { g.beginPath(); g.moveTo(44 + o, -48); g.quadraticCurveTo(30 + o, -62, 36 + o, -84); g.moveTo(37 + o, -62); g.lineTo(26 + o, -70); g.moveTo(35 + o, -72); g.lineTo(46 + o, -80); g.stroke(); }
  g.fillStyle = '#d99a5b'; g.beginPath(); g.moveTo(-34, -8); g.lineTo(-46, -14); g.lineTo(-38, 0); g.fill(); g.strokeStyle = '#ff5a5a'; g.lineWidth = 5; g.beginPath(); g.moveTo(26, -14); g.lineTo(40, 0); g.stroke(); g.restore();
}
const sleigh = () => fromDrawing(1000, 300, g => {
  g.strokeStyle = '#e8c27a'; g.lineWidth = 3; g.beginPath(); g.moveTo(230, 170); g.quadraticCurveTo(560, 175, 860, 88); g.stroke();
  deer(g, 430, 165, 1, .1); deer(g, 640, 138, 1, -.15); deer(g, 850, 104, 1, .1); g.fillStyle = '#ff3030'; g.beginPath(); g.arc(918, 68, 7, 0, TAU); g.fill();
  g.fillStyle = '#d8343c'; g.beginPath(); g.moveTo(52, 120); g.quadraticCurveTo(60, 212, 130, 214); g.lineTo(220, 214); g.quadraticCurveTo(262, 206, 262, 160); g.quadraticCurveTo(246, 182, 214, 176); g.quadraticCurveTo(150, 176, 126, 150); g.quadraticCurveTo(100, 112, 52, 120); g.fill();
  g.strokeStyle = '#ffd27a'; g.lineWidth = 6; g.beginPath(); g.moveTo(66, 240); g.lineTo(250, 240); g.quadraticCurveTo(292, 236, 288, 204); g.moveTo(116, 214); g.lineTo(110, 240); g.moveTo(212, 214); g.lineTo(218, 240); g.stroke();
  g.fillStyle = '#a5713f'; g.beginPath(); g.ellipse(104, 118, 40, 44, -.3, 0, TAU); g.fill(); g.fillStyle = '#e23b43'; g.beginPath(); g.ellipse(186, 142, 32, 40, 0, 0, TAU); g.fill(); g.lineWidth = 15; g.strokeStyle = '#e23b43'; g.beginPath(); g.moveTo(196, 128); g.lineTo(240, 146); g.stroke();
  g.fillStyle = '#ffd9bd'; g.beginPath(); g.arc(192, 92, 17, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(198, 109, 17, 17, 0, 0, TAU); g.fill(); g.fillStyle = '#e23b43'; g.beginPath(); g.moveTo(172, 84); g.quadraticCurveTo(184, 46, 150, 50); g.quadraticCurveTo(196, 34, 212, 80); g.fill(); g.fillStyle = '#fff'; g.fillRect(170, 78, 44, 9); g.beginPath(); g.arc(149, 52, 9, 0, TAU); g.fill();
}, { step: 4.5, wide: 5.4, size: .036, deep: .12 });
function sparks(n, seed, cols) { const r = S.random(seed), v = []; for (let i = 0; i < n; i++) { const y = 1 - 2 * r(), q = Math.sqrt(1 - y * y), a = r() * TAU, d = .25 + r() * .75, c = cols[i % cols.length]; v.push(Math.cos(a) * q * d, y * d, Math.sin(a) * q * d, c[0] * .8, c[1] * .8, c[2] * .8, .06 + r() * .06, r(), r()); } return new Float32Array(v); }

/** The scene behind the snow: draws what Decor says is there. */
export class Stage {
  constructor(canvas) {
    this.lamp = new Lamp(canvas, .38); this.cam = new Camera(); this.pops = []; this.show = null; this.level = 1; this.trail = new Trail(); this.wish = 18; this.star = null;
    this.shape = { trees: [1, 2, 3].map(S.tree), garland: S.garland(), lights: S.lights(), head: S.head(), forest: S.forest(), sky: S.sky(), flurry: S.flurry(), things: S.THINGS.map(S.thing), giants: Object.fromEntries(GIANTS.map(k => [k, giant(k)])), spark: sparks(90, 3, [S.COLOR.gold, S.COLOR.white, S.COLOR.red, S.COLOR.blue]), dust: sparks(160, 8, [S.COLOR.gold, S.COLOR.white]) };
    const small = document.createElement('canvas'); small.width = small.height = 176; this.booth = new Lamp(small); this.booth.k = 176 / 720; this.frames = new Map();
  }
  resize(W, cap) { if (this.lamp.ok) { if (cap) this.lamp.glow = 0; this.lamp.resize(cap); } this.W = W; this.cam.place(W); }
  /** A picture of a thing, for the ones held or lying in front of everything. turn: 0..8, how far it has swung. */
  picture(thing, turn) {
    const key = thing.id * 16 + turn; let c = this.frames.get(key); if (c) return c; if (!this.booth.ok) return null;
    this.booth.begin({ yaw: 0, pitch: .06, cx: 360, cy: 360, unit: 118 * 720 / 176, zoom: 1, dist: 11 }, 1); this.booth.draw(this.shape.things[thing.id], { spin: (turn - 4) * .19, light: 1.35 });
    c = document.createElement('canvas'); c.width = c.height = 176; c.getContext('2d').drawImage(this.booth.cv, 0, 0); this.frames.set(key, c); return c;
  }
  pop(x, y, size = 1) { this.pops.push({ x, y, size, age: 0 }); }
  /** Made ahead of time, so the great moment does not stutter. */
  prepare() { this.greet ||= greeting(); this.sled ||= sleigh(); if (this.lamp.ok) { this.lamp.cloud(this.greet); this.lamp.cloud(this.sled); for (const k of GIANTS) this.lamp.cloud(this.shape.giants[k]); } }
  /** A small firework in the far sky. */
  rocket(x, y) { const c = [S.COLOR.red, S.COLOR.gold, S.COLOR.blue, S.COLOR.green, S.COLOR.pink][Math.random() * 5 | 0], o = this.cam.unproject(x, y, -1.5), n = 72, z = 1 / this.cam.zoom; for (let i = 0; i < n; i++) { const p = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - p * p), a = i * 2.4, v = (1.9 + Math.random() * .5) * z; this.trail.add(o, i % 5 ? c : S.COLOR.white, { size: .085 * z, life: 1.3 + Math.random() * .9, vx: Math.cos(a) * q * v, vy: p * v + .2, vz: Math.sin(a) * q * v }); } }
  finale() { this.prepare(); this.show = { age: 0 }; }
  get celebrating() { return this.show ? clamp01(Math.min(this.show.age / 1.2, (17 - this.show.age) / 2)) : 0; }

  draw(decor, dt, t) {
    const l = this.lamp, cam = this.cam, s = this.shape; if (!l.ok) return; cam.step(dt); l.begin(cam, t);
    l.draw(s.sky); l.draw(s.forest); { const y = t * .24 % 7; for (const o of [0, 7]) l.draw(s.flurry, { y: o - y, spin: t * .012 }); }
    const order = decor.trees.map(tree => ({ tree, d: cam.project(tree.x, 0, tree.z).depth })).sort((a, b) => a.d - b.d);
    for (const { tree } of order) {
      // a small beginning left to die goes out with no last blink
      const at = { x: tree.x, z: tree.z, spin: tree.spin }, dim = (1 + .25 * this.celebrating) * (tree.dying ? clamp01(tree.grow / .15) : 1); l.draw(s.trees[tree.seed % 3], { ...at, from: needles(tree.lo), grow: needles(tree.hi), light: dim }); if (tree.wrap > .003) l.draw(s.garland, { ...at, from: along(tree.wrapLo), grow: along(tree.wrapHi), light: dim }); if (tree.light > .01) l.draw(s.lights, { ...at, from: tree.lo, grow: tree.hi, light: tree.light * dim });
      for (const i of tree.items) { if (i.age < 0) continue; const p = decor.where(tree, i), star = i.thing === S.STAR, fly = i.age < .5; l.draw(s.things[i.thing.id], { ...p, scale: i.thing.size * (fly ? .85 + .15 * i.age / .5 : 1), spin: star ? cam.yaw + Math.sin(t * .7) * .35 : tree.spin + i.face + (i.thing.kind === 'gift' ? 0 : Math.sin(t * 1.1 + i.spin * 9) * .25), light: star ? 1.1 + tree.light * .5 : i.thing.kind === 'gift' ? 1.1 : 1.25 }); }
    }
    for (const b of decor.giants) {                                              // the big shapes, each gently swaying where it was put
      const flat = b.kind === 'galaxy', p = b.at, still = b.carried ? .25 : 1; l.draw(s.giants[b.was || b.kind], { x: p.x, y: p.y + Math.sin(t * .9 + b.seed) * .05 * still, z: p.z, scale: b.size, grow: b.grow, light: 1.15 + (b.carried ? .2 : 0), scatter: b.fade * 2.6, fade: 1 - b.fade, tilt: flat ? t * .22 : 0, spin: cam.yaw + b.spin + (flat ? .75 : Math.sin(t * .55 + b.seed) * .5), into: b.was ? s.giants[b.kind] : null, turn: b.turn });
    }
    for (const m of decor.hands.values()) {                                      // light gathering in a fist, and at a finger that is drawing circles
      if (m.mode === 'fist') l.draw(s.spark, { ...cam.unproject(m.x, m.y, 2), scale: (.75 - .45 * m.charge) / cam.zoom, spin: t * 5, light: .3 + m.charge * .8, scatter: (1 - m.charge) * 1.5 });
      else if (m.vee > .05 && !m.veed) l.draw(s.spark, { ...cam.unproject(m.x, m.y, 2), scale: (.5 - .35 * m.vee / .45) / cam.zoom, spin: t * 4, light: .4 + m.vee * 2 });
      else if (m.circle.on && m.air) l.draw(s.spark, { ...cam.unproject(m.x, m.y, 2), scale: .2 / cam.zoom, spin: t * 6, light: .9 });
    }
    for (const g of decor.rings.values()) {                                      // the head of the string: big and bright in front, small and dim behind
      const front = (1 + Math.cos(g.a)) / 2; l.draw(s.head, { ...decor.onRing(g, g.a), scale: .62 + .5 * front, light: g.light * (.8 + .5 * front) * (1 + .1 * Math.sin(t * 11)), spin: t * 3 });
    }
    this.sparks(decor, dt, t); l.loose(this.trail.data, this.trail.step(dt));
    for (const p of this.pops) { p.age += dt; const u = p.age / .9; l.draw(s.spark, { ...cam.unproject(p.x, p.y, 2), scale: p.size * (.2 + 1.3 * Math.sqrt(u)) / cam.zoom, spin: u, light: (1 - u) ** 2 * 1.2, scatter: u }); } this.pops = this.pops.filter(p => p.age < .9);
    if (this.show) this.party(dt, t); l.end();
  }
  /** What a hand leaves behind: gold from a pointing finger, silver from an open hand, bright dust from a shape on the move. And now and then a shooting star. */
  sparks(decor, dt, t) {
    const T = this.trail, cam = this.cam, r = Math.random, K = S.COLOR, near = (x, y) => cam.unproject(x + (r() - .5) * 7, y + (r() - .5) * 7, 1.6), z = 1 / cam.zoom, drift = (m, k) => ({ vx: (m.vx || 0) * .0012 * k + (r() - .5) * .3, vy: -(m.vy || 0) * .0012 * k + (r() - .5) * .3 });
    for (const [id, m] of decor.hands) {
      const v = Math.hypot(m.vx || 0, m.vy || 0); if (!m.air && !m.carry || decor.rings.has(id)) { T.owed.delete(id); continue; } const cols = m.carry ? [K.gold, K.white, K.pink] : m.point ? [K.gold, K.gold, K.white] : [K.silver, K.white, K.blue], thin = m.mouse && !m.carry && !m.circle.on && !m.closed;
      T.stroke(id, m.x, m.y, thin ? 26 : m.point || m.carry ? 6 : 15, (x, y) => { if (v > 60) T.add(near(x, y), cols[r() * 3 | 0], { size: (thin ? .030 : .034 + .045 * r() ** 3) * z, life: thin ? .5 : .5 + r() * .8, ...drift(m, 1) }); });
    }
    T.forget(id => decor.hands.has(id));
    for (const g of decor.rings.values()) {                                      // the tail stays where the head has been, lying round the axis
      const da = g.a - g.pa, dy = g.y - g.py, n = Math.min(30, Math.ceil(Math.abs(da) / .05 + Math.abs(dy) / .05)); if (g.light < .05 || Math.abs(da) < .004 && Math.abs(dy) < .004) continue;
      for (let i = 1; i <= n; i++) { const a = g.pa + da * i / n, front = (1 + Math.cos(a)) / 2, p = decor.onRing(g, a, g.py + dy * i / n), loose = r() < .12; p.x += (r() - .5) * (loose ? .12 : .025); p.y += (r() - .5) * (loose ? .12 : .025);
        T.add(p, loose || r() < .2 ? K.white : K.gold, { size: (.035 + .06 * front) * (.7 + r() * .6), life: .95 + r() * (loose ? .9 : .5), vy: .08 + (loose ? (r() - .5) * .3 : 0), glow: g.light * (.5 + .6 * front) }); }
    }
    for (const b of decor.giants) if (b.was && r() < dt * 40) { const a = r() * TAU; T.add({ x: b.at.x + Math.cos(a) * b.size * .7, y: b.at.y + Math.sin(a) * b.size * .7, z: b.at.z }, K.white, { size: .05, life: .8, vx: Math.cos(a) * .8, vy: Math.sin(a) * .8 }); }
    if (!this.star && (this.wish -= dt) < 0) { const left = r() < .5; this.star = { x: this.W * (left ? .05 + r() * .3 : .65 + r() * .3), y: 40 + r() * 90, vx: (left ? 1 : -1) * (620 + r() * 260), vy: 150 + r() * 90, t: 0 }; this.wish = 24 + r() * 26; }
    const s = this.star; if (s) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; for (let i = 0; i < 5; i++) { const u = r() * dt; T.add(cam.unproject(s.x - s.vx * u, s.y - s.vy * u, -2), r() < .3 ? K.blue : K.white, { size: (.028 + .03 * r()) * z, life: .25 + r() * .6 }); } if (s.t > .75) this.star = null; }
  }
  /** The greeting writes itself across the sky while the sleigh flies past. */
  party(dt, t) {
    const l = this.lamp, cam = this.cam, a = this.show.age += dt; if (a > 17) { this.show = null; return; }
    if (a > 2.5 && a < 14.5 && (this.boom = (this.boom || 0) - dt) < 0) { this.boom = .35 + Math.random() * .6; this.rocket(this.W * (.08 + .84 * Math.random()), 70 + Math.random() * 210); }
    const wide = Math.min(860, this.W * .9), k = wide / 800 / cam.zoom, y = Math.max(128, wide * .1), out = clamp01((a - 15) / 2); l.draw(this.greet, { ...cam.unproject(this.W / 2, y, 0), scale: k, spin: cam.yaw, grow: ease(clamp01(a / 2.6)), scatter: out * 2.2, fade: 1 - out, light: 1.05 });
    const u = (a - 1.5) / 10; if (u > 0 && u < 1) { const reach = this.W + 700, x = u * reach - 350, h = y => y - Math.sin(u * Math.PI) * 70 + Math.sin(a * 2.4) * 7, tilt = Math.cos(u * Math.PI) * .13, small = Math.min(1, this.W / 1000); l.draw(this.sled, { ...cam.unproject(x, h(300), -1), scale: small / cam.zoom, spin: cam.yaw, tilt, light: 1.25 });
      for (let i = 0; i < 5; i++) { const v = u - .035 - i * .022, bx = v * reach - 350; if (v > 0) l.draw(s0(this), { ...cam.unproject(bx - 180 * small, 300 - Math.sin(v * Math.PI) * 70 + i * 3, -1), scale: (.16 + i * .10) * small / cam.zoom, spin: i + t, light: .8 - i * .14 }); } }
  }
}
const s0 = stage => stage.shape.dust;
