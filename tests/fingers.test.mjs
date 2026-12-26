import test from 'node:test'; import assert from 'node:assert/strict'; import { HandTracks } from '../src/gesture.js'; import { Pose } from '../src/pose.js'; import { Decor } from '../src/stage/decor.js'; import { Camera } from '../src/stage/camera.js';
// a simple hand in 3D: how far each joint of each finger is bent, in degrees, and where the thumb's tip is
const ROOT = [[-.28, -.98], [0, -1], [.24, -.95], [.45, -.85]], LONG = [[.43, .26, .2], [.48, .3, .22], [.45, .29, .22], [.35, .22, .2]], FOLD = [80, 100, 70], CURL = [80, 95, 60], FLAT = [5, 5, 5];
function hand(bent, thumb) {
  const fingers = bent.map((b, f) => { let p = [...ROOT[f], 0], a = 0; return [p, ...b.map((v, j) => { a += v * Math.PI / 180; return p = [p[0], p[1] - LONG[f][j] * Math.cos(a), p[2] - LONG[f][j] * Math.sin(a)]; })]; });
  const t = typeof thumb === 'number' ? [fingers[0][3][0] - thumb, fingers[0][3][1], fingers[0][3][2]] : thumb, b = [-.22, -.2, 0], m = k => b.map((v, i) => v + (t[i] - v) * k); return [[0, 0, 0], b, m(.35), m(.68), t, ...fingers.flat()];
}
/** What the camera and the finder make of it. pitch: tipped towards the camera, radians. */
const seen = (p, pitch = 0) => { const q = p.map(([x, y, z]) => [x, y * Math.cos(pitch) - z * Math.sin(pitch), y * Math.sin(pitch) + z * Math.cos(pitch)]); return new HandTracks().look(q.map(([x, y]) => ({ x: .5 + x * .18 / (16 / 9), y: .5 + y * .18 })), q.map(([x, y, z]) => ({ x: x * .09, y: y * .09, z: z * .09 })), 16 / 9); };
const pose = (...looks) => { const P = new Pose(); for (const [s, n] of looks) for (let i = 0; i < n; i++) P.read(s.fingers, s.gap, 1, .08); return P; }, open = seen(hand([FLAT, FLAT, FLAT, FLAT], [-.85, -.75, 0]));
test('a pinch with the other fingers curled is a pinch, a fist is a fist', () => {
  for (const index of [[35, 45, 30], [40, 50, 30]]) { const P = pose([open, 6], [seen(hand([index, CURL, CURL, CURL], .18)), 6]); assert.ok(P.closed); assert.equal(P.fist, false); }
  const F = pose([open, 6], [seen(hand([FOLD, FOLD, FOLD, FOLD], [-.15, -.85, -.45])), 6]); assert.ok(F.closed && F.fist);
});
test('a pinch counts as one when the hand is tipped towards the camera', () => { for (const a of [0, .5, .8, 1.1]) { const s = seen(hand([[35, 45, 30], FLAT, FLAT, FLAT], .22), a); assert.ok(s.gap < .32, `${a}: ${s.gap}`); assert.ok(pose([open, 6], [s, 4]).closed, String(a)); } });
test('opening the fingers a little lets go', () => { const P = pose([open, 6], [seen(hand([[35, 45, 30], FLAT, FLAT, FLAT], .18)), 6]); assert.ok(P.closed); const s = seen(hand([[35, 45, 30], FLAT, FLAT, FLAT], .55)); for (let i = 0; i < 7; i++) P.read(s.fingers, s.gap, 1, .08); assert.equal(P.closed, false); });

const lit = () => { const d = new Decor(new Camera(), 1280); d.cam.place(1280); d.trees.push({ x: 0, z: 0, grow: 1, to: 1, lo: 0, hi: 1, toLo: 0, toHi: 1, wrap: 1, toWrap: 1, wrapLo: 0, wrapHi: 1, toWrapLo: 0, toWrapHi: 1, spin: 0, extra: 0, light: 0, items: [], star: null, idle: 0, seed: 0 }); let claps = 0; const was = d.lights.bind(d); d.lights = (...a) => { claps++; return was(...a); }; return { d, play(secs, f) { for (let t = 0; t < secs; t += 1 / 60) { f(t); d.step(1 / 60, () => 600); } return claps; } }; };
const put = (d, gap, y1 = 300, y2 = 300, more = {}) => { d.hand('a', { x: 640 - gap / 2, y: y1, closed: false, air: true, ...more }); d.hand('b', { x: 640 + gap / 2, y: y2, closed: false, air: true, ...more }); };
test('a clap counts when the hands cover each other before they meet, and counts once', () => { const { d, play } = lit(); assert.equal(play(1.5, t => put(d, Math.max(270, 700 - 1000 * t))), 1); });
test('three claps in a row are three', () => { const { d, play } = lit(); assert.equal(play(2.95, t => put(d, 130 + 420 * Math.abs(Math.cos(t * Math.PI)))), 3); });
test('hands resting near each other, passing at different heights or far away do not clap', () => {
  { const { d, play } = lit(); let n = 0; assert.equal(play(4, () => { n = (n * 7 + 3) % 11; put(d, 200 + (n - 5) * 5); }), 0); } { const { d, play } = lit(); assert.equal(play(1, t => put(d, 500 - 1000 * t, 180, 420)), 0); } { const { d, play } = lit(); assert.equal(play(1, t => put(d, Math.max(420, 800 - 1000 * t))), 0); }
});
test('small, far hands clap at a small distance and big, near ones at a wide one', () => { { const { d, play } = lit(); assert.equal(play(1, t => put(d, Math.max(290, 900 - 1400 * t), 300, 300, { size: 170 })), 1); } { const { d, play } = lit(); assert.equal(play(1, t => put(d, Math.max(250, 600 - 700 * t), 300, 300, { size: 60 })), 0); } });
test('raising both hands, circling beside a still hand and pinching both hands together leave the lights alone', () => {
  { const { d, play } = lit(); assert.equal(play(1, t => { const u = Math.min(1, t / .45); put(d, 520 - 290 * u, 620 - 420 * u, 620 - 420 * u); }), 0); }
  { const { d, play } = lit(); assert.equal(play(2, t => { d.hand('a', { x: 500 + 110 * Math.cos(t * 7), y: 300 + 40 * Math.sin(t * 7), closed: false, air: true }); d.hand('b', { x: 800, y: 300, closed: false, air: true }); }), 0); }
  { const { d, play } = lit(); assert.equal(play(1, t => put(d, t < .1 ? 550 : Math.max(200, 550 - 1000 * (t - .1)), 300, 300, { closed: t > .08 })), 0); }
});
test('a clap counts though a hand is taken for winding, but winding beside a still hand does not clap', () => {
  const go = f => { const { d, play } = lit(); d.rings.set('a', { id: 'a' }); d.stepRings = () => {}; return play(.8, t => f(d, t)); };
  assert.equal(go((d, t) => put(d, t < .3 ? 520 : Math.max(120, 520 - 1600 * (t - .3)))), 1);
  assert.equal(go((d, t) => { d.hand('a', { x: 600 + 110 * Math.cos(t * 7), y: 300, closed: false, air: true }); d.hand('b', { x: 840, y: 300, closed: false, air: true }); }), 0);
});
test('a straight finger with the thumb resting along it points, however close the two look from the front', () => {
  const s = seen(hand([FLAT, CURL, CURL, CURL], [-.30, -1.18, .30]), Math.PI * .42); assert.ok(s.flat < .5, 'they look close: ' + s.flat); assert.ok(s.gap > .45, 'gap ' + s.gap);
});
