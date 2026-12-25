// Keeps the last few camera pictures, small, and says how far each hand has moved since the moment it was last known at.
import { follow, same, FLOW } from './flow.js';
const past = []; let canvas, g, tall = 0, raw;
/** The camera's own brightness and colour planes, thinned out. Far quicker than drawing the picture and reading it back. */
async function planes(f, w, h) {
  const nv = f.format === 'NV12', rgb = /^(RGB|BGR)[AX]$/.test(f.format); if (!nv && !rgb && f.format !== 'I420') return null; const n = f.allocationSize(); if (!raw || raw.length !== n) raw = new Uint8Array(n); const L = await f.copyTo(raw), r = f.visibleRect, out = new Uint8ClampedArray(w * h * 4), kx = r.width / w, ky = r.height / h, e = Math.max(1, Math.floor(kx / 4));
  if (rgb) { for (let y = 0, o = 0; y < h; y++) { const Y = Math.min(r.height - 1 - e, Math.max(e, Math.floor((y + .5) * ky))), a = L[0].offset + Y * L[0].stride, d = e * L[0].stride, q = e * 4; for (let x = 0; x < w; x++, o += 4) { const p = a + Math.min(r.width - 1 - e, Math.max(e, Math.floor((x + .5) * kx))) * 4; for (let c = 0; c < 3; c++) out[o + c] = (raw[p + c - d - q] + raw[p + c - d + q] + raw[p + c + d - q] + raw[p + c + d + q] + raw[p + c] * 4) / 8; } } return out; }
  for (let y = 0, o = 0; y < h; y++) { const Y = Math.min(r.height - 1 - e, Math.max(e, Math.floor((y + .5) * ky))), a = L[0].offset + Y * L[0].stride, up = a - e * L[0].stride, dn = a + e * L[0].stride, c = Y >> 1;
    for (let x = 0; x < w; x++, o += 4) { const X = Math.min(r.width - 1 - e, Math.max(e, Math.floor((x + .5) * kx))), cx = X >> 1; out[o] = (raw[up + X - e] + raw[up + X + e] + raw[dn + X - e] + raw[dn + X + e] + raw[a + X] * 4) / 8;
      if (nv) { const p = L[1].offset + c * L[1].stride + cx * 2; out[o + 1] = raw[p]; out[o + 2] = raw[p + 1]; } else { out[o + 1] = raw[L[1].offset + c * L[1].stride + cx]; out[o + 2] = raw[L[2].offset + c * L[2].stride + cx]; } } }
  return out;
}
async function keep(image, at) {
  const t = performance.now(), w = FLOW.w, h = Math.round(w * (image.displayHeight || image.height) / (image.displayWidth || image.width)); if (tall !== h) { tall = h; canvas = null; past.length = 0; }
  let px = await planes(image, w, h).catch(() => null); if (!px) { if (!canvas) { canvas = new OffscreenCanvas(w, h); g = canvas.getContext('2d', { willReadFrequently: true }); } g.drawImage(image, 0, 0, w, h); px = g.getImageData(0, 0, w, h).data; } const kind = canvas ? 'draw' : 'planes'; if (past.kind !== kind) { past.kind = kind; past.length = 0; }
  if (!same(past.at(-1)?.px, px)) past.push({ at, px }); if (past.length > 16) past.shift(); image.close(); return performance.now() - t;
}
const answer = (points, at, read) => { const t = performance.now(), moves = past.length ? follow(past, points, FLOW.w, tall) : []; postMessage({ at, moves, ms: performance.now() - t + read, read, kind: past.kind }); };
let busy = Promise.resolve(0), newest = 0, ahead = 1e18;
/** Pictures straight from the camera: they arrive sooner than through the page, and none is passed over. The camera's own stamps say when each was taken; page: the page's clock now. */
async function drink(stream) {
  const r = stream.getReader(); let off = 1e18, seen = 0;
  try {
    for (;;) {
      const { value: f, done } = await r.read(); if (done) return; const now = performance.now() - ahead, t = f.timestamp / 1000; if (now - t < off || Math.abs(now - t - off) > 1500) off = now - t; else off += .002;      // the quickest delivery so far shows how the two clocks compare; the creep allows for drift
      const at = newest = Math.max(newest + 1, t + off - 3); let copy = null; try { copy = f.clone(); } catch {} if (copy) postMessage({ pic: copy, at }, [copy]); seen++; busy = keep(f, at).catch(e => { f.close(); postMessage({ lost: String(e) }); return 0; }); await busy;
    }
  } catch (e) { postMessage({ lost: String(e) }); }
}
onmessage = async ({ data: { image, at, points, stream, page } }) => {
  if (page !== undefined) ahead = Math.min(ahead + .002, performance.now() - page);
  if (stream) return drink(stream);
  try { if (image) { const read = await keep(image, at); answer(points, at, read); } else { const read = await busy; answer(points, newest, read); } }
  catch (e) { postMessage({ at: at || newest, moves: [], warn: String(e), ms: 0 }); }
};
