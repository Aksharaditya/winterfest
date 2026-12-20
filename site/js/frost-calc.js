// frost-calc.js: the arithmetic behind the frostbite clock. Pure functions,
// no page, no network, so it works offline and node can test it.
//
// Sources (quotes and links are in data/frost.json):
//   Formula and range: https://www.weather.gov/safety/cold-wind-chill-chart
//   Frostbite bands:   https://www.weather.gov/media/safety/windchillchart3.pdf

export const MIN_WIND_MPH = 3; // defined only for winds ABOVE 3 mph
export const MAX_AIR_F = 50; // defined only at or below 50 °F

// NWS Wind Chill Chart frostbite shading, one string per wind row (5 to 60 mph),
// one character per temperature column (40 °F down to -45 °F in 5° steps).
// 0 = not shaded, 3 = 30 minutes, 1 = 10 minutes, 5 = 5 minutes.
// Read by a script from the chart PDF on 21 Dec 2026: the PDF was rendered,
// each cell's background was matched to the legend colours, and each cell
// takes the shading that covers most of it.
const CHART_TEMPS_F = [40, 35, 30, 25, 20, 15, 10, 5, 0, -5, -10, -15, -20, -25, -30, -35, -40, -45];
const CHART_WINDS_MPH = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60];
const CHART_BANDS = [
  "000000000033333311", // 5 mph
  "000000000333311111", // 10 mph
  "000000003333111155", // 15 mph
  "000000003331111555", // 20 mph
  "000000003311115555", // 25 mph
  "000000033311155555", // 30 mph
  "000000033111555555", // 35 mph
  "000000033111555555", // 40 mph
  "000000033115555555", // 45 mph
  "000000033115555555", // 50 mph
  "000000331115555555", // 55 mph
  "000000331155555555", // 60 mph
];
const MINUTES = { 0: null, 3: 30, 1: 10, 5: 5 };

export const fToC = (f) => ((f - 32) * 5) / 9;
export const cToF = (c) => (c * 9) / 5 + 32;
export const kmhToMph = (k) => k / 1.609344;
export const mphToKmh = (m) => m * 1.609344;

// Tenths are enough, and they stop float noise (a typed -17.78 °C is 0.0 °F).
const tenth = (x) => Math.round(x * 10) / 10 + 0; // + 0 turns -0 into 0

// A whole number for display, never "-0".
export const whole = (x) => Math.round(x) + 0;

// The NWS formula, °F and mph in, °F out. Returns null outside its range.
export function windChillF(airF, windMph) {
  if (!Number.isFinite(airF) || !Number.isFinite(windMph)) return null;
  if (airF > MAX_AIR_F || windMph <= MIN_WIND_MPH) return null;
  const v = Math.pow(windMph, 0.16);
  return 35.74 + 0.6215 * airF - 35.75 * v + 0.4275 * airF * v;
}

// Why the formula cannot give a number, or null when it can.
export function outOfRange(airF, windMph) {
  if (!Number.isFinite(airF) || !Number.isFinite(windMph)) return "empty";
  if (windMph < 0) return "negative-wind";
  if (airF > MAX_AIR_F) return "too-warm";
  if (windMph <= MIN_WIND_MPH) return "too-calm";
  return null;
}

// The frostbite time the NWS chart shows for these conditions.
// Uses the chart cell at the conditions, or the next colder and windier one,
// so a reading between cells never gets a longer time than the chart allows.
export function frostbiteBand(airF, windMph) {
  if (outOfRange(airF, windMph)) return { kind: "none-defined" };
  const t = tenth(airF);
  const w = tenth(windMph);
  // NWS: frostbite needs the actual air temperature below freezing.
  if (t >= 32) return { kind: "above-freezing" };
  const cellF = Math.floor(t / 5) * 5 + 0;
  const cellMph = Math.max(5, Math.ceil(w / 5) * 5);
  const col = CHART_TEMPS_F.indexOf(cellF);
  const row = CHART_WINDS_MPH.indexOf(cellMph);
  if (col < 0 || row < 0) return { kind: "beyond-chart" };
  const minutes = MINUTES[CHART_BANDS[row][col]];
  return { kind: minutes ? "band" : "unshaded", minutes, cellF, cellMph };
}

// One call for the page: inputs in the chosen units, answer in both.
export function assess(air, wind, units) {
  const metric = units === "c";
  const airF = metric ? cToF(air) : air;
  const windMph = metric ? kmhToMph(wind) : wind;
  const problem = outOfRange(airF, windMph);
  const chillF = problem ? null : windChillF(airF, windMph);
  return {
    problem,
    airF,
    windMph,
    chillF,
    chill: chillF === null ? null : metric ? fToC(chillF) : chillF,
    band: frostbiteBand(airF, windMph),
  };
}
