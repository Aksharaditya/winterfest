// "Stuck in the car": the official steps as a checklist, and an engine timer.
// Everything after the first load runs on the phone: no signal is needed.
// The quotes and the timer's minutes come from data/car.json.

import {
  engineState, startTimer, pauseTimer, resumeTimer, restoreTimer, formatCountdown,
} from "./car-timer.js";

// Used only if data/car.json cannot be read. From the National Weather Service,
// "What To Do If You're Caught in a Winter Storm" (weather.gov/safety/winter-during):
// "Run the motor about 10 minutes each hour for heat."
// So: 10 minutes on, then off for the other 50 minutes of the hour.
const FALLBACK_ON_MINUTES = 10;
const FALLBACK_OFF_MINUTES = 50;

const TIMER_KEY = "car.engine.v1";
const TICKS_KEY = "car.steps.v1";
const $ = (id) => document.getElementById(id);

let onMinutes = FALLBACK_ON_MINUTES;
let offMinutes = FALLBACK_OFF_MINUTES;
let timer = null; // { startedAt, pausedAt, onMinutes, offMinutes } or null when not started
let lastKey = null; // "cycle:phase" last drawn, to notice a change
let ticker = null;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function readStore(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch (error) {
    return null;
  }
}

function writeStore(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    // private mode: it works, it just will not survive a reload
  }
}

function clock(ms) {
  return new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

// ---------- Screen awake, sound, buzz and flash ----------

let wakeLock = null;
let wantAwake = false;
let audio = null;

async function keepAwake(on) {
  wantAwake = on;
  try {
    if (on && !wakeLock && navigator.wakeLock && document.visibilityState === "visible") {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => { wakeLock = null; });
    } else if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch (error) {
    wakeLock = null; // not supported or refused: the timer still works
  }
}

// Sound may only start from a tap, so the audio context is made on one.
// Phones also suspend it when the screen locks; the next tap wakes it.
const AudioContextClass = window.AudioContext || window.webkitAudioContext;

function unlockAudio() {
  try {
    if (!audio && AudioContextClass) audio = new AudioContextClass();
    if (audio && audio.state !== "running") audio.resume().then(soundHint, soundHint);
  } catch (error) {
    audio = null;
  }
  soundHint();
}

// "Tap the screen once" shows while a timer runs and the phone could beep
// but has not been tapped since the page opened or the screen locked.
function soundHint() {
  const silent = Boolean(AudioContextClass) && (!audio || audio.state !== "running");
  $("engine-sound").hidden = !(timer && silent);
}

function tone(frequency, startIn, length) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  const t = audio.currentTime + startIn;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

// iPhones cannot vibrate from a web page and may be on silent, so every cue
// is also a flash of the whole screen, in the colour of the new state.
function flash(phase) {
  const body = document.body;
  body.classList.remove("car-flash", "car-flash-on", "car-flash-off");
  void body.offsetWidth; // restart the animation if it is already running
  body.classList.add("car-flash", phase === "on" ? "car-flash-on" : "car-flash-off");
  setTimeout(() => body.classList.remove("car-flash", "car-flash-on", "car-flash-off"), 1300);
}

// Engine on: three rising beeps and three buzzes. Engine off: one long low tone and one long buzz.
function cue(phase) {
  flash(phase);
  try {
    if (navigator.vibrate) navigator.vibrate(phase === "on" ? [300, 120, 300, 120, 300] : [700]);
  } catch (error) {
    // no vibration here: the flash and the words still change
  }
  if (!audio) return;
  const play = () => {
    try {
      if (audio.state !== "running") return;
      if (phase === "on") {
        tone(660, 0, 0.25);
        tone(880, 0.32, 0.25);
        tone(1100, 0.64, 0.35);
      } else {
        tone(440, 0, 0.9);
      }
    } catch (error) {
      // no sound here: the flash and the words still change
    }
  };
  if (audio.state === "running") play();
  else audio.resume().then(play, soundHint);
}

// ---------- The engine timer ----------

function draw() {
  const section = $("engine");
  const stateLine = $("engine-state");
  const count = $("engine-count");
  const next = $("engine-next");

  if (!timer) {
    section.dataset.phase = "idle";
    delete section.dataset.paused;
    $("engine-paused").hidden = true;
    if (stateLine.textContent !== "Not started") stateLine.textContent = "Not started";
    count.textContent = formatCountdown(onMinutes * 60000);
    next.textContent = "Engine on for " + onMinutes + " minutes, off for " + offMinutes + ", every hour.";
    $("engine-idle-controls").hidden = false;
    $("engine-run-controls").hidden = true;
    $("engine-reminder").hidden = false;
    document.title = "Stuck in the car";
    lastKey = null;
    return;
  }

  const now = Date.now();
  const state = engineState({ ...timer, now });
  const key = state.cycle + ":" + state.phase;
  const label = state.phase === "on" ? "Engine on" : "Engine off";

  if (key !== lastKey) {
    // A change seen while the timer runs gets a cue. The first draw after a
    // load or a resume does not: nothing has changed for the person.
    if (lastKey !== null && !state.paused) cue(state.phase);
    lastKey = key;
  }

  section.dataset.phase = state.phase;
  if (state.paused) section.dataset.paused = "true";
  else delete section.dataset.paused;

  // Only a change of words is announced (aria-live), so set them only then.
  if (stateLine.textContent !== label) stateLine.textContent = label;
  $("engine-paused").hidden = !state.paused;
  count.textContent = formatCountdown(state.msLeft);

  if (state.paused) {
    next.textContent = "The countdown is stopped. Press Resume to carry on.";
  } else if (state.phase === "on") {
    next.textContent = "Run the engine. Turn it off at " + clock(state.nextChangeAt) + ".";
  } else {
    next.textContent = "Keep the engine off. Start it again at " + clock(state.nextChangeAt) + ".";
  }

  $("engine-reminder").hidden = state.phase !== "on";
  $("engine-idle-controls").hidden = true;
  $("engine-run-controls").hidden = false;
  const pause = $("engine-pause");
  pause.textContent = state.paused ? "Resume" : "Pause";
  pause.classList.toggle("quiet", !state.paused);
  document.title = (state.paused ? "Paused, " : "") + label + " " + formatCountdown(state.msLeft) + " · Stuck in the car";
}

function run() {
  clearInterval(ticker);
  ticker = null;
  const running = timer && (timer.pausedAt === null || timer.pausedAt === undefined);
  if (running) ticker = setInterval(draw, 250);
  keepAwake(Boolean(running));
  draw();
  soundHint();
}

function save() {
  writeStore(TIMER_KEY, timer);
}

function start(phase) {
  unlockAudio();
  timer = startTimer(Date.now(), onMinutes, offMinutes, phase);
  save();
  lastKey = null;
  run();
  // The press itself is the first change: confirm it the same way.
  cue(phase);
}

function togglePause() {
  unlockAudio();
  if (!timer) return;
  const now = Date.now();
  const paused = timer.pausedAt !== null && timer.pausedAt !== undefined;
  timer = paused ? resumeTimer(timer, now) : pauseTimer(timer, now);
  save();
  run();
}

// Reset takes two taps, so a gloved hand cannot wipe the cycle by accident.
let resetArmed = null;
function disarmReset() {
  clearTimeout(resetArmed);
  resetArmed = null;
  const button = $("engine-reset");
  button.textContent = "Reset";
  delete button.dataset.armed;
}

function reset() {
  const button = $("engine-reset");
  if (!resetArmed) {
    button.textContent = "Tap again to reset";
    button.dataset.armed = "true";
    resetArmed = setTimeout(disarmReset, 4000);
    return;
  }
  disarmReset();
  timer = null;
  save();
  run();
}

// Timers stop while the page is hidden. Redraw at once on return (the time
// is worked out from the start time, so it is right) and ask again for the
// screen to stay on, because phones drop that when the page is hidden.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  if (wantAwake) keepAwake(true);
  draw();
  soundHint();
});

// Another tab of this page changed the timer: follow it.
window.addEventListener("storage", (event) => {
  if (event.key !== TIMER_KEY) return;
  timer = restoreTimer(readStore(TIMER_KEY), Date.now());
  lastKey = null;
  run();
});

// ---------- The checklist ----------

function quoted(text) {
  return "“" + text + "”";
}

function drawSteps(data) {
  const saved = readStore(TICKS_KEY);
  const ticked = new Set(Array.isArray(saved) ? saved : []);
  const box = $("steps");
  box.replaceChildren();
  const sources = new Set();

  for (const group of data.groups) {
    const source = data.sources[group.source];
    sources.add(group.source);
    box.append(el("h3", "car-group", quoted(group.heading)));
    const list = el("ul", "car-list");
    for (const step of group.steps) {
      const item = el("li", "car-step");
      const button = el("button", "car-tick");
      button.type = "button";
      button.dataset.id = step.id;
      button.setAttribute("aria-pressed", ticked.has(step.id) ? "true" : "false");
      const mark = el("span", "car-box");
      mark.setAttribute("aria-hidden", "true");
      mark.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
      const words = el("span", "car-words", quoted(step.text));
      if (step.detail) words.append(el("span", "car-detail", quoted(step.detail)));
      const tag = el("span", "car-tag", source.short);
      button.append(mark, words, tag);
      item.append(button);
      if (step.timer) {
        const link = el("a", "car-jump", "Use the engine timer");
        link.href = "#engine";
        item.append(link);
      }
      list.append(item);
    }
    box.append(list);
  }

  const line = $("steps-source");
  line.replaceChildren();
  for (const id of sources) {
    const source = data.sources[id];
    const link = el("a", null, source.title);
    link.href = source.url;
    link.rel = "noopener";
    line.append(source.short + ": " + source.publisher + ", ", link, ".");
    if (source.checked === "script") {
      line.append(" A script fetched this page on " + longDate(source.checked_on) + " and found each line word for word.");
    }
  }
  line.hidden = false;
  showClear();
}

function longDate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return day + " " + months[month - 1] + " " + year;
}

function tickedIds() {
  return [...document.querySelectorAll(".car-tick[aria-pressed='true']")].map((b) => b.dataset.id);
}

function showClear() {
  $("steps-clear").hidden = tickedIds().length === 0;
}

$("steps").addEventListener("click", (event) => {
  const button = event.target.closest(".car-tick");
  if (!button) return;
  const on = button.getAttribute("aria-pressed") !== "true";
  button.setAttribute("aria-pressed", on ? "true" : "false");
  writeStore(TICKS_KEY, tickedIds());
  showClear();
});

$("steps-clear").addEventListener("click", () => {
  for (const button of document.querySelectorAll(".car-tick")) button.setAttribute("aria-pressed", "false");
  writeStore(TICKS_KEY, null);
  showClear();
});

function drawReminder(data) {
  const byId = new Map();
  for (const group of data.groups) for (const step of group.steps) byId.set(step.id, step.text);
  const texts = data.engine_on_reminder.map((id) => byId.get(id)).filter(Boolean);
  if (!texts.length) return;
  $("engine-reminder-list").replaceChildren(...texts.map((text) => el("li", null, quoted(text))));
}

function drawAlso(data) {
  if (!Array.isArray(data.also) || !data.also.length) return;
  const box = $("also-list");
  box.replaceChildren();
  for (const quote of data.also) {
    const source = data.sources[quote.source];
    const block = el("blockquote");
    block.append(el("p", null, quoted(quote.text)));
    const cite = el("p", "car-source");
    const link = el("a", null, source.publisher + ", " + source.title);
    link.href = source.url;
    link.rel = "noopener";
    cite.append(link);
    block.append(cite);
    box.append(block);
  }
  $("also").hidden = false;
}

async function loadGuidance() {
  try {
    const response = await fetch("data/car.json");
    if (!response.ok) throw new Error("car.json " + response.status);
    const data = await response.json();
    const on = data.timer && data.timer.on_minutes;
    const off = data.timer && data.timer.off_minutes;
    if (on > 0 && off > 0) {
      onMinutes = on;
      offMinutes = off;
    }
    if (data.timer && data.timer.sentence) $("engine-sentence").textContent = data.timer.sentence;
    drawSteps(data);
    drawReminder(data);
    drawAlso(data);
  } catch (error) {
    $("steps-failed").hidden = false; // the timer still works on the fallback minutes
  }
  if (!timer) draw();
}

// ---------- Why this page exists ----------

async function loadWhy() {
  try {
    const response = await fetch("data/states.json");
    if (!response.ok) return;
    const states = await response.json();
    const places = states.place_of_death;
    const vehicle = places && places["Vehicle/Towed Trailer"];
    const total = states.totals && states.totals.fatality_rows;
    if (!(vehicle > 0) || !(total > 0)) return;
    const top = Object.values(places).every((count) => count <= vehicle);
    const years = Array.isArray(states.years) ? states.years[0] + " to " + states.years[1] : "";
    const n = (value) => value.toLocaleString("en-US");
    const line = $("car-why");
    const link = el("a", null, "NOAA's individual records of US winter-weather deaths");
    link.href = "record.html";
    line.replaceChildren(
      top ? "A vehicle or towed trailer is the most common place of death in "
        : "A vehicle or towed trailer is the place of death in ",
      link,
      (years ? ", " + years : "") + ": " + n(vehicle) + " of " + n(total) + ".",
    );
    line.hidden = false;
  } catch (error) {
    // no line is better than a wrong one
  }
}

// ---------- Start ----------

$("engine-start").addEventListener("click", () => start("on"));
$("engine-start-off").addEventListener("click", () => start("off"));
$("engine-pause").addEventListener("click", togglePause);
$("engine-reset").addEventListener("click", reset);
document.addEventListener("click", unlockAudio, true);
document.addEventListener("touchend", unlockAudio, { capture: true, passive: true });

timer = restoreTimer(readStore(TIMER_KEY), Date.now());
if (timer) {
  onMinutes = timer.onMinutes;
  offMinutes = timer.offMinutes;
} else {
  writeStore(TIMER_KEY, null);
}
run();

// The steps and the line above them load first and push the timer down, so
// a resumed timer is scrolled to once they are in (unless the person has
// already scrolled).
Promise.all([loadGuidance(), loadWhy()]).then(() => {
  if (timer && window.scrollY < 40) $("engine").scrollIntoView({ block: "start" });
});

// After one visit the page opens with no signal (see sw.js). Local preview
// servers are skipped so development never fights a cache.
if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").catch(() => {
    // no offline copy on this browser: the page still works once loaded
  });
}
