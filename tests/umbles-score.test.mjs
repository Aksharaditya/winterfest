// Run: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import {
  tapRate, indexOfDifficulty, throughput, swayRms, percentChange, compare, band,
} from "../site/js/umbles-score.js";

test("tap rate is taps per second", () => {
  assert.equal(tapRate(60, 10), 6);
  assert.equal(tapRate(5, 0), 0);
});

test("index of difficulty follows the Shannon form", () => {
  assert.equal(indexOfDifficulty(300, 100), 2); // log2(3 + 1)
  assert.equal(indexOfDifficulty(0, 100), 0);
});

test("throughput averages bits per second and skips unusable hits", () => {
  const hits = [
    { distance: 300, width: 100, ms: 1000 }, // 2 bits in 1 s
    { distance: 300, width: 100, ms: 500 },  // 2 bits in 0.5 s
    { distance: 0, width: 100, ms: 400 },    // skipped
  ];
  assert.equal(throughput(hits), 3);
  assert.equal(throughput([]), 0);
});

test("sway is zero for a still phone and grows with movement", () => {
  const still = Array.from({ length: 10 }, () => ({ x: 0, y: 9.8, z: 0 }));
  assert.ok(swayRms(still) < 1e-9);
  const moving = [{ x: 1, y: 9.8, z: 0 }, { x: -1, y: 9.8, z: 0 }];
  assert.equal(swayRms(moving), 1);
  assert.equal(swayRms([]), null);
});

test("percent change is negative when slower than baseline", () => {
  assert.equal(percentChange(8, 10), -20);
  assert.equal(percentChange(null, 10), null);
  assert.equal(percentChange(8, 0), null);
});

test("compare takes the weaker hand measure and tolerates no sway", () => {
  const result = compare({ tap: 8, point: 3, sway: null }, { tap: 10, point: 4, sway: 0.2 });
  assert.equal(result.tap, -20);
  assert.equal(result.point, -25);
  assert.equal(result.hands, -25);
  assert.equal(result.sway, null);
});

test("a big gain in one measure does not hide a drop in the other", () => {
  const result = compare({ tap: 20, point: 3, sway: null }, { tap: 10, point: 4, sway: null });
  assert.equal(result.tap, 100);
  assert.equal(result.hands, -25);
  assert.equal(band(result.hands), "much-slower");
});

test("with one measure missing, the other one is used", () => {
  const result = compare({ tap: 9, point: null, sway: null }, { tap: 10, point: 4, sway: null });
  assert.equal(result.point, null);
  assert.equal(result.hands, -10);
});

test("bands", () => {
  assert.equal(band(null), "none");
  assert.equal(band(3), "near");
  assert.equal(band(-9.9), "near");
  assert.equal(band(-10), "slower");
  assert.equal(band(-25), "much-slower");
});

test("a skipped tap part is 'not measured', never a 100% drop", () => {
  const skipped = compare({ tap: null, point: 4, sway: null }, { tap: 10, point: 4, sway: null });
  assert.equal(skipped.tap, null);
  assert.equal(skipped.hands, 0);
  const nothing = compare({ tap: null, point: null, sway: null }, { tap: 10, point: 4, sway: null });
  assert.equal(nothing.hands, null);
  assert.equal(band(nothing.hands), "none");
});
