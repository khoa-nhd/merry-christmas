/** One place on a hand (the knuckles, a fingertip), known from two sources. The flow sees every camera picture and is exact from one to the next, but drifts.
 *  The finder says where it really is, but late, less often, and sometimes wrongly. Each is trusted as far as it has earned: a Kalman filter that measures the finder's noise while it runs.
 *  Places are fractions of the picture; inside, the sums are in thousandths of its height. */
export const SPOT = { drift: .5, slip: .035, blur: 5, sure: 1.6, gate: 3.4, keep: 40, most: 60 };
const TALL = 1000, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class Spot {
  constructor(x, y, at) { this.path = [{ at, x, y, P: 9 }]; this.vx = this.vy = 0; this.noise = 9; this.last = null; this.odd = null; this.fix = { x: 0, y: 0 }; }      // fix: all corrections so far. They are not movement, and must not be taken for speed
  get now() { return this.path.at(-1); }
  /** Where it was at a given moment. */
  was(at) { const h = this.path; let i = h.length - 1; while (i > 0 && h[i - 1].at >= at) i--; const b = h[i], a = h[i - 1]; if (!a || at >= b.at) return b; const k = clamp((at - a.at) / (b.at - a.at), 0, 1); return { at, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, P: a.P + (b.P - a.P) * k }; }
  /** How fast it was going then, from one picture to the next. */
  pace(at) { const h = this.path; let i = h.length - 1; while (i > 1 && h[i - 1].at >= at) i--; const b = h[i], a = h[i - 1]; if (!a) return [this.vx, this.vy]; const dt = Math.max(.004, b.at - a.at); return [(b.x - a.x) / dt, (b.y - a.y) / dt]; }
  speed(aspect) { return Math.hypot(this.vx * aspect, this.vy); }
  /** The flow followed it from where it was at `from` through one or more later pictures. steps: [{at, x, y, off}], how far it had come by then. What was believed about those pictures before is replaced. */
  went(from, steps, v, aspect) {
    if (!steps.length) return; const a = this.was(from), old = this.now, first = steps[0].at - 5e-4, n = this.path.findIndex(q => q.at > from + 5e-4 && q.at > first); if (n > 0) this.path.length = n; const b = this.now; let P = b.P, px = b.x - a.x, py = b.y - a.y;
    for (const s of steps) { const gone = Math.hypot((s.x - px) * aspect, s.y - py) * TALL; P = Math.min(4e4, P + SPOT.drift ** 2 + (s.bad ? SPOT.blur ** 2 : 0) + (gone * SPOT.slip * clamp((s.off || 0) / 10, .3, 2.5)) ** 2); px = s.x; py = s.y; if (s.at > this.now.at + 5e-4) this.path.push({ at: s.at, x: a.x + s.x, y: a.y + s.y, P }); }
    if (old.at > first) { const w = this.was(old.at); this.fix = { x: this.fix.x + w.x - old.x, y: this.fix.y + w.y - old.y }; } if (v) [this.vx, this.vy] = v; this.trim(from);
  }
  /** Forgets what is long gone, but never the moment the flow still counts from. */
  trim(from = Infinity) { let k = this.path.length - SPOT.keep; while (k > 0 && this.path[k].at > from + 5e-4) k--; if (k > 0) this.path.splice(0, k); }
  /** The finder's word about a moment gone by moves the whole path. rough: how much worse than usual this reading may be. Returns false when it was too odd to believe. */
  read(x, y, at, aspect, rough = 1) {
    const p = this.was(at), e = [(x - p.x) * TALL * aspect, (y - p.y) * TALL], d2 = e[0] ** 2 + e[1] ** 2; if (this.last) { const j = ((e[0] - this.last[0]) ** 2 + (e[1] - this.last[1]) ** 2) / 4; this.noise = Math.min(SPOT.most, this.noise + (Math.min(j, this.noise * 9 + 20) - this.noise) * .18); }      // no finder is as bad as a spot that has strayed, so do not blame it
    const R = (SPOT.sure ** 2 + this.noise) * rough, P = p.P;
    if (d2 > SPOT.gate ** 2 * 2 * (P + R) && !(this.odd && Math.hypot(e[0] - this.odd[0], e[1] - this.odd[1]) < Math.sqrt(d2) * .5)) { this.odd = e; for (const q of this.path) q.P *= 1.6; return false; }                          // far from anything likely: wait for a second one that agrees
    const agreed = this.odd; this.odd = null; const k = agreed ? Math.max(.85, P / (P + R)) : P / (P + R), dx = e[0] * k / TALL / aspect, dy = e[1] * k / TALL; this.fix = { x: this.fix.x + dx, y: this.fix.y + dy }; for (const q of this.path) { q.x += dx; q.y += dy; q.P = Math.max(.5, q.P - P * k); } this.last = [e[0] * (1 - k), e[1] * (1 - k)]; return true;
  }
  /** Without the flow, the finder alone. */
  set(x, y, at) { const l = this.now, dt = Math.max(.004, at - l.at), k = Math.min(1, dt * 22); this.vx += ((x - l.x) / dt - this.vx) * k; this.vy += ((y - l.y) / dt - this.vy) * k; if (at > l.at + 5e-4) this.path.push({ at, x, y, P: 9 }); else Object.assign(l, { x, y }); this.trim(); this.last = this.odd = null; }
}
