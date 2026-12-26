import { GIANTS } from './giants.js';
import { tumble, rouse } from './lying.js';
import { gather, flung } from '../glide.js';
import { TREE, reach, onTree, THINGS, HANG, GIFTS, STAR } from './shapes.js';
/** The rules of play in the air: grow trees, hang things, lights, sprays, zoom. Positions are screen pixels at 720 tall; no drawing here.
 *  Tell it about every hand each frame with hand(id, {x, y, closed, fist, point, air}); `air` is false while the hand is busy with snow or mist. */
export const D = { trees: 1, size: .88, hold: .45, throwAt: 800, turns: 2, wrapTurns: 2.5, reachX: 260, whole: .97, front: 36, onTree: 60, clapSpeed: 350, clapAhead: .1, spray: 13, finale: 5, show: 17, again: 60, raise: .8, high: 330, ready: .7, both: .5, calm: 1.1, iceAgain: 8 };
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t), wrap = a => a - TAU * Math.round(a / TAU);
/** Adds `d` of height to the built part lo..hi: first towards the hand at `t`, the rest on both sides (`up` of it upward), and what meets the foot or the tip goes the other way. */
function spread(lo, hi, d, t, up = .5) {
  const a = clamp(t - hi, 0, d), b = clamp(lo - t, 0, d - a), rest = d - a - b; hi += a + rest * up; lo -= b + rest * (1 - up);
  if (hi > 1) { lo -= hi - 1; hi = 1; } if (lo < 0) { hi -= lo; lo = 0; } return [lo, Math.min(1, hi)];
}
const rot = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return { x: c * p.x - s * p.z, y: p.y, z: s * p.x + c * p.z }; };

/** Notices when something is moving round and round. Gives the signed angle turned since the last call, once it is surely a circle. */
export class Circler {
  constructor() { this.reset(); }
  reset() { this.last = null; this.dir = null; this.sum = 0; this.pts = []; this.quiet = 0; this.on = false; this.x = this.y = 0; }
  feed(x, y, dt) {
    if (!this.last) { this.last = { x, y }; return 0; } const dx = x - this.last.x, dy = y - this.last.y; this.quiet += dt; if (this.quiet > .55) this.reset();
    if (Math.hypot(dx, dy) < 9) return 0; this.last = { x, y }; this.quiet = 0; this.pts.push([x, y]); if (this.pts.length > 40) this.pts.shift();
    const a = Math.atan2(dy, dx), d = this.dir === null ? 0 : wrap(a - this.dir); this.dir = a; if (Math.abs(d) > 1.9) { this.sum = 0; this.on = false; this.pts = []; return 0; }
    if (d * this.sum < 0 && Math.abs(d) > .5) { this.sum *= .4; } this.sum += d; if (Math.abs(this.sum) < TAU * .8) { this.on = false; return 0; }
    const xs = this.pts.map(p => p[0]), ys = this.pts.map(p => p[1]), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys); if (Math.min(w, h) < 26 || Math.max(w, h) > 420 || Math.max(w, h) > 3.4 * Math.min(w, h)) return 0;
    const first = !this.on; this.on = true; this.x = (Math.max(...xs) + Math.min(...xs)) / 2; this.y = (Math.max(...ys) + Math.min(...ys)) / 2; return first ? this.sum : d;
  }
}

export class Decor {
  constructor(cam, W, rnd = Math.random) { this.cam = cam; this.W = W; this.rnd = rnd; this.trees = []; this.giants = []; this.turnOf = 0; this.front = []; this.hands = new Map(); this.events = []; this.on = false; this.next = 0; this.time = 0; this.view = null; this.gone = []; this.clapped = -9; this.pair = null; this.rings = new Map(); this.ice = []; }
  say(type, x, extra) { this.events.push({ type, x, ...extra }); }

  // ---------- where things are ----------
  /** The tree under a screen point, with how far up it (0 foot, 1 tip) and how far to the side in world units. */
  spot(tree, x, y) { const f = this.cam.project(tree.x, 0, tree.z), u = (x - f.x) / f.k, v = (f.y - y) / (f.k * Math.cos(this.cam.pitch)); return { u, v, t: (v - TREE.low) / (TREE.h - TREE.low), k: f.k, depth: f.depth }; }
  treeAt(x, y, pad = .3) { let best = null; for (const tree of this.trees) { if (tree.grow < .95) continue; const s = this.spot(tree, x, y); if (s.t < -.14 || s.t > 1.22 || Math.abs(s.u) > reach(clamp(s.t, 0, 1)) + pad) continue; if (!best || s.depth > best.s.depth) best = { tree, s }; } return best; }
  place(tree, l) { const p = rot(l, tree.spin); return { x: p.x + tree.x, y: p.y, z: p.z + tree.z }; }

  // ---------- hands ----------
  hand(id, h) {
    let m = this.hands.get(id); if (!m) this.hands.set(id, m = { id, circle: new Circler(), closed: false, x: h.x, y: h.y, held: null, spin: 0, charge: 0 });
    Object.assign(m, { px: m.x, py: m.y, x: h.x, y: h.y, point: h.point, two: h.two, palm: h.palm, size: h.size, mouse: h.mouse, fist: h.fist, air: h.air, wind: h.mouse ? null : h.wind, was: m.closed, closed: h.closed, fresh: true });
    if (h.closed && m.was && h.fist && m.mode === 'hold' && m.made && m.age < .6) { m.mode = 'fist'; m.charge = 0; m.held = null; }   // the fingers were only on their way to a fist
    if (h.closed && !m.was) this.close(m, h); if (!h.closed && m.was) this.open(m);
  }
  /** Is this hand holding something of ours, so the snow should leave it alone? */
  cancel(id) { const m = this.hands.get(id); if (m) { this.letGo(m); if (m.held) this.drop(m); m.mode = null; } }
  busy(id) { const m = this.hands.get(id); return !!m && (!!m.held || !!m.carry || m.mode === 'fist' || m.mode === 'zoom'); }
  leave(id, thrown = false) { const m = this.hands.get(id); if (!m) return; this.letGo(m, thrown); if (m.held) this.drop(m); this.hands.delete(id); }
  close(m, h) {
    m.mode = null; m.age = 0; if (!h.air) return; const on = this.front.findLast?.(i => Math.hypot(i.x - m.x, i.y - m.y) < i.r + 16);
    const big = !on && this.giantAt(m.x, m.y); if (h.fist && !on && !big) { m.mode = 'fist'; m.charge = 0; return; }
    if (big) { const p = this.on2d(big); big.carried = true; m.mode = 'hold'; m.made = false; m.age = 0; m.carry = big; m.vx = m.vy = 0; m.ox = p.x - m.x; m.oy = p.y - m.y; this.say('take', m.x, { thing: { sound: 'glass' } }); return; }
    m.mode = 'hold'; m.age = 0; if (on) { this.front.splice(this.front.indexOf(on), 1); m.held = on.thing; m.made = false; } else m.made = true, m.held = this.choose(m.x, m.y); this.say('take', m.x, { thing: m.held });
  }
  /** Near a bare tree top it is the star; low by the foot, a gift; otherwise the next thing to hang. */
  choose(x, y) {
    for (const tree of this.trees) { if (tree.grow < .95) continue; const s = this.spot(tree, x, y); if (s.t > .84 && s.t < 1.5 && Math.abs(s.u) < .9 && !tree.star) return STAR; if (s.v < .75 && s.v > -.4 && Math.abs(s.u) < 2.3) return GIFTS[this.next++ % GIFTS.length]; }
    return HANG[this.next++ % HANG.length];
  }
  open(m) { if (m.carry) { m.mode = null; this.letGo(m, true); return; } const mode = m.mode; m.mode = null; if (mode === 'fist' && m.charge >= D.ready) this.burst(m.x, m.y); else if (m.held) this.drop(m); m.held = null; }
  drop(m) {
    const x = m.x, y = m.y, thing = m.held; m.held = null; const at = this.treeAt(x, y, thing === STAR ? .7 : .35);
    if (at && this.attach(at.tree, thing, x, y)) return; const q = this.toss(m); this.fall(thing, x, y, clamp(q.vx * .75, -900, 900), clamp(q.vy * .75, -800, 300));
  }
  /** Hang a thing where it was let go: it stays at that very spot on the screen. False if it can't go there. */
  attach(tree, thing, x, y, to = null, delay = 0) {
    const s = this.spot(tree, x, y), from = this.cam.unproject(x, y, s.depth + Math.max(.2, reach(clamp(s.t, 0, 1)))); let l;
    if (thing === STAR) { if (tree.star || !to && s.t < .62) return false; l = { x: 0, y: TREE.h + .2, z: 0 }; }
    else if (to) l = to;
    else if (thing.kind === 'gift') { if (s.v > .95) return false; l = this.foot(tree, clamp(s.u, -1.9, 1.9)); }
    else { const t = clamp(s.t, .02, .97), q = reach(t) * 1.03, u = clamp(s.u, -q, q), p = this.cam.unproject(x, y, s.depth + Math.sqrt(q * q - u * u)); l = rot({ x: p.x - tree.x, y: clamp(p.y, .3, TREE.h), z: p.z - tree.z }, -tree.spin); const far = Math.hypot(l.x, l.z); if (far > q) { l.x *= q / far; l.z *= q / far; } }
    const item = { thing, l, from, age: -delay, spin: this.rnd() * .8 - .4, face: Math.atan2(-l.x, l.z) }; tree.items.push(item); if (thing === STAR) tree.star = item;
    if (tree.items.length > D.onTree) tree.items.splice(tree.items.findIndex(i => i !== tree.star), 1); return true;
  }
  foot(tree, u) { const n = tree.items.filter(i => i.thing.kind === 'gift').length, z = 1.0 + (n % 3) * .16; return rot({ ...rot({ x: u, y: 0, z }, -0), y: .24 }, this.cam.yaw - tree.spin); }

  // ---------- things in front ----------
  fall(thing, x, y, vx = 0, vy = 0) { this.front.push({ thing, x, y, vx, vy, r: thing.size * 50, rot: 0, vr: clamp(vx * .008, -6, 6) + (this.rnd() - .5) * 3, age: 0, rest: false, turn: this.rnd() * TAU }); const stay = this.front.filter(i => !i.out); if (stay.length > D.front) stay[0].out = .01; }      // the oldest fades away
  /** A fist opening: by a tree the things fly onto it, elsewhere they spray out and rain down on the snow. */
  burst(x, y) {
    const near = this.treeAt(x, y, 1.1); this.say('burst', x, { y, tree: !!near });
    if (near) { const tree = near.tree, n = tree.items.length; for (let i = 0; i < D.spray; i++) { const t = .06 + ((i * .618 + n * .37) % 1) * .82, l = onTree(t, (i + n) * 2.399, 1.03); this.attach(tree, HANG[(this.next + i) % HANG.length], x, y, l, i * .05); } this.next += D.spray; if (!tree.star) this.attach(tree, STAR, x, y, {}, .75); for (const u of [-1.2, 1.1]) if (tree.items.filter(i => i.thing.kind === 'gift').length < 6) this.attach(tree, GIFTS[this.next++ % GIFTS.length], x, y, this.foot(tree, u + this.rnd() * .3), .5); return; }
    for (let i = 0; i < D.spray; i++) { const a = -Math.PI / 2 + (i / (D.spray - 1) - .5) * 2.5, v = 330 + this.rnd() * 420; this.fall(THINGS[(this.next + i) % (THINGS.length - 1)], x, y, Math.cos(a) * v, Math.sin(a) * v); } this.next += D.spray;
  }

  // ---------- big shapes, one of each ----------
  on2d(b) { return this.cam.project(b.at.x, b.at.y, b.at.z); }
  giantAt(x, y, pad = 1) { let best = null, near = 1; for (const b of this.giants) { if (b.fly || b.grow < .6) continue; const p = this.on2d(b), d = Math.hypot(p.x - x, p.y - y) / (p.k * b.size * .85 * pad); if (d < near) { near = d; best = b; } } return best; }
  /** The next shape that is not out yet, or null when every one is. */
  nextKind() { for (let i = 0; i < GIANTS.length; i++) { const k = GIANTS[(this.turnOf + i) % GIANTS.length]; if (!this.giants.some(b => b.kind === k)) { this.turnOf = (GIANTS.indexOf(k) + 1) % GIANTS.length; return k; } } return null; }
  float(x, y) { return this.cam.unproject(clamp(x, 70, this.W - 70), clamp(y, 190, 540), .9); }
  bring(x, y, whole = true) { const kind = this.nextKind(); if (!kind) return null; const b = { kind, at: this.float(x, y), size: Math.min(D.size, this.W / 420), grow: 0, to: whole ? 1 : 0, idle: 0, spin: 0, extra: 0, turn: 0, was: null, fade: 0, seed: this.rnd() * 9, fly: null, carried: false }; this.giants.push(b); if (whole) this.say('shape', x, { y }); return b; }
  /** The points of one shape fly over and become the next. */
  change(b) { if (b.was || b.grow < .6) return false; const kind = this.nextKind(); if (!kind) return false; b.was = b.kind; b.kind = kind; b.turn = 0; this.say('changed', this.on2d(b).x); return true; }
  /** Two fingers held still, or a double click: over a shape it changes, elsewhere something new appears. */
  conjure(x, y) { const b = this.giantAt(x, y, 1.15); return b ? this.change(b) : !!this.bring(x, y); }
  toss(m) { const x = m.vx || 0, y = m.vy || 0; return flung(m.mouse ? {} : m, x, y, this.time); }      // a mouse button is noticed at once
  letGo(m, thrown = false) { const b = m.carry; if (!b) return; m.carry = null; b.carried = false; const q = this.toss(m); if (thrown && m.age > .16 && q.v > D.throwAt) { const p = this.on2d(b), k = Math.max(1, 1000 / q.v); b.fly = { x: p.x, y: p.y, vx: clamp(q.vx * k, -1800, 1800), vy: clamp(q.vy * k, -1800, 1800), t: 0 }; } }
  stepGiants(dt) {
    for (const m of this.hands.values()) {
      const slow = Math.hypot(m.vx || 0, m.vy || 0) < 300; if (!m.two || !m.air) { m.vee = 0; m.veed = false; } else if (!m.veed) { m.vee = slow ? (m.vee || 0) + dt : Math.max(0, (m.vee || 0) - dt * 2); if (m.vee > D.hold) { m.veed = true; this.conjure(m.x, m.y); } }
      if (m.carry) { const to = this.float(m.x + m.ox, m.y + m.oy), k = 1 - Math.exp(-dt * 16); for (const q of ['x', 'y', 'z']) m.carry.at[q] += (to[q] - m.carry.at[q]) * k; }
    }
    for (const b of this.giants) {
      this.ripen(b, dt, x => this.say('shape', x)); b.grow += (b.to - b.grow) * (1 - Math.exp(-dt * 3.2)); if (b.to === 1 && b.grow > .995) b.grow = 1; if (b.was && (b.turn += dt / 1.15) >= 1) { b.was = null; b.turn = 0; }
      b.spin += b.extra * dt; b.extra *= Math.exp(-dt * 1.1); if (Math.abs(b.extra) < .6) b.spin += (Math.round(b.spin / TAU) * TAU - b.spin) * (1 - Math.exp(-dt * 1.2));     // after a whirl it comes round to face us again
      if (b.fly) { const f = b.fly; f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 500 * dt; b.at = this.cam.unproject(f.x, f.y, .9); b.fade = clamp((f.t - .18) / .5, 0, 1); if (!f.said && f.t > .2) { f.said = true; this.say('gone', f.x, { y: f.y }); } }
    }
    this.giants = this.giants.filter(b => b.fade < 1 && !(b.dying && b.grow < .02));
  }
  /** Left half drawn: most of one finishes itself, a small beginning fades away. */
  ripen(t, dt, done) { t.idle += dt; if (t.to < 1 && t.idle > .9) { if (t.to > .35) t.to = Math.min(1, t.to + dt * .5); else { t.to = 0; t.dying = true; } if (t.to === 1) done(this.cam.project((t.at || t).x, 0, (t.at || t).z).x); } }

  // ---------- ice crystals ----------
  /** An open hand held still in the free air: now and then a crystal grows above it, each time another one. Moved away, it lets go of the crystal, which sinks turning into the snow. */
  stepIce(dt, surface) {
    for (const m of this.hands.values()) {
      const still = !m.mouse && m.air && m.palm && !m.closed && !m.two && !m.point && !this.rings.has(m.id) && Math.hypot(m.vx || 0, m.vy || 0) < (m.ice ? 150 : 75) && (m.ice || !this.treeAt(m.x, m.y) && !this.giantAt(m.x, m.y)); m.calm = still ? Math.min(D.calm + .1, (m.calm || 0) + dt) : Math.max(0, (m.calm || 0) - dt * 7);
      if (!m.ice && m.calm > D.calm && !(this.time - this.iced < D.iceAgain)) { this.iced = this.time; m.ice = { x: m.x, y: m.y - 78, grow: 0, size: .56, kind: this.next + this.ice.length + (this.rnd() * 5 | 0), seed: this.rnd() * 9, turn: 0, fade: 0, free: false, vx: 0, vy: 0 }; this.ice.push(m.ice); this.say('ice', m.x); }
      if (m.ice) { const i = m.ice, k = 1 - Math.exp(-dt * 7); if (m.calm > 0) { i.x += (m.x - i.x) * k; i.y += (m.y - 78 - i.y) * k; i.grow = Math.min(1, i.grow + dt / 2.6); } else { i.free = true; i.vx = clamp((m.vx || 0) * .10, -90, 90); i.vy = -34; m.ice = null; } }
    }
    const held = new Set([...this.hands.values()].map(m => m.ice)); for (const i of this.ice) { if (!i.free) { if (!held.has(i)) i.free = true; continue; } i.vy += (46 - i.vy) * (1 - Math.exp(-dt * .9)); i.vx *= Math.exp(-dt * .5); i.x += (i.vx + Math.sin(this.time * 1.1 + i.seed) * 16) * dt; i.y += i.vy * dt; i.turn += dt * .22; if (i.grow < .30 || i.y > surface(i.x) - 26) { if (!i.fade) this.say('melt', i.x, { y: i.y }); i.fade += dt / .8; } }
    this.ice = this.ice.filter(i => i.fade < 1); while (this.ice.length > 7) this.ice.shift();
  }

  // ---------- trees ----------
  /** The mouse has no depth to go round in, so its flat circle is read as one: the lower side is near, the right side is right. */
  mouseWind(m, dt) {
    const c = m.circle, a = m.point ? c.feed(m.x, m.y, dt) : (c.reset(), 0); if (!a || !m.air) return null;
    return { turn: Math.abs(a), way: a > 0 ? -1 : 1, angle: Math.atan2(m.x - c.x, m.y - c.y), x: c.x, y: c.y };
  }
  /** A hand going round an upright axis at screen x = w.x, at height w.y: that winds up a tree, then its lights, then spins it. */
  wind(id, w) {
    const { x, y, way } = w, turn = w.turn / TAU, spun = -way * w.turn;
    const column = b => !b.dying && !b.fly && Math.abs(this.on2d(b).x - x) < 170;   // the axis is upright: climbing or sinking is still the same thing being wound
    const half = this.giants.find(b => b.to < 1 && column(b)); if (half) { half.idle = 0; half.to = Math.min(1, half.to + turn / D.turns); if (half.to === 1 && turn) this.say('shape', x); this.circleGiant(id, w, half); return; }
    const big = this.giantAt(x, y); if (big) { big.extra = clamp(big.extra + spun * .8, -7, 7); this.circleGiant(id, w, big); return; }
    const across = t => Math.abs(this.cam.project(t.x, 0, t.z).x - x);
    let tree = this.trees.find(t => (t.to < 1 || t.toWrap < 1) && across(t) < D.reachX) || this.treeAt(x, y, .5)?.tree || this.trees.find(t => !t.dying && across(t) < Math.max(170, 1.1 * this.spot(t, x, y).k));   // wound a little too high or too low still means the tree
    if (!tree && turn && this.trees.length < D.trees && !this.trees.some(t => across(t) < 120)) { const g = this.cam.ground(clamp(x, 90, this.W - 90)); tree = { x: g.x, z: g.z, grow: 0, to: 0, lo: 0, hi: 0, toLo: 0, toHi: 0, wrap: 0, toWrap: 0, wrapLo: 0, wrapHi: 0, toWrapLo: 0, toWrapHi: 0, ref: null, dir: 0, spin: 0, extra: 0, light: 0, items: [], star: null, idle: 0, seed: this.trees.length }; tree.lo = tree.hi = tree.toLo = tree.toHi = clamp(this.spot(tree, x, y).t, 0, 1); this.trees.push(tree); this.say('sprout', x); }
    if (!tree) { if (!turn) return; const old = this.giants.find(column); if (old) { old.extra = clamp(old.extra + spun * .8, -7, 7); this.circleGiant(id, w, old); return; } const b = this.bring(x, Math.min(y, 420), false); if (b) { this.say('sprout', x); this.circleGiant(id, w, b); } return; }
    const height = this.spot(tree, x, y).t, t = clamp(height, 0, 1); this.circleTree(id, w, tree, clamp(height, .07, 1.05)); if (!turn) return;
    tree.idle = 0; tree.dying = false; if (tree.ref === null) tree.ref = t; else if (Math.abs(t - tree.ref) > .04) { tree.dir = Math.sign(t - tree.ref); tree.ref = t; }
    const up = .5 + .2 * tree.dir;
    if (tree.to < 1) this.raise(tree, turn / D.turns, t, up, x);
    else if (tree.grow > .95 && tree.toWrap < 1) {
      if (!tree.toWrap) tree.wrapLo = tree.wrapHi = tree.toWrapLo = tree.toWrapHi = t;
      [tree.toWrapLo, tree.toWrapHi] = spread(tree.toWrapLo, tree.toWrapHi, turn / D.wrapTurns, t, up); tree.toWrap = tree.toWrapHi - tree.toWrapLo;
      if (tree.toWrap > D.whole) { tree.toWrapLo = 0; tree.toWrapHi = tree.toWrap = 1; this.say('wrapped', x); }
    } else tree.extra = clamp(tree.extra + spun * .5, -5, 5);
  }
  /** More of the tree itself; nearly all of it is all of it. */
  raise(tree, d, t, up, x) {
    [tree.toLo, tree.toHi] = spread(tree.toLo, tree.toHi, d, t, up); tree.to = tree.toHi - tree.toLo;
    if (tree.to > D.whole) { tree.toLo = 0; tree.toHi = tree.to = 1; this.say('grown', x); }
  }

  // ---------- the ring of light round what is being wound ----------
  circleTree(id, w, tree, t) { const r = TREE.r * 1.12 * (1 - clamp(t, 0, 1)) ** .86 + .24; this.circle(id, w, tree.x, TREE.low + t * (TREE.h - TREE.low) - .2 * r, tree.z, r); }
  circleGiant(id, w, b) { this.circle(id, w, b.at.x, clamp(this.cam.unproject(w.x, w.y, .9).y, b.at.y - b.size, b.at.y + b.size), b.at.z, b.size * 1.05); }
  circle(id, w, x, y, z, r) {
    let g = this.rings.get(id); if (!g) this.rings.set(id, g = { a: w.angle, x, y, z, r, light: 0, pa: w.angle, py: y });
    Object.assign(g, { to: { a: w.angle, x, y, z, r }, idle: 0 });
  }
  /** The head of light glides after the hand, however the news of it comes, and dies down softly when the winding stops. */
  stepRings(dt) {
    for (const [id, g] of this.rings) {
      g.idle += dt; const on = g.idle < .25, k = 1 - Math.exp(-dt * 12); g.light += ((on ? 1 : 0) - g.light) * (1 - Math.exp(-dt * (on ? 9 : 3.5))); if (!on && g.light < .02) { this.rings.delete(id); continue; }
      g.pa = g.a; g.py = g.y; g.a += clamp(wrap(g.to.a - g.a) * (1 - Math.exp(-dt * 22)), -dt * 22, dt * 22); for (const q of ['x', 'y', 'z', 'r']) g[q] += (g.to[q] - g[q]) * k;   // after a gap it runs to catch up instead of hopping
    }
  }
  /** A point of the ring: angle 0 is the side facing whoever looks, however the scene has been turned. */
  onRing(g, a, y = g.y) { const b = a - this.cam.yaw; return { x: g.x + g.r * Math.sin(b), y, z: g.z + g.r * Math.cos(b) }; }
  lights(on = !this.on) { if (!this.trees.some(t => t.grow > .95)) return false; this.on = on; this.say(on ? 'lights' : 'dark', this.W / 2); return true; }
  /** Two hands clap when they come together from well apart, quickly and at about the same height. It is told a moment ahead: hands that cover each other are not seen to meet. Distances go by how big the hands look. */
  clapCheck(a, b) {
    const t = this.time, d = Math.hypot(a.x - b.x, a.y - b.y), near = clamp((a.size || 95) + (b.size || 95), 130, 360); if (a.shut !== b) { a.shut = b; a.hist = []; a.armed = false; } const h = a.hist; h.push([t, d, (a.y + b.y) / 2, a.x, b.x]); while (t - h[0][0] > .35) h.shift(); for (const m of [a, b]) if (!m.closed && !m.point) m.openAt = t; else if (m.closed && d > near * 1.35) m.openAt = -9; if (d > near * 1.35) a.armed = true;
    if (!a.armed || t - this.clapped < .6 || Math.abs(a.y - b.y) > near * .8 || [a, b].some(m => m.held || m.carry || t - (m.openAt ?? -9) > .3)) return; let top = h[0]; for (const s of h) if (s[1] >= top[1]) top = s;
    if (Math.abs((a.y + b.y) / 2 - top[2]) > (top[1] - d) * .6 || Math.min(Math.abs(a.x - top[3]), Math.abs(b.x - top[4])) < (top[1] - d) * ([a, b].some(m => this.rings.has(m.id)) ? .3 : .15)) return;      // both rising to call Santa, or one circling beside a still one. Clapping again and again looks like winding: there both hands must have come
    const fell = top[1] - d, rate = fell / Math.max(1 / 60, t - top[0]); if (fell > near * .7 && rate > D.clapSpeed && d - rate * D.clapAhead < near) { a.armed = false; this.clapped = t; this.lights(); }
  }
  zooming() { return !!this.pair; }
  /** Santa comes when called, tree or no tree, unless he is on his way already. */
  santa() { if (this.time - (this.came ?? -99) < D.show) return false; this.came = this.time; for (const t of this.trees) if (t.done !== undefined) t.done = this.time; this.say('finale', this.W / 2); return true; }

  step(dt, surface, balls = []) {
    this.time += dt; const list = [...this.hands.values()];
    for (const m of list) { if (m.fresh) { m.vx = (m.vx || 0) * .6 + (m.x - m.px) / dt * .4; m.vy = (m.vy || 0) * .6 + (m.y - m.py) / dt * .4; m.px = m.x; m.py = m.y; } gather(m, m.vx || 0, m.vy || 0, this.time);
      if (m.mode === 'fist') m.charge = Math.min(1, m.charge + dt * 1.6); m.age = (m.age || 0) + dt; const w = m.mouse ? m.closed ? (m.circle.reset(), null) : this.mouseWind(m, dt) : m.closed ? null : m.wind; m.wind = null; if (w) this.wind(m.id, w); }
    const shut = list.filter(m => m.closed && (m.mode === 'hold' && (!m.held || m.made) || m.mode === 'zoom' || m.mode === 'fist')), two = shut.length === 2 && (shut.some(m => m.mode === 'zoom') || Math.abs(shut[0].age - shut[1].age) < D.both) ? shut : [];      // both hands closing together hold the whole scene; one that already carries something keeps it
    if (two.length === 2) {
      const [a, b] = two, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, now = [Math.max(60, Math.hypot(a.x - b.x, a.y - b.y)), x, y, Math.atan2((b.y - a.y) * Math.sign(b.x - a.x || 1), Math.abs(b.x - a.x))]; for (const m of two) { m.mode = 'zoom'; m.held = null; this.letGo(m); }
      if (!this.pair) this.pair = { soft: [...now], used: [...now] }; const { soft, used } = this.pair, play = [5, 3, 3, .02];      // a little play, like a loose handle: hands held still leave the scene still
      for (let i = 0; i < 4; i++) { soft[i] += (now[i] - soft[i]) * (1 - Math.exp(-dt * 16)); } const move = i => { const e = soft[i] - used[i], g = Math.max(0, Math.abs(e) - play[i]) * Math.sign(e); used[i] += g; return [used[i], g]; };
      const was = used[0], [size] = move(0); this.cam.scale(clamp(size / was, .8, 1.25)); this.cam.turn(move(1)[1] * .006 + clamp(move(3)[1], -.2, .2) * .8, move(2)[1] * .0022);
    } else this.pair = null;
    const up = list.filter(m => m.palm && !m.closed && m.y < D.high && Math.hypot(m.vx || 0, m.vy || 0) < 260); this.raised = up.length === 2 ? (this.raised || 0) + dt : Math.max(0, (this.raised || 0) - dt * 2); if (this.raised > D.raise && this.santa()) this.raised = 0;      // both hands held high call Santa
    const [a, b] = list.filter(m => !m.mouse); if (b) this.clapCheck(a, b);

    for (const t of this.trees) {
      t.idle += dt; if (t.to < 1 && t.idle > .9) {                                 // left half made: most of one finishes itself from both ends, a small beginning fades away
        if (t.to > .35) this.raise(t, dt * .5, (t.toLo + t.toHi) / 2, .5, this.cam.project(t.x, 0, t.z).x); else { t.toLo = t.toHi = (t.toLo + t.toHi) / 2; t.to = 0; t.dying = true; }
      }
      const k = 1 - Math.exp(-dt * 5); for (const [at, to] of [['lo', 'toLo'], ['hi', 'toHi'], ['wrapLo', 'toWrapLo'], ['wrapHi', 'toWrapHi']]) t[at] += (t[to] - t[at]) * k;
      t.grow = t.hi - t.lo; if (t.to === 1 && t.grow > .995) { t.lo = 0; t.hi = t.grow = 1; } t.wrap = t.wrapHi - t.wrapLo; t.light += ((this.on ? 1 : 0) - t.light) * (1 - Math.exp(-dt * 3)); t.spin += (.09 * t.grow + t.extra) * dt; t.extra *= Math.exp(-dt * 1.1);
      for (const i of t.items) { const before = i.age; i.age += dt; if (before < .42 && i.age >= .42) this.say('hang', this.cam.project(t.x, 0, t.z).x, { thing: i.thing }); }
      if (!this.on) t.dark = true;                                                // lit again, or every minute while it shines, Santa comes back
      const since = this.time - (t.done ?? -1e9); if (since > (t.dark ? D.show : D.again) && this.time - (this.came ?? -99) > D.show && this.on && t.light > .8 && t.star?.age > .6 && t.toWrap === 1 && t.items.length > D.finale) { t.done = this.came = this.time; t.dark = false; this.say('finale', this.cam.project(t.x, 0, t.z).x); }
    }
    this.stepRings(dt); this.stepGiants(dt); this.stepIce(dt, surface); this.trees = this.trees.filter(t => !(t.dying && t.grow < .02));
    tumble(this.front, dt, surface, this.W, (type, x, more) => this.say(type, x, more), balls); for (const i of this.front) if (i.out) i.out += dt / .7; this.front = this.front.filter(i => !(i.buried > 5) && !(i.out >= 1));
  }
  /** A sweeping hand or a rolling ball bumps the things lying in the snow out of its way. */
  knock(x, y, r, vx, vy = 0) {
    for (const i of this.front) {
      if (i.age < .4 || Math.hypot(i.x - x, i.y - y) > r + i.r * .7) continue; const to = clamp(vx * .7, -620, 620), more = to - i.vx; if (more * to <= 0) continue; const low = i.rest || i.down > 0;
      if (i.rest) rouse(i); i.vx += more * .7; i.vr += clamp(more * .012, -7, 7); i.vy = low ? Math.min(i.vy, -70 - Math.min(170, Math.abs(vx) * .2)) : i.vy + clamp(vy * .7 - i.vy, -500, 500) * .5; i.hit = 0;
    }
  }
  /** Where a hung thing is right now, flying in from the hand first. */
  where(tree, i) { const to = this.place(tree, i.l); if (i.age >= .5) return to; const t = ease(clamp(i.age / .5, 0, 1)), up = Math.sin(t * Math.PI) * .25; return { x: i.from.x + (to.x - i.from.x) * t, y: i.from.y + (to.y - i.from.y) * t + up, z: i.from.z + (to.z - i.from.z) * t }; }
}
