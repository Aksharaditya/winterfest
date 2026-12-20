// Crew check: several people share one phone, each with their own warm
// baseline. Pure helpers with the storage passed in (localStorage in the page,
// a plain object in tests/crew-store.test.mjs). Nothing here touches the page.
//
// Keys (the owner keeps the plain key, anyone else adds ":<id>"):
//   umbles.crew.v1      [{ id, name }]   the people added on this phone
//   umbles.person.v1    id of who is testing; "" or missing = the phone's owner
//   umbles.baseline.v1[:id], umbles.practice.v1[:id], umbles.history.v1[:id]

import { band } from "./umbles-score.js";

export const CREW_KEY = "umbles.crew.v1";
export const PERSON_KEY = "umbles.person.v1";
export const BASELINE_BASE = "umbles.baseline.v1";
export const PRACTICE_BASE = "umbles.practice.v1";
export const HISTORY_BASE = "umbles.history.v1";
export const NAME_MAX = 20;
export const STALE_MS = 30 * 60 * 1000;

// The words for each band. The cut-offs come from band() in umbles-score.js:
// this project's own display choice, not medical thresholds.
export const BAND_WORDS = {
  "much-slower": "Much slower",
  slower: "Slower",
  "no-run": "No run yet",
  "no-baseline": "No baseline yet",
  near: "Close to baseline",
};
// Who needs a look first: much slower, then slower, then untested, then close.
const RANK = { "much-slower": 0, slower: 1, "no-run": 2, "no-baseline": 3, near: 4 };

const ID_PATTERN = /^[a-z0-9-]{1,40}$/;

export function keyFor(base, id) {
  return id ? base + ":" + id : base;
}

function readJson(storage, key) {
  try {
    return JSON.parse(storage.getItem(key));
  } catch (error) {
    return null;
  }
}

// Trimmed, single spaces, no control characters.
export function cleanName(raw) {
  return String(raw === null || raw === undefined ? "" : raw)
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// A storage-safe stub of a name: "Sam O'Neil" -> "sam-o-neil". Names in other
// scripts have no Latin letters to keep, so they fall back to "p".
export function slug(name) {
  const base = cleanName(name)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 12)
    .replace(/^-+|-+$/g, "");
  return base || "p";
}

function suffix(random) {
  return Math.floor(random() * 36 ** 4).toString(36).padStart(4, "0").slice(-4);
}

export function list(storage) {
  const saved = readJson(storage, CREW_KEY);
  if (!Array.isArray(saved)) return [];
  const seen = new Set();
  const crew = [];
  for (const entry of saved) {
    if (!entry || typeof entry.id !== "string" || !ID_PATTERN.test(entry.id) || seen.has(entry.id)) continue;
    const name = cleanName(entry.name);
    if (!name) continue;
    seen.add(entry.id);
    crew.push({ id: entry.id, name });
  }
  return crew;
}

function save(storage, crew) {
  try {
    storage.setItem(CREW_KEY, JSON.stringify(crew));
    return true;
  } catch (error) {
    return false;
  }
}

// Returns { ok: true, person, crew } or { ok: false, reason } where reason is
// "empty", "too-long", "duplicate" or "storage".
export function add(storage, rawName, random = Math.random) {
  const name = cleanName(rawName);
  if (!name) return { ok: false, reason: "empty" };
  if ([...name].length > NAME_MAX) return { ok: false, reason: "too-long" };
  const crew = list(storage);
  const lower = name.toLocaleLowerCase();
  // "Me" is how the owner is shown once there is a crew, so it is taken too.
  if (lower === "me" || crew.some((person) => person.name.toLocaleLowerCase() === lower)) {
    return { ok: false, reason: "duplicate" };
  }
  const stub = slug(name);
  let id = stub + "-" + suffix(random);
  for (let tries = 0; crew.some((person) => person.id === id) && tries < 20; tries += 1) {
    id = stub + "-" + suffix(Math.random);
  }
  const person = { id, name };
  const next = [...crew, person];
  if (!save(storage, next)) return { ok: false, reason: "storage" };
  return { ok: true, person, crew: next };
}

// Who is testing now. An id that is not on the crew any more means the owner.
export function current(storage) {
  let id = "";
  try {
    id = storage.getItem(PERSON_KEY) || "";
  } catch (error) {
    return "";
  }
  return id && list(storage).some((person) => person.id === id) ? id : "";
}

export function setCurrent(storage, id) {
  try {
    if (id) storage.setItem(PERSON_KEY, id);
    else storage.removeItem(PERSON_KEY);
    return true;
  } catch (error) {
    return false;
  }
}

// Removes a person and everything stored for them: baseline, practice flag,
// history, and any other "umbles.*:<id>" key. The owner cannot be removed.
export function remove(storage, id) {
  if (!id) return { ok: false, crew: list(storage), wasCurrent: false };
  const wasCurrent = current(storage) === id;
  const crew = list(storage).filter((person) => person.id !== id);
  if (!save(storage, crew)) return { ok: false, crew: list(storage), wasCurrent: false };
  const keys = new Set([BASELINE_BASE, PRACTICE_BASE, HISTORY_BASE].map((base) => keyFor(base, id)));
  try {
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key && key.startsWith("umbles.") && key.endsWith(":" + id)) keys.add(key);
    }
  } catch (error) {
    // storage cannot be listed: the known keys are still removed
  }
  for (const key of keys) {
    try {
      storage.removeItem(key);
    } catch (error) {
      // nothing more to do
    }
  }
  if (wasCurrent) setCurrent(storage, "");
  return { ok: true, crew, wasCurrent };
}

// The saved warm baseline's time, or null. Same test as loadBaseline() in umbles.js.
export function baselineAt(storage, id) {
  const saved = readJson(storage, keyFor(BASELINE_BASE, id));
  if (!saved || !saved.tap) return null;
  const at = Date.parse(saved.at);
  return Number.isFinite(at) ? at : null;
}

// The latest run that was compared with a baseline: { at (ms), hands } or null.
// Runs with nothing to compare (before a baseline, or both hand parts skipped)
// are not a check, so they are passed over.
export function latestRun(storage, id) {
  const history = readJson(storage, keyFor(HISTORY_BASE, id));
  if (!Array.isArray(history)) return null;
  let latest = null;
  for (const entry of history) {
    if (!entry || typeof entry.hands !== "number" || !Number.isFinite(entry.hands)) continue;
    const at = Date.parse(entry.at);
    if (!Number.isFinite(at)) continue;
    if (!latest || at >= latest.at) latest = { at, hands: entry.hands };
  }
  return latest;
}

// Band for a row: much-slower, slower, near, no-run or no-baseline.
export function bandFor(hasBaseline, run) {
  if (!hasBaseline) return "no-baseline";
  if (!run) return "no-run";
  return band(run.hands);
}

export function rowFor(storage, person, now) {
  const at = baselineAt(storage, person.id);
  const run = at === null ? null : latestRun(storage, person.id);
  const age = run ? Math.max(0, now - run.at) : null;
  return {
    id: person.id,
    name: person.name,
    owner: !person.id,
    baselineAt: at,
    run,
    age,
    stale: age !== null && age > STALE_MS,
    band: bandFor(at !== null, run),
  };
}

export function compareRows(a, b) {
  return RANK[a.band] - RANK[b.band] ||
    Number(b.stale) - Number(a.stale) ||
    Number(b.owner) - Number(a.owner) ||
    a.name.localeCompare(b.name);
}

// Every person on the phone, owner included, most in need of a look first.
export function board(storage, now = Date.now()) {
  const crew = list(storage);
  const owner = { id: "", name: crew.length ? "Me" : "This phone's owner" };
  return [owner, ...crew].map((person) => rowFor(storage, person, now)).sort(compareRows);
}

// "just now", "4 min ago", "2 h ago", "3 days ago".
export function ago(ms) {
  const minutes = Math.floor(Math.max(0, ms) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return minutes + " min ago";
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + " h ago";
  const days = Math.floor(hours / 24);
  return days === 1 ? "1 day ago" : days + " days ago";
}

export function changeText(hands) {
  const rounded = Math.round(hands);
  return (rounded > 0 ? "+" : "") + rounded + "%";
}
