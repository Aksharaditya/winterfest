// Run: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import {
  tapRate, indexOfDifficulty, throughput, swayRms, percentChange, compare, band, orderTime, scatter,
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

test("1 to 9 time runs from the first tap to the last", () => {
  const times = [1000, 1800, 2500, 3300, 4000, 4900, 5600, 6400, 9000];
  assert.equal(orderTime(times), 8);
  assert.equal(orderTime(times.slice(0, 8)), null); // skipped or timed out: not measured
  assert.equal(orderTime([]), null);
  assert.equal(orderTime(null), null);
  assert.equal(orderTime([5, 5, 5, 5, 5, 5, 5, 5, 5]), null);
});

test("a slower 1 to 9 time is a positive change and never touches the hand score", () => {
  const result = compare({ tap: 10, point: 4, sway: null, mind: 12 }, { tap: 10, point: 4, sway: null, mind: 10 });
  assert.equal(result.mind, 20);
  assert.equal(result.hands, 0);
  const quicker = compare({ tap: 9, point: 4, sway: null, mind: 8 }, { tap: 10, point: 4, sway: null, mind: 10 });
  assert.equal(quicker.mind, -20);
  assert.equal(quicker.hands, -10);
});

test("an old baseline with no 1 to 9 time gives no change, and a skipped part gives none either", () => {
  const old = compare({ tap: 10, point: 4, sway: null, mind: 9 }, { tap: 10, point: 4, sway: null });
  assert.equal(old.mind, null);
  assert.equal(old.hands, 0);
  const skipped = compare({ tap: 10, point: 4, sway: null, mind: null }, { tap: 10, point: 4, sway: null, mind: 9 });
  assert.equal(skipped.mind, null);
});

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

function assertSpread(spots, size, width, height, gap, edge) {
  assert.equal(spots.length, 9);
  for (const [i, a] of spots.entries()) {
    assert.ok(a.x >= edge - 1e-9 && a.y >= edge - 1e-9, "inside the top-left edge");
    assert.ok(a.x + size <= width - edge + 1e-9 && a.y + size <= height - edge + 1e-9, "inside the bottom-right edge");
    for (const b of spots.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= size + gap - 1e-9, "no overlap");
  }
}

test("nine circles never overlap and stay inside a phone-sized stage", () => {
  for (let seed = 1; seed <= 200; seed += 1) assertSpread(scatter(9, 68, 341, 445, 16, 8, seeded(seed)), 68, 341, 445, 16, 8);
});

test("on a cramped stage the circles fall back to a grid that still does not overlap", () => {
  const spots = scatter(9, 64, 280, 280, 16, 8, () => 0.5); // every random spot is the same: no scatter fits
  assert.equal(new Set(spots.map((s) => s.x + "," + s.y)).size, 9);
  for (const [i, a] of spots.entries()) {
    for (const b of spots.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 64, "no overlap");
  }
});
