import { C } from './config.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Turns camera readings (few, uneven, and already old when they arrive) into smooth motion at any frame rate.
 *  Each direction is followed by a Kalman filter that knows place, speed and push (the push dies away): it judges how much to trust a reading and says where the hand is by now.
 *  A spring then draws the hand there, so it never jumps. The numbers in C.hand were picked by simulation: tests/manual/hand-bench.mjs. */
export class Axis {
  constructor(x, how = C.hand) { this.how = how; this.x = x; this.v = 0; this.a = 0; this.P = [[9, 0, 0], [0, 4e4, 0], [0, 0, 1e6]]; }
  read(z, dt) {
    const { q, tau, shake } = this.how, e = Math.exp(-dt / tau), F = [[1, dt, tau * dt - tau * tau * (1 - e)], [0, 1, tau * (1 - e)], [0, 0, e]], s = F.map(f => f[0] * this.x + f[1] * this.v + f[2] * this.a);
    const FP = F.map(f => [0, 1, 2].map(j => f[0] * this.P[0][j] + f[1] * this.P[1][j] + f[2] * this.P[2][j])), P = FP.map(f => F.map(h => f[0] * h[0] + f[1] * h[1] + f[2] * h[2])); P[2][2] += q * q * (1 - e * e); P[1][1] += q * q * dt * dt * .1;
    const S = P[0][0] + shake * shake, K = P.map(r => r[0] / S), off = z - s[0]; [this.x, this.v, this.a] = s.map((v, i) => v + K[i] * off); this.P = P.map((r, i) => r.map((v, j) => v - K[i] * P[0][j]));
  }
  /** Where it should be d seconds after the last reading. */
  after(d) { const { tau, damp } = this.how, e = Math.exp(-d / tau), f = Math.exp(-d / damp); return this.x + this.v * damp * (1 - f) + this.a * (tau * d - tau * tau * (1 - e)) * f; }
}
export function reading(o, p) {
  o.kx ||= new Axis(o.nx, o.how); o.ky ||= new Axis(o.ny, o.how);
  if (p.fix) { if (o.fix) { o.kx.x += p.fix.x - o.fix.x; o.ky.x += p.fix.y - o.fix.y; } o.fix = p.fix; }                  // it was found to be elsewhere all along: go there, but that says nothing about its speed
  if (p.at !== undefined && p.at === o.at) return;
  const gap = clamp(p.at === undefined ? o.age : p.at - o.at, .004, .4); o.kx.read(p.x, gap); o.ky.read(p.y, gap);
  o.nx = p.x; o.ny = p.y; o.at = p.at; o.age = p.late || 0;
}
/** how: numbers that differ from C.hand. */
export const glider = (p, how) => ({ how: how ? { ...C.hand, ...how } : C.hand, x: p.x, y: p.y, nx: p.x, ny: p.y, vx: 0, vy: 0, at: p.at, age: p.late || 0, fix: p.fix });
export function glide(o, dt) {
  o.age += dt; o.kx ||= new Axis(o.nx, o.how); o.ky ||= new Axis(o.ny, o.how); const H = o.how || C.hand, { kx, ky } = o, d = Math.min(H.late, o.age), m = clamp((Math.hypot(kx.v, ky.v) - H.rest) / H.wake, 0, 1), live = m * m * (3 - 2 * m);   // a resting hand is held still
  const w = H.calm + (H.follow - H.calm) * live, on = live * Math.exp(-o.age / H.damp), gx = kx.x + (kx.after(d) - kx.x) * live, gy = ky.x + (ky.after(d) - ky.x) * live;
  o.vx += (w * w * (gx - o.x) + 2 * w * (kx.v * on - o.vx)) * dt; o.vy += (w * w * (gy - o.y) + 2 * w * (ky.v * on - o.vy)) * dt; o.x += o.vx * dt; o.y += o.vy * dt;
}
/** A throw is over before the open hand is noticed. So a hand remembers how fast it went (gather, every step), and what it lets go of flies with the fastest it was just now,
 *  or a little longer ago while it still swings through (flung). A hand that has come to rest puts things down. */
export function gather(o, vx, vy, t) { const v = Math.hypot(vx, vy); if (!o.peak || v > o.peak.v || t - o.peak.t > .5) o.peak = { v, vx, vy, t }; }
export function flung(o, vx, vy, t) { const v = Math.hypot(vx, vy), p = o.peak; return p && (t - p.t < .22 || t - p.t < .5 && v > p.v * .18) ? p : { v, vx, vy }; }
/** Where a closed hand holds a thing: at finger and thumb, but moving with the knuckles. The way from one to the other follows slowly, for a turning wrist,
 *  so fingers that spring open do not fling the thing. o: remembered between calls; null it when the hand has opened. */
export function hold(o, palm, tip, dt) { const x = tip.x - palm.x, y = tip.y - palm.y; if (!o) return { x, y }; const k = 1 - Math.exp(-dt / .35); o.x += (x - o.x) * k; o.y += (y - o.y) * k; return o; }
