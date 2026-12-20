// Run: node --test tests/crew-store.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  CREW_KEY, PERSON_KEY, STALE_MS, slug, cleanName, list, add, remove, current, setCurrent,
  baselineAt, latestRun, bandFor, board, ago, changeText,
} from "../site/js/crew-store.js";

// A stand-in for localStorage: string values, key() and length like the real one.
function fakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    get length() { return data.size; },
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: (key) => { data.delete(key); },
    dump: () => Object.fromEntries(data),
  };
}

function blockedStorage() {
  return {
    length: 0,
    key: () => null,
    getItem: () => { throw new Error("blocked"); },
    setItem: () => { throw new Error("blocked"); },
    removeItem: () => { throw new Error("blocked"); },
  };
}

const fixed = () => 0.5;
const NOW = Date.parse("2026-12-21T06:00:00Z");
const minutesAgo = (m) => new Date(NOW - m * 60000).toISOString();

test("names are trimmed and slugs are safe for storage keys", () => {
  assert.equal(cleanName("  Sam   O'Neil \n"), "Sam O'Neil");
  assert.equal(slug("Sam O'Neil"), "sam-o-neil");
  assert.equal(slug("Zoë"), "zoe");
  assert.equal(slug("Plow 7"), "plow-7");
  assert.equal(slug("अक्षर"), "p");
  assert.match(slug("A really very long call sign"), /^[a-z0-9-]{1,12}$/);
  assert.ok(!slug("abcdefghijk mno").endsWith("-"));
});

test("add trims, makes a slug id with a short suffix, and saves the list", () => {
  const storage = fakeStorage();
  const result = add(storage, "  Priya  ", fixed);
  assert.equal(result.ok, true);
  assert.equal(result.person.name, "Priya");
  assert.match(result.person.id, /^priya-[a-z0-9]{4}$/);
  assert.deepEqual(list(storage), [result.person]);
  assert.deepEqual(JSON.parse(storage.getItem(CREW_KEY)), [result.person]);
});

test("add rejects empty, too long and duplicate names, and blocked storage", () => {
  const storage = fakeStorage();
  assert.deepEqual(add(storage, "   "), { ok: false, reason: "empty" });
  assert.deepEqual(add(storage, "x".repeat(21)), { ok: false, reason: "too-long" });
  assert.equal(add(storage, "x".repeat(20)).ok, true);
  assert.equal(add(storage, "Sam").ok, true);
  assert.deepEqual(add(storage, " sam "), { ok: false, reason: "duplicate" });
  assert.deepEqual(add(storage, "Me"), { ok: false, reason: "duplicate" });
  assert.equal(list(storage).length, 2);
  assert.deepEqual(add(blockedStorage(), "Sam"), { ok: false, reason: "storage" });
});

test("two people with the same slug get different ids", () => {
  const storage = fakeStorage();
  const a = add(storage, "Sam!", fixed).person;
  const b = add(storage, "Sam?", fixed).person;
  assert.notEqual(a.id, b.id);
});

test("a broken or tampered crew list is read safely", () => {
  assert.deepEqual(list(fakeStorage({ [CREW_KEY]: "not json" })), []);
  assert.deepEqual(list(fakeStorage({ [CREW_KEY]: "{}" })), []);
  const messy = [{ id: "sam-ab12", name: "Sam" }, { id: "sam-ab12", name: "Again" }, { id: "BAD:id", name: "X" },
    { id: "ok-1", name: "  " }, null, { id: "jo-0001", name: "Jo" }];
  assert.deepEqual(list(fakeStorage({ [CREW_KEY]: JSON.stringify(messy) })),
    [{ id: "sam-ab12", name: "Sam" }, { id: "jo-0001", name: "Jo" }]);
  assert.deepEqual(list(blockedStorage()), []);
});

test("current falls back to the owner for a missing or removed person", () => {
  const storage = fakeStorage();
  assert.equal(current(storage), "");
  const sam = add(storage, "Sam", fixed).person;
  assert.equal(setCurrent(storage, sam.id), true);
  assert.equal(current(storage), sam.id);
  storage.setItem(PERSON_KEY, "gone-0000");
  assert.equal(current(storage), "");
  setCurrent(storage, "");
  assert.equal(storage.getItem(PERSON_KEY), null);
  assert.equal(current(blockedStorage()), "");
  assert.equal(setCurrent(blockedStorage(), "x"), false);
});

test("remove deletes the person and every key stored for them, and nobody else's", () => {
  const storage = fakeStorage();
  const sam = add(storage, "Sam", fixed).person;
  const jo = add(storage, "Jo", () => 0.25).person;
  for (const id of [sam.id, jo.id]) {
    storage.setItem("umbles.baseline.v1:" + id, JSON.stringify({ tap: 6, at: minutesAgo(90) }));
    storage.setItem("umbles.practice.v1:" + id, "1");
    storage.setItem("umbles.history.v1:" + id, "[]");
  }
  storage.setItem("umbles.tools.v1:" + sam.id, "x"); // a key another feature might add
  storage.setItem("umbles.baseline.v1", JSON.stringify({ tap: 7, at: minutesAgo(90) }));
  setCurrent(storage, sam.id);

  const result = remove(storage, sam.id);
  assert.equal(result.ok, true);
  assert.equal(result.wasCurrent, true);
  assert.deepEqual(list(storage), [jo]);
  assert.equal(current(storage), "");
  const left = Object.keys(storage.dump());
  assert.ok(!left.some((key) => key.endsWith(":" + sam.id)), left.join(", "));
  assert.ok(left.includes("umbles.baseline.v1:" + jo.id));
  assert.ok(left.includes("umbles.history.v1:" + jo.id));
  assert.ok(left.includes("umbles.baseline.v1"));
  assert.equal(remove(storage, "").ok, false); // the owner is never removed
});

test("latest run skips runs with nothing to compare and bad dates", () => {
  const storage = fakeStorage({
    "umbles.history.v1": JSON.stringify([
      { at: minutesAgo(50), hands: -12 },
      { at: minutesAgo(40), hands: -30 },
      { at: minutesAgo(20), hands: null },
      { at: "not a date", hands: 4 },
      { at: minutesAgo(30), hands: -2 },
    ]),
  });
  assert.deepEqual(latestRun(storage, ""), { at: NOW - 30 * 60000, hands: -2 });
  assert.equal(latestRun(fakeStorage(), "x"), null);
  assert.equal(latestRun(fakeStorage({ "umbles.history.v1": "{}" }), ""), null);
});

test("a baseline counts only with a tap score and a date", () => {
  assert.equal(baselineAt(fakeStorage({ "umbles.baseline.v1": JSON.stringify({ tap: 6, at: minutesAgo(5) }) }), ""),
    NOW - 5 * 60000);
  assert.equal(baselineAt(fakeStorage({ "umbles.baseline.v1": JSON.stringify({ tap: null, at: minutesAgo(5) }) }), ""), null);
  assert.equal(baselineAt(fakeStorage({ "umbles.baseline.v1:sam-ab12": "oops" }), "sam-ab12"), null);
});

test("bands follow the project's cut-offs", () => {
  assert.equal(bandFor(false, { hands: -40 }), "no-baseline");
  assert.equal(bandFor(true, null), "no-run");
  assert.equal(bandFor(true, { hands: -9.9 }), "near");
  assert.equal(bandFor(true, { hands: -10 }), "slower");
  assert.equal(bandFor(true, { hands: -24.9 }), "slower");
  assert.equal(bandFor(true, { hands: -25 }), "much-slower");
  assert.equal(bandFor(true, { hands: 15 }), "near");
});

test("the board puts much slower, then slower, then untested on top, and marks stale runs", () => {
  const storage = fakeStorage();
  const people = {};
  for (const [name, r] of [["Ana", 0.1], ["Ben", 0.2], ["Cal", 0.3], ["Dee", 0.4], ["Eve", 0.6]]) {
    people[name] = add(storage, name, () => r).person.id;
  }
  const base = (id) => JSON.stringify({ tap: 6, at: minutesAgo(120) });
  const runs = (id, entries) => storage.setItem("umbles.history.v1:" + id, JSON.stringify(entries));
  // Owner: close to baseline, fresh.
  storage.setItem("umbles.baseline.v1", base());
  storage.setItem("umbles.history.v1", JSON.stringify([{ at: minutesAgo(5), hands: -3 }]));
  // Ana: no baseline. Ben: baseline, no run. Cal: slower. Dee: much slower, stale. Eve: close, stale.
  storage.setItem("umbles.baseline.v1:" + people.Ben, base());
  storage.setItem("umbles.baseline.v1:" + people.Cal, base());
  runs(people.Cal, [{ at: minutesAgo(10), hands: -15 }]);
  storage.setItem("umbles.baseline.v1:" + people.Dee, base());
  runs(people.Dee, [{ at: minutesAgo(45), hands: -31 }]);
  storage.setItem("umbles.baseline.v1:" + people.Eve, base());
  runs(people.Eve, [{ at: minutesAgo(31), hands: 2 }]);
  // A history without a baseline (practice runs) still means "no baseline yet".
  runs(people.Ana, [{ at: minutesAgo(3), hands: null }]);

  const rows = board(storage, NOW);
  assert.deepEqual(rows.map((row) => row.name), ["Dee", "Cal", "Ben", "Ana", "Eve", "Me"]);
  assert.deepEqual(rows.map((row) => row.band), ["much-slower", "slower", "no-run", "no-baseline", "near", "near"]);
  assert.deepEqual(rows.map((row) => row.stale), [true, false, false, false, true, false]);
  assert.equal(rows.find((row) => row.owner).id, "");
  assert.equal(rows[0].age, 45 * 60000);
});

test("the owner is 'This phone's owner' alone and 'Me' with a crew", () => {
  const storage = fakeStorage();
  assert.deepEqual(board(storage, NOW).map((row) => [row.name, row.band]), [["This phone's owner", "no-baseline"]]);
  add(storage, "Sam", fixed);
  assert.deepEqual(board(storage, NOW).map((row) => row.name), ["Me", "Sam"]);
});

test("a run exactly 30 minutes old is not stale yet, and future times are not stale", () => {
  const storage = fakeStorage({
    "umbles.baseline.v1": JSON.stringify({ tap: 6, at: minutesAgo(60) }),
    "umbles.history.v1": JSON.stringify([{ at: new Date(NOW - STALE_MS).toISOString(), hands: -1 }]),
  });
  assert.equal(board(storage, NOW)[0].stale, false);
  assert.equal(board(storage, NOW + 1)[0].stale, true);
  assert.equal(board(storage, NOW - 60 * 60000)[0].stale, false); // clock went back
});

test("ago and change text read plainly", () => {
  assert.equal(ago(20 * 1000), "just now");
  assert.equal(ago(-5000), "just now");
  assert.equal(ago(14 * 60000), "14 min ago");
  assert.equal(ago(2 * 3600000 + 5 * 60000), "2 h ago");
  assert.equal(ago(26 * 3600000), "1 day ago");
  assert.equal(ago(80 * 3600000), "3 days ago");
  assert.equal(changeText(-31.4), "-31%");
  assert.equal(changeText(2.6), "+3%");
  assert.equal(changeText(-0.4), "0%");
});
