/** Mouse: move = open hand, hold the button = closed hand. Touch: start on snow or a ball = closed; in the air, move at once = open, rest a moment = pick a thing.
 *  Pressing on misted glass writes in it. In the free air the press belongs to the trees: `sky` = {free(x, y), press, clap, turn, zoom}, all in screen units. */
export function bindPointer(canvas, world, toWorld, glass, sky) {
  const live = new Map(), id = e => 'm' + e.pointerId, HOLD = 170; let lastTap = null;
  const send = (e, s) => { Object.assign(s, toWorld(e.clientX, e.clientY)); if (s.writes) glass.pen(id(e), { x: s.x + world.margin, y: s.y }); world.setPointer(id(e), { x: s.x, y: s.y, closed: s.closed, idle: s.writes || s.sky, hidden: s.writes || s.sky }); sky.set(id(e), !!s.sky); };
  const wait = (e, s) => { clearTimeout(s.timer); s.waiting = true; s.timer = setTimeout(() => { if (live.get(e.pointerId) === s && s.waiting) { s.waiting = false; s.sky = true; send(e, s); } }, e.pointerType === 'mouse' ? HOLD : 280); s.from = { x: e.clientX, y: e.clientY }; };
  const fingers = () => [...live.values()].filter(s => s.touch && !s.writes && s.air);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    if (e.button === 2) { live.set(e.pointerId, Object.assign(live.get(e.pointerId) || {}, { turning: { x: e.clientX, y: e.clientY } })); try { canvas.setPointerCapture(e.pointerId); } catch {} return; } if (e.button > 0) return;
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    const p = toWorld(e.clientX, e.clientY), s = live.get(e.pointerId) || {}, x = p.x + world.margin, onBall = world.bodies.some(b => !b.held && b.centers().some(c => Math.hypot(p.x - c.x, p.y - c.y) < c.r + 18)), high = p.y < world.surface(p.x) - 14, thing = sky.thing(x, p.y);
    s.touch = e.pointerType !== 'mouse'; s.writes = !onBall && !thing && high && glass.near(x, p.y); s.air = !onBall && !s.writes && (high || thing); s.closed = !s.writes && !s.air; s.sky = false; live.set(e.pointerId, s);
    if (s.air) { const now = performance.now(); if (lastTap && now - lastTap.t < 380 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) { lastTap = null; s.air = false; sky.twice(x, p.y); } else { lastTap = { t: now, x: e.clientX, y: e.clientY }; if (thing) s.sky = true; else wait(e, s); } }
    if (fingers().length === 2) for (const f of fingers()) { clearTimeout(f.timer); f.waiting = false; f.sky = true; } send(e, s);
  });
  canvas.addEventListener('pointermove', e => {
    let s = live.get(e.pointerId); if (!s) { if (e.pointerType !== 'mouse') return; live.set(e.pointerId, s = { closed: false }); }
    if (s.turning) { sky.turn((e.clientX - s.turning.x) * .006, (e.clientY - s.turning.y) * .002); s.turning = { x: e.clientX, y: e.clientY }; }
    if (s.waiting && Math.hypot(e.clientX - s.from.x, e.clientY - s.from.y) > 9) { clearTimeout(s.timer); s.waiting = false; if (!s.touch) s.sky = true; } send(e, s);
  });
  const leave = (e, thrown = false) => { glass.handGone(id(e)); const s = live.get(e.pointerId); if (s) clearTimeout(s.timer); if (live.delete(e.pointerId)) { world.setPointer(id(e), null); sky.leave(id(e), thrown === true); } };
  canvas.addEventListener('pointerup', e => { const s = live.get(e.pointerId); if (!s) return; clearTimeout(s.timer); s.waiting = false; s.turning = null; if (s.writes) { s.writes = false; glass.pen(id(e), null); } if (e.button === 2) return; s.sky = s.air = s.closed = false; if (e.pointerType === 'mouse') send(e, s); else { send(e, s); leave(e, true); } });
  canvas.addEventListener('pointercancel', e => leave(e)); canvas.addEventListener('pointerleave', e => leave(e));
  canvas.addEventListener('wheel', e => { e.preventDefault(); sky.zoom(Math.exp(-e.deltaY * (e.deltaMode ? .04 : .0012))); }, { passive: false });
}
