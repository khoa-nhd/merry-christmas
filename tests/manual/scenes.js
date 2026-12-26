// What a player does in front of the camera, played by the artificial hand of rig.js. Distances in centimetres, about 110 cm from the camera: there an open hand is a fifth of the picture's height, as measured with a real player.
import { truth } from './rig.js';
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, mix = (a, b, k) => a + (b - a) * k;
/** Nobody holds a hand quite still: a slow drift and a fine tremble. */
const alive = (t, s, big = .35, fine = .03) => big * (Math.sin(t * 1.7 + s) * .6 + Math.sin(t * 2.9 + s * 2.3) * .4) + fine * (Math.sin(t * 51 + s * 5) + Math.sin(t * 63 + s * 3));
/** Through points at given times: [[t, x, y], ...], without stopping at them (corner: slower there, like real writing). */
const through = keys => t => { let i = keys.findIndex(k => k[0] > t); if (i < 0) return keys.at(-1).slice(1); if (i === 0) return keys[0].slice(1); const g = n => keys[clamp(n, 0, keys.length - 1)], [p, a, b, q] = [g(i - 2), g(i - 1), g(i), g(i + 1)], h = b[0] - a[0], u = (t - a[0]) / h; return a.slice(1).map((v, c) => { const m0 = (b[c + 1] - p[c + 1]) / Math.max(.001, b[0] - p[0]) * h, m1 = (q[c + 1] - a[c + 1]) / Math.max(.001, q[0] - a[0]) * h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b[c + 1] + (u3 - u2) * m1; }); };
/** Changing the shape of the hand: [[t, pose, seconds it takes], ...]. */
const shapes = list => t => { let now = { [list[0][1]]: 1 }; for (const [at, pose, takes = .18] of list) { const k = ease((t - at) / takes); if (k <= 0) break; const next = {}; for (const n in now) next[n] = now[n] * (1 - k); next[pose] = (next[pose] || 0) + k; now = next; } for (const n in now) if (now[n] < 1e-3) delete now[n]; return now; };
const arm = (h, s = 0) => { h.elbow = [h.at[0] * .55 + (h.left ? -10 : 9), h.at[1] * .35 + 25, h.at[2] + 9 + s]; return h; };
const hand = (t, seed, o) => arm({ yaw: 0, pitch: 12, roll: 0, ...o, at: [o.at[0] + alive(t, seed), o.at[1] + alive(t, seed + 1.4), o.at[2] + alive(t, seed + 2.6, .7, .04)], ...{ yaw: (o.yaw || 0) + alive(t, seed + 4, 3, .1), pitch: (o.pitch ?? 12) + alive(t, seed + 5, 3, .1), roll: (o.roll || 0) + alive(t, seed + 6, 3, .1) } });
/** The other hand lies on the lap, half out of the picture, and is not playing. */
const lap = t => arm({ at: [27 + alive(t, 9, .3, .01), 39.5 + alive(t, 11, .5, .01), 112], yaw: 14, pitch: 76, roll: -30, pose: { loose: 1 }, left: true });
const letters = [[0, -13, 4], [.55, -13, -5], [1.0, -8, 4], [1.45, -8, -5], [1.8, -4, 0], [2.05, -5.2, 2.5], [2.35, -3.4, 4.2], [2.65, -1.6, 2], [2.9, -3.6, -.2], [3.3, 1, 2.2], [3.65, 4.2, 2], [3.95, 3, -.3], [4.3, .9, 2], [4.7, 3.2, 4.4], [5.1, 6, 3.4], [5.5, 7.6, -5.4], [6.0, 7.8, 4], [6.5, 9.5, 4.2], [7.2, 2, -4], [7.8, -9, -3], [8.4, -12, 3], [9.0, -4, 5], [9.6, 6, 0], [10.2, 10, -4]];
const pen = through(letters), beat = (t, n) => { const k = Math.floor(t / n); return [k, t - k * n]; };

export const SCENES = {
  /** Holding still: open, then pointing. */
  rest: { secs: 7, act: t => t < 3.6 ? 'open' : 'point', hands: t => [hand(t, 1, { at: [-7, 1, 108], pose: shapes([[0, 'open'], [3.4, 'point', .22]])(t), pitch: mix(12, 48, ease((t - 3.4) / .4)) })] },
  /** Writing with the finger towards the screen. */
  write: { secs: 10, act: () => 'point', hands: t => { const [x, y] = pen(t); return [hand(t, 2, { at: [x - 1, y + 4, 112 - x * .12], pose: { point: 1 }, pitch: 60 - y * .9, yaw: x * .8, roll: -x * .5 })]; } },
  /** The same, finger almost straight at the camera. */
  straight: { secs: 10, act: () => 'point', hands: t => { const [x, y] = pen(t); return [hand(t, 3, { at: [x - 1, y + 3, 108], pose: { point: 1 }, pitch: 76 - y * .8, yaw: x * .6 })]; } },
  /** The same with the hand at ease: the thumb lies along the finger, the others only half folded. */
  aim: { secs: 10, act: () => 'point', hands: t => { const [x, y] = pen(t); return [hand(t, 3, { at: [x - 1, y + 3, 108], pose: { aim: 1 }, pitch: 72 - y * .8, yaw: x * .6 })]; } },
  /** Take a thing between finger and thumb, carry it, let it go, again and again. */
  pinch: { secs: 10.5, hands: t => { const [k, u] = beat(t, 2.6), side = k % 2 ? 1 : -1, x = mix(-13, 9, ease((u - .75) / .95) * (side > 0 ? -1 : 1) + (side > 0 ? 1 : 0)), high = n => [2, -5, 5, -2][n % 4], y = mix(high(k), high(k + 1), ease((u - 2.05) / .55)) - 4 * Math.sin(clamp((u - .75) / .95, 0, 1) * Math.PI); return [hand(t, 4, { at: [x, y + 4, 110], pose: shapes([[0, 'ready'], [.45, 'pinch', .17], [2.0, 'ready', .14]])(u), pitch: 24, yaw: -18 })]; } },
  /** Close the hand, carry, open. */
  fist: { secs: 10.5, hands: t => { const [k, u] = beat(t, 2.6), side = k % 2, x = mix(-14, 10, side ? 1 - ease((u - .8) / 1) : ease((u - .8) / 1)); return [hand(t, 5, { at: [x, 5 + mix(k % 3, (k + 1) % 3, ease((u - 2.05) / .55)) * 2, 112], pose: shapes([[0, 'open'], [.45, 'fist', .2], [2.05, 'open', .18]])(u), pitch: 16 })]; } },
  /** Pinch and throw: the fingers open while the hand flies. */
  throw: { secs: 9.2, hands: t => { const [k, u] = beat(t, 2.3), g = clamp((u - 1.2) / .3, 0, 1), x = mix(-12, 14, g < .5 ? 2 * g * g : 1 - 2 * (1 - g) ** 2), back = ease((u - 1.75) / .5); return [hand(t, 6, { at: [mix(x, -12, back), 3 - 9 * Math.sin(g * Math.PI * .5) * (1 - back), 110], pose: shapes([[0, 'ready'], [.4, 'pinch', .17], [1.38, 'ready', .1]])(u), pitch: 22, yaw: -14 })]; } },
  /** Wide sweeps with an open hand, slow and then fast. */
  sweep: { secs: 9, act: () => 'open', hands: t => { const w = t < 4 ? 2.6 : 7.4, p = t < 4 ? w * t : 2.6 * 4 + w * (t - 4), slow = ease((t - 3.4) / .6); return [hand(t, 7, { at: [17 * Math.sin(p) - 3, 8 + 2.5 * Math.cos(p * 2), 112], pose: { open: 1 }, pitch: 18, roll: 14 * Math.sin(p), yaw: 10 * Math.cos(p) * (1 - slow) })]; } },
  /** Round the upright axis like winding lights on a tree: finger up, first climbing, then going down. */
  wind: { secs: 11, act: () => 'point', hands: t => { const p = TAU * 1.05 * t, up = t < 5.5 ? ease(t / 5.3) : 1 - ease((t - 5.7) / 5); return [hand(t, 8, { at: [-3 + 9.5 * Math.sin(p), 13 - 20 * up, 110 - 9.5 * Math.cos(p)], pose: { point: 1 }, pitch: 22, yaw: -8 * Math.sin(p), roll: 6 * Math.sin(p) })]; }, turns: 1.05, way: 1 },
  /** The same with a loose hand, the other way round, smaller and slower. */
  windloose: { secs: 11, act: () => 'loose', hands: t => { const p = -TAU * .75 * t, up = 1 - ease((t - .5) / 9.5); return [hand(t, 12, { at: [2 + 7 * Math.sin(p), 10 - 18 * up, 112 - 7 * Math.cos(p)], pose: { loose: .7, open: .3 }, pitch: 26, yaw: 6 * Math.sin(p) })]; }, turns: .75, way: -1 },
  /** Things that are not winding: waving, wiping, writing circles flat against the screen, reaching in and out. */
  notwind: { secs: 12, hands: t => {
    const parts = [u => ({ at: [-3 + 9 * Math.sin(u * 8), 1, 110], pose: { open: 1 }, roll: 22 * Math.sin(u * 8), pitch: 12 }), u => ({ at: [-3 + 15 * Math.sin(u * 4.2), 3, 110], pose: { open: 1 }, roll: 10 * Math.sin(u * 4.2), pitch: 12 }), u => ({ at: [-3 + 6 * Math.sin(u * 5.5), 4 + 6 * Math.cos(u * 5.5), 110], pose: { point: 1 }, roll: 0, pitch: 58 }), u => ({ at: [-3 + alive(u, 3, 2), 3, 110 - 11 * Math.sin(u * 4.5)], pose: { point: 1 }, roll: 0, pitch: 40 })];
    const n = Math.min(3, Math.floor(t / 3)), a = parts[n](t - n * 3), k = n < 3 ? ease((t - n * 3 - 2.55) / .45) : 0; if (!k) return [hand(t, 13, a)]; const b = parts[n + 1](t - n * 3 - 3), pose = {}; for (const q in a.pose) pose[q] = 1 - k; for (const q in b.pose) pose[q] = (pose[q] || 0) + k; return [hand(t, 13, { at: a.at.map((v, i) => mix(v, b.at[i], k)), roll: mix(a.roll, b.roll, k), pitch: mix(a.pitch, b.pitch, k), pose })]; } },
  /** Four claps, the hands seen half from the side, then both hands resting close together. Lights go on, off, on, off. */
  clap: { secs: 9, tree: true, hands: t => { const u = t % 1.6, g = t < 6.4 ? mix(13, 1.6, ease((u - .75) / .2)) + (13 - 1.6) * ease((u - 1.05) / .4) : mix(13, 7, ease((t - 6.6) / 1.2)); return [hand(t, 16, { at: [-g, 2, 110], pose: { open: 1 }, yaw: 68, pitch: 14 }), hand(t, 17, { at: [g, 2, 110], pose: { open: 1 }, yaw: -68, pitch: 14, left: true })]; }, both: true },
  /** Both hands pinching: pull apart, push together, turn. */
  two: { secs: 10.5, hands: t => { const c = shapes([[0, 'ready'], [.7, 'pinch', .18], [9.4, 'ready', .15]])(t), k = ease((t - 1.2) / 1.6) - ease((t - 3.6) / 1.6), a = .6 * Math.sin(clamp(t - 5.6, 0, 9) * 1.5) * ease((t - 5.6) / .5), r = 9 + 7 * k, x = r * Math.cos(a), y = r * Math.sin(a); return [hand(t, 14, { at: [-x, 2 - y, 110], pose: c, pitch: 24, yaw: -16 }), hand(t, 15, { at: [x, 2 + y, 110], pose: c, pitch: 24, yaw: 162, left: true })]; }, both: true },
};
/** The scene as the rig wants it, with the idle hand in the lap. */
export const film = name => t => ({ hands: [...SCENES[name].hands(t), ...(SCENES[name].both ? [] : [lap(t)])], sway: [.002 * Math.sin(t * .9), .0015 * Math.sin(t * .6 + 1)] });
/** What is really so at a moment, hand by hand: joints, the place it acts with, and whether it is closed. */
export const facts = (name, t) => SCENES[name].hands(t).map(h => { const T = truth(h), size = Math.hypot((T.q[0][0] - T.q[9][0]) * 16 / 9, T.q[0][1] - T.q[9][1]), w = h.pose, pinch = (w.pinch || 0), shut = pinch > .8 || (w.fist || 0) > .75; return { ...T, size, shut, held: pinch + (w.fist || 0), pose: { aim: 'point' }[Object.keys(w).sort((a, b) => w[b] - w[a])[0]] || Object.keys(w).sort((a, b) => w[b] - w[a])[0], sure: Math.max(...Object.values(w)) > .97 }; });
