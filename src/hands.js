import { HandTracks } from './gesture.js';
import { Mouth } from './mouth.js';
import { Crew } from './crew.js';

/** The part of the camera picture we use: the bottom is cropped so a hand can reach the snow while still in frame. */
export const VIEW = { top: .03, bottom: .80 };
export function videoBox(vw, vh, W, H) {
  const s = Math.max(W / vw, H / ((VIEW.bottom - VIEW.top) * vh));
  return { w: vw * s, h: vh * s, left: (W - vw * s) / 2, top: H / 2 - (VIEW.top + VIEW.bottom) / 2 * vh * s };
}

/** The square of the picture to search for a face: around the last one, or else the middle, left and right in turn. */
export function faceCut(m, W, H, tries = 0) {
  const full = Math.min(W, H), side = m.x === null ? full : Math.max(full * .4, Math.min(full, m.tall * H * 2.6)), at = [.5, .3, .7][tries % 3], clamp = (v, hi) => Math.round(Math.max(0, Math.min(hi, v)));
  return { x: clamp((m.x === null ? at : m.x) * W - side / 2, W - side), y: clamp((m.x === null ? .5 : m.y - m.tall * .2) * H - side / 2, H - side), side: Math.floor(side) };
}

export class HandCamera {
  constructor(video, onHands, onFace = () => {}) { this.video = video; this.onFace = onFace; this.mouth = new Mouth(); this.onHands = onHands; this.tracks = new HandTracks(); this.ms = 0; this.count = { cam: 0, reads: 0, lag: 0 }; this.health = null; this.light = false; }
  async start() {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 }, facingMode: 'user' }, audio: false });
    this.stream = stream; this.video.srcObject = stream; await this.video.play();
    try { await this.load(); } catch (e) { this.stop(); throw e; }
    this.loop(); this.loadFace();
  }
  /** The mouth comes second: hands never wait for it, and still work without it. */
  loadFace() {
    const w = this.faceWorker = new Worker(new URL('./face-worker.js', import.meta.url), { name: this.faceOn || 'CPU' }); this.faceBusy = true; this.faceAt = 0;
    w.onmessage = ({ data }) => {
      this.faceBusy = false; if (data.error) return console.warn('face', data.error); if (data.ready) return this.onFace();
      this.faceMs = data.ms; this.mouth.update(data.mouth, this.aspect, data.at / 1000);
    };
  }
  async lookFace(v) {
    const at = performance.now(); if (this.faceBusy || at - this.faceAt < (this.mouth.since === null ? 140 : 100) * (this.light ? 1.8 : 1)) return; this.faceBusy = true; this.faceAt = at;      // now and then is enough for a mouth, and keeps the hands quick
    const W = v.videoWidth, H = v.videoHeight, q = faceCut(this.mouth, W, H, this.tries = this.mouth.x === null ? (this.tries || 0) + 1 : 0);
    try { const image = await createImageBitmap(v, q.x, q.y, q.side, q.side, { resizeWidth: 320, resizeHeight: 320 }); this.faceWorker.postMessage({ image, at, cut: { x: q.x / W, y: q.y / H, w: q.side / W, h: q.side / H } }, [image]); } catch { this.faceBusy = false; }
  }
  /** The graphics card helps out only when the processor can't keep up. */
  spare() { if (this.stream && !this.workers[2]) this.hire(2, 'GPU'); }
  /** Ready as soon as one finder is; the other joins when it can, and either is enough. */
  load() {
    const crew = this.crew = new Crew(3); this.workers = [];
    return new Promise((ok, no) => {
      let failed = 0; const timer = setTimeout(() => no(new Error('Hand tracking took too long to load')), 60000), fail = m => { console.warn('hands', m); if (++failed === 2) this.hire(2, 'GPU'); if (failed === 3) { clearTimeout(timer); no(new Error(m)); } };
      this.hire = (i, name) => {
        const w = this.workers[i] = new Worker(new URL('./hand-worker.js', import.meta.url), { name });
        w.onerror = e => { crew.men[i].ready = false; fail(e.message); };
        w.onmessage = ({ data }) => {
          if (data.error) return fail(data.error); if (data.ready) { crew.men[i].ready = true; clearTimeout(timer); return ok(); }
          if (data.warn) console.warn(data.warn); const found = data.hands.length, use = crew.answer(i, { at: data.at, ms: data.ms, both: data.both, found }) && !crew.partial(data.both, found, data.at);
          if (this.fresh) this.look(); if (!use || !this.stream) return;
          this.ms += (data.ms - this.ms) * .2; this.count.reads++; this.count.lag += performance.now() - data.at; this.onHands(this.tracks.update(data.hands, this.aspect, data.at / 1000, data.deep));
        };
      };
      this.hire(0, 'CPU'); this.hire(1, 'CPU');
    });
  }
  /** Give the newest camera picture to whoever is free. */
  async look() {
    const v = this.video, now = performance.now(), i = this.stream && v.videoWidth && !document.hidden ? this.crew.free(now) : -1; if (i < 0) return;
    this.fresh = false; this.aspect = v.videoWidth / v.videoHeight; const both = this.crew.send(i, now);
    try { const image = await createImageBitmap(v, { resizeWidth: 512, resizeHeight: Math.round(512 / this.aspect) }); this.workers[i].postMessage({ image, at: now, both }, [image]); } catch { this.crew.men[i].busy = false; }
  }
  loop() {
    const v = this.video, tick = () => { if (!this.stream) return; this.fresh = true; this.count.cam++; this.look(); if (v.videoWidth && !document.hidden) this.lookFace(v);
      v.requestVideoFrameCallback ? v.requestVideoFrameCallback(tick) : requestAnimationFrame(tick); };
    tick();
  }
  /** Call every couple of seconds with the time since the last call. Says how the camera and the tracking are keeping up. */
  check(secs) { const c = this.count; this.count = { cam: 0, reads: 0, lag: 0 }; return this.health = { cam: c.cam / secs, reads: c.reads / secs, ms: this.ms, lag: c.reads ? c.lag / c.reads : 0 }; }
  /** Webcams often manage their full speed only in a smaller picture. */
  async smaller() { try { await this.stream?.getVideoTracks()[0].applyConstraints({ width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 30 } }); } catch (e) { console.warn(e); } }
  stop() { this.mouth.reset(); this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; this.workers?.forEach(w => w.terminate()); this.faceWorker?.terminate(); this.video.srcObject = null; }
}
