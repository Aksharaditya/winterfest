// Extras for the Umbles Test, kept apart from the timing code in umbles.js:
//  1. the temperature where you are (optional, from Open-Meteo), and
//  2. a short history of your runs on this phone.
// Both listen for the "umbles:result" event. The test works without them.

import { fromBaseline } from "./umbles-history.js";

const HISTORY_BASE = "umbles.history.v1";
// Each person on the phone keeps their own history (see person() in umbles.js).
function historyKey() {
  try {
    const id = localStorage.getItem("umbles.person.v1") || "";
    return id ? HISTORY_BASE + ":" + id : HISTORY_BASE;
  } catch (error) {
    return HISTORY_BASE;
  }
}
const HISTORY_MAX = 20;
const $ = (id) => document.getElementById(id);

let weather = null; // { feelsC, airC, windKmh, at }

function el(tag, id, text) {
  const node = document.createElement(tag);
  if (id) node.id = id;
  if (text !== undefined) node.textContent = text;
  return node;
}

function toF(celsius) {
  return Math.round((celsius * 9) / 5 + 32);
}

function describeWeather(w) {
  return "Feels like " + Math.round(w.feelsC) + " °C (" + toF(w.feelsC) + " °F) outside where you are. Air " +
    Math.round(w.airC) + " °C, wind " + Math.round(w.windKmh) + " km/h.";
}

// Ask the browser for a position, round it to about 1 km, and ask Open-Meteo
// for the current conditions. Nothing is stored except the temperature.
function fetchWeather() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("This browser cannot share a location."));
      return;
    }
    navigator.geolocation.getCurrentPosition(async (position) => {
      try {
        const lat = position.coords.latitude.toFixed(2);
        const lon = position.coords.longitude.toFixed(2);
        const url = "https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon +
          "&current=temperature_2m,apparent_temperature,wind_speed_10m";
        const response = await fetch(url);
        if (!response.ok) throw new Error("The weather service did not answer.");
        const data = await response.json();
        const current = data.current;
        resolve({
          feelsC: current.apparent_temperature,
          airC: current.temperature_2m,
          windKmh: current.wind_speed_10m,
          at: new Date().toISOString(),
        });
      } catch (error) {
        reject(error);
      }
    }, () => reject(new Error("Location was not shared.")), { timeout: 10000, maximumAge: 600000 });
  });
}

function setUpWeather() {
  const box = el("div", "u-weather");
  const button = el("button", "u-weather-button", "Add the temperature where I am");
  button.type = "button";
  button.className = "quiet";
  const note = el("p", "u-weather-note",
    "Optional. Your rough location (to about 1 km) is sent to Open-Meteo to get the temperature. It is not saved.");
  note.className = "muted";
  box.append(button, note);
  $("u-clear").after(box);
  button.addEventListener("click", async () => {
    note.textContent = "Getting the temperature…";
    try {
      weather = await fetchWeather();
      note.textContent = describeWeather(weather) + " Weather data by Open-Meteo.";
      button.hidden = true;
    } catch (error) {
      note.textContent = error.message + " The test works without it.";
    }
  });
}

function loadHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(historyKey()));
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    return [];
  }
}

function saveHistory(history) {
  try {
    localStorage.setItem(historyKey(), JSON.stringify(history.slice(-HISTORY_MAX)));
  } catch (error) {
    // private mode: the list just will not persist
  }
}

function drawHistory(history) {
  let box = $("u-history");
  if (!box) {
    box = el("section", "u-history");
    const anchor = $("u-record-line") || $("u-rows");
    anchor.after(box);
  }
  box.replaceChildren();
  if (history.length < 2) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  box.append(el("h3", null, "Your runs on this phone"));
  const list = el("ol", "u-history-list");
  for (const entry of history.slice(-6).reverse()) {
    const time = new Date(entry.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    let text = time + ": " + (entry.tap ? entry.tap.toFixed(1) + " taps a second" : "tap part skipped");
    if (entry.hands !== null && entry.hands !== undefined) {
      const rounded = Math.round(entry.hands);
      text += ", hands " + (rounded > 0 ? "+" : "") + rounded + "% vs baseline";
    } else {
      text += ", no baseline yet";
    }
    if (entry.feelsC !== null && entry.feelsC !== undefined) {
      text += ", felt like " + Math.round(entry.feelsC) + " °C outside";
    }
    list.append(el("li", null, text));
  }
  box.append(list);
}

document.addEventListener("umbles:result", (event) => {
  const { run, baseline, change } = event.detail;
  const history = loadHistory();
  history.push({
    at: new Date().toISOString(),
    tap: run.tap,
    point: run.point,
    sway: run.sway,
    mind: typeof run.mind === "number" ? run.mind : null, // seconds for 1 to 9, null if not measured
    hands: baseline ? fromBaseline(change) : null,
    feelsC: weather ? weather.feelsC : null,
  });
  saveHistory(history);
  // umbles.js adds the record line just after this event; draw after it.
  setTimeout(() => drawHistory(loadHistory()), 0);
  let line = $("u-weather-result");
  if (!line) {
    line = el("p", "u-weather-result");
    line.className = "muted";
    $("u-headline-note").after(line);
  }
  line.hidden = !weather;
  if (weather) line.textContent = describeWeather(weather);
});

// Keep the screen awake while the visitor cannot touch it (hand in the cold,
// or phone against the chest), and give a sound and a buzz when that part ends,
// because they may not be looking at the screen.
let wakeLock = null;
let wantAwake = false;
let audio = null;
let lastPhase = "start";

async function keepAwake(on) {
  try {
    if (on && !wakeLock && navigator.wakeLock) {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => { wakeLock = null; });
    } else if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch (error) {
    wakeLock = null; // not supported or refused: the test still works
  }
}

// Phones drop the wake lock when the page is hidden (a call, a notification
// pulled down). Ask again when the page comes back mid-test.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && wantAwake) keepAwake(true);
});

// iPhones cannot vibrate from a web page and may be on silent, so the cue is
// also a flash of the whole screen.
function flash() {
  document.body.classList.remove("u-flash");
  void document.body.offsetWidth; // restart the animation if it is already running
  document.body.classList.add("u-flash");
  setTimeout(() => document.body.classList.remove("u-flash"), 1300);
}

function cue() {
  flash();
  try {
    if (navigator.vibrate) navigator.vibrate([120, 80, 120]);
    if (!audio) return;
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.2, audio.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.35);
    tone.connect(gain).connect(audio.destination);
    tone.start();
    tone.stop(audio.currentTime + 0.4);
  } catch (error) {
    // no sound or vibration here: nothing else depends on it
  }
}

// Sound may only start from a tap, so the audio context is made on the first one.
function unlockAudio() {
  try {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!audio && Context) audio = new Context();
    if (audio && audio.state === "suspended") audio.resume();
  } catch (error) {
    audio = null;
  }
}
// A click or a finished touch counts as the visitor's own action on every
// browser, iPhone included; a bare touch-down does not.
document.addEventListener("click", unlockAudio, true);
document.addEventListener("touchend", unlockAudio, { capture: true, passive: true });

document.addEventListener("umbles:phase", (event) => {
  const phase = event.detail.phase;
  wantAwake = phase !== "start" && phase !== "result";
  keepAwake(wantAwake);
  if (lastPhase === "sway" && phase !== lastPhase) cue();
  lastPhase = phase;
});
// The chill timer ends without a change of screen: umbles.js says when.
document.addEventListener("umbles:cue", cue);

$("u-clear").addEventListener("click", () => {
  try {
    localStorage.removeItem(historyKey());
  } catch (error) {
    // nothing to clear
  }
});

setUpWeather();

// After one visit the test opens with no signal (see sw.js). Local preview
// servers are skipped so development never fights a cache.
if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").catch(() => {
    // no offline copy on this browser: the page still works online
  });
}
