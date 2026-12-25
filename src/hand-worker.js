// Finds hands. Classic worker with a dynamic import: MediaPipe's loader needs importScripts. Named GPU or CPU by whoever starts it.
const BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
// Asked for two hands while seeing one, the model searches the whole picture again every time. So there are two: a quick one for one hand, and one for both.
let one = null, two = null;
(async () => {
  const { FilesetResolver, HandLandmarker } = await import(BASE + '/vision_bundle.mjs');
  const files = await FilesetResolver.forVisionTasks(BASE + '/wasm'), blank = new OffscreenCanvas(512, 288); blank.getContext('2d').fillRect(0, 0, 512, 288);
  const make = async (delegate, numHands) => { const h = await HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numHands, minHandDetectionConfidence: .5, minTrackingConfidence: .45 }); h.detectForVideo(blank, 1); return h; };   // one dry run so play never stalls
  one = await make(self.name, 1); postMessage({ ready: true }); two = await make(self.name, 2);
})().catch(e => postMessage({ error: String(e && e.message || e) }));
onmessage = ({ data }) => {
  let out = [], deep = [], warn; const t = performance.now();
  try { const r = (data.both && two || one).detectForVideo(data.image, data.at); out = r.landmarks; deep = r.worldLandmarks || []; } catch (e) { warn = String(e); }
  data.image.close(); postMessage({ hands: out.map(h => h.map(({ x, y }) => ({ x, y }))), deep: deep.map(h => h.map(({ x, y, z }) => ({ x, y, z }))), both: !!(data.both && two), ms: performance.now() - t, at: data.at, warn });
};
