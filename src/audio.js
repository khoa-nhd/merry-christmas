/** Sound: real snow recordings (Kenney, CC0) and a synthesised felt-soft Christmas tune. */
const TUNE = [ // "We Wish You a Merry Christmas" (traditional). [semitones above F, beats]
  [-5,1],[0,1],[0,.5],[2,.5],[0,.5],[-1,.5],[-3,1],[-3,1],[-3,1],[2,1],[2,.5],[4,.5],[2,.5],[0,.5],[-1,1],[-5,1],[-5,1],[4,1],[4,.5],[5,.5],[4,.5],[2,.5],[0,1],[-3,1],[-5,.5],[-5,.5],[-3,1],[2,1],[-1,1],[0,3]];
const CHORDS = [[0,4,7],[5,9,12],[2,7,11],[-1,4,7],[4,9,12],[-3,2,5],[2,7,11],[0,4,7]].map(c => c.map(n => n - 12)), F4 = 349.23, BEAT = .5;

export function buildGraph(ac, dest) {
  const out = ac.createGain(), bus = ac.createGain(), warm = ac.createBiquadFilter(), wet = ac.createGain(), room = ac.createConvolver(), n = ac.sampleRate * 1.6 | 0, ir = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += ((Math.random() * 2 - 1) - y) * .16; d[i] = y * (1 - i / n) ** 3; } }
  room.buffer = ir; room.normalize = true; wet.gain.value = .35; warm.type = 'lowpass'; warm.frequency.value = 5200; warm.Q.value = .3; bus.connect(warm); warm.connect(out); warm.connect(room).connect(wet).connect(out); out.connect(dest);
  return { out, bus };
}
/** A soft felt-hammer note. */
export function note(ac, to, t, hz, v) {
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(hz * 5, t); lp.frequency.exponentialRampToValueAtTime(hz * 1.6, t + .7); lp.connect(to);
  for (const [m, g, d] of [[1, 1, 2.2], [2.002, .28, 1.3], [3.005, .10, .7], [4.01, .04, .4]]) { const o = ac.createOscillator(), e = ac.createGain(); o.frequency.value = hz * m; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v * g, t + .012); e.gain.setTargetAtTime(0, t + .012, d / 4.5); o.connect(e).connect(lp); o.start(t); o.stop(t + d + .4); }
}
/** A plucked music-box tine. */
export function bell(ac, to, t, hz, v) {
  for (const [m, g, d] of [[1, 1, 1.6], [3.01, .16, .5], [6.2, .05, .12]]) { const o = ac.createOscillator(), e = ac.createGain(); o.frequency.value = hz * m; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v * g, t + .003); e.gain.setTargetAtTime(0, t + .004, d / 4.5); o.connect(e).connect(to); o.start(t); o.stop(t + d + .3); }
}
/** No tune: a few sparse, distant bells. */
export function chimes(ac, to, t) { const N = [0, 4, 7, 12, 14, 16, 19]; let x = t; for (let i = 0; i < 12; i++) { bell(ac, to, x, F4 * 2 ** (N[Math.random() * N.length | 0] / 12), .05 + Math.random() * .03); x += 1 + Math.random() * 1.6; } return x; }
/** The tune once through. Returns when it ends. */
export function carol(ac, to, t, v = .05, play = note, up = 0) {
  let x = t; for (const [n, b] of TUNE) { play(ac, to, x + Math.random() * .012, F4 * 2 ** ((n + up) / 12), v * (.82 + Math.random() * .3)); x += b * BEAT; }
  CHORDS.forEach((c, i) => c.forEach((n, k) => play(ac, to, t + BEAT * (1 + i * 3 + (k ? 1 + (k - 1) * .04 : 0)), F4 * 2 ** ((n + up) / 12), v * (k ? .26 : .42)))); return x;
}
const FILES = { snow: 5, soft: 5, pat: 3, thud: 1, glass: 5, bell: 5, wood: 5 };
/** Fetch and decode the recordings. A file that fails is simply left out. */
export async function loadSamples(ac) {
  const got = {};
  await Promise.all(Object.entries(FILES).map(async ([name, n]) => {
    const all = await Promise.all(Array.from({ length: n }, (_, i) => fetch(new URL(`../assets/sounds/${name}-${i}.mp3`, import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => ac.decodeAudioData(b)).catch(e => (console.warn('sound', name, i, e), null))));
    got[name] = all.filter(Boolean);
  }));
  return got;
}
/** Play one recording, never the same take twice running, each time a little different. */
export function hit(ac, to, set, t, { v = .3, rate = 1, low = 9000, high = 20, soft = .004 } = {}) {
  if (!set?.length) return;
  let k = Math.random() * set.length | 0; if (k === set.last) k = (k + 1) % set.length; set.last = k;
  const s = ac.createBufferSource(), lp = ac.createBiquadFilter(), hp = ac.createBiquadFilter(), e = ac.createGain();
  s.buffer = set[k]; s.playbackRate.value = rate * (.93 + Math.random() * .14); lp.type = 'lowpass'; lp.frequency.value = low; hp.type = 'highpass'; hp.frequency.value = high;
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v * (.8 + Math.random() * .3), t + soft); s.connect(lp).connect(hp).connect(e).connect(to); s.start(t);
}
/** Many short overlapping slivers of the recordings: a continuous crumble with no footstep rhythm. Fills `span` seconds. */
function crumble(ac, to, set, t, span, { v, rate, low, high = 20, len = .11, every = .028 }) {
  if (!set?.length) return;
  for (let x = 0; x < span; x += every * (.6 + Math.random() * .8)) {
    const b = set[Math.random() * set.length | 0], s = ac.createBufferSource(), lp = ac.createBiquadFilter(), hp = ac.createBiquadFilter(), e = ac.createGain(), at = t + x, a = v * (.5 + Math.random() * .7);
    s.buffer = b; s.playbackRate.value = rate * (.85 + Math.random() * .3); lp.type = 'lowpass'; lp.frequency.value = low; hp.type = 'highpass'; hp.frequency.value = high;
    e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(a, at + len * .45); e.gain.linearRampToValueAtTime(0, at + len); s.connect(lp).connect(hp).connect(e).connect(to); s.start(at, Math.random() * Math.max(0, b.duration * .7 - len)); s.stop(at + len + .01);
  }
}
const none = () => .3;
/** The choices for each action. roll and sweep return the seconds until they should be called again. */
export const VOICES = {
  roll: {
    A: (ac, to, S, t, k) => { hit(ac, to, S.snow, t, { v: .08 + .10 * k, rate: .72 + .16 * k, low: 4200, soft: .015 }); return (.27 - .12 * k) * (.85 + Math.random() * .3); },
    B: (ac, to, S, t, k) => { crumble(ac, to, S.snow, t, .12, { v: .10 + .16 * k, rate: .6 + .15 * k, low: 2400 }); return .12; },
    C: (ac, to, S, t, k) => { crumble(ac, to, S.soft, t, .12, { v: .20 + .30 * k, rate: .7 + .2 * k, low: 1800, len: .16 }); return .12; },
    D: (ac, to, S, t, k) => { hit(ac, to, S.snow, t, { v: .14 + .08 * k, rate: .5, low: 1700, soft: .03 }); return (.5 - .18 * k) * (.9 + Math.random() * .2); },
    Off: none },
  sweep: {
    A: (ac, to, S, t, k) => { hit(ac, to, S.snow, t, { v: .08 + .12 * k, rate: 1.05, low: 3600, high: 420, soft: .07 }); return (.22 - .08 * k) * (.8 + Math.random() * .4); },
    B: (ac, to, S, t, k) => { crumble(ac, to, S.snow, t, .12, { v: .10 + .20 * k, rate: 1.2, low: 5000, high: 700, len: .14, every: .022 }); return .12; },
    C: (ac, to, S, t, k) => { crumble(ac, to, S.soft, t, .12, { v: .16 + .26 * k, rate: 1.1, low: 2600, high: 200, len: .18 }); return .12; },
    Off: none },
  land: {
    A: (ac, to, S, t, v, r) => { hit(ac, to, S.pat, t, { v: .20 * v, rate: Math.max(.6, 1.15 - r / 150), low: 1800 }); hit(ac, to, S.snow, t, { v: .20 * v, rate: Math.max(.65, 1.05 - r / 220), low: 5000 }); },
    B: (ac, to, S, t, v, r) => hit(ac, to, S.pat, t, { v: .30 * v, rate: Math.max(.5, .95 - r / 170), low: 900 }),
    C: (ac, to, S, t, v, r) => hit(ac, to, S.snow, t, { v: .30 * v, rate: Math.max(.5, .85 - r / 220), low: 2600 }),
    D: (ac, to, S, t, v, r) => hit(ac, to, S.soft, t, { v: .70 * v, rate: Math.max(.55, .95 - r / 200), low: 2200 }),
    Off: none },
  smash: {
    A: (ac, to, S, t) => { hit(ac, to, S.thud, t, { v: .16, rate: .9, low: 900 }); [0, .05, .13, .24].forEach((d, i) => hit(ac, to, S.snow, t + d, { v: .28 - i * .05, rate: .8 + i * .1, low: 6000 })); },
    B: (ac, to, S, t) => { hit(ac, to, S.pat, t, { v: .22, rate: .6, low: 900 }); crumble(ac, to, S.snow, t, .5, { v: .20, rate: .8, low: 3200 }); },
    C: (ac, to, S, t) => { hit(ac, to, S.soft, t, { v: .4, rate: .6, low: 1800 }); crumble(ac, to, S.soft, t + .03, .4, { v: .22, rate: .9, low: 2400, len: .16 }); },
    Off: none },
  music: { A: (ac, to, t) => carol(ac, to, t, .05), B: (ac, to, t) => carol(ac, to, t, .04, bell, 12), C: (ac, to, t) => chimes(ac, to, t), Off: (ac, to, t) => t },
};
/** Chosen by ear on sounds.html. */
const DEFAULTS = { roll: 'B', sweep: 'C', land: 'A', smash: 'A', music: 'A' };
export const picks = () => { let p = {}; try { p = JSON.parse(localStorage.getItem('sound-picks')) || {}; } catch {} return Object.fromEntries(Object.keys(VOICES).map(k => [k, VOICES[k][p[k]] ? p[k] : DEFAULTS[k]])); };

/** A soft breath: dull air, no hiss. Returns its volume. */
export function breathAir(ac, to) {
  const n = ac.sampleRate * 3, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let y = 0; for (let i = 0; i < n; i++) { y += ((Math.random() * 2 - 1) - y) * .12; d[i] = y * 2.4; } for (let i = 0; i < 4000; i++) d[i] *= i / 4000, d[n - 1 - i] *= i / 4000;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = .5; g.gain.value = 0; s.connect(f).connect(g).connect(to); s.start(); return g;
}

export class Sound {
  off = { sound: false, music: false }; next = Infinity; samples = {}; nextRoll = 0; nextSweep = 0; nextRub = 0; pick = picks();
  unlock() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    const ac = this.ac = new AudioContext(); Object.assign(this, buildGraph(ac, ac.destination)); for (const k of ['sound', 'music']) { const g = this[k] = ac.createGain(); g.gain.value = this.off[k] ? 0 : 1; g.connect(this.bus); } this.next = ac.currentTime + 1;
    this.air = breathAir(ac, this.sound);
    loadSamples(ac).then(s => { this.samples = s; });
  }
  /** which: 'sound' (snow) or 'music'. Each has its own switch. */
  mute(which, v) { this.off[which] = v; if (this.ac) this[which].gain.setTargetAtTime(v ? 0 : 1, this.ac.currentTime, .05); }
  /** Called every frame: roll and sweep are 0..1. Snow crunches in steps, quicker as the hand moves quicker. */
  update(roll, sweep, breath = 0, rub = 0) {
    const ac = this.ac; if (!ac || ac.state !== 'running') return; const t = ac.currentTime;
    if (roll > .06 && t >= this.nextRoll) this.nextRoll = t + VOICES.roll[this.pick.roll](ac, this.sound, this.samples, t, roll);
    if (sweep > .06 && t >= this.nextSweep) this.nextSweep = t + VOICES.sweep[this.pick.sweep](ac, this.sound, this.samples, t, sweep);
    this.air.gain.setTargetAtTime(breath * .05, t, .12);
    if (rub > .08 && t >= this.nextRub) { crumble(ac, this.sound, this.samples.soft, t, .12, { v: .08 + .12 * rub, rate: 1.35, low: 1900, high: 300, len: .16 }); this.nextRub = t + .12; }
    if (t > this.next) this.next = VOICES.music[this.pick.music](ac, this.music, t + .05) + 20;
  }
  play(e) {
    if (!this.ac || this.ac.state !== 'running') return; const ac = this.ac, t = ac.currentTime;
    if (e.type === 'land' && e.v !== undefined) VOICES.land[this.pick.land](ac, this.sound, this.samples, t, Math.min(1, e.v / 1000), e.r);
    const S = this.samples, to = this.sound, up = [0, 4, 7, 12, 16, 19];
    if (e.type === 'hang' || e.type === 'take') { const k = e.type === 'hang' ? 1 : .45, m = e.thing.sound; if (m === 'soft') hit(ac, to, S.wood, t, { v: .16 * k, rate: 1.1, low: 4000 }); else if (m === 'bell') hit(ac, to, S.bell, t, { v: .13 * k, rate: 1.9, low: 6000 }); else hit(ac, to, S.glass, t, { v: .15 * k, rate: 1.25, low: 8000 }); }
    if (e.type === 'fell') { hit(ac, to, S.pat, t, { v: .16 * e.force, rate: 1.1, low: 1600 }); hit(ac, to, S.soft, t, { v: .22 * e.force, rate: 1.1, low: 2400 }); if (e.thing.sound === 'bell') hit(ac, to, S.bell, t, { v: .05 * e.force, rate: 1.7, low: 3500 }); }
    if (e.type === 'burst') { hit(ac, to, S.soft, t, { v: .3, rate: .8, low: 2600, soft: .03 }); for (let i = 0; i < 6; i++) hit(ac, to, S.glass, t + .04 + i * .05, { v: .07, rate: 1.2 + i * .1 }); }
    if (e.type === 'grow') bell(ac, to, t, F4 * 2 ** (up[e.step % 6] / 12 + (e.step / 6 | 0)), .022);
    if (e.type === 'grown' || e.type === 'wrapped') up.slice(0, 5).forEach((n, i) => bell(ac, to, t + i * .07, F4 * 2 ** (n / 12 + 1), .035));
    if (e.type === 'lights') { hit(ac, to, S.wood, t, { v: .16, rate: 1.7, low: 5000 }); up.forEach((n, i) => bell(ac, to, t + .08 + i * .05, F4 * 2 ** (n / 12 + 1), .03)); }
    if (e.type === 'dark') hit(ac, to, S.wood, t, { v: .14, rate: 1.3, low: 3500 });
    if (e.type === 'finale') { for (let i = 0; i < 22; i++) hit(ac, to, S.bell, t + 1.4 + i * .42, { v: .035 + .05 * Math.sin(i / 21 * Math.PI), rate: 2.7, low: 9000, high: 900 }); if (this.next > t + 4) { this.next = carol(ac, this.music, t + .6, .075, bell, 12) + 14; carol(ac, this.music, t + .6, .05); } }
    if (e.type === 'ice') [0, 7, 12].forEach((n, i) => bell(ac, to, t + i * .11, F4 * 2 ** (n / 12 + 2), .010)); if (e.type === 'melt') bell(ac, to, t, F4 * 2 ** (7 / 12 + 1), .010);
    if (e.type === 'wish') [0, 4, 7, 12, 16].forEach((n, i) => bell(ac, to, t + i * .06, F4 * 2 ** (n / 12 + 2), .009)); if (e.type === 'train') for (let i = 0; i < 4; i++) hit(ac, to, S.bell, t + .8 + i * .6, { v: .028, rate: 1.1, low: 2600 });
    if (e.type === 'smash') VOICES.smash[this.pick.smash](ac, this.sound, this.samples, t);
  }
}
