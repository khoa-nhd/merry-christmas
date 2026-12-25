// Runs before the page: time stands still until a test moves it on. The camera is the artificial hand, the workers are the real ones, but their answers arrive when they would on the player's busy computer.
(() => {
  const RealWorker = window.Worker, RealFrame = window.VideoFrame, realTimeout = window.setTimeout.bind(window), sim = window.sim = { now: 1000, q: [], n: 0, raf: [], shot: [], realTimeout, workers: [], picture: null, looks: [45], seed: 7, waitReal: ms => new Promise(r => realTimeout(r, ms)) };
  sim.rnd = () => (sim.seed = sim.seed * 16807 % 2147483647) / 2147483647; sim.at = (t, f) => { const e = { t: Math.max(t, sim.now), n: ++sim.n, f }; sim.q.push(e); return e; };
  const real = performance.now.bind(performance); Date.now0 = real; performance.now = () => sim.now; Date.now = () => 1.7e12 + sim.now; window.setTimeout = (f, ms = 0, ...a) => sim.at(sim.now + ms, () => f(...a)).n; window.clearTimeout = n => { sim.q = sim.q.filter(e => e.n !== n); }; window.requestAnimationFrame = f => { sim.raf.push(f); return sim.raf.length; }; window.requestIdleCallback = f => window.setTimeout(f, 200); window.MediaStreamTrackProcessor = undefined;
  HTMLVideoElement.prototype.requestVideoFrameCallback = function (f) { sim.shot.push(f); return 1; };
  window.VideoFrame = function (src, o) { return new RealFrame(src instanceof HTMLVideoElement ? sim.picture : src, o); };
  navigator.mediaDevices.getUserMedia = async () => sim.picture.captureStream(30);
  window.Worker = class {
    constructor(url, o = {}) { this.name = String(url).includes('flow') ? 'flow' : o.name; this.due = []; this.free = 0; sim.workers.push(this); if (String(url).includes('face')) return; const w = this.w = new RealWorker(url, o); w.onmessage = e => { if (e.data.ready || e.data.error) return this.onmessage?.(e); this.due.shift()?.(e); }; w.onerror = e => this.onerror?.(e); }
    postMessage(m, t) {
      if (!this.w) return; if (m.drop) return this.w.postMessage(m); const flow = this.name === 'flow', r = sim.rnd(), work = flow ? (m.seed ? 4 : 6) + 4 * r : sim.looks[Math.floor(r * sim.looks.length)] * (sim.quick || 1) * (this.name === 'scout' ? 1.3 : 1), answer = new Promise(ok => this.due.push(ok)); this.w.postMessage(m, t);
      this.free = Math.max(sim.now, this.free) + work; sim.at(this.free + 1.5, async () => { const e = await answer; e.data.ms = work; this.onmessage?.({ data: e.data }); });
    } terminate() { this.w?.terminate(); }
  };
  /** Everything up to the moment t, in order. Frames are drawn 60 times a second. */
  sim.run = async (until, each = () => {}) => {
    sim.next ??= sim.now; while (true) {
      sim.q.sort((a, b) => a.t - b.t || a.n - b.n); const e = sim.q[0], t = Math.min(e ? e.t : 1e18, sim.next); if (t > until) { sim.now = until; return; } sim.now = Math.max(sim.now, t);
      if (e && e.t <= sim.next) { sim.q.shift(); await e.f(); } else { sim.next += 1000 / 60; const list = sim.raf; sim.raf = []; for (const f of list) f(sim.now); each(sim.now); if (sim.n % 7 === 0) await new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); } await null; await null;
    }
  };
})();
