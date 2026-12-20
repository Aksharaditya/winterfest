// frost.js: the frostbite clock page. The arithmetic is in frost-calc.js and
// runs offline; the network is used only for the quotes file and, when asked,
// the weather from Open-Meteo.
import { assess, whole, fToC, cToF, kmhToMph, mphToKmh } from "./frost-calc.js?v=1";

const $ = (id) => document.getElementById(id);
const form = $("f-form");
const air = $("f-air");
const wind = $("f-wind");
const result = $("f-result");
const locate = $("f-locate");
const locateText = $("f-locate-text");
const status = $("f-status");

let quotes = {}; // filled from data/frost.json; the page works without it

const units = () => form.elements.units.value; // "f" or "c"
const tempUnit = () => (units() === "c" ? "°C" : "°F");
const speedUnit = () => (units() === "c" ? "km/h" : "mph");
const read = (input) => (input.value.trim() === "" ? NaN : Number(input.value));
const tidy = (x) => String(Math.round(x * 10) / 10 + 0);

// Chart cells are in °F and mph; metric readers also get them converted.
function cellText(band) {
  const base = band.cellF + " °F, " + band.cellMph + " mph";
  if (units() !== "c") return base;
  return base + " (" + whole(fToC(band.cellF)) + " °C, " + whole(mphToKmh(band.cellMph)) + " km/h)";
}

function quoteInto(node, key) {
  const q = quotes[key];
  node.textContent = "";
  if (!q) return false;
  const link = document.createElement("a");
  link.href = q.url;
  link.rel = "noopener";
  link.textContent = "NWS";
  node.append("“" + q.text + "” (", link, ")");
  return true;
}

function show({ chill, band, note, quote, state }) {
  result.dataset.band = state;
  $("f-chill").textContent = chill;
  $("f-chill-unit").textContent = chill === "--" ? "" : tempUnit();
  $("f-band").textContent = band;
  $("f-note").textContent = note || "";
  const q = $("f-quote");
  q.hidden = !(quote && quoteInto(q, quote));
}

function update() {
  const a = read(air);
  const w = read(wind);
  const metric = units() === "c";
  if (Number.isNaN(a) || Number.isNaN(w)) {
    show({ chill: "--", state: "empty", band: Number.isNaN(a) && Number.isNaN(w)
      ? "Type the air temperature and the wind speed."
      : Number.isNaN(a) ? "Type the air temperature too." : "Type the wind speed too." });
    return;
  }
  const r = assess(a, w, units());
  if (r.problem === "negative-wind") {
    show({ chill: "--", state: "empty", band: "Wind speed cannot be below zero." });
    return;
  }
  if (r.problem === "too-warm") {
    show({ chill: "--", state: "undefined", band: "No wind chill above " + (metric ? "10 °C (50 °F)" : "50 °F") + ".",
      note: "The NWS formula is only defined at or below 50 °F, so this page shows no number.", quote: "range" });
    return;
  }
  if (r.problem === "too-calm") {
    show({ chill: "--", state: "undefined", band: "No wind chill at " + (metric ? "4.8 km/h (3 mph)" : "3 mph") + " or less.",
      note: "The NWS formula is only defined for winds above 3 mph, so this page shows no number.", quote: "cold" });
    return;
  }
  const chill = String(whole(r.chill));
  const b = r.band;
  if (b.kind === "band") {
    show({ chill, state: String(b.minutes), band: "Frostbite time: " + b.minutes + " minutes",
      note: "Exposed skin, from the NWS Wind Chill Chart cell for " + cellText(b) + "." });
  } else if (b.kind === "unshaded") {
    show({ chill, state: "none", band: "No frostbite time on the NWS chart",
      note: "The chart shades 30, 10 and 5 minutes only, and leaves the cell for " + cellText(b) + " unshaded.",
      quote: "cold" });
  } else if (b.kind === "above-freezing") {
    show({ chill, state: "none", band: "No frostbite time: the air is not below freezing",
      quote: "freezing" });
  } else {
    show({ chill, state: "beyond", band: "Past the end of the NWS chart",
      note: "The chart stops at -45 °F and 60 mph, so this page shows no frostbite time for these numbers.",
      quote: "cold" });
  }
}

// Switching units converts what is already typed, so nothing is lost.
let lastUnits = units();
function switchUnits() {
  const now = units();
  if (now === lastUnits) return;
  const a = read(air);
  const w = read(wind);
  if (!Number.isNaN(a)) air.value = tidy(now === "c" ? fToC(a) : cToF(a));
  if (!Number.isNaN(w)) wind.value = tidy(now === "c" ? mphToKmh(w) : kmhToMph(w));
  lastUnits = now;
  document.querySelector('[data-unit="temp"]').textContent = tempUnit();
  document.querySelector('[data-unit="speed"]').textContent = speedUnit();
  update();
}

form.addEventListener("input", (event) => {
  if (event.target.name === "units") switchUnits();
  else update();
});
form.addEventListener("change", (event) => {
  if (event.target.name === "units") switchUnits();
});
form.addEventListener("submit", (event) => event.preventDefault());

// ---------- Weather where I am (only on a tap) ----------

function position() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("This browser cannot share a location. Type the numbers in instead."));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, (error) => {
      reject(new Error(error && error.code === 1
        ? "Location was not shared, so nothing was looked up. Type the numbers in instead."
        : "Could not find your location. Type the numbers in instead."));
    }, { timeout: 15000, maximumAge: 600000 });
  });
}

async function weatherAt(coords) {
  // Two decimals is about 1 km: enough for the weather, not your street.
  const lat = coords.latitude.toFixed(2);
  const lon = coords.longitude.toFixed(2);
  const url = "https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon +
    "&current=temperature_2m,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph";
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 10000);
  try {
    const response = await fetch(url, { signal: stop.signal, cache: "no-store" });
    if (!response.ok) throw new Error();
    const current = (await response.json()).current;
    if (!current || !Number.isFinite(current.temperature_2m) || !Number.isFinite(current.wind_speed_10m)) throw new Error();
    return { airF: current.temperature_2m, windMph: current.wind_speed_10m };
  } catch {
    throw new Error(navigator.onLine === false
      ? "No connection, so the weather could not be fetched. Type the numbers in instead."
      : "The weather service did not answer. Type the numbers in instead.");
  } finally {
    clearTimeout(timer);
  }
}

locate.addEventListener("click", async () => {
  locate.disabled = true;
  locateText.textContent = "Finding the weather…";
  status.textContent = "Asking for your location.";
  try {
    const where = await position();
    status.textContent = "Asking Open-Meteo for the current weather.";
    const w = await weatherAt(where.coords);
    const metric = units() === "c";
    air.value = tidy(metric ? fToC(w.airF) : w.airF);
    wind.value = tidy(metric ? mphToKmh(w.windMph) : w.windMph);
    const time = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    status.textContent = "Filled in at " + time + " from Open-Meteo's current weather for your area. " +
      "It is a model, not a reading where you stand: change either number if yours differs.";
    update();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    locate.disabled = false;
    locateText.textContent = "Use the weather where I am";
  }
});

// ---------- Quotes from data/frost.json ----------

function guidanceBlock(g) {
  const quote = document.createElement("blockquote");
  const h = document.createElement("h3");
  h.textContent = g.heading;
  const p = document.createElement("p");
  p.textContent = "“" + g.text + (g.items ? "" : "”");
  quote.append(h, p);
  if (g.items) {
    const then = document.createElement("p");
    then.textContent = g.then;
    const list = document.createElement("ul");
    g.items.forEach((item, i) => {
      const li = document.createElement("li");
      li.textContent = item + (i === g.items.length - 1 ? "”" : "");
      list.append(li);
    });
    quote.append(then, list);
  }
  const cite = document.createElement("p");
  cite.className = "muted";
  const link = document.createElement("a");
  link.href = g.url;
  link.rel = "noopener";
  link.textContent = g.source;
  cite.append(link);
  if (g.note) cite.append(". " + g.note);
  quote.append(cite);
  return quote;
}

async function loadQuotes() {
  try {
    const response = await fetch("data/frost.json?v=1");
    if (!response.ok) throw new Error();
    const data = await response.json();
    quotes = { ...data.quotes, formula: data.formula };
    const box = $("f-guidance");
    box.replaceChildren(...data.guidance.map(guidanceBlock));
    document.querySelectorAll("[data-quote]").forEach((node) => quoteInto(node, node.dataset.quote));
    update(); // a quote may belong under the current result
  } catch {
    // The fallback link stays; the calculation does not need this file.
  }
}

update();
loadQuotes();

// After one visit the page opens with no signal (see sw.js). Local preview
// servers are skipped so development never fights a cache.
if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
