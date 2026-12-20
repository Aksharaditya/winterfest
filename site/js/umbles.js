// The Umbles Test: tap speed, pointing, tapping 1 to 9 in order and standing
// sway, compared with your own warm baseline. A screen for cold-slowed hands,
// not a diagnosis.
//
// Other scripts can listen on document for:
//   "umbles:phase"  detail { phase, seconds, durationMs, startedAt }
//                   phase = start|countdown|tap|point|order|sway|result|chill
//                   startedAt is performance.now() time. In the tap phase the
//                   clock only starts on the first tap: see "umbles:clock".
//   "umbles:clock"  detail { phase, durationMs, startedAt }  the timed window began
//   "umbles:tap"    detail { count, x, y }      after the tap is recorded
//   "umbles:target" detail { el }               a pointing target appeared
//   "umbles:hit"    detail { left }
//   "umbles:order"  detail { number, correct, el }  a numbered circle was tapped in the 1-to-9 part
//   "umbles:result" detail { run, baseline, change }
//   "umbles:cue"    detail { phase }            a timer ended while the visitor may not be looking
// Timing is taken from the tap events themselves, never from animation frames.

// Versioned, so a phone still holding an older umbles-score.js (one without
// orderTime) cannot break the page just after a deploy.
import { tapRate, throughput, swayRms, compare, band, orderTime, scatter } from "./umbles-score.js?v=2";

const TAP_SECONDS = 10;
const POINT_TARGETS = 12;
const SWAY_SECONDS = 15;
const SWAY_SETTLE_MS = 4000; // time to get the phone to the chest before sway counts
const POINT_LIMIT_MS = 45000;
const POINT_GRACE_MS = 500;
const FINGER_ALLOWANCE = 8; // px of forgiveness around a target for a fingertip
const ORDER_COUNT = 9; // the 1-to-9 part
const ORDER_LIMIT_MS = 45000; // same limit as the circles part
const ORDER_FLASH_MS = 450; // how long a wrong number stays marked
const STORE_BASE = "umbles.baseline.v1";
const PERSON_KEY = "umbles.person.v1"; // who is testing on this phone ("" = the owner)

// Crew check: each person on the phone has their own baseline. The owner keeps
// the plain keys; anyone else gets the same key with ":<id>" on the end.
function person() {
  try {
    return localStorage.getItem(PERSON_KEY) || "";
  } catch (error) {
    return "";
  }
}
function keyFor(base) {
  const id = person();
  return id ? base + ":" + id : base;
}

const $ = (id) => document.getElementById(id);
const CHILL_SECONDS = 180;
const TAP_WAIT_MS = 120000; // give up on the tap part if nobody taps
const PRACTICE_BASE = "umbles.practice.v1";
const screens = ["u-start", "u-countdown", "u-tap", "u-point", "u-order", "u-sway", "u-result", "u-chill"];
let run = null;
let motionAllowed = null; // null until the visitor has been asked once
let skipCurrent = null; // set by the phase that is running
let running = false; // one run at a time, even on a double tap
let motionSeen = false; // true once the phone has actually sent motion data
let replaceArmed = false; // "replace my baseline" needs two taps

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
    const saved = JSON.parse(localStorage.getItem(keyFor(STORE_BASE)));
    return saved && saved.tap ? saved : null;
  } catch (error) {
    return null;
  }
}

function saveBaseline(result) {
  try {
    localStorage.setItem(keyFor(STORE_BASE), JSON.stringify({ ...result, at: new Date().toISOString() }));
    return true;
  } catch (error) {
    return false;
  }
}

function hasPractised() {
  try {
    return localStorage.getItem(keyFor(PRACTICE_BASE)) === "1";
  } catch (error) {
    return true; // storage blocked: do not nag for a practice run every time
  }
}

function markPractised() {
  try {
    localStorage.setItem(keyFor(PRACTICE_BASE), "1");
  } catch (error) {
    // private mode: nothing to remember
  }
}

function clearBaseline() {
  try {
    localStorage.removeItem(keyFor(STORE_BASE));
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
    $("u-baseline-note").textContent = hasPractised()
      ? "No baseline yet. Do this run warm, indoors, and save it. Later runs are compared with it."
      : "No baseline yet. Your first go is a practice run, then one more, warm and indoors, sets your baseline.";
    $("u-begin").textContent = hasPractised() ? "Record my warm baseline" : "Start with a practice run";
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

    // Only a full ten-second window gives a tap rate. A skipped or abandoned
    // part gives null, "not measured", never a rate of zero.
    function finish(complete) {
      if (done) return;
      done = true;
      clearTimeout(waiting);
      skipCurrent = null;
      pad.removeEventListener("pointerdown", onTap);
      resolve(complete === true && count > 0 ? tapRate(count, TAP_SECONDS) : null);
    }
    // Nobody is left stuck here: a skip button, and a limit if no tap ever comes.
    const waiting = setTimeout(() => {
      if (first === null) finish(false);
    }, TAP_WAIT_MS);
    skipCurrent = () => finish(false);

    function onTap(event) {
      event.preventDefault();
      if (done) return;
      if (first === null) {
        // The clock starts on the first tap, so reading the screen costs nothing.
        first = event.timeStamp;
        setTimeout(() => finish(true), TAP_SECONDS * 1000);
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
    const opened = performance.now();
    let misses = 0;
    let left = POINT_TARGETS;
    let last = null; // centre and time of the previous hit
    let done = false;

    function finish() {
      if (done) return;
      done = true;
      clearTimeout(limit);
      stage.removeEventListener("pointerdown", onDown);
      skipCurrent = null;
      resolve({ throughput: throughput(hits), misses, completed: POINT_TARGETS - left });
    }
    // Never leave anyone stuck on this screen.
    const limit = setTimeout(finish, POINT_LIMIT_MS);
    skipCurrent = finish;

    function place() {
      const box = stage.getBoundingClientRect();
      const size = [64, 80, 104][Math.floor(Math.random() * 3)];
      const pad = 8;
      let x = pad;
      let y = pad;
      // Keep each new target a real distance from the last one.
      for (let attempt = 0; attempt < 20; attempt += 1) {
        x = pad + Math.random() * Math.max(1, box.width - size - pad * 2);
        y = pad + Math.random() * Math.max(1, box.height - size - pad * 2);
        if (!last) break;
        const dx = box.left + x + size / 2 - last.x;
        const dy = box.top + y + size / 2 - last.y;
        if (Math.hypot(dx, dy) > Math.min(box.width, box.height) * 0.35) break;
      }
      target.style.width = size + "px";
      target.style.height = size + "px";
      target.style.transform = "translate(" + x + "px," + y + "px)";
      $("u-point-left").textContent = String(left);
      emit("umbles:target", { el: target });
    }

    function onDown(event) {
      event.preventDefault();
      // Taps carried over from the speed round do not count as misses.
      if (performance.now() - opened < POINT_GRACE_MS) return;
      // Measure the target where it is now, so scrolling or zoom cannot throw it off.
      const box = target.getBoundingClientRect();
      const cx = box.left + box.width / 2;
      const cy = box.top + box.height / 2;
      if (Math.hypot(event.clientX - cx, event.clientY - cy) > box.width / 2 + FINGER_ALLOWANCE) {
        misses += 1;
        return;
      }
      if (last) {
        hits.push({
          distance: Math.hypot(cx - last.x, cy - last.y),
          width: box.width,
          ms: event.timeStamp - last.time,
        });
      }
      last = { x: cx, y: cy, time: event.timeStamp };
      left -= 1;
      emit("umbles:hit", { left });
      if (left <= 0) {
        finish();
        return;
      }
      place();
    }

    stage.addEventListener("pointerdown", onDown);
    place();
  });
}

// Tap 1 to 9 in order: nine numbered circles at once. The clock runs from the
// tap on 1 to the tap on 9, taken from the taps' own timeStamps. A tap on the
// wrong number is counted and flashes; there is no penalty time and no reset.
// Resolves { seconds, errors }: both null unless all nine were tapped.
function orderPhase() {
  return new Promise((resolve) => {
    const stage = $("u-order-stage");
    const opened = performance.now();
    const times = []; // timeStamp of each correct tap, in order
    const flashes = []; // the timer that clears each circle's wrong-tap mark
    let errors = 0;
    let done = false;

    const box = stage.getBoundingClientRect();
    const size = Math.round(Math.max(64, Math.min(76, Math.min(box.width, box.height) / 5)));
    const spots = scatter(ORDER_COUNT, size, box.width, box.height, FINGER_ALLOWANCE * 2, 8);
    const dots = spots.map((spot, index) => {
      const dot = document.createElement("span");
      dot.className = "u-order-dot";
      dot.textContent = String(index + 1);
      dot.style.width = size + "px";
      dot.style.height = size + "px";
      // A share of the free space, so a small change in the stage's size
      // (fonts loading, a toolbar) cannot push a circle off the edge.
      const fx = box.width > size ? spot.x / (box.width - size) : 0;
      const fy = box.height > size ? spot.y / (box.height - size) : 0;
      dot.style.left = "calc((100% - " + size + "px) * " + fx.toFixed(4) + ")";
      dot.style.top = "calc((100% - " + size + "px) * " + fy.toFixed(4) + ")";
      return dot;
    });
    stage.replaceChildren(...dots);

    function finish() {
      if (done) return;
      done = true;
      clearTimeout(limit);
      stage.removeEventListener("pointerdown", onDown);
      skipCurrent = null;
      const seconds = orderTime(times, ORDER_COUNT);
      resolve({ seconds, errors: seconds === null ? null : errors });
    }
    // Never leave anyone stuck on this screen.
    const limit = setTimeout(finish, ORDER_LIMIT_MS);
    // The circles part's Skip button sits in the same place: a double tap on
    // it must not skip this part too.
    skipCurrent = () => {
      if (performance.now() - opened >= POINT_GRACE_MS) finish();
    };

    function onDown(event) {
      event.preventDefault();
      // Taps carried over from the circles part do not count, as there.
      if (performance.now() - opened < POINT_GRACE_MS) return;
      // The nearest circle under the finger, measured where it is now.
      let hit = null;
      let nearest = Infinity;
      dots.forEach((dot, index) => {
        const r = dot.getBoundingClientRect();
        const d = Math.hypot(event.clientX - (r.left + r.width / 2), event.clientY - (r.top + r.height / 2));
        if (d <= r.width / 2 + FINGER_ALLOWANCE && d < nearest) {
          nearest = d;
          hit = index;
        }
      });
      // Empty space, or a number already done (a double tap): neither is a wrong number.
      if (hit === null || hit < times.length) return;
      const dot = dots[hit];
      const correct = hit === times.length;
      if (correct) {
        times.push(event.timeStamp);
        dot.dataset.state = "done";
      } else {
        errors += 1;
        dot.dataset.state = "wrong";
        clearTimeout(flashes[hit]);
        flashes[hit] = setTimeout(() => {
          if (dot.dataset.state === "wrong") delete dot.dataset.state;
        }, ORDER_FLASH_MS);
      }
      emit("umbles:order", { number: hit + 1, correct, el: dot });
      if (times.length === ORDER_COUNT) finish();
    }

    stage.addEventListener("pointerdown", onDown);
  });
}

// Returns the sway in m/s², or null when the phone gave no usable motion data.
function swayPhase() {
  return new Promise((resolve) => {
    const samples = [];
    let events = 0;
    let started = null;
    let done = false;

    function onMotion(event) {
      const a = event.accelerationIncludingGravity;
      if (!a || a.x === null || a.x === undefined) return;
      events += 1;
      if (started === null) started = event.timeStamp;
      if (event.timeStamp - started >= SWAY_SETTLE_MS) samples.push({ x: a.x, y: a.y, z: a.z });
    }

    function finish() {
      if (done) return;
      done = true;
      window.removeEventListener("devicemotion", onMotion);
      skipCurrent = null;
      resolve(samples.length > 30 ? swayRms(samples) : null);
    }
    skipCurrent = finish;

    window.addEventListener("devicemotion", onMotion);
    (async () => {
      for (let left = SWAY_SECONDS; left > 0 && !done; left -= 1) {
        $("u-sway-time").textContent = String(left);
        await wait(1000);
        // No motion data after three seconds means there is no sensor to wait for.
        if (SWAY_SECONDS - left >= 2 && events === 0) break;
      }
      finish();
    })();
  });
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

// One line from the 31-year record under the result, read from data/states.json.
// All three figures come from the same file of NOAA's individual death records.
// The page works without it.
async function showRecordLine() {
  let line = $("u-record-line");
  if (!line) {
    line = document.createElement("p");
    line.id = "u-record-line";
    $("u-rows").after(line);
  }
  line.hidden = true;
  try {
    const response = await fetch("data/states.json");
    if (!response.ok) return;
    const data = await response.json();
    const outside = data.place_of_death["Outside/Open Areas"];
    const vehicle = data.place_of_death["Vehicle/Towed Trailer"];
    const records = data.totals.fatality_rows;
    if (!outside || !vehicle || !records) return;
    line.textContent = "From the US record, " + data.years[0] + " to " + data.years[1] + ": NOAA's files hold " +
      records.toLocaleString("en-US") + " individual records of deaths in winter weather, " +
      vehicle.toLocaleString("en-US") + " of them in vehicles and " +
      outside.toLocaleString("en-US") + " outside.";
    line.hidden = false;
  } catch (error) {
    // no network: leave the line out
  }
}

// Official words for a slower result, quoted from data/guidance.json.
async function showAdvice(level) {
  let box = $("u-advice");
  if (!box) {
    box = document.createElement("section");
    box.id = "u-advice";
    $("u-actions").after(box);
  }
  box.replaceChildren();
  box.hidden = true;
  if (level !== "slower" && level !== "much-slower") return;
  try {
    const response = await fetch("data/guidance.json");
    if (!response.ok) return;
    const data = await response.json();
    const group = data.groups.find((item) => item.id === "cold-signs");
    if (!group) return;
    const title = document.createElement("h3");
    title.textContent = "What official guidance says";
    box.append(title);
    for (const quote of group.quotes) {
      const source = data.sources[quote.source];
      const block = document.createElement("blockquote");
      const words = document.createElement("p");
      words.textContent = quote.text;
      const cite = document.createElement("p");
      cite.className = "fine";
      const link = document.createElement("a");
      link.href = source.url;
      link.rel = "noopener";
      link.textContent = source.publisher;
      cite.append(link);
      block.append(words, cite);
      box.append(block);
    }
    const note = document.createElement("p");
    note.className = "fine";
    note.textContent = "General guidance, not medical advice. In an emergency in the US, call 911.";
    box.append(note);
    box.hidden = false;
  } catch (error) {
    // no network: the verdict line above still stands
  }
}

// Put the buttons in order for this result: the first one listed is the main one.
function setActions(order) {
  const box = $("u-actions");
  const buttons = { save: $("u-save-baseline"), chill: $("u-chill-start"), again: $("u-again") };
  for (const button of Object.values(buttons)) button.hidden = true;
  order.forEach((name, index) => {
    const button = buttons[name];
    button.hidden = false;
    button.classList.toggle("quiet", index > 0);
    box.append(button);
  });
  box.append($("u-save-note"));
  // Always the same order: verdict, what to do next, official words, detail rows.
  $("u-verdict").after(box);
}

function showResult(result) {
  const baseline = loadBaseline();
  const rows = $("u-rows");
  rows.replaceChildren();
  const change = baseline ? compare(result, baseline) : { tap: null, point: null, sway: null, hands: null, mind: null };
  let level = "none";
  replaceArmed = false;
  // A headline made of words is set smaller than one that is a number.
  $("u-headline").dataset.kind = result.tap === null && (!result.point || !baseline) ? "words" : "number";

  if (result.tap === null && !result.point) {
    // Both hand parts were skipped: there is nothing to score or to save.
    $("u-headline").textContent = "No score";
    $("u-headline-note").textContent = "both hand parts were skipped";
    $("u-verdict").textContent = "Both hand parts were skipped, so there is no score. Run the test again and do the tap and circle parts.";
    $("u-again").textContent = "Test again";
    setActions(["again"]);
  } else if (baseline && change.hands !== null) {
    const rounded = Math.round(change.hands);
    $("u-headline").textContent = (rounded > 0 ? "+" : "") + rounded + "%";
    $("u-headline-note").textContent = change.tap === null
      ? "your pointing score against your warm baseline (tap part skipped)"
      : change.point === null
        ? "your tap speed against your warm baseline (circle part not measured)"
        : "your weaker hand score against your warm baseline";
    level = band(change.hands);
    $("u-verdict").textContent = VERDICTS[level];
    $("u-save-baseline").textContent = "Replace my baseline with this run";
    $("u-again").textContent = "Test again";
    // The cold test is the main thing to do next. Replacing the baseline is
    // last and needs two taps, so a cold run cannot overwrite it by accident.
    setActions(["chill", "again", "save"]);
  } else if (result.tap === null) {
    // No tap score and nothing to compare with: this run cannot be a baseline.
    $("u-headline").textContent = "No tap score";
    $("u-headline-note").textContent = "the tap part was skipped";
    $("u-verdict").textContent = "A baseline needs the tap part. Run the test again, warm and indoors, and tap for the full ten seconds.";
    $("u-again").textContent = "Test again";
    setActions(["again"]);
  } else if (!hasPractised()) {
    $("u-headline").textContent = result.tap.toFixed(1);
    $("u-headline-note").textContent = "taps per second, practice run";
    $("u-verdict").textContent =
      "That was your practice run. People get quicker after one go, so it is not saved. Run it once more, warm and indoors, and save that one as your baseline.";
    $("u-save-baseline").textContent = "Save this run as my baseline anyway";
    $("u-again").textContent = "Run it again for my baseline";
    setActions(["again", "save"]);
    markPractised();
  } else {
    $("u-headline").textContent = result.tap.toFixed(1);
    $("u-headline-note").textContent = "taps per second";
    $("u-verdict").textContent =
      "If you are warm and indoors, save this run as your baseline. Then retest when your hands are cold and see the change.";
    $("u-save-baseline").textContent = "Save as my warm baseline";
    $("u-again").textContent = "Test again";
    setActions(["save", "again"]);
  }
  $("u-result").dataset.band = level;

  if (result.tap > 0) {
    rows.append(row("Tap speed", result.tap.toFixed(1) + " taps a second", change.tap, false));
  } else {
    rows.append(row("Tap speed", "not measured (skipped)", null, false));
  }
  if (result.point) {
    rows.append(row("Pointing", result.point.toFixed(1) + " bits a second, " + result.misses +
      (result.misses === 1 ? " miss" : " misses"), change.point, false));
  } else {
    rows.append(row("Pointing", "not measured (skipped or timed out)", null, false));
  }
  // A time, so higher is worse. Never part of the headline.
  if (result.mind) {
    let text = result.mind.toFixed(1) + " s, " + result.mindErrors +
      (result.mindErrors === 1 ? " wrong tap" : " wrong taps");
    if (baseline && change.mind === null) text += " (no baseline for this part yet)";
    rows.append(row("Thinking: 1 to 9 in order", text, change.mind, true));
  } else {
    rows.append(row("Thinking: 1 to 9 in order", "not measured (skipped or timed out)", null, true));
  }
  if (result.sway === null) {
    rows.append(row("Standing sway", "not measured (no motion sensor, or access was not allowed)", null, true));
  } else {
    rows.append(row("Standing sway", result.sway.toFixed(3) + " m/s² of movement", change.sway, true));
  }

  $("u-save-note").textContent = "";
  running = false;
  show("u-result", "result");
  emit("umbles:result", { run: result, baseline, change });
  showAdvice(level);
  showRecordLine();
}

// The cold-hand challenge: a three-minute timer while the visitor chills one
// hand. When it ends the test waits for a tap: a hand that is still in the
// water, or still wet, must not start a retest on its own.
function chill() {
  return new Promise((resolve) => {
    const button = $("u-chill-go");
    let done = false;
    function finish() {
      if (done) return;
      done = true;
      skipCurrent = null;
      resolve();
    }
    skipCurrent = finish;
    $("u-chill-title").textContent = "Chill the hand you tap with";
    button.textContent = "My hand is cold, test now";
    button.classList.add("quiet");
    show("u-chill", "chill", CHILL_SECONDS);
    (async () => {
      for (let left = CHILL_SECONDS; left > 0 && !done; left -= 1) {
        const minutes = Math.floor(left / 60);
        $("u-chill-time").textContent = minutes + ":" + String(left % 60).padStart(2, "0");
        await wait(1000);
      }
      if (done) return;
      $("u-chill-time").textContent = "0:00";
      $("u-chill-title").textContent = "Time. Dry your hand";
      button.textContent = "Hand is dry: start the retest";
      button.classList.remove("quiet");
      emit("umbles:cue", { phase: "chill" });
    })();
  });
}

async function start() {
  if (running) return;
  running = true;
  if (motionAllowed === null) {
    motionAllowed = await askForMotion();
    if (motionAllowed) {
      // Laptops have the motion API but send nothing. Only phones that really
      // report movement get the stand-still part.
      window.addEventListener("devicemotion", (event) => {
        const a = event.accelerationIncludingGravity;
        if (a && a.x !== null && a.x !== undefined) motionSeen = true;
      });
    }
  }
  show("u-countdown", "countdown", 3);
  await tick($("u-countdown-number"), 3);

  show("u-tap", "tap", TAP_SECONDS);
  const tap = await tapPhase();

  show("u-point", "point");
  const point = await pointPhase();

  show("u-order", "order");
  const order = await orderPhase();

  let sway = null;
  if (motionAllowed && motionSeen) {
    show("u-sway", "sway", SWAY_SECONDS);
    sway = await swayPhase();
  }

  run = {
    tap: tap || null, point: point.throughput || null, misses: point.misses, sway,
    mind: order.seconds, mindErrors: order.errors,
  };
  showResult(run);
}

// If anything breaks, say so on screen instead of leaving a dead page.
function showError(message) {
  const box = $("u-error");
  box.hidden = false;
  box.textContent = "Something went wrong: " + message + ". Reload the page to try again.";
}
window.addEventListener("error", (event) => showError(event.message || "script error"));
window.addEventListener("unhandledrejection", (event) =>
  showError((event.reason && event.reason.message) || "unexpected error"));

for (const button of document.querySelectorAll("[data-skip]")) {
  button.addEventListener("click", () => {
    if (skipCurrent) skipCurrent();
  });
}

$("u-begin").addEventListener("click", start);
$("u-again").addEventListener("click", () => {
  if (loadBaseline()) {
    describeStart();
    show("u-start", "start");
  } else {
    start(); // straight into the next run while setting a baseline
  }
});
$("u-save-baseline").addEventListener("click", () => {
  if (!run || !run.tap) {
    $("u-save-note").textContent = "This run has no tap score, so it cannot be a baseline. Test again.";
    return;
  }
  // Replacing an existing baseline takes a second tap.
  if (loadBaseline() && !replaceArmed) {
    replaceArmed = true;
    $("u-save-baseline").textContent = "Tap again to replace your warm baseline";
    $("u-save-note").textContent = "Only do this if you are warm now. A cold run as your baseline makes every later result wrong.";
    return;
  }
  replaceArmed = false;
  const saved = saveBaseline(run);
  markPractised();
  $("u-save-note").textContent = saved
    ? "Saved on this phone only. Nothing is sent anywhere."
    : "Could not save. Your browser is blocking storage (private mode does this).";
  if (saved) {
    $("u-again").textContent = "Test again";
    setActions(["chill", "again"]);
    $("u-save-note").textContent = "Baseline saved on this phone only. Nothing is sent anywhere. Next: the cold-hand challenge.";
  }
});
$("u-chill-start").addEventListener("click", async () => {
  if (running) return;
  await chill();
  start();
});
$("u-clear").addEventListener("click", () => {
  clearBaseline();
  try {
    localStorage.removeItem(keyFor(PRACTICE_BASE));
  } catch (error) {
    // nothing to clear
  }
  describeStart();
});

// Another script (the crew picker) changed who is testing: redraw the start screen.
document.addEventListener("umbles:person", () => {
  if (running) return;
  describeStart();
  show("u-start", "start");
});

describeStart();
show("u-start", "start");
