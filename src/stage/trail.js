import { STRIDE } from './shapes.js';
/** Loose sparks: they leave a moving hand, drift, fall a little and go out. Positions are world units. One buffer, refilled every frame. */
export class Trail {
  constructor(max = 700) { this.max = max; this.list = []; this.data = new Float32Array(max * STRIDE); this.owed = new Map(); }
  add(p, c, { size = .05, life = .9, vx = 0, vy = 0, vz = 0, glow = 1 } = {}) { if (this.list.length >= this.max) this.list.shift(); this.list.push({ x: p.x, y: p.y, z: p.z, vx, vy, vz, c, size, life, glow, age: 0, seed: Math.random() }); }
  /** Sparks along the way from the last place to this one, so a fast hand leaves a line and not dots. `every` is the distance between two, in pixels. */
  stroke(id, x, y, every, put) {
    const o = this.owed.get(id); this.owed.set(id, { x, y, left: o?.left || 0 }); if (!o) return; const d = Math.hypot(x - o.x, y - o.y); if (d > 260) return; let at = every - o.left;
    for (; at <= d; at += every) put(o.x + (x - o.x) * at / d, o.y + (y - o.y) * at / d); this.owed.get(id).left = d - (at - every);
  }
  forget(live) { for (const id of this.owed.keys()) if (!live(id)) this.owed.delete(id); }
  step(dt) {
    let n = 0; const v = this.data, drag = Math.exp(-dt * 1.8);
    for (const s of this.list) { s.age += dt; if (s.age >= s.life) continue; s.vx *= drag; s.vy = s.vy * drag - .22 * dt; s.vz *= drag; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; const u = 1 - s.age / s.life, k = u * u * 1.1 * s.glow, kind = s.size >= 10 ? Math.floor(s.size / 10) * 10 : 0; v.set([s.x, s.y, s.z, s.c[0] * k, s.c[1] * k, s.c[2] * k, kind + (s.size - kind) * (.5 + .5 * u), s.seed, 0], n++ * STRIDE); }
    this.list = this.list.filter(s => s.age < s.life); return this.count = n;
  }
}
