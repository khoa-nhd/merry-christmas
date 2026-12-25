// Every tuning number lives here. Units: virtual pixels (the screen is always 720 tall) and seconds.
export const C = {
  H: 720,
  floor: 720,                 // the bottom of the screen
  outside: 140,               // the layer runs this far past both sides of the screen, so its ends are never seen
  snow: { cell: 3, start: 72, min: 1.5, max: 150, softSlope: 1.25, hardSlope: 4.5, softRate: 0.05, smooth: 0.035, drift: 10, level: 0.14 /* slow long-range levelling, so heaps melt into the layer */ },
  flakes: { count: 170, area: 80, spread: 75, vMin: 17, vMax: 42, push: 95, reach: 240 /* how far a landing flake looks for a low spot */ },
  // The writing fingertip: small slow curves must keep their shape, so it is never held back.
  pen: { follow: 26, calm: 26, rest: 0, wake: 50, late: .1, q: 12000, tau: .4 },
  // Open hand: brush snow away.
  sweep: { r: 34, bite: 170, minSpeed: 110, lost: 0.55, pour: 9, ahead: 30, spread: 50 },
  // Closed hand: roll and carry.
  ball: {
    seed: 7, seedRate: 700, seedUntil: 20, eat: 25, puff: 2.2, rMax: 125, dig: 1.25,
    grabPad: 22, lift: 24, follow: 34, heavy: 22, throwMax: 1500,
    overlap: 0.79, sink: 0.10, sinkMan: 0.24, bury: 0.75, friction: 5, bounce: 0.18, breakAt: 820,
  },
  // The camera reads a hand about 20 times a second, unevenly, and we draw 60. Between readings the hand keeps gliding the way it was going.
  hand: { q: 3000, tau: .2, shake: 3, damp: .15, late: .16, follow: 26, calm: 6, rest: 40, wake: 160 },
  // The same when every camera picture is followed: the places are then so exact that hardly any smoothing is needed, and less smoothing is less delay. Found with tests/manual/truth-bench.mjs.
  sure: { tau: .4, follow: 35, calm: 30, rest: 0, wake: 60 },
  // Breath on the glass. Sizes in virtual pixels, `wet` runs from 0 to max.
  glass: { cell: 3, rMin: 45, rMax: 250, widen: 1.5, rate: 1.7, max: 1.35, dry: .022, dryThin: .05, finger: 9, palm: 48, swipe: 520, drips: 12 },
  // How wide the mouth must be: gap / mouth width, and gap / face height. Talking and smiling stay below it.
  mouth: { open: .50, openFace: .105, shut: .34, shutFace: .07, hold: .16 },
  gravity: 1900,
};
