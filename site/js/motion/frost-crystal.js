// An ice crystal that grows branch by branch, the way frost forms: a small
// hexagon, then six stems, then side branches from the middle outwards.
//
// - On the countdown it grows inside the dial in the three seconds.
// - On the cold-hand timer it grows over the whole three minutes, so the
//   crystal is a second clock: complete when the time is up. It updates once
//   a second (stepped), so a three-minute timer costs almost nothing.
// - On record.html it is the loading mark beside "Loading the record…".
//
// Strokes are drawn on with pathLength="1" (no measuring). At rest every
// stroke is fully drawn, and the animations only hold the undrawn look while
// they run, so the crystal always ends complete. Under reduced motion each
// tier simply fades in (opacity) at the time it would have finished growing.

import { motionAllowed } from "./env.js";

const NS = "http://www.w3.org/2000/svg";
// When each tier grows, as shares of the whole time: [start, end].
const TIERS = [
  [0, 0.08], // the hexagon at the heart
  [0.05, 0.45], // six stems
  [0.35, 0.65], // inner branches
  [0.55, 0.85], // middle branches
  [0.75, 1], // outer branches
];
const BRANCHES = [
  { at: 26, length: 18, tier: 2 },
  { at: 46, length: 15, tier: 3 },
  { at: 64, length: 10, tier: 4 },
];
const DRAW_EASE = "cubic-bezier(0.65, 0, 0.35, 1)";

function stroke(d, tier) {
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", d);
  path.setAttribute("pathLength", "1");
  path.dataset.tier = String(tier);
  return path;
}

export function buildCrystal(className) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "-100 -100 200 200");
  svg.setAttribute("class", "motion-crystal " + (className || ""));
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const hex = [];
  for (let k = 0; k < 6; k += 1) {
    const a = (k * Math.PI) / 3 - Math.PI / 2;
    hex.push((k ? "L" : "M") + (Math.cos(a) * 7).toFixed(2) + " " + (Math.sin(a) * 7).toFixed(2));
  }
  svg.append(stroke(hex.join(" ") + " Z", 0));
  for (let k = 0; k < 6; k += 1) {
    const arm = document.createElementNS(NS, "g");
    arm.setAttribute("transform", `rotate(${k * 60})`);
    arm.append(stroke("M0 -7 V -82", 1));
    for (const b of BRANCHES) {
      const dx = (b.length * Math.sin(Math.PI / 3)).toFixed(2);
      const dy = (b.length * Math.cos(Math.PI / 3)).toFixed(2);
      arm.append(stroke(`M0 ${-b.at} l ${-dx} ${-dy}`, b.tier));
      arm.append(stroke(`M0 ${-b.at} l ${dx} ${-dy}`, b.tier));
    }
    svg.append(arm);
  }
  return svg;
}

// Grow `svg` over `totalMs`, of which `elapsedMs` have already passed.
// `stepped` updates once a second instead of every frame (long timers).
export function growCrystal(svg, totalMs, { elapsedMs = 0, stepped = false } = {}) {
  stopCrystal(svg);
  if (!svg || !totalMs) return;
  const gentle = !motionAllowed();
  for (const path of svg.querySelectorAll("path")) {
    if (typeof path.animate !== "function") return;
    const [start, end] = TIERS[Number(path.dataset.tier) || 0];
    let animation;
    if (gentle) {
      const delay = end * totalMs - elapsedMs;
      if (delay <= 0) continue;
      animation = path.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay, fill: "backwards" });
    } else {
      const duration = (end - start) * totalMs;
      const delay = start * totalMs - elapsedMs;
      if (delay + duration <= 0) continue;
      const easing = stepped ? `steps(${Math.max(1, Math.round(duration / 1000))}, end)` : DRAW_EASE;
      animation = path.animate(
        [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
        { duration, delay, easing, fill: "backwards" },
      );
    }
    // Always complete on time, even with no frames.
    const total = (animation.effect.getTiming().delay || 0) + (animation.effect.getTiming().duration || 0);
    window.setTimeout(() => finishOne(animation), Math.max(0, total) + 250);
  }
}

function finishOne(animation) {
  try {
    if (animation.playState !== "finished" && animation.playState !== "idle") animation.finish();
  } catch (error) {
    // gone
  }
}

export function stopCrystal(svg, { complete = false } = {}) {
  if (!svg || typeof svg.getAnimations !== "function") return;
  for (const animation of svg.getAnimations({ subtree: true })) {
    if (complete) finishOne(animation);
    else animation.cancel();
  }
}

// The Umbles Test: a crystal inside the dial on the countdown and chill screens.
export function initTestCrystal() {
  const body = document.querySelector("#u-ring .motion-ring__body");
  if (!body) return;
  const crystal = buildCrystal("motion-crystal--dial");
  body.append(crystal);

  document.addEventListener("umbles:phase", (event) => {
    const detail = event.detail || {};
    if (detail.phase === "countdown" || detail.phase === "chill") {
      const elapsedMs = Math.max(0, performance.now() - (detail.startedAt || performance.now()));
      growCrystal(crystal, detail.durationMs || 0, { elapsedMs, stepped: detail.durationMs >= 20000 });
    } else {
      stopCrystal(crystal);
    }
  });
  // The chill timer is over: the crystal is complete.
  document.addEventListener("umbles:cue", (event) => {
    if ((event.detail || {}).phase === "chill") stopCrystal(crystal, { complete: true });
  });
}

// record.html: a small crystal grows beside the loading line. app.js replaces
// the line's text when the record arrives, which removes the crystal with it.
export function initLoadingCrystal() {
  const status = document.getElementById("status");
  if (!status || !/load/i.test(status.textContent)) return;
  const crystal = buildCrystal("motion-crystal--loading");
  status.prepend(crystal);
  growCrystal(crystal, 1400);
}
