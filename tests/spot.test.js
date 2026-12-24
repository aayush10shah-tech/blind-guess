import { test } from "node:test";
import assert from "node:assert/strict";
import { averageSpot, crossing, describe, fit, HOLE, holeMask, PICTURES, sample } from "../spot.js";
const hole = holeMask(), pic = (id) => sample(PICTURES.find((p) => p.id === id).f);

test("the reaction delay is taken off both presses", () => {
  assert.deepEqual(crossing(130, 230, 100), { mid: 150, len: 100 });
  assert.equal(crossing(230, 130, -100).len, 100);
});
test("the hole always fits inside the measured spot and the picture misses the cross", () => {
  for (const s of [averageSpot(30), averageSpot(50), { w: 60, h: 200, dist: 300 }, { w: 400, h: 400, dist: 200 }]) {
    const k = fit(s);
    assert.ok(k * HOLE.w <= s.w * 0.7 + 1e-9 && k * HOLE.h <= s.h * 0.7 + 1e-9 && k * 32 < s.dist);
    assert.ok(fit(s, 60) * 32 <= 60);
  }
});
test("an average eye at 50 cm: about 13 cm out, about 5 cm wide", () => {
  const s = averageSpot(50), cm = 96 / 2.54;
  assert.ok(Math.abs(s.dist / cm - 13.4) < 0.1 && Math.abs(s.w / cm - 4.8) < 0.1);
});
test("wording: a perfect copy runs through, flat grey does not", () => {
  for (const id of ["stripes", "edge", "checks"]) {
    assert.equal(describe("pattern", pic(id), pic(id), hole), "through");
    assert.equal(describe("pattern", new Float32Array(4096), pic(id), hole), "gap");
  }
  assert.equal(describe("bar", pic("bar"), pic("bar"), hole), "through");
  assert.equal(describe("bar", pic("half"), pic("half"), hole), "gap");
});
test("the secret shape sits fully inside the hole", () => {
  const h = PICTURES.find((p) => p.id === "secret").hidden;
  for (let y = -32; y < 32; y++) for (let x = -32; x < 32; x++) if (h(x, y)) assert.ok((x / 9) ** 2 + (y / 11) ** 2 < 1);
});
