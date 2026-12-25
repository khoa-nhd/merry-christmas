import test from 'node:test'; import assert from 'node:assert/strict'; import * as F from '../src/stage/solid.js'; import { filling, GIANTS } from '../src/stage/giants.js'; import { THINGS } from '../src/stage/shapes.js'; import { ferns } from '../src/frost.js';
const C = F.CORNER, whole = (m, name) => {
  const n = m.v.length / C; assert.ok(Number.isInteger(n) && n > 0 && m.e.length % 3 === 0 && m.e.length > 0, name + ': shape of the data'); assert.ok(m.v.every(Number.isFinite), name + ': a number is missing'); assert.ok(m.e.every(i => i < n), name + ': a triangle points at nothing');
  let odd = 0; for (let i = 0; i < n; i++) { const l = Math.hypot(m.v[i * C + 3], m.v[i * C + 4], m.v[i * C + 5]); if (Math.abs(l - 1) > .02) odd++; } assert.ok(odd < n * .002, `${name}: ${odd} of ${n} corners do not know which way they face`);
};
test('every solid thing is whole: finite, no loose triangles, every corner knows which way it faces', () => {
  const nth = t => THINGS.filter(q => q.kind === t.kind).indexOf(t); for (const t of THINGS) for (const fine of [1, .55]) { const m = F.body(t, nth(t), fine); if (m) whole(m, t.kind + ' ' + fine); } for (const k of GIANTS) { const m = filling(k); if (m) whole(m, k); }
  for (const k of ['core', 'sleigh', 'reindeer', 'leg', 'rein', 'engine', 'coach', 'lantern']) whole(F[k](), k); const land = F.land(); whole(land.mesh, 'land'); assert.ok(land.shines.length > 20 && land.smoke.length > 3);
});
test('frost grows from the edges inwards and leaves the middle of the window free', () => {
  for (const [W, H] of [[1219, 686], [1920, 960], [390, 844]]) { const all = ferns(W, H, 5); assert.ok(all.length > 800 && all.length < 20000, all.length + ' strokes'); assert.ok(all.every(s => s.every(Number.isFinite))); assert.ok(all.every((s, i) => !i || s[0] >= all[i - 1][0]) && all.at(-1)[0] === 1); const mid = all.filter(([, x, y]) => Math.abs(x - W / 2) < W * .16 && y > H * .12); assert.equal(mid.length, 0, `${mid.length} strokes in the middle at ${W}x${H}`); }
});
