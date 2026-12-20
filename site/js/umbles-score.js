// Scoring for the Umbles Test. Pure functions, no page access, so they can be
// tested with Node (see tests/umbles-score.test.mjs).

// Taps per second over the timed window.
export function tapRate(tapCount, seconds) {
  return seconds > 0 ? tapCount / seconds : 0;
}

// Fitts's law, Shannon form: index of difficulty in bits for a target of
// width W at distance D. ID = log2(D / W + 1).
export function indexOfDifficulty(distance, width) {
  return Math.log2(distance / width + 1);
}

// Throughput in bits per second: the mean of ID / movement time over all hits.
// Each hit is { distance, width, ms }.
export function throughput(hits) {
  const rates = hits
    .filter((hit) => hit.ms > 0 && hit.distance > 0)
    .map((hit) => indexOfDifficulty(hit.distance, hit.width) / (hit.ms / 1000));
  if (!rates.length) return 0;
  return rates.reduce((sum, rate) => sum + rate, 0) / rates.length;
}

// Sway: how much the phone's acceleration wanders around its own average,
// as a root-mean-square in m/s². Samples are { x, y, z }. Lower is steadier.
export function swayRms(samples) {
  if (samples.length < 2) return null;
  const mean = { x: 0, y: 0, z: 0 };
  for (const s of samples) {
    mean.x += s.x; mean.y += s.y; mean.z += s.z;
  }
  mean.x /= samples.length; mean.y /= samples.length; mean.z /= samples.length;
  let total = 0;
  for (const s of samples) {
    total += (s.x - mean.x) ** 2 + (s.y - mean.y) ** 2 + (s.z - mean.z) ** 2;
  }
  return Math.sqrt(total / samples.length);
}

// The 1-to-9 part: seconds from the tap on the first number to the tap on the
// last. `times` are the event timeStamps (ms) of the correct taps, in order.
// Anything short of all of them (skipped, timed out) is null: not measured,
// never a fast time.
export function orderTime(times, count = 9) {
  if (!Array.isArray(times) || times.length !== count) return null;
  const ms = times[count - 1] - times[0];
  return ms > 0 ? ms / 1000 : null;
}

// Where to put `count` circles of diameter `size` in a `width` x `height` box:
// at least `gap` px apart and `edge` px in from the sides. Returns top-left
// corners. Random spots first; if they will not fit, a shuffled 3-column grid,
// which never overlaps while a cell is as big as a circle.
export function scatter(count, size, width, height, gap, edge, random = Math.random) {
  const spanX = Math.max(0, width - size - edge * 2);
  const spanY = Math.max(0, height - size - edge * 2);
  for (let round = 0; round < 40; round += 1) {
    const spots = [];
    for (let tries = 0; spots.length < count && tries < count * 40; tries += 1) {
      const spot = { x: edge + random() * spanX, y: edge + random() * spanY };
      if (spots.every((s) => Math.hypot(s.x - spot.x, s.y - spot.y) >= size + gap)) spots.push(spot);
    }
    if (spots.length === count) return spots;
  }
  const cols = 3;
  const rows = Math.ceil(count / cols);
  const cellW = (width - edge * 2) / cols;
  const cellH = (height - edge * 2) / rows;
  const spots = [];
  for (let i = 0; i < count; i += 1) {
    spots.push({
      x: edge + (i % cols) * cellW + Math.max(0, cellW - size) / 2,
      y: edge + Math.floor(i / cols) * cellH + Math.max(0, cellH - size) / 2,
    });
  }
  for (let i = spots.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  return spots;
}

// Percent change from baseline. Negative means lower than baseline.
export function percentChange(now, baseline) {
  if (!baseline || now === null || now === undefined) return null;
  return ((now - baseline) / baseline) * 100;
}

// Compare a run with the warm baseline. "hands" is the weaker of the two hand
// measures (tap rate and pointing throughput): the one that fell furthest or
// rose least. A gain in one must not hide a drop in the other.
// "mind" is the 1-to-9 time. It is a time, so positive means slower (worse).
// It is shown on its own row and is never part of "hands". A baseline saved
// before this part existed has no mind time: then mind is null.
export function compare(run, baseline) {
  const tap = percentChange(run.tap, baseline.tap);
  const point = percentChange(run.point, baseline.point);
  const sway = percentChange(run.sway, baseline.sway);
  const mind = percentChange(run.mind, baseline.mind);
  const parts = [tap, point].filter((value) => value !== null);
  const hands = parts.length ? Math.min(...parts) : null;
  return { tap, point, sway, hands, mind };
}

// Plain-language band for the hands change. These cut-offs are this project's
// own choice for display. They are not medical thresholds and are not validated.
export function band(handsChange) {
  if (handsChange === null) return "none";
  if (handsChange > -10) return "near";
  if (handsChange > -25) return "slower";
  return "much-slower";
}
