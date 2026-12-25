// Keeps the last few camera pictures, small, and says how far each hand has moved since the moment it was last known at.
import { shift, FLOW } from './flow.js';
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
onmessage = async ({ data: { image, at, points } }) => {
  const t = performance.now(), moves = []; let read = 0;
  try {
    const w = FLOW.w, h = Math.round(w * (image.displayHeight || image.height) / (image.displayWidth || image.width)); if (tall !== h) { tall = h; canvas = null; past.length = 0; }
    let px = await planes(image, w, h).catch(() => null); if (!px) { if (!canvas) { canvas = new OffscreenCanvas(w, h); g = canvas.getContext('2d', { willReadFrequently: true }); } g.drawImage(image, 0, 0, w, h); px = g.getImageData(0, 0, w, h).data; } const kind = canvas ? 'draw' : 'planes'; if (past.kind !== kind) { past.kind = kind; past.length = 0; }
    past.push({ at, px }); read = performance.now() - t; if (past.length > 16) past.shift();
    for (const p of points) {
      let i = 0; for (let k = 1; k < past.length; k++) if (Math.abs(past[k].at - p.from) < Math.abs(past[i].at - p.from)) i = k; let x = p.x * w, y = p.y * h, off = 0, vx = p.vx, vy = p.vy, tx = p.tip && p.tip.x * w, ty = p.tip && p.tip.y * h; const steps = [];
      for (; i < past.length - 1; i++) { const a = past[i], b = past[i + 1], dt = Math.max(.004, (b.at - a.at) / 1000), m = shift(a.px, b.px, w, h, x, y, p.size * h, vx * dt * w, vy * dt * h); x += m.dx; y += m.dy; vx = m.dx / w / dt; vy = m.dy / h / dt; off = Math.max(off, m.off); const s = { at: b.at, x: x / w, y: y / h };
        if (p.tip) { const f = shift(a.px, b.px, w, h, tx, ty, p.tip.size * h, m.dx, m.dy, 6, .7); tx += f.dx; ty += f.dy; s.tx = (f.dx - m.dx) / w; s.ty = (f.dy - m.dy) / h; }      // the fingertip goes with the hand unless the picture clearly says otherwise: then the finger itself moved
        steps.push(s); }
      moves.push({ id: p.id, from: p.from, x: p.x, y: p.y, steps, off });
    }
  } catch (e) { postMessage({ at, moves: [], warn: String(e), ms: 0 }); image.close?.(); return; }
  image.close(); postMessage({ at, moves, ms: performance.now() - t, read, kind: past.kind });
};
