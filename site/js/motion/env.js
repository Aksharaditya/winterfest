// Shared switches for every motion module.
//
// Motion is off when the visitor's system asks for reduced motion.
// Recording mode (?rec in the address) is for filming the demo: motion always
// runs, randomness is seeded, timings are fixed and nothing switches itself
// off, so every take matches.

const params = new URLSearchParams(window.location.search);
export const recording = params.has("rec") || params.get("record") === "1";

const reduceQuery = window.matchMedia
  ? window.matchMedia("(prefers-reduced-motion: reduce)")
  : null;

export function motionAllowed() {
  if (recording) return true;
  return !(reduceQuery && reduceQuery.matches);
}

export function onMotionPreferenceChange(callback) {
  if (!reduceQuery || recording) return;
  if (reduceQuery.addEventListener) reduceQuery.addEventListener("change", callback);
  else if (reduceQuery.addListener) reduceQuery.addListener(callback);
}

// Random numbers in [0, 1). Seeded in recording mode so the same frames repeat.
export function makeRandom(seed) {
  if (!recording) return Math.random;
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
