/** Turns the 21 points of each hand into a steady pointer: smoothing, open/closed, stable identity. */
class OneEuro {
  constructor(min, beta) { this.min = min; this.beta = beta; this.x = null; this.dx = 0; }
  next(v, dt) {
    if (this.x === null) { this.x = v; return v; }
    const a = c => 1 / (1 + 1 / (2 * Math.PI * c * dt)), d = (v - this.x) / dt; this.dx += (d - this.dx) * a(1);
    this.x += (v - this.x) * a(this.min + this.beta * Math.abs(this.dx)); return this.x;
  }
}
export const PINCH = { enter: .26, exit: .36, frames: 2, lost: .45 };
let nextId = 1;

export class HandTracks {
  constructor() { this.tracks = []; }
  /** hands: 21 points {x,y} in [0,1]; aspect: image width/height; now: seconds. A pinch or a fist counts as closed. */
  update(hands, aspect, now, deep = []) {
    const d = (a, b) => Math.hypot((a.x - b.x) * aspect, a.y - b.y), free = new Set(this.tracks);
    const seen = hands.map((lm, n) => {
      // how far each joint is from the wrist: the flat picture and the model's own 3D hand averaged, so a tilted hand, or one pointing at the camera, still reads right
      const w = deep[n], d3 = w && ((a, b) => Math.hypot(w[a].x - w[b].x, w[a].y - w[b].y, w[a].z - w[b].z)), out = (t, j) => { const flat = d(lm[t], lm[0]) / Math.max(1e-6, d(lm[j], lm[0])); return d3 ? (flat + d3(t, 0) / Math.max(1e-6, d3(j, 0))) / 2 : flat; };
      const size = Math.max(.03, d(lm[0], lm[9])), mid = k => [5, 9, 13, 17].reduce((s, i) => s + lm[i][k], 0) / 4, x = mid('x'), y = mid('y');   // the knuckles: they stay put when the fingers open or close
      const curled = [[8, 6], [12, 10], [16, 14], [20, 18]].every(([t, j]) => out(t, j) < .92);
      const far = (t, j, k) => out(t, j) > k, point = far(8, 6, 1.1) && [[12, 10], [16, 14], [20, 18]].every(([t, j]) => !far(t, j, 1.0));   // one finger out, the rest folded
      const two = far(8, 6, 1.1) && far(12, 10, 1.1) && !far(16, 14, 1.0) && !far(20, 18, 1.0) && d(lm[8], lm[12]) > size * .22;               // two fingers in a V
      return { x, y, size, point, two, curled, tip: lm[8], ratio: curled ? 0 : point || two ? 1 : Math.max(d(lm[4], lm[8]) / size, d3 ? .75 * d3(4, 8) / Math.max(1e-6, d3(0, 9)) : 0), raw: lm[8] };
    });
    const pairs = seen.flatMap(s => this.tracks.map(t => ({ s, t, d: Math.hypot((s.x - t.rx) * aspect, s.y - t.ry) }))).sort((a, b) => a.d - b.d), done = new Set();
    for (const { s, t, d: dist } of pairs) if (!done.has(s) && free.has(t) && dist < .45) { done.add(s); free.delete(t); this.feed(t, s, now); }
    for (const s of seen) if (!done.has(s)) { const t = { id: 'h' + nextId++, fx: new OneEuro(3, 12), fy: new OneEuro(3, 12), tx: new OneEuro(3.5, 14), ty: new OneEuro(3.5, 14), at: now - 1 / 30, point: false, points: 0, pinch: false, count: 0 }; this.tracks.push(t); this.feed(t, s, now); }
    for (const t of free) t.miss++;                                              // gone only after several looks without it, so a slow computer never drops the hand
    this.tracks = this.tracks.filter(t => !t.miss || t.miss < 3 || now - t.at < PINCH.lost);
    return this.tracks.map(({ id, x, y, at, pinch, point, two, tip, fist, rx, ry, rawTip }) => ({ id, x, y, at, closed: pinch, fist: pinch && fist, point, two: !!two && !pinch, tip, rawX: rx, rawY: ry, rawTip }));
  }
  feed(t, s, now) {
    const dt = Math.max(.004, now - t.at); t.at = now; t.miss = 0; t.fist = s.curled; t.rx = s.x; t.ry = s.y; t.rawTip = s.raw; t.x = t.fx.next(s.x, dt); t.y = t.fy.next(s.y, dt);
    t.tip = { x: t.tx.next(s.tip.x, dt), y: t.ty.next(s.tip.y, dt) }; t.twos = s.two === !!t.two ? 0 : (t.twos || 0) + 1; if (t.twos >= 2) { t.two = s.two; t.twos = 0; } t.points = s.point === t.point ? 0 : t.points + 1; if (t.points >= 2) { t.point = s.point; t.points = 0; }
    const want = t.pinch ? s.ratio < PINCH.exit : s.ratio < PINCH.enter;
    const sure = t.pinch ? s.ratio > PINCH.exit * 1.6 : s.ratio < PINCH.enter * .5;   // an unmistakable pose needs no second look
    t.count = want === t.pinch ? 0 : t.count + (sure ? PINCH.frames : 1); if (t.count >= PINCH.frames) { t.pinch = want; t.count = 0; }
  }
}
