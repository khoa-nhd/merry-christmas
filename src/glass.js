import { C } from './config.js';
import { drop, flow } from './drops.js';

/** The window between the player and the scene. Breath fogs it, a finger writes in it, a swipe wipes it.
 *  Coordinates are the screen's: x from 0 to W, y from 0 to C.H. `wet` is how much mist sits on each small cell. */
const G = C.glass, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
export class Glass {
  constructor(W) { this.drips = []; this.pens = new Map(); this.swipes = new Map(); this.breathAge = 0; this.sinceBreath = 9; this.rub = 0; this.any = false; this.size(W); }
  size(W) { this.W = W; this.cols = Math.ceil(W / G.cell) + 1; this.rows = Math.ceil(C.H / G.cell) + 1; this.wet = new Float32Array(this.cols * this.rows); this.oil = new Float32Array(this.cols * this.rows); }
  resize(W) {
    const { wet, oil, cols, W: was } = this; this.size(W);
    for (let j = 0; j < this.rows; j++) for (let i = 0; i < this.cols; i++) { const a = j * this.cols + i, b = j * cols + Math.min(cols - 1, Math.round(i * was / W)); this.wet[a] = wet[b]; this.oil[a] = oil[b]; }
  }
  at(x, y) { const i = Math.round(x / G.cell), j = Math.round(y / G.cell); return i < 0 || j < 0 || i >= this.cols || j >= this.rows ? 0 : this.wet[j * this.cols + i]; }
  /** Is there mist here or right beside it? A new stroke may start on an old one. */
  near(x, y, r = 36) { return this.at(x, y) > .15 || [0, 1, 2, 3, 4, 5, 6, 7].some(i => this.at(x + r * Math.cos(i * .785), y + r * Math.sin(i * .785)) > .15); }
  total() { let s = 0; for (const v of this.wet) s += v; return s; }

  /** Call every step while someone is breathing. The longer the breath, the wider the mist. */
  breathe(x, y, dt, strength = 1, size = 1) {
    if (this.sinceBreath > .35) { this.breathAge = 0; this.lump = rnd(0, 99); } this.sinceBreath = 0; this.breathAge += dt; this.any = true;
    const R = size * (G.rMin + (G.rMax - G.rMin) * (1 - Math.exp(-this.breathAge / G.widen))), q = this.lump, { cols, rows, wet, oil } = this, c = G.cell;
    const i0 = clamp(Math.floor((x - R * 1.5) / c), 0, cols), i1 = clamp(Math.ceil((x + R * 1.5) / c), 0, cols), j0 = clamp(Math.floor((y - R * 1.3) / c), 0, rows), j1 = clamp(Math.ceil((y + R * 1.3) / c), 0, rows);
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      const dx = (i * c - x) / (R * 1.18), dy = (j * c - y) / R, u = i * c, v = j * c, d2 = (dx * dx + dy * dy) * (1 + .11 * Math.sin(u * .021 + q) * Math.sin(v * .026 + q * 2) + .03 * Math.sin(u * .061 + v * .047 + q)); if (d2 >= 1) continue;
      const k = j * cols + i, goal = G.max * Math.min(1, (1 - d2) ** 1.4 * 1.5) * (1 - oil[k] * .6); if (wet[k] < goal) wet[k] = Math.min(goal, wet[k] + G.rate * strength * dt * (1 - d2));   // where a finger has been, mist takes less: old writing comes back
    }
    if (this.at(x, y) > G.max * .97 && Math.random() < dt * .5) this.drip(x + rnd(-.5, .5) * R, y + rnd(0, .4) * R, rnd(0, 1));
  }

  /** Clear a stroke from a to b. Water is pushed to its edges. Returns how much mist was taken. */
  wipe(x0, y0, x1, y1, r, { oil = 0, bead = .25, soft = 4 } = {}) {
    const { cols, rows, wet } = this, c = G.cell, m = r + 6, dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1; let got = 0;
    const i0 = clamp(Math.floor((Math.min(x0, x1) - m) / c), 0, cols), i1 = clamp(Math.ceil((Math.max(x0, x1) + m) / c) + 1, 0, cols), j0 = clamp(Math.floor((Math.min(y0, y1) - m) / c), 0, rows), j1 = clamp(Math.ceil((Math.max(y0, y1) + m) / c) + 1, 0, rows);
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      const px = i * c - x0, py = j * c - y0, t = clamp((px * dx + py * dy) / L, 0, 1), d = Math.hypot(px - dx * t, py - dy * t); if (d > m) continue;
      const k = j * cols + i, on = clamp((r - d) / soft, 0, 1);
      if (on > 0) { const v = wet[k] - G.max * (1 - on); if (v > 0) { wet[k] -= v; got += v; } if (oil && (v > .05 || this.oil[k] > 0)) this.oil[k] = Math.max(this.oil[k], oil * on); }
      else if (d > r && wet[k] > .2) wet[k] = Math.min(G.max * 1.1, wet[k] + bead * (1 - (d - r) / 6) * .12);
    }
    return got;
  }

  /** A fingertip on the glass. Readings may be far apart: the line is a smooth curve through them. null lifts the finger. */
  pen(id, p, every = .016) {
    let s = this.pens.get(id); if (!p) { if (s) s.up = true; return; }
    if (!s || s.up) { this.pens.set(id, { x: p.x, y: p.y, last: p, mid: p, at: p.at, q: [], run: 0 }); return; }
    if (p.at !== undefined && p.at === s.at) return;
    const gap = p.at === undefined ? every : clamp(p.at - s.at, .012, .2), mid = { x: (s.last.x + p.x) / 2, y: (s.last.y + p.y) / 2 };
    s.q.push({ a: s.mid, b: s.last, c: mid, t: 0, T: gap }); s.last = p; s.mid = mid; s.at = p.at;
  }
  stepPen(id, s, dt) {
    let left = dt * (s.q.length > 1 ? 1 + s.q.length * .5 : 1);
    while (s.q.length && left > 0) {
      const e = s.q[0], use = Math.min(left, e.T - e.t); e.t += use; left -= use; const u = e.t / e.T, v = 1 - u, x = v * v * e.a.x + 2 * v * u * e.b.x + u * u * e.c.x, y = v * v * e.a.y + 2 * v * u * e.b.y + u * u * e.c.y;
      const len = Math.hypot(x - s.x, y - s.y), mist = this.at(x, y);
      if (len > .2) { const got = this.wipe(s.x, s.y, x, y, G.finger, { oil: 1 }); if (got > .3) this.rub = Math.max(this.rub, Math.min(1, len / dt / 700)); s.run += got > .3 && mist > .4 ? len : 0; if (s.run > s.next || s.next === undefined) { if (s.next !== undefined) this.drip(x, y + G.finger, rnd(.5, 2.2)); s.next = s.run + rnd(150, 420); } }
      s.x = x; s.y = y; if (e.t >= e.T - 1e-6) s.q.shift();
    }
    if (s.up && !s.q.length) this.pens.delete(id);
  }
  /** An open hand wipes only when it swipes sideways; resting or drifting over the glass leaves the mist alone. */
  hand(id, x, y, vx, vy, r, start = G.swipe) {
    const s = this.swipes.get(id) || { on: false, run: 0, x, y }, side = Math.abs(vx), sideways = side > start && side > Math.abs(vy) * 1.2, step = Math.hypot(x - s.x, y - s.y);
    s.run = sideways && step < 150 ? s.run + step : 0; s.on = s.on ? side > start * .35 && step < 150 : s.run > 45;
    if (s.on && this.any) { const got = this.wipe(s.x, s.y, x, y, r, { soft: 12, bead: .5 }); if (got > 2) { this.rub = Math.max(this.rub, Math.min(1, side / 1600)); if (Math.random() < .02) this.drip(x, y + r, rnd(.2, 1)); } }
    s.x = x; s.y = y; this.swipes.set(id, s);
  }
  handGone(id) { this.swipes.delete(id); this.pen(id, null); }

  /** Water gathers here, and runs when it is heavy enough. */
  drip(x, y, wait = 0, r = rnd(2.9, 4.4)) { if (this.drips.filter(d => !d.bead).length < G.drips && this.at(x, y) > .25) this.drips.push(drop(x, y, r, wait)); }
  step(dt) {
    this.sinceBreath += dt; this.rub *= Math.exp(-13 * dt); for (const [id, s] of this.pens) this.stepPen(id, s, dt);
    if (!this.any) return;
    if (this.drips.length) this.drips = flow(this.drips, dt, (a, b, c, d, r) => this.wipe(a, b, c, d, r, { bead: 0, soft: 2.4 }));
    this.tick = (this.tick || 0) + dt; if (this.tick < 1 / 30) return; const h = this.tick; this.tick = 0;                          // drying: thin mist goes first, so it shrinks from the rim inwards
    const w = this.wet, o = this.oil, slow = this.sinceBreath < .1 ? 0 : 1; let alive = false;
    for (let k = 0; k < w.length; k++) { const v = w[k]; if (v > 0) { const n = v - h * slow * (G.dry + G.dryThin * Math.max(0, 1 - v)); w[k] = n > 0 ? n : 0; alive = true; } if (o[k] > 0) o[k] = Math.max(0, o[k] - h * .012); }
    this.any = alive || this.drips.length > 0;
  }
}
