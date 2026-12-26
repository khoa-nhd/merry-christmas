/** Solid things: small meshes with their own paint and shine. Each corner is 12 numbers: place, direction, colour, then how glossy, what kind of surface, and where it is along its stripes. */
import { COLOR, TREE, random, reach } from './shapes.js';
export const CORNER = 12;
/** How a surface takes the light. From 10 up it is coloured glass with something painted on it. */
export const KIND = { plain: 0, metal: 1, lamp: 2, stripes: 3, glitter: 4, dots: 5, flakes: 6, lines: 7, snow: 8, needles: 9, glass: 10, zigzag: 11, stars: 12, swirl: 13, frost: 14, sugar: 15, pine: 16 };
const TAU = Math.PI * 2, K = KIND, mul = (c, k) => c.map(v => v * k), mixed = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

export class Mesh {
  /** fine: 1 for things seen from close by, less for small ones. */
  constructor(fine = 1) { this.fine = fine; this.v = new Float32Array(CORNER * 1500); this.n = 0; this.e = new Uint32Array(6000); this.m = 0; this.home(); }
  home() { this.move = p => p; this.face = n => n; return this; }
  /** Everything built from here on is turned by `a` round the upright axis, made `k` times as big and set down at x y z. */
  at(x, y, z, a = 0, k = 1) { const c = Math.cos(a), s = Math.sin(a), turn = ([X, Y, Z]) => [c * X - s * Z, Y, s * X + c * Z]; this.move = p => { const q = turn(p); return [q[0] * k + x, q[1] * k + y, q[2] * k + z]; }; this.face = turn; return this; }
  some(n, least = 5) { return Math.max(least, Math.round(n * this.fine)); }
  corner(p, n, [c, shine = .3, kind = 0, s = 0]) { p = this.move(p); n = this.face(n); let v = this.v, i = this.n; if (i + CORNER > v.length) { const more = new Float32Array(v.length * 2); more.set(v); v = this.v = more; } v[i] = p[0]; v[i + 1] = p[1]; v[i + 2] = p[2]; v[i + 3] = n[0]; v[i + 4] = n[1]; v[i + 5] = n[2]; v[i + 6] = c[0]; v[i + 7] = c[1]; v[i + 8] = c[2]; v[i + 9] = shine; v[i + 10] = kind; v[i + 11] = s; this.n = i + CORNER; return i / CORNER; }
  link(a, b, c) { let e = this.e; if (this.m + 3 > e.length) { const more = new Uint32Array(e.length * 2); more.set(e); e = this.e = more; } e[this.m++] = a; e[this.m++] = b; e[this.m++] = c; }
  tri(a, b, c, paint) { const n = unit(cross(sub(b, a), sub(c, a))); this.link(this.corner(a, n, paint), this.corner(b, n, paint), this.corner(c, n, paint)); return this; }
  quad(a, b, c, d, paint) { const n = unit(cross(sub(b, a), sub(c, a))), q = [a, b, c, d].map(p => this.corner(p, n, paint)); this.link(q[0], q[1], q[2]); this.link(q[0], q[2], q[3]); return this; }
  /** A curved surface: at(u, v) gives the place, paint(u, v, p, n) its look. */
  sheet(nu, nv, at, paint) {
    const e = 1e-3, look = typeof paint === 'function' ? paint : () => paint, first = this.n / CORNER;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, w = clamp(v, 3 * e, 1 - 3 * e), p = at(u, v), n = unit(cross(sub(at(u + e, w), at(u - e, w)), sub(at(u, w + e), at(u, w - e)))); this.corner(p, n, look(u, v, p, n)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = first + j * (nu + 1) + i, d = q + nu + 1; this.link(q, q + 1, d); this.link(q + 1, d + 1, d); } return this;
  }
  round(x, y, z, a, b, c, paint, n = 18) { n = this.some(n, 6); return this.sheet(n, Math.ceil(n * .6), (u, v) => { const t = u * TAU, f = v * Math.PI, q = Math.sin(f); return [x + Math.cos(t) * q * a, y + Math.cos(f) * b, z + Math.sin(t) * q * c]; }, paint); }
  /** Turned on a lathe: line(v) gives how far from the axis and how high. */
  lathe(line, paint, nu = 30, nv = 16) { return this.sheet(this.some(nu, 4), this.some(nv, 2), (u, v) => { const [r, y] = line(v), t = u * TAU; return [Math.cos(t) * r, y, Math.sin(t) * r]; }, paint); }
  /** A round rod along a line that lies flat in x and y; `flat` squeezes it front to back. */
  tube(line, r, paint, { nu = 10, nv = 30, flat = 1, ends = true } = {}) {
    const thick = typeof r === 'function' ? r : () => r, e = 1e-3; return this.sheet(this.some(nu, 5), this.some(nv, 6), (u, v) => { const w = clamp(v, 0, 1), p = line(w), a = line(Math.min(1, w + e)), b = line(Math.max(0, w - e)), l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, nx = -(a[1] - b[1]) / l, ny = (a[0] - b[0]) / l, q = thick(w) * (ends ? Math.sqrt(clamp(Math.min(w, 1 - w) * nv * .5 + .02)) : 1), t = u * TAU; return [p[0] + nx * Math.cos(t) * q, p[1] + ny * Math.cos(t) * q, (p[2] || 0) + Math.sin(t) * q * flat]; }, paint);
  }
  /** A short fat limb with round ends, from one place to another. */
  limb(ax, ay, bx, by, r, deep, paint) {
    const l = Math.hypot(bx - ax, by - ay) || 1e-6, dx = (bx - ax) / l, dy = (by - ay) / l; return this.sheet(this.some(14, 7), this.some(14, 8), (u, v) => { const f = clamp(v), along = f < .35 ? -r * Math.cos(f / .35 * TAU / 4) : f > .65 ? l + r * Math.sin((f - .65) / .35 * TAU / 4) : (f - .35) / .3 * l, q = f < .35 ? r * Math.sin(f / .35 * TAU / 4) : f > .65 ? r * Math.cos((f - .65) / .35 * TAU / 4) : r, t = u * TAU; return [ax + dx * along - dy * Math.cos(t) * q, ay + dy * along + dx * Math.cos(t) * q, Math.sin(t) * q * deep / r]; }, paint);
  }
  /** A ribbon: a line with a width. */
  band(line, across, half, paint, nv = 22) { return this.sheet(2, this.some(nv, 8), (u, v) => { const p = line(v), w = half(clamp(v)) * (u * 2 - 1); return [p[0] + across[0] * w, p[1] + across[1] * w, p[2] + across[2] * w]; }, paint); }
  /** A box with soft edges, half as wide, high and deep as given. */
  box(x, y, z, w, h, d, r, paint) {
    const cuts = b => { const k = r / b; return [-1, -1 + k * .3, -1 + k, 1 - k, 1 - k * .3, 1]; }, half = [w, h, d], look = typeof paint === 'function' ? paint : () => paint;
    for (let f = 0; f < 6; f++) { const A = f >> 1, B = (A + 1) % 3, D = (A + 2) % 3, s = f & 1 ? 1 : -1, U = cuts(half[B]), V = cuts(half[D]), G = U.map(a => V.map(b => { const q = [0, 0, 0]; q[A] = s * half[A]; q[B] = a * half[B]; q[D] = b * half[D]; const inner = q.map((v, i) => clamp(v, r - half[i], half[i] - r)), n = unit(sub(q, inner)), p = inner.map((v, i) => v + n[i] * r + [x, y, z][i]); return this.corner(p, n, look(p, n)); }));
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { this.link(G[i][j], G[i + 1][j], G[i][j + 1]); this.link(G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]); } } return this;
  }
  /** The same without soft edges, for what is small or far away. */
  brick(x, y, z, w, h, d, paint) { const P = [-1, 1].map(a => [-1, 1].map(b => [-1, 1].map(c => [x + a * w, y + b * h, z + c * d]))); for (const s of [0, 1]) this.quad(P[s][0][0], P[s][1][0], P[s][1][1], P[s][0][1], paint).quad(P[0][s][0], P[1][s][0], P[1][s][1], P[0][s][1], paint).quad(P[0][0][s], P[1][0][s], P[1][1][s], P[0][1][s], paint); return this; }
  done() { return { v: this.v.slice(0, this.n), e: this.e.slice(0, this.m) }; }
}

export const GOLD = [1, .74, .32], arch = (cx, cy, r, a, b) => v => [cx + Math.cos(a + (b - a) * v) * r, cy + Math.sin(a + (b - a) * v) * r];
/** The little gold cap and ring a thing hangs by. */
const cap = (m, y, r = .085) => { m.lathe(v => [v < .12 ? r * v / .12 : r * (1 + .10 * Math.sin(v * 60)), y + .085 - (v < .12 ? 0 : (v - .12) * .115)], [GOLD, .8, K.metal], 20, 14); m.tube(arch(0, y + .135, .052, 0, TAU), .012, [GOLD, .8, K.metal], { nu: 6, nv: 20, ends: false }); };
/** A rosette of ribbon loops, for the top of a present. */
export const rosette = (m, y, col, big = 1) => { for (const [n, l, up, off] of [[7, .235, .30, 0], [6, .185, .72, .4], [4, .115, 1.15, .2]]) for (let k = 0; k < n; k++) { const a = k / n * TAU + off, c = Math.cos(a), s = Math.sin(a), C = Math.cos(up), S = Math.sin(up); m.sheet(4, m.some(12, 8), (u, v) => { const t = v * TAU, f = Math.sin(clamp(v) * Math.PI), d = l * big * (1 - Math.cos(t)) / 2, h = .052 * big * Math.sin(t) * f, w = (.016 + .042 * f) * big * (u * 2 - 1) * (l / .235) ** .5, r = d * C - h * S; return [c * r - s * w, y + .012 * big + d * S + h * C, s * r + c * w]; }, (u, v) => [mul(col, .70 + .42 * Math.sin(v * Math.PI) - .22 * Math.exp(-(((u - .5) / .13) ** 2))), .85, K.plain]); } };
/** A soft bow with two wings and two tails, facing us. */
export const bow = (m, y, col, big = 1) => {
  for (const g of [-1, 1]) {
    m.sheet(m.some(14, 9), m.some(14, 9), (u, v) => { const t = u * TAU, f = clamp(v), x = .02 + .25 * f, h = (.024 + .118 * Math.sin(Math.min(1, f * 1.12) * 2.45) ** .9) * (f > .86 ? Math.sqrt(clamp((1 - f) / .14)) : 1); return [g * x * big, y + (.030 * f + Math.sin(t) * h) * big, Math.cos(t) * h * .42 * big]; }, (u, v) => [mul(col, .60 + .46 * v + .20 * Math.sin(u * TAU * 3 + 1) * (1 - v)), .7, K.plain]);
    m.sheet(3, 8, (u, v) => { const f = clamp(v), w = (.030 + .030 * f) * (u * 2 - 1), x = g * (.015 + .13 * f + .03 * Math.sin(f * 4)), n = f > .98 ? .022 * (1 - Math.abs(u * 2 - 1)) : 0; return [(x + w) * big, y + (-.25 * f + n + g * w * .35) * big, (.012 + .02 * Math.sin(f * 5)) * big]; }, (u, v) => [mul(col, .55 + .5 * v), .6, K.plain]);
  } m.round(0, y, .012 * big, .048 * big, .052 * big, .045 * big, [col, .7, K.plain], 12);
};
const make = {
  ball(m, col, _, kind) { m.round(0, 0, 0, .46, .46, .46, [col, 1, kind], 34); cap(m, .43); },
  candy(m) { const at = v => { const u = clamp(v), h = u > .62, k = (u - .62) / .38; return h ? [.04 - Math.cos(k * Math.PI) * .2, .3 + Math.sin(k * Math.PI) * .22] : [-.16, -.55 + u / .62 * .85]; }; m.tube(at, .085, (u, v) => [COLOR.red, .95, K.stripes, v * 40 + u * TAU], { nu: 16, nv: 66 }); m.at(-.16, -.04, .09, 0, .72); bow(m, 0, [.06, .52, .22]); m.home(); },
  bell(m) {
    const line = v => { const u = clamp(v); return [u < .06 ? .02 + u / .06 * .10 : .10 + .23 * Math.sin(Math.min(1, (u - .06) * 1.2) * 1.571) ** .9 + .16 * Math.max(0, u - .74) / .26, .40 - Math.max(0, u - .03) * .80]; }; m.lathe(line, (u, v) => [mul(GOLD, Math.abs(v - .66) < .03 || Math.abs(v - .58) < .02 ? .62 : 1), .9, K.metal], 40, 34);
    m.lathe(v => [.478 + Math.cos(v * TAU) * .024, -.375 + Math.sin(v * TAU) * .024], [GOLD, .9, K.metal], 36, 8); m.round(0, -.43, 0, .092, .092, .092, [mul(GOLD, .8), .9, K.metal], 16); m.at(0, .40, .10); bow(m, 0, COLOR.red, 1.15); m.home();
  },
  ginger(m) {
    const cookie = [[.74, .40, .17], .25, K.needles], ice = [[.98, .96, .92], .5, K.plain], line = (p, r = .013) => m.tube(p, r, ice, { nu: 6, nv: 26 }), zig = (x, y, ax, ay) => line(v => { const w = (v - .5) * .145, z = Math.sin(v * 22) * .016; return [x + ax * w - ay * z, y + ay * w + ax * z, .074]; });
    m.round(0, .315, 0, .185, .18, .082, cookie, 26); m.limb(0, .08, 0, -.12, .165, .080, cookie); for (const s of [-1, 1]) { m.limb(s * .10, .085, s * .345, .15, .080, .070, cookie); m.limb(s * .075, -.18, s * .185, -.43, .088, .074, cookie); zig(s * .335, .148, -.26 * s, .97); zig(s * .172, -.405, .92, .40 * s); }
    line(v => { const a = -2.6 + v * 2.05; return [Math.cos(a) * .092, .325 + Math.sin(a) * .088, .082]; }, .012); for (const s of [-1, 1]) m.round(s * .062, .355, .078, .021, .025, .012, [[.12, .06, .04], .9, K.plain], 10); for (const s of [-1, 1]) m.round(s * .112, .30, .070, .026, .020, .010, [COLOR.pink, .4, K.plain], 10);
    for (const [y, c] of [[.10, 'red'], [-.02, 'green'], [-.14, 'red']]) m.round(0, y, .082, .030, .030, .022, [COLOR[c], 1, K.glass], 12); m.at(0, .160, .080, 0, .50); bow(m, 0, COLOR.red); m.home();
  },
  gift(m, col, rib, kind) {
    const paper = [col, .55, kind], satin = [rib, .85, K.plain]; m.box(0, -.07, 0, .42, .29, .42, .018, paper); m.box(0, .275, 0, .45, .085, .45, .022, paper);
    m.box(0, -.07, 0, .072, .292, .428, .010, satin); m.box(0, -.07, 0, .428, .292, .072, .010, satin); m.box(0, .275, 0, .076, .092, .458, .012, satin); m.box(0, .275, 0, .458, .092, .076, .012, satin); rosette(m, .365, rib, 1.15);
  },
  star(m) {
    const P = Array.from({ length: 10 }, (_, k) => { const a = k / 10 * TAU, q = (k % 2 ? .43 : 1) * .55; return [Math.sin(a) * q, Math.cos(a) * q, 0]; }); for (const z of [.17, -.17]) for (let k = 0; k < 10; k++) m.tri([0, 0, z], P[k], P[(k + 1) % 10], [k % 2 ? GOLD : [1, .80, .42], .95, K.glitter]);
  },
};
const WRAP = [K.dots, K.flakes, K.lines], GLASS = [K.zigzag, K.sugar, K.stars, K.swirl, K.frost, K.glass];
/** The solid part of a thing, or nothing for those made of light only. `nth` counts the things of its kind. */
export function body(t, nth, fine = 1) { if (!make[t.kind]) return null; const m = new Mesh(fine); make[t.kind](m, COLOR[t.col], COLOR[t.rib], t.kind === 'gift' ? WRAP[nth % 3] : GLASS[nth % 6]); return m.done(); }

/** What stands inside the needles, so nobody looks through the tree: its trunk and a dark heart. */
export function core() {
  const m = new Mesh(), r = random(77), H = TREE.h - TREE.low, N = 21; m.lathe(v => [.115 - .03 * v, -.05 + v * .8], [[.30, .17, .10], .1, K.plain], 14, 3);
  for (let k = 0; k < N; k++) {
    const t = k / N, R = reach(t) * .90, y0 = TREE.low + t * H - .20 * R, up = Math.min(H * .15, TREE.h - .06 - y0), n = Math.max(8, Math.round(25 * (1 - t * .72))), off = r() * TAU, J = Array.from({ length: n }, () => .84 + .20 * r()), snowy = J.map(() => r() < .34 ? .16 + .30 * r() : 0), who = u => ((Math.floor(u * n) % n) + n) % n, tip = u => 1 - Math.abs((((u * n) % 1) + 1) % 1 * 2 - 1);
    m.sheet(n * 2, 3, (u, v) => { const f = tip(u), q = R * v * (1 - v * v * (1 - J[who(u)] * (.66 + .34 * f))), a = u * TAU + off; return [Math.cos(a) * q, y0 + up * (1 - v) ** 1.15 - .07 * R * f * v ** 3, Math.sin(a) * q]; }, (u, v) => { const f = tip(u), edge = v ** 3 * (.35 + .65 * f), c = mixed([.010, .050, .030], [.060, .250, .115], edge); return [mixed(c, [.62, .74, .92], v > .6 ? snowy[who(u)] * f : 0), .12, K.needles]; });
  } return m.done();
}

const WARM = [1, .66, .30], homes = [[-.665, 6.6, .92, .42, .40, 2, 0], [-.505, 7.3, .78, .38, .36, 2, 1], [-.355, 6.4, 1.04, .46, .42, 3, 2], [-.80, 7.4, .80, .38, .38, 2, 3], [.475, 6.7, .90, .42, .40, 2, 1], [.625, 7.3, .78, .38, .36, 2, 2], [.765, 6.6, 1.0, .46, .44, 3, 0], [-.215, 7.5, .74, .36, .36, 2, 3]], CHURCH = [.315, 7.0];
const rolls = (x, z) => { const d = Math.hypot(x, z), a = Math.atan2(x, -z), edge = clamp((d - 5.2) / 4.2); return .035 * Math.sin(x * 1.3 + 1) * Math.cos(z * 1.1) * clamp(d - 1.5) + edge * edge * (.62 + .30 * Math.sin(a * 5 + 1) + .20 * Math.sin(a * 11 + 2.2) + .10 * Math.sin(a * 23)); };
const WALLS = [[.46, .17, .13], [.27, .30, .40], [.50, .38, .25], [.34, .22, .17]];
/** The land round the tree: snow, a few houses and a church with lamps in their windows, and a snowy forest. Also gives where light shines out and where smoke goes up. */
export function land(seed = 31) {
  const m = new Mesh(), r = random(seed), shines = [], smoke = [], places = []; const set = (a, d, k) => { const x = Math.sin(a) * d, z = -Math.cos(a) * d, y = rolls(x, z) - .03; places.push([x, z, k]); m.at(x, y, z, a); return p => m.move(p); };
  const roof = (w, h, up, deep) => { const l = Math.hypot(w / 2 + .10, up), c = (w / 2 + .10) / l, s = up / l; for (const g of [-1, 1]) for (const [t, half, col, kind] of [[.0, .016, [.20, .13, .11], K.plain], [.042, .034, [.80, .88, 1], K.snow]]) { const w0 = m.move, f0 = m.face, turn = ([x, y, z]) => [g * (c * x + s * y), h + up - s * x + c * y, z]; m.move = p => w0(turn(p)); m.face = n => f0([g * (c * n[0] + s * n[1]), -s * n[0] + c * n[1], n[2]]); if (kind === K.snow) m.box(l / 2 - .01, t + .01, 0, l / 2 + .01, half, deep + .07, half * .95, [col, .2, kind]); else m.brick(l / 2 - .01, t + .01, 0, l / 2 + .01, half, deep + .07, [col, .2, kind]); m.move = w0; m.face = f0; } };
  const pane = (x, y, z, w, h, k) => { const c = mul(WARM, .85 + .4 * k); for (const a of [-1, 1]) for (const b of [-1, 1]) { const X = x + a * w * .27, Y = y + b * h * .27, p = w * .22, q = h * .22; m.quad([X - p, Y - q, z], [X + p, Y - q, z], [X + p, Y + q, z], [X - p, Y + q, z], [c, 0, K.lamp]); } };
  const house = ([a, d, w, h, up, wins, tint]) => {
    const put = set(a, d, w * .8), deep = .24, wall = [WALLS[tint], .1, K.plain]; m.brick(0, h / 2, 0, w / 2, h / 2, deep, wall); for (const z of [deep, -deep]) m.tri([-w / 2, h, z], [w / 2, h, z], [0, h + up - .02, z], wall); roof(w, h, up, deep);
    const n = wins + 1, door = wins === 2 ? 1 : r() * n | 0; for (let i = 0; i < n; i++) { const x = ((i + .5) / n - .5) * w * .92; if (i === door) { m.brick(x, h * .30, deep, .062, h * .30, .012, [[.24, .11, .07], .3, K.plain]); shines.push({ at: put([x, h * .70, deep + .05]), k: .5, big: .10 }); } else { pane(x, h * .50, deep + .012, .15, .17, r()); shines.push({ at: put([x, h * .50, deep + .05]), k: .8 + .4 * r(), big: .30 }); } }
    pane(0, h + up * .34, deep + .012, .10, .11, r()); if (r() < .75) { const x = w * .25, y = h + up * .52; m.brick(x, y + .06, -.05, .048, .15, .048, [[.30, .16, .13], .1, K.plain]); m.box(x, y + .225, -.05, .056, .022, .056, .018, [[.85, .92, 1], .2, K.snow]); smoke.push(put([x, y + .30, -.05])); }
  };
  homes.forEach(house); {
    const put = set(CHURCH[0], CHURCH[1], 1.1), wall = [[.52, .46, .42], .1, K.plain]; m.brick(.34, .25, 0, .46, .25, .26, wall); { const w0 = m.move; m.move = p => w0([p[0] + .34, p[1], p[2]]); for (const z of [.26, -.26]) m.tri([-.46, .5, z], [.46, .5, z], [0, .90, z], wall); roof(.92, .5, .42, .26); m.move = w0; } m.brick(-.30, .52, .06, .17, .54, .17, wall);
    { const w0 = m.move; m.move = p => w0([p[0] - .30, p[1], p[2] + .06]); m.lathe(v => [.235 * (1 - v) + .002, 1.05 + v * .78], (u, v) => [mixed([.80, .88, 1], [.34, .42, .56], .35 * Math.sin(v * 9) ** 2), .3, K.snow], 4, 8); m.move = w0; } m.brick(-.30, 1.90, .06, .010, .085, .010, [GOLD, .8, K.metal]); m.brick(-.30, 1.925, .06, .042, .010, .010, [GOLD, .8, K.metal]);
    pane(-.30, .80, .245, .13, .20, .8); pane(-.30, .34, .245, .11, .22, .4); for (const x of [.10, .34, .58]) pane(x, .25, .275, .10, .22, .6); shines.push({ at: put([-.30, .80, .30]), k: 1.1, big: .42 }, { at: put([.34, .25, .32]), k: .9, big: .50 });
  }
  m.home(); const light = [...homes.map(([a, d]) => [Math.sin(a) * (d - .55), -Math.cos(a) * (d - .55)]), [Math.sin(CHURCH[0]) * 6.4 - .1, -Math.cos(CHURCH[0]) * 6.4]];
  m.sheet(84, 22, (u, v) => { const a = u * TAU, d = .01 + 9.4 * v ** .8, x = Math.sin(a) * d, z = -Math.cos(a) * d; return [x, rolls(x, z), z]; }, (u, v, p) => { const warm = light.reduce((s, [x, z]) => s + Math.exp(-((p[0] - x) ** 2 + (p[2] - z) ** 2) * 3.2), 0); return [mixed([.50, .60, .82], [1, .72, .44], clamp(warm * .55)), .1, K.snow]; });
  // the forest stands all round, thinner where the houses are
  for (let i = 0, made = 0; i < 900 && made < 96; i++) {
    const a = (r() - .5) * TAU, d = 6.2 + r() * 2.8, x = Math.sin(a) * d, z = -Math.cos(a) * d; if (places.some(([X, Z, k]) => Math.hypot(X - x, Z - z) < k * .75 + .10 || Math.abs(Math.atan2(X, -Z) - a) * d < k * .55 && Math.hypot(X, Z) > d)) continue; if (Math.abs(a) < .20 && d < 7.6) continue; places.push([x, z, .36]); made++;
    const h = (.95 + r() * 1.25) * (d > 7.8 ? 1.15 : 1), w = h * (.23 + r() * .05), dark = mixed([.030, .105, .090], [.050, .135, .100], r()), seed = r() * 99; m.at(x, rolls(x, z) - .05, z, r() * TAU);
    for (let k = 0; k < 4; k++) { const y0 = h * (.10 + k * .20), y1 = y0 + h * .34, q = w * (1 - k * .21); m.sheet(12, 2, (u, v) => { const t = u * TAU, j = 1 + .15 * Math.sin(t * 6 + seed + k * 2) * v, f = q * v * j; return [Math.cos(t) * f, y1 + (y0 - y1) * v - .05 * h * v * v * (j - .9), Math.sin(t) * f]; }, (u, v) => [mul(dark, .75 + .6 * v), .05, K.pine, v]); }
  }
  return { mesh: m.done(), shines, smoke };
}

/** Father Christmas is made of parts, so the reindeer can run: sleigh with its rider, one reindeer, one leg. He travels towards +x. */
export function sleigh() {
  const m = new Mesh(.8), red = [[.80, .05, .08], .8, K.plain], coat = [[.86, .07, .10], .12, K.plain], white = [[.95, .95, .94], .08, K.plain], gold = [GOLD, .9, K.metal], skin = [[.93, .66, .50], .2, K.plain];
  const hull = v => { const t = clamp(v); return [-.62 + 1.16 * t, .20 - .46 * Math.sin(Math.min(1, t * 1.55) * 1.571) + .40 * Math.max(0, t - .72) / .28 * Math.max(0, t - .72) / .28]; }, rim = v => { const t = clamp(v); return [-.70 + 1.28 * t, .34 - .24 * Math.sin(Math.min(1, t * 1.5) * 1.571) + .22 * Math.max(0, t - .7) / .3]; };
  for (const g of [-1, 1]) { m.sheet(6, 22, (u, v) => { const a = hull(v), b = rim(v); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, g * (.17 + .05 * Math.sin(u * 1.6))]; }, red); m.tube(v => [...rim(v), g * .225], .018, gold, { nu: 7, nv: 26 }); m.tube(v => { const t = clamp(v); return t < .78 ? [-.66 + 1.34 * t / .78, -.40, g * .20] : [.68 + .15 * Math.sin((t - .78) / .22 * 3.4), -.40 + .17 * (1 - Math.cos((t - .78) / .22 * 3.4)), g * .20]; }, .020, gold, { nu: 7, nv: 34 }); for (const x of [-.36, .02, .34]) m.tube(v => [x + .02 * v, -.40 + .17 * v, g * .20], .014, gold, { nu: 6, nv: 6 }); m.tube(v => [-.40 + .66 * v, -.08 + .035 * Math.sin(v * 25), g * .226], .009, gold, { nu: 5, nv: 40 }); }
  m.sheet(8, 22, (u, v) => { const a = hull(v); return [a[0], a[1], (u * 2 - 1) * .17]; }, red); m.sheet(4, 6, (u, v) => [-.66 + .06 * v, .30 - .24 * v, (u * 2 - 1) * .2], red); m.round(-.34, .24, 0, .27, .29, .20, [[.50, .31, .15], .1, K.needles], 22); m.round(-.30, .52, 0, .09, .07, .08, [[.50, .31, .15], .1, K.needles], 12); m.tube(v => [-.37 + .14 * v, .465], .022, gold, { nu: 6, nv: 8 });
  m.at(-.58, .44, .02, .5, .20); make.gift(m, COLOR.green, COLOR.red, K.lines); m.at(-.12, .43, -.06, .9, .17); make.gift(m, COLOR.blue, COLOR.white, K.flakes); m.home();
  m.round(.14, .16, 0, .19, .22, .17, coat, 22); m.lathe(v => [.19 * Math.sin(1.2 + v * .7), .10 + .055 * v], [[.10, .07, .06], .6, K.plain], 22, 3); m.home(); m.at(.14, 0, 0); m.lathe(v => [.195, .085 + .055 * v], [[.09, .06, .05], .6, K.plain], 24, 2); m.home(); m.box(.335, .112, 0, .012, .032, .040, .006, gold);
  for (const g of [-1, 1]) { m.limb(.17, .27, .40, .20, .062, .062, coat); m.at(0, 0, g * .12); m.limb(.17, .27, .41, .19, .058, .058, coat); m.round(.425, .186, 0, .050, .050, .045, white, 10); m.round(.468, .180, 0, .042, .038, .038, [[.07, .20, .10], .3, K.plain], 10); m.home(); }
  m.round(.17, .47, 0, .108, .112, .100, skin, 18); m.round(.235, .400, 0, .100, .118, .108, white, 18); m.round(.285, .475, 0, .026, .024, .024, [[.95, .42, .36], .5, K.plain], 8); for (const g of [-1, 1]) { m.round(.255, .505, g * .042, .014, .018, .012, [[.05, .03, .03], 1, K.plain], 8); m.round(.262, .445, g * .035, .045, .018, .034, white, 8); }
  m.tube(v => { const t = clamp(v); return [.165 - .24 * t ** 1.3, .545 + .20 * t - .19 * t * t]; }, v => .108 * (1 - v) ** .8 + .012, coat, { nu: 16, nv: 16, ends: false }); m.at(.168, 0, 0); m.lathe(v => [.100 + .030 * Math.cos(v * TAU), .548 + .030 * Math.sin(v * TAU)], white, 20, 8); m.home(); m.round(-.085, .555, 0, .040, .040, .040, white, 10); return m.done();
}
export function reindeer() {
  const m = new Mesh(.75), fur = [[.52, .29, .14], .12, K.plain], pale = [[.84, .64, .44], .1, K.plain], horn = [[.80, .58, .30], .3, K.plain]; m.round(0, 0, 0, .215, .098, .088, fur, 20); m.round(.11, .012, 0, .10, .098, .082, fur, 16); m.round(-.14, .008, 0, .095, .092, .080, fur, 16); m.limb(.145, .045, .245, .215, .054, .046, fur); m.round(.305, .245, 0, .085, .047, .045, fur, 16); m.round(.370, .232, 0, .040, .034, .034, pale, 12); m.round(-.235, .055, 0, .040, .028, .026, pale, 10); m.round(.02, -.065, 0, .14, .040, .058, pale, 14);
  for (const g of [-1, 1]) { m.round(.330, .268, g * .036, .010, .012, .008, [[.04, .02, .02], 1, K.plain], 8); m.round(.232, .292, g * .048, .036, .016, .012, fur, 8); const put = m.move; m.move = p => put([p[0], p[1], p[2] + g * .030]); m.tube(v => [.258 - .075 * Math.sin(v * 2.6), .285 + .235 * v, 0].map((q, i) => i === 2 ? g * .085 * v : q), v => .0125 - .005 * v, horn, { nu: 6, nv: 12 }); for (const [a, dx, dy] of [[.40, .075, .055], [.72, .070, .060]]) m.tube(v => [.258 - .075 * Math.sin(a * 2.6) + dx * v, .285 + .235 * a + dy * v, g * .085 * a], .008, horn, { nu: 5, nv: 6 }); m.move = put; }
  m.tube(v => [.130 + .012 * Math.sin(v * 3), .10 - .19 * v, .083 * Math.sin(v * 3.14159)], .013, [[.80, .06, .09], .4, K.plain], { nu: 5, nv: 10 }); m.tube(v => [.130 + .012 * Math.sin(v * 3), .10 - .19 * v, -.083 * Math.sin(v * 3.14159)], .013, [[.80, .06, .09], .4, K.plain], { nu: 5, nv: 10 }); m.round(.135, -.095, 0, .024, .024, .024, [GOLD, .9, K.metal], 10); return m.done();
}
/** The reins from one reindeer back to what follows it. */
export function rein() { const m = new Mesh(.7); for (const g of [-1, 1]) m.tube(v => [.13 - .88 * v, .035 - .05 * Math.sin(v * 3.14159), g * .092], .0075, [GOLD, .8, K.metal], { nu: 5, nv: 12, ends: false }); return m.done(); }
export function leg() { const m = new Mesh(.7), fur = [[.46, .25, .12], .1, K.plain]; m.limb(0, 0, .035, -.105, .030, .026, fur); m.limb(.035, -.105, -.005, -.205, .017, .016, fur); m.round(0, -.222, 0, .022, .020, .018, [[.10, .06, .04], .4, K.plain], 8); return m.done(); }

/** The night express: an engine and its coaches, all lamps lit. They run towards +x. */
export function engine() {
  const m = new Mesh(.8), green = [[.05, .30, .16], .8, K.plain], red = [[.74, .06, .09], .7, K.plain], black = [[.07, .07, .09], .7, K.plain], gold = [GOLD, .9, K.metal], along = (x0, x1, y, r, paint) => m.tube(v => [x0 + (x1 - x0) * v, y], r, paint, { nu: 18, nv: 10 });
  along(-.10, .36, .05, .125, green); along(.33, .44, .05, .128, black); for (const x of [.02, .17, .31]) m.tube(v => [x, .05 + .128 * Math.cos(v * TAU), .128 * Math.sin(v * TAU)], .010, gold, { nu: 5, nv: 24, ends: false }); m.at(.36, .16, 0); m.lathe(v => [.036 + .034 * v * v, .15 * v], black, 16, 6); m.lathe(v => [.070 + .008 * Math.cos(v * TAU), .15 + .008 * Math.sin(v * TAU)], gold, 16, 6); m.home(); m.round(.14, .17, 0, .052, .060, .052, gold, 14); m.round(.448, .08, 0, .020, .042, .042, [[1, .92, .70], 0, K.lamp], 12);
  m.box(-.21, .10, 0, .125, .175, .135, .012, red); m.box(-.21, .295, 0, .155, .022, .165, .016, [[.86, .92, 1], .2, K.snow]); for (const g of [-1, 1]) { m.quad([-.29, .10, g * .138], [-.13, .10, g * .138], [-.13, .22, g * .138], [-.29, .22, g * .138], [mul(WARM, 1.1), 0, K.lamp]); for (const [x, r] of [[-.24, .078], [-.06, .078], [.12, .078], [.30, .052], [.41, .052]]) { m.round(x, r - .20, g * .125, r, r, .018, red, 14); m.round(x, r - .20, g * .143, r * .38, r * .38, .010, gold, 8); } m.brick(-.06, -.122, g * .150, .20, .010, .006, gold); }
  m.box(.02, -.085, 0, .42, .030, .105, .012, black); m.tri([.44, -.05, 0], [.56, -.19, .02], [.44, -.19, .13], gold); m.tri([.44, -.05, 0], [.56, -.19, -.02], [.44, -.19, -.13], gold); return m.done();
}
export function coach(col = [.74, .06, .09]) {
  const m = new Mesh(.8), paint = [col, .7, K.plain], gold = [GOLD, .9, K.metal]; m.box(0, .06, 0, .33, .165, .135, .020, paint); m.box(0, .240, 0, .355, .034, .160, .030, [[.86, .92, 1], .2, K.snow]); m.box(0, -.110, 0, .34, .024, .110, .010, [[.07, .07, .09], .5, K.plain]);
  for (const g of [-1, 1]) { for (let i = 0; i < 5; i++) { const x = -.252 + i * .126; m.quad([x - .044, .055, g * .1375], [x + .044, .055, g * .1375], [x + .044, .165, g * .1375], [x - .044, .165, g * .1375], [mul(WARM, 1.05 + .15 * (i % 2)), 0, K.lamp]); } m.brick(0, .012, g * .137, .326, .008, .003, gold); m.brick(0, .195, g * .137, .326, .006, .003, gold); for (const x of [-.22, -.09, .09, .22]) { m.round(x, -.145, g * .115, .052, .052, .016, [[.16, .16, .19], .6, K.plain], 12); m.round(x, -.145, g * .130, .020, .020, .009, gold, 7); } } m.brick(-.37, -.09, 0, .05, .010, .012, gold); return m.done();
}
/** A paper lantern lit from inside, about one unit tall. */
export function lantern() { const m = new Mesh(.8); m.lathe(v => { const t = clamp(v); return [t < .10 ? .27 * t / .10 : .27 + .075 * Math.sin((t - .10) * 2.2) - .06 * Math.max(0, t - .7), .46 - .84 * Math.max(0, t - .06)]; }, (u, v) => [mixed([.62, .16, .05], [1, .74, .32], clamp(v * 1.25 - .1) ** 1.4), 0, K.lamp], 20, 14); return m.done(); }

export const SOLID_VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 c; layout(location=3) in vec3 m;
uniform vec4 cam, view, at, pose; uniform vec2 size; out vec3 N, P, O, On, C, M, W; flat out float sort; out float D;                                 // the same camera as for the points of light. pose: sideways turn sin/cos, tilt sin/cos
vec3 eye(vec3 q){ float X = q.x*cam.y + q.z*cam.x, Z = q.z*cam.y - q.x*cam.x; return vec3(X, q.y*cam.w - Z*cam.z, Z*cam.w + q.y*cam.z); }
vec3 put(vec3 q){ q.xy = mat2(pose.w, pose.z, -pose.z, pose.w)*q.xy; q.xz = mat2(pose.y, pose.x, -pose.x, pose.y)*q.xz; return q; }
void main(){ W = put(p)*at.w + at.xyz; vec3 e = eye(W); N = eye(put(n)); O = p; On = n; C = c; M = m; sort = m.y; P = e; D = e.z; float near = max(1., view.w - D); vec2 s = view.xy + e.xy*view.z*view.w/near; gl_Position = vec4(s/size*2. - 1., near/12. - 1., 1.); }`;
// only how far away it is; it must leave out the same dots as the one below
export const BARE_FS = `#version 300 es
precision highp float; in vec3 O; in float D; uniform vec2 clip; void main(){ if (O.y < clip.x || O.y > clip.y) discard; if (D > 3.6 && (D - 3.6) > fract(52.9829*fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))))) discard; }`;
export const SOLID_FS = `#version 300 es
precision highp float; in vec3 N, P, O, On, C, M, W; flat in float sort; in float D; uniform vec4 mood, hearth; uniform vec2 clip; out vec4 o;            // mood: light, how solid, time, haze  hearth: where the lit tree stands and how bright it is
float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719)))*43758.5453); }
float grain(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); vec2 e = vec2(0., 1.); return mix(mix(mix(h3(i), h3(i + e.yxx), f.x), mix(h3(i + e.xyx), h3(i + e.yyx), f.x), f.y), mix(mix(h3(i + e.xxy), h3(i + e.yxy), f.x), mix(h3(i + e.xyy), h3(i + e.yyy), f.x), f.y), f.z); }
float flake(vec2 k){ float r = length(k), a = abs(mod(atan(k.y, k.x) + .5236, 1.0472) - .5236), x = r*cos(a), y = r*sin(a); return 1. - smoothstep(.022, .055, min(max(y, x - .40), max(abs(y - (x - .20)*.9)*.75, max(x - .34, .19 - x)))); }
void main(){
  if (O.y < clip.x || O.y > clip.y) discard; if (D > 3.6 && (D - 3.6) > fract(52.9829*fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))))) discard;
  vec3 n = normalize(N), g = cross(dFdx(P), dFdy(P)), c = C; if (g.z < 0.) g = -g; if (dot(n, g) < 0.) n = -n; n.z = max(n.z, 0.); n = normalize(n); c = mix(vec3(dot(c, vec3(.30, .59, .11))), c, .74);
  int kind = int(sort + .5); float shine = M.x, time = mood.z, paint = 0., extra = 0.; vec3 l = normalize(vec3(-.52, .60, .60)), R = reflect(vec3(0., 0., -1.), n), ink = vec3(1., .80, .42);
  if (kind == 2) { o = vec4(min(vec3(1.), c*mood.x), 1.)*mood.y; return; }
  float lit = max(0., dot(n, l)), hit = max(0., dot(R, l)), edge = 1. - n.z, snow = smoothstep(-.10, -.80, R.y), sky = smoothstep(.45, .98, R.y);
  if (kind >= 10 && kind < 16) {                                                                    // thin coloured glass: dark in the middle, with a window, the snow below and the sky above mirrored in it
    vec3 q = normalize(O); float lon = atan(q.z, q.x), wide = sqrt(max(0., 1. - q.y*q.y));
    if (kind == 11) { float z = abs(fract(lon*1.90986) - .5)*.44 - .11; paint = max(1. - smoothstep(.028, .044, abs(q.y - z)), 1. - smoothstep(.014, .026, abs(abs(q.y) - .27))); }
    else if (kind == 12) { vec2 k = vec2(lon*1.27324, q.y*2.3 + .5); k.x += mod(floor(k.y), 2.)*.5; vec2 e = fract(k) - .5; e.x *= 1.75*wide; ink = vec3(.95, .97, 1.); paint = flake(e*1.05)*step(.35, wide); }
    else if (kind == 13) paint = smoothstep(.55, .70, sin(lon*5. + q.y*4.2));
    else if (kind == 14) { ink = vec3(.94, .97, 1.); paint = smoothstep(.30, .42, q.y + .34*grain(q*5.) - .10); extra = paint*.5*step(.90, h3(floor(q*38.)))*pow(max(0., sin(time*1.7 + h3(floor(q*38.) + 3.)*40.)), 6.); }
    else if (kind == 15) { float s = h3(floor(q*42.)); c *= .72 + .5*s; extra = step(.72, s)*pow(max(0., sin(time*1.3 + s*170. + dot(n.xy, vec2(9., 7.)))), 10.)*.9; }
    c = mix(c, ink, paint); float rim = pow(edge, 2.4); vec2 w = (n.xy - vec2(-.36, .44))*mat2(.86, .5, -.5, .86);
    vec3 v = c*(.15 + .72*lit + .14*pow(hit, 6.)) + (c*.8 + .08)*rim*.30 + (c*.45 + vec3(.24, .28, .36))*snow*.18 + vec3(.24, .28, .36)*sky*.12 + c*pow(max(0., dot(n, normalize(vec3(.56, -.52, .46)))), 7.)*.18 + ink*paint*(.10 + .34*lit);
    v += c*vec3(1., .66, .36)*hearth.w*.20*(1. - n.z*.5) + vec3(1., .97, .92)*((pow(hit, 26.)*.30 + smoothstep(.17, .11, max(abs(w.x)*1.5, abs(w.y)))*.06)*(1. - paint*.7) + extra*.35); o = vec4(v*mood.x, 1.)*mood.y; return; }
  vec3 a = abs(On); vec2 f = a.y > .7 ? O.xz : a.x > .7 ? O.zy : O.xy;
  if (kind == 3) c = mix(vec3(.96, .94, .90), c, smoothstep(-.42, -.18, sin(M.z)));
  else if (kind == 4) { float s = h3(floor(O*44.) + floor(On*3.)); extra = step(.70, s)*pow(max(0., sin(time*1.5 + s*190.)), 8.)*.8; }
  else if (kind == 5) { vec2 k = f*6.2; k.x += mod(floor(k.y), 2.)*.5; paint = 1. - smoothstep(.13, .18, length(fract(k) - .5)); c = mix(c, ink, paint); }
  else if (kind == 6) { vec2 k = f*4.2; k.x += mod(floor(k.y), 2.)*.5; paint = flake(fract(k) - .5); c = mix(c, vec3(.94, .97, 1.), paint); }
  else if (kind == 7) { paint = smoothstep(.25, .45, sin((f.x + f.y)*30.)); c = mix(c, vec3(.93, .92, .86), paint*.85); }
  else if (kind == 9) c *= .5 + 1.1*grain(O*vec3(9., 14., 9.));
  else if (kind == 16) { float g1 = grain(O*vec3(5., 8., 5.)), g2 = grain(O*vec3(17., 26., 17.)); c = mix(c*(.7 + .7*g2), vec3(.74, .84, 1.), smoothstep(.50, .66, g1*.55 + g2*.22 + .52 - abs(M.z - .66)*1.15)); }
  float metal = kind == 1 ? 1. : kind == 4 ? .75 : 0., soft = .5 + .5*dot(n, l), rim = edge*edge*edge;
  vec3 matt = c*(.09 + .66*lit + .20*soft*soft) + c*vec3(.34, .40, .56)*max(0., -n.y)*.34 + vec3(.24, .32, .52)*rim*.22;             // a lamp from the upper left, the snow from below, the night on the edges
  vec3 bright = c*(.14 + .42*lit*lit + .95*pow(hit, 5.) + .60*snow + .34*sky + .38*rim + .30*pow(max(0., dot(n, normalize(vec3(.6, -.3, .5)))), 5.)); vec3 v = mix(matt, bright, metal);
  v += vec3(1., .96, .88)*(pow(hit, mix(12., 80., shine))*shine*mix(.16, .42, metal) + extra*.35) + mix(vec3(.20, .23, .30), c*.2, metal)*snow*shine*.22;
  if (kind == 8) { v = c*(.20 + .50*soft*soft + .34*lit) ; float s = h3(floor(W*34.)); v += vec3(.9, .95, 1.)*step(.985, s)*pow(max(0., sin(time*(.6 + s) + s*900.)), 12.)*.55; }
  vec2 to = W.xz - hearth.xy; v += c*vec3(1., .62, .34)*hearth.w*(kind == 8 ? .85*exp(-dot(to, to)*.34) : .22*exp(-dot(to, to)*.12));
  float far = clamp((-D - 3.4)/7.6, 0., 1.); v = mix(v, vec3(.088, .108, .142), far*mood.w); o = vec4(v*mood.x, 1.)*mood.y; }`;
