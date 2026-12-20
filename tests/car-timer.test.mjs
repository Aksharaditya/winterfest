// Run: node --test tests/car-timer.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  MINUTE, engineState, startTimer, pauseTimer, resumeTimer, restoreTimer, formatCountdown,
} from "../site/js/car-timer.js";

const T0 = Date.UTC(2026, 11, 21, 3, 0, 0);
const cycle = { startedAt: T0, onMinutes: 10, offMinutes: 50 };

test("engine on for the first 10 minutes", () => {
  const start = engineState({ ...cycle, now: T0 });
  assert.equal(start.phase, "on");
  assert.equal(start.msLeft, 10 * MINUTE);
  assert.equal(start.cycle, 0);
  assert.equal(start.paused, false);
  assert.equal(start.nextChangeAt, T0 + 10 * MINUTE);

  const later = engineState({ ...cycle, now: T0 + 4 * MINUTE });
  assert.equal(later.phase, "on");
  assert.equal(later.msLeft, 6 * MINUTE);
});

test("engine off for the rest of the hour", () => {
  const change = engineState({ ...cycle, now: T0 + 10 * MINUTE });
  assert.equal(change.phase, "off");
  assert.equal(change.msLeft, 50 * MINUTE);

  const late = engineState({ ...cycle, now: T0 + 59 * MINUTE + 59000 });
  assert.equal(late.phase, "off");
  assert.equal(late.msLeft, 1000);
  assert.equal(late.cycle, 0);
});

test("wraps to engine on in the second hour, and keeps counting hours", () => {
  const second = engineState({ ...cycle, now: T0 + 60 * MINUTE });
  assert.equal(second.phase, "on");
  assert.equal(second.cycle, 1);
  assert.equal(second.msLeft, 10 * MINUTE);

  // A phone asleep for 3 hours 15 minutes wakes to the right state.
  const asleep = engineState({ ...cycle, now: T0 + 195 * MINUTE });
  assert.equal(asleep.phase, "off");
  assert.equal(asleep.cycle, 3);
  assert.equal(asleep.msLeft, 45 * MINUTE);
});

test("paused: time stands still, and resume carries on from there", () => {
  let timer = startTimer(T0, 10, 50);
  timer = pauseTimer(timer, T0 + 3 * MINUTE);
  const frozen = engineState({ ...timer, now: T0 + 40 * MINUTE });
  assert.equal(frozen.paused, true);
  assert.equal(frozen.phase, "on");
  assert.equal(frozen.msLeft, 7 * MINUTE);
  assert.equal(frozen.nextChangeAt, null);
  assert.deepEqual(pauseTimer(timer, T0 + 50 * MINUTE), timer, "pausing twice changes nothing");

  timer = resumeTimer(timer, T0 + 40 * MINUTE);
  assert.equal(timer.pausedAt, null);
  const resumed = engineState({ ...timer, now: T0 + 40 * MINUTE });
  assert.equal(resumed.phase, "on");
  assert.equal(resumed.msLeft, 7 * MINUTE);
  assert.equal(engineState({ ...timer, now: T0 + 47 * MINUTE }).phase, "off");
});

test("start with the engine off gives the full off time", () => {
  const timer = startTimer(T0, 10, 50, "off");
  const state = engineState({ ...timer, now: T0 });
  assert.equal(state.phase, "off");
  assert.equal(state.msLeft, 50 * MINUTE);
  assert.equal(engineState({ ...timer, now: T0 + 50 * MINUTE }).phase, "on");
});

test("a clock set backwards never gives a negative time", () => {
  const state = engineState({ ...cycle, now: T0 - 5 * MINUTE });
  assert.equal(state.phase, "on");
  assert.equal(state.msLeft, 10 * MINUTE);
});

test("zero minutes are refused", () => {
  assert.throws(() => engineState({ startedAt: T0, now: T0, onMinutes: 0, offMinutes: 50 }), RangeError);
});

test("a saved timer is restored only if it makes sense", () => {
  const saved = { startedAt: T0, pausedAt: null, onMinutes: 10, offMinutes: 50 };
  assert.deepEqual(restoreTimer(saved, T0 + MINUTE), saved);
  assert.deepEqual(restoreTimer(JSON.parse(JSON.stringify(saved)), T0 + MINUTE), saved);
  assert.equal(restoreTimer(null, T0), null);
  assert.equal(restoreTimer({ ...saved, startedAt: "soon" }, T0), null);
  assert.equal(restoreTimer({ ...saved, onMinutes: 0 }, T0), null);
  assert.equal(restoreTimer({ ...saved, pausedAt: "x" }, T0), null);
  assert.equal(restoreTimer(saved, T0 + 73 * 60 * MINUTE), null, "days-old cycles are dropped");
});

test("the countdown reads minutes and seconds, rounded up", () => {
  assert.equal(formatCountdown(10 * MINUTE), "10:00");
  assert.equal(formatCountdown(599001), "10:00");
  assert.equal(formatCountdown(599000), "9:59");
  assert.equal(formatCountdown(1), "0:01");
  assert.equal(formatCountdown(0), "0:00");
  assert.equal(formatCountdown(-5), "0:00");
});

// The page and its data must agree with the quoted source.
const root = new URL("../site/", import.meta.url);
const car = JSON.parse(readFileSync(new URL("data/car.json", root), "utf8"));
const html = readFileSync(new URL("car.html", root), "utf8");
const script = readFileSync(new URL("js/car.js", root), "utf8");

test("the timer's minutes come from the quoted sentence and fill the hour", () => {
  const { on_minutes: on, off_minutes: off, sentence, source } = car.timer;
  assert.ok(sentence.includes(on + " minutes each hour"), sentence);
  assert.equal(on + off, 60);
  assert.ok(car.sources[source], "the timer's source is listed");
  const steps = car.groups.flatMap((group) => group.steps);
  assert.ok(steps.some((step) => step.timer && step.text === sentence), "the sentence is one of the steps");
  assert.match(script, new RegExp("FALLBACK_ON_MINUTES = " + on + ";"));
  assert.match(script, new RegExp("FALLBACK_OFF_MINUTES = " + off + ";"));
  assert.ok(script.includes(sentence), "the fallback constant quotes the sentence");
});

test("every quote has a checked source, and the page's built-in reminder matches the data", () => {
  for (const source of Object.values(car.sources)) {
    assert.ok(["script", "agent"].includes(source.checked), source.url);
    assert.match(source.checked_on, /^\d{4}-\d{2}-\d{2}$/);
  }
  for (const group of car.groups) assert.ok(car.sources[group.source], group.heading);
  for (const quote of car.also) assert.ok(car.sources[quote.source], quote.text);
  const steps = new Map(car.groups.flatMap((group) => group.steps).map((step) => [step.id, step.text]));
  for (const id of car.engine_on_reminder) {
    assert.ok(steps.has(id), id);
    assert.ok(html.includes("&ldquo;" + steps.get(id) + "&rdquo;"), "car.html shows: " + steps.get(id));
  }
  assert.ok(html.includes(car.timer.sentence));
});
