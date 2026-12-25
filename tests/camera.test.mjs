import test from 'node:test'; import assert from 'node:assert/strict'; import { Camera, LIMIT } from '../src/stage/camera.js';
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ${b}`);
const cam = (yaw, pitch, zoom) => Object.assign(new Camera(), { yaw, pitch, zoom });
test('the ground under the trees stays put at every zoom and turn', () => { for (const z of [.8, 1, 2.4]) for (const y of [0, 1, 3]) for (const p of [0, .1, .24]) { const q = cam(y, p, z).project(0, 0, 0); near(q.x, 640); near(q.y, 628); } });
test('screen to world and back lands on the same spot', () => { for (const [y, p, z] of [[0, 0, 1], [.7, .2, 1.6], [-2, .35, 2.4]]) for (const d of [-1, 0, 1.2]) { const c = cam(y, p, z), w = c.unproject(400, 300, d), q = c.project(w.x, w.y, w.z); near(q.x, 400, 1e-4); near(q.y, 300, 1e-4); near(q.depth, d, 1e-4); } });
test('a tree planted at a column shows at that column', () => { for (const y of [0, .5, -1]) { const c = cam(y, .1, 1.3), g = c.ground(300); near(c.project(g.x, 0, g.z).x, 300, 1e-4); near(c.project(g.x, 0, g.z).y, 628, 1e-4); } });
test('zoom and tilt stop at their limits', () => { const c = new Camera(); c.scale(99); assert.equal(c.toZoom, LIMIT.zoomMax); c.scale(.0001); assert.equal(c.toZoom, LIMIT.zoomMin); c.turn(0, 9); assert.equal(c.toPitch, LIMIT.pitchMax); c.turn(0, -9); assert.equal(c.toPitch, LIMIT.pitchMin); });
