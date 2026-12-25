import { Spot } from './spot.js';
import { Pose, stretched } from './pose.js';
/** Turns the 21 points of each hand into a steady pointer: smoothing, open/closed, stable identity. */
const LOST = .6;
/** A hand lying on the lap or the desk shows at the edge of the picture. It is not playing: it never starts there, and is let go once it has rested there. */
export const EDGE = { start: .9, rest: .92, side: .03, still: .12, after: .8 };
const atEdge = (s, y) => s.y > y || s.x < EDGE.side || s.x > 1 - EDGE.side;
let nextId = 1;

export class HandTracks {
  constructor() { this.tracks = []; }
  /** What one hand looks like: 21 points {x,y} in [0,1], the model's own 3D hand `w`, aspect: image width/height. A pinch or a fist counts as closed. */
  look(lm, w, aspect) {
    const d = (a, b) => Math.hypot((lm[a].x - lm[b].x) * aspect, lm[a].y - lm[b].y), d3 = w && ((a, b) => Math.hypot(w[a].x - w[b].x, w[a].y - w[b].y, w[a].z - w[b].z)), size = Math.max(.03, d(0, 9)), mid = k => [5, 9, 13, 17].reduce((s, i) => s + lm[i][k], 0) / 4;      // the knuckles: they stay put when the fingers open or close
    const xs = lm.map(p => p.x), ys = lm.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), flat = d(4, 8) / size, gap = d3 ? Math.max(Math.min(flat, 1.5 * d3(4, 8) / Math.max(1e-6, d3(0, 9))), .75 * d3(4, 8) / Math.max(1e-6, d3(0, 9))) : flat;      // finger and thumb may only seem to touch, one behind the other: both views must agree
    return { x: mid('x'), y: mid('y'), size, fingers: stretched(lm, w, aspect), gap, act: this.act(lm, flat), cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, span: Math.max((x1 - x0) * aspect, y1 - y0) };
  }
  /** The place a hand acts with: the tip of the index finger, sliding over to between finger and thumb as they close. */
  act(lm, gap) { const u = Math.max(0, Math.min(1, (.55 - gap) / .3)), k = u * u * (3 - 2 * u) * .5; return { x: lm[8].x + (lm[4].x - lm[8].x) * k, y: lm[8].y + (lm[4].y - lm[8].y) * k }; }
  /** The whole picture was searched. Feeds the hands it knows, unless a newer reading came in, and starts following new ones. all: a hand not found counts as missed. */
  update(hands, aspect, now, deep = [], all = true) {
    this.aspect = aspect;
    const free = new Set(this.tracks), seen = hands.map((lm, n) => this.look(lm, deep[n], aspect)).filter(s => !atEdge(s, EDGE.start) || this.tracks.some(t => this.gap(t, s, aspect, now) < .2)), alone = this.tracks.length === 1 && seen.length === 1, done = new Set();
    const pairs = seen.flatMap(s => this.tracks.map(t => ({ s, t, d: this.gap(t, s, aspect, now) }))).sort((a, b) => a.d - b.d);
    for (const { s, t, d: dist } of pairs) if (!done.has(s) && free.has(t) && (dist < .45 || alone && t.miss)) { done.add(s); free.delete(t); if (all || now > t.at + .02 && t.miss) this.feed(t, s, now); }
    for (const s of seen) if (!done.has(s) && this.tracks.length < 2) { const t = { id: 'h' + nextId++, at: now - 1 / 30, pose: new Pose(), miss: 0, vx: 0, vy: 0 }; this.tracks.push(t); this.feed(t, s, now); t.vx = t.vy = 0; }
    if (all) for (const t of free) t.miss++; return this.list(now);              // gone only after several looks without it, so a slow computer never drops the hand
  }
  /** One tracker's answer about the hand it follows; lm is null when it was not in the cut-out. */
  follow(id, lm, aspect, now, w) {
    const t = this.tracks.find(t => t.id === id); if (!t) return this.list(now); if (!lm) t.miss++; else if (now > t.at) {
      const s = this.look(lm, w, aspect), other = this.tracks.find(o => o !== t && this.gap(o, s, aspect, now) < s.size * .35 && Math.abs(now - o.at) < .2);
      if (other) t.miss++; else this.feed(t, s, now);                            // it slid over to the other hand: that one is taken
    } return this.list(now);
  }
  gap(t, s, aspect, now) { const p = this.was(t, now); return Math.hypot((s.x - p.x) * aspect, s.y - p.y); }
  was(t, now) { return t.palm.was(now); }
  /** What the flow should look for: the knuckles and the tip of each hand, and the moment they were last known at. */
  points() {
    return this.tracks.flatMap(t => { const p = t.palm.now, q = t.tip.now, on = { vx: t.palm.vx, vy: t.palm.vy, from: p.at * 1000 };
      return [{ ...on, id: t.id, x: p.x, y: p.y, size: Math.max(.09, t.span * .55) }, { ...on, id: t.id + ':tip', with: t.id, from: q.at * 1000, x: q.x, y: q.y, vx: t.tip.vx, vy: t.tip.vy, size: Math.max(.045, t.span * .15) }]; });
  }
  /** The flow saw the hands move: between two looks of the finder, and where blur defeats it, this is what the pointer follows. */
  moved(moves, now) {
    this.flowing = now; for (const m of moves) { const tip = String(m.id).endsWith(':tip'), t = this.tracks.find(t => t.id === (tip ? m.id.slice(0, -4) : m.id)); if (!t) continue; if ((tip ? t.tip : t.palm).moved(m, this.aspect || 1.78) && !tip) { t.vx = t.palm.vx; t.vy = t.palm.vy; t.sure = m.off < 18; } } return this.list(now);
  }
  /** Is a hand moving fast? Then the mouth can wait. */
  busy() { return this.tracks.some(t => Math.hypot(t.vx, t.vy) > .25 || t.miss); }
  list(now) {
    this.tracks = this.tracks.filter(t => (!t.miss || t.miss < 3 || now - t.at < (t.sure && now - this.flowing < .3 && Math.hypot(t.vx, t.vy) > .3 && !atEdge(t, EDGE.start) ? 1 : LOST)) && !(t.at - t.edge > EDGE.after));
    return this.tracks.map(t => { const p = t.palm.now, q = t.tip.now, { closed, fist, point, two, open } = t.pose, tip = { x: q.x, y: q.y }; t.x = p.x; t.y = p.y; return { id: t.id, x: p.x, y: p.y, at: p.at, palm: open > 2 && !closed, closed, fist: closed && fist, point, two, tip, rawX: p.x, rawY: p.y, rawTip: tip, fix: t.palm.fix, fixTip: t.tip.fix }; });
  }
  /** The square to search for a hand at a given moment, in fractions of the picture's height: where it is going, with room around it. */
  cut(id, now, aspect) {
    const t = this.tracks.find(t => t.id === id); if (!t) return null; const p = this.was(t, now), d = Math.min(.2, Math.max(0, now - (p.at ?? t.at))), go = Math.exp(-d / .3) * d, want = t.span * 2.1 + Math.hypot(t.vx, t.vy) * .03;
    t.side = t.side ? t.side + (want - t.side) * .08 : want;                     // changes size slowly: the finder remembers where the hand was in the last square
    return { x: (p.x + t.cx + t.vx * go) * aspect, y: p.y + t.cy + t.vy * go, side: Math.min(1.1, Math.max(.26, t.side + Math.max(0, t.miss - 4) * .1)) };
  }
  feed(t, s, now) {
    const dt = Math.max(.004, now - t.at); t.at = now; t.miss = 0; let sure = true; if (!atEdge(s, EDGE.rest) || Math.hypot(t.vx, t.vy) > EDGE.still || t.edge === undefined) t.edge = now; t.cx = s.cx - s.x; t.cy = s.cy - s.y; t.span = t.span ? t.span + (s.span - t.span) * .4 : s.span;
    if (!t.palm) { t.palm = new Spot(s.x, s.y, now); t.tip = new Spot(s.act.x, s.act.y, now); }
    else if (this.flowing === undefined || now - this.flowing > .5) { t.palm.set(s.x, s.y, now); t.vx = t.palm.vx; t.vy = t.palm.vy; }      // no flow (yet): the finder's word alone
    else { sure = t.palm.read(s.x, s.y, now, this.aspect || 1.78); }
    const go = Math.hypot(t.vx * (this.aspect || 1.78), t.vy); t.pose.read(s.fingers, s.gap, (sure ? 1 : .5) / (1 + Math.min(.6, Math.max(0, go - .6) * .4)), dt, go > .9);      // a blurred hand is read less surely
    if (t.pose.point && s.fingers[0] < .4 || t.pose.closed && s.gap > .45 && !t.pose.fist) return;      // still writing, but this look says the finger is folded: it is wrong, and so is its fingertip
    if (this.flowing === undefined || now - this.flowing > .5) t.tip.set(s.act.x, s.act.y, now); else t.tip.read(s.act.x, s.act.y, now, this.aspect || 1.78);
  }
}
