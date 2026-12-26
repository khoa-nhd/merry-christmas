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

/** Where the scout looks next. In the whole picture a player's hand is too small to be found again and again, so it goes through squares: left, right, middle, and beside a known hand first where that one is not. A second hand mostly comes up on the other side. */
export function searchCut(n, known, W, H) {
  const side = Math.min(W, Math.round(H * .88)), at = [.5, .25, .75], order = known.length === 1 ? (known[0].x < .5 ? [.75, .5, .75, .25] : [.25, .5, .25, .75]) : at, x = order[n % order.length]; return { x: Math.round(Math.max(0, Math.min(W - side, x * W - side / 2))), y: 0, w: side, h: side };
}

export class HandCamera {
  constructor(video, onHands, onFace = () => {}) { this.video = video; this.onFace = onFace; this.mouth = new Mouth(); this.onHands = onHands; this.tracks = new HandTracks(); this.ms = 0; this.count = { cam: 0, reads: 0, lag: 0 }; this.health = null; this.light = false; }
  async start() {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 }, facingMode: 'user' }, audio: false });
    this.stream = stream; this.video.srcObject = stream; await this.video.play();
    try { await this.load(); } catch (e) { this.stop(); throw e; }
    this.direct() || this.loop(); this.loadFace();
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
    const at = performance.now(); if (this.faceBusy || at - this.faceAt < (this.mouth.since !== null ? 100 : this.tracks.tracks.length ? 450 : 160) * (this.light ? 1.6 : 1)) return; this.faceBusy = true; this.faceAt = at;      // now and then is enough for a mouth, and keeps the hands quick
    const W = v.videoWidth, H = v.videoHeight, q = faceCut(this.mouth, W, H, this.tries = this.mouth.x === null ? (this.tries || 0) + 1 : 0);
    try { const image = await createImageBitmap(v, q.x, q.y, q.side, q.side, { resizeWidth: 320, resizeHeight: 320 }); this.faceWorker.postMessage({ image, at, cut: { x: q.x / W, y: q.y / H, w: q.side / W, h: q.side / H } }, [image]); } catch { this.faceBusy = false; }
  }
  /** Two trackers and a scout. Play starts with the scout and one tracker. */
  load() {
    const crew = this.crew = new Crew(2); this.workers = []; this.frame = 0;
    return new Promise((ok, no) => {
      let failed = 0; const timer = setTimeout(() => no(new Error('Hand tracking took too long to load')), 60000), start = () => { if (crew.scout.ready && crew.men.some(m => m.ready)) { clearTimeout(timer); ok(); } };
      const hire = (i, name, man) => {
        const w = this.workers[i] = new Worker(new URL('./hand-worker.js', import.meta.url), { name }), fail = m => { console.warn('hands', name, m); man.ready = false; if (name === 'scout' || ++failed === 2) { clearTimeout(timer); no(new Error(m)); } }; w.onerror = e => fail(e.message);
        w.onmessage = ({ data }) => {
          if (data.error) return fail(data.error); if (data.ready) { man.ready = true; return start(); } if (data.warn) console.warn(data.warn);
          const at = data.at / 1000, T = this.tracks; if (name === 'scout') crew.scout.busy = false; else crew.done(i, data.ms); if (!this.stream) return;
          const list = name === 'scout' ? T.update(data.hands, this.aspect, at, data.deep, false) : T.follow(data.id, data.hands[0] || null, this.aspect, at, data.deep[0]);
          if (name !== 'scout') { this.ms += (data.ms - this.ms) * .2; this.count.reads++; this.count.lag += performance.now() - data.at; } for (const seed of T.seeds()) this.flow?.postMessage({ seed, page: performance.now() }); this.onHands(list); this.look();
        };
      };
      const f = this.flow = new Worker(new URL('./flow-worker.js', import.meta.url), { type: 'module', name: 'flow' }); this.flowBusy = false; f.onerror = e => { console.warn('flow', e.message); this.flow = null; };      // without it the finders do it alone
      f.onmessage = ({ data }) => { if (data.pic) return this.arrive(data.pic, data.at); if (data.lost) { console.warn('camera stream', data.lost); return this.indirect(); } if (!data.seed) this.flowBusy = false; if (data.warn) console.warn('flow', data.warn); if (!this.stream || !data.at) return; if (!data.seed) { this.flowMs = (this.flowMs || data.ms) * .9 + data.ms * .1; this.flowKind = data.kind; } this.onHands(this.tracks.went(data.hands, data.at / 1000)); if (!this.straight && this.flowed !== this.frame) this.follow(); };
      hire(0, 'track', crew.men[0]); hire(1, 'track', crew.men[1]); hire(2, 'scout', crew.scout);
    });
  }
  /** The flow reads the camera itself, where the browser can do that, and hands each picture on. */
  direct() {
    if (!this.flow || !self.MediaStreamTrackProcessor) return false; try { const readable = new MediaStreamTrackProcessor({ track: this.stream.getVideoTracks()[0], maxBufferSize: 2 }).readable; this.flow.postMessage({ stream: readable, page: performance.now() }, [readable]); } catch (e) { console.warn('camera stream', e); return false; }
    this.straight = true; const S = this.stream; setTimeout(() => { if (this.stream === S && !this.pic) this.indirect(); }, 3000); return true;
  }
  indirect() { if (!this.straight || !this.stream) return; this.straight = false; this.flow?.postMessage({ halt: true }); this.pic?.close(); this.pic = null; this.flowBusy = false; this.loop(); }
  arrive(pic, at) { if (!this.straight || !this.stream) return pic.close(); this.pic?.close(); this.pic = pic; this.frameAt = at; this.frame++; this.count.cam++; this.follow(); this.look(); if (!document.hidden) this.lookFace(this.video); }
  /** Every picture goes past the flow, hand or no hand, so it knows the last half second when one turns up. When it reads the camera itself it needs no help. */
  follow() { if (!this.flow || this.straight || this.flowBusy || !this.video.videoWidth || document.hidden) return; this.flowBusy = true; this.flowed = this.frame; const at = this.frameAt; try { const image = new VideoFrame(this.video, { timestamp: at * 1000 }); this.flow.postMessage({ image, at }, [image]); } catch (e) { this.flowBusy = false; this.flow = null; } }
  /** Give the newest picture to whoever has nothing to do. */
  look() {
    const v = this.video, W = v.videoWidth, H = v.videoHeight, { crew, tracks: T } = this; if (!this.stream || !W || document.hidden || !this.frame) return; this.aspect = W / H; const at = this.frameAt;
    for (const { man, id } of crew.jobs(T.tracks.map(t => t.id), this.frame, performance.now(), !this.flow ? 0 : T.tracks.length > 1 || this.light ? 42 : 30)) { const c = T.cut(id, at / 1000, this.aspect), side = c.side * H; this.give(man, { x: c.x * H - side / 2, y: c.y * H - side / 2, w: side, h: side, to: 288 }, at, id, () => { crew.men[man].busy = false; }); }
    if (crew.search(performance.now(), T.tracks.length, T.tracks.some(t => t.miss > 1))) this.give(2, { ...searchCut(this.searched = (this.searched || 0) + 1, T.tracks.map(t => t.palm.now), W, H), to: 320 }, at, null, () => { crew.scout.busy = false; });
  }
  async give(i, cut, at, id, failed) {
    const v = this.video; cut = { ...cut, x: Math.round(cut.x), y: Math.round(cut.y), w: Math.round(cut.w), h: Math.round(cut.h), W: v.videoWidth, H: v.videoHeight };
    try { const image = this.pic ? this.pic.clone() : self.VideoFrame ? new VideoFrame(v, { timestamp: at * 1000 }) : await createImageBitmap(v); this.workers[i].postMessage({ image, at, id, cut }, [image]); } catch (e) { failed(); }
  }
  loop() {
    const v = this.video, tick = (now, meta) => { if (!this.stream) return; const t = performance.now(), shot = meta?.captureTime;      // when the camera took it, not when we got round to it
      this.frameAt = Math.max((this.frameAt || 0) + 1, shot && shot <= t && t - shot < 300 ? shot : t); this.frame = (this.frame || 0) + 1; this.count.cam++; this.follow(); this.look(); if (v.videoWidth && !document.hidden) this.lookFace(v);
      v.requestVideoFrameCallback ? v.requestVideoFrameCallback(tick) : requestAnimationFrame(tick); };
    tick();
  }
  /** Call every couple of seconds with the time since the last call. Says how the camera and the tracking are keeping up. With no hand in view there is nothing to be slow at. */
  check(secs) { const c = this.count, n = this.tracks.tracks.length; this.count = { cam: 0, reads: 0, lag: 0 }; return this.health = { cam: c.cam / secs, reads: n ? c.reads / secs / n : 99, ms: this.ms, lag: c.reads ? c.lag / c.reads : 0 }; }
  /** Webcams often manage their full speed only in a smaller picture. */
  async smaller() { try { await this.stream?.getVideoTracks()[0].applyConstraints({ width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 60 } }); } catch (e) { console.warn(e); } }
  stop() { this.tracks = new HandTracks(); this.pic?.close(); this.pic = null; this.straight = false; this.mouth.reset(); this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; this.workers?.forEach(w => w.terminate()); this.flow?.terminate(); this.flow = null; this.faceWorker?.terminate(); this.video.srcObject = null; }
}
