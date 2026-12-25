/** Sees a hand going round an upright axis, like winding a string of lights round a tree: left, away, right, near, again and again, climbing or sinking as it likes.
 *  From the front that is a swing to the left and right, with the hand growing while it comes nearer and shrinking while it goes away, a quarter turn out of step. That is what tells it from waving, wiping,
 *  writing and circles drawn flat against the screen, where the hand stays about equally far away.
 *  Places are in screen units (720 tall), grown is how much bigger the hand has become so far (.1 = ten percent), times are in seconds. No browser parts here, so it can be tested. */
export const WIND = { keep: 2.4, slow: .33, fast: 2.7, swing: 30, wide: 340, lens: 1190, round: .24, long: 2.8, deep: .012, upright: .55, sure: .6, still: .2, hold: .45 };
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = a => a - TAU * Math.round(a / TAU), good = v => clamp(v, 0, 1);

export class Winder {
  constructor() { this.path = []; this.reset(); }
  reset() { this.path.length = 0; this.on = false; this.belief = 0; this.out = null; this.f = null; this.gain = 0; this.phase = undefined; this.doubt = 0; }
  /** A new place of the hand, once per camera picture. strict: be harder to convince, where the hand may well be doing something else. */
  add(t, x, y, grown, strict = false) {
    const P = this.path, l = P.at(-1); if (l && t <= l.t + .004) return; if (l && t - l.t > .5) this.reset(); this.strict = strict; P.push({ t, x, y, grown: grown ?? NaN, near: NaN }); while (P.length && t - P[0].t > WIND.keep) P.shift(); this.judge(t);
  }
  /** How big a metre looked at some moment already added. Only for browsers where the pictures themselves cannot be compared: these readings are late and rough. */
  size(t, near) { let b = null; for (const p of this.path) if (!b || Math.abs(p.t - t) < Math.abs(b.t - t)) b = p; if (b && near > 0 && Math.abs(b.t - t) < .03) b.near = Math.log(near); }
  /** Fits one slow wave to the way from side to side, over about the last one and a half turns, for several speeds, and keeps the best. Then asks whether the hand came nearer and went away in the same rhythm, a quarter turn apart. */
  judge(t) {
    const P = this.path, n = P.length; if (n < 9 || t - P[0].t < .36) return this.think(0, t); let best = null;
    for (let i = 0, f = this.f ? this.f * .8 : WIND.slow; i < (this.f ? 9 : 16); i++, f *= this.f ? 1.055 : 1.15) { const w = this.fit(P, t, f, 'x'); if (w && (!best || w.left < best.left)) best = { ...w, f }; }
    if (!best) { this.f = null; return this.think(0, t); } const { f, a, b, m, left, all } = best, size = Math.hypot(a, b), rough = P.filter(p => p.grown === p.grown).length < n * .7, z = this.fit(P, t, f, rough ? 'near' : 'grown'), y = this.fit(P, t, f, 'y'), around = 1 - left / Math.max(1e-6, all);
    // x = m + a sin(wt) + b cos(wt), so now it stands at the angle whose sine is x. deep: how much of the coming and going is a quarter turn from that, slant: how much goes in step with it. upright: the ring lies nearer to flat on the floor than to flat on the screen.
    const at = Math.atan2(b, a), c = Math.cos(at), s = Math.sin(at), deep = z ? z.b * c - z.a * s : 0, slant = z ? z.a * c + z.b * s : 0, rest = z ? Math.sqrt(z.left) : 1, big = Math.abs(deep), rise = y ? Math.abs(y.b * c - y.a * s) : 0;
    const seen = (t - P[0].t) * f, ratio = big * WIND.lens / Math.max(1, size), upright = big * WIND.lens / Math.max(1, rise), clear = big / Math.max(rough ? .035 : .006, rest);
    // Going round never stops: at the sides the hand comes nearer or goes away fastest, in front and at the back it moves sideways fastest. lively: how far round it really went just now, against how far it should have.
    const q = P.at(-1), r = P.findLast(p => t - p.t > clamp(.22 / f, .19, .42)), lively = rough || !r ? 1 : Math.hypot((q.x - r.x) / Math.max(1, size), (q.grown - r.grown) / Math.max(.01, big)) / (2 * Math.sin(Math.min(1.4, Math.PI * f * (t - r.t))));
    const sure = good((lively - .3) / .25) * good((around - .55) / .3) * good((size - WIND.swing * .75) / (WIND.swing * .5)) * good((WIND.wide - size) / 60) * good((ratio - WIND.round) / .2) * good((WIND.long + .6 - ratio) / .6) * good((upright - WIND.upright) / .4) * good((clear - (rough ? 1.1 : .9)) / .9) * good((big / Math.max(1e-6, Math.abs(slant)) - .45) / .4) * good((big - WIND.deep) / WIND.deep) * good((WIND.fast * 1.1 - f) / .3) * good((seen - .45) / .4);
    this.wave = { f, m, size, at, way: deep > 0 ? 1 : -1, y: P.at(-1).y, around, deep, slant, rest, ratio, upright, clear, seen, sure }; this.f = sure > .3 ? f : null; this.think(sure, t);
  }
  /** Weighted least squares for one speed, with a steady drift, so a hand that wanders while it circles is still understood. Newer places count more. */
  fit(P, t, f, key) {
    const w = TAU * f, far = Math.min(WIND.keep, 1.4 / f), M = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], R = []; let n = 0, k = 0, sum = 0, last = -1e9;
    for (const p of P) { const v = p[key], d = p.t - t; if (-d > far || v !== v) continue; const g = 1 - .55 * (-d / far), r = [1, Math.sin(w * d), Math.cos(w * d), d / far, v, g]; R.push(r); n += g; k++; sum += g * v; last = d; for (let i = 0; i < 4; i++) for (let j = i; j < 5; j++) M[i][j] += g * r[i] * r[j]; }
    if (k < 8 || last < -.35) return null; for (let i = 1; i < 4; i++) for (let j = 0; j < i; j++) M[i][j] = M[j][i]; for (let i = 0; i < 4; i++) M[i][i] += (i === 3 ? .01 : 1e-4) * n;
    for (let i = 0; i < 4; i++) { if (Math.abs(M[i][i]) < 1e-12) return null; for (let j = 0; j < 4; j++) if (j !== i) { const q = M[j][i] / M[i][i]; for (let c = i; c < 5; c++) M[j][c] -= q * M[i][c]; } } const [m, a, b, u] = M.map((r, i) => r[4] / r[i]), mean = sum / n; let left = 0, all = 0;
    for (const [, s, c, d, v, g] of R) { left += g * (v - m - a * s - b * c - u * d) ** 2; all += g * (v - mean) ** 2; } return { a, b, m, left: left / n, all: all / n };
  }
  think(sure, t) {
    const dt = clamp(t - (this.last ?? t), 0, .2); this.last = t; this.belief += (sure - this.belief) * (1 - Math.exp(-dt / (sure > this.belief ? .1 : .3))); const was = this.on, W = this.wave; this.on = was ? this.belief > WIND.still : this.belief > (this.strict ? .88 : WIND.sure); if (!this.on || !W) { if (was) this.ended = t; this.on = false; this.out = null; this.phase = undefined; return; }
    const goal = way => way > 0 ? W.at : Math.PI - W.at; if (this.phase === undefined) { this.phase = goal(W.way); this.way = W.way; this.owed = t - (this.ended ?? -9) > 2 ? clamp(W.seen, .4, .9) * TAU : 0; this.t = t; this.doubt = 0; }      // while it was making up its mind, most of a turn went by: that counts too, but not again after every short doubt
    if (W.way !== this.way && sure > .5) { this.doubt += dt; if (this.doubt > .3) { this.way = W.way; this.phase = goal(W.way); this.doubt = 0; } } else this.doubt = 0;
    const speed = W.f * TAU, step = this.way * speed * (t - this.t) * good(sure * 3); this.t = t; const next = this.phase + step + turn(goal(this.way) - this.phase - step) * .35, gone = Math.max(0, (next - this.phase) * this.way); this.phase = next;
    const more = Math.min(this.owed, dt * TAU * 1.5); this.owed -= more; this.gain += gone + more; this.speed = speed; this.out = { way: this.way, angle: turn(this.phase), x: W.m, y: W.y };
  }
  /** Asked once per drawn frame: how far round since the last time, which way (1: near, right, far, left), and where it is now (0 near, a quarter turn right). null while the hand is doing something else. now: the page's clock, ahead of the last picture. */
  take(now) { if (!this.on || !this.out || now - this.last > WIND.hold) { this.gain = 0; return null; } const turned = this.gain; this.gain = 0; const ahead = clamp(now - this.last, 0, .06) * this.speed; return { turn: turned, way: this.out.way, angle: turn(this.out.angle + this.out.way * ahead), x: this.out.x, y: this.out.y }; }
}
