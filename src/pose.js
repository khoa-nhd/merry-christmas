/** What a hand is doing: open, a fist, a pinch, one finger or two. Each look at the hand gives a chance for every pose; the belief gathers them over time.
 *  Clear looks change its mind in two (under a tenth of a second); one or two wrong ones, or a blurred moment, do not. No browser parts here. */
export const POSE = { bend: .8, width: .04, enter: .35, exit: .42, soft: .032, doubt: .03, change: .05, yes: .8, no: .2, hold: .45, flick: .7 };
export const NAMES = ['open', 'fist', 'pinch', 'point', 'two'];
const sig = v => 1 / (1 + Math.exp(-v)), mid3 = (a, b, c) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));
/** How stretched each of the four fingers is, 0 to 1. The length from knuckle to tip against the length along the joints works whichever way a finger points, also straight at the camera.
 *  Without the 3D hand: how far the tip is from the wrist against the middle joint. */
export function stretched(lm, w, aspect) {
  if (w) { const d = (a, b) => Math.hypot(w[a].x - w[b].x, w[a].y - w[b].y, w[a].z - w[b].z); return [5, 9, 13, 17].map(k => sig((d(k, k + 3) / Math.max(1e-6, d(k, k + 1) + d(k + 1, k + 2) + d(k + 2, k + 3)) - POSE.bend) / POSE.width)); }
  const d = (a, b) => Math.hypot((lm[a].x - lm[b].x) * aspect, lm[a].y - lm[b].y); return [5, 9, 13, 17].map(k => sig((d(k + 3, 0) / Math.max(1e-6, d(k + 1, 0)) - 1.02) / .035));
}
/** The chance of each pose from one look. gap: thumb tip to index tip in hand sizes. closed: is it closed now? Then it takes a wider gap to open. */
export function chances([a, b, c, d], gap, closed) {
  const m = mid3(b, c, d), near = sig(((closed ? POSE.exit : POSE.enter) - gap) / POSE.soft), far = 1 - near, fist = (1 - a) * (1 - b) * (1 - m);
  return [(.25 + .75 * a) * m * Math.max(c, d) * far, fist, near * (1 - fist), a * (1 - b) * (1 - Math.min(c, d)) * far, a * b * (1 - Math.max(c, d)) * far];
}
export class Pose {
  constructor() { this.b = [.6, .1, .1, .1, .1]; this.closed = this.fist = this.point = this.two = false; this.open = 0; }
  /** When looks come rarely, on a busy computer, each one counts for more: waiting for the usual two or three would take half a second.
   *  trust: 1 for a sharp picture, less while the hand is a blur. dt: seconds since the last look. */
  read(fingers, gap, trust = 1, dt = .045, flick = false) {
    const L = chances(fingers, gap, this.closed), rare = Math.max(0, Math.min(1, (dt - .06) / .06)), yes = POSE.yes - .32 * rare, busy = this.closed && L[1] + L[2] < .5 || this.point && L[3] < .5; if (busy) trust *= Math.max(flick ? POSE.flick : POSE.hold, .85 * rare);      // dropping a thing or lifting the pen by mistake is worse than doing it a moment late
    const n = NAMES.length, change = Math.min(.3, POSE.change * Math.max(.6, dt / .045)); let sum = 0;
    this.b = this.b.map((v, i) => { const p = (v * (1 - change) + change / n) * (L[i] + POSE.doubt) ** trust; sum += p; return p; }).map(v => v / sum);
    const [open, fist, pinch, point, two] = this.b, shut = fist + pinch; this.closed = this.closed ? shut > POSE.no : shut > yes; if (fist > pinch * 2.5) this.fist = true; else if (pinch > fist * 2.5) this.fist = false;
    this.point = !this.closed && (this.point ? point > POSE.no : point > yes); this.two = !this.closed && !this.point && (this.two ? two > POSE.no : two > yes); this.open = open > POSE.yes ? this.open + 1 : 0; return this;
  }
}
