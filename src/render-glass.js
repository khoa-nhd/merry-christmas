import { C } from './config.js';

/** Draws the mist: what is behind it goes blurry and pale, the way a breathed-on window looks. */
const G = C.glass, canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function frost() {                                                              // thousands of tiny droplets
  const S = 512, c = canvas(S, S), g = c.getContext('2d');
  for (let i = 0; i < 26000; i++) { const x = Math.random() * S, y = Math.random() * S, r = .5 + Math.random() ** 3 * 1.5; g.fillStyle = Math.random() < .55 ? `rgba(255,255,255,${.05 + Math.random() * .16})` : `rgba(40,52,62,${.04 + Math.random() * .12})`; g.fillRect(x, y, r, r); }
  return c;
}
export class GlassView {
  constructor(cv) { this.cv = cv; this.g = cv.getContext('2d'); this.a = canvas(1, 1); this.b = canvas(1, 1); this.clear = true; this.at = 0; }
  prepare() { this.frost ||= this.g.createPattern(frost(), 'repeat'); }
  resize(W) { const h = Math.min(800, this.cv.clientHeight); this.cv.height = h; this.cv.width = Math.round(h * W / C.H); this.k = h / C.H; this.W = W; this.a.width = Math.round(W / 8); this.a.height = 90; this.b.width = Math.round(W / 16); this.b.height = 45; }
  /** Everything soft is mixed in one small canvas, and only the misted part of the screen is painted: hand tracking needs the graphics card too.
   *  back(g, w, h) paints the camera picture and the snow into a small canvas. */
  draw(glass, back, now, tips) {
    const g = this.g, { width: w, height: h } = this.cv; if (!glass.any && !tips.length && this.clear) return;
    if (now - (this.drawn || 0) < (glass.pens.size || tips.length || glass.drips.length ? 12 : 30)) return;   // writing and running water at full speed, drying mist at half
    this.drawn = now;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); this.clear = !glass.any && !tips.length;
    if (glass.any) {
      const { cols, rows, wet } = glass;
      if (now - this.at > 110) { this.at = now; back(this.a.getContext('2d'), this.a.width, this.a.height); this.b.getContext('2d').drawImage(this.a, 0, 0, this.b.width, this.b.height); }
      if (!this.mask || this.mask.width !== cols) { this.mask = canvas(cols, rows); this.mix = canvas(cols, rows); this.img = this.mask.getContext('2d').createImageData(cols, rows); }
      const px = this.img.data; let x0 = cols, x1 = -1, y0 = rows, y1 = -1;
      for (let j = 0, k = 0; j < rows; j++) for (let i = 0; i < cols; i++, k++) { const v = wet[k]; if (v > 0) { const t = Math.min(1, v / .8); px[k * 4 + 3] = t * t * (3 - 2 * t) * 255; if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; y1 = j; } else px[k * 4 + 3] = 0; }
      if (x1 >= x0) {
        const bw = x1 - x0 + 1, bh = y1 - y0 + 1, m = this.mix.getContext('2d'), s = G.cell * this.k; this.mask.getContext('2d').putImageData(this.img, 0, 0, x0, y0, bw, bh);
        m.globalCompositeOperation = 'copy'; m.drawImage(this.b, x0 / cols * this.b.width, y0 / rows * this.b.height, bw / cols * this.b.width, bh / rows * this.b.height, x0, y0, bw, bh);
        m.globalCompositeOperation = 'source-atop'; m.fillStyle = 'rgba(196,212,230,.42)'; m.fillRect(x0, y0, bw, bh); m.globalCompositeOperation = 'destination-in'; m.drawImage(this.mask, x0, y0, bw, bh, x0, y0, bw, bh);
        g.imageSmoothingEnabled = true; g.drawImage(this.mix, x0, y0, bw, bh, (x0 - .5) * s, (y0 - .5) * s, bw * s, bh * s);
        g.globalCompositeOperation = 'source-atop'; this.prepare(); g.fillStyle = this.frost; g.fillRect(x0 * s, y0 * s, bw * s, bh * s); g.globalCompositeOperation = 'source-over';
      }
    }
    g.setTransform(this.k, 0, 0, this.k, 0, 0);
    for (const d of glass.drips) if (d.wait <= 0) this.drop(d);
    for (const t of tips) { g.beginPath(); g.arc(t.x, t.y, G.finger * .8, 0, 6.283); g.lineWidth = 4; g.strokeStyle = 'rgba(24,24,24,.7)'; g.stroke(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); }
  }
  /** A drop is a tiny lens: it shows what is behind it upside down, dark at the top, bright at the bottom, with one glint. */
  drop(d) {
    const g = this.g, r = Math.sqrt(d.m), L = r * (1 + d.long), w = r * (1 - d.long * .18), { x, y } = d; g.globalAlpha = Math.max(0, Math.min(1, d.a));
    const shape = () => { g.beginPath(); g.moveTo(x, y - L * 1.35); g.bezierCurveTo(x + w * .75, y - L * .8, x + w, y - L * .3, x + w, y + r * .12); g.arc(x, y + r * .12, w, 0, Math.PI); g.bezierCurveTo(x - w, y - L * .3, x - w * .75, y - L * .8, x, y - L * 1.35); };
    if (r < 1.7) { g.fillStyle = 'rgba(30,38,48,.6)'; g.beginPath(); g.ellipse(x, y, w, r * 1.1, 0, 0, 6.283); g.fill(); g.fillStyle = 'rgba(245,250,255,.7)'; g.fillRect(x - r * .4, y - r * .5, r * .55, r * .55); g.globalAlpha = 1; return; }
    g.save(); shape(); g.clip(); const s = this.a.width / this.W, R = r * 7, sx = Math.max(0, (x - R) * s), sy = Math.max(0, (y - R) * s), sw = Math.min(this.a.width - sx, 2 * R * s), sh = Math.min(this.a.height - sy, 2 * R * s);
    if (sw > 0 && sh > 0) { g.translate(x, y); g.scale(-1, -1); g.drawImage(this.a, sx, sy, sw, sh, -w * 1.1, -L * 1.4, w * 2.2, L * 2.8); g.scale(-1, -1); g.translate(-x, -y); }
    const k = g.createLinearGradient(0, y - L * 1.3, 0, y + r * 1.1); k.addColorStop(0, 'rgba(10,14,20,.55)'); k.addColorStop(.6, 'rgba(40,52,66,.18)'); k.addColorStop(1, 'rgba(225,238,250,.5)'); g.fillStyle = k; g.fillRect(x - w, y - L * 1.4, w * 2, L * 3); g.restore();
    shape(); g.lineWidth = .7; g.strokeStyle = 'rgba(12,16,22,.5)'; g.stroke(); g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.ellipse(x - w * .34, y - r * .22, r * .17, r * .30, .35, 0, 6.283); g.fill(); g.globalAlpha = 1;
  }
}
