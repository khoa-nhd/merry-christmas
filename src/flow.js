/** Sees how far a hand moved from one camera picture to the next by finding the same patch again. It knows nothing about hands, but it is quick, and blur does not stop it: two neighbouring pictures are blurred alike.
 *  Pictures are small RGBA arrays, w × h. No browser parts here, so it can be tested. */
export const FLOW = { w: 256, h: 144, reach: 15 };
const at = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
/** A patch of `size` pixels around (x, y) in `a`; where is it in `b`, starting to look at (+gx, +gy)? Returns {dx, dy, off}: off is how unlike the best match is (0 = the same). */
export function shift(a, b, w, h, x, y, size, gx = 0, gy = 0, reach = FLOW.reach, stiff = .12) {
  const r = Math.max(5, Math.min(24, Math.round(size / 2))), X = Math.round(at(x, r, w - 1 - r)), Y = Math.round(at(y, r, h - 1 - r)), pts = [], step = r > 11 ? 2 : 1; let sum = 0;
  for (let j = -r; j <= r; j += step) for (let i = -r; i <= r; i += step) { const d = (i * i + j * j) / (r * r); if (d > 1) continue; const k = 1 - .75 * d; pts.push(i, j, k); sum += k; }
  const cost = (dx, dy) => {
    let s = 0; for (let n = 0; n < pts.length; n += 3) { const px = X + pts[n], py = Y + pts[n + 1], p = (py * w + px) * 4, q = (at(py + dy, 0, h - 1) * w + at(px + dx, 0, w - 1)) * 4; s += (Math.abs(a[p] - b[q]) + Math.abs(a[p + 1] - b[q + 1]) + Math.abs(a[p + 2] - b[q + 2])) * pts[n + 2]; }
    return s / sum / 3 + Math.hypot(dx - gx, dy - gy) * stiff;                     // when two places look alike, the one it was heading for
  };
  let best = 1e9, bx = 0, by = 0; const cx = Math.round(gx), cy = Math.round(gy), seen = new Map(), look = (dx, dy) => { const k = dx * 1000 + dy; let c = seen.get(k); if (c === undefined) { c = cost(dx, dy); seen.set(k, c); if (c < best) { best = c; bx = dx; by = dy; } } return c; };
  for (let j = -reach; j <= reach; j += 3) for (let i = -reach; i <= reach; i += 3) look(cx + i, cy + j);
  for (const s of [2, 1, 1]) { const ox = bx, oy = by; for (let j = -s; j <= s; j += s) for (let i = -s; i <= s; i += s) look(ox + i, oy + j); }
  const fine = (l, m, r) => { const d = l + r - 2 * m; return d > 1e-6 ? at((l - r) / (2 * d), -.5, .5) : 0; };
  return { dx: bx + fine(look(bx - 1, by), best, look(bx + 1, by)), dy: by + fine(look(bx, by - 1), best, look(bx, by + 1)), off: best };
}
