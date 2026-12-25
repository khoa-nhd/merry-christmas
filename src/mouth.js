import { C } from './config.js';
/** Watches one face and says when it is breathing on the glass: mouth wide open, held a moment. */
export class Mouth {
  constructor() { this.reset(); }
  reset() { this.on = false; this.since = null; this.x = this.y = null; this.at = -9; this.strength = 0; this.size = 1; this.tall = .4; }
  /** f: {up, low, left, right, top, chin} as {x,y} in [0,1], or null when no face was found. */
  update(f, aspect, now) {
    const M = C.mouth; if (!f) { if (now - this.at > .5) this.reset(); return this; }
    const d = (a, b) => Math.hypot((a.x - b.x) * aspect, a.y - b.y), gap = d(f.up, f.low), wide = gap / Math.max(.001, d(f.left, f.right)), tall = Math.max(.02, d(f.top, f.chin)), part = gap / tall;
    const open = this.on ? wide > M.shut && part > M.shutFace : wide > M.open && part > M.openFace;
    if (!open) { this.on = false; this.since = null; } else { this.since ??= now; if (now - this.since >= M.hold) this.on = true; }
    const x = (f.up.x + f.low.x) / 2, y = (f.up.y + f.low.y) / 2, k = this.x === null ? 1 : .55; this.x = this.x === null ? x : this.x + (x - this.x) * k; this.y = this.y === null ? y : this.y + (y - this.y) * k; this.at = now;
    this.strength = Math.min(1.15, .7 + (wide - M.shut) * .8); this.tall = tall; this.size = Math.max(.65, Math.min(1.35, tall / .36)); return this;
  }
}
