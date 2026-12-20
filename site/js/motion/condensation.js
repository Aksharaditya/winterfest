// Condensation on cold glass, for the website's title screen and the app's
// start screen. No added light: the photo behind is blurred at the edges, as
// through fogged glass, tiny water beads sit along the edges, and now and
// then one drop runs down and leaves a clear trail behind it.
//
// Cost: the beads are painted once into one canvas. The blur is static. A
// running drop is two small elements moving by transform and opacity, a few
// seconds every six to eleven seconds, and only while the screen is in view
// and the tab is visible. Under reduced motion nothing runs: the glass is
// still and complete.

import { motionAllowed, makeRandom } from "./env.js";

const DPR_CAP = 2;

function readColour(name, fallback) {
  const raw = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(raw);
  if (!hex) return fallback;
  const n = parseInt(hex[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const rgba = (c, a) => `rgb(${c[0]} ${c[1]} ${c[2]} / ${a.toFixed(3)})`;

// Beads gather near the edges, most of all along the bottom, where water runs to.
function paintBeads(canvas, w, h) {
  const dpr = Math.min(DPR_CAP, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const ice = readColour("--ice", [145, 201, 223]);
  const ink = readColour("--ink", [238, 245, 248]);
  const bg = readColour("--bg", [7, 26, 36]);
  const random = makeRandom(5);
  const band = Math.min(w, h) * 0.3;
  const count = Math.round((w + h) * 0.55);
  let placed = 0;
  for (let tries = 0; placed < count && tries < count * 12; tries += 1) {
    const x = random() * w;
    const y = random() * h;
    const edge = Math.min(x, w - x, y * 1.4, (h - y) * 0.7); // bottom counts as nearer
    const near = 1 - edge / band;
    if (near <= 0 || random() > near * near) continue;
    const r = 0.8 + random() * random() * 3.6 * (0.5 + near);
    // A soft shadow under the bead, the bead itself, a thin bright rim at top left.
    ctx.fillStyle = rgba(bg, 0.35);
    ctx.beginPath();
    ctx.arc(x + r * 0.25, y + r * 0.35, r, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
    g.addColorStop(0, rgba(ice, 0.06));
    g.addColorStop(1, rgba(ice, 0.22 + 0.12 * near));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (r > 1.6) {
      ctx.strokeStyle = rgba(ink, 0.28);
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.72, Math.PI * 1.05, Math.PI * 1.45);
      ctx.stroke();
    }
    placed += 1;
  }
}

// One drop runs down from near an edge, stalling once on the way, and leaves
// a clear trail that fades slowly. Transform and opacity only.
function runDrop(layer, w, h, random) {
  const side = random() < 0.5 ? random() * 0.16 : 0.84 + random() * 0.16;
  const x = Math.round(side * w);
  const y = Math.round(h * (0.08 + random() * 0.35));
  const fall = Math.round(Math.min(h - y - 12, 120 + random() * 160));
  if (fall < 40) return;
  const run = document.createElement("div");
  run.className = "motion-drop";
  run.style.left = x + "px";
  run.style.top = y + "px";
  const trail = document.createElement("span");
  trail.className = "motion-drop__trail";
  trail.style.height = fall + "px";
  const bead = document.createElement("span");
  bead.className = "motion-drop__bead";
  run.append(trail, bead);
  layer.append(run);

  const duration = 2600 + random() * 1600;
  const stall = 0.25 + random() * 0.2; // where it hesitates
  const at = (share) => Math.round(fall * share);
  const timing = { duration, easing: "cubic-bezier(0.5, 0, 0.75, 0)", fill: "forwards" };
  bead.animate([
    { transform: "translateY(0)", offset: 0 },
    { transform: `translateY(${at(0.12)}px)`, offset: stall },
    { transform: `translateY(${at(0.16)}px)`, offset: stall + 0.15 },
    { transform: `translateY(${fall}px)`, offset: 1 },
  ], timing);
  trail.animate([
    { transform: "scaleY(0)", offset: 0 },
    { transform: "scaleY(0.12)", offset: stall },
    { transform: "scaleY(0.16)", offset: stall + 0.15 },
    { transform: "scaleY(1)", offset: 1 },
  ], timing);
  // The bead slips out of sight at the end; the trail fogs over again slowly.
  bead.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: duration - 200, fill: "forwards" });
  trail.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 5000, delay: duration, easing: "ease-in", fill: "forwards" });
  window.setTimeout(() => run.remove(), duration + 5300);
}

// Put condensation on `host`. `fixed` covers the screen (app start screen);
// otherwise it fills the host (the website's title section).
export function condensation(host, { fixed = false, before = null } = {}) {
  const layer = document.createElement("div");
  layer.className = "motion-glass" + (fixed ? " motion-glass--screen" : "");
  layer.setAttribute("aria-hidden", "true");
  const fog = document.createElement("div");
  fog.className = "motion-glass__fog";
  const beads = document.createElement("canvas");
  beads.className = "motion-glass__beads";
  layer.append(fog, beads);
  if (before) before.after(layer);
  else host.append(layer);

  const size = () => (fixed
    ? [document.documentElement.clientWidth, window.innerHeight]
    : [host.clientWidth, host.clientHeight]);
  let [w, h] = size();
  paintBeads(beads, w, h);
  let timer = 0;
  window.addEventListener("resize", () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      [w, h] = size();
      paintBeads(beads, w, h);
    }, 200);
  });

  // Drops run only while this glass is on screen and the tab is visible.
  const random = makeRandom(9);
  let inView = true;
  let next = 0;
  const schedule = (delay) => {
    window.clearTimeout(next);
    next = window.setTimeout(() => {
      if (inView && !document.hidden && !layer.hidden && motionAllowed()) runDrop(layer, w, h, random);
      schedule(6000 + random() * 5000);
    }, delay);
  };
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      for (const entry of entries) inView = entry.isIntersecting;
    }).observe(fixed ? host : layer);
  }
  schedule(2200);
  layer.classList.add("is-on");
  return layer;
}

// The app's start screen: the glass covers the screen while the start screen
// shows, and fades away when the test begins.
export function initStartCondensation() {
  const start = document.getElementById("u-start");
  if (!start) return;
  const layer = condensation(document.body, { fixed: true });
  let leaveTimer = 0;
  const show = () => {
    window.clearTimeout(leaveTimer);
    layer.classList.remove("is-leaving");
    layer.hidden = false;
  };
  const leave = () => {
    if (layer.hidden) return;
    layer.classList.add("is-leaving");
    leaveTimer = window.setTimeout(() => {
      layer.classList.remove("is-leaving");
      layer.hidden = true;
    }, 320);
  };
  document.addEventListener("umbles:phase", (event) => {
    if ((event.detail || {}).phase === "start") show();
    else leave();
  });
  layer.hidden = start.hidden;
}
