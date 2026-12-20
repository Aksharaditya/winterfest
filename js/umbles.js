// The Umbles Test: tap speed, pointing and standing sway, compared with your
// own warm baseline. A screen for cold-slowed hands and balance, not a diagnosis.
//
// Other scripts can listen on document for:
//   "umbles:phase"  detail { phase, seconds, durationMs, startedAt }
//                   phase = start|countdown|tap|point|sway|result
//                   startedAt is performance.now() time. In the tap phase the
//                   clock only starts on the first tap: see "umbles:clock".
//   "umbles:clock"  detail { phase, durationMs, startedAt }  the timed window began
//   "umbles:tap"    detail { count, x, y }      after the tap is recorded
//   "umbles:target" detail { el }               a pointing target appeared
//   "umbles:hit"    detail { left }
//   "umbles:result" detail { run, baseline, change }
// Timing is taken from the tap events themselves, never from animation frames.

import { tapRate, throughput, swayRms, compare, band } from "./umbles-score.js";

const TAP_SECONDS = 10;
const POINT_TARGETS = 12;
const SWAY_SECONDS = 15;
const SWAY_SETTLE_MS = 2000;
const STORE_KEY = "umbles.baseline.v1";

const $ = (id) => document.getElementById(id);
const screens = ["u-start", "u-countdown", "u-tap", "u-point", "u-sway", "u-result"];
let run = null;
let motionAllowed = false;

function emit(name, detail) {
  document.dispatchEvent(new CustomEvent(name, { detail }));
}

function show(id, phase, seconds) {
  for (const screen of screens) $(screen).hidden = screen !== id;
  emit("umbles:phase", {
    phase, seconds: seconds || 0, durationMs: (seconds || 0) * 1000, startedAt: performance.now(),
  });
}

function loadBaseline() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    return saved && saved.tap && saved.point ? saved : null;
  } catch (error) {
    return null;
  }
}

function saveBaseline(result) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify({ ...result, at: new Date().toISOString() }));
    return true;
  } catch (error) {
    return false;
  }
}

function clearBaseline() {
  try {
    localStorage.removeItem(STORE_KEY);
  } catch (error) {
    // nothing to clear
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Count down on screen, one tick per second.
async function tick(element, seconds, onTick) {
  for (let left = seconds; left > 0; left -= 1) {
    element.textContent = String(left);
    if (onTick) onTick(left);
    await wait(1000);
  }
}

function describeStart() {
  const baseline = loadBaseline();
  if (baseline) {
    const when = new Date(baseline.at).toLocaleString();
    $("u-baseline-note").textContent =
      "Warm baseline saved on this phone: " + when + ". This run will be compared with it.";
    $("u-begin").textContent = "Start the test";
    $("u-clear").hidden = false;
  } else {
    $("u-baseline-note").textContent =
      "No baseline yet. Do your first run warm, indoors, and save it. Later runs are compared with it.";
    $("u-begin").textContent = "Record my warm baseline";
    $("u-clear").hidden = true;
  }
}

// iPhones only hand over motion data after a tap asks for it.
async function askForMotion() {
  if (typeof DeviceMotionEvent === "undefined") return false;
  if (typeof DeviceMotionEvent.requestPermission === "function") {
    try {
      return (await DeviceMotionEvent.requestPermission()) === "granted";
    } catch (error) {
      return false;
    }
  }
  return true;
}

function tapPhase() {
  return new Promise((resolve) => {
    const pad = $("u-tap-pad");
    let count = 0;
    let first = null;
    let done = false;
    $("u-tap-count").textContent = "0";
    $("u-tap-time").textContent = String(TAP_SECONDS);

    function finish() {
      if (done) return;
      done = true;
      pad.removeEventListener("pointerdown", onTap);
      resolve(tapRate(count, TAP_SECONDS));
    }

    function onTap(event) {
      event.preventDefault();
      if (done) return;
      if (first === null) {
        // The clock starts on the first tap, so reading the screen costs nothing.
        first = event.timeStamp;
        setTimeout(finish, TAP_SECONDS * 1000);
        emit("umbles:clock", { phase: "tap", durationMs: TAP_SECONDS * 1000, startedAt: performance.now() });
        tick($("u-tap-time"), TAP_SECONDS);
      }
      if (event.timeStamp - first <= TAP_SECONDS * 1000) {
        count += 1;
        $("u-tap-count").textContent = String(count);
        emit("umbles:tap", { count, x: event.clientX, y: event.clientY });
      }
    }

    pad.addEventListener("pointerdown", onTap);
  });
}

function pointPhase() {
  return new Promise((resolve) => {
    const stage = $("u-stage");
    const target = $("u-target");
    const hits = [];
    let misses = 0;
    let left = POINT_TARGETS;
    let last = null; // { x, y, time } of the previous hit
    let current = null;

    function place() {
      const box = stage.getBoundingClientRect();
      const size = [56, 72, 96][Math.floor(Math.random() * 3)];
      const pad = 8;
      let x = 0;
      let y = 0;
      // Keep each new target a real distance from the last one.
      for (let attempt = 0; attempt < 20; attempt += 1) {
        x = pad + Math.random() * (box.width - size - pad * 2);
        y = pad + Math.random() * (box.height - size - pad * 2);
        if (!last) break;
        const dx = x + size / 2 - (last.x - box.left);
        const dy = y + size / 2 - (last.y - box.top);
        if (Math.hypot(dx, dy) > Math.min(box.width, box.height) * 0.35) break;
      }
      target.style.width = size + "px";
      target.style.height = size + "px";
      target.style.transform = "translate(" + x + "px," + y + "px)";
      current = { cx: box.left + x + size / 2, cy: box.top + y + size / 2, size };
      $("u-point-left").textContent = String(left);
      emit("umbles:target", { el: target });
    }

    function onDown(event) {
      event.preventDefault();
      const dx = event.clientX - current.cx;
      const dy = event.clientY - current.cy;
      if (Math.hypot(dx, dy) > current.size / 2) {
        misses += 1;
        return;
      }
      if (last) {
        hits.push({
          distance: Math.hypot(current.cx - last.x, current.cy - last.y),
          width: current.size,
          ms: event.timeStamp - last.time,
        });
      }
      last = { x: event.clientX, y: event.clientY, time: event.timeStamp };
      left -= 1;
      emit("umbles:hit", { left });
      if (left <= 0) {
        stage.removeEventListener("pointerdown", onDown);
        resolve({ throughput: throughput(hits), misses });
        return;
      }
      place();
    }

    stage.addEventListener("pointerdown", onDown);
    place();
  });
}

async function swayPhase() {
  if (!motionAllowed) return null;
  const samples = [];
  let started = null;
  function onMotion(event) {
    const a = event.accelerationIncludingGravity;
    if (!a || a.x === null) return;
    if (started === null) started = event.timeStamp;
    if (event.timeStamp - started >= SWAY_SETTLE_MS) samples.push({ x: a.x, y: a.y, z: a.z });
  }
  window.addEventListener("devicemotion", onMotion);
  await tick($("u-sway-time"), SWAY_SECONDS);
  window.removeEventListener("devicemotion", onMotion);
  // A phone that sent almost nothing has no usable motion sensor here.
  return samples.length > 30 ? swayRms(samples) : null;
}

function row(label, value, change, higherIsWorse) {
  const line = document.createElement("div");
  line.className = "u-row";
  const name = document.createElement("span");
  name.className = "u-row-label";
  name.textContent = label;
  const amount = document.createElement("span");
  amount.className = "u-row-value";
  amount.textContent = value;
  line.append(name, amount);
  if (change !== null && change !== undefined) {
    const delta = document.createElement("span");
    delta.className = "u-row-change";
    const rounded = Math.round(change);
    delta.textContent = (rounded > 0 ? "+" : "") + rounded + "% vs baseline";
    const worse = higherIsWorse ? rounded >= 10 : rounded <= -10;
    delta.dataset.worse = String(worse);
    line.append(delta);
  }
  return line;
}

const VERDICTS = {
  near: "Your hands are working close to your warm baseline.",
  slower: "Your hands are slower than your warm baseline. Cold hands lose speed and accuracy. Warm them up before you need them.",
  "much-slower": "Your hands are much slower than your warm baseline. If you are out in the cold, get somewhere warm now.",
};

function showResult(result) {
  const baseline = loadBaseline();
  const rows = $("u-rows");
  rows.replaceChildren();
  const change = baseline ? compare(result, baseline) : { tap: null, point: null, sway: null, hands: null };

  if (baseline && change.hands !== null) {
    const rounded = Math.round(change.hands);
    $("u-headline").textContent = (rounded > 0 ? "+" : "") + rounded + "%";
    $("u-headline-note").textContent = "hand speed and accuracy against your warm baseline";
    const level = band(change.hands);
    $("u-verdict").textContent = VERDICTS[level];
    $("u-result").dataset.band = level;
    $("u-save-baseline").textContent = "Replace my baseline with this run";
  } else {
    $("u-headline").textContent = result.tap.toFixed(1);
    $("u-headline-note").textContent = "taps per second";
    $("u-verdict").textContent =
      "This is your first run. If you are warm and indoors, save it as your baseline. Then retest when your hands are cold and see the change.";
    $("u-result").dataset.band = "none";
    $("u-save-baseline").textContent = "Save as my warm baseline";
  }

  rows.append(row("Tap speed", result.tap.toFixed(1) + " taps a second", change.tap, false));
  rows.append(row("Pointing", result.point.toFixed(1) + " bits a second, " + result.misses +
    (result.misses === 1 ? " miss" : " misses"), change.point, false));
  if (result.sway === null) {
    rows.append(row("Standing sway", "not measured (no motion sensor, or access was not allowed)", null, true));
  } else {
    rows.append(row("Standing sway", result.sway.toFixed(3) + " m/s² of movement", change.sway, true));
  }

  $("u-save-note").textContent = "";
  show("u-result", "result");
  emit("umbles:result", { run: result, baseline, change });
}

async function start() {
  motionAllowed = await askForMotion();
  show("u-countdown", "countdown", 3);
  await tick($("u-countdown-number"), 3);

  show("u-tap", "tap", TAP_SECONDS);
  const tap = await tapPhase();

  show("u-point", "point");
  const point = await pointPhase();

  let sway = null;
  if (motionAllowed) {
    show("u-sway", "sway", SWAY_SECONDS);
    sway = await swayPhase();
  }

  run = { tap, point: point.throughput, misses: point.misses, sway };
  showResult(run);
}

$("u-begin").addEventListener("click", start);
$("u-again").addEventListener("click", () => {
  describeStart();
  show("u-start", "start");
});
$("u-save-baseline").addEventListener("click", () => {
  if (!run) return;
  $("u-save-note").textContent = saveBaseline(run)
    ? "Saved on this phone only. Nothing is sent anywhere."
    : "Could not save. Your browser is blocking storage (private mode does this).";
});
$("u-clear").addEventListener("click", () => {
  clearBaseline();
  describeStart();
});

describeStart();
show("u-start", "start");
