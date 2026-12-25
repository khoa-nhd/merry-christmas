// A stand-in camera made of MediaPipe's own sample photos, to check hands and mouth end to end. Open index.html?debug, then: (await import('/tests/manual/fake-camera.js')).run({ face: .9 })
// The photo's mouth is shut, so "open" changes the measured gap, not the picture.
const get = async u => createImageBitmap(await (await fetch('https://storage.googleapis.com/' + u)).blob());
export async function run({ face: size = .9, x = 640, hand = true } = {}) {
  const [face, point] = [await get('mediapipe-assets/portrait.jpg'), await get('mediapipe-tasks/gesture_recognizer/pointing_up.jpg')], c = document.createElement('canvas'); c.width = 1280; c.height = 720; const g = c.getContext('2d'), t0 = performance.now(); let still = true;
  setInterval(() => { const t = still ? 0 : (performance.now() - t0) / 1000; g.fillStyle = '#777'; g.fillRect(0, 0, 1280, 720); const h = 720 * size, w = h * face.width / face.height; g.drawImage(face, x - w / 2, 720 - h, w, h); if (hand) g.drawImage(point, x + 20 + Math.sin(t * 2.2) * 90, 330 + Math.cos(t * 2.2) * 35, 419, 419); }, 33);
  navigator.mediaDevices.getUserMedia = async () => c.captureStream(30); document.getElementById('camera').click();
  const cam = __app.camera, wait = s => new Promise(r => setTimeout(r, s * 1000)); for (let i = 0; i < 250 && !document.body.classList.contains('live'); i++) await wait(.1);
  const seen = [], up = cam.mouth.update.bind(cam.mouth); let open = false;
  cam.mouth.update = (f, a, n) => { if (f) { const d = (p, q) => Math.hypot((p.x - q.x) * a, p.y - q.y); seen.push([d(f.up, f.low) / d(f.left, f.right), d(f.up, f.low) / d(f.top, f.chin)].map(v => +v.toFixed(2))); if (open) f = { ...f, low: { x: f.low.x, y: f.up.y + d(f.left, f.right) * .8 } }; } else seen.push(null); return up(f, a, n); };
  for (let i = 0; i < 60 && !seen.length; i++) await wait(.1); await wait(1);
  const measure = async s => { let n = 0, last; const o = cam.onHands, st = __app.stats, a = seen.length; cam.onHands = h => { n++; last = h; o(h); }; st.frames = st.worst = 0; await wait(s); cam.onHands = o; return { hands: +(n / s).toFixed(1), face: +((seen.length - a) / s).toFixed(1), found: seen.slice(a).filter(Boolean).length + '/' + (seen.length - a), fps: Math.round(st.frames / s), worst: Math.round(st.worst), seen: last?.map(h => (h.point ? 'point' : h.closed ? 'closed' : 'open') + (h.pen ? '+pen' : '')), mist: Math.round(__app.glass.total()) }; };
  if (globalThis.__probe) return __probe(measure, v => { open = v; }, v => { still = v; });
  const out = { shut: await measure(2) }; out.ratio = seen.at(-1); open = true; out.open = await measure(2.8); open = false; await wait(.4); still = false; out.writing = await measure(3); still = true; return out;
}
