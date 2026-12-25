// Keeps the last half second of camera pictures and follows each hand through them, pixel by pixel.
// The page says where a finder saw a hand, and in which picture (seed); from there the hand is followed to the newest picture, and then through every new one.
import { pyramid, same, Trail } from './flow.js';
const past = [], hands = new Map(), KEEP = 36, BACK = 620, WIDE = 1400, FORGET = 1600; let raw, canvas, g, W = 0, H = 0;

/** The camera's own brightness and colour planes, as they are. Much quicker than drawing the picture and reading it back. */
async function planes(f) {
  const nv = f.format === 'NV12'; if (!nv && f.format !== 'I420') return null; const n = f.allocationSize(); if (!raw || raw.length !== n) raw = new Uint8Array(n); const L = await f.copyTo(raw), r = f.visibleRect, w = r.width & ~1, h = r.height & ~1, a = w >> 1, b = h >> 1, Y = new Uint8Array(w * h), U = new Uint8Array(a * b), V = new Uint8Array(a * b);
  for (let y = 0; y < h; y++) { const s = L[0].offset + y * L[0].stride; Y.set(raw.subarray(s, s + w), y * w); }
  if (nv) for (let y = 0, o = 0; y < b; y++) for (let x = 0, p = L[1].offset + y * L[1].stride; x < a; x++, o++, p += 2) { U[o] = raw[p]; V[o] = raw[p + 1]; }
  else for (let y = 0; y < b; y++) { const s = L[1].offset + y * L[1].stride, t = L[2].offset + y * L[2].stride; U.set(raw.subarray(s, s + a), y * a); V.set(raw.subarray(t, t + a), y * a); }
  return { Y, U, V, w, h };
}
/** From red, green and blue, when the browser has nothing better. */
function drawn(image) {
  const w0 = image.displayWidth || image.width, h0 = image.displayHeight || image.height, k = Math.min(1, 1280 / w0), w = Math.round(w0 * k) & ~1, h = Math.round(h0 * k) & ~1; if (!canvas || canvas.width !== w || canvas.height !== h) { canvas = new OffscreenCanvas(w, h); g = canvas.getContext('2d', { willReadFrequently: true }); }
  g.drawImage(image, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, Y = new Uint8Array(w * h), a = w >> 1, b = h >> 1, U = new Uint8Array(a * b), V = new Uint8Array(a * b); for (let i = 0, p = 0; i < Y.length; i++, p += 4) Y[i] = (77 * d[p] + 150 * d[p + 1] + 29 * d[p + 2]) >> 8;
  for (let y = 0, o = 0; y < b; y++) for (let x = 0, p = y * 2 * w * 4; x < a; x++, o++, p += 8) { U[o] = 128 + ((-43 * d[p] - 85 * d[p + 1] + 128 * d[p + 2]) >> 8); V[o] = 128 + ((128 * d[p] - 107 * d[p + 1] - 21 * d[p + 2]) >> 8); } return { Y, U, V, w, h };
}
/** Takes a picture in. Returns the time it needed. */
async function keep(image, at) {
  const t = performance.now(); let kind = 'planes', q = await planes(image).catch(() => null); if (!q) { kind = 'draw'; q = drawn(image); } image.close(); let p = pyramid(q.Y, q.w, q.h, q.U, q.V); if (p[0].w > WIDE) p = p.slice(1);
  if (kind !== past.kind || p[0].w !== W || p[0].h !== H) { past.kind = kind; past.length = 0; hands.clear(); W = p[0].w; H = p[0].h; }
  if (!same(past.at(-1)?.p, p)) { past.push({ at, p }); while (past.length > KEEP || past.length > 3 && at - past[0].at > BACK) past.shift(); } return performance.now() - t;
}
/** Takes one hand on to the newest picture. */
function advance(h) { const steps = []; let i = past.findIndex(q => q.at > h.at + .5); if (i < 1) return steps; for (; i < past.length; i++) { const a = past[i - 1], b = past[i], s = h.step(a.p, b.p, b.at, Math.max(.004, (b.at - a.at) / 1000)); steps.push(tell(s, h)); } return steps; }
/** Back to fractions of the picture: how far the knuckles (x, y) and the acting tip (tx, ty) have come since the finder saw them, how fast they go, how unlike the last two pictures were, and how much the hand grew between them (z). */
const tell = (s, h) => ({ at: s.at, x: s.x / W, y: s.y / H, tx: s.tx / W, ty: s.ty / H, v: [h.v[0] / W, h.v[1] / H], tv: [h.tv[0] / W, h.tv[1] / H], off: s.off, toff: s.toff, z: s.z, bad: s.bad });
function onPicture(ms) { const t = performance.now(), out = []; for (const h of hands.values()) { if (past.at(-1).at - h.from > FORGET) { hands.delete(h.id); continue; } const steps = advance(h); if (steps.length) out.push({ id: h.id, from: h.from, steps }); } postMessage({ at: past.at(-1)?.at, hands: out, ms: ms + performance.now() - t, read: ms, kind: past.kind }); }
/** at: the picture the finder looked at. lm: its 21 points. Speeds in pictures a second. */
function onSeed({ id, at, lm, pinch, v, tv }) {
  const t = performance.now(); let i = past.length - 1; while (i > 0 && past[i - 1].at >= at - .5) i--; const out = [];
  if (past.length && Math.abs(past[i].at - at) < 20) { const h = new Trail(id, at, lm.map(([x, y]) => ({ x: x * W, y: y * H })), pinch, [v[0] * W, v[1] * H], [tv[0] * W, tv[1] * H], hands.get(id)?.usual); h.at = past[i].at; hands.set(id, h); out.push({ id, from: at, steps: advance(h), fresh: true }); }
  postMessage({ at: past.at(-1)?.at, hands: out, ms: performance.now() - t, seed: true });
}

let line = Promise.resolve(), ahead = 1e18, reader = null; const next = f => { line = line.then(f).catch(e => postMessage({ warn: String(e), hands: [], ms: 0 })); };
/** Pictures straight from the camera: they arrive sooner than through the page, and none is passed over. The camera's own stamps say when each was taken; page: the page's clock now. */
async function drink(stream) {
  const r = reader = stream.getReader(); let off = 1e18, newest = 0;
  try {
    for (;;) {
      const { value: f, done } = await r.read(); if (done) return; const now = performance.now() - ahead, t = f.timestamp / 1000; if (now - t < off || Math.abs(now - t - off) > 1500) off = now - t; else off += .002;      // the quickest delivery so far shows how the two clocks compare; the creep allows for drift
      const at = newest = Math.max(newest + 1, t + off - 3); let copy = null; try { copy = f.clone(); } catch {} if (copy) postMessage({ pic: copy, at }, [copy]); next(async () => onPicture(await keep(f, at))); await line;
    }
  } catch (e) { postMessage({ lost: String(e) }); }
}
onmessage = ({ data: { image, at, stream, page, seed, drop, halt } }) => {
  if (halt) { reader?.cancel().catch(() => {}); reader = null; return; }
  if (page !== undefined) ahead = Math.min(ahead + .002, performance.now() - page); if (stream) return drink(stream); if (drop) { hands.delete(drop); return; }
  if (image) next(async () => onPicture(await keep(image, at))); else if (seed) next(() => onSeed(seed));
};
