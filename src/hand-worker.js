// Finds hands. Classic worker with a dynamic import: MediaPipe's loader needs importScripts. Named "track" (one hand in a square cut-out) or "scout" (both hands in the whole picture).
const BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0', MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', scout = self.name === 'scout';
let finder = null, last = 0;
// A tracker already knows there is a hand, so it is easy to convince: a fast hand is blurred, and a stricter one loses it. The scout, which finds new hands, is strict.
(async () => {
  const { FilesetResolver, HandLandmarker } = await import(BASE + '/vision_bundle.mjs'), files = await FilesetResolver.forVisionTasks(BASE + '/wasm'), blank = new OffscreenCanvas(320, 320); blank.getContext('2d').fillRect(0, 0, 320, 320);
  finder = await HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate: 'CPU' }, runningMode: scout ? 'IMAGE' : 'VIDEO', numHands: scout ? 2 : 1, minHandDetectionConfidence: scout ? .5 : .2, minHandPresenceConfidence: scout ? .5 : .15, minTrackingConfidence: .15 });
  scout ? finder.detect(blank) : finder.detectForVideo(blank, last = 1); postMessage({ ready: true });                    // one dry run so play never stalls
})().catch(e => postMessage({ error: String(e && e.message || e) }));
/** Cutting out and shrinking happens here, away from the drawing. Points come back as fractions of the whole picture. */
onmessage = async ({ data: { image, at, id, cut } }) => {
  const t = performance.now(); let hands = [], deep = [], warn;
  try {
    const small = await createImageBitmap(image, cut.x, cut.y, cut.w, cut.h, { resizeWidth: cut.to, resizeHeight: Math.round(cut.to * cut.h / cut.w) }); image.close(); last = Math.max(last + 1, at); const r = scout ? finder.detect(small) : finder.detectForVideo(small, last); small.close();
    hands = r.landmarks.map(h => h.map(p => ({ x: (cut.x + p.x * cut.w) / cut.W, y: (cut.y + p.y * cut.h) / cut.H }))); deep = (r.worldLandmarks || []).map(h => h.map(({ x, y, z }) => ({ x, y, z })));
  } catch (e) { warn = String(e); try { image.close(); } catch {} }
  postMessage({ hands, deep, id, at, ms: performance.now() - t, warn });
};
