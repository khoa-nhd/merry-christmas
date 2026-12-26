import { C } from './config.js';
/** Puts the layers of the page together into one picture. Everything stays in this browser. */
export function compose({ video, box, back, scene, glass, frost, live, dark }) {
  const c = document.createElement('canvas'), k = Math.min(2, Math.max(devicePixelRatio || 1, 1920 / innerWidth)), W = c.width = Math.round(innerWidth * k), H = c.height = Math.round(innerHeight * k), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = dark; g.fillRect(0, 0, W, H);
  if (live && box) { g.save(); g.globalAlpha = .5; g.setTransform(-k, 0, 0, k, (2 * box.left + box.w) * k, 0); g.drawImage(video, box.left, box.top, box.w, box.h); g.restore(); }   // you, brighter than on the page
  g.globalCompositeOperation = 'screen'; g.drawImage(back, 0, 0, W, H); g.globalCompositeOperation = 'source-over';   // `back` must have been drawn on solid black: a see-through one loses its colours here
  g.drawImage(scene, 0, 0, W, H); g.drawImage(glass, 0, 0, W, H); if (frost) { g.globalAlpha = frost.shown; g.drawImage(frost.cv, 0, 0, W, H); g.globalAlpha = 1; }
  const u = H / C.H, size = Math.min(50 * u, W * .1); g.font = `400 ${size}px Newsreader, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = 'rgba(38,38,38,.86)'; g.fillText('Merry Christmas', W / 2, H - 22 * u); return c;   // written in the snow, where it covers nobody
}
