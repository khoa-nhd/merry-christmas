import { C } from './config.js';
import { reading, glide, gather, flung } from './glide.js';
import { Snow } from './snow.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const B = C.ball, massOf = r => Math.PI * r * r / B.puff, radiusOf = m => Math.sqrt(m * B.puff / Math.PI);
let nextId = 1;

/** A snowball, or a stack of two or three. (x, y) is the centre of the lowest ball. Two balls already make a snowman. */
export class Body {
  constructor(x, y, r) {
    Object.assign(this, { id: nextId++, x, y, vx: 0, vy: 0, held: null, resting: false, level: 0, stageAge: 0, look: Math.random() < .5 ? -1 : 1, lookTo: 1,
      lean: 0, leanV: 0, squash: 0, cap: 0, wave: 0, shake: 0, blink: rnd(1, 4), hop: rnd(3, 8), hue: Math.random() });
    this.balls = [{ r, angle: rnd(0, 6), seed: Math.random() * 1000, off: 0, drop: 0 }];
  }
  get n() { return this.balls.length; }
  get base() { return this.balls[0]; }
  get alive() { return this.n > 1; }
  mass() { return this.balls.reduce((s, b) => s + massOf(b.r), 0) + this.cap; }
  centers() {
    let { x, y } = this; const out = [{ x, y, r: this.base.r }];
    for (let i = 1; i < this.n; i++) {
      const a = this.balls[i - 1], b = this.balls[i];
      y -= (a.r + b.r) * B.overlap * (1 - this.squash * .10) + b.drop; x += b.off + this.lean * b.r * .5; out.push({ x, y, r: b.r });
    }
    return out;
  }
  top() { return this.centers()[this.n - 1]; }
}

export class World {
  constructor(width, margin = 0) {
    Object.assign(this, { W: width, margin, snow: new Snow(width), bodies: [], debris: [], flakes: [], pours: [], pointers: new Map(), events: [], lost: 0, added: 0, time: 0, lastTouch: -9, rolling: 0, sweeping: 0 });
    for (let i = 0; i < C.flakes.count; i++) this.flakes.push(this.newFlake(true));
  }
  newFlake(anywhere) {
    const near = Math.random() < .16;
    return { x: rnd(-this.margin - 20, this.W + this.margin + 20), y: anywhere ? rnd(0, C.H) : rnd(-60, -5), v: rnd(C.flakes.vMin, C.flakes.vMax) * (near ? 1.35 : 1), vx: 0, vy: 0, r: near ? rnd(1.6, 2.5) : rnd(.7, 1.5), p: rnd(0, 6.28), sway: rnd(4, 14), rot: rnd(0, 3), a: rnd(.35, .8) };
  }
  surface(x) { return C.floor - this.snow.heightAt(x); }
  /** All the snow there is, in snow-layer units. */
  total() {
    let s = this.snow.area(); for (const b of this.bodies) s += b.mass(); for (const d of this.debris) if (!d.lost) s += d.area;
    for (const p of this.pours) s += p.area; for (const p of this.pointers.values()) s += p.load + p.spill; return s;
  }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  resize(width, margin = this.margin) {
    const before = this.snow.area(), k = width / this.W; this.snow = this.snow.resized(width); this.added += this.snow.area() - before; this.W = width; this.margin = margin;
    for (const b of this.bodies) b.x = clamp(b.x * k, b.base.r, Math.max(b.base.r, width - b.base.r)); for (const f of this.flakes) f.x *= k;
  }

  /** Report a hand (or the mouse). closed: rolling and carrying. Open: sweeping. null: the hand is gone. */
  setPointer(id, p) {
    const o = this.pointers.get(id);
    if (!p) { if (o) { this.release(o); this.pour(o.x, o.load + o.spill, C.sweep.spread); this.pointers.delete(id); } return; }
    if (o) {
      if (o.follow && p.at !== o.at) {                                           // a new camera reading: learn how fast the hand is going
        reading(o, p);
      } else if (o.follow && p.at !== undefined) { reading(o, p); o.closed = !!p.closed; o.idle = !!p.idle; o.hidden = !!p.hidden; o.tip = p.tip; return; }
      o.nx = p.x; o.ny = p.y; o.closed = !!p.closed; o.idle = !!p.idle; o.hidden = !!p.hidden; o.tip = p.tip; return; }
    this.pointers.set(id, { id, how: p.how ? { ...C.hand, ...p.how } : C.hand, x: p.x, y: p.y, nx: p.x, ny: p.y, vx: 0, vy: 0, dir: 0, follow: p.follow || 0, fix: p.fix, at: p.at, age: 0, rx: 0, ry: 0, closed: !!p.closed, was: false, idle: !!p.idle, hidden: !!p.hidden, held: null, load: 0, spill: 0 });
  }

  step(dt) {
    this.time += dt; this.rolling *= 1 - ease(13, dt); this.sweeping *= 1 - ease(13, dt);
    for (const p of this.pointers.values()) this.stepHand(p, dt);
    for (const b of [...this.bodies]) b.held ? this.stepHeld(b, dt) : this.stepFree(b, dt);
    this.collide();
    for (const p of this.pours) { const a = p.area < 6 ? p.area : p.area * ease(p.rate, dt); p.area -= a; this.lose(this.snow.add(p.x, a, p.spread)); }
    this.pours = this.pours.filter(p => p.area > 0);
    this.bodies = this.bodies.filter(b => { if (b.held || b.y < C.H + b.base.r * 6) return true; this.lose(b.mass()); return false; });
    this.stepDebris(dt); this.stepFlakes(dt);
    this.tick = (this.tick || 0) + dt; if (this.tick < 1 / 61) return; this.tick = 0;       // the layer settles 60 times a second at any step rate
    this.snow.relax().forEach((a, side) => { if (a > 0) { this.lose(a); if (Math.random() < a / 40) this.lump(side ? this.W + 3 : -3, C.floor - rnd(0, 25), 0, { r: rnd(1.5, 4), vx: side ? 25 : -25, vy: 0, lost: true }); } });
  }
  lose(a) { this.lost += a; }
  pour(x, area, spread, rate = 14) { if (area > 0) this.pours.push({ x, area, spread, rate }); }

  // ---------- hands ----------
  stepHand(p, dt) {
    const x0 = p.x, y0 = p.y; if (p.follow) {                                                              // a spring towards where the hand should be by now, not where it was last seen
      glide(p, dt);
    } else { p.x = p.nx; p.y = p.ny; p.vx += ((p.x - x0) / dt - p.vx) * ease(26, dt); p.vy += ((p.y - y0) / dt - p.vy) * ease(26, dt); }
    const dist = Math.hypot(p.x - x0, p.y - y0);
    if (dist > .7) this.lastTouch = this.time;
    if (p.closed && !p.was) this.grab(p);
    if (!p.closed && p.was) this.release(p);
    if (p.follow) gather(p, p.vx, p.vy, this.time); p.was = p.closed;
    if (p.closed && !p.held && p.x > 0 && p.x < this.W && p.y > this.surface(p.x) - 30 && p.y < C.floor + 45) this.seed(p);
    if (!p.closed && !p.idle) this.sweep(p, dist, dt);
    if (p.load > 0) {                                                            // swept snow settles softly just ahead of the hand
      const a = p.load < 3 ? p.load : p.load * ease(C.sweep.pour, dt); p.load -= a;
      this.lose(this.snow.add(p.x + p.dir * (C.sweep.r + C.sweep.ahead), a, C.sweep.spread));
    }
  }
  grab(p) {
    let best = null, bd = B.grabPad, at = 0;
    for (const b of this.bodies) if (!b.held) b.centers().forEach((c, i) => { const d = Math.min(Math.hypot(p.x - c.x, p.y - c.y), p.tip ? Math.hypot(p.tip.x - c.x, p.tip.y - c.y) - 8 : 1e9) - c.r; if (d < bd) { bd = d; best = b; at = i; } });
    if (!best) return;
    if (best.n > 1 && at === best.n - 1) {                                       // taking the head lifts just the head
      const c = best.top(), ball = best.balls.pop(), b = new Body(c.x, c.y, ball.r); Object.assign(b.base, ball, { off: 0, drop: 0 }); b.cap = best.cap; best.cap = 0; best.stageAge = 0; this.bodies.push(b); best = b;
    }
    this.hold(p, best); this.emit('grab', { r: best.base.r });
  }
  /** A tiny ball starts under the hand and grows as it rolls. */
  seed(p) {
    const r = B.seed, got = this.snow.take(p.x - 14, p.x + 14, () => 0, massOf(r)); if (got < massOf(r) * .5) { this.lose(this.snow.add(p.x, got, 14)); return; }
    const b = new Body(p.x, Math.min(p.y, C.floor - r), radiusOf(got)); b.level = Math.max(C.snow.min, C.floor - b.y - r); this.bodies.push(b); this.hold(p, b); b.lifted = false;
  }
  hold(p, b) { p.held = b; b.held = p; b.resting = false; b.from = p.y; b.lifted = b.y + b.base.r < this.surface(clamp(b.x, 0, this.W)) - 6; b.gx = b.x - p.x; b.gy = b.y - p.y; if (b.n > 1 || b.base.r > 10) b.level = Math.max(C.snow.min, C.floor - b.y - b.base.r); }
  release(p) {
    const b = p.held, q = p.follow && b?.lifted ? flung(p, p.vx, p.vy, this.time) : null; if (!b) return; p.held = null; b.held = null; if (q?.v > 900) { b.vx = q.vx; b.vy = q.vy; }      // a camera sees the open hand late: it flies as fast as the hand really went
    b.vx = clamp(b.vx, -B.throwMax, B.throwMax); b.vy = clamp(b.vy, -B.throwMax, B.throwMax);
    const low = b.y + b.base.r > this.surface(clamp(b.x, 0, this.W)) - 12, speed = Math.hypot(b.vx, b.vy), slow = speed < 900;   // a gentle release puts it down; only a real flick throws
    if (slow && low) b.vx *= .25; else if (speed < 1700 && this.target(b)) { b.vx *= .06; b.vy = Math.max(b.vy, 0); } else if (slow) b.vx *= .5;
  }
  /** Open hand: whatever it brushes goes, partly off the screen, partly into a low soft heap ahead. */
  sweep(p, dist, dt) {
    const R = C.sweep.r; p.dir += (Math.sign(p.vx) * Math.min(1, Math.abs(p.vx) / 60) - p.dir) * ease(17, dt);
    for (const b of this.bodies) if (b.alive && !b.held && dist > .5) for (const c of b.centers()) if (Math.hypot(p.x - c.x, p.y - c.y) < c.r + 8) { b.leanV += clamp(p.vx * .0011, -1, 1) * dt * 10; break; }
    if (p.y > C.floor + 60) return; const firm = clamp((dist / dt - C.sweep.minSpeed) / 250, 0, 1); if (!firm) return;   // drifting over the snow leaves it alone
    const k = ease(1 / C.sweep.bite, dist) * firm;
    const got = this.snow.take(p.x - R, p.x + R, (x, h) => { const d = (x - p.x) / R, low = C.floor - (p.y + R * Math.sqrt(Math.max(0, 1 - d * d))); return h - Math.max(0, h - Math.max(C.snow.min, low)) * k; });
    if (got <= 0) return;
    p.spill += got * C.sweep.lost; p.load += got * (1 - C.sweep.lost); this.sweeping = Math.max(this.sweeping, Math.min(1, dist / dt / 900) * Math.min(1, got / 40));
    while (p.spill > 90) { const a = Math.min(p.spill, rnd(60, 220)); p.spill -= a; this.lose(a); this.lump(p.x + p.dir * R * .6 + rnd(-16, 16), this.surface(p.x) + rnd(-12, 6), 0, { r: rnd(1.6, 5), vx: p.vx * .28 + rnd(-50, 50), vy: rnd(-190, -40), lost: true }); }
  }

  // ---------- balls and snowmen ----------
  /** Snow the ball overlaps becomes ball. */
  absorb(b, dist, dt, rate = 1) {
    const r = b.base.r, lim = ((b.held && r < B.seedUntil ? B.seedRate * dt : 0) + dist * B.eat * rate) * (1 - (r / B.rMax) ** 4); if (lim <= 0) return;
    const got = this.snow.take(b.x - r, b.x + r, x => C.floor - (b.y + Math.sqrt(Math.max(0, r * r - (x - b.x) ** 2))), lim);
    b.base.r = radiusOf(massOf(r) + got); return got;
  }
  stepHeld(b, dt) {
    const p = b.held, r = b.base.r, w = B.follow + (B.heavy - B.follow) * Math.min(1, r / B.rMax), x0 = b.x, inside = b.x > 0 && b.x < this.W;
    b.gx *= 1 - ease(4, dt); b.gy *= 1 - ease(4, dt);
    // A held ball hugs the ground and rolls until the hand clearly lifts it.
    if (!inside || p.y < b.from - B.lift - r * .3) b.lifted = true; else b.from = Math.max(b.from, p.y);
    const ty = b.lifted ? p.y + b.gy : C.floor - b.level - r + 3;
    b.vx += (w * w * (p.x + b.gx - b.x) - 2 * w * b.vx) * dt; b.vy += (w * w * (ty - b.y) - 2 * w * b.vy) * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    const under = this.snow.support(b.x, r * .8), want = Math.max(C.snow.min, under - (b.n > 1 ? .2 : B.dig) * r); b.level += (want - b.level) * ease(14, dt);
    const lim = C.floor - b.level - r, dx = b.x - x0; let touch = false;
    if (inside) { if (b.y > lim) { b.y = lim; b.vy = Math.min(0, b.vy); if (b.lifted && p.y > lim) { b.lifted = false; b.from = p.y; } } touch = b.y + r > C.floor - under + 1; }
    if (b.n === 1 && touch) { b.base.angle += dx / r; const got = this.absorb(b, Math.abs(dx), dt); if (got) this.rolling = Math.max(this.rolling, Math.min(1, Math.abs(b.vx) / 700)); }
    this.settle(b, dt, -b.vx * .00035); this.live(b, dt);
    const speed = Math.hypot(b.vx, b.vy), c = { x: b.x, y: b.y };
    if (speed > B.breakAt) for (const o of [...this.bodies]) if (o !== b && o.alive && !o.held && c.y > o.top().y - o.top().r * .3 && o.centers().some(q => Math.hypot(q.x - c.x, q.y - c.y) < (q.r + r) * .85)) this.smash(o, b.vx, b.vy);
  }
  /** Body language: a springy lean, squash and the glide into place after stacking. */
  settle(b, dt, lean = 0) {
    b.leanV += ((clamp(lean, -.35, .35) - b.lean) * 170 - b.leanV * 13) * dt; b.lean += b.leanV * dt; b.squash *= 1 - ease(9, dt); b.stageAge += dt;
    for (const c of b.balls) { c.off *= 1 - ease(10, dt); c.drop *= 1 - ease(18, dt); }
  }
  target(b) {
    let best = null, bd = Infinity;
    for (const o of this.bodies) { if (o === b || o.held || o.n + b.n > 3) continue; const c = o.top(), dx = Math.abs(c.x - b.x); if (b.y < c.y - c.r * .25 && dx < Math.max(c.r, b.base.r) * 1.15 && dx < bd) { bd = dx; best = o; } }
    return best;
  }
  stepFree(b, dt) {
    const r = b.base.r; this.settle(b, dt); this.live(b, dt);
    if (!b.resting) {
      const t = this.target(b); b.vy += C.gravity * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (t && b.vy > -50 && Math.abs(b.vx) < 700) { const c = t.top(); b.x += (c.x - b.x) * ease(13, dt); if (b.y >= c.y - (c.r + r) * B.overlap) return this.stack(b, t); }
    }
    if (b.x < 0 || b.x > this.W) { b.resting = false; b.vx += (b.x < 0 ? -1 : 1) * 160 * dt; b.base.angle += b.vx * dt / r; return; }
    const sink = r * (b.alive ? B.sinkMan : B.sink), ground = C.floor - this.snow.support(b.x, r * .5), depth = b.y + r - ground;
    if (depth >= sink - .5) {
      if (b.vy > 60) {
        this.emit('land', { v: b.vy, r }); b.squash = Math.min(1, b.vy / 1000);
        for (let i = 0; i < Math.min(9, b.vy / 130); i++) this.lump(b.x + rnd(-r, r) * .8, ground, 0, { r: rnd(1.2, 3), vx: rnd(-130, 130), vy: rnd(-190, -50), lost: true });
        b.vy = b.vy > 330 ? -b.vy * B.bounce : 0; b.y = ground - r + Math.min(depth, sink * 1.6);
      } else { b.vy = 0; if (!b.resting) b.y += (ground - r + sink - b.y) * ease(12, dt); }
      if (depth > r * B.bury) b.y -= (depth - r * B.bury) * ease(2, dt);
      if (b.n === 1) {
        const slope = (this.snow.support(b.x + r * .8, 6) - this.snow.support(b.x - r * .8, 6)) / (1.6 * r); if (Math.abs(slope) > .5) b.vx -= (slope - Math.sign(slope) * .5) * 420 * dt;   // gentle drifts hold a ball; only steep banks shed it
        b.base.angle += b.vx * dt / r; if (Math.abs(b.vx) > 40 && !b.resting) this.absorb(b, Math.abs(b.vx) * dt, dt, .3);
      }
      b.vx *= 1 - ease(B.friction * (b.alive ? 5 : 1), dt); if (Math.abs(b.vx) < 9 && Math.abs(b.vy) < 1) { b.vx = 0; b.resting = true; } else if (Math.abs(b.vx) > 12) b.resting = false;
    } else if (depth < sink - 3) b.resting = false;
  }
  stack(b, t) {
    const c = t.top(); let prev = c, y = c.y;
    b.balls.forEach((ball, i) => { const q = b.centers()[i], rest = prev.y - (prev.r + ball.r) * B.overlap; t.balls.push(Object.assign(ball, { off: i ? 0 : b.x - c.x, drop: i ? 0 : rest - b.y })); prev = q; y = q.y; });
    t.vx = 0; t.cap += b.cap; t.squash = Math.min(1, .35 + b.vy / 1100); t.stageAge = 0; t.leanV += clamp((b.x - c.x) * .03, -1.5, 1.5); this.bodies.splice(this.bodies.indexOf(b), 1); this.emit('stack', { n: t.n });
  }
  /** Knocked over: the head tumbles off, the rest bursts into lumps and slumps into a heap. */
  smash(b, vx, vy = 0) {
    const cs = b.centers(), h = cs[b.n - 1], head = new Body(h.x, h.y, h.r); Object.assign(head.base, b.balls[b.n - 1], { off: 0, drop: 0 }); head.vx = clamp(vx * .35, -420, 420); head.vy = clamp(vy * .3 - 180, -380, 80);
    this.bodies.splice(this.bodies.indexOf(b), 1, head); let rest = b.mass() - head.mass(); const burst = rest * .32; rest -= burst;
    cs.slice(0, -1).forEach((c, i, all) => { const n = Math.round(10 + c.r * .28), a = burst / all.length / n;
      for (let k = 0; k < n; k++) { const t = rnd(0, 6.28), q = Math.sqrt(Math.random()) * c.r; this.lump(c.x + Math.cos(t) * q, c.y + Math.sin(t) * q, a, { r: rnd(1.6, 3 + c.r * .10), vx: Math.cos(t) * rnd(30, 260) + vx * rnd(.05, .4), vy: Math.sin(t) * rnd(30, 200) - rnd(60, 260) }); } });
    this.pour(clamp(b.x + clamp(vx * .03, -35, 35), 0, this.W), rest, b.base.r * 1.7, 20); this.emit('smash', { r: b.base.r });
  }
  lump(x, y, area, o) { this.debris.push({ x, y, area, vx: 0, vy: 0, seed: Math.random() * 1000, rot: rnd(0, 6), spin: rnd(-5, 5), lost: false, ...o }); }

  live(b, dt) {
    if (!b.alive) return; let tx = null;
    if (this.time - this.lastTouch < 3) { let d = Infinity; for (const p of this.pointers.values()) if (Math.abs(p.x - b.x) < d) { d = Math.abs(p.x - b.x); tx = p.x; } }
    else { let d = 420; for (const o of this.bodies) if (o !== b && o.alive && Math.abs(o.x - b.x) < d) { d = Math.abs(o.x - b.x); tx = o.x; } }
    if (tx !== null && Math.abs(tx - b.x) > 25) b.lookTo = Math.sign(tx - b.x); b.look += (b.lookTo - b.look) * ease(7, dt);
    b.blink -= dt; if (b.blink < -.12) b.blink = rnd(1.8, 5); b.hop -= dt; if (b.hop < 0) { b.hop = rnd(5, 11); b.wave = 1.7; } b.wave = Math.max(0, b.wave - dt);
    if (b.cap > 460) { const c = b.top(), n = 12; for (let i = 0; i < n; i++) this.lump(c.x + rnd(-.8, .8) * c.r, c.y - c.r * .9, b.cap / n, { r: rnd(1.5, 3.6), vx: rnd(-120, 120), vy: rnd(-160, -40) }); b.cap = 0; b.shake = .5; }
    b.shake = Math.max(0, b.shake - dt); if (b.shake) b.leanV += Math.cos(b.shake * 45) * 34 * dt;
  }
  collide() {
    const L = this.bodies;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j]; if (a.held || b.held || (!a.resting && this.target(a) === b) || (!b.resting && this.target(b) === a)) continue;
      const dx = b.x - a.x, min = (a.base.r + b.base.r) * .96, d = Math.hypot(dx, b.y - a.y); if (d >= min) continue;
      const s = Math.sign(dx) || 1, rel = (a.vx - b.vx) * s, ma = a.mass(), mb = b.mass(), ka = mb / (ma + mb), o = (min - d) * .35;
      if (rel > B.breakAt * .8) { const hit = a.alive ? a : b.alive ? b : null; if (hit) { this.smash(hit, hit === a ? b.vx : a.vx); return; } }
      a.x -= s * o * ka; b.x += s * o * (1 - ka); if (rel > 0) { a.vx -= s * rel * ka * 1.1; b.vx += s * rel * (1 - ka) * 1.1; if (rel > 40) a.resting = b.resting = false; }
    }
  }
  stepDebris(dt) {
    this.debris = this.debris.filter(d => {
      d.vy += C.gravity * .55 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.spin * dt; if (d.lost) return d.y < C.H + 30;
      if (d.x < 0 || d.x > this.W) { d.lost = true; this.lose(d.area); return true; }
      if (d.vy > 0 && d.y > this.surface(d.x)) { this.lose(this.snow.add(d.x, d.area, 20)); return false; } return true;
    });
  }
  stepFlakes(dt) {
    const mean = this.snow.mean(), full = mean >= C.snow.max, fall = C.flakes.area * (1 + 2.5 * Math.max(0, 1 - mean / C.snow.start));   // bare ground refills faster
    for (let i = 0; i < this.flakes.length; i++) {
      const f = this.flakes[i];
      for (const p of this.pointers.values()) {                                  // hands stir the air: flakes are carried along and pushed aside
        const dx = f.x - p.x, dy = f.y - p.y, d = Math.hypot(dx, dy) || 1, sp = Math.hypot(p.vx, p.vy); if (d > C.flakes.push || sp < 25) continue;
        const k = (1 - d / C.flakes.push) ** 1.5 * ease(9, dt), out = Math.min(260, sp * .3); f.vx += (p.vx * .55 + dx / d * out - f.vx) * k; f.vy += (p.vy * .55 + dy / d * out - f.vy) * k;
      }
      const calm = 1 - ease(1.5, dt); f.vx *= calm; f.vy *= calm;
      f.y += (f.v + f.vy) * dt; f.p += dt * .8; f.x += (Math.sin(f.p) * f.sway + f.vx) * dt; f.rot += dt * (.5 + Math.abs(f.vx) * .02);
      const on = f.x > 0 && f.x < this.W; let hit = f.y > C.H + 5;
      if (!hit && on && f.y > this.surface(f.x) && f.y < C.floor + 20) { hit = true; if (!full) { this.added += fall; this.lose(this.snow.add(this.snow.lowNear(f.x, C.flakes.reach), fall, C.flakes.spread)); } }
      if (!hit && f.y > 0) for (const b of this.bodies) { const c = b.top(); if (Math.abs(f.x - c.x) < c.r * .8 && f.y > c.y - c.r * .9 && f.y < c.y) { hit = true; if (b.alive && !b.held) { b.cap += C.flakes.area; this.added += C.flakes.area; } break; } }
      if (hit) this.flakes[i] = this.newFlake(false);
    }
  }
}
