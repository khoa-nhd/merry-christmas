/** Who looks at what. Trackers each follow one hand in a small square cut around where that hand should be by now, so it stays in the middle and is never outrun.
 *  The scout searches the whole picture, only as often as needed, and finds new hands. No browser parts here, so it can be tested. */
export class Crew {
  constructor(n) { this.men = Array.from({ length: n }, () => ({ ready: false, busy: false, ms: 50, id: null })); this.scout = { ready: false, busy: false, sent: -1e9 }; this.sent = new Map(); this.when = new Map(); }
  /** Jobs for this picture: [{man, id}]. Each hand at most once a picture; the one that waited longest goes first; a tracker keeps its hand when it can. */
  jobs(ids, frame, now = 0, gap = 0) {
    for (const id of this.sent.keys()) if (!ids.includes(id)) this.sent.delete(id); for (const m of this.men) if (m.busy && now - (m.since ?? now) > 2500) m.busy = false;      // its answer got lost
    const out = [], wait = ids.filter(id => this.sent.get(id) !== frame && !(now - (this.when.get(id) ?? -1e9) < gap)).sort((a, b) => (this.sent.get(a) ?? -1) - (this.sent.get(b) ?? -1));
    for (const id of wait) { const free = this.men.map((m, i) => i).filter(i => this.men[i].ready && !this.men[i].busy); if (!free.length) break; const man = free.find(i => this.men[i].id === id) ?? free.sort((a, b) => this.men[a].ms - this.men[b].ms)[0]; Object.assign(this.men[man], { busy: true, id, since: now }); this.sent.set(id, frame); this.when.set(id, now); out.push({ man, id }); }
    return out;
  }
  done(man, ms) { const m = this.men[man]; m.busy = false; m.ms += (ms - m.ms) * .2; }
  /** Nobody there: search all the time. A hand just slipped away: look at once. One hand: check for a second four times a second at first, as both mostly come up together, then twice a second. Two: hardly ever. */
  search(now, hands, slipped) { const s = this.scout; if (hands !== this.had) { this.had = hands; this.from = now; } if (s.busy && now - s.sent > 4000) s.busy = false; if (!s.ready || s.busy || now - s.sent < (hands === 0 ? 0 : slipped ? 90 : hands === 1 ? now - this.from < 3000 ? 240 : 480 : 1500)) return false; s.busy = true; s.sent = now; return true; }
}
