// Plays the page with synthetic mouse events and returns a contact sheet. Open index.html?debug, then: (await import('/tests/manual/playtest.js')).run()
export async function run() {
  const w = __app.world, cv = document.getElementById('scene'), K = innerHeight / 720, wait = ms => new Promise(r => setTimeout(r, ms));
  const m = (type, x, y, b = 0) => cv.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: 'mouse', clientX: (x) * K, clientY: y * K, button: type === 'pointermove' ? -1 : 0, buttons: b, bubbles: true }));
  let at = [600, 250]; const drag = async (pts, secs, b, each) => { pts = [at, ...pts]; const t0 = performance.now(); for (;;) { const u = Math.min(1, (performance.now() - t0) / 1000 / secs), f = u * (pts.length - 1), i = Math.min(pts.length - 2, f | 0), k = f - i; at = [0, 1].map(q => pts[i][q] + (pts[i + 1][q] - pts[i][q]) * k); m('pointermove', ...at, b); each?.(); if (u >= 1) break; await new Promise(requestAnimationFrame); } };
  const S = document.createElement('canvas'); S.id = 'sheet'; S.width = 1300; S.height = 1870; S.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;object-fit:contain;z-index:9;background:#000'; const g = S.getContext('2d'); let n = 0;
  const snap = (t, cx, span = 620) => { const k = cv.height / 720, sx = Math.max(0, Math.min(cv.width - span * k, (cx - span / 2) * k)), sh = span * k * .57, c = n % 2, r = n / 2 | 0; g.fillStyle = '#181818'; g.fillRect(c * 650, r * 372, 645, 367); g.drawImage(cv, sx, 720 * k - sh, span * k, sh, c * 650, r * 372, 645, 367); g.fillStyle = '#fa0'; g.font = '22px sans-serif'; g.fillText(t, c * 650 + 8, r * 372 + 24); n++; };
  const down = () => m('pointerdown', ...at, 1), up = () => m('pointerup', ...at, 0), log = [], say = () => log.push(w.bodies.map(b => [Math.round(b.x + w.margin), ...b.balls.map(q => Math.round(q.r))]));
  const ball = async (x0, x1, s) => { await drag([[x0, 300], [x0, 700]], .35, 0); down(); await drag([[x1, 700]], s, 1); };
  await ball(150, 480, .9); snap('rolling', 420); up(); await wait(400); const base = w.bodies[0];
  await ball(1080, 800, .7); await drag([[800, 330], [(base.x + w.margin) + 20, 330]], .8, 1); snap('carrying', (base.x + w.margin)); up(); await wait(200); snap('dropped +0.2s', (base.x + w.margin)); await wait(250); snap('two balls +0.45s', (base.x + w.margin)); await wait(900); snap('two balls', (base.x + w.margin)); say();
  await ball(700, 900, .6); await drag([[900, 220], [(base.x + w.margin) - 15, 180]], .8, 1); up(); await wait(1700); snap('three balls', (base.x + w.margin), 560); say();
  await drag([[900, 300], [1050, 693], [820, 698], [1060, 698], [830, 698]], 1.6, 0); snap('sweeping', 900);
  await ball(1090, 1000, .4); await drag([[1000, 520], [760, 500]], .4, 1); let c = 0; await drag([[250, 500]], .35, 1, () => { if (++c === 14) snap('smash', (base.x + w.margin)); }); await wait(60); snap('smash, later', 420); await wait(1400); snap('settled', 420); up(); say();
  document.body.append(S); return log;
}
