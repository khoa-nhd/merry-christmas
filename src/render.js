import { C } from './config.js';
import { SHINE } from './stage/giants.js';
import { facing } from './stage/lying.js';

const SNOW = '#e6e6e3', INK = '#2b2b2b', TWIG = '#3b3a39', CARROT = '#d9694f', SCARVES = [['#b3323a', '#96262f'], ['#3f7358', '#325e48'], ['#4d7ea8', '#3e688c']];
const TAU = Math.PI * 2, clamp01 = v => Math.max(0, Math.min(1, v));
const pop = t => { t = clamp01(t); return t === 0 ? 0 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2; };   // springs out with a small overshoot
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** Paper grain: warm white with fine specks gathered in patches. */
function paper() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), img = g.createImageData(S, S), d = img.data, base = [1, 3, 5].map(i => parseInt(SNOW.slice(i, i + 2), 16)); for (let i = 0; i < d.length; i += 4) { d[i] = base[0]; d[i + 1] = base[1]; d[i + 2] = base[2]; d[i + 3] = 255; }
  const G = 11, grid = Array.from({ length: G * G }, Math.random), at = (x, y) => grid[((y % G) + G) % G * G + ((x % G) + G) % G];
  const noise = (x, y) => { const X = x / S * G, Y = y / S * G, i = Math.floor(X), j = Math.floor(Y), s = t => t * t * (3 - 2 * t), u = s(X - i), v = s(Y - j);
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
  const on = (a, p, r) => Math.max(0, Math.min(p + 1, a + r) - Math.max(p, a));   // how much of a dot lies on one pixel. Put down dot by dot by hand: asking the canvas for ninety thousand little squares takes a third of a second
  for (let i = 0; i < 90000; i++) {
    const x = Math.random() * S, y = Math.random() * S; if (noise(x, y) < .12 + Math.random() * .62) continue;
    const grey = Math.random() < .72, tone = grey ? 172 : 255, a = grey ? .10 + Math.random() * .22 : .5, r = Math.random() < .85 ? 1.5 : 2.6;
    for (let q = y | 0; q < y + r && q < S; q++) for (let p = x | 0; p < x + r && p < S; p++) { const k = a * on(x, p, r) * on(y, q, r), o = (q * S + p) * 4; for (let n = 0; n < 3; n++) d[o + n] += (tone - d[o + n]) * k; }
  }
  g.putImageData(img, 0, 0); return c;
}

export class Renderer {
  constructor(canvas) { this.cv = canvas; this.g = canvas.getContext('2d'); this.paper = this.g.createPattern(paper(), 'repeat'); this.resize(); }
  resize() {
    const d = Math.min(devicePixelRatio || 1, this.cap || 2), w = this.cv.clientWidth, h = this.cv.clientHeight;
    this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d); this.k = this.cv.height / C.H; this.W = C.H * w / h;
  }
  fillPaper(x = 0, y = 0, angle = 0) {
    this.paper.setTransform(new DOMMatrix().translateSelf(x, y).rotateSelf(angle * 180 / Math.PI).scaleSelf(.5)); this.g.fillStyle = this.paper; this.g.fill();
  }

  draw(w) {
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height); const lean = this.lean || { zoom: 1, yaw: 0 }, s = this.k * (1 + .012 * (lean.zoom - 1)); g.setTransform(s, 0, 0, s, w.margin * s + (this.k - s) * this.W / 2 + Math.sin(lean.yaw) * 4 * this.k, (this.k - s) * C.H);   // the front barely follows the scene behind it
    this.hill(w, lean); this.flakes(w);
    for (const b of w.bodies) if (!b.held) this.body(b, w);
    if (this.decor) for (const i of this.decor.front) this.item(i, w);
    this.ground(w); if (this.decor) this.tint(w);
    for (const d of w.debris) this.clump(d);
    for (const b of w.bodies) if (b.held) this.body(b, w);
    if (this.decor) for (const m of this.decor.hands.values()) if (m.held) this.picture(m.held, m.x - w.margin, m.y, Math.max(-.5, Math.min(.5, (m.vx || 0) * .0006)), 4 + Math.round(Math.sin(w.time * 2) * 3), 1.1);
    if (!this.shy) { for (const p of w.pointers.values()) this.hand(p); for (const m of this.marks || []) this.mark(m, w); }
  }
  /** A low bank of snow between the trees and us: their feet stand behind it. Same paper, a little darker because it is further away. */
  hill(w, { zoom, yaw }) {
    const g = this.g, W = this.W, at = x => { const u = (x - W / 2) / zoom ** .5 + yaw * 260; return 612 + Math.sin(u * .0062 + 1) * 7 + Math.sin(u * .0151) * 4; }; g.beginPath(); g.moveTo(-40 - w.margin, C.H + 20); for (let x = -40; x <= W + 40; x += 16) g.lineTo(x - w.margin, at(x)); g.lineTo(W + 40 - w.margin, C.H + 20); g.closePath(); this.fillPaper(yaw * -260, 0); const s = g.createLinearGradient(0, 604, 0, 676); s.addColorStop(0, 'rgba(38,50,76,.56)'); s.addColorStop(1, 'rgba(22,28,44,.80)'); g.fillStyle = s; g.fill();
    if (this.decor && this.lean?.project) for (const t of this.decor.trees) if (t.light > .02) {                     // the lights warm the snow at the tree's foot
      const f = this.lean.project(t.x, 0, t.z), r = f.k * 2.6; g.save(); g.clip(); g.translate(f.x - w.margin, 616); g.scale(1, .22); const l = g.createRadialGradient(0, 0, 0, 0, 0, r); l.addColorStop(0, `rgba(255,200,130,${.42 * t.light})`); l.addColorStop(.5, `rgba(255,160,130,${.16 * t.light})`); l.addColorStop(1, 'rgba(255,160,130,0)'); g.fillStyle = l; g.fillRect(-r, -r, r * 2, r * 2); g.restore();
    }
  }
  picture(thing, x, y, rot, turn, k = 1) { const c = this.pictures?.(thing, turn); if (!c) return; const g = this.g, s = thing.size * 100 * 176 / 118 * k; g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(c, -s / 2, -s / 2, s, s); g.restore(); }
  item(i, w) { const g = this.g; if (i.out) g.globalAlpha = Math.max(0, 1 - i.out); this.picture(i.thing, i.x - w.margin, i.y, i.rot, facing(i)); g.globalAlpha = 1; }
  /** Light from the things lying in the snow colours the snow around them. */
  tint(w) {
    const g = this.g; g.globalCompositeOperation = 'source-atop';
    if (this.lean?.project) for (const b of this.decor.giants) {                 // the big shapes shine down on it, more the lower they float
      const p = this.lean.project(b.at.x, b.at.y, b.at.z), x = p.x - w.margin, top = w.surface(x), low = clamp01(1 - (top - p.y) / 520), k = b.grow * (1 - b.fade) * (.05 + .20 * low * low), r = 130 + 130 * (1 - low), mix = b.was ? b.turn : 1, from = SHINE[b.was || b.kind], [R, G, B] = SHINE[b.kind].map((v, i) => (from[i] + (v - from[i]) * mix) * 235 | 0); if (k < .01) continue;
      g.save(); g.translate(x, top); g.scale(1, .5); const s = g.createRadialGradient(0, 0, 0, 0, 0, r); s.addColorStop(0, `rgba(${R},${G},${B},${k})`); s.addColorStop(1, `rgba(${R},${G},${B},0)`); g.fillStyle = s; g.fillRect(-r, -r, r * 2, r * 2); g.restore();
    }
    for (const i of this.decor.front) { const x = i.x - w.margin, close = clamp01(1 - (w.surface(x) - i.y - i.r) / 110) * (1 - (i.out || 0)) * clamp01(4 - (i.buried || 0)); if (close <= 0) continue; const r = i.r * 2.6, [a, b, c] = i.thing.glow, s = g.createRadialGradient(x, i.y, i.r * .3, x, i.y, r), col = o => `rgba(${a * 255 | 0},${b * 235 | 0},${c * 235 | 0},${o})`; s.addColorStop(0, col(.34 * Math.min(1, i.age) * close * close)); s.addColorStop(1, col(0)); g.fillStyle = s; g.beginPath(); g.arc(x, i.y, r, 0, TAU); g.save(); g.clip(); g.fillRect(x - r, w.surface(x) - 2, r * 2, r * 2); g.restore(); }
    g.globalCompositeOperation = 'source-over';
  }

  flakes(w) {
    const g = this.g;
    for (const f of w.flakes) {
      g.save(); g.translate(f.x, f.y); g.rotate(f.rot); g.globalAlpha = f.a; g.fillStyle = '#c9c9c6';
      g.beginPath(); g.ellipse(0, 0, f.r * 1.25, f.r * .85, 0, 0, TAU); g.fill(); g.restore();
    }
  }

  /** The snow along the bottom of the screen. */
  ground(w) {
    const g = this.g, h = w.snow.h, n = w.snow.n, dx = w.snow.dx, F = C.floor, at = i => { i = Math.max(1, Math.min(n - 2, i)); return F - (h[i - 1] + h[i] * 2 + h[i + 1]) / 4; };
    g.beginPath(); g.moveTo(0, F + 10); g.lineTo(2, at(2));
    for (let i = 2; i < n - 2; i += 2) { const x = i * dx, nx = Math.min(n - 1, i + 2) * dx; g.quadraticCurveTo(x, at(i), (x + nx) / 2, (at(i) + at(i + 2)) / 2); }
    g.lineTo(w.W, F + 10); g.closePath(); this.fillPaper(); const s = this.deep ||= (() => { const s = g.createLinearGradient(0, 590, 0, C.H); s.addColorStop(0, 'rgba(64,82,140,0)'); s.addColorStop(1, 'rgba(64,82,140,.24)'); return s; })(); if (!this.plain) { g.fillStyle = s; g.fill(); }
    g.fillStyle = '#fff'; for (let i = 0; i < 70; i++) {                         // single crystals catch the light for a moment
      const on = Math.sin(w.time * (.5 + hash(i) * .7) + i * 2.4); if (on < .86) continue; const X = hash(i + .3) * (this.W + 20) - w.margin, y = w.surface(X) + 7 + hash(i + .7) * 74, k = (on - .86) / .14, r = (1.2 + 2.6 * hash(i + .5)) * k; if (y > C.H) continue; g.globalAlpha = k; g.beginPath(); g.moveTo(X, y - r); g.quadraticCurveTo(X, y, X + r, y); g.quadraticCurveTo(X, y, X, y + r); g.quadraticCurveTo(X, y, X - r, y); g.quadraticCurveTo(X, y, X, y - r); g.fill();
    } g.globalAlpha = 1;
  }

  /** A snowball outline: round but a little lumpy, each one in its own way. */
  outline(x, y, r, ball, squash = 0, cap = 0) {
    const g = this.g, N = 30, pts = [], q = ball.seed;
    for (let i = 0; i < N; i++) {
      const t = i / N * TAU, a = t - ball.angle; let k = 1;
      for (let m = 2; m < 6; m++) k += [0, 0, .030, .026, .012, .007][m] * (hash(q + m) * .8 + .5) * Math.cos(m * a + hash(q + m * 7) * TAU);
      if (cap) { const up = Math.sin(t); if (up < 0) k += cap * up * up * up * up; }
      pts.push([x + Math.cos(t) * r * k * (1 + squash * .07), y + Math.sin(t) * r * k * .97 * (1 - squash * .10)]);
    }
    g.beginPath(); g.moveTo((pts[N - 1][0] + pts[0][0]) / 2, (pts[N - 1][1] + pts[0][1]) / 2);
    for (let i = 0; i < N; i++) { const p = pts[i], q2 = pts[(i + 1) % N]; g.quadraticCurveTo(p[0], p[1], (p[0] + q2[0]) / 2, (p[1] + q2[1]) / 2); }
    g.closePath();
  }

  ball(c, ball, squash, cap) {
    const g = this.g, r = c.r; this.outline(c.x, c.y, r, ball, squash, cap); this.fillPaper(c.x, c.y, ball.angle);
    const s = g.createRadialGradient(c.x + r * .35, c.y - r * .45, r * .55, c.x + r * .2, c.y - r * .25, r * 1.5);   // a soft tone on the side away from the moon
    s.addColorStop(0, 'rgba(64,82,140,0)'); s.addColorStop(1, 'rgba(64,82,140,.30)'); g.fillStyle = s; g.fill();
  }

  body(b, w) {
    const g = this.g, cs = b.centers(), t = w.time, top = cs.length - 1;
    if (b.alive && !b.held) { const sway = Math.sin(t * 1.5 + b.id) * .8; for (let i = 1; i < cs.length; i++) cs[i].x += sway * i * .8; }
    const cap = Math.min(.14, b.cap / 3600);
    cs.forEach((c, i) => {
      if (i) { g.save(); this.outline(cs[i - 1].x, cs[i - 1].y, cs[i - 1].r, b.balls[i - 1]); g.clip(); this.outline(c.x, c.y + c.r * .05, c.r * 1.005, b.balls[i]); g.fillStyle = 'rgba(110,110,114,.13)'; g.fill(); g.restore(); }
      this.ball(c, b.balls[i], i ? 0 : b.squash, i === top && b.n > 1 ? cap : 0);
    });
    if (!b.alive) return;
    this.arms(b, cs[1 - (b.n === 2 ? 1 : 0)], t); this.face(b, cs[top], t);
  }

  /** Two balls: arms on the body. Three: arms on the middle one. */
  arms(b, c, t) {
    const grow = b.n === 2 ? pop((b.stageAge - .12) / .45) : 1; if (grow <= 0) return;
    const rise = b.n === 2 ? .30 : .02;
    for (const s of [-1, 1]) {
      let up = .40 + Math.sin(t * 1.4 + b.id + s) * .05;
      if (b.held) up = .6 + Math.sin(t * 22 + s * 1.4) * .5; else if (b.wave > 0 && s === (b.look > 0 ? 1 : -1)) up = .95 + Math.sin(t * 13) * .38;
      const y = -c.r * rise, x = Math.sqrt(c.r * c.r - y * y) * .90; this.twig(c.x + s * x, c.y + y, s, up, Math.min(46, 9 + c.r * .42) * grow, Math.max(2.2, Math.min(4.4, c.r * .075)));
    }
  }
  twig(x, y, s, up, L, w) {
    const g = this.g, dir = (a, l, ox, oy) => [ox + s * Math.cos(a) * l, oy - Math.sin(a) * l], wrist = dir(up, L * .72, x, y), mid = dir(up - .22, L * .38, x, y), f1 = dir(up + .85, L * .32, ...wrist), f2 = dir(up - .30, L * .32, ...wrist);
    g.strokeStyle = TWIG; g.lineCap = g.lineJoin = 'round'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(...mid, ...wrist); g.stroke();
    g.lineWidth = w * .9; g.beginPath(); g.moveTo(...f1); g.lineTo(...wrist); g.lineTo(...f2); g.stroke();
  }

  face(b, h, t) {
    const g = this.g, r = h.r, L = b.look, a = b.stageAge, eye = pop((a - .10) / .3), nose = pop((a - .28) / .35), scarf = b.n === 3 ? pop((a - .45) / .45) : 0;
    if (scarf > 0) {                                                                             // the third ball adds a scarf
      const [SCARF, SCARF_DARK] = SCARVES[b.hue * 3 | 0], y = h.y + r * .82, w = r * .72, th = r * .30, side = L > 0 ? -1 : 1, tx = h.x + side * w * .34, sw = Math.sin(t * 2 + b.id) * r * .04, len = r * .95 * scarf;
      g.fillStyle = SCARF_DARK; g.beginPath(); g.moveTo(tx - r * .15, y); g.lineTo(tx + r * .16, y); g.lineTo(tx + r * .20 + sw, y + len); g.lineTo(tx - r * .10 + sw, y + len * 1.05); g.closePath(); g.fill();
      const k = Math.min(1, scarf); g.fillStyle = SCARF; g.beginPath(); g.moveTo(h.x - w * k, y - th * .5); g.quadraticCurveTo(h.x, y + th * .4, h.x + w * k, y - th * .5); g.quadraticCurveTo(h.x + w * 1.1 * k, y, h.x + w * .97 * k, y + th * .45);
      g.quadraticCurveTo(h.x, y + th * 1.4, h.x - w * .97 * k, y + th * .45); g.quadraticCurveTo(h.x - w * 1.1 * k, y, h.x - w * k, y - th * .5); g.fill();
    }
    const body = b.centers()[b.n - 2], coal = pop((a - .34) / .3), dots = b.n === 3 ? 3 : 2; if (coal > 0) { g.fillStyle = INK; for (let i = 0; i < dots; i++) { const q = body.r, y = (i - (dots - 1) / 2) * q * .36 + q * (b.n === 3 ? .16 : .08); g.beginPath(); g.ellipse(body.x + L * q * .10, body.y + y, q * .062 * coal, q * .066 * coal, 0, 0, TAU); g.fill(); } }      // buttons
    const fx = h.x + L * r * .16, ey = h.y - r * .22, shut = b.blink < 0 ? .12 : 1; g.fillStyle = INK;
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(fx + s * r * .29, ey, r * .080 * eye, r * .084 * eye * shut, 0, 0, TAU); g.fill(); }
    if (coal > 0) for (let i = -2; i <= 2; i++) { const q = i * .30; g.beginPath(); g.arc(fx + Math.sin(q) * r * .50, h.y + r * (.02 + .40 * Math.cos(q)), r * .040 * coal, 0, TAU); g.fill(); }      // a smile of coal
    if (nose > 0) {                                                                              // flat stubby carrot pointing sideways
      const nx = fx - L * r * .10, ny = h.y + r * .06, l = L * r * .50 * nose, k = r * .092;
      g.fillStyle = CARROT; g.beginPath(); g.moveTo(nx, ny - k); g.quadraticCurveTo(nx + l * .6, ny - k * .8, nx + l * .96, ny - k * .1); g.quadraticCurveTo(nx + l * 1.08, ny + k * .5, nx + l * .9, ny + k * .8);
      g.quadraticCurveTo(nx + l * .4, ny + k * 1.25, nx, ny + k * .85); g.quadraticCurveTo(nx - L * r * .09, ny, nx, ny - k); g.fill();
    }
  }

  clump(d) { this.outline(d.x, d.y, d.r, { seed: d.seed, angle: d.rot }); this.fillPaper(d.x, d.y, d.rot); }

  /** Hand cursor: open while sweeping, closed while rolling. */
  hand(p) {
    if (p.hidden) return; const g = this.g, shut = p.closed; g.save(); g.translate(p.x, p.y); g.lineCap = g.lineJoin = 'round';
    const path = () => {
      g.beginPath();
      if (shut) for (const x of [-6, -2, 2, 6]) { g.moveTo(x, -3); g.lineTo(x, 2); }
      else { [[-5.5, -9, -4.5], [-1.8, -11.5, -1.5], [2, -11, 1.5], [5.6, -8, 4.5]].forEach(([x, y, b]) => { g.moveTo(b, 1); g.lineTo(x, y); }); }
      g.moveTo(-5, 4); g.lineTo(shut ? -8 : -10.5, shut ? 2.5 : -.5); g.moveTo(-3, 5); g.lineTo(3.5, 5); g.moveTo(-2, 8); g.lineTo(3, 8);
    };
    g.strokeStyle = '#1b1b1b'; g.lineWidth = 7.4; path(); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 4.4; path(); g.stroke();
    g.fillStyle = '#fff'; g.fillRect(-4, 0, 8.5, 8); g.restore();
  }
  /** The same hand, seen through: drawn whole on its own first, so its parts do not show through each other. */
  faint(p) { const c = this.veil ||= Object.assign(document.createElement('canvas'), { width: 96, height: 96 }), g = this.g, own = c.getContext('2d'); own.setTransform(1, 0, 0, 1, 0, 0); own.clearRect(0, 0, 96, 96); own.setTransform(2, 0, 0, 2, 48, 48); this.g = own; this.hand({ x: 0, y: 0, closed: p.closed }); this.g = g; g.globalAlpha = .32; g.drawImage(c, p.x - 24, p.y - 24, 48, 48); g.globalAlpha = 1; }
  /** A camera hand, drawn where it acts and in the shape the computer sees: open hand, fist, one finger, two, finger and thumb, or winding round. A lost hand waits as a faint ghost. */
  mark(m, w) {
    const g = this.g, TURN = Math.PI * 2; if (m.kind === 'open' || m.kind === 'fist') { const at = { x: m.x - w.margin, y: m.y, closed: m.kind === 'fist' }; if (m.ghost) this.faint(at); else this.hand(at); }
    g.save(); g.translate(m.x - w.margin, m.y); g.globalAlpha = m.ghost ? .3 : m.faint ?? 1; g.lineCap = 'round'; const both = (draw, wide = 2.2, ink = '#fff') => { g.lineWidth = wide + 2.4; g.strokeStyle = 'rgba(24,24,24,.75)'; draw(); g.stroke(); g.lineWidth = wide; g.strokeStyle = ink; draw(); g.stroke(); }, dot = r => { g.beginPath(); g.arc(0, 0, r + 1.2, 0, TURN); g.fillStyle = 'rgba(24,24,24,.75)'; g.fill(); g.beginPath(); g.arc(0, 0, r, 0, TURN); g.fillStyle = '#fff'; g.fill(); };
    const fill = (v, r) => { if (v > .02) both(() => { g.beginPath(); g.arc(0, 0, r, -TURN / 4, -TURN / 4 + TURN * Math.min(1, v)); }, 2.6, '#f2d48a'); };
    if (m.kind === 'fist') fill(m.fill, 19); else if (m.kind === 'pen') both(() => { g.beginPath(); g.arc(0, 0, 7.2, 0, TURN); }); else if (m.kind === 'point') { g.setLineDash([3.2, 5.6]); both(() => { g.beginPath(); g.arc(0, 0, 9, 0, TURN); }, 2); g.setLineDash([]); dot(2.4); }
    else if (m.kind === 'two') { both(() => { g.beginPath(); g.moveTo(-1, 9); g.lineTo(-6, -7); g.moveTo(1, 9); g.lineTo(6, -7); }, 3.4); fill(m.fill, 17); }
    else if (m.kind === 'pinch') { const r = 5 + 13 * (1 - m.shut); if (m.shut >= 1) { dot(4.6); both(() => { g.beginPath(); g.arc(0, 0, 10.5, 0, TURN); }, 1.6); } else both(() => { for (const a of [0, TURN / 2]) { g.moveTo(r * Math.cos(a - 1), r * Math.sin(a - 1)); g.beginPath(); g.arc(0, 0, r, a - 1, a + 1); g.stroke(); } g.beginPath(); }, 2); }
    else if (m.kind === 'wind') { both(() => { g.beginPath(); g.ellipse(0, 0, 21, 7.5, 0, .35, TURN - .55); g.moveTo(14.500, 2.500); g.lineTo(19.700, 2.700); g.lineTo(21, -2.600); }, 2.2, '#f2d48a'); }
    g.restore(); g.globalAlpha = 1;
  }
}
