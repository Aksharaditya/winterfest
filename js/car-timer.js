// The engine timer's arithmetic, kept apart from the page so it can be tested.
// No DOM, no clock of its own: every function is handed "now" (Date.now()).
//
// A cycle is `onMinutes` with the engine on, then `offMinutes` with it off,
// repeating. Time is always worked out from the saved start time, never by
// counting ticks, so it stays right after the phone sleeps or the tab is hidden.

export const MINUTE = 60 * 1000;

// A saved timer is { startedAt, pausedAt, onMinutes, offMinutes }.
// pausedAt is null while it runs.
export function engineState({ startedAt, now, onMinutes, offMinutes, pausedAt = null }) {
  const onMs = onMinutes * MINUTE;
  const offMs = offMinutes * MINUTE;
  if (!(onMs > 0) || !(offMs > 0)) throw new RangeError("on and off minutes must be more than zero");
  const cycleMs = onMs + offMs;
  const paused = pausedAt !== null && pausedAt !== undefined;
  const at = paused ? pausedAt : now;
  // A clock set backwards must not give a negative time.
  const elapsed = Math.max(0, at - startedAt);
  const cycle = Math.floor(elapsed / cycleMs);
  const into = elapsed - cycle * cycleMs;
  const on = into < onMs;
  const msLeft = on ? onMs - into : cycleMs - into;
  return {
    phase: on ? "on" : "off",
    msLeft,
    cycle, // 0 in the first hour, 1 in the second, and so on
    paused,
    nextChangeAt: paused ? null : now + msLeft,
  };
}

// A new timer that starts with the engine on, or (phase "off") with the
// engine off for the full off time, as if the on part had just ended.
export function startTimer(now, onMinutes, offMinutes, phase = "on") {
  const startedAt = phase === "off" ? now - onMinutes * MINUTE : now;
  return { startedAt, pausedAt: null, onMinutes, offMinutes };
}

export function pauseTimer(timer, now) {
  if (timer.pausedAt !== null && timer.pausedAt !== undefined) return timer;
  return { ...timer, pausedAt: now };
}

// Resuming moves the start time on by the length of the pause, so the
// countdown carries on from where it stopped.
export function resumeTimer(timer, now) {
  if (timer.pausedAt === null || timer.pausedAt === undefined) return timer;
  return { ...timer, startedAt: timer.startedAt + Math.max(0, now - timer.pausedAt), pausedAt: null };
}

// A saved timer read back from storage, or null if it is unusable.
// Cycles older than `maxAgeMs` are dropped (this project's choice, so a
// timer left running days ago does not greet the next visit).
export function restoreTimer(value, now, maxAgeMs = 72 * 60 * MINUTE) {
  if (!value || typeof value !== "object") return null;
  const { startedAt, pausedAt = null, onMinutes, offMinutes } = value;
  const numbers = [startedAt, onMinutes, offMinutes];
  if (!numbers.every((n) => typeof n === "number" && Number.isFinite(n))) return null;
  if (onMinutes <= 0 || offMinutes <= 0) return null;
  if (pausedAt !== null && !(typeof pausedAt === "number" && Number.isFinite(pausedAt))) return null;
  if (now - startedAt > maxAgeMs) return null;
  return { startedAt, pausedAt, onMinutes, offMinutes };
}

// 599000 ms -> "9:59". Rounds up, so the display reads 10:00 at the start
// and only shows 0:00 at the moment of change.
export function formatCountdown(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return minutes + ":" + String(rest).padStart(2, "0");
}
