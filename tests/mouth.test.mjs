import test from 'node:test';
import assert from 'node:assert/strict';
import { Mouth } from '../src/mouth.js';
const face = (gap, width = .08) => ({ up: { x: .5, y: .5 }, low: { x: .5, y: .5 + gap }, left: { x: .5 - width / 2, y: .5 }, right: { x: .5 + width / 2, y: .5 }, top: { x: .5, y: .25 }, chin: { x: .5, y: .62 } });
const feed = (m, gaps, dt = .1) => gaps.map((g, i) => m.update(g === null ? null : face(g), 16 / 9, i * dt).on);
test('a wide open mouth breathes, after a short hold', () => assert.deepEqual(feed(new Mouth(), [.005, .1, .1, .1, .1]), [false, false, false, true, true]));
test('talking and a quick yelp do not', () => { assert.ok(!feed(new Mouth(), [.01, .03, .02, .035, .01, .03, .03, .03]).includes(true)); assert.ok(!feed(new Mouth(), [.01, .1, .01, .1, .01]).includes(true)); });
test('it does not flicker near the limit, and stops when the mouth shuts or the face leaves', () => { const m = new Mouth(); feed(m, [.1, .1, .1, .1]); assert.ok(m.on); for (let i = 4; i < 12; i++) assert.ok(m.update(face(i % 2 ? .06 : .08), 16 / 9, i * .1).on); assert.ok(!m.update(face(.01), 16 / 9, 1.3).on); feed(m, [.1, .1, .1, .1]); m.update(null, 16 / 9, 2); assert.ok(!m.on); });
import { faceCut } from '../src/hands.js';
test('the face cut always stays inside the picture and holds the whole face', () => { for (const [W, H] of [[1280, 720], [640, 480], [480, 640]]) { for (let k = 0; k < 4; k++) { const q = faceCut({ x: null }, W, H, k); assert.ok(q.x >= 0 && q.y >= 0 && q.x + q.side <= W && q.y + q.side <= H); }
  for (const x of [.1, .5, .95]) for (const tall of [.12, .3, .6]) { const q = faceCut({ x, y: .5, tall }, W, H); assert.ok(q.x >= 0 && q.y >= 0 && q.x + q.side <= W && q.y + q.side <= H); assert.ok(q.y <= (.5 - tall * .7) * H && q.y + q.side >= (.5 + tall * .35) * H, `${W} ${tall}`); } } });
