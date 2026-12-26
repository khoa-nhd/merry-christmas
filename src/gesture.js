import { Spot } from './spot.js';
import { Pose, stretched } from './pose.js';
/** Turns the 21 points of each hand into a steady pointer: place, pose, stable identity.
 *  A hand that is not found for a moment stays where it was, a ghost, still holding its thing; near the edge of the picture it has most likely left. */
export const LOST = { mid: 1.3, edge: .4, ghost: .3 };
/** The page shows the picture down to .80 of its height. A hand below that lies on the lap or the desk and is not playing: it never starts there, and is let go once it has rested there. */
export const EDGE = { start: .83, rest: .86, side: .03, still: .12, after: .8 };
const atEdge = (s, y) => s.y > y || s.x < EDGE.side || s.x > 1 - EDGE.side, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), KNUCKLES = [5, 9, 13, 17];
let nextId = 1;

export class HandTracks {
  constructor() { this.tracks = []; }
  /** What one hand looks like: 21 points {x,y} in [0,1], the model's own 3D hand `w`, aspect: image width/height. */
  look(lm, w, aspect) {
    const d = (a, b) => Math.hypot((lm[a].x - lm[b].x) * aspect, lm[a].y - lm[b].y), d3 = w && ((a, b) => Math.hypot(w[a].x - w[b].x, w[a].y - w[b].y, w[a].z - w[b].z)), size = Math.max(.03, d(0, 9)), mid = k => KNUCKLES.reduce((s, i) => s + lm[i][k], 0) / 4;      // the knuckles: they stay put when the fingers open or close
    const xs = lm.map(p => p.x), ys = lm.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), near = this.near(lm, w, aspect), flat = d(4, 8) / Math.max(size, d3 ? near * d3(0, 9) : 0), fingers = stretched(lm, w, aspect), aims = clamp((fingers[0] - .93) / .05, 0, 1) * (1 - Math.max(fingers[1], fingers[2])), gap = d3 ? Math.max(Math.min(flat, 1.5 * d3(4, 8) / Math.max(1e-6, d3(0, 9))), (.75 + .75 * aims) * d3(4, 8) / Math.max(1e-6, d3(0, 9))) : flat;      // finger and thumb may only seem to touch, one behind the other: both views must agree. A palm tipped towards the camera looks short: it counts as long as it really is. A straight finger pointing at the screen hides the thumb beside it: there the true distance decides, as a pinching finger is bent
    if (d3) {                                                                    // the other fingers folded: a bent index reaching far beyond them pinches. In a real fist the finder sees it out by as much as .35, and that is still a fist
      const f = fingers[0], far = 1 / (1 + Math.exp((.46 - (d3(0, 8) - Math.max(d3(0, 12), d3(0, 16))) / Math.max(1e-6, d3(0, 9))) / .025)), folded = 1 - Math.max(fingers[1], fingers[2]); fingers[0] = f + (1 - f) * far; if (f < .6) fingers[0] *= 1 - .8 * folded * (1 - far);
    }
    return { lm, x: mid('x'), y: mid('y'), size, fingers, gap, flat, near, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, span: Math.max((x1 - x0) * aspect, y1 - y0) };
  }
  /** How big a metre looks there, so how near the hand is, whatever it is doing: the flat hand against the model's 3D one. */
  near(lm, w, aspect) { if (!w) return 0; let a = 0, b = 0; const m = [0, 0, 0, 0]; for (let i = 0; i < 21; i++) { m[0] += lm[i].x * aspect / 21; m[1] += lm[i].y / 21; m[2] += w[i].x / 21; m[3] += w[i].y / 21; } for (let i = 0; i < 21; i++) { a += (lm[i].x * aspect - m[0]) ** 2 + (lm[i].y - m[1]) ** 2; b += (w[i].x - m[2]) ** 2 + (w[i].y - m[3]) ** 2; } return Math.sqrt(a / Math.max(1e-9, b)); }
  /** The place a hand acts with: the tip of the index finger, sliding over to between finger and thumb as they close. A pointing finger acts with its tip, however near the thumb seems. */
  act(lm, gap, pointing = false) { const u = pointing ? 0 : clamp((.55 - gap) / .3, 0, 1), k = u * u * (3 - 2 * u) * .5; return { x: lm[8].x + (lm[4].x - lm[8].x) * k, y: lm[8].y + (lm[4].y - lm[8].y) * k, k }; }
  /** The whole picture was searched. Feeds the hands it knows, unless a newer reading came in, and starts following new ones. all: a hand not found counts as missed. */
  update(hands, aspect, now, deep = [], all = true) {
    this.aspect = aspect;
    const free = new Set(this.tracks), seen = hands.map((lm, n) => this.look(lm, deep[n], aspect)), done = new Set(), low = s => atEdge(s, EDGE.start);
    const only = this.tracks.length === 1 && this.tracks[0].miss > 0 && seen.filter(s => !low(s)).length === 1, pairs = seen.flatMap(s => this.tracks.map(t => ({ s, t, d: this.gap(t, s, aspect, now) }))).sort((a, b) => a.d - b.d);
    for (const { s, t, d: dist } of pairs) if (!done.has(s) && free.has(t) && dist < this.reach(t, now, only && !low(s)) && !(low(s) && !low(this.was(t, now)) && dist > .15)) { done.add(s); free.delete(t); if (all || now > t.at + .02 && t.miss) this.feed(t, s, now); }
    for (const s of seen) if (!done.has(s) && !low(s) && this.tracks.length < 2 && !this.tracks.some(t => this.gap(t, s, aspect, now) < s.span * .5)) { const t = { id: 'h' + nextId++, at: now - 1 / 30, pose: new Pose(), miss: 0, vx: 0, vy: 0 }; this.tracks.push(t); this.feed(t, s, now); t.vx = t.vy = 0; }
    if (all) for (const t of free) t.miss++; return this.list(now);              // gone only after several looks without it, so a slow computer never drops the hand
  }
  /** How far from where it should be a hand may turn up and still be the same one: further, the longer nobody has seen it. only: one hand is missing and one is found, so who else could it be? */
  reach(t, now, only = false) { const d = Math.abs(now - t.at); return only ? Math.min(1.3, .17 + d * 2.6) : Math.min(.55, .17 + d * (this.flowing !== undefined && t.sure ? .5 : 2.2)); }
  /** One tracker's answer about the hand it follows; lm is null when it was not in the cut-out. */
  follow(id, lm, aspect, now, w) {
    const t = this.tracks.find(t => t.id === id); if (!t) return this.list(now); if (!lm) t.miss++; else if (now > t.at) {
      const s = this.look(lm, w, aspect), other = this.tracks.find(o => o !== t && this.gap(o, s, aspect, now) < s.size * .35 && Math.abs(now - o.at) < .2);
      if (other) t.miss++; else this.feed(t, s, now);                            // it slid over to the other hand: that one is taken
    } return this.list(now);
  }
  gap(t, s, aspect, now) { const p = this.was(t, now); return Math.hypot((s.x - p.x) * aspect, s.y - p.y); }
  was(t, now) { return t.palm.was(now); }
  /** Where the finder has just seen a hand, for the flow to go on from there. Each only once. */
  seeds() { const out = []; for (const t of this.tracks) if (t.seed) { out.push(t.seed); t.seed = null; } return out; }
  /** The flow saw the hands move: between two looks of the finder, and where blur defeats it, this is what the pointer follows. */
  went(list, now) {
    this.flowing = now; const aspect = this.aspect || 1.78; for (const h of list) {
      const t = this.tracks.find(t => t.id === h.id), l = h.steps.at(-1), from = h.from / 1000; if (!t || !l) continue; t.off = l.off; t.flowedAt = now; for (const q of h.steps) if (q.at / 1000 > (t.grownAt ?? 0) + 5e-4) { t.grown = (t.grown || 0) + (q.z || 0); t.grownAt = q.at / 1000; }      // each picture counts once
      t.palm.went(from, h.steps.map(q => ({ at: q.at / 1000, x: q.x, y: q.y, off: q.off, bad: q.bad })), l.v, aspect); t.tip.went(from, h.steps.map(q => ({ at: q.at / 1000, x: q.tx, y: q.ty, off: q.toff })), l.tv, aspect); t.vx = t.palm.vx; t.vy = t.palm.vy; t.sure = l.off < 14;
    } return this.list(now);
  }
  /** Is a hand moving fast? Then the mouth can wait. */
  busy() { return this.tracks.some(t => Math.hypot(t.vx, t.vy) > .25 || t.miss); }
  leaving(t) { const p = t.palm.now, x = p.x + t.vx * .12, y = p.y + t.vy * .12; return x < .04 || x > .96 || y < .02 || y > EDGE.start; }
  list(now) {
    this.tracks = this.tracks.filter(t => (!t.miss || t.miss < 3 || now - t.at < (this.leaving(t) ? LOST.edge : LOST.mid)) && !(t.at - t.edge > EDGE.after));
    return this.tracks.map(t => { const p = t.palm.now, q = t.tip.now, { closed, fist, point, two, open } = t.pose, tip = { x: q.x, y: q.y }; t.x = p.x; t.y = p.y; return { id: t.id, x: p.x, y: p.y, at: p.at, palm: open > 2 && !closed, closed, fist: closed && fist, point, two, tip, rawX: p.x, rawY: p.y, rawTip: tip, fix: t.palm.fix, fixTip: t.tip.fix, near: t.near, grown: now - (t.flowedAt ?? -9) < .5 ? t.grown : undefined, seen: t.at, gap: t.gap, ghost: t.miss > 2 && now - t.at > LOST.ghost }; });
  }
  /** The square to search for a hand at a given moment, in fractions of the picture's height: where it is going, with room around it. */
  cut(id, now, aspect) {
    const t = this.tracks.find(t => t.id === id); if (!t) return null; const p = this.was(t, now), d = Math.min(.2, Math.max(0, now - (p.at ?? t.at))), go = Math.exp(-d / .3) * d, want = t.span * 2.1 + Math.hypot(t.vx, t.vy) * .03;
    t.side = t.side ? t.side + (want - t.side) * .08 : want;                     // changes size slowly: the finder remembers where the hand was in the last square
    return { x: (p.x + t.cx + t.vx * go) * aspect, y: p.y + t.cy + t.vy * go, side: Math.min(1.1, Math.max(.26, t.side + Math.max(0, t.miss - 3) * .08)) };
  }
  feed(t, s, now) {
    const dt = Math.max(.004, now - t.at), aspect = this.aspect || 1.78, alone = !(now - (t.flowedAt ?? -9) < .5), lost = t.miss > 0; t.at = now; t.miss = 0; let sure = true; if (!atEdge(s, EDGE.rest) || Math.hypot(t.vx, t.vy) > EDGE.still || t.edge === undefined) t.edge = now; t.cx = s.cx - s.x; t.cy = s.cy - s.y; t.span = t.span ? t.span + (s.span - t.span) * .4 : s.span; t.near = s.near; t.gap = s.gap;
    const first = !t.palm; if (first) { const a = this.act(s.lm, s.flat); t.palm = new Spot(s.x, s.y, now); t.tip = new Spot(a.x, a.y, now); }
    else if (alone) { t.palm.set(s.x, s.y, now); t.vx = t.palm.vx; t.vy = t.palm.vy; }      // no flow (yet): the finder's word alone
    else sure = t.palm.read(s.x, s.y, now, aspect);
    const go = Math.hypot(t.vx * aspect, t.vy); t.pose.read(s.fingers, s.gap, (sure ? 1 : .5) / (1 + Math.min(.6, Math.max(0, go - .6) * .4)), lost ? Math.min(dt, .06) : dt, go > .9);      // a blurred hand is read less surely
    if (!first && (t.pose.point && s.fingers[0] < .4 || t.pose.closed && s.gap > .45 && !t.pose.fist)) return;      // still writing, but this look says the finger is folded: it is wrong, and so is its fingertip
    const a = this.act(s.lm, s.flat, t.pose.point || t.pose.two), good = first || (alone ? (t.tip.set(a.x, a.y, now), true) : t.tip.read(a.x, a.y, now, aspect)); if (!sure || !good) return;
    t.seed = { id: t.id, at: now * 1000, lm: s.lm.map(p => [p.x, p.y]), pinch: a.k * 2, v: t.palm.pace(now), tv: t.tip.pace(now) };      // the flow goes on from here, with this shape of hand
  }
}
