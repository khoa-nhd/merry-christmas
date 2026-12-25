/** Decides who looks at the next picture, and for how many hands. No browser parts here, so it can be tested.
 *  Two finders on the processor share the work (a third, measured on 16 cores, read no more often and answered 10 ms later). On the graphics card every step waits for a beat of the screen (measured in Chrome: 100 ms an answer), so that one only joins when the processor is overloaded. */
export class Crew {
  constructor(n) { this.men = Array.from({ length: n }, () => ({ ready: false, busy: false, ms: 60, sent: 0 })); this.last = -1; this.pair = -1e9; this.scout = -1e9; }
  /** Index of a free finder, or -1. One far slower than the best is only tried now and then. */
  free(now) {
    const up = this.men.filter(m => m.ready), best = Math.min(...up.map(m => m.ms)); let pick = -1;
    this.men.forEach((m, i) => { if (m.ready && !m.busy && (m.ms < best * 2.5 || now - m.sent > 1500) && (pick < 0 || m.ms < this.men[pick].ms)) pick = i; });
    return pick;
  }
  /** Marks it busy; true when it should look for both hands: while two are around, else a quick check twice a second. */
  send(i, now) { const m = this.men[i]; m.busy = true; m.sent = now; if (now - this.pair < 700) return true; if (now - this.scout > 500) { this.scout = now; return true; } return false; }
  /** An answer came back. False when a newer picture was already answered, so this one is of no use. */
  answer(i, { at, ms, both, found }) {
    const m = this.men[i]; m.busy = false; if (both === false || found === 2) m.ms += (ms - m.ms) * .25; if (at <= this.last) return false;
    this.last = at; if (found === 2) this.pair = at; return true;
  }
  /** The quick finder sees one hand only. While a second is known to be there, its answer must not make that one vanish. */
  partial(both, found, at) { return !both && found < 2 && at - this.pair < 250; }
}
