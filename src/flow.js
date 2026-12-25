/** Sees how far a spot on a hand moved from one camera picture to the next by finding the same patch again. It knows nothing about hands, but it is quick, and blur does not stop it: two neighbouring pictures are blurred alike.
 *  Pictures are small RGBA arrays, w × h. No browser parts here, so it can be tested. */
export const FLOW = { w: 512, h: 288, near: 12, far: 30, lost: 16 };
const at = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
/** A patch of `size` pixels around (x, y) in `a`; where is it in `b`, starting to look at (+gx, +gy)? Returns {dx, dy, off}: off is how unlike the best match is (0 = the same).
 *  Small and close by is best: a patch wider than the finger follows the wall behind it. */
export function shift(a, b, w, h, x, y, size, gx = 0, gy = 0, { reach = FLOW.near, stiff = .1, seeds = [[gx, gy, 0]] } = {}) {      // seeds: places to start from, with a handicap for the less likely ones
  const r = Math.max(5, Math.min(30, Math.round(size / 2))), X = Math.round(at(x, r, w - 1 - r)), Y = Math.round(at(y, r, h - 1 - r)), pts = [], step = Math.max(1, Math.round(r / 9)); let sum = 0;
  for (let j = -r; j <= r; j += step) for (let i = -r; i <= r; i += step) { const d = (i * i + j * j) / (r * r); if (d > 1) continue; const k = 1 - .75 * d; pts.push(i, j, k); sum += k; }
  const n = pts.length, pull = (dx, dy) => { let m = 1e9; for (const q of seeds) m = Math.min(m, Math.hypot(dx - q[0], dy - q[1]) * stiff + q[2]); return m; }, cost = (dx, dy) => {
    let s = 0; for (let m = 0; m < n; m += 3) { const px = X + pts[m], py = Y + pts[m + 1], p = (py * w + px) * 4, q = (at(py + dy, 0, h - 1) * w + at(px + dx, 0, w - 1)) * 4; s += (Math.abs(a[p] - b[q]) + Math.abs(a[p + 1] - b[q + 1]) + Math.abs(a[p + 2] - b[q + 2])) * pts[m + 2]; }
    return s / sum / 3 + pull(dx, dy);                                             // when two places look alike, the one it was heading for
  };
  let best = 1e9, bx = 0, by = 0; const seen = new Map(), look = (dx, dy) => { const k = dx * 4096 + dy; let c = seen.get(k); if (c === undefined) { c = cost(dx, dy); seen.set(k, c); if (c < best) { best = c; bx = dx; by = dy; } } return c; }, wide = Math.max(3, Math.min(5, Math.round(r / 3)));
  for (const [sx, sy] of seeds) for (let j = -reach; j <= reach; j += wide) for (let i = -reach; i <= reach; i += wide) if (Math.abs(i) + Math.abs(j) < reach * 1.5) look(Math.round(sx) + i, Math.round(sy) + j);
  for (const s of [3, 2, 1, 1]) { const ox = bx, oy = by; for (let j = -s; j <= s; j += s) for (let i = -s; i <= s; i += s) look(ox + i, oy + j); }
  const fine = (l, m, r) => { const d = l + r - 2 * m; return d > 1e-6 ? at((l - r) / (2 * d), -.5, .5) : 0; };
  return { dx: bx + fine(look(bx - 1, by), best, look(bx + 1, by)), dy: by + fine(look(bx, by - 1), best, look(bx, by + 1)), off: best };
}
/** Is it the same picture once more? Two real pictures always differ, if only by the camera's noise. */
export function same(a, b) { if (!a || a.length !== b.length) return false; let s = 0, n = 0; for (let i = 0; i < a.length; i += 404) { s += Math.abs(a[i] - b[i]); n++; } return s / n < .02; }
/** Follows every spot of every hand through the pictures taken since it was last known. past: [{at, px}], oldest first. spots: [{id, from, x, y, size, vx, vy, with}] in fractions of the picture.
 *  Cameras now and then send the same picture twice and then leap, so it also looks where it was, and twice as far on. with: the spot, earlier in the list, that this one most likely moves with. */
export function follow(past, spots, w, h) {
  const went = new Map();
  return spots.map(p => {
    let i = 0; for (let k = 1; k < past.length; k++) if (Math.abs(past[k].at - p.from) < Math.abs(past[i].at - p.from)) i = k; let x = p.x * w, y = p.y * h, off = 0, vx = p.vx, vy = p.vy; const steps = [], mine = new Map(), lead = went.get(p.with); went.set(p.id, mine);
    for (; i < past.length - 1; i++) {
      const a = past[i], b = past[i + 1], dt = Math.max(.004, (b.at - a.at) / 1000), gx = vx * dt * w, gy = vy * dt * h, l = lead?.get(b.at), fast = Math.hypot(gx, gy) > 5, seeds = l ? [[l[0], l[1], 0], [gx, gy, .5]] : [[gx, gy, 0]]; if (!l && fast) seeds.push([0, 0, .3], [gx * 2, gy * 2, .6]);
      let m = shift(a.px, b.px, w, h, x, y, p.size * h, gx, gy, { seeds }); if (m.off > FLOW.lost) { const wide = shift(a.px, b.px, w, h, x, y, p.size * h, gx, gy, { reach: FLOW.far, seeds: [seeds[0]] }); if (wide.off < m.off * .7) m = wide; }      // a sudden start: look further
      x += m.dx; y += m.dy; mine.set(b.at, [m.dx, m.dy]); vx += (m.dx / w / dt - vx) * .7; vy += (m.dy / h / dt - vy) * .7; off = Math.max(off, m.off); steps.push({ at: b.at, x: x / w, y: y / h, off: m.off });
    } return { id: p.id, from: p.from, x: p.x, y: p.y, steps, off };
  });
}
