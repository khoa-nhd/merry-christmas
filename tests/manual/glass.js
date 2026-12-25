// Breathes (Space), writes and leaves the result on screen. Open index.html?debug, then: (await import('/tests/manual/glass.js')).run()
export async function run(breath = 3000) {
  const cv = document.getElementById('scene'), raf = () => new Promise(requestAnimationFrame), k = innerWidth / 1280, m = (t, x, y, b = 0) => cv.dispatchEvent(new PointerEvent(t, { pointerId: 1, pointerType: 'mouse', clientX: x * k, clientY: y * k, button: t === 'pointermove' ? -1 : 0, buttons: b, bubbles: true }));
  const go = async (x, y) => { for (let i = 0; i < 30; i++) { at = [at[0] + (x - at[0]) * .15, at[1] + (y - at[1]) * .15]; m('pointermove', ...at); await raf(); } }; let at = [640, 330]; m('pointermove', ...at);
  dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); const s = __app.stats; s.frames = s.work = s.worst = 0; const t = performance.now(); while (performance.now() - t < breath) await raf(); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }));
  const arc = (cx, cy, r, a, b) => Array.from({ length: 14 }, (_, i) => { const q = a + (b - a) * i / 13; return [cx + r * Math.cos(q), cy + r * Math.sin(q)]; });
  for (const l of [[[500, 270], [500, 370]], [[500, 320], [560, 320]], [[560, 270], [560, 370]], [...arc(640, 320, 48, -.4, 5.6)], [[730, 270], [730, 370]], [[730, 270], [800, 270]], [[730, 320], [785, 320]]]) {
    await go(...l[0]); m('pointerdown', ...l[0], 1); for (let i = 1; i < l.length; i++) for (let q = 1, n = l.length > 4 ? 2 : 9; q <= n; q++) { m('pointermove', l[i - 1][0] + (l[i][0] - l[i - 1][0]) * q / n, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * q / n, 1); await raf(); } at = l.at(-1); m('pointerup', ...at); await raf();
  }
  await go(980, 480); return { fps: s.frames / (performance.now() - t) * 1000, avg: s.work / s.frames, worst: s.worst };
}
