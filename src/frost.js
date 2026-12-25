import { random } from './stage/shapes.js';

/** Frost flowers: while someone breathes on the window, ice grows in from its edges like ferns. Left alone, or rubbed, it melts away. */
const F = { time: 5.5, stay: 16, melt: 6 };
/** Every stroke of one window in the order in which it grows: [when 0..1, x0, y0, x1, y1, width, strength]. */
export function ferns(W, H, seed) {
  const r = random(seed), out = [], few = Math.min(1, W / 900);
  const stem = (x, y, a, L, born, level) => {
    const n = level === 2 ? 1 : Math.max(2, Math.round(L / (level ? 9 : 8))), step = L / n, bend = (r() - .5) * (level ? .07 : .06); let t = born;
    for (let i = 0; i < n; i++) {
      const u = i / n, X = x + Math.cos(a) * step, Y = y + Math.sin(a) * step; out.push([t, x, y, X, Y, [1.9, 1.15, .8][level] * (1 - u * .6), [.62, .46, .34][level]]); x = X; y = Y; a += bend + (r() - .5) * .06; t += step;
      if (level < 2 && i) for (const s of [-1, 1]) if (r() < .92) stem(x, y, a + s * (.95 + r() * .16), (level ? 4 + L * .26 * (1 - u) : 7 + L * .29 * (1 - u) ** .75) * (.7 + r() * .5), t + 6 + r() * 10, level + 1);
    }
  };
  for (const g of [0, 1]) {                                                      // more from the upper corners, less down the sides, nothing in the middle
    const at = x => g ? W - x : x, way = a => g ? Math.PI - a : a;
    for (const [x, y, a, L] of [[0, 0, .74, 270], [0, H * .06, 1.22, 200], [W * .06, 0, .27, 240], [0, H * .20, .35, 170], [W * .15, 0, .95, 110], [0, H * .40, -.12, 120], [0, H * .58, .22, 95]]) stem(at(x), y, way(a + (r() - .5) * .25), L * few * (.8 + r() * .4), r() * 60, 0);
  }
  out.sort((p, q) => p[0] - q[0]); const last = out.at(-1)[0]; for (const s of out) s[0] /= last; return out;
}
export class Frost {
  constructor(cv) { this.cv = cv; this.g = cv.getContext('2d'); this.seed = 11; this.clear(); }
  clear() { this.grown = this.done = this.shown = 0; this.rest = 99; this.plan = null; this.cv.style.display = 'none'; }
  prepare() { this.plan ||= ferns(innerWidth, innerHeight, this.seed++); }
  /** breath: how hard someone is breathing, 0..1. rub: how hard the window is being wiped. */
  step(dt, breath, rub = 0) {
    if (breath > .3) this.rest = 0; else this.rest += dt * (1 + rub * 9); if (!this.grown && breath <= .3) return;
    if (!this.grown) { this.prepare(); const d = Math.min(1.25, devicePixelRatio || 1); this.cv.width = innerWidth * d; this.cv.height = innerHeight * d; this.g.scale(d, d); this.g.lineCap = 'round'; this.cv.style.display = 'block'; }
    if (breath > .3) this.grown = Math.min(1, this.grown + dt * breath / F.time); const want = Math.max(0, Math.min(1, 1 - (this.rest - F.stay) / F.melt)); if (!want) { this.clear(); return; }
    if (want !== this.shown) this.cv.style.opacity = this.shown = want; const g = this.g, all = this.plan; let n = 0;
    for (; this.done < all.length && all[this.done][0] <= this.grown && n < 500; this.done++, n++) { const [, x, y, X, Y, w, k] = all[this.done]; if (w > .8) { g.strokeStyle = 'rgba(190,220,255,.05)'; g.lineWidth = w * 9; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); } g.strokeStyle = `rgba(228,241,255,${k})`; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); }
  }
}
