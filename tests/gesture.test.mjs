import test from 'node:test';
import assert from 'node:assert/strict';
import { HandTracks } from '../src/gesture.js';
import { videoBox } from '../src/hands.js';
const hand = (x, y, gap) => { const p = Array.from({ length: 21 }, () => ({ x, y })); p[0] = { x, y: y + .3 }; p[9] = { x, y: y + .1 }; for (const [t, j] of [[8, 6], [12, 10], [16, 14], [20, 18]]) { p[t] = { x, y: y - .05 }; p[j] = { x, y: y + .08 }; } p[4] = { x: x - gap, y: y - .05 }; return p; };
const feed = (h, list) => { let t = 0, n = 0, prev = false; for (const g of list) { const [p] = h.update([hand(.5, .5, g)], 1, t += .033); if (p.closed !== prev) { n++; prev = p.closed; } } return { n, prev }; };
test('a jittery pinch does not flicker', () => { const r = feed(new HandTracks(), Array.from({ length: 60 }, (_, i) => i < 5 ? .2 : i < 9 ? .03 : .045 + (i % 2) * .023)); assert.equal(r.n, 1, 'changed ' + r.n + ' times'); });
test('pinch then release', () => assert.deepEqual(feed(new HandTracks(), [.2, .2, .03, .03, .03, .2, .2, .2, .2, .2, .2, .2, .2, .2, .2]), { n: 2, prev: false }));
test('two hands keep their identity; a lost hand goes away', () => {
  const h = new HandTracks(), a = h.update([hand(.2, .5, .2), hand(.8, .5, .2)], 1, 0), b = h.update([hand(.78, .5, .2), hand(.22, .5, .2)], 1, .03);
  assert.equal(b.find(p => p.x < .5).id, a.find(p => p.x < .5).id); assert.equal(h.update([], 1, .1).length, 2); h.update([], 1, .3); h.update([], 1, .5); const ghosts = h.update([], 1, .9); assert.equal(ghosts.length, 2); assert.ok(ghosts.every(p => p.ghost)); assert.equal(h.update([], 1, 1.5).length, 0);
});
test('a hand lost on its way out of the picture is let go sooner', () => { const h = new HandTracks(); for (let i = 0; i < 8; i++) h.update([hand(.8 + i * .022, .5, .2)], 1.78, i * .04); for (let i = 0; i < 4; i++) h.update([], 1.78, .32 + i * .05); assert.equal(h.update([], 1.78, .8).length, 0); });
test('the video always covers the screen', () => { for (const [W, H] of [[1920, 1080], [390, 844], [2560, 900], [1024, 768]]) for (const [a, b] of [[1280, 720], [640, 480]]) { const v = videoBox(a, b, W, H); assert.ok(v.left <= .01 && v.top <= .01 && v.left + v.w >= W - .01 && v.top + v.h >= H - .01, `${W}x${H} ${JSON.stringify(v)}`); } });
test('closing the fingers does not move the hand', () => { const h = new HandTracks(); let a, b; for (let i = 0; i < 9; i++) [a] = h.update([hand(.5, .5, .2)], 1, i * .04); for (let i = 9; i < 18; i++) [b] = h.update([hand(.5, .5, .03)], 1, i * .04); assert.ok(b.closed && Math.hypot(a.x - b.x, a.y - b.y) < .005); });
test('a slow computer (4 looks a second, one missed) keeps the same hand', () => { const h = new HandTracks(), ids = new Set(); for (let i = 0; i < 12; i++) for (const p of h.update(i === 6 ? [] : [hand(.3 + i * .02, .5, .2)], 1, i * .25)) ids.add(p.id); assert.equal(ids.size, 1); });
test('one finger out points, and is neither open-hand pinch nor fist', () => {
  const finger = (x, y) => { const p = hand(x, y, .03); for (const [t, j] of [[12, 10], [16, 14], [20, 18]]) { p[t] = { x, y: y + .12 }; p[j] = { x, y: y - .02 }; } p[8] = { x, y: y - .2 }; p[6] = { x, y: y - .08 }; p[4] = { x: x + .02, y: y + .02 }; return p; };
  const h = new HandTracks(); let p; for (let i = 0; i < 6; i++) [p] = h.update([finger(.5, .5)], 1, i * .05); assert.ok(p.point && !p.closed); assert.ok(Math.abs(p.tip.y - .3) < .01);
  for (let i = 6; i < 12; i++) [p] = h.update([hand(.5, .5, .2)], 1, i * .05); assert.ok(!p.point && !p.closed);
});
test('a fist is told apart from a pinch', () => {
  const fist = (x, y) => { const p = hand(x, y, .1); for (const [t, j] of [[8, 6], [12, 10], [16, 14], [20, 18]]) { p[t] = { x, y: y + .14 }; p[j] = { x, y: y - .02 }; } return p; }; let p;
  const a = new HandTracks(); for (let i = 0; i < 6; i++) [p] = a.update([fist(.5, .5)], 1, i * .05); assert.ok(p.closed && p.fist);
  const b = new HandTracks(); for (let i = 0; i < 6; i++) [p] = b.update([hand(.5, .5, .03)], 1, i * .05); assert.ok(p.closed && !p.fist);
});
test('one misread look neither lifts the writing finger nor moves its tip', () => {
  const pose = (x, y, tips) => { const p = Array.from({ length: 21 }, () => ({ x, y })); p[0] = { x, y: y + .12 }; [[5, 6, 8], [9, 10, 12], [13, 14, 16], [17, 18, 20]].forEach(([a, b, c], i) => { const fx = x + (i - 1.5) * .02; p[a] = { x: fx, y }; p[b] = { x: fx, y: y - .05 }; p[c] = { x: fx, y: tips[i] ? y - .12 : y - .01 }; }); p[4] = { x: x - .06, y: y + .03 }; return p; };
  const h = new HandTracks(), one = [1, 0, 0, 0], none = [0, 0, 0, 0], all = [1, 1, 1, 1]; let t = 0, l; const see = (tips, n = 1) => { for (let i = 0; i < n; i++) l = h.update([pose(.5, .5, tips)], 1.78, t += .04); return l[0]; };
  see(one, 8); const y = l[0].rawTip.y; assert.ok(l[0].point); see(none, 2); assert.ok(l[0].point && !l[0].closed); assert.ok(Math.abs(l[0].rawTip.y - y) < .004, 'tip jumped'); see(one, 3); see(all, 3); assert.ok(l[0].point); see(one, 6); assert.ok(l[0].point); see(all, 8); assert.ok(!l[0].point && l[0].palm); see(one, 4); see(none, 12); assert.ok(l[0].closed && !l[0].point); });
test('a few misread looks do not open a closed hand; really opening it does, within a third of a second', () => { const h = new HandTracks(); let t = 0, l; const see = (r, n) => { for (let i = 0; i < n; i++) [l] = h.update([hand(.5, .5, r)], 1, t += .045); }; see(.2, 4); see(.03, 4); assert.ok(l.closed); see(.2, 3); assert.ok(l.closed); see(.03, 4); assert.ok(l.closed); see(.2, 8); assert.ok(!l.closed); });
test('a finger pointing straight at the screen points, and a pinch does not', () => {
  const w = bend => { const p = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 })); p[9] = { x: 0, y: -.09, z: 0 }; [5, 9, 13, 17].forEach((k, f) => { const x = (f - 1.5) * .02, y = -.09; for (let i = 0; i < 4; i++) p[k + i] = f === 0 && !bend ? { x, y, z: -.025 * i } : [{ x, y, z: 0 }, { x, y, z: -.04 }, { x, y: y + .025, z: -.045 }, { x, y: y + .03, z: -.02 }][i]; }); p[4] = { x: -.03, y: -.05, z: -.02 }; return p; };
  const see = bend => { const h = new HandTracks(); let l; for (let i = 0; i < 8; i++) [l] = h.update([w(bend).map(p => ({ x: .5 + p.x, y: .5 + p.y }))], 1, i * .04, [w(bend)]); return l; };
  assert.equal(see(false).point, true); assert.equal(see(false).closed, false); assert.equal(see(true).point, false);
});
test('a hand followed for long after the last sure look does not run ahead of itself', async () => { const { Spot } = await import('../src/spot.js'); const s = new Spot(.5, .5, 0); for (let i = 1; i <= 96; i++) s.went(0, [{ at: i / 60, x: Math.min(.2, i * .005), y: 0, off: 3 }], null, 1.78); assert.ok(Math.abs(s.now.x - .7) < 1e-6, String(s.now.x)); });
