/** How small things fall, roll, slide and come to rest in the snow. Screen pixels at 720 tall, y down, seconds.
 *  Every kind has its real outline as a few circles, so a box lies on its side, a candy cane falls over and only a glass ball rolls.
 *  Snow is soft: it stops what falls into it, gives way under weight, holds things on gentle slopes and does not throw them back. */
export const L = { g: 1150, firm: 716, step: 1 / 120, soft: 42, out: 26, grip: 16, mu: .55, hold: .34, wake: .8, plough: 7 };
const pair = (x, y, r) => [[-x, y, r], [x, y, r]];
/** x, y, radius of each circle in units of the thing's r. m: weight, sink: how deep it lies in pixels, hop: how much a hard fall bounces, air: how much the air slows it. */
export const BUILD = {
  ball: { m: .8, sink: 6, hop: .2, air: .1, round: true, parts: [[0, 0, .97]] },
  candy: { m: .7, sink: 4, hop: .12, air: .2, parts: [[-.32, -.8, .15], [-.32, -.35, .15], [-.32, .1, .15], [-.32, .55, .15], [-.32, .92, .15], [.05, -.95, .14], [.4, -.78, .14]] },
  bell: { m: 1.2, sink: 6, hop: .14, air: .1, parts: [[0, 0, .42], [0, -.95, .12], [0, .82, .18], ...pair(.3, -.7, .14), ...pair(.5, .2, .15), ...pair(.84, .68, .12)] },
  ginger: { m: .8, sink: 5, hop: .08, air: .2, parts: [[0, .1, .34], [0, -.72, .27], ...pair(.72, -.28, .15), ...pair(.33, .86, .15)] },
  flake: { m: .25, sink: 3, hop: 0, air: 1.6, parts: [[0, 0, .3], ...pair(.9, 0, .1), ...pair(.45, -.78, .1), ...pair(.45, .78, .1)] },
  gift: { m: 2.2, sink: 8, hop: .06, air: .05, parts: [[0, 0, .6], [0, .66, .14], ...pair(.78, -.62, .14), ...pair(.78, .66, .14), ...pair(.78, 0, .14), ...pair(.25, -.85, .19)] },
  star: { m: 1, sink: 6, hop: .14, air: .15, parts: [[0, 0, .48], [0, -.94, .1], ...pair(.87, -.28, .1), ...pair(.55, .8, .1)] },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), build = i => BUILD[i.thing.kind] || BUILD.ball;
/** The circles of a thing where they are now. */
export function parts(i) { const c = Math.cos(i.rot), s = Math.sin(i.rot); return build(i).parts.map(([x, y, r]) => ({ x: i.x + (x * c - y * s) * i.r, y: i.y + (x * s + y * c) * i.r, r: r * i.r })); }
const inertia = i => i.r * i.r * (build(i).round ? .5 : .42);
const kick = (i, rx, ry, jx, jy) => { i.vx += jx; i.vy += jy; i.vr += (rx * jy - ry * jx) / inertia(i); };
const give = (i, rx, ry, nx, ny) => { const t = rx * ny - ry * nx; return 1 / (1 + t * t / inertia(i)); };        // how much of a push at that point moves it instead of turning it
export const rouse = i => { i.rest = false; i.calm = 0; i.seat = null; i.buried = 0; };

/** Which circles are in the snow, how deep, and how much of the weight that carries (1 = all of it). */
function bed(i, surface) {
  const b = build(i), list = []; let load = 0;
  for (const p of parts(i)) {
    const top = surface(p.x), s = clamp((surface(p.x + 5) - surface(p.x - 5)) / 10, -1.5, 1.5), n = Math.hypot(1, s), d = (p.y - top) / n + p.r; if (d <= 0) continue;
    list.push({ d, s, nx: s / n, ny: -1 / n, rx: p.x - i.x - s / n * p.r, ry: p.y - i.y + p.r / n, r: p.r }); load += d / b.sink;
  }
  return { list, load };
}

function move(i, h, surface, W, say) {
  const b = build(i); i.vy += L.g * h; const slow = Math.exp(-b.air * h); i.vx *= slow; i.vy *= slow; const { list, load } = bed(i, surface), share = load > 1.7 ? 1.7 / load : 1; i.load = load;
  if (list.length) {
    const low = list.reduce((a, q) => q.d > a.d ? q : a), hit = -(i.vx * low.nx + i.vy * low.ny);
    if (!i.down && hit > 90) { i.hit = hit; say('land', i.x, { thing: i.thing, r: i.r, force: Math.min(1, hit / 700), m: b.m, vx: i.vx }); }
    i.down = .1;
    for (const q of list) {
      const { rx, ry } = q, full = Math.min(1, q.d / (q.r * .6 + 4)), hold = Math.abs(q.s) < L.hold && !(b.round && Math.hypot(i.vx, i.vy) > 60); let nx = q.nx, ny = q.ny;
      const lift = L.g * h * q.d / b.sink * share; kick(i, b.round ? 0 : rx, b.round ? 0 : ry, hold ? 0 : nx * lift, hold ? -lift : ny * lift);              // on a gentle slope the snow carries it straight up, so nothing creeps
      const vx = i.vx - i.vr * ry, vy = i.vy + i.vr * rx, vn = vx * nx + vy * ny, stop = -vn * give(i, rx, ry, nx, ny) * (1 - Math.exp(-(vn < 0 ? L.soft : L.out) * full * h)); kick(i, rx, ry, nx * stop, ny * stop);
      const tx = -ny, ty = nx, vt = (i.vx - i.vr * ry) * tx + (i.vy + i.vr * rx) * ty, most = L.mu * (lift + Math.abs(stop)) + .6 * full * h * L.g * .25; const rub = clamp(-vt * give(i, rx, ry, tx, ty) * (1 - Math.exp(-L.grip * full * h)), -most, most); kick(i, rx, ry, tx * rub, ty * rub);
    }
    const s = low.s, still = Math.abs(s) < L.hold && Math.hypot(i.vx, i.vy) < 45 ? 7 : 0, drag = Math.exp(-((b.round ? 1.3 : 2.4) * Math.min(1, load) + still) * h), roll = 130 * h * Math.min(1, load); i.vx -= clamp(i.vx, -roll, roll); i.vx *= drag; i.vr *= Math.exp(-((b.round ? 1 : 5) * Math.min(1, load) + still) * h);
    if (i.hit > 330 && i.vy > -30 && -(i.vx * low.nx + i.vy * low.ny) < i.hit * .25) { i.vy -= i.hit * b.hop; i.vr += (i.vx * .02 - i.vr) * .3; i.hit = 0; }
    i.trail = (i.trail || 0) + Math.abs(i.vx) * h; if (i.trail > L.plough) { i.trail = 0; if (Math.abs(i.vx) > 30) say('plough', i.x + Math.sign(i.vx) * i.r * .3, { dir: Math.sign(i.vx), r: i.r, deep: Math.min(low.d, i.r * .5) }); }
  } else if (i.down) { i.down = Math.max(0, i.down - h); if (!i.down) i.hit = 0; }
  i.vr = clamp(i.vr, -16, 16); i.x += i.vx * h; i.y += i.vy * h; i.rot += i.vr * h; i.turn += Math.min(5, Math.hypot(i.vx, i.vy) * .012) * h;
  for (const p of parts(i)) if (p.y + p.r > L.firm) { i.y -= p.y + p.r - L.firm; i.vy = Math.min(i.vy, 0); i.down = .1; i.load = Math.max(i.load, 1); }      // the bottom of the screen is firm
  if (i.x < i.r && i.vx < 0 || i.x > W - i.r && i.vx > 0) i.vx *= -.35; i.x = clamp(i.x, i.r * .6, W - i.r * .6);
}

/** The deepest overlap between two sets of circles, or null. n points from b to a. */
function meet(A, B) { let best = null; for (const p of A) for (const q of B) { const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || .01, o = p.r + q.r - d; if (o > 0 && (!best || o > best.o)) best = { o, nx: dx / d, ny: dy / d, x: q.x + dx / d * q.r, y: q.y + dy / d * q.r, ball: q.ball }; } return best; }
const near = (a, b, pad = 0) => Math.hypot(a.x - b.x, a.y - b.y) < (a.r + b.r) * 1.12 + pad;

function bump(a, b, hurt) {
  if (a.rest && b.rest || !near(a, b)) return; const c = meet(parts(a), parts(b)); if (!c) return; const { nx, ny } = c, ax = c.x - a.x, ay = c.y - a.y, bx = c.x - b.x, by = c.y - b.y;
  const vx = a.vx - a.vr * ay - (b.vx - b.vr * by), vy = a.vy + a.vr * ax - (b.vy + b.vr * bx), vn = vx * nx + vy * ny; if (vn < -45) for (const i of [a, b]) if (i.rest) rouse(i);
  const wa = a.rest ? 0 : 1 / build(a).m, wb = b.rest ? 0 : 1 / build(b).m, ia = wa / give(a, ax, ay, nx, ny), ib = wb / give(b, bx, by, nx, ny); if (!wa && !wb) return;
  const fix = Math.min(3, Math.max(0, c.o - .6) * .3) / (wa + wb), la = ny > .3 && a.load > 1.15 ? 0 : wa, lb = ny < -.3 && b.load > 1.15 ? 0 : wb; a.x += nx * fix * wa; a.y += ny * fix * la; b.x -= nx * fix * wb; b.y -= ny * fix * lb;      // a thing already pressed into the snow is not pushed further down
  a.by = b.by = .1; if (vn >= 0) return;
  const j = -vn * (vn < -120 ? 1.25 : 1) / (ia + ib), tx = -ny, ty = nx, vt = vx * tx + vy * ty, f = clamp(-vt / ((wa / give(a, ax, ay, tx, ty)) + (wb / give(b, bx, by, tx, ty))), -j * .35, j * .35), px = nx * j + tx * f, py = ny * j + ty * f;
  kick(a, ax, ay, px * wa, py * wa); kick(b, bx, by, -px * wb, -py * wb); if (vn < -160) hurt(a, b, -vn, c);
}
/** Snowballs and snowmen are far heavier than anything that lies about: things give way to them and slide off. */
function against(i, balls, hurt) {
  const list = balls.filter(b => Math.hypot(i.x - b.x, i.y - b.y) < i.r * 1.15 + b.r); if (!list.length) return; const c = meet(parts(i), list.map(b => ({ x: b.x, y: b.y, r: b.r * .96, ball: b }))); if (!c) return; const b = c.ball, moving = Math.hypot(b.vx, b.vy) > 25;
  if (i.rest) { if (c.o < 2.5 && !moving) return; rouse(i); } let { nx, ny } = c; if (ny > .2) { ny = .2; nx = (Math.sign(nx) || 1) * .98; }                              // never pressed straight down under a ball: aside
  const rx = c.x - i.x, ry = c.y - i.y, vx = i.vx - i.vr * ry - b.vx, vy = i.vy + i.vr * rx - b.vy, vn = vx * nx + vy * ny, fix = Math.min(5, c.o * .35); i.x += nx * fix; i.y += ny * fix; i.by = .1; if (vn >= 0) return;
  const j = -vn * 1.15 * give(i, rx, ry, nx, ny), tx = -ny, ty = nx, f = clamp(-(vx * tx + vy * ty) * give(i, rx, ry, tx, ty), -j * .4, j * .4); kick(i, rx, ry, nx * j + tx * f, ny * j + ty * f); if (vn < -160) hurt(i, b, -vn, c);
}

/** Moves everything that lies or falls. surface(x): height of the snow. balls: [{x, y, r, vx, vy}]. say(type, x, more) reports 'land', 'plough', 'clink' and 'thud'. */
export function tumble(list, dt, surface, W, say, balls = []) {
  const n = Math.max(1, Math.ceil(dt / L.step - .01)), h = dt / n, clink = (a, b, v, c) => { if (a.quiet > 0) return; a.quiet = .15; say('clink', c.x, { thing: a.thing, force: Math.min(1, v / 700) }); }, thud = (i, b, v, c) => { if (i.quiet > 0) return; i.quiet = .15; say('thud', c.x, { y: c.y, ball: b, thing: i.thing, m: build(i).m, vx: i.vx, force: Math.min(1, v / 700) }); };
  for (const i of list) { i.age += dt; i.quiet = Math.max(0, (i.quiet || 0) - dt); if (i.rest) settle(i, dt, surface, list, balls); }
  for (let k = 0; k < n; k++) {
    for (const i of list) if (!i.rest) { i.by = Math.max(0, (i.by || 0) - h); move(i, h, surface, W, say); }
    for (let a = 0; a < list.length; a++) { for (let b = a + 1; b < list.length; b++) if (list[a].age > .3 && list[b].age > .3) bump(list[a], list[b], clink); if (balls.length) against(list[a], balls, thud); }      // things that leave one hand together do not push each other at first
    for (const i of list) if (!i.rest) { if (i.by > 0 && Math.hypot(i.vx, i.vy) < 70) { const e = Math.exp(-7 * h); i.vx *= e; i.vr *= e; } const held = i.load > .75 && i.load < 1.6 || i.by > 0 || i.y + i.r > L.firm - 2, a = i.seat; if (!held || !a || Math.hypot(i.x - a.x, i.y - a.y) > 3.4 || Math.abs(i.rot - a.rot) > .09) { i.seat = { x: i.x, y: i.y, rot: i.rot }; i.calm = 0; } else i.calm += h; if (i.calm > .3) { i.rest = true; i.vx = i.vy = i.vr = 0; i.down = .1; i.hit = 0; } }      // it has not got anywhere for a while: it lies still
  }
}
/** Lying still. It wakes when the snow or whatever it leaned on is no longer there; snow on top of it buries it. */
function settle(i, dt, surface, list, balls) {
  const top = surface(i.x); i.buried = top < i.y - i.r * 1.15 ? (i.buried || 0) + dt : 0; if (bed(i, surface).load > L.wake * .75 || i.y + i.r > L.firm - 1) return;
  for (const o of list) if (o !== i && o.y > i.y && near(i, o, 3)) { if (o.rest && meet(parts(i).map(p => ({ ...p, r: p.r + 2.5 })), parts(o))) return; } if (balls.length && meet(parts(i).map(p => ({ ...p, r: p.r + 2.5 })), balls)) return; rouse(i);
}
/** Which of the nine pictures of a thing to show: how far it has swung round. */
export const facing = i => 4 + Math.round(Math.sin(i.turn) * 2.4);
