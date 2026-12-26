import { C } from './config.js';
import { World } from './world.js';
import { hold, reading, glide, glider } from './glide.js';
import { Renderer } from './render.js';
import { bindPointer } from './pointer.js';
import { Winder } from './wind.js';
import { HandCamera, videoBox } from './hands.js';
import { Sound } from './audio.js';
import { Glass } from './glass.js';
import { GlassView } from './render-glass.js';
import { Stage } from './stage/stage.js';
import { Decor, D } from './stage/decor.js';
import { compose } from './photo.js';
import { Frost } from './frost.js';

await new Promise(go => { requestAnimationFrame(() => setTimeout(go)); setTimeout(go, 400); });      // the page shows itself first: waking the graphics card can take a second
const $ = id => document.getElementById(id), canvas = $('scene'), video = $('cam'), sound = new Sound(), view = new Renderer(canvas);
const world = new World(view.W + 2 * C.outside, -C.outside);
const toWorld = (x, y) => ({ x: x / innerHeight * C.H - world.margin, y: y / innerHeight * C.H });
const glass = new Glass(view.W), pane = new GlassView($('glass')); pane.resize(view.W); const frost = new Frost($('frost'));

// ---------- the scene behind the snow ----------
const stage = new Stage($('back')), decor = new Decor(stage.cam, view.W), skyHands = new Map(); stage.resize(view.W); view.decor = decor; view.pictures = (t, n) => stage.picture(t, n);
/** Open air: no snow, no ball or snowman there, so the hand is for the trees. Free air: no mist to write on either. */
const openAir = (x, y) => { const wx = x - world.margin; return y < world.surface(wx) - 26 && !world.bodies.some(b => b.centers().some(c => Math.hypot(wx - c.x, y - c.y) < c.r + 24)); }, freeAir = (x, y) => openAir(x, y) && !glass.near(x, y);
const thingAt = (x, y) => !!decor.giantAt(x, y) && freeAir(x, y) || decor.front.some(i => Math.hypot(i.x - x, i.y - y) < i.r * .9 && y < world.surface(x - world.margin) + 4);
bindPointer(canvas, world, toWorld, glass, {
  set: (id, closed) => skyHands.set(id, { ...skyHands.get(id), mouse: true, closed }), leave: (id, thrown) => { skyHands.delete(id); decor.leave(id, thrown); }, thing: thingAt,
  twice: (x, y) => { const b = decor.giantAt(x, y); if (b) { decor.change(b); return; } if (!(decor.treeAt(x, y) && decor.lights())) decor.burst(x, y); }, turn: (x, y) => { stage.cam.turn(x, y); seen.zoom = true; }, zoom: k => { stage.cam.scale(k); seen.zoom = true; },
});
addEventListener('keydown', e => { if (e.repeat || guide.open || $('shot').open || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'l' || e.key === 'L') decor.lights(); if (e.key === 'n' || e.key === 'N') { const p = toWorld(mouse.x, mouse.y); decor.conjure(p.x + world.margin, p.y); } if (e.key === 's' || e.key === 'S') decor.santa(); if (e.key === '0') stage.cam.reset(); if (e.key === 'h' || e.key === 'H') openGuide(); });
const onTitle = e => { const r = $('title').getBoundingClientRect(); return !document.body.classList.contains('party') && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom; };      // the snow falls in front of the words, so the click lands on the snow
canvas.addEventListener('click', e => { if (onTitle(e)) decor.santa(); }); canvas.addEventListener('pointermove', e => { canvas.style.cursor = e.pointerType === 'mouse' && onTitle(e) ? 'pointer' : ''; });
/** Every frame: tell the scene where each hand is, in screen units. */
function feedSky(dt) {
  const now = performance.now() / 1000;
  for (const [id, h] of skyHands) {
    const p = world.pointers.get(id); if (!p) { skyHands.delete(id); decor.leave(id); continue; } let x = p.x + world.margin, y = p.y;
    if (h.mouse) { decor.hand(id, { x, y, closed: h.closed, mouse: true, fist: false, point: true, air: h.closed || freeAir(x, y) }); continue; }
    const ring = rings.get(id), wind = winders.get(id)?.take(now) || null; h.winds = wind ? now : h.winds; const turning = now - (h.winds ?? -9) < .35;
    if (ring && (h.closed && (!h.fist || h.off && decor.hands.get(id)?.mode === 'hold') || h.hold)) { h.off = hold(h.off, { x, y }, ring, dt); x += h.off.x; y += h.off.y; } else { h.off = null; if (ring && (h.point || h.two) && !turning) { x = ring.x; y = ring.y; } }      // it acts with the fingertips; an open hand, a fist and a winding hand with the palm
    decor.hand(id, { x, y, closed: h.grip === 'air', fist: h.fist, point: h.point, two: h.two && !turning, palm: h.palm && !turning, size: h.size, air: h.grip === 'air' || openAir(x, y), wind }); h.hold = false; h.x = x; h.y = y;
  }
}
/** What each hand is doing, drawn where it acts, so nobody has to guess what the computer sees. */
function marks() {
  const now = performance.now() / 1000, out = []; for (const h of hands) {
    const p = world.pointers.get(h.id), s = skyHands.get(h.id), r = rings.get(h.id), m = decor.hands.get(h.id); if (!p || !s || !r) continue; const x = p.x + world.margin, y = p.y, ghost = h.ghost, turning = now - (s.winds ?? -9) < .35;
    if (turning) { out.push({ kind: 'wind', x, y, ghost }); continue; } if (h.closed) { if (h.fist) out.push({ kind: 'fist', x: s.grip === 'air' ? s.x : x, y: s.grip === 'air' ? s.y : y, ghost, fill: m?.mode === 'fist' ? m.charge / D.ready : 0 }); else out.push({ kind: 'pinch', x: s.x ?? r.x, y: s.y ?? r.y, ghost, shut: 1 }); continue; }
    if (h.point) out.push({ kind: r.pen && glass.near(r.x, r.y) ? 'pen' : 'point', x: r.x, y: r.y, ghost }); else if (h.two) out.push({ kind: 'two', x: r.x, y: r.y, ghost, fill: m && !m.veed ? Math.min(1, (m.vee || 0) / D.hold) : 0 });
    else { out.push({ kind: 'open', x, y, ghost }); const near = Math.max(0, Math.min(1, (.95 - (h.gap ?? 1)) / .6)); if (near > .05 && !ghost) out.push({ kind: 'pinch', x: r.x, y: r.y, shut: near * .85, faint: near }); }      // finger and thumb coming together: a ring that closes with them, where they will take hold
  } return out;
}

const wrote = new Map(), winders = new Map(), rings = new Map();                                                        // where the fingertips of each hand are; a writing one shows a small circle
let box = null, hands = [], faceReady = false, space = false, mouse = { x: innerWidth / 2, y: innerHeight * .4 };
const placeVideo = () => { if (!video.videoWidth) return; box = videoBox(video.videoWidth, video.videoHeight, innerWidth, innerHeight); for (const k of ['left', 'top']) video.style[k] = box[k] + 'px'; video.style.width = box.w + 'px'; video.style.height = box.h + 'px'; };
const showHands = list => {
  if (!box) return; for (const h of hands) if (!list.some(n => n.id === h.id)) { skyHands.delete(h.id); decor.leave(h.id); world.setPointer(h.id, null); glass.handGone(h.id); rings.delete(h.id); winders.delete(h.id); }
  const spot = q => toWorld(box.left + (1 - q.x) * box.w, box.top + q.y * box.h);
  const now = performance.now() / 1000, k = C.H / innerHeight, moved = f => f && ({ x: -f.x * box.w * k, y: f.y * box.h * k });
  for (const h of list) {
    const late = now - h.at + .012;                                              // the picture was already this old when the answer came
    const at = spot(h), s = skyHands.get(h.id) || {}, sx = at.x + world.margin; let w = winders.get(h.id); if (!w) winders.set(h.id, w = new Winder());
    w.shut = h.closed ? w.shut ?? h.at : null; if (w.shut !== null && h.at - w.shut > .3) w.reset(); else { w.add(h.at, sx, at.y, h.grown, glass.near(sx, at.y)); if (w.sized !== h.seen) { w.sized = h.seen; w.size(h.seen, h.near); } }
    const tip = spot(h.tip), inks = h.point && !h.closed && glass.near(tip.x + world.margin, tip.y); if (inks && w.on) w.reset(); if (decor.time - (decor.clapped ?? -9) < .4) w.reset(); const turning = w.on && !inks;      // any hand but a closed one can wind, and a finger on the mist: round letters are letters
    const pen = h.point && !h.closed && !h.ghost && !turning && tip.y < world.surface(tip.x) - 10; h.pen = pen ? { x: tip.x + world.margin, y: tip.y } : null;     // one finger over the glass writes; down in the snow it is a hand like any other
    if (!pen) glass.pen(h.id, null); if (pen) wrote.set(h.id, now); h.wipes = h.palm && !turning && !h.ghost && now - (wrote.get(h.id) ?? -9) > .5;      // straight after writing, a hand must be clearly open for a while before it wipes
    { let o = rings.get(h.id); const r = spot(h.rawTip), q = { x: r.x + world.margin, y: r.y, at: h.at, late, fix: moved(h.fixTip) }; if (!o) rings.set(h.id, o = glider(q, camera.flow ? C.pen : null)); else reading(o, q); o.pen = !!pen; }

    // a hand that closes in the free air belongs to the trees until it opens; a fist lowered into the snow turns back to rolling
    const tx = tip.x + world.margin; if (h.closed && !s.closed) { s.grip = world.pointers.get(h.id)?.held || !(openAir(sx, at.y) && openAir(tx, tip.y) || thingAt(tx, tip.y) || thingAt(sx, at.y)) ? 'snow' : 'air'; }
    if (!h.closed) { if (s.closed) s.hold = s.grip === 'air' && !!s.off; s.grip = null; } else if (s.grip === 'air' && h.fist && at.y > world.surface(at.x) - 12) { s.grip = 'snow'; decor.cancel(h.id); }
    s.hold &&= !h.closed; s.closed = h.closed; s.fist = h.fist; s.point = h.point && !h.closed; s.two = h.two; s.palm = h.palm; s.size = h.near ? h.near * .085 * box.h * k : undefined; skyHands.set(h.id, s); const up = s.grip === 'air';
    world.setPointer(h.id, { ...spot({ x: h.rawX, y: h.rawY }), fix: moved(h.fix), idle: pen || up || turning || h.ghost, hidden: true, tip, closed: h.closed && !up, at: h.at, late, follow: C.hand.follow, how: camera.flow ? C.sure : null });
  }
  hands = list;
};
const camera = new HandCamera(video, showHands, () => { faceReady = true; }), say = t => { const h = $('hint'); h.textContent = t; h.classList.remove('quiet'); clearTimeout(say.t); say.t = setTimeout(() => h.classList.add('quiet'), 16000); };
const HINT = { mouse: 'Press on the snow and drag to roll a ball. Stack two for a snowman. Move across to sweep.', hands: 'Close your hand on the snow to roll and carry snow. Open it to sweep. Stack two for a snowman.', breath: 'Open your mouth wide and breathe on the glass.', space: 'Hold Space to breathe on the glass.', dark: 'Your camera is running slowly. More light in the room makes your hands smoother.', write: 'Write with one finger. Swipe sideways to wipe it clean.', tree: 'Wind your hand round and round, like round a tree trunk, moving up. A tree grows where your hand goes.', treeMouse: 'Draw circles in the air with the mouse to grow a tree.', wrap: 'Keep winding round the tree, down and up, to wrap it in lights.', hang: 'Pinch in the air to pick an ornament. Let go on the tree to hang it.', hangMouse: 'Press and hold in the air to pick an ornament. Let go on the tree.', top: 'Pinch near the top for the star, near the foot for a gift.', fist: 'Make a fist by the tree, then open it to throw a handful on.', clap: 'Clap your hands to switch on the lights.', santa: 'Raise both open hands high and hold still to call Santa.', santaMouse: 'Click "Merry Christmas" to call Santa.', clapMouse: 'Double-click the tree to switch on the lights.', zoom: 'Pinch with both hands, then pull apart to come closer or move them to look around.', zoomMouse: 'Scroll to come closer. Drag with the right button to look around.', draw: 'Hold and drag to write. Swipe sideways to wipe it clean.' };

Object.assign(HINT, { shape: 'Hold up two fingers in the air for something new. Do it over a shape to change it.', shapeMouse: 'Draw circles in the empty air for something new. Double-click a shape to change it.', ice: 'Hold your open hand still in the air and an ice crystal grows over it.', wish: 'Flick your open hand up to send off a shooting star.' });

addEventListener('resize', () => { view.resize(); world.resize(view.W + 2 * C.outside, -C.outside); glass.resize(view.W); pane.resize(view.W); frost.clear(); decor.W = view.W; stage.resize(view.W); placeVideo(); });
video.addEventListener('resize', placeVideo); video.addEventListener('loadedmetadata', placeVideo);
addEventListener('pointerdown', () => sound.unlock()); addEventListener('keydown', () => sound.unlock());

$('camera').onclick = async () => {
  const b = $('camera');
  if (camera.stream) { camera.stop(); showHands([]); document.body.classList.remove('live'); stage.live = false; b.textContent = 'Play with your hands'; say(HINT.mouse); return; }
  b.disabled = true; shrunk = false; say('Starting the camera. The first time takes a few seconds.');
  try { await camera.start(); placeVideo(); document.body.classList.add('live'); stage.live = true; b.textContent = 'Turn off camera'; say(HINT.hands); }
  catch (e) { console.warn(e); say(e.name === 'NotAllowedError' ? 'Camera access is blocked. Allow it from the address bar, or keep playing with the mouse.' : e.name === 'NotFoundError' ? 'No camera found. You can keep playing with the mouse.' : 'Hand tracking did not load. Check your connection and try again.'); }
  b.disabled = false;
};
for (const [k, name] of [['sound', 'Sound'], ['music', 'Music']]) $(k).onclick = e => { sound.mute(k, !sound.off[k]); e.currentTarget.textContent = `${name} ${sound.off[k] ? 'on' : 'off'}`; };
const dark = () => stage.plain ? '#181818' : '#10131a';
/** The scene as it first was, or the winter village. The button names the look it changes to. */
async function look(old, keep = true) { try { await stage.classic(old); } catch (e) { console.warn(e); say('The other look did not load. Check your connection and try again.'); if (stage.old) return; old = keep = stage.plain = false; } document.documentElement.classList.toggle('plain', view.plain = old); $('look').textContent = old ? 'New look' : 'Old look'; if (keep) try { localStorage.look = old ? 'old' : 'new'; } catch {} }
$('look').onclick = () => look(!stage.plain); addEventListener('keydown', e => { if ((e.key === 't' || e.key === 'T') && !e.repeat && !guide.open && !$('shot').open && !e.ctrlKey && !e.metaKey && !e.altKey) look(!stage.plain); });
{ let kept; try { kept = localStorage.look; } catch {} look(kept !== 'new', false); }      // the first look unless the other one was chosen before
say(HINT.mouse);

// ---------- guide ----------
const guide = $('guide'), by = way => { guide.classList.toggle('by-mouse', way === 'mouse'); $('by-hands').setAttribute('aria-pressed', way !== 'mouse'); $('by-mouse').setAttribute('aria-pressed', way === 'mouse'); };
const openGuide = () => { by(camera.stream || !guide.dataset.seen ? 'hands' : 'mouse'); guide.dataset.seen = 1; guide.showModal(); $('guide-close').focus({ preventScroll: true }); };
$('help').onclick = openGuide; $('by-hands').onclick = () => by('hands'); $('by-mouse').onclick = () => by('mouse'); $('guide-close').onclick = () => guide.close(); guide.onclick = e => { if (e.target === guide) guide.close(); };
let met = true; try { met = !!localStorage.getItem('met'); localStorage.setItem('met', '1'); } catch {} if (!met && !new URLSearchParams(location.search).has('debug')) openGuide();       // once, for someone who opens the link for the first time

// ---------- a picture to keep ----------
const shot = $('shot'), again = (el, text) => { el.classList.remove('go'); void el.offsetWidth; if (text !== undefined) el.textContent = text; el.classList.add('go'); }; let counting = false, snap = null, picture = null;
async function takePicture() {
  if (counting || guide.open) return; counting = true; shot.close(); try { for (const n of [3, 2, 1]) { again($('count'), n); sound.play({ type: 'grow', step: 3 - n }); await new Promise(r => setTimeout(r, 900)); } $('count').classList.remove('go'); $('count').textContent = '';
    view.shy = true; await new Promise(r => setTimeout(r, 90)); const c = await new Promise(r => { snap = r; }); view.shy = false; again($('flash')); sound.play({ type: 'lights' }); const blob = await new Promise(r => c.toBlob(r, 'image/png')); if (picture) URL.revokeObjectURL(picture.url); picture = { file: new File([blob], 'merry-christmas.png', { type: 'image/png' }), url: URL.createObjectURL(blob) };
    $('shot-img').src = picture.url; $('shot-send').hidden = !navigator.canShare?.({ files: [picture.file] }); await new Promise(r => setTimeout(r, 350)); shot.showModal(); $('shot-save').focus({ preventScroll: true });
  } catch (e) { console.warn(e); say('The picture did not work this time. Try again.'); } finally { view.shy = false; counting = false; }
}
$('photo').onclick = $('shot-again').onclick = takePicture; $('shot-close').onclick = () => shot.close(); $('shot-save').onclick = () => Object.assign(document.createElement('a'), { href: picture.url, download: picture.file.name }).click(); $('shot-send').onclick = () => navigator.share({ files: [picture.file], title: 'Merry Christmas' }).catch(() => {});
addEventListener('keydown', e => { if ((e.key === 'p' || e.key === 'P') && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) takePicture(); });

// ---------- breath ----------
addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY }; });
addEventListener('keydown', e => { if (e.code !== 'Space' || guide.open || $('shot').open || e.target.closest?.('button')) return; e.preventDefault(); space = true; });
addEventListener('keyup', e => { if (e.code === 'Space') space = false; }); addEventListener('blur', () => { space = false; });
document.addEventListener('click', e => { if (e.detail) e.target.closest('button')?.blur(); });        // so Space breathes instead of pressing the last button again
const told = new Set(), tell = (k, wait) => { if (!told.has(k)) { told.add(k); setTimeout(() => say(HINT[k]), wait); } };
let breathing = 0;
function breathe(dt) {
  const m = camera.mouth, live = camera.stream && box && m.on && performance.now() / 1000 - m.at < .5; breathing *= Math.exp(-7 * dt);
  if (live || space) {
    const p = live ? { x: box.left + (1 - m.x) * box.w, y: box.top + m.y * box.h } : mouse, s = C.H / innerHeight;
    glass.breathe(p.x * s, p.y * s, dt, live ? m.strength : 1, live ? m.size : 1); breathing += (1 - breathing) * Math.min(1, 9 * dt); if (glass.breathAge > .8) tell(camera.stream ? 'write' : 'draw', 0);
  }
  if (camera.stream && faceReady && !live) tell('breath', 9000); else if (!camera.stream && world.time > 17) tell('space', 0);
}
/** What the mist blurs: the dimmed camera picture and the snow in front of it. */
const behind = (g, w, h) => {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = dark(); g.fillRect(0, 0, w, h); const k = w / innerWidth;
  if (camera.stream && box) { g.globalAlpha = .34; g.setTransform(-k, 0, 0, k, (2 * box.left + box.w) * k, 0); g.drawImage(video, box.left, box.top, box.w, box.h); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; }
  g.drawImage($('back'), 0, 0, w, h); g.drawImage(canvas, 0, 0, w, h);
};

// ---------- keeping up ----------
let checked = 0, slowCam = 0, slowRead = 0, shrunk = false; const readout = new URLSearchParams(location.search).has('stats') && document.body.appendChild(Object.assign(document.createElement('pre'), { id: 'stats' }));
function keepUp(now) {
  if (!camera.stream || !document.body.classList.contains('live') || document.hidden) { checked = now; camera.check(1); slowCam = slowRead = 0; return; }
  const secs = (now - checked) / 1000; if (secs < 2) return; checked = now; const h = camera.check(secs);
  if (readout) readout.textContent = `camera ${h.cam.toFixed(0)}/s  hands ${h.reads.toFixed(0)}/s  detect ${h.ms.toFixed(0)}ms  delay ${h.lag.toFixed(0)}ms  drawing ${(stats.frames - (keepUp.f || 0)) / secs | 0}/s  ${video.videoWidth}x${video.videoHeight}${camera.light ? '  light' : ''}`; keepUp.f = stats.frames;
  slowCam = h.cam < 20 ? slowCam + 1 : 0; slowRead = h.cam >= 12 && (h.reads < 9 || h.reads < 99 && h.ms > 90) ? slowRead + 1 : 0;
  if (slowCam >= 2) { slowCam = 0; if (!shrunk) { shrunk = true; camera.smaller(); } else if (!told.has('dark')) { told.add('dark'); say(HINT.dark); } }
  if (slowRead >= 2 && !camera.light) { camera.light = true; view.cap = 1; view.resize(); stage.detail(1); }                 // give the graphics card back to the hands
}

/** The picture gives way before the hands do: when frames come late for a while the scene is drawn with fewer dots, and once more with all of them when things have been well for long. */
const pace = { from: 0, n: 0, late: 0, fine: 0, tries: 1, best: 0 };
function steady(now) {
  pace.n++; const secs = (now - pace.from) / 1000; if (secs < 2) return; const rate = pace.n / secs, whole = secs < 3 && !document.hidden && now > 6000; pace.from = now; pace.n = 0; if (!whole) { pace.late = 0; return; }
  pace.best = Math.max(pace.best, rate); pace.late = rate < 28 || rate < 46 && rate < pace.best * .8 ? pace.late + 1 : 0;       // a screen that shows only thirty a second is not a slow computer
  pace.fine = rate > 52 ? pace.fine + 1 : 0;
  if (pace.late >= 2) { pace.late = pace.fine = 0; if (!stage.detail(1) && stage.lamp.glow) { view.cap = 1; view.resize(); stage.resize(view.W, .68); } }      // at the very last without the glow and the northern lights
  else if (pace.fine >= 18 && pace.tries > 0 && stage.detail(-1)) { pace.tries--; pace.fine = 0; }
}

// ---------- what happens in the scene ----------
let growStep = -1;
function sceneEvents() {
  for (const p of world.pointers.values()) if (!p.closed && !p.idle && Math.abs(p.vx) > 160) decor.knock(p.x + world.margin, p.y, 26, p.vx, p.vy);
  for (const e of decor.events) {
    if (e.type === 'land') {                                                     // a dent under it, a rim pushed up mostly where it was heading, and a little of the snow thrown into the air
      const x = e.x - world.margin, deep = e.r * .5 * e.force * Math.min(1.3, .55 + e.m * .4), got = world.snow.take(x - e.r, x + e.r, q => { const d = (q - x) / e.r; return world.snow.heightAt(q) - deep * Math.max(0, 1 - d * d); }), way = Math.max(-.35, Math.min(.35, e.vx / 900)), n = Math.round(2 + e.force * 7);
      for (const s of [-1, 1]) world.pour(x + s * e.r * 1.4, got * .72 * (.5 + s * way), e.r * .8); for (let k = 0; k < n; k++) { const s = Math.random() * 2 - 1; world.lump(x + s * e.r * .8, world.surface(x + s * e.r) - 1, got * .28 / n, { r: 1 + Math.random() * 2.2, vx: s * (60 + 150 * e.force) + e.vx * .25, vy: -(50 + Math.random() * 170 * e.force) }); }
      sound.play({ ...e, type: 'fell' }); continue;
    }
    if (e.type === 'plough') { const x = e.x - world.margin, w = e.r * .6, got = world.snow.take(x - w, x + w, q => { const d = (q - x) / w; return world.snow.heightAt(q) - e.deep * .3 * Math.max(0, 1 - d * d); }); world.pour(x + e.dir * e.r * 1.1, got, e.r * .8, 22); continue; }
    if (e.type === 'clink') { if (e.force > .3) sound.play({ ...e, type: 'fell', force: e.force * .6 }); continue; }
    if (e.type === 'thud') { const b = e.ball.body, x = e.x - world.margin; b.leanV += Math.max(-1.6, Math.min(1.6, e.vx * -.003 * e.m)); b.squash = Math.max(b.squash, e.force * .3); if (b.alive && e.force > .3) { b.wave = Math.max(b.wave, 1.2); b.shake = Math.max(b.shake, .15); } for (let k = 0; k < 2 + e.force * 5; k++) world.lump(x, e.y, 0, { r: 1 + Math.random() * 1.8, vx: (Math.random() - .5) * 200, vy: -40 - Math.random() * 120, lost: true }); sound.play({ ...e, type: 'fell' }); continue; }
    if (e.type === 'shape' || e.type === 'changed') { seen.shape = (seen.shape || 0) + 1; sound.play({ ...e, type: e.type === 'shape' ? 'grown' : 'wrapped' }); continue; } if (e.type === 'gone') { stage.pop(e.x, e.y, 1.5); sound.play({ ...e, type: 'burst' }); continue; }
    if (e.type === 'burst') stage.pop(e.x, e.y, 1.6); if (e.type === 'grown') seen.tree = true; if (e.type === 'wrapped') seen.wrap = true; if (e.type === 'hang') seen.hang = (seen.hang || 0) + 1; if (e.type === 'lights') seen.lights = true; if (e.type === 'ice') seen.ice = true; if (e.type === 'wish') seen.wish = true;
    if (e.type === 'finale') { stage.finale(); for (const b of world.bodies) if (b.alive) b.wave = 6; } sound.play(e);
  }
  decor.events.length = 0; const t = [...decor.trees, ...decor.giants].find(q => q.to < 1 || q.toWrap > 0 && q.toWrap < 1), k = t ? Math.floor((t.to < 1 ? t.to : t.toWrap) * 11) : -1; if (k > growStep && k > 0) sound.play({ type: 'grow', step: k }); growStep = k;
  document.body.classList.toggle('party', !!stage.show && stage.show.age < 15.6);
}
/** One small lesson at a time, the next only after the last was done or some time has passed. */
new Promise(go => { const f = $('fonts'); if (!f || f.media === 'all') go(); else { f.addEventListener('load', () => setTimeout(go)); f.addEventListener('error', go); setTimeout(go, 6000); } }).then(() => document.fonts?.load('190px Newsreader')).catch(() => {}).then(() => { const idle = f => (window.requestIdleCallback || setTimeout)(() => f(), { timeout: 900 }); idle(() => stage.prepare(idle)); idle(() => frost.prepare()); idle(() => pane.prepare()); });
const seen = {}; let lesson = 0, lessonAt = 26;
function teach(t) {
  if (t < lessonAt || stage.show) return; const live = !!camera.stream, L = [['tree', seen.tree || decor.trees.length], ['shape', seen.shape > 1], ['hang', seen.hang > 0], ['wrap', seen.wrap], ['top', decor.trees.some(q => q.star)], ['fist', !live || seen.hang > 9], ['clap', seen.lights], ['ice', !live || seen.ice], ['wish', !live || seen.wish], ['santa', decor.came !== undefined], ['zoom', seen.zoom || decor.zooming()]];
  while (lesson < L.length && L[lesson][1]) lesson++; if (lesson >= L.length) return; if (lesson > 0 && !seen.tree) { lesson = 0; } const k = L[lesson][0]; say(HINT[!live && HINT[k + 'Mouse'] || k]); lessonAt = t + 22; teach.n = (teach.n || 0) + 1; if (teach.n > 2 && lesson > 0) { lesson++; teach.n = 0; }
}

let last = performance.now(), acc = 0; const DT = 1 / 120, stats = { frames: 0, work: 0, worst: 0 };
function frame(now) {
  acc = Math.min(acc + (now - last) / 1000, .06); last = now; const t = performance.now();
  const spent = acc; while (acc >= DT) { world.step(DT); acc -= DT; }
  const dt = spent - acc; if (dt > 0) { feedSky(dt); decor.step(dt, x => world.surface(x - world.margin), world.bodies.flatMap(b => b.centers().map(c => ({ x: c.x + world.margin, y: c.y, r: c.r, vx: b.vx, vy: b.held || !b.resting ? b.vy : 0, body: b })))); if (decor.zooming()) seen.zoom = true; sceneEvents(); teach(world.time); for (const [id, o] of rings) for (let i = 0; i < 2; i++) { glide(o, dt / 2); if (o.pen) glass.pen(id, { x: o.x, y: o.y }, dt / 2); } breathe(dt); for (const p of world.pointers.values()) if (!p.closed && !p.idle && (!p.follow || hands.find(h => h.id === p.id)?.wipes)) glass.hand(p.id, p.x + world.margin, p.y, p.vx, p.vy, C.glass.palm, p.follow ? C.glass.swipe : C.glass.swipe * 2.6); glass.step(dt); frost.step(dt, breathing, glass.rub); }
  for (const e of world.events) sound.play(e); world.events.length = 0; sound.update(world.rolling, world.sweeping, breathing, glass.rub);
  keepUp(now); steady(now); view.lean = stage.cam; view.marks = view.shy ? [] : marks(); stage.lamp.solid = !!snap; stage.draw(decor, dt, world.time); view.draw(world); pane.draw(glass, behind, now, []); if (snap) { snap(compose({ dark: dark(), video, box, back: $('back'), scene: canvas, glass: $('glass'), frost: frost.shown ? frost : null, live: !!camera.stream })); snap = null; } const ms = performance.now() - t; stats.frames++; stats.work += ms; stats.worst = Math.max(stats.worst, ms); requestAnimationFrame(frame);
}
requestAnimationFrame(frame); try { sessionStorage.removeItem('tries'); } catch {}      // everything has arrived: index.html loads the page again when a file of it did not
if (new URLSearchParams(location.search).has('debug')) window.__app = { stage, decor, glass, pane, world, view, camera, sound, stats, C, rings, winders, marks, frost };
