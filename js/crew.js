// The crew board (crew.html): everyone who tests on this phone, with their
// latest check against their own warm baseline, most in need of a look first.
// It only reads this phone's storage. Nothing is sent anywhere.

import { CREW_KEY, PERSON_KEY, HISTORY_BASE, BASELINE_BASE, BAND_WORDS, board, list, setCurrent, ago, changeText }
  from "./crew-store.js";

const $ = (id) => document.getElementById(id);
const REFRESH_MS = 60 * 1000;

function browserStorage() {
  try {
    if (window.localStorage) return window.localStorage;
  } catch (error) {
    // storage blocked: fall through
  }
  return { length: 0, key: () => null, getItem: () => null, setItem() { throw new Error("blocked"); }, removeItem() {} };
}
const storage = browserStorage();

function h(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// "18:40" today, "20 Dec, 18:40" on another day.
function when(ms) {
  const date = new Date(ms);
  const time = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (date.toDateString() === new Date().toDateString()) return "today " + time;
  return date.toLocaleDateString([], { day: "numeric", month: "short" }) + ", " + time;
}

function rowElement(row, now) {
  const item = h("li", "crew-row");
  item.dataset.band = row.band;
  item.dataset.stale = String(row.stale);

  const name = h("h2", "crew-name", row.name);
  const band = h("p", "crew-band", BAND_WORDS[row.band]);
  band.dataset.band = row.band;

  const run = h("p", "crew-run");
  if (row.run) {
    const time = h("span", "crew-when", "Run " + when(row.run.at) + ", " + ago(now - row.run.at));
    if (row.stale) time.append(" ", h("span", "crew-stale", "stale: retest"));
    run.append("Hands ", h("span", "crew-change", changeText(row.run.hands)), " vs warm baseline", time);
  } else if (row.baselineAt !== null) {
    run.textContent = "Baseline set. No check against it yet.";
  } else {
    run.textContent = "Needs a warm baseline first: one practice run, then one more, warm and indoors.";
  }

  const base = h("p", "crew-base", row.baselineAt !== null ? "Warm baseline saved " + when(row.baselineAt) : "");
  base.hidden = row.baselineAt === null;

  const test = h("button", "crew-test quiet", "Test now");
  test.type = "button";
  test.dataset.id = row.id;
  test.setAttribute("aria-label", "Test now: " + row.name);

  item.append(name, band, run, base, test);
  return item;
}

function summaryText(rows, crewSize) {
  if (!crewSize) return "";
  const count = (bands) => rows.filter((row) => bands.includes(row.band)).length;
  const parts = [
    [count(["much-slower"]), "much slower"],
    [count(["slower"]), "slower"],
    [count(["no-run", "no-baseline"]), "not tested yet"],
    [count(["near"]), "close to baseline"],
  ].filter(([n]) => n > 0).map(([n, words]) => n + " " + words);
  const stale = rows.filter((row) => row.stale).length;
  return rows.length + " people on this phone: " + parts.join(", ") + "." +
    (stale ? " " + stale + (stale === 1 ? " run is" : " runs are") + " stale: retest." : "");
}

function render() {
  const now = Date.now();
  const rows = board(storage, now);
  const crewSize = list(storage).length;
  const listEl = $("crew-board");

  // Keep keyboard focus on the same person's button across a redraw.
  const focused = document.activeElement && listEl.contains(document.activeElement)
    ? document.activeElement.dataset.id : null;

  listEl.replaceChildren(...rows.map((row) => rowElement(row, now)));
  $("crew-empty").hidden = crewSize > 0;

  const text = summaryText(rows, crewSize);
  const summary = $("crew-summary");
  if (summary.textContent !== text) summary.textContent = text;

  if (focused !== null && focused !== undefined) {
    const again = [...listEl.querySelectorAll(".crew-test")].find((button) => button.dataset.id === focused);
    if (again) again.focus();
  }
}

$("crew-board").addEventListener("click", (event) => {
  const button = event.target.closest(".crew-test");
  if (!button) return;
  if (!setCurrent(storage, button.dataset.id)) {
    const error = $("crew-error");
    error.textContent = "Could not switch person: this browser is blocking storage (private mode does this).";
    error.hidden = false;
    return;
  }
  location.href = "index.html#u-crew";
});

// Times and "stale" go out of date while the board is open: redraw each minute,
// when the page comes back into view, and when another tab saves a run.
setInterval(render, REFRESH_MS);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") render();
});
window.addEventListener("pageshow", (event) => {
  if (event.persisted) render();
});
window.addEventListener("storage", (event) => {
  const key = event.key;
  if (key === null || key === CREW_KEY || key === PERSON_KEY ||
      key.startsWith(HISTORY_BASE) || key.startsWith(BASELINE_BASE)) render();
});

render();
