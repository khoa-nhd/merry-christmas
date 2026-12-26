/** Everything behind the snow is made of points of light. Each point is 9 numbers: x y z, r g b, size, phase (for twinkling), order (when it appears, 0 to 1).
 *  Things to hang are about one unit across and centred; the tree stands on 0 and is TREE.h tall. */
export const STRIDE = 9, TREE = { h: 4, r: 1.42, low: .42 };
const TAU = Math.PI * 2, GOLDEN = Math.PI * (3 - Math.sqrt(5));
export function random(seed) { let s = (seed * 7919 + 13) % 2147483647 || 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }
class Cloud {
  constructor(seed) { this.v = []; this.r = random(seed); }
  add(x, y, z, c, size, order = this.r()) { this.v.push(x, y, z, c[0], c[1], c[2], size, this.r(), Math.max(0, Math.min(1, order))); }
  done() { return new Float32Array(this.v); }
}
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const COLOR = { red: [1, .16, .2], gold: [1, .72, .28], blue: [.3, .6, 1], silver: [.78, .86, 1], green: [.2, .85, .45], pink: [1, .42, .62], white: [1, .97, .9], brown: [.78, .42, .2] };

/** How far the branches reach at a height (0 foot, 1 tip): layered, each skirt wide at its bottom. */
export function reach(t, h = TREE) { const n = 7, u = Math.min(.9999, Math.max(0, t)) * n, layer = u - Math.floor(u); return h.r * (1 - t) ** .86 * (1.10 - .36 * layer) + .02; }

export function tree(seed = 1) {
  const c = new Cloud(seed), r = c.r, H = TREE.h - TREE.low;
  for (let i = 0; i < 260; i++) { const a = r() * TAU, y = r() * (TREE.low + .5), q = .11 * (1.1 - y * .3); c.add(Math.cos(a) * q, y, Math.sin(a) * q, mul([.55, .3, .16], .35 + r() * .35), .035, y / TREE.h); }
  const branches = 34;                                                           // needles follow real branches, so the outline is feathery and not a cone
  for (let L = 0; L < 26; L++) {
    const t = L / 26, y0 = TREE.low + t * H, n = Math.max(5, Math.round(branches * (1 - t * .82))), far = reach(t) * (1 + (r() - .5) * .06);
    for (let b = 0; b < n; b++) {
      const a = b / n * TAU + L * GOLDEN + (r() - .5) * .16, len = far * (.84 + r() * .22), droop = .26 * len, m = Math.max(3, Math.round(len * 13));
      for (let k = 0; k < m; k++) {
        const u = (k + r() * .8) / m, q = len * (.12 + .88 * u), spread = .055 * (1.2 - u * .7), tip = u ** 3;
        const g = [.05 + .16 * tip, .30 + .34 * tip + r() * .10, .15 + .22 * tip];
        c.add(Math.cos(a) * q + (r() - .5) * spread, y0 - droop * u * u + .05 + (r() - .5) * spread, Math.sin(a) * q + (r() - .5) * spread, mul(g, .72 + .68 * u), .028 + .016 * r(), y0 / TREE.h + (r() - .5) * .05);
      }
    }
  }
  for (let i = 0; i < 90; i++) { const u = i / 90; c.add((r() - .5) * .05, TREE.h - .34 + u * .36, (r() - .5) * .05, mul([.2, .7, .4], .7), .03, .97 + u * .03); }
  for (let i = 0; i < 520; i++) { const a = r() * TAU, q = Math.sqrt(r()) * 1.5, y = .10 * Math.max(0, 1 - q / 1.5) + r() * .03; c.add(Math.cos(a) * q, y, Math.sin(a) * q * .8, mul([.72, .8, .95], .22 + .3 * r()), .03, r() * .2); }   // the little heap of snow it stands in
  return c.done();
}
/** A point on the tree's surface. */
export function onTree(t, a, out = 1.0) { const q = reach(t) * out; return { x: Math.cos(a) * q, y: TREE.low + t * (TREE.h - TREE.low) - .2 * q, z: Math.sin(a) * q }; }

export function garland(seed = 2) {
  const c = new Cloud(seed), r = c.r, N = 1250, turns = 6.5;
  for (let i = 0; i < N; i++) { const u = i / N, t = .02 + u * .9, a = u * turns * TAU, p = onTree(t, a, .99), sag = Math.abs(Math.sin(a * 3)) * .06, bead = i % 13 === 0;
    c.add(p.x + (r() - .5) * .035, p.y - sag + (r() - .5) * .035, p.z + (r() - .5) * .035, mul(bead ? [1, .86, .55] : COLOR.gold, bead ? 1 : .5 + r() * .3), bead ? .075 : .032, u); }
  return c.done();
}
/** Bulbs, dark until the lights are on. */
export function lights(seed = 3) {
  const c = new Cloud(seed), r = c.r, cols = [COLOR.red, COLOR.gold, COLOR.blue, COLOR.green, COLOR.pink], N = 130;
  for (let i = 0; i < N; i++) { const t = .03 + (i / N) ** 1.25 * .88, p = onTree(t, i * GOLDEN, .97 + r() * .05), k = cols[i % 5]; c.add(p.x, p.y, p.z, mul(k, .55), .24, t); c.add(p.x, p.y, p.z, [k[0] * .5 + .5, k[1] * .5 + .5, k[2] * .5 + .5], .075, t); }
  return c.done();
}

/** The bright end of the string of lights a winding hand holds: a soft gold halo, a white heart, a few glints round it. */
export function head(seed = 4) {
  const c = new Cloud(seed), r = c.r; c.add(0, 0, 0, mul(COLOR.gold, .5), .8); c.add(0, 0, 0, [1, .86, .55], .34); c.add(0, 0, 0, COLOR.white, .17);
  for (let i = 0; i < 16; i++) { const a = r() * TAU, d = .08 + r() * .14; c.add(Math.cos(a) * d, (r() - .5) * .2, Math.sin(a) * d, r() < .5 ? COLOR.white : COLOR.gold, .035 + r() * .03); }
  return c.done();
}

const sphere = (i, n) => { const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * GOLDEN; return [Math.cos(a) * q, y, Math.sin(a) * q]; };
const inStar = (x, y, R = 1, q = .42) => { let a = Math.atan2(x, y); const s = TAU / 5; a = Math.abs(((a % s) + s) % s - s / 2); const px = Math.hypot(x, y) * Math.sin(s / 2 - a), py = Math.hypot(x, y) * Math.cos(s / 2 - a), ax = 0, ay = R, bx = R * q * Math.sin(s / 2), by = R * q * Math.cos(s / 2); return (bx - ax) * (py - ay) - (by - ay) * (px - ax) <= 0; };
const make = {
  ball(c, col) { for (let i = 0; i < 230; i++) { const p = sphere(i, 230), hi = Math.max(0, p[0] * -.4 + p[1] * .65 + p[2] * .6); c.add(p[0] * .46, p[1] * .46, p[2] * .46, mul(col, .30 + .55 * hi ** 2), .085); } for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; c.add(Math.cos(a) * .09, .5 + (i % 3) * .035, Math.sin(a) * .09, mul(COLOR.gold, .7), .06); } c.add(-.16, .24, .36, [1, 1, 1], .16); },
  candy(c) { for (let i = 0; i < 260; i++) { const u = i / 260, hook = u > .62, v = (u - .62) / .38, cx = hook ? .2 - Math.cos(v * Math.PI) * .2 : 0, cy = hook ? .3 + Math.sin(v * Math.PI) * .22 : -.55 + u / .62 * .85, a = i * GOLDEN, w = .075, stripe = Math.sin(u * 46 + a) > 0; c.add(cx - .16 + Math.cos(a) * w, cy, Math.sin(a) * w, mul(stripe ? COLOR.red : COLOR.white, stripe ? .7 : .5), .07); } },
  bell(c) { for (let i = 0; i < 280; i++) { const u = (i + .5) / 280, a = i * GOLDEN, y = .42 - u * .8, q = .13 + .20 * u ** .6 + .16 * Math.max(0, u - .72) / .28; c.add(Math.cos(a) * q, y, Math.sin(a) * q, mul(COLOR.gold, .32 + .4 * Math.max(0, Math.sin(a + .8))), .075); } for (let i = 0; i < 24; i++) { const p = sphere(i, 24); c.add(p[0] * .08, -.44 + p[1] * .08, p[2] * .08, mul(COLOR.gold, .9), .06); } for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; c.add(Math.cos(a) * .07, .48 + Math.sin(a) * .07, 0, mul(COLOR.red, .9), .06); } },
  flake(c) { for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, dir = (u, v) => [Math.cos(a) * u - Math.sin(a) * v, Math.sin(a) * u + Math.cos(a) * v]; for (let i = 0; i < 16; i++) { const [x, y] = dir(i / 16 * .52, 0); c.add(x, y, (c.r() - .5) * .03, mul(COLOR.silver, .75), .06); } for (const s of [-1, 1]) for (const at of [.22, .36]) for (let i = 1; i < 6; i++) { const [x, y] = dir(at + i * .022, s * i * .027); c.add(x, y, (c.r() - .5) * .03, mul(COLOR.silver, .65), .05); } } },
  ginger(c) { const put = (x, y, q, n) => { for (let i = 0; i < n; i++) { const a = c.r() * TAU, d = Math.sqrt(c.r()) * q; c.add(x + Math.cos(a) * d, y + Math.sin(a) * d, (c.r() - .5) * .14, mul(COLOR.brown, .32 + .25 * (d / q)), .065); } }; put(0, .32, .17, 70); put(0, 0, .17, 60); put(0, -.12, .15, 50); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { put(s * (.12 + i * .075), .08 + i * .02, .08, 16); put(s * (.07 + i * .035), -.22 - i * .07, .085, 16); } for (const [x, y] of [[-.06, .36], [.06, .36], [0, .04], [0, -.08]]) c.add(x, y, .1, COLOR.white, .085); for (let i = 0; i < 7; i++) { const a = -2.5 + i * .31; c.add(Math.cos(a) * .09, .34 + Math.sin(a) * .09, .1, COLOR.white, .05); } },
  gift(c, col, rib) { const box = (n, f) => { for (let i = 0; i < n; i++) { const e = i % 6, u = c.r() - .5, v = c.r() - .5, s = e % 2 ? .5 : -.5, p = e < 2 ? [s, u, v] : e < 4 ? [u, s, v] : [u, v, s]; f(p); } }; box(420, ([x, y, z]) => { const edge = [x, y, z].filter(q => Math.abs(q) > .44).length > 1, band = Math.abs(x) < .075 || Math.abs(z) < .075 && Math.abs(y) > .49 || Math.abs(z) < .075 && Math.abs(x) > .49; c.add(x * .86, y * .72, z * .86, mul(band ? rib : col, band ? .75 : edge ? .7 : .3), .07); }); for (const s of [-1, 1]) for (let i = 0; i < 34; i++) { const a = i / 34 * TAU, q = .17 * Math.sin(a / 2) ** .5; c.add(s * (.02 + q * (1 - Math.cos(a)) * .55), .38 + Math.sin(a) * q * .55 + .05, (c.r() - .5) * .05, mul(rib, .9), .06); } },
  star(c) { for (let n = 0; n < 420;) { const x = c.r() * 2 - 1, y = c.r() * 2 - 1; if (!inStar(x, y)) continue; n++; const d = Math.hypot(x, y); c.add(x * .55, y * .55, (c.r() - .5) * .26 * (1 - d), mul(COLOR.gold, .45 + .3 * (1 - d)), .06); } c.add(0, 0, 0, [1, .85, .5], .75); c.add(0, 0, 0, [1, .95, .8], .3); },
};
/** What a hand can hold. `size` is in world units, `glow` tints the snow, `sound` is what it is made of. */
export const THINGS = [
  { kind: 'ball', col: 'red' }, { kind: 'candy' }, { kind: 'ball', col: 'gold' }, { kind: 'bell' }, { kind: 'ball', col: 'blue' }, { kind: 'ginger' }, { kind: 'flake' }, { kind: 'ball', col: 'green' }, { kind: 'ball', col: 'pink' }, { kind: 'ball', col: 'silver' },
  { kind: 'gift', col: 'red', rib: 'gold' }, { kind: 'gift', col: 'blue', rib: 'white' }, { kind: 'gift', col: 'green', rib: 'red' }, { kind: 'star' },
].map((t, i) => ({ ...t, id: i, size: { ball: .36, candy: .5, bell: .44, flake: .5, ginger: .5, gift: .62, star: .74 }[t.kind], glow: COLOR[t.col] || { candy: COLOR.red, bell: COLOR.gold, flake: COLOR.blue, ginger: COLOR.brown, star: COLOR.gold }[t.kind], sound: { ball: 'glass', flake: 'glass', candy: 'glass', bell: 'bell', star: 'bell', ginger: 'soft', gift: 'soft' }[t.kind] }));
export const HANG = THINGS.filter(t => t.kind !== 'gift' && t.kind !== 'star'), GIFTS = THINGS.filter(t => t.kind === 'gift'), STAR = THINGS.find(t => t.kind === 'star');
export function thing(t) { const c = new Cloud(40 + t.id); make[t.kind](c, COLOR[t.col], COLOR[t.rib]); return c.done(); }

/** Far away: a line of dim pines on low hills, and stars. */
export function forest(seed = 9) {
  const c = new Cloud(seed), r = c.r;
  for (let i = 0; i < 54; i++) { const a = i / 54 * TAU + (r() - .5) * .08, d = 7 + r() * 2.4, h = 1.2 + r() * 1.7, cx = Math.cos(a) * d, cz = Math.sin(a) * d, tone = .5 + r() * .5;
    for (let k = 0; k < 120; k++) { const t = r() ** 1.3, q = h * .3 * (1 - t) * (1.1 - .4 * ((t * 5) % 1)) * (.55 + .45 * r()), b = r() * TAU; c.add(cx + Math.cos(b) * q, t * h - .02, cz + Math.sin(b) * q, mul([.30, .62, .86], tone * (.6 + .5 * r())), .05); } }
  for (let i = 0; i < 2600; i++) { const a = r() * TAU, d = 1 + Math.sqrt(r()) * 8; c.add(Math.cos(a) * d, .03 + .10 * Math.sin(a * 5 + d) + r() * .03, Math.sin(a) * d, mul([.5, .6, .8], .16 + .34 * r()), .035); }
  return c.done();
}
/** Snow falling far away, among the trees. A column 7 tall that repeats. */
export function flurry(seed = 21) { const c = new Cloud(seed), r = c.r; for (let i = 0; i < 520; i++) { const a = r() * TAU, d = 1.5 + Math.sqrt(r()) * 6.5; c.add(Math.cos(a) * d, r() * 7, Math.sin(a) * d, mul([.8, .87, 1], .22 + .35 * r()), .028 + .03 * r()); } return c.done(); }
export function sky(seed = 11) {
  const c = new Cloud(seed), r = c.r;
  for (let i = 0; i < 420; i++) { const a = r() * TAU, d = 8.5, y = .8 + r() ** 1.2 * 6; c.add(Math.cos(a) * d, y, Math.sin(a) * d, mul([.75, .85, 1], .35 + 1.2 * r() ** 4), .035 + .05 * r() ** 3); }
  return c.done();
}
