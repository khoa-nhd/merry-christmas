import { Lamp } from './lamp.js';
import { Camera } from './camera.js';
import * as S from './shapes.js';
import { GIANTS, filling, giant } from './giants.js';
import * as F from './solid.js';
import { Trail } from './trail.js';
const TAU = Math.PI * 2, clamp01 = v => Math.max(0, Math.min(1, v)), ease = t => t * t * (3 - 2 * t);
// the points of each cloud appear in their own order; these turn a height on the tree (0 foot, 1 tip) into it
const needles = t => t * (1 - S.TREE.low / S.TREE.h) + S.TREE.low / S.TREE.h * clamp01(t / .08), along = t => clamp01((t - .02) / .9);

/** Turns something drawn on a small 2D canvas into points of light, about `wide` units across and centred. */
function fromDrawing(w, h, paint, { step, wide, color, size, deep = .1, seed = 5, glitter = 0 }) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); paint(g); const d = g.getImageData(0, 0, w, h).data, out = [], r = S.random(seed), k = wide / w;
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) { const X = Math.min(w - 1, x + r() * step | 0), Y = Math.min(h - 1, y + r() * step | 0), i = (Y * w + X) * 4; if (d[i + 3] < 130) continue; const col = color ? color(r, X / w, Y / h) : [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]; out.push((X - w / 2) * k, (h / 2 - Y) * k, (r() - .5) * deep, ...col, r() < glitter ? S.RAY + .15 + .15 * r() : size * (.8 + r() * .5), r(), clamp01(X / w * .8 + r() * .2)); }
  return new Float32Array(out);
}
const greeting = () => fromDrawing(1400, 260, g => { g.fillStyle = '#fff'; g.font = '400 190px Newsreader, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Merry Christmas', 700, 140, 1380); }, { step: 3, wide: 8, size: .030, deep: .06, glitter: .016, color: (r, x, y) => { const k = r(), top = 1 - y; return k < .90 ? [1, .72 + .20 * top + .08 * r(), .34 + .40 * top] : k < .95 ? [1, .3, .32] : [1, .98, .92]; } });

function sparks(n, seed, cols) { const r = S.random(seed), v = []; for (let i = 0; i < n; i++) { const y = 1 - 2 * r(), q = Math.sqrt(1 - y * y), a = r() * TAU, d = .25 + r() * .75, c = cols[i % cols.length]; v.push(Math.cos(a) * q * d, y * d, Math.sin(a) * q * d, c[0] * .8, c[1] * .8, c[2] * .8, .06 + r() * .06, r(), r()); } return new Float32Array(v); }

const nth = t => S.THINGS.filter(q => q.kind === t.kind).indexOf(t);              // the how manieth of its kind: each ball and each present looks different
const lazily = (keys, make) => { const o = {}; for (const k of keys) { let v; Object.defineProperty(o, k, { get: () => v ??= make(k) }); } return o; };      // made when first asked for
const BOOTH = 240;                                                               // how many pixels wide the pictures of single things are
/** The scene behind the snow: draws what Decor says is there. */
export class Stage {
  constructor(canvas) {
    this.lamp = new Lamp(canvas, .38); this.cam = new Camera(); this.pops = []; this.show = null; this.level = 1; this.trail = new Trail(); this.wish = 18; this.star = null; this.wind = new Float32Array(25); this.gust = new Float32Array(25); this.lit = false; this.puff = 0; this.live = false; this.veil = 0; this.train = null; this.nextTrain = 0; this.low = 0; this.sharp = 1.25; this.plain = true;
    this.shape = { trees: lazily([0, 1, 2], i => S.tree(i + 1)), garland: S.garland(), lights: S.lights(), head: S.head(), moon: S.moon(), land: F.land(), core: F.core(), bodies: S.THINGS.map(t => F.body(t, nth(t), .42)), close: [], nose: S.gleam([1, .16, .14]), lamp: S.gleam([1, .84, .52]), crystals: [1, 2, 3, 4, 5].map(i => S.crystal(50 + i)), sky: S.sky(), flurry: S.flurry(), things: S.THINGS.map(S.thing), giants: lazily(GIANTS, giant), fill: {}, team: {}, express: [], spark: sparks(90, 3, [S.COLOR.gold, S.COLOR.white, S.COLOR.red, S.COLOR.blue]) };
    this.shape.windows = S.windows(this.shape.land.shines); this.frames = new Map();
  }
  /** Where single things have their picture taken. */
  get booth() { if (!this.studio) { const c = document.createElement('canvas'); c.width = c.height = BOOTH; this.studio = new Lamp(c, 0, true); this.studio.k = BOOTH / 720; } return this.studio; }
  /** cap: how many dots to a pixel at most. Giving it is for a computer that cannot keep up at all: no glow, no sky. */
  resize(W, cap) { if (cap) this.sharp = Math.min(this.sharp, cap); if (this.lamp.g) { if (cap) this.lamp.glow = 0; this.lamp.resize(this.sharp); } this.W = W; this.cam.place(W); }
  /** Coarser (1) or finer (-1) by one step. False when there is no such step. */
  detail(way) { const L = [1.25, 1, .82, .68], real = v => Math.min(devicePixelRatio || 1, v); let i = L.indexOf(this.sharp); if (i < 0 || !this.lamp.ok) return false; do i += way; while (L[i] && real(L[i]) === real(this.sharp)); if (!L[i]) return false; this.sharp = L[i]; this.lamp.resize(this.sharp); return true; }
  /** The whole scene as it first was, points of light on plain dark, or the solid winter village. The old clouds are fetched the first time they are asked for. */
  async classic(on) {
    if (on && !this.old) { const [C, G, D] = await Promise.all([import('./classic/shapes.js'), import('./classic/giants.js'), import('./classic/sleigh.js')]); this.old ??= { trees: lazily([0, 1, 2], i => C.tree(i + 1)), garland: C.garland(), lights: C.lights(), head: C.head(), things: C.THINGS.map(C.thing), giants: lazily(G.GIANTS, G.giant), forest: C.forest(), sky: C.sky(), sled: D.sleigh(fromDrawing), dust: sparks(160, 8, [S.COLOR.gold, S.COLOR.white]) }; }
    this.plain = on;
  }
  /** A picture of a thing, for the ones held or lying in front of everything. turn: 0..8, how far it has swung. */
  picture(thing, turn) {
    const old = this.plain && this.old, key = thing.id * 16 + turn + (old ? 4096 : 0); let c = this.frames.get(key); if (c) return c; if (!this.booth.ok) return null;
    this.booth.begin({ yaw: 0, pitch: old ? .06 : .10, cx: 360, cy: 360, unit: 118 * 720 / 176, zoom: 1, dist: 11 }, 1); const spin = (turn - 4) * .19 + (thing.kind === 'gift' && !old ? .5 : 0), mesh = old ? null : this.shape.close[thing.id] ||= F.body(thing, nth(thing)); const star = thing === S.STAR; if (mesh) this.booth.solids([{ mesh, spin, light: star ? .82 : 1.08 }]); this.booth.draw((old || this.shape).things[thing.id], { spin, light: old ? 1.35 : star ? .45 : 1.2 });
    c = document.createElement('canvas'); c.width = c.height = BOOTH; c.getContext('2d').drawImage(this.booth.cv, 0, 0); this.frames.set(key, c); return c;
  }
  pop(x, y, size = 1) { this.pops.push({ x, y, size, age: 0 }); }
  /** What the first picture does not need is made afterwards in the quiet moments, one piece at a time. Asked for early, all of it at once. */
  prepare(idle) {
    const s = this.shape, l = this.lamp, up = m => { if (l.ok && m) l.mesh(m); return m; }, cloud = c => { if (l.ok) l.cloud(c); }, put = (o, k, make) => () => { o[k] ??= up(make()); };
    this.chores ??= [() => this.booth, () => cloud(this.greet = greeting()), ...[0, 1, 2].map(i => () => this.old && cloud(this.old.trees[i])), ...GIANTS.map(k => () => this.old && cloud(this.old.giants[k])), ...[0, 1, 2].map(i => () => cloud(s.trees[i])), ...GIANTS.flatMap(k => [() => { this.solid(k); }, () => cloud(s.giants[k])]), ...S.THINGS.map(t => () => { s.close[t.id] ||= F.body(t, nth(t)); }), ...Object.entries({ sled: F.sleigh, deer: F.reindeer, leg: F.leg, rein: F.rein }).map(([k, f]) => put(s.team, k, f)), ...[F.engine, F.coach, () => F.coach([.05, .30, .16]), () => F.coach([.10, .22, .50])].map((f, i) => put(s.express, i, f))];
    const go = () => { if (idle && l.g && !l.lost && !l.ok) { setTimeout(() => idle(go), 120); return; } const job = this.chores.shift(); if (!job) return; job(); if (idle) idle(go); else go(); }; go();
  }
  solid(k) { const f = this.shape.fill; if (!(k in f)) { f[k] = filling(k); if (f[k] && this.lamp.ok) this.lamp.mesh(f[k]); } return f[k]; }
  /** A small firework in the far sky. */
  rocket(x, y) { const c = [S.COLOR.red, S.COLOR.gold, S.COLOR.blue, S.COLOR.green, S.COLOR.pink][Math.random() * 5 | 0], o = this.cam.unproject(x, y, -1.5), n = 72, z = 1 / this.cam.zoom; for (let i = 0; i < n; i++) { const p = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - p * p), a = i * 2.4, v = (1.9 + Math.random() * .5) * z; this.trail.add(o, i % 5 ? c : S.COLOR.white, { size: i % 7 ? .070 * z : S.RAY + .34 * z, life: 1.3 + Math.random() * .9, vx: Math.cos(a) * q * v, vy: p * v + .2, vz: Math.sin(a) * q * v }); } }
  finale() { this.prepare(); this.show = { age: 0 }; }
  get celebrating() { return this.show ? clamp01(Math.min(this.show.age / 1.2, (17 - this.show.age) / 2)) : 0; }

  draw(decor, dt, t) {
    const l = this.lamp, cam = this.cam, s = this.shape, old = this.plain && this.old, look = old || s; if (!l.ok) return; if (!this.shown) { this.shown = true; l.cv.style.opacity = 1; } cam.step(dt); if (l.glow) l.glow = this.plain ? .38 : .22; l.begin(cam, t);
    this.veil += ((this.live ? 1 : 0) - this.veil) * (1 - Math.exp(-dt * 2.5)); if (!this.plain) { this.night(decor, dt, t); l.draw(s.sky, { light: 1 - .3 * this.veil }); } else if (old) { l.draw(old.sky); l.draw(old.forest); } this.firm(decor, dt, t); if (!this.plain) l.draw(s.windows, { light: .7 }); this.far(decor, dt, t); { const y = t * .24 % 7; for (const o of [0, 7]) l.draw(s.flurry, { y: o - y, spin: t * .012 }); }
    const order = decor.trees.map(tree => ({ tree, d: cam.project(tree.x, 0, tree.z).depth })).sort((a, b) => a.d - b.d);
    for (const { tree } of order) {
      // a small beginning left to die goes out with no last blink
      const at = { x: tree.x, z: tree.z, spin: tree.spin }, dim = (1 + .25 * this.celebrating) * (tree.dying ? clamp01(tree.grow / .15) : 1);
      l.draw(look.trees[tree.seed % 3], { ...at, from: needles(tree.lo), grow: needles(tree.hi), light: dim }); if (tree.wrap > .003) l.draw(look.garland, { ...at, from: along(tree.wrapLo), grow: along(tree.wrapHi), light: dim }); if (tree.light > .01) l.draw(look.lights, { ...at, from: tree.lo, grow: Math.min(tree.hi, tree.light * 1.25), light: Math.min(1, tree.light * 2.2) * dim });      // they come on one after another, from the foot to the tip
      for (const i of tree.items) if (i.age >= 0) l.draw(look.things[i.thing.id], { ...this.hung(decor, tree, i, t), light: old ? (i.thing === S.STAR ? 1.1 + tree.light * .5 : i.thing.kind === 'gift' ? 1.1 : 1.25) : i.thing === S.STAR ? .85 + tree.light * .35 : 1 });
    }
    for (const b of decor.giants) {                                              // the big shapes, each gently swaying where it was put
      l.draw(look.giants[b.was || b.kind], { ...this.sway(b, t), grow: b.grow, light: (1.15 - .90 * (b.full || 0)) + (b.carried ? .2 : 0), scatter: b.fade * 2.6, fade: 1 - b.fade, into: b.was ? look.giants[b.kind] : null, turn: b.turn });
    }
    for (const m of decor.hands.values()) {                                      // light gathering in a fist, and at a finger that is drawing circles
      if (m.mode === 'fist') l.draw(s.spark, { ...cam.unproject(m.x, m.y, 2), scale: (.75 - .45 * m.charge) / cam.zoom, spin: t * 5, light: .3 + m.charge * .8, scatter: (1 - m.charge) * 1.5 });
      else if (m.vee > .05 && !m.veed) l.draw(s.spark, { ...cam.unproject(m.x, m.y, 2), scale: (.5 - .35 * m.vee / .45) / cam.zoom, spin: t * 4, light: .4 + m.vee * 2 });
      else if (m.circle.on && m.air) l.draw(s.spark, { ...cam.unproject(m.x, m.y, 2), scale: .2 / cam.zoom, spin: t * 6, light: .9 });
    }
    for (const i of decor.ice) l.draw(s.crystals[i.kind % s.crystals.length], { ...cam.unproject(i.x, i.y, 1.6), scale: i.size / cam.zoom, grow: i.grow, fade: 1 - i.fade, scatter: i.fade * 1.6, spin: cam.yaw + Math.sin(t * .8 + i.seed) * (i.free ? .9 : .30), tilt: i.turn, light: 1.05 });
    for (const g of decor.rings.values()) {                                      // the head of the string: big and bright in front, small and dim behind
      const front = (1 + Math.cos(g.a)) / 2; l.draw(look.head, { ...decor.onRing(g, g.a), scale: .62 + .5 * front, light: g.light * (.8 + .5 * front) * (1 + .1 * Math.sin(t * 11)), spin: t * 3 });
    }
    if (this.beam) l.draw(s.lamp, { ...this.beam, scale: 1.1, light: this.beam.k });
    this.sparks(decor, dt, t); l.loose(this.trail.data, this.trail.step(dt));
    for (const p of this.pops) { p.age += dt; const u = p.age / .9; l.draw(s.spark, { ...cam.unproject(p.x, p.y, 2), scale: p.size * (.2 + 1.3 * Math.sqrt(u)) / cam.zoom, spin: u, light: (1 - u) ** 2 * 1.2, scatter: u }); } this.pops = this.pops.filter(p => p.age < .9);
    if (this.show) this.party(dt, t); l.end();
  }
  /** Where a hanging thing is and how it swings. */
  hung(decor, tree, i, t) { const star = i.thing === S.STAR, fly = i.age < .5; return { ...decor.where(tree, i), scale: i.thing.size * (fly ? .85 + .15 * i.age / .5 : 1), spin: star ? this.cam.yaw + Math.sin(t * .7) * .35 : tree.spin + i.face + (i.thing.kind === 'gift' ? 0 : Math.sin(t * 1.1 + i.spin * 9) * .25) }; }
  /** Father Christmas on his way: first below the greeting, then up past the moon. The reindeer pull ahead of him, each a little later up the same path. */
  team(list, dt, t) {
    const u = (this.show.age - 1.5) / 11; if (u <= 0 || u >= 1) return; const { team: M } = this.shape, cam = this.cam, small = Math.min(1, this.W / 1000) * 1.12, reach = this.W + 900, step = (a, b, v) => ease(clamp01((v - a) / (b - a))), Y = v => 318 - 66 * step(.05, .5, v) - 132 * step(.52, .90, v) + Math.sin(v * 26) * 5, face = .24, T = this.trail, r = Math.random, z = 1 / cam.zoom;
    const place = (back, lift = 0) => { const v = u - back * 100 * small / reach, x = v * reach - 380, y = Y(v) - lift, d = (Y(v + .01) - Y(v - .01)) / (.02 * reach); return { ...cam.unproject(x, y, -1), scale: small * z, spin: cam.yaw + face, tilt: -Math.atan(d) }; }, on = (b, [x, y, q], more = 0) => { const c = Math.cos(b.tilt), s = Math.sin(b.tilt), X = x * c - y * s, C = Math.cos(b.spin), S = Math.sin(b.spin); return { ...b, x: b.x + (X * C - q * S) * b.scale, y: b.y + (x * s + y * c) * b.scale, z: b.z + (X * S + q * C) * b.scale, tilt: b.tilt + more }; };
    for (let i = 0; i < 3; i++) { const run = t * 8.5 - i * .9, b = place(i * .86, Math.abs(Math.sin(run)) * 5); list.push({ mesh: M.deer, ...b, tilt: b.tilt + .07 * Math.sin(run) }, { mesh: M.rein, ...b }); for (const g of [-1, 1]) list.push({ mesh: M.leg, ...on(b, [.125, -.045, g * .046], .35 + .75 * Math.sin(run + g * .35)) }, { mesh: M.leg, ...on(b, [-.150, -.040, g * .046], -.25 - .75 * Math.sin(run + .5 + g * .35)) }); if (!i) this.nose = on(b, [.415, .234, .03]); }
    const b = place(3.02); list.push({ mesh: M.sled, ...b, tilt: b.tilt + .03 * Math.sin(t * 2.1) }); for (let i = 0; i < 3; i++) if (r() < dt * 42) { const q = on(b, [-.6 + r() * .5, -.38 + r() * .1, (r() - .5) * .4]); T.add(q, r() < .7 ? S.COLOR.gold : S.COLOR.white, { size: r() < .22 ? S.RAY + (.2 + .3 * r()) * z : (.03 + .035 * r()) * z, life: 1.1 + r() * 1.5, vx: -.3 - r() * .5, vy: -.05 - r() * .25, vz: (r() - .5) * .3 }); }
  }
  /** The night express comes in from the dark, climbs round the lit tree and is gone again. */
  express(list, dt) {
    const g = this.train, END = 27, tree = this.home, T = this.trail, r = Math.random; if (!tree || (g.age += dt) > END + 3) { this.train = null; this.nextTrain = 38; return; }
    const at = q => { const k = clamp01((q - 4) / (END - 8)), far = 1 - ease(clamp01(q / 4.5)), off = ease(clamp01((q - END + 4.5) / 4.5)), R = 1.98 - .80 * k + far * 7 + off * 8, a = -2.5 + .66 * q; return [tree.x + Math.cos(a) * R, 1.02 + 2.15 * k + far * 2.4 + off * 2.6 + .06 * Math.sin(q * 2.2), tree.z + Math.sin(a) * R]; };
    let q = g.age; this.shape.express.forEach((mesh, i) => {
      const a = at(q + .03), b = at(q - .03), p = at(q), dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2], flat = Math.hypot(dx, dz), v = Math.hypot(flat, dy) / .06, seen = clamp01(Math.min(q, END + 1 - q) * 1.2); if (seen > 0) list.push({ mesh, x: p[0], y: p[1], z: p[2], scale: .74, spin: Math.atan2(dz, dx), tilt: Math.atan2(dy, flat), solid: seen, haze: .5 });
      if (!i && seen > 0 && r() < dt * 13) T.add({ x: p[0] + dx / flat * .26, y: p[1] + .26, z: p[2] + dz / flat * .26 }, [.42, .46, .56], { size: .15, life: 1.3 + r() * .7, vy: .55, vx: (r() - .5) * .1, glow: .5 }); if (!i) this.beam = seen > 0 ? { x: p[0] + dx / flat * .36, y: p[1] + .06 + dy / flat * .3, z: p[2] + dz / flat * .36, k: seen } : null; if (seen > 0 && r() < dt * 16) T.add({ x: p[0] + (r() - .5) * .3, y: p[1] - .14, z: p[2] + (r() - .5) * .3 }, S.COLOR.gold, { size: r() < .3 ? S.RAY + .18 + .2 * r() : .035, life: .9 + r() * 1.1, vy: -.15 }); q -= (i ? .60 : .66) / v;
    });
  }
  sway(b, t) { const flat = b.kind === 'galaxy', p = b.at, still = b.carried ? .25 : 1; return { x: p.x, y: p.y + Math.sin(t * .9 + b.seed) * .05 * still, z: p.z, scale: b.size, tilt: flat ? t * .22 : 0, spin: this.cam.yaw + b.spin + (flat ? .75 : Math.sin(t * .55 + b.seed) * .5) }; }
  /** Everything solid: the land with its houses and forest, the heart of the tree and what hangs on it. */
  firm(decor, dt, t) {
    const s = this.shape, list = [], lit = decor.trees.reduce((a, b) => b.light > (a?.light || 0) ? b : a, null); this.home = lit || decor.trees[0]; this.nose = this.beam = null; if (this.plain) { for (const b of decor.giants) b.full = 0; return; }
    for (const tree of decor.trees) {
      const h = S.TREE.h; if (needles(tree.hi) > .02) list.push({ mesh: s.core, x: tree.x, z: tree.z, spin: tree.spin, low: needles(tree.lo) * h - (tree.lo < .02 ? 1 : 0), high: needles(tree.hi) * h - .10, solid: tree.dying ? clamp01(tree.grow / .15) : 1 });
      for (const i of tree.items) if (i.age >= 0 && s.bodies[i.thing.id]) list.push({ mesh: this.cam.zoom > 1.35 && s.close[i.thing.id] || s.bodies[i.thing.id], ...this.hung(decor, tree, i, t), light: 1 + .10 * tree.light });
    }
    for (const b of decor.giants) { const ready = !b.was && b.grow > .92 && !b.fade && this.solid(b.kind); b.full = clamp01((b.full || 0) + (ready ? dt / 1.1 : -dt / .28)); if (b.full > 0 && s.fill[b.kind] && !b.was) list.push({ mesh: s.fill[b.kind], ...this.sway(b, t), high: -1.15 + 2.35 * ease(b.full), solid: 1 - b.fade }); if (ready && b.full < 1) for (let i = 0; i < 3; i++) { const a = Math.random() * TAU, y = -1.15 + 2.35 * ease(b.full); this.trail.add({ x: b.at.x + Math.cos(a) * b.size * .6, y: b.at.y + y * b.size, z: b.at.z + Math.sin(a) * b.size * .6 }, S.COLOR.white, { size: i ? .05 : S.RAY + .3, life: .5, vy: .3 }); } }      // once the points have found their places the shape fills with glass from the foot up
    if (this.show) this.team(list, dt, t); if (this.train) this.express(list, dt);
    this.lamp.solids(list, lit ? [lit.x, lit.z, lit.light] : undefined, { mesh: s.land.mesh, haze: .85, solid: 1 - .34 * this.veil });
  }
  /** Sky, moon and northern lights. A hand moving through the air pushes the lights like a curtain, and they swing on after it. */
  night(decor, dt, t) {
    const { wind: f, gust: v, cam } = this, W = this.W, n = Math.min(4, Math.ceil(dt * 90)), h = dt / n; for (const m of decor.hands.values()) { if (!m.air || m.mouse && !m.fresh && !m.vx && !m.vy) continue; const at = m.x / W * 24, go = Math.max(-2600, Math.min(2600, (m.vx || 0) * .55 - (m.vy || 0))); for (let i = 0; i < 25; i++) v[i] += go * .0042 * Math.exp(-(((i - at) / 2.1) ** 2)) * dt * (m.mouse ? 1.2 : 2.2); }
    for (let k = 0; k < n; k++) { for (let i = 0; i < 25; i++) v[i] += ((f[Math.max(0, i - 1)] + f[Math.min(24, i + 1)] - 2 * f[i]) * 46 - f[i] * 3.4 - v[i] * 1.15) * h; for (let i = 0; i < 25; i++) f[i] = Math.max(-1.3, Math.min(1.3, f[i] + v[i] * h)); }
    const lamps = decor.trees.reduce((s, x) => s + x.light, 0), away = clamp01((Math.cos(cam.yaw) - .2) / .5), x = W * .815 + Math.sin(cam.yaw) * W * 1.1, y = 128 + (cam.pitch - .08) * 300 + 118 * ease(this.low = clamp01(this.low + (this.show && this.show.age < 14.5 ? dt : -dt) / 2.4));      // it sinks below the greeting, so the sleigh can fly past it
     this.lamp.night({ solid: 1 - .80 * this.veil, aurora: .24 - .08 * this.veil + .10 * this.celebrating, moon: { x: x / 720, y: 1 - y / 720, r: .042, light: away * (1 - .5 * this.veil) }, shift: cam.yaw * 1.4, land: .15, warm: .75 + .4 * Math.min(1, lamps), wind: f });
    if (away > .01) { const p = cam.unproject(x, y, -5), k = cam.project(p.x, p.y, p.z).k; this.lamp.draw(this.shape.moon, { ...p, scale: 60 / k, light: .95 - .10 * this.veil, fade: away * (1 - .12 * this.veil) }); }
  }
  /** What happens far away: smoke from the chimneys, and the train when the tree has been lit. */
  far(decor, dt, t) {
    if (this.plain) { this.lit = decor.on; this.nextTrain = 3; this.train = null; return; } const r = Math.random, T = this.trail; if ((this.puff -= dt) < 0) { this.puff = .16; const [x, y, z] = this.shape.land.smoke[r() * this.shape.land.smoke.length | 0]; T.add({ x, y, z }, [.17, .19, .25], { size: .13, life: 2.6 + r() * 1.4, vx: .10 + r() * .08, vy: .62 + r() * .2, glow: .55 }); }
    if (decor.on !== this.lit) { this.lit = decor.on; if (this.lit) { this.nextTrain = 3; } } if (this.lit && !this.train && !this.show && (this.nextTrain -= dt) < 0) { this.prepare(); this.train = { age: 0 }; decor.say('train', this.W / 2); }
  }
  /** What a hand leaves behind: gold from a pointing finger, silver from an open hand, bright dust from a shape on the move. And now and then a shooting star. */
  sparks(decor, dt, t) {
    const T = this.trail, cam = this.cam, r = Math.random, K = S.COLOR, near = (x, y) => cam.unproject(x + (r() - .5) * 7, y + (r() - .5) * 7, 1.6), z = 1 / cam.zoom, drift = (m, k) => ({ vx: (m.vx || 0) * .0012 * k + (r() - .5) * .3, vy: -(m.vy || 0) * .0012 * k + (r() - .5) * .3 });
    for (const [id, m] of decor.hands) {
      const v = Math.hypot(m.vx || 0, m.vy || 0); if (!m.air && !m.carry || decor.rings.has(id)) { T.owed.delete(id); continue; } const cols = m.carry ? [K.gold, K.white, K.pink] : m.point ? [K.gold, K.gold, K.white] : [K.silver, K.white, K.blue], thin = m.mouse && !m.carry && !m.circle.on && !m.closed;
      T.stroke(id, m.x, m.y, thin ? 26 : m.point || m.carry ? 6 : 15, (x, y) => { if (v > 60) T.add(near(x, y), cols[r() * 3 | 0], { size: !thin && r() < .10 ? S.RAY + (.12 + .16 * r()) * z : (thin ? .030 : .034 + .045 * r() ** 3) * z, life: thin ? .5 : .5 + r() * .8, ...drift(m, 1) }); });
    }
    T.forget(id => decor.hands.has(id));
    for (const g of decor.rings.values()) {                                      // the tail stays where the head has been, lying round the axis
      const da = g.a - g.pa, dy = g.y - g.py, n = Math.min(30, Math.ceil(Math.abs(da) / .05 + Math.abs(dy) / .05)); if (g.light < .05 || Math.abs(da) < .004 && Math.abs(dy) < .004) continue;
      for (let i = 1; i <= n; i++) { const a = g.pa + da * i / n, front = (1 + Math.cos(a)) / 2, p = decor.onRing(g, a, g.py + dy * i / n), loose = r() < .12; p.x += (r() - .5) * (loose ? .12 : .025); p.y += (r() - .5) * (loose ? .12 : .025);
        T.add(p, loose || r() < .2 ? K.white : K.gold, { size: (.035 + .06 * front) * (.7 + r() * .6), life: .95 + r() * (loose ? .9 : .5), vy: .08 + (loose ? (r() - .5) * .3 : 0), glow: g.light * (.5 + .6 * front) }); }
    }
    for (const b of decor.giants) if (b.was && r() < dt * 40) { const a = r() * TAU; T.add({ x: b.at.x + Math.cos(a) * b.size * .7, y: b.at.y + Math.sin(a) * b.size * .7, z: b.at.z }, K.white, { size: .05, life: .8, vx: Math.cos(a) * .8, vy: Math.sin(a) * .8 }); }
    if (!this.star && (this.wish -= dt) < 0) { const left = r() < .5; this.star = { x: this.W * (left ? .05 + r() * .3 : .65 + r() * .3), y: 40 + r() * 90, vx: (left ? 1 : -1) * (620 + r() * 260), vy: 150 + r() * 90, t: 0 }; this.wish = 24 + r() * 26; }
    if (!this.star && t - (this.flung || -9) > 2.2) for (const [id, m] of decor.hands) if (!m.mouse && m.air && m.palm && !m.closed && !decor.rings.has(id) && m.vy < -1150 && Math.abs(m.vy) > Math.abs(m.vx || 0) * 1.1) { this.flung = t; this.star = { x: m.x, y: m.y - 30, vx: Math.max(-500, Math.min(500, m.vx * .6)) || 60, vy: -820, t: 0 }; decor.say('wish', m.x); break; }      // an open hand flicked upwards sends one off
    const s = this.star; if (s) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; T.add(cam.unproject(s.x, s.y, -2), K.white, { size: S.RAY + .55 * z, life: .16 }); for (let i = 0; i < 7; i++) { const u = r() * dt; T.add(cam.unproject(s.x - s.vx * u, s.y - s.vy * u, -2), r() < .3 ? K.blue : K.white, { size: (.028 + .03 * r()) * z, life: .25 + r() * .6 }); } if (s.t > .75) this.star = null; }
  }
  /** The greeting writes itself across the sky while the sleigh flies past. */
  party(dt, t) {
    const l = this.lamp, cam = this.cam, a = this.show.age += dt; if (a > 17) { this.show = null; return; }
    if (this.plain && a > 2.5 && a < 14.5 && (this.boom = (this.boom || 0) - dt) < 0) { this.boom = .35 + Math.random() * .6; this.rocket(this.W * (.08 + .84 * Math.random()), 70 + Math.random() * 210); }
    const wide = Math.min(860, this.W * .9), k = wide / 800 / cam.zoom, y = Math.max(128, wide * .1), out = clamp01((a - 15) / 2); l.draw(this.greet, { ...cam.unproject(this.W / 2, y, 0), scale: k, spin: cam.yaw, grow: ease(clamp01(a / 2.6)), scatter: out * 2.2, fade: 1 - out, light: 1.05 });
    const o = this.plain && this.old, u = (a - 1.5) / 10; if (o && u > 0 && u < 1) { const reach = this.W + 700, x = u * reach - 350, h = 300 - Math.sin(u * Math.PI) * 70 + Math.sin(a * 2.4) * 7, small = Math.min(1, this.W / 1000); l.draw(o.sled, { ...cam.unproject(x, h, -1), scale: small / cam.zoom, spin: cam.yaw, tilt: Math.cos(u * Math.PI) * .13, light: 1.25 });
      for (let i = 0; i < 5; i++) { const v = u - .035 - i * .022; if (v > 0) l.draw(o.dust, { ...cam.unproject(v * reach - 350 - 180 * small, 300 - Math.sin(v * Math.PI) * 70 + i * 3, -1), scale: (.16 + i * .10) * small / cam.zoom, spin: i + t, light: .8 - i * .14 }); } }
    if (this.nose) l.draw(s0(this), { ...this.nose, scale: this.nose.scale, light: .9 + .2 * Math.sin(t * 9) });
  }
}
const s0 = stage => stage.shape.nose;
