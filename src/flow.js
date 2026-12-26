/** Follows a hand from one camera picture to the next by finding its own pixels again. It knows nothing about hands, but it is quick and exact, and blur does not stop it: two neighbouring pictures are blurred alike.
 *  A player's hand is small (a fist 55 pixels, a fingertip 10), so a plain square around it would mostly hold the wall behind, and follow that. Here only pixels that lie on the hand count, plus a faint rim that says where it ends.
 *  A hand that closes or opens hardly looks like itself from one picture to the next. Its wrist and forearm do, so then they lead the way.
 *  Pictures are pyramids: full size brightness, then half, quarter and eighth size in three channels. No browser parts here, so it can be tested. */
export const FLOW = { rim: .22, calm: .02, lost: 13, levels: 4, bad: 7, worse: 2.2 };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, PALM = [0, 1, 5, 9, 13, 17], KNUCKLES = [5, 9, 13, 17];

/** Y: brightness, w × h. U, V: colour at half that size (left out for grey pictures). Everything smaller is averaged from them. */
export function pyramid(Y, w, h, U = null, V = null) {
  const out = [{ w, h, c: [Y] }]; let pw = w, ph = h, from = [Y];
  for (let l = 1; l < FLOW.levels; l++) {
    const W = pw >> 1, H = ph >> 1, half = (p, s) => { const o = new Uint8Array(W * H); for (let y = 0, k = 0; y < H; y++) { let a = y * 2 * s, b = a + s; for (let x = 0; x < W; x++, k++, a += 2, b += 2) o[k] = (p[a] + p[a + 1] + p[b] + p[b + 1] + 2) >> 2; } return o; };
    const c = l === 1 ? [half(Y, w), ...(U ? [U, V] : [])] : from.map(p => half(p, pw)); out.push({ w: W, h: H, c }); pw = W; ph = H; from = c;
  } return out;
}
/** Is it the same picture once more? Two real pictures always differ, if only by the camera's noise. */
export function same(a, b) { if (!a || !b || a[0].c[0].length !== b[0].c[0].length) return false; const p = a[0].c[0], q = b[0].c[0]; let s = 0, n = 0; for (let i = 0; i < p.length; i += 1013) { s += Math.abs(p[i] - q[i]); n++; } return s / n < .02; }

/** Which places of the picture belong to the knuckles and palm, and which to the acting fingertip. lm: 21 points in pixels. pinch: the tip is where finger and thumb meet. arm: the heel of the hand, the wrist and a bit of forearm. Bones are drawn as rounded sticks: [ax, ay, bx, by, radius]. */
export function shape(lm, pinch = 0) {
  const d = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y), broad = Math.max(d(5, 17), d(0, 9) * .62, d(5, 9) * 2.6, 14), stick = (a, b, r) => [lm[a].x, lm[a].y, lm[b].x, lm[b].y, r * broad], fat = .13;
  const palm = [stick(0, 5, .2), stick(0, 9, .24), stick(0, 13, .24), stick(0, 17, .18), stick(5, 17, .17), stick(1, 5, .14), stick(5, 6, fat), stick(9, 10, fat), stick(13, 14, fat), stick(17, 18, fat)];
  const tip = [stick(7, 8, fat * .95), stick(6, 7, fat)]; if (pinch > .3) tip.push(stick(3, 4, fat * 1.1)); const at = { x: KNUCKLES.reduce((s, k) => s + lm[k].x, 0) / 4, y: KNUCKLES.reduce((s, k) => s + lm[k].y, 0) / 4 };
  const w = lm[0], toward = (k, f, r) => [w.x, w.y, w.x + (lm[k].x - w.x) * f, w.y + (lm[k].y - w.y) * f, r * broad], arm = [toward(5, .55, .2), toward(17, .6, .18), toward(9, -.8, .24)]; return { broad, palm, tip, arm, at, root: [lm[5].x, lm[5].y], end: [lm[8].x, lm[8].y], pinch };
}
/** Points to compare at one level of the pyramid: x, y and how much each counts. ends: also ask that beyond the rim the picture changes there too. */
function points(sticks, scale, W, H, most, ox, oy) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const S = sticks.map(([a, b, c, d, r]) => [(a + ox) * scale - .5, (b + oy) * scale - .5, (c + ox) * scale - .5, (d + oy) * scale - .5, Math.max(1.1, r * scale)]); for (const [a, b, c, d, r] of S) { x0 = Math.min(x0, a - r, c - r); x1 = Math.max(x1, a + r, c + r); y0 = Math.min(y0, b - r, d - r); y1 = Math.max(y1, b + r, d + r); }
  const rim = Math.max(1, Math.min(3, .05 / FLOW.rim * S[0][4])); x0 = Math.max(0, Math.floor(x0 - rim)); y0 = Math.max(0, Math.floor(y0 - rim)); x1 = Math.min(W - 1, Math.ceil(x1 + rim)); y1 = Math.min(H - 1, Math.ceil(y1 + rim)); const step = Math.max(1, Math.ceil(Math.sqrt(Math.max(0, (x1 - x0) * (y1 - y0)) / most))), xs = [], ys = [], ks = [];
  for (let y = y0; y <= y1; y += step) for (let x = x0 + (step > 1 ? (y / step | 0) % 2 * (step >> 1) : 0); x <= x1; x += step) {
    let far = 1e9; for (const [a, b, c, d, r] of S) { const ux = c - a, uy = d - b, L = ux * ux + uy * uy, t = L > 1e-6 ? clamp(((x - a) * ux + (y - b) * uy) / L, 0, 1) : 0, q = Math.hypot(x - a - ux * t, y - b - uy * t) - r; if (q < far) far = q; }
    if (far <= rim) { xs.push(x); ys.push(y); ks.push(far <= 0 ? 1 : FLOW.rim); }
  } return { x: Int32Array.from(xs), y: Int32Array.from(ys), k: Float32Array.from(ks), n: xs.length };
}
/** How unlike picture b, moved back by (dx, dy), is to picture a at those points. 0 = the same. One very different pixel (a shine, a shadow) is not allowed to decide. */
function unlike(A, B, P, dx, dy) {
  const { w, h } = A, n = P.n, C = A.c.length; let s = 0, k = 0;
  for (let i = 0; i < n; i++) { const x = P.x[i], y = P.y[i], u = x + dx, v = y + dy; if (u < 0 || v < 0 || u >= w || v >= h) continue; const p = y * w + x, q = v * w + u; let d = 0; for (let c = 0; c < C; c++) { const e = A.c[c][p] - B.c[c][q]; d += e < 0 ? -e : e; } if (d > 60) d = 60; s += d * P.k[i]; k += P.k[i]; }
  return k > P.sum * .45 ? s / k : 99;
}
/** Looks for the points of picture a in picture b, from coarse to fine, starting from a few guesses. All in full-size pixels. Returns {dx, dy, off}. */
export function find(a, b, sticks, guesses, { reach = 24, ox = 0, oy = 0, top = 3, stiff = 1 } = {}) {
  let best = null;
  for (let l = Math.min(top, a.length - 1); l >= 0; l--) {
    const A = a[l], B = b[l], z = 1 / (1 << l), P = points(sticks, z, A.w, A.h, l > 1 ? 500 : 420, ox, oy); P.sum = P.k.reduce((s, v) => s + v, 0); if (P.n < 12) { if (l === 0 && !best) return null; continue; }
    const seen = new Map(), start = best ? [[best.dx * z, best.dy * z, 0]] : guesses.map(([x, y, h = 0]) => [x * z, y * z, h]), far = FLOW.calm * stiff * (1 << l), cost = (dx, dy) => { const key = (dx + 512) * 1024 + dy + 512; let c = seen.get(key); if (c === undefined) { let m = 1e9; if (best) m = 0; else for (const g of start) m = Math.min(m, Math.hypot(dx - g[0], dy - g[1]) * far + g[2]); c = unlike(A, B, P, dx, dy) + m; seen.set(key, c); } return c; };
    let bc = 1e9, bx = 0, by = 0; const look = (x, y) => { const c = cost(x, y); if (c < bc) { bc = c; bx = x; by = y; } return c; }, R = best ? 2 : Math.max(2, Math.round(reach * z));
    for (const [gx, gy] of start) { const cx = Math.round(gx), cy = Math.round(gy), hop = R > 5 ? 2 : 1; for (let y = -R; y <= R; y += hop) for (let x = -R; x <= R; x += hop) if (x * x + y * y <= R * R + 1) look(cx + x, cy + y); }
    for (let i = 0; i < 6; i++) { const x = bx, y = by; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) look(x + u, y + v); if (x === bx && y === by) break; }
    const mid = cost(bx, by), fine = (p, q) => { const d = p + q - 2 * mid; return d > 1e-6 ? clamp((p - q) / (2 * d), -.5, .5) : 0; };
    best = { dx: (bx + fine(cost(bx - 1, by), cost(bx + 1, by))) / z, dy: (by + fine(cost(bx, by - 1), cost(bx, by + 1))) / z, off: mid, l };
  } return best;
}

/** How well one given move fits, at half size. */
export function fits(a, b, sticks, dx, dy, { ox = 0, oy = 0 } = {}) { const l = a[1] ? 1 : 0, z = 1 / (1 << l), P = points(sticks, z, a[l].w, a[l].h, 420, ox, oy); P.sum = P.k.reduce((s, v) => s + v, 0); return P.n < 8 ? 99 : unlike(a[l], b[l], P, Math.round(dx * z), Math.round(dy * z)); }

/** How much bigger the hand became from picture a to picture b, now that it is known how far it moved: 1 percent nearer is .01. Turning is told apart, so it does not count. Tiny, but the same way in picture after picture while a hand comes nearer. */
export function loom(a, b, sticks, m, { ox = 0, oy = 0 } = {}) {
  const A = a[1] || a[0], B = b[1] || b[0], z = a[1] ? .5 : 1, { w, h } = A, P = points(sticks, z, w, h, 480, ox, oy); if (P.n < 40) return 0; const pa = A.c[0], pb = B.c[0], dx = m.dx * z, dy = m.dy * z, ix = Math.round(dx), iy = Math.round(dy), fx = (dx - ix) / 2, fy = (dy - iy) / 2; let cx = 0, cy = 0; for (let i = 0; i < P.n; i++) { cx += P.x[i]; cy += P.y[i]; } cx /= P.n; cy /= P.n;
  // Between pixels a picture is a little softer. Both are read half the odd bit away from their pixels, so both are equally soft and neither seems to have grown for that.
  const reader = (p, u, v) => { const x = u < 0 ? -1 : 0, y = v < 0 ? -w : 0, a = u - x, b = v < 0 ? v + 1 : v, k0 = (1 - a) * (1 - b), k1 = a * (1 - b), k2 = (1 - a) * b, k3 = a * b; return o => { o += x + y; return p[o] * k0 + p[o + 1] * k1 + p[o + w] * k2 + p[o + w + 1] * k3; }; }, ra = reader(pa, -fx, -fy), rb = reader(pb, fx, fy), rows = [];
  for (let i = 0; i < P.n; i++) {
    const x = P.x[i], y = P.y[i], u = x + ix, v = y + iy; if (P.k[i] < 1 || x < 2 || y < 2 || x >= w - 3 || y >= h - 3 || u < 2 || v < 2 || u >= w - 3 || v >= h - 3) continue; const p = y * w + x, q = v * w + u;
    const gx = (ra(p + 1) - ra(p - 1) + rb(q + 1) - rb(q - 1)) / 4, gy = (ra(p + w) - ra(p - w) + rb(q + w) - rb(q - w)) / 4, X = x - cx, Y = y - cy; rows.push([gx, gy, gx * X + gy * Y, gy * X - gx * Y, ra(p) - rb(q)]);
  }
  let q = [0, 0, 0, 0]; for (let turn = 0; turn < 3; turn++) {                    // what does not fit, a shine or a finger passing, counts less and less
    const M = [[1e-3, 0, 0, 0, 0], [0, 1e-3, 0, 0, 0], [0, 0, rows.length * .5, 0, 0], [0, 0, 0, rows.length * .5, 0]]; for (const r of rows) { const e = r[4] - q[0] * r[0] - q[1] * r[1] - q[2] * r[2] - q[3] * r[3], k = turn ? 1 / (1 + (e / 6) ** 2) : 1; for (let i = 0; i < 4; i++) { for (let j = i; j < 5; j++) M[i][j] += k * r[i] * r[j]; } }
    for (let i = 1; i < 4; i++) for (let j = 0; j < i; j++) M[i][j] = M[j][i]; for (let i = 0; i < 4; i++) { if (Math.abs(M[i][i]) < 1e-9) return 0; for (let j = 0; j < 4; j++) if (j !== i) { const k = M[j][i] / M[i][i]; for (let c = i; c < 5; c++) M[j][c] -= k * M[i][c]; } } q = M.map((r, i) => r[4] / r[i]);
  } return clamp(q[2], -.12, .12);
}

/** One hand on its way through the pictures. It starts where the finder saw it (at: that picture's time) and takes a step for every later picture. */
export class Trail {
  constructor(id, at, lm, pinch, speed = [0, 0], tipSpeed = speed, usual = 3) { this.usual = usual; this.id = id; this.from = at; this.at = at; this.form = shape(lm, pinch); this.palm = { x: 0, y: 0 }; this.tip = { x: 0, y: 0 }; this.v = [...speed]; this.tv = [...tipSpeed]; this.steps = []; const F = this.form; this.finger = { s: F.tip.map(q => [...q]), r: [...F.root], e: [...F.end], long: 0 }; }
  /** The finger turns round its knuckle, which goes with the palm. m: how far the palm went, f: how far the middle of the finger piece went. Returns how far the tip went. */
  turn(m, f) {
    const g = this.finger; let cx = 0, cy = 0, n = 0; for (const [a, b, c, d] of g.s) { const l = Math.hypot(c - a, d - b) + 1e-3; cx += (a + c) / 2 * l; cy += (b + d) / 2 * l; n += l; } cx /= n; cy /= n;
    const ux = cx - g.r[0], uy = cy - g.r[1], vx = ux + f.dx - m.dx, vy = uy + f.dy - m.dy, L = Math.hypot(ux, uy), M = Math.hypot(vx, vy); g.long ||= L; let co = 1, si = 0, dx = f.dx, dy = f.dy;
    if (this.form.pinch <= .3 && L > this.form.broad * .35 && M > 1) { const an = clamp(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy), -.4, .4), z = clamp(clamp(M / L, .9, 1.1) * L, g.long * .55, g.long * 1.12) / L; co = Math.cos(an) * z; si = Math.sin(an) * z; dx = m.dx; dy = m.dy; }
    const go = (x, y) => { const a = x - g.r[0], b = y - g.r[1]; return [g.r[0] + a * co - b * si + dx, g.r[1] + a * si + b * co + dy]; }, e = go(...g.e), out = { dx: e[0] - g.e[0], dy: e[1] - g.e[1] };
    g.s = g.s.map(([a, b, c, d, r]) => [...go(a, b), ...go(c, d), r]); g.e = e; g.r = [g.r[0] + m.dx, g.r[1] + m.dy]; return out;
  }
  /** From picture a to picture b, dt seconds later. Places are in pixels, speeds in pixels a second. */
  step(a, b, at, dt) {
    const { form: F, palm: p, tip: t } = this, go = Math.hypot(...this.v) * dt, gx = this.v[0] * dt, gy = this.v[1] * dt, reach = Math.min(130, 22 + go * .8 + F.broad * .15), guesses = [[gx, gy, 0]]; if (go > 9) guesses.push([0, 0, .5]);
    let m = find(a, b, F.palm, guesses, { reach, ox: p.x, oy: p.y }) || { dx: gx, dy: gy, off: 50 }; const { usual: u } = this; let bad = false;
    if (m.off <= Math.max(FLOW.bad, u * FLOW.worse)) this.usual += (m.off - u) * .15;
    else {                                                                      // it hardly looks like itself. A fast hand is blurred, but there palm and wrist say much the same, and it fits far better here than where it was expected
      const o = { ox: p.x, oy: p.y }, n = find(a, b, F.arm, guesses, { reach, ...o }) || { dx: 1e9, dy: 0, off: 99 };
      const apart = Math.hypot(n.dx - m.dx, n.dy - m.dy) > 8 + Math.hypot(m.dx, m.dy) * .22, left = apart ? fits(a, b, F.palm, m.dx, m.dy, o) / Math.min(...guesses.map(([x, y]) => fits(a, b, F.palm, x, y, o))) : 0;
      if (apart) bad = left > .45 && (m.off > Math.max(11.5, u * 3.3) || n.off < m.off * .64 || left > .58); else if (n.off < m.off * .58) { bad = true; m = { ...n, off: m.off }; }
      if (bad && apart) m = n.off < m.off * .92 && Math.hypot(n.dx - gx, n.dy - gy) < 12 + go * .7 ? { ...n, off: Math.max(n.off, FLOW.bad) } : { dx: gx, dy: gy, off: m.off };      // it changes its shape: go with the wrist, or if that is no surer, on as before
    }
    const z = !bad && m.off < 24 ? loom(a, b, F.palm, m, { ox: p.x, oy: p.y }) : 0; const rel = [(this.tv[0] - this.v[0]) * dt, (this.tv[1] - this.v[1]) * dt], f = find(a, b, this.finger.s, [[m.dx + rel[0], m.dy + rel[1], 0], [m.dx, m.dy, .2]], { reach: Math.min(26, 7 + F.broad * .12 + Math.hypot(...rel) * .5), ox: 0, oy: 0, top: 2, stiff: 14 }) || m; const mv = this.turn(m, f);
    p.x += m.dx; p.y += m.dy; t.x += mv.dx; t.y += mv.dy; const k = Math.min(1, dt * 26); this.v[0] += (m.dx / dt - this.v[0]) * k; this.v[1] += (m.dy / dt - this.v[1]) * k; this.tv[0] += (mv.dx / dt - this.tv[0]) * k; this.tv[1] += (mv.dy / dt - this.tv[1]) * k;
    this.at = at; const s = { at, x: p.x, y: p.y, tx: t.x, ty: t.y, off: m.off, toff: f.off, z, bad }; this.steps.push(s); return s;
  }
}
