import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { unpack, fill } from "../nn.js";
const at = (p) => new URL(p, import.meta.url), json = (p) => JSON.parse(readFileSync(at(p)));
const bin = readFileSync(at("../model/filler.bin"));
const w = unpack(json("../model/filler.json"), bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length));
const ref = json("./reference.json");

test("JavaScript gives the same guess and doubt as PyTorch", () => {
  for (const c of ref.cases) {
    const { guess, doubt } = fill(w, c.img, ref.hole);
    ref.hole.forEach((h, i) => {
      if (!h) return assert.equal(guess[i], Math.fround(c.img[i]));
      assert.ok(Math.abs(guess[i] - c.guess[i]) < 0.01, `guess ${i}: ${guess[i]} vs ${c.guess[i]}`);
      assert.ok(Math.abs(doubt[i] - c.sd[i]) < 0.01);
    });
  }
});
test("what is hidden in the hole cannot leak into the guess", () => {
  const c = ref.cases[0], swapped = c.img.map((v, i) => (ref.hole[i] ? -v : v));
  assert.deepEqual(fill(w, swapped, ref.hole).guess, fill(w, c.img, ref.hole).guess);
});
