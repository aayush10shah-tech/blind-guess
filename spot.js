// Geometry of the blind spot on the screen, and the pictures shown across it.
import { SIZE } from "./nn.js";
export const HOLE = { w: 18, h: 22 };                       // the hole, in network pixels
const LAG = 0.3;                                            // seconds between seeing and pressing

/** Hole mask in network pixels: 1 inside. */
export const holeMask = () => Float32Array.from({ length: SIZE * SIZE }, (_, i) => {
  const x = (i % SIZE) - 31.5, y = Math.floor(i / SIZE) - 31.5;
  return (x / (HOLE.w / 2)) ** 2 + (y / (HOLE.h / 2)) ** 2 <= 1 ? 1 : 0;
});

/** Middle and length of a crossing from the two key presses, with the reaction delay taken off. */
export function crossing(gone, back, speed) {
  const a = gone - speed * LAG, b = back - speed * LAG;
  return { mid: (a + b) / 2, len: Math.abs(b - a) };
}

/** Screen pixels per network pixel, so the hole sits well inside the measured spot and the picture stays off the cross and on the screen. */
export function fit({ w, h, dist }, room = Infinity, margin = 0.7) {
  return Math.min(margin * w / HOLE.w, margin * h / HOLE.h, (dist - 14) / (SIZE / 2), room / (SIZE / 2));
}

/** An average eye, for people who only want to look around. cm is the distance to the screen. */
export function averageSpot(cm = 50) {
  const px = (deg) => Math.tan(deg * Math.PI / 180) * cm * 96 / 2.54;
  return { dist: px(15), dy: px(1.5), w: px(5.5), h: px(7.5) };
}

const inBar = (y) => Math.abs(y) < 4;
// Each picture: f(x, y) is the grey (-1..1) at a point, in network pixels from the centre of the hole.
export const PICTURES = [
  { id: "stripes", name: "Stripes", f: (x, y) => (Math.floor((y + 160) / 5) % 2 ? 0.75 : -0.75), ask: "pattern" },
  { id: "bar", name: "A bar on both sides", f: (x, y) => (inBar(y) ? -0.85 : 0.55), ask: "bar" },
  { id: "half", name: "A bar on one side", f: (x, y) => (inBar(y) && x < 0 ? -0.85 : 0.55), ask: "bar" },
  { id: "edge", name: "Half dark, half light", f: (x) => (x < 0 ? -0.7 : 0.7), ask: "pattern" },
  { id: "checks", name: "Checkerboard", f: (x, y) => ((Math.floor((x + 160) / 8) + Math.floor((y + 160) / 8)) % 2 ? 0.75 : -0.75), ask: "pattern" },
  { id: "secret", name: "Stripes again", f: (x, y) => (Math.floor((y + 160) / 5) % 2 ? 0.75 : -0.75), ask: "secret",
    hidden: (x, y) => Math.abs(x) + Math.abs(y) < 7 },
];
export const sample = (f) => Float32Array.from({ length: SIZE * SIZE }, (_, i) => {
  let s = 0;                                                // average 4x4 points so edges are smooth, like a photo's
  for (let a = 0; a < 16; a++) s += f((i % SIZE) - 32 + ((a % 4) + 0.5) / 4, Math.floor(i / SIZE) - 32 + ((a >> 2) + 0.5) / 4);
  return s / 16;
});

/** Put the network's painting into the same words the person chooses from. */
export function describe(kind, guess, whole, hole) {
  if (kind === "bar") {                                     // how dark is the bar's path on the far side of the hole?
    let s = 0, n = 0;
    for (let i = 0; i < guess.length; i++) { const x = (i % SIZE) - 31.5, y = Math.floor(i / SIZE) - 31.5; if (hole[i] && x > 1 && Math.abs(y) < 3) { s += guess[i]; n++; } }
    return s / n < -0.15 ? "through" : "gap";
  }
  let a = 0, b = 0, n = 0;
  for (let i = 0; i < guess.length; i++) if (hole[i]) { a += guess[i]; b += whole[i]; n++; }
  a /= n; b /= n;
  let ab = 0, aa = 0, bb = 0;
  for (let i = 0; i < guess.length; i++) if (hole[i]) { const p = guess[i] - a, q = whole[i] - b; ab += p * q; aa += p * p; bb += q * q; }
  return ab / Math.sqrt(aa * bb || 1) > 0.5 ? "through" : "gap";
}
