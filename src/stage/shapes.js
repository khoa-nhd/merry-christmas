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
/** Kinds of point, added to the size: a light with rays, the moon. */
export const RAY = 20, MOON = 30;
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k], mixed = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const COLOR = { red: [1, .16, .2], gold: [1, .72, .28], blue: [.3, .6, 1], silver: [.78, .86, 1], green: [.2, .85, .45], pink: [1, .42, .62], white: [1, .97, .9], brown: [.78, .42, .2] };

/** How far the branches reach at a height (0 foot, 1 tip): layered, each skirt wide at its bottom. */
export function reach(t, h = TREE) { const n = 7, u = Math.min(.9999, Math.max(0, t)) * n, layer = u - Math.floor(u); return h.r * (1 - t) ** .86 * (1.10 - .36 * layer) + .02; }

export function tree(seed = 1) {
  const c = new Cloud(seed), r = c.r, H = TREE.h - TREE.low;
  const branches = 32;                                                           // needles stand on both sides of real branches, so the outline is feathery and not a cone
  for (let L = 0; L < 27; L++) {
    const n = Math.max(5, Math.round(branches * (1 - L / 27 * .82)));
    for (let b = 0; b < n; b++) {
      const t = Math.min(.985, Math.max(0, (L + (r() - .5) * 1.5) / 27)), y0 = TREE.low + t * H, a = b / n * TAU + L * GOLDEN + (r() - .5) * .22, len = reach(t) * (.80 + r() * .28), droop = (.20 + .10 * r()) * len, m = Math.max(4, Math.round(len * 15)), ca = Math.cos(a), sa = Math.sin(a), snowy = r() < .30, tone = .82 + r() * .36, cool = r();
      for (let k = 0; k < m; k++) {
        const u = (k + r() * .7) / m, q = len * (.10 + .90 * u), y = y0 - droop * u * u + .05 + .05 * u ** 4, long = .105 * (1.15 - .75 * u), g = [.07 + .20 * u ** 3, .26 + .30 * u ** 2, .10 + .09 * cool + .05 * u ** 3], order = y0 / TREE.h + (r() - .5) * .05;
        for (const side of [-1, 0, 1]) for (const v of side ? [.55, 1] : [.5]) { const w = side * long * v, on = q + Math.abs(w) * .75, sag = Math.abs(w) * .30; c.add(ca * on - sa * w, y - sag + (r() - .5) * .018, sa * on + ca * w, mul(g, tone * (.34 + 1.0 * u * u) * (side ? .72 + .4 * v : .7)), .020 + .010 * r() + .004 * u, order); }
        if (snowy && u > .45 && r() < .6) c.add(ca * q + (r() - .5) * .07, y + .035 + r() * .02, sa * q + (r() - .5) * .07, mul([.80, .90, 1], .26 + .34 * r()), .026 + .014 * r(), order);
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
  const c = new Cloud(seed), r = c.r, N = 1700, turns = 6.5;
  for (let i = 0; i < N; i++) { const u = i / N, t = .02 + u * .9, a = u * turns * TAU, p = onTree(t, a, 1.0), sag = Math.abs(Math.sin(a * 3)) * .07, bead = i % 17 === 0;
    c.add(p.x + (r() - .5) * .022, p.y - sag + (r() - .5) * .022, p.z + (r() - .5) * .022, mul(bead ? [1, .80, .42] : COLOR.gold, bead ? 1.1 : .42 + r() * .34), bead ? RAY + .20 : .026, u); }
  return c.done();
}
/** Bulbs, dark until the lights are on. */
export function lights(seed = 3) {
  const c = new Cloud(seed), r = c.r, cols = [COLOR.red, COLOR.gold, COLOR.blue, COLOR.green, COLOR.pink], N = 150;
  for (let i = 0; i < N; i++) { const t = .03 + (i / N) ** 1.25 * .88, p = onTree(t, i * GOLDEN, .97 + r() * .05), k = cols[i % 5]; c.add(p.x, p.y, p.z, mul(k, .42), .26, t); c.add(p.x, p.y, p.z, mul(k, 1.15), RAY + .30 + .12 * r(), t); }
  return c.done();
}

/** The bright end of the string of lights a winding hand holds: a soft gold halo, a white heart, a few glints round it. */
export function head(seed = 4) {
  const c = new Cloud(seed), r = c.r; c.add(0, 0, 0, mul(COLOR.gold, .5), .8); c.add(0, 0, 0, [1, .86, .55], RAY + .95); c.add(0, 0, 0, COLOR.white, .17);
  for (let i = 0; i < 16; i++) { const a = r() * TAU, d = .08 + r() * .14; c.add(Math.cos(a) * d, (r() - .5) * .2, Math.sin(a) * d, r() < .5 ? COLOR.white : COLOR.gold, .035 + r() * .03); }
  return c.done();
}

const sphere = (i, n) => { const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * GOLDEN; return [Math.cos(a) * q, y, Math.sin(a) * q]; };
const inStar = (x, y, R = 1, q = .42) => { let a = Math.atan2(x, y); const s = TAU / 5; a = Math.abs(((a % s) + s) % s - s / 2); const px = Math.hypot(x, y) * Math.sin(s / 2 - a), py = Math.hypot(x, y) * Math.cos(s / 2 - a), ax = 0, ay = R, bx = R * q * Math.sin(s / 2), by = R * q * Math.cos(s / 2); return (bx - ax) * (py - ay) - (by - ay) * (px - ax) <= 0; };
/** The light a thing gives of its own. The rest of it is solid (solid.js); only the ice flake is all light. */
const make = {
  ball(c) { c.add(-.17, .20, .42, [1, .96, .90], RAY + .20); },
  candy(c) { c.add(-.20, .22, .12, [1, .95, .92], RAY + .20); },
  bell(c) { c.add(-.17, .02, .34, [1, .88, .60], RAY + .34); c.add(.30, -.36, .30, [1, .84, .52], RAY + .20); },
  flake(c) {
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, dir = (u, v) => [Math.cos(a) * u - Math.sin(a) * v, Math.sin(a) * u + Math.cos(a) * v], put = (u, v, b, size) => { const [x, y] = dir(u, v); c.add(x, y, (c.r() - .5) * .02, mul([.72, .86, 1], b), size); };
      for (let i = 0; i < 34; i++) put(i / 34 * .54, 0, .85 - .3 * i / 34, .036); for (const [at, l] of [[.15, .10], [.26, .17], [.38, .12]]) for (const s of [-1, 1]) for (let i = 1; i < l * 72; i++) put(at + i * .0072, s * i * .0118, .62, .028); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) put(.10 + i * .002, s * i * .0066, .7, .026); put(.555, 0, .9, RAY + .17); }
    c.add(0, 0, 0, [.8, .92, 1], RAY + .30);
  },
  ginger(c) { c.add(0, .10, .13, [1, .7, .6], RAY + .12); },
  gift(c, col, rib) { c.add(-.05, .47, .16, mixed(rib, COLOR.white, .5), RAY + .26); c.add(-.42, .33, .44, COLOR.white, RAY + .16); },
  star(c) { c.add(0, 0, .30, mul(COLOR.gold, .42), 1.5); c.add(0, 0, .30, [1, .88, .58], RAY + 2.3); c.add(0, 0, .30, [1, .95, .8], .16); },
};
/** What a hand can hold. `size` is in world units, `glow` tints the snow, `sound` is what it is made of. */
export const THINGS = [
  { kind: 'ball', col: 'red' }, { kind: 'candy' }, { kind: 'ball', col: 'gold' }, { kind: 'bell' }, { kind: 'ball', col: 'blue' }, { kind: 'ginger' }, { kind: 'flake' }, { kind: 'ball', col: 'green' }, { kind: 'ball', col: 'pink' }, { kind: 'ball', col: 'silver' },
  { kind: 'gift', col: 'red', rib: 'gold' }, { kind: 'gift', col: 'blue', rib: 'white' }, { kind: 'gift', col: 'green', rib: 'red' }, { kind: 'star' },
].map((t, i) => ({ ...t, id: i, size: { ball: .36, candy: .5, bell: .44, flake: .5, ginger: .5, gift: .62, star: .74 }[t.kind], glow: COLOR[t.col] || { candy: COLOR.red, bell: COLOR.gold, flake: COLOR.blue, ginger: COLOR.brown, star: COLOR.gold }[t.kind], sound: { ball: 'glass', flake: 'glass', candy: 'glass', bell: 'bell', star: 'bell', ginger: 'soft', gift: 'soft' }[t.kind] }));
export const HANG = THINGS.filter(t => t.kind !== 'gift' && t.kind !== 'star'), GIFTS = THINGS.filter(t => t.kind === 'gift'), STAR = THINGS.find(t => t.kind === 'star');
export function thing(t) { const c = new Cloud(40 + t.id); make[t.kind](c, COLOR[t.col], COLOR[t.rib]); return c.done(); }

/** Snow falling far away, among the trees. A column 7 tall that repeats. */
export function flurry(seed = 21) { const c = new Cloud(seed), r = c.r; for (let i = 0; i < 520; i++) { const a = r() * TAU, d = 1.5 + Math.sqrt(r()) * 6.5; c.add(Math.cos(a) * d, r() * 7, Math.sin(a) * d, mul([.8, .87, 1], .22 + .35 * r()), .028 + .03 * r()); } return c.done(); }
export function sky(seed = 11) {
  const c = new Cloud(seed), r = c.r;
  for (let i = 0; i < 760; i++) { const a = r() * TAU, d = 8.5, y = .8 + r() ** 1.2 * 6.4, k = r(), warm = r(); c.add(Math.cos(a) * d, y, Math.sin(a) * d, mul(warm < .2 ? [1, .86, .7] : [.75, .85, 1], .28 + 1.1 * k ** 4), .030 + .04 * r() ** 3); }
  for (let i = 0; i < 46; i++) { const a = r() * TAU, y = 1.8 + r() * 5.2; c.add(Math.cos(a) * 8.5, y, Math.sin(a) * 8.5, mul(r() < .3 ? [1, .88, .74] : [.80, .90, 1], .35 + .65 * r()), RAY + .16 + .22 * r() ** 2); }
  return c.done();
}
export const moon = () => { const c = new Cloud(5); c.add(0, 0, 0, [.96, .95, .88], MOON + 1); return c.done(); };

/** The glow of the lamps in the far windows: places and sizes come from the land itself. */
export function windows(shines) { const c = new Cloud(31), r = c.r; for (const { at: [x, y, z], k, big } of shines) { c.add(x, y, z, mul([1, .60, .26], .26 * k), big * 1.5); c.add(x, y, z, mul([1, .74, .42], .55 * k), RAY + big * (.9 + .3 * r())); } return c.done(); }
/** The glow round a paper lantern, and that of a single small lamp. */
export function lantern() { const c = new Cloud(41); c.add(0, 0, 0, mul([1, .56, .20], .36), 2.1); c.add(0, -.14, .36, [1, .76, .40], RAY + .50); return c.done(); }
export function gleam(col) { const c = new Cloud(42); c.add(0, 0, .03, mul(col, .5), .52); c.add(0, 0, .03, col, RAY + .30); return c.done(); }
/** An ice crystal, each one different: it grows from the middle outwards, six arms alike. */
export function crystal(seed = 50) {
  const c = new Cloud(seed), r = c.r, one = [], add = (x, y, a, l, d) => { one.push([x, y, a, l, d]); if (d > 1) return; const n = d ? 1 + (r() * 2 | 0) : 3 + (r() * 3 | 0); for (let i = 0; i < n; i++) { const u = (i + .8 + r() * .35) / (n + .7), k = l * (d ? .36 : .46) * (1.15 - .75 * Math.abs(u - .55)) * (.7 + r() * .5); add(x + Math.cos(a) * l * u, y + Math.sin(a) * l * u, a + Math.PI / 3, k, d + 1); } }; add(0, 0, 0, 1, 0);
  for (let k = 0; k < 6; k++) for (const s of [1, -1]) { const A = k / 6 * TAU, C = Math.cos(A), Q = Math.sin(A), put = (x, y, col, size) => { y *= s; c.add(C * x - Q * y, Q * x + C * y, (r() - .5) * .02, col, size, Math.hypot(x, y) * .96); }; for (const [x, y, a, l, d] of one) { if (d === 0 && s < 0) continue; const n = Math.ceil(l * (d ? 44 : 60)); for (let i = 0; i <= n; i++) { const u = i / n * l; put(x + Math.cos(a) * u, y + Math.sin(a) * u, mul(i % 3 ? [.55, .78, 1] : [.86, .95, 1], (d ? .62 : .95) * (1 - .25 * i / n)), d ? .026 : .036); } if (d < 2) put(x + Math.cos(a) * l, y + Math.sin(a) * l, [.80, .92, 1], RAY + (d ? .13 : .26)); } }
  c.add(0, 0, 0, [.75, .90, 1], RAY + .55, 0); c.add(0, 0, 0, mul([.4, .62, 1], .22), 1.6, 0); return c.done();
}
