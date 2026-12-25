// The mouth, in a worker of its own so it never holds up the hands. It gets a square cut around the face:
// the model shrinks its input so much that a face at arm's length in the whole picture is too small to find.
const BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
let face = null;
(async () => {
  const { FilesetResolver, FaceLandmarker } = await import(BASE + '/vision_bundle.mjs'), files = await FilesetResolver.forVisionTasks(BASE + '/wasm');
  const make = delegate => FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'IMAGE', numFaces: 1, minFaceDetectionConfidence: .4 });
  let f; try { f = await make(self.name || 'CPU'); } catch { f = await make('CPU'); }
  const blank = new OffscreenCanvas(320, 320); blank.getContext('2d').fillRect(0, 0, 320, 320); f.detect(blank);
  face = f; postMessage({ ready: true });
})().catch(e => postMessage({ error: String(e && e.message || e) }));
onmessage = ({ data }) => {
  let mouth = null, error; const t = performance.now();
  try { const m = face?.detect(data.image).faceLandmarks[0], c = data.cut, p = i => ({ x: c.x + m[i].x * c.w, y: c.y + m[i].y * c.h }); if (m) mouth = { up: p(13), low: p(14), left: p(78), right: p(308), top: p(10), chin: p(152) }; } catch (e) { error = String(e); }
  data.image.close(); postMessage({ mouth, at: data.at, error, ms: performance.now() - t });
};
