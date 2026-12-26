const TAU = Math.PI * 2;
/** Santa's sleigh and three reindeer, seen from the side, flying to the right. */
function deer(g, x, y, s, phase) {
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = g.strokeStyle = '#d99a5b'; g.lineCap = g.lineJoin = 'round';
  g.beginPath(); g.ellipse(0, 0, 34, 14, -.06, 0, TAU); g.fill(); g.beginPath(); g.ellipse(-22, 0, 16, 15, 0, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(20, -8); g.lineTo(40, -42); g.lineTo(52, -36); g.lineTo(36, 6); g.closePath(); g.fill(); g.beginPath(); g.ellipse(54, -42, 15, 7.5, .35, 0, TAU); g.fill();
  const leg = (px, a, b) => { g.lineWidth = 6; g.beginPath(); g.moveTo(px, 8); g.lineTo(px + Math.cos(a) * 24, 8 + Math.sin(a) * 24); g.lineWidth = 5; g.lineTo(px + Math.cos(a) * 24 + Math.cos(b) * 22, 8 + Math.sin(a) * 24 + Math.sin(b) * 22); g.stroke(); };
  leg(26, .35 + phase, .95); leg(20, .75 + phase, 1.5); leg(-26, 2.2 - phase, 2.9); leg(-20, 1.8 - phase, 2.5);
  g.strokeStyle = '#ffe0b0'; g.lineWidth = 3.4; for (const o of [0, 7]) { g.beginPath(); g.moveTo(44 + o, -48); g.quadraticCurveTo(30 + o, -62, 36 + o, -84); g.moveTo(37 + o, -62); g.lineTo(26 + o, -70); g.moveTo(35 + o, -72); g.lineTo(46 + o, -80); g.stroke(); }
  g.fillStyle = '#d99a5b'; g.beginPath(); g.moveTo(-34, -8); g.lineTo(-46, -14); g.lineTo(-38, 0); g.fill(); g.strokeStyle = '#ff5a5a'; g.lineWidth = 5; g.beginPath(); g.moveTo(26, -14); g.lineTo(40, 0); g.stroke(); g.restore();
}
export const sleigh = fromDrawing => fromDrawing(1000, 300, g => {
  g.strokeStyle = '#e8c27a'; g.lineWidth = 3; g.beginPath(); g.moveTo(230, 170); g.quadraticCurveTo(560, 175, 860, 88); g.stroke();
  deer(g, 430, 165, 1, .1); deer(g, 640, 138, 1, -.15); deer(g, 850, 104, 1, .1); g.fillStyle = '#ff3030'; g.beginPath(); g.arc(918, 68, 7, 0, TAU); g.fill();
  g.fillStyle = '#d8343c'; g.beginPath(); g.moveTo(52, 120); g.quadraticCurveTo(60, 212, 130, 214); g.lineTo(220, 214); g.quadraticCurveTo(262, 206, 262, 160); g.quadraticCurveTo(246, 182, 214, 176); g.quadraticCurveTo(150, 176, 126, 150); g.quadraticCurveTo(100, 112, 52, 120); g.fill();
  g.strokeStyle = '#ffd27a'; g.lineWidth = 6; g.beginPath(); g.moveTo(66, 240); g.lineTo(250, 240); g.quadraticCurveTo(292, 236, 288, 204); g.moveTo(116, 214); g.lineTo(110, 240); g.moveTo(212, 214); g.lineTo(218, 240); g.stroke();
  g.fillStyle = '#a5713f'; g.beginPath(); g.ellipse(104, 118, 40, 44, -.3, 0, TAU); g.fill(); g.fillStyle = '#e23b43'; g.beginPath(); g.ellipse(186, 142, 32, 40, 0, 0, TAU); g.fill(); g.lineWidth = 15; g.strokeStyle = '#e23b43'; g.beginPath(); g.moveTo(196, 128); g.lineTo(240, 146); g.stroke();
  g.fillStyle = '#ffd9bd'; g.beginPath(); g.arc(192, 92, 17, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(198, 109, 17, 17, 0, 0, TAU); g.fill(); g.fillStyle = '#e23b43'; g.beginPath(); g.moveTo(172, 84); g.quadraticCurveTo(184, 46, 150, 50); g.quadraticCurveTo(196, 34, 212, 80); g.fill(); g.fillStyle = '#fff'; g.fillRect(170, 78, 44, 9); g.beginPath(); g.arc(149, 52, 9, 0, TAU); g.fill();
}, { step: 4.5, wide: 5.4, size: .036, deep: .12 });
