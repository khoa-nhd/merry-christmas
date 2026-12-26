import test from 'node:test'; import assert from 'node:assert/strict';
import * as N from '../src/stage/shapes.js'; import * as O from '../src/stage/classic/shapes.js'; import { GIANTS } from '../src/stage/giants.js'; import * as G from '../src/stage/classic/giants.js';
test('the old look has every thing the new one has, in the same places', () => {
  assert.deepEqual(O.THINGS.map(t => [t.id, t.kind, t.col, t.size]), N.THINGS.map(t => [t.id, t.kind, t.col, t.size])); assert.deepEqual(O.TREE, N.TREE); assert.deepEqual([...G.GIANTS].sort(), [...GIANTS].sort());
  for (const v of [O.tree(1), O.garland(), O.lights(), O.head(), ...O.THINGS.map(O.thing), ...G.GIANTS.map(G.giant)]) { assert.ok(v.length && v.length % 9 === 0); assert.ok(v.every(Number.isFinite)); }
});
