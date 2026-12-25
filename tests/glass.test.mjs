import test from 'node:test';
import assert from 'node:assert/strict';
import { C } from '../src/config.js';
import { Glass } from '../src/glass.js';
const breath = (secs, g = new Glass(1280)) => { for (let i = 0; i < secs * 60; i++) { g.breathe(640, 300, 1 / 60); g.step(1 / 60); } return g; };
const run = (g, s) => { for (let i = 0; i < s * 60; i++) g.step(1 / 60); }, wide = g => { let n = 0; for (let x = 0; x < g.W; x += 3) if (g.at(x, 300) > .2) n++; return n * 3; };
const write = (g, pts) => { pts.forEach(([x, y], i) => { g.pen('f', { x, y, at: i * .06 }); for (let k = 0; k < 4; k++) g.step(.015); }); g.pen('f', null); run(g, .3); };
test('mist grows softly and a longer breath reaches wider', () => { assert.ok(breath(.1).at(640, 300) < .35); const a = wide(breath(.6)), b = wide(breath(3)); assert.ok(a > 60 && b > a * 1.6, a + ' ' + b); });
test('mist dries from the rim inwards, then is gone', () => { const g = breath(2.5), a = wide(g), mid = g.at(640, 300); run(g, 14); assert.ok(wide(g) < a * .95 && wide(g) > 40, 'rim'); assert.ok(g.at(640, 300) > mid * .5, 'middle'); run(g, 60); assert.equal(g.total(), 0); assert.equal(g.any, false); });
test('a finger writes a clear line and leaves the rest', () => { const g = breath(2.5); write(g, [[560, 300], [600, 300], [640, 300], [680, 300], [720, 300]]); for (const x of [580, 620, 660]) assert.ok(g.at(x, 300) < .1, 'line at ' + x); assert.ok(g.at(620, 300 - C.glass.finger - 14) > .6, 'above the line'); });
test('widely spaced readings make a curve, with no gaps', () => { const g = breath(3), pts = []; for (let i = 0; i <= 10; i++) pts.push([640 + 70 * Math.cos(i * .63), 300 + 70 * Math.sin(i * .63)]); write(g, pts); let hit = 0; for (let a = .7; a < 5.3; a += .05) if (Math.min(...[-6, -3, 0].map(d => g.at(640 + (70 + d) * Math.cos(a), 300 + (70 + d) * Math.sin(a)))) < .15) hit++; assert.ok(hit > 88, hit); });
test('a sideways swipe wipes; drifting or moving up and down does not', () => {
  const go = (vx, vy) => { const g = breath(2.5), a = g.total(); let x = 640 - vx * .25, y = 300 - vy * .25; for (let i = 0; i < 30; i++) { g.hand('h', x, y, vx, vy, 46); x += vx / 60; y += vy / 60; } return g.total() / a; };
  assert.ok(go(1200, 0) < .85); assert.equal(go(150, 0), 1); assert.equal(go(100, 1200), 1);
});
test('breathing again brings old writing back faintly', () => { const g = breath(2.5); write(g, [[560, 300], [640, 300], [720, 300]]); breath(.35, g); assert.ok(g.at(620, 300) < g.at(620, 270) - .15); });
test('drips stay few, run down and disappear', () => { const g = breath(4); for (let k = 0; k < 40; k++) g.drip(560 + k * 4, 300, 0); assert.ok(g.drips.filter(d => !d.bead).length <= C.glass.drips); run(g, 3); assert.ok(g.drips.some(d => d.y > 320), "some have run"); run(g, 60); assert.equal(g.drips.length, 0); });
test('a resize keeps the mist', () => { const g = breath(2); g.resize(900); assert.ok(g.at(450, 300) > .6); run(g, 1); });
test('a new stroke can start on top of an old one', () => { const g = breath(2.5); write(g, [[560, 300], [640, 300], [720, 300]]); assert.ok(g.at(620, 300) < .15 && g.near(620, 300)); assert.ok(!g.near(100, 600)); });
