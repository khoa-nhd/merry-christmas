import { C } from './config.js';

/** The snow layer: one row of heights along the ledge. */
export class Snow {
  constructor(width, seed) {
    this.dx = C.snow.cell; this.width = width; this.n = Math.ceil(width / this.dx) + 1; this.h = new Float64Array(this.n);
    // The layer's natural shape: low rounded drifts, different on every visit. Snow settles back towards it.
    const p = seed ?? Math.random() * 100, wave = (len, k) => x => Math.sin(x * 2 * Math.PI / len + p * k); const [a, b, c] = [wave(690, 1), wave(310, 2.3), wave(150, 3.1)];
    this.seed = p; this.waves = Float64Array.from(this.h, (_, i) => { const x = i * this.dx; return C.snow.drift * (a(x) + .62 * b(x) + .2 * c(x)); });
    for (let i = 0; i < this.n; i++) {
      this.h[i] = Math.min(this.edge(i), C.snow.start + this.waves[i]);
    }
  }
  /** Snow can only stand so high near the ends of the ledge, which rounds them off. */
  edge(i) { const d = Math.min(i, this.n - 1 - i) * this.dx; return 3 + Math.sqrt(d * 145); }
  area() { let s = 0; for (const v of this.h) s += v; return s * this.dx; }
  mean() { return this.area() / (this.n * this.dx); }
  index(x) { return Math.max(0, Math.min(this.n - 1, Math.round(x / this.dx))); }
  heightAt(x) { const f = Math.max(0, Math.min(this.n - 1.001, x / this.dx)), i = f | 0; return this.h[i] + (this.h[i + 1] - this.h[i]) * (f - i); }
  support(x, half) { const a = this.index(x - half), b = this.index(x + half); let s = 0; for (let i = a; i <= b; i++) s += this.h[i]; return s / (b - a + 1); }

  /** Lay snow around x as a soft bump. Returns whatever missed the ledge. */
  add(x, area, spread) {
    const a = Math.ceil((x - spread) / this.dx), b = Math.floor((x + spread) / this.dx), w = []; let sum = 0, out = 0;
    for (let i = a; i <= b; i++) { const d = (i * this.dx - x) / spread, k = (1 - d * d) ** 2; w.push(k); sum += k; }
    if (!sum) return area;
    for (let i = a; i <= b; i++) { const v = area * w[i - a] / sum; if (i < 0 || i >= this.n) out += v; else this.h[i] += v / this.dx; }
    return out;
  }
  /** Take the snow above floor(x) between x0 and x1, at most `limit` of it, evenly. */
  take(x0, x1, floor, limit = Infinity) {
    const a = Math.max(0, Math.ceil(x0 / this.dx)), b = Math.min(this.n - 1, Math.floor(x1 / this.dx)), amt = []; let total = 0;
    for (let i = a; i <= b; i++) { const v = Math.max(0, this.h[i] - Math.max(C.snow.min, floor(i * this.dx, this.h[i]))); amt.push(v); total += v * this.dx; }
    const k = total > limit ? limit / total : 1;
    for (let i = a; i <= b; i++) this.h[i] -= amt[i - a] * k;
    return total * k;
  }
  /** Settle one frame. Returns the snow that slid off the two ends: [left, right]. */
  relax() {
    const { softSlope, hardSlope, softRate, smooth } = C.snow, h = this.h, n = this.n, soft = softSlope * this.dx, hard = hardSlope * this.dx;
    for (const fwd of [true, false]) for (let k = 0; k < n - 1; k++) {
      const i = fwd ? k : n - 2 - k, d = h[i] - h[i + 1], m = Math.abs(d); let t = m * smooth;
      if (m > soft) t += (m - soft) * softRate; if (m > hard) t = Math.max(t, (m - hard) * .5);
      h[i] -= Math.sign(d) * t; h[i + 1] += Math.sign(d) * t;
    }
    // Gentle levelling driven by the wider slope: hills melt back to the layer's soft waves. It fades out at the rounded ends.
    const R = 8, sum = this.sum ||= new Float64Array(n + 1), u = this.waves;
    for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + h[i] - u[i];
    for (let i = R - 1; i + R < n; i++) { const t = (2 * sum[i + 1] - sum[i + 1 - R] - sum[i + 1 + R]) / R * C.snow.level * Math.max(0, Math.min(1, (Math.min(i, n - 1 - i) - 20) / 40)); if (h[i] - t > 0 && h[i + 1] + t > 0) { h[i] -= t; h[i + 1] += t; } }
    const off = [0, 0];
    for (let i = 0; i < n && i * this.dx < 170; i++) for (const [j, s] of [[i, 0], [n - 1 - i, 1]]) { const e = h[j] - this.edge(j); if (e > 0) { const v = e * .12; h[j] -= v; off[s] += v * this.dx; } }
    return off;
  }
  /** A nearby low spot, so falling snow fills hollows instead of building peaks. */
  lowNear(x, reach) { let best = x, bh = Infinity; for (let k = 0; k < 6; k++) { const q = Math.max(0, Math.min(this.width, x + (Math.random() * 2 - 1) * reach)), v = this.heightAt(q) - this.waves[this.index(q)] - Math.min(0, this.edge(this.index(q)) - 60); if (v < bh) { bh = v; best = q; } } return best; }
  resized(width) { const s = new Snow(width, this.seed); for (let i = 0; i < s.n; i++) s.h[i] = Math.min(s.edge(i), this.heightAt(i / (s.n - 1) * (this.n - 1) * this.dx)); return s; }
}
