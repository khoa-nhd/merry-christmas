import { C } from './config.js';
/** Water on the glass. How a drop moves (weight against a grip that keeps changing, so it sticks and slips; a trail of small drops; drops that meet become one)
 *  is adapted from raindrop-fx, Copyright (c) 2021 SardineFish, MIT licence: see NOTICE.txt. Sizes in virtual pixels; a drop's weight is its radius squared. */
const rnd = (a, b) => a + Math.random() * (b - a);
export const W = { gravity: 950, grip: 15, every: [.12, .5], fast: 230, dry: .42, trail: [24, 72], bead: [.3, .5], max: 60, soak: .010 };
export const drop = (x, y, r, wait = 0) => ({ x, y, m: r * r, v: 0, long: 0, wait, grip: 0, lean: 0, next: 0, t: 0, way: 0, trail: rnd(...W.trail), bead: false, a: 1 });
export const radius = d => Math.sqrt(d.m);
/** Moves every drop. wipe(x0, y0, x1, y1, r) clears the mist under a moving drop and returns how much it took. */
export function flow(list, dt, wipe) {
  const born = [];
  for (const d of list) {
    if ((d.wait -= dt) > 0) continue; d.t += dt; if ((d.next -= dt) <= 0) { d.next = rnd(...W.every); d.grip = Math.random() * W.gravity * W.grip; d.lean = Math.random() < .5 ? rnd(-.3, .3) : 0; }
    d.m -= W.dry * dt * (d.bead ? 1.6 : 1); if (d.m < .5) { d.m = Math.max(.05, d.m); d.a -= dt * 1.4; }
    d.v = Math.max(0, Math.min(W.fast, d.v + (W.gravity - d.grip / d.m) * dt)); if (d.v < .5) { d.long *= Math.exp(-1.6 * dt); continue; }
    const x = d.x, y = d.y, r = radius(d); d.x += d.lean * d.v * dt; d.y += d.v * dt; d.long = Math.max(d.long * Math.exp(-1.6 * dt), Math.atan(d.v * .012) * .55); d.m = Math.min(46, d.m + wipe(x, y, d.x, d.y, r * .86) * W.soak);
    d.way += d.y - y; if (d.way > d.trail && d.m > 5 && list.length + born.length < W.max) { d.way = 0; d.trail = rnd(...W.trail); const b = drop(d.x + rnd(-.5, .5), d.y - r * 2.1, r * rnd(...W.bead)); b.bead = true; b.from = d; b.next = 9; b.grip = 1e6; d.m -= b.m * .55; born.push(b); }
  }
  list.push(...born);
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j]; if (a.a <= 0 || b.a <= 0 || a.wait > 0 || b.wait > 0 || a.from === b && b.y - a.y < 40 || b.from === a && a.y - b.y < 40 || a.bead && b.bead) continue;
    const dx = a.x - b.x, dy = a.y - b.y, reach = (radius(a) + radius(b)) * .85; if (dx * dx + dy * dy > reach * reach) continue;
    const [big, small] = a.m >= b.m ? [a, b] : [b, a]; big.v = (big.v * big.m + small.v * small.m) / (big.m + small.m); big.m = Math.min(46, big.m + small.m); big.bead = big.bead && small.bead; if (!big.bead && big.grip > 1e5) big.grip = 0; small.a = 0;
  }
  return list.filter(d => d.a > 0 && d.y < C.H + 20);
}
