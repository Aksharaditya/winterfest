// The frostbite clock's arithmetic against the NWS Wind Chill Chart.
// Run: node --test tests/frost-calc.test.mjs
//
// CHART is every cell of https://www.weather.gov/media/safety/windchillchart3.pdf
// ("Effective 11/01/01"), copied by script with pdftotext on 21 Dec 2026.
// Rows are wind speed (mph); columns are air temperature 40 °F down to -45 °F.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { whole, windChillF, frostbiteBand, outOfRange, assess, cToF, fToC, kmhToMph, mphToKmh } from "../site/js/frost-calc.js";

const TEMPS = [40, 35, 30, 25, 20, 15, 10, 5, 0, -5, -10, -15, -20, -25, -30, -35, -40, -45];
const CHART = [
  [5, [36, 31, 25, 19, 13, 7, 1, -5, -11, -16, -22, -28, -34, -40, -46, -52, -57, -63]],
  [10, [34, 27, 21, 15, 9, 3, -4, -10, -16, -22, -28, -35, -41, -47, -53, -59, -66, -72]],
  [15, [32, 25, 19, 13, 6, 0, -7, -13, -19, -26, -32, -39, -45, -51, -58, -64, -71, -77]],
  [20, [30, 24, 17, 11, 4, -2, -9, -15, -22, -29, -35, -42, -48, -55, -61, -68, -74, -81]],
  [25, [29, 23, 16, 9, 3, -4, -11, -17, -24, -31, -37, -44, -51, -58, -64, -71, -78, -84]],
  [30, [28, 22, 15, 8, 1, -5, -12, -19, -26, -33, -39, -46, -53, -60, -67, -73, -80, -87]],
  [35, [28, 21, 14, 7, 0, -7, -14, -21, -27, -34, -41, -48, -55, -62, -69, -76, -82, -89]],
  [40, [27, 20, 13, 6, -1, -8, -15, -22, -29, -36, -43, -50, -57, -64, -71, -78, -84, -91]],
  [45, [26, 19, 12, 5, -2, -9, -16, -23, -30, -37, -44, -51, -58, -65, -72, -79, -86, -93]],
  [50, [26, 19, 12, 4, -3, -10, -17, -24, -31, -38, -45, -52, -60, -67, -74, -81, -88, -95]],
  [55, [25, 18, 11, 4, -3, -11, -18, -25, -32, -39, -46, -54, -61, -68, -75, -82, -89, -97]],
  [60, [25, 17, 10, 3, -4, -11, -19, -26, -33, -40, -48, -55, -62, -69, -76, -84, -91, -98]],
];

test("the formula gives every one of the 216 chart cells, rounded", () => {
  for (const [mph, row] of CHART) {
    row.forEach((expected, i) => {
      const got = whole(windChillF(TEMPS[i], mph));
      assert.equal(got, expected, `${TEMPS[i]} °F at ${mph} mph`);
    });
  }
});

test("the worked example on the NWS page: 0 °F, 15 mph is -19 °F and 30 minutes", () => {
  assert.equal(Math.round(windChillF(0, 15)), -19);
  assert.deepEqual(frostbiteBand(0, 15), { kind: "band", minutes: 30, cellF: 0, cellMph: 15 });
});

test("more chart cells, checked by hand against the chart picture", () => {
  assert.equal(Math.round(windChillF(-20, 30)), -53);
  assert.equal(frostbiteBand(-20, 30).minutes, 10);
  assert.equal(Math.round(windChillF(-30, 20)), -61);
  assert.equal(frostbiteBand(-30, 20).minutes, 10); // the 5-minute band starts one cell colder
  assert.equal(frostbiteBand(-35, 20).minutes, 5);
  assert.equal(frostbiteBand(-45, 5).minutes, 10);
  assert.equal(frostbiteBand(10, 60).minutes, 30);
  assert.equal(frostbiteBand(10, 50).kind, "unshaded");
  assert.equal(frostbiteBand(-5, 5).kind, "unshaded");
  assert.equal(frostbiteBand(20, 40).kind, "unshaded");
});

test("between cells, the next colder and windier cell is used", () => {
  assert.deepEqual(frostbiteBand(1, 14), { kind: "band", minutes: 30, cellF: 0, cellMph: 15 });
  assert.equal(frostbiteBand(-0.5, 15).cellF, -5);
  assert.equal(frostbiteBand(-34, 16).cellMph, 20);
  assert.equal(frostbiteBand(-34, 16).minutes, 5);
  assert.equal(frostbiteBand(10, 3.5).cellMph, 5); // above 3 mph but under the chart's first row
});

test("outside the formula's range there is no number", () => {
  assert.equal(windChillF(51, 10), null);
  assert.equal(windChillF(20, 3), null);
  assert.equal(windChillF(20, 0), null);
  assert.equal(outOfRange(51, 10), "too-warm");
  assert.equal(outOfRange(20, 3), "too-calm");
  assert.equal(outOfRange(NaN, 10), "empty");
  assert.equal(outOfRange(20, -1), "negative-wind");
  assert.notEqual(windChillF(50, 3.1), null);
  assert.equal(frostbiteBand(51, 10).kind, "none-defined");
});

test("no frostbite time when the air is at or above freezing, or past the chart", () => {
  assert.equal(frostbiteBand(32, 60).kind, "above-freezing");
  assert.equal(frostbiteBand(45, 20).kind, "above-freezing");
  assert.equal(frostbiteBand(31.9, 60).kind, "unshaded");
  assert.equal(frostbiteBand(-46, 20).kind, "beyond-chart");
  assert.equal(frostbiteBand(-10, 61).kind, "beyond-chart");
});

test("units convert both ways and metric input lands on the same cell", () => {
  assert.equal(cToF(-40), -40);
  assert.ok(Math.abs(fToC(cToF(-12.3)) + 12.3) < 1e-9);
  assert.ok(Math.abs(kmhToMph(mphToKmh(15)) - 15) < 1e-9);
  const metric = assess(fToC(0), mphToKmh(15), "c");
  assert.equal(metric.band.cellF, 0);
  assert.equal(metric.band.minutes, 30);
  assert.equal(whole(metric.chillF), -19);
  assert.equal(whole(-0.4), 0);
  assert.ok(Math.abs(metric.chill - fToC(metric.chillF)) < 1e-9);
  assert.equal(assess(-17.78, 24.14, "c").band.cellF, 0); // typed, rounded values
});

test("data/frost.json has a checked source for every quote", () => {
  const data = JSON.parse(readFileSync(new URL("../site/data/frost.json", import.meta.url), "utf8"));
  const all = [...Object.values(data.quotes), ...data.guidance];
  assert.ok(all.length >= 6);
  for (const q of all) {
    assert.ok(q.text && q.text.length > 10, "quote text");
    assert.match(q.url, /^https:\/\/www\.weather\.gov\//);
    assert.match(q.checked, /^script, 21 Dec 2026/);
  }
});
