// Frost on the glass, on the Umbles Test result screen.
//
// How far the frost reaches in from the screen edges follows how much the
// hands score fell against the warm baseline: none at the baseline or better,
// full at 25% slower or worse. No baseline yet means no frost: it only ever
// shows a measured change, never a guess.
//
// Cost: the frost is painted once into one canvas when the result arrives.
// After that only the canvas's transform and opacity change (it creeps in from
// slightly outside the screen), so the browser does no painting per frame.
// It never takes a tap (pointer-events: none) and is aria-hidden: the result
// text already says the numbers. Under reduced motion it fades in, no creep.

import { motionAllowed, makeRandom } from "./env.js";

const FULL_AT = 25; // percent slower that gives full frost
const DPR_CAP = 1.5;
const GROW_MS = 7000; // how long frost takes to form where it grows

let canvas = null;
let hideTimer = 0;

function readColour(name, fallback) {
  const raw = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(raw);
  if (!hex) return fallback;
  const n = parseInt(hex[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// The frost is built as a list of short strokes, each with the time it
// forms (its distance from where its fern started). The result screen draws
// them all at once; the start screen draws them in order, so the frost grows.
const STEP = 6; // longest stroke, in px: long stems are cut up so growth is smooth

function colour(rgb, alpha) {
  return `rgb(${rgb[0]} ${rgb[1]} ${rgb[2]} / ${alpha.toFixed(3)})`;
}

// One frost fern: a stem that splits at 60 degrees, like ice crystals do,
// with each side branch shorter than the last. `fade(x, y)` is 1 at the
// screen edge and 0 at the inner end of the frost band; nothing grows past it.
function fern(out, random, fade, x, y, angle, length, depth, alpha, rgb, t0) {
  if (length < 3 || depth < 0) return;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const width = Math.max(0.5, depth * 0.3 + 0.5);
  const pieces = Math.max(1, Math.ceil(length / STEP));
  for (let i = 0; i < pieces; i += 1) {
    const d0 = (i / pieces) * length;
    const d1 = ((i + 1) / pieces) * length;
    const strength = fade(x + cos * (d0 + d1) / 2, y + sin * (d0 + d1) / 2);
    if (strength <= 0) break;
    out.push({
      x1: x + cos * d0, y1: y + sin * d0, x2: x + cos * d1, y2: y + sin * d1,
      style: colour(rgb, alpha * strength), width, t: t0 + d0,
    });
  }
  if (depth === 0) return;
  const splits = 2 + Math.floor(random() * 2);
  for (let i = 1; i <= splits; i += 1) {
    const at = (i / (splits + 1)) * (0.75 + random() * 0.2);
    const bx = x + cos * length * at;
    const by = y + sin * length * at;
    const side = (1 - at) * length * (0.45 + random() * 0.2);
    const tilt = Math.PI / 3 + (random() - 0.5) * 0.2;
    const t = t0 + length * at;
    fern(out, random, fade, bx, by, angle - tilt, side, depth - 1, alpha * 0.85, rgb, t);
    fern(out, random, fade, bx, by, angle + tilt, side * (0.7 + random() * 0.3), depth - 1, alpha * 0.85, rgb, t);
  }
}

// A small six-armed crystal resting in the frost band, as six strokes.
function star(out, x, y, r, alpha, rgb, t) {
  for (let k = 0; k < 6; k += 1) {
    const a = (k * Math.PI) / 3;
    out.push({ x1: x, y1: y, x2: x + Math.cos(a) * r, y2: y + Math.sin(a) * r, style: colour(rgb, alpha), width: 0.8, t });
  }
}

// All the strokes for a screen of w by h px. `level` 0..1 is how frozen;
// `scale` makes the band deeper (the start screen, where it sits behind text).
function buildFrost(w, h, level, scale = 1, stars = true, strength = 1) {
  const ice = readColour("--ice", [145, 201, 223]);
  const ink = readColour("--ink", [238, 245, 248]);
  const random = makeRandom(31);
  const reach = Math.min(Math.min(w, h) * (0.07 + 0.15 * level), 120) * scale; // how far in the frost gets
  const fade = (x, y) => Math.max(0, 1 - Math.min(x, y, w - x, h - y) / reach);
  const out = [];

  // Ferns grow in from points along every edge; more of them, and longer,
  // the more frozen.
  const spacing = 60 - 22 * level;
  const edges = [
    { len: w, at: (s) => [s, 0], inward: Math.PI / 2 },
    { len: w, at: (s) => [s, h], inward: -Math.PI / 2 },
    { len: h, at: (s) => [0, s], inward: 0 },
    { len: h, at: (s) => [w, s], inward: Math.PI },
  ];
  for (const edge of edges) {
    for (let s = random() * spacing; s < edge.len; s += spacing * (0.6 + random() * 0.8)) {
      const [x, y] = edge.at(s);
      const length = reach * (0.35 + random() * 0.45);
      const angle = edge.inward + (random() - 0.5) * 0.9;
      const rgb = random() < 0.3 ? ink : ice;
      fern(out, random, fade, x, y, angle, length, 2, Math.min(0.9, (0.2 + 0.25 * level) * strength), rgb, random() * reach * 0.3);
    }
  }
  // The corners freeze first and furthest.
  const corners = [[0, 0, Math.PI / 4], [w, 0, (3 * Math.PI) / 4], [0, h, -Math.PI / 4], [w, h, (-3 * Math.PI) / 4]];
  for (const [x, y, angle] of corners) {
    for (let k = -1; k <= 1; k += 1) {
      fern(out, random, fade, x, y, angle + k * 0.45, reach * (1.1 + random() * 0.3), 3, Math.min(0.95, (0.24 + 0.3 * level) * strength), strength > 1 ? ink : ice, 0);
    }
  }
  // A few loose crystals in the band.
  const count = stars ? Math.round(4 + 12 * level) : 0;
  for (let i = 0; i < count; i += 1) {
    const edge = edges[Math.floor(random() * 4)];
    const [ex, ey] = edge.at(random() * edge.len);
    const depth = random() * reach * 0.7;
    const x = ex + Math.cos(edge.inward) * depth;
    const y = ey + Math.sin(edge.inward) * depth;
    star(out, x, y, 2 + random() * 3, (0.2 + 0.3 * level) * fade(x, y), ink, depth * 1.2);
  }
  out.sort((p, q) => p.t - q.t);
  return { strokes: out, reach, ice, level };
}

function drawStrokes(ctx, strokes, from, to) {
  for (let i = from; i < to; i += 1) {
    const s = strokes[i];
    ctx.strokeStyle = s.style;
    ctx.lineWidth = s.width;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
}

// Size the canvas to the screen and draw the cold haze along each edge,
// thickest at the corners where the edges meet. Returns the context.
function prepare(target, frost, w, h, hazeAlpha) {
  const dpr = Math.min(DPR_CAP, window.devicePixelRatio || 1);
  target.width = Math.round(w * dpr);
  target.height = Math.round(h * dpr);
  const ctx = target.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.lineCap = "round";
  const { reach, ice } = frost;
  const haze = (x0, y0, x1, y1) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, colour(ice, hazeAlpha));
    g.addColorStop(1, colour(ice, 0));
    return g;
  };
  ctx.fillStyle = haze(0, 0, reach, 0);
  ctx.fillRect(0, 0, reach, h);
  ctx.fillStyle = haze(w, 0, w - reach, 0);
  ctx.fillRect(w - reach, 0, reach, h);
  ctx.fillStyle = haze(0, 0, 0, reach);
  ctx.fillRect(0, 0, w, reach);
  ctx.fillStyle = haze(0, h, 0, h - reach);
  ctx.fillRect(0, h - reach, w, reach);
  return ctx;
}

function screenSize() {
  return [document.documentElement.clientWidth, window.innerHeight];
}

function paint(level) {
  const [w, h] = screenSize();
  const frost = buildFrost(w, h, level);
  const ctx = prepare(canvas, frost, w, h, 0.14 * level);
  drawStrokes(ctx, frost.strokes, 0, frost.strokes.length);
}

function hide() {
  if (!canvas || !canvas.classList.contains("is-on")) return;
  window.clearTimeout(hideTimer);
  canvas.classList.remove("is-on");
  canvas.classList.add("is-leaving");
  hideTimer = window.setTimeout(() => {
    canvas.classList.remove("is-leaving");
    canvas.hidden = true;
  }, 320);
}

function show(level) {
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.className = "motion-frost";
    canvas.setAttribute("aria-hidden", "true");
    canvas.hidden = true;
    document.body.append(canvas);
  }
  window.clearTimeout(hideTimer);
  canvas.classList.remove("is-on", "is-leaving", "is-still");
  canvas.hidden = false;
  paint(level);
  canvas.style.setProperty("--motion-frost-level", level.toFixed(3));
  if (!motionAllowed()) canvas.classList.add("is-still");
  // Restart the creep: drop the class, let the browser see it gone, add it back.
  void canvas.offsetWidth;
  canvas.classList.add("is-on");
}

export function frostLevel(change) {
  const hands = change && typeof change.hands === "number" ? change.hands : null;
  if (hands === null || !Number.isFinite(hands)) return 0;
  return Math.max(0, Math.min(1, -hands / FULL_AT));
}

export function initFrostOverlay() {
  document.addEventListener("umbles:result", (event) => {
    const level = frostLevel((event.detail || {}).change);
    if (level <= 0) {
      hide();
      return;
    }
    show(level);
  });
  document.addEventListener("umbles:phase", (event) => {
    if ((event.detail || {}).phase !== "result") hide();
  });
}

// Grow frost into `layer` (a canvas) of w by h px: strokes are drawn in the
// order they form, over `ms`, then nothing more is drawn. Returns a stop
// function. Without `animate`, or under reduced motion, it is drawn at once.
export function growFrost(layer, w, h, { level = 1, scale = 1, haze = 0.2, animate = true, ms = GROW_MS, stars = false, strength = 1 } = {}) {
  const frost = buildFrost(w, h, level, scale, stars, strength);
  const ctx = prepare(layer, frost, w, h, haze);
  const strokes = frost.strokes;
  const total = strokes.length ? strokes[strokes.length - 1].t : 0;
  let drawn = 0;
  let raf = 0;
  let safety = 0;
  const stop = () => {
    window.cancelAnimationFrame(raf);
    window.clearTimeout(safety);
  };
  const finish = () => {
    stop();
    drawStrokes(ctx, strokes, drawn, strokes.length);
    drawn = strokes.length;
  };
  if (!animate || !motionAllowed()) {
    finish();
    return stop;
  }
  const began = performance.now();
  const frame = (now) => {
    const p = Math.min(1, (now - began) / ms);
    const reached = total * (1 - Math.pow(1 - p, 1.8)); // fast at first, then slow
    let next = drawn;
    while (next < strokes.length && strokes[next].t <= reached) next += 1;
    drawStrokes(ctx, strokes, drawn, next);
    drawn = next;
    if (p < 1) raf = window.requestAnimationFrame(frame);
    else finish();
  };
  raf = window.requestAnimationFrame(frame);
  safety = window.setTimeout(finish, ms + 400); // complete even with no frames
  return stop;
}

// ---------- The start screen: frost forming on the glass ----------
// Behind the content (the headline stays sharp), over the backdrop photo. It
// grows slowly in from the edges, corners first and furthest, over about
// seven seconds, then holds still: no drawing after that. Each frame draws
// only the strokes that formed since the last one. Under reduced motion it is
// drawn complete and fades in.

const START_LEVEL = 0.85;
const START_SCALE = 1.6;
const START_STRENGTH = 1.6; // behind the text, so the lines can be clear

export function initStartFrost() {
  const start = document.getElementById("u-start");
  if (!start) return;
  let layer = null;
  let stopGrowth = () => {};
  let leaveTimer = 0;
  let shown = false;

  function stop() {
    stopGrowth();
  }

  function grow(animate) {
    if (!layer) {
      layer = document.createElement("canvas");
      layer.className = "motion-frost motion-frost--start";
      layer.setAttribute("aria-hidden", "true");
      document.body.append(layer);
    }
    stop();
    window.clearTimeout(leaveTimer);
    layer.hidden = false;
    layer.classList.remove("is-leaving");
    const [w, h] = screenSize();
    stopGrowth = growFrost(layer, w, h, { level: START_LEVEL, scale: START_SCALE, haze: 0.14, animate, strength: START_STRENGTH });
    if (!shown) {
      layer.classList.remove("is-on", "is-still");
      if (!motionAllowed()) layer.classList.add("is-still");
      void layer.offsetWidth;
      layer.classList.add("is-on");
    }
    shown = true;
  }

  function leave() {
    if (!layer || !shown) return;
    shown = false;
    stop();
    layer.classList.remove("is-on");
    layer.classList.add("is-leaving");
    leaveTimer = window.setTimeout(() => {
      layer.classList.remove("is-leaving");
      layer.hidden = true;
    }, 320);
  }

  document.addEventListener("umbles:phase", (event) => {
    if ((event.detail || {}).phase === "start") {
      if (!shown) grow(true);
    } else {
      leave();
    }
  });
  // A new screen size: redraw it complete, without growing again.
  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (shown) grow(false);
    }, 200);
  });
  if (!start.hidden) grow(true);
}
