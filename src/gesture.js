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
  /** What one hand looks like: 21 points {x,y} in [0,1], the model's own 3D hand `w`, aspect: image width/height. A pinch or a fist counts as closed. */
  look(lm, w, aspect) {
    const d = (a, b) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
      // how far each joint is from the wrist: the flat picture and the model's own 3D hand averaged, so a tilted hand, or one pointing at the camera, still reads right
      const d3 = w && ((a, b) => Math.hypot(w[a].x - w[b].x, w[a].y - w[b].y, w[a].z - w[b].z)), out = (t, j) => { const flat = d(lm[t], lm[0]) / Math.max(1e-6, d(lm[j], lm[0])); return d3 ? (flat + d3(t, 0) / Math.max(1e-6, d3(j, 0))) / 2 : flat; };
      const size = Math.max(.03, d(lm[0], lm[9])), mid = k => [5, 9, 13, 17].reduce((s, i) => s + lm[i][k], 0) / 4, x = mid('x'), y = mid('y');   // the knuckles: they stay put when the fingers open or close
      const curled = [[8, 6], [12, 10], [16, 14], [20, 18]].every(([t, j]) => out(t, j) < .92);
      const far = (t, j, k) => out(t, j) > k, point = far(8, 6, 1.1) && [[12, 10], [16, 14], [20, 18]].every(([t, j]) => !far(t, j, 1.0));   // one finger out, the rest folded
      const two = far(8, 6, 1.1) && far(12, 10, 1.1) && !far(16, 14, 1.0) && !far(20, 18, 1.0) && d(lm[8], lm[12]) > size * .22;               // two fingers in a V
      return { x, y, size, point, two, curled, tip: lm[8], ratio: curled ? 0 : point || two ? 1 : Math.max(d(lm[4], lm[8]) / size, d3 ? .75 * d3(4, 8) / Math.max(1e-6, d3(0, 9)) : 0), raw: lm[8], cx: (Math.min(...lm.map(p => p.x)) + Math.max(...lm.map(p => p.x))) / 2, cy: (Math.min(...lm.map(p => p.y)) + Math.max(...lm.map(p => p.y))) / 2, span: Math.max((Math.max(...lm.map(p => p.x)) - Math.min(...lm.map(p => p.x))) * aspect, Math.max(...lm.map(p => p.y)) - Math.min(...lm.map(p => p.y))) };
  }
  /** The whole picture was searched. Feeds the hands it knows, unless a newer reading came in, and starts following new ones. all: a hand not found counts as missed. */
  update(hands, aspect, now, deep = [], all = true) {
    const free = new Set(this.tracks), seen = hands.map((lm, n) => this.look(lm, deep[n], aspect)), done = new Set();
    const pairs = seen.flatMap(s => this.tracks.map(t => ({ s, t, d: Math.hypot((s.x - t.rx) * aspect, s.y - t.ry) }))).sort((a, b) => a.d - b.d);
    for (const { s, t, d: dist } of pairs) if (!done.has(s) && free.has(t) && dist < .45) { done.add(s); free.delete(t); if (all || now > t.at + .02 && t.miss) this.feed(t, s, now); }
    for (const s of seen) if (!done.has(s) && this.tracks.length < 2) { const t = { id: 'h' + nextId++, tx: new OneEuro(3.5, 14), ty: new OneEuro(3.5, 14), at: now - 1 / 30, point: false, points: 0, pinch: false, count: 0, miss: 0, vx: 0, vy: 0 }; this.tracks.push(t); this.feed(t, s, now); t.vx = t.vy = 0; }
    if (all) for (const t of free) t.miss++; return this.list(now);              // gone only after several looks without it, so a slow computer never drops the hand
  }
  /** One tracker's answer about the hand it follows; lm is null when it was not in the cut-out. */
  follow(id, lm, aspect, now, w) {
    const t = this.tracks.find(t => t.id === id); if (!t) return this.list(now); if (!lm) t.miss++; else if (now > t.at) {
      const s = this.look(lm, w, aspect), other = this.tracks.find(o => o !== t && Math.hypot((s.x - o.rx) * aspect, s.y - o.ry) < s.size * .35 && Math.abs(now - o.at) < .2);
      if (other) t.miss++; else this.feed(t, s, now);                            // it slid over to the other hand: that one is taken
    } return this.list(now);
  }
  list(now) {
    this.tracks = this.tracks.filter(t => !t.miss || t.miss < 3 || now - t.at < PINCH.lost);
    return this.tracks.map(({ id, x, y, at, pinch, point, two, tip, fist, rx, ry, rawTip }) => ({ id, x, y, at, closed: pinch, fist: pinch && fist, point, two: !!two && !pinch, tip, rawX: rx, rawY: ry, rawTip }));
  }
  /** The square to search for a hand at a given moment, in fractions of the picture's height: where it is going, with room around it. */
  cut(id, now, aspect) {
    const t = this.tracks.find(t => t.id === id); if (!t) return null; const d = Math.min(.2, Math.max(0, now - t.at)), go = Math.exp(-d / .3) * d, want = t.span * 2.1 + Math.hypot(t.vx, t.vy) * .03;
    t.side = t.side ? t.side + (want - t.side) * .08 : want;                     // changes size slowly: the finder remembers where the hand was in the last square
    return { x: (t.cx + t.vx * go) * aspect, y: t.cy + t.vy * go, side: Math.min(1.1, Math.max(.26, t.side + Math.max(0, t.miss - 2) * .15)) };
  }
  feed(t, s, now) {
    const dt = Math.max(.004, now - t.at); t.at = now; t.miss = 0; t.fist = s.curled; if (t.rx !== undefined) { const k = Math.min(1, dt * 22); t.vx += ((s.x - t.rx) / dt - t.vx) * k; t.vy += ((s.y - t.ry) / dt - t.vy) * k; } t.x = t.rx = s.x; t.y = t.ry = s.y; t.rawTip = s.raw; t.cx = s.cx; t.cy = s.cy; t.span = t.span ? t.span + (s.span - t.span) * .4 : s.span;
    t.tip = { x: t.tx.next(s.tip.x, dt), y: t.ty.next(s.tip.y, dt) }; t.twos = s.two === !!t.two ? 0 : (t.twos || 0) + 1; if (t.twos >= 2) { t.two = s.two; t.twos = 0; } t.points = s.point === t.point ? 0 : t.points + 1; if (t.points >= 2) { t.point = s.point; t.points = 0; }
    const want = t.pinch ? s.ratio < PINCH.exit : s.ratio < PINCH.enter;
    const sure = t.pinch ? s.ratio > PINCH.exit * 1.6 : s.ratio < PINCH.enter * .5;   // an unmistakable pose needs no second look
    t.count = want === t.pinch ? 0 : t.count + (sure ? PINCH.frames : 1); if (t.count >= PINCH.frames) { t.pinch = want; t.count = 0; }
  }
}
