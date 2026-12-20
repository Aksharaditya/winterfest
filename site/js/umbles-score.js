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

// Percent change from baseline. Negative means lower than baseline.
export function percentChange(now, baseline) {
  if (!baseline || now === null || now === undefined) return null;
  return ((now - baseline) / baseline) * 100;
}

// Compare a run with the warm baseline. "hands" is the weaker of the two hand
// measures (tap rate and pointing throughput): the one that fell furthest or
// rose least. A gain in one must not hide a drop in the other.
export function compare(run, baseline) {
  const tap = percentChange(run.tap, baseline.tap);
  const point = percentChange(run.point, baseline.point);
  const sway = percentChange(run.sway, baseline.sway);
  const parts = [tap, point].filter((value) => value !== null);
  const hands = parts.length ? Math.min(...parts) : null;
  return { tap, point, sway, hands };
}

// Plain-language band for the hands change. These cut-offs are this project's
// own choice for display. They are not medical thresholds and are not validated.
export function band(handsChange) {
  if (handsChange === null) return "none";
  if (handsChange > -10) return "near";
  if (handsChange > -25) return "slower";
  return "much-slower";
}
