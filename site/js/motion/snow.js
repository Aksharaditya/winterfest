// Light falling snow on one canvas behind the page. Decorative only.
//
// Kept cheap for phones: few flakes (scaled by screen area), pixel ratio capped
// at 2, one pre-drawn soft flake image, paused while the tab is hidden, and it
// fades itself out if the device can't hold a steady frame rate.
// Off under prefers-reduced-motion. If canvas is missing, nothing is drawn.

import { motionAllowed, onMotionPreferenceChange, recording, makeRandom } from "./env.js";

const AREA_PER_FLAKE = 14000; // screen pixels per flake: about 23 on a phone, 70 on a laptop
const MIN_FLAKES = 16;
const MAX_FLAKES = 70;
const MAX_PIXEL_RATIO = 2;
const FADE_MS = 1600;
const WARMUP_MS = 1500; // ignore the busy first moments of page load
const SAMPLE_MS = 2000; // judge the frame rate over this window
const SLOW_FRAME_MS = 40; // average slower than about 25 fps counts as slow
const SLOW_SAMPLES_TO_STOP = 2; // two slow windows in a row: give up
const STALL_MS = 250; // a single gap this long is a stall, not slowness
const START_DELAY_MS = 400; // let the page draw first

const STOP_FADE_MS = 350; // quick fade when a page turns the snow off

let snow = null;
let wanted = true;
let update = null;

// Pages can turn the snow off and on (the Umbles Test keeps it off while a part
// is being timed). Turning it off fades it out quickly, then frees the canvas.
export function setSnowWanted(on) {
  wanted = on;
  if (update) update();
}

export function initSnow() {
  update = () => {
    const want = wanted && motionAllowed();
    if (want && !snow) snow = createSnow();
    else if (!want && snow) {
      snow.stop();
      snow = null;
    }
  };
  onMotionPreferenceChange(update);
  window.setTimeout(update, START_DELAY_MS);
}

function makeSprite() {
  const size = 64;
  const sprite = document.createElement("canvas");
  sprite.width = size;
  sprite.height = size;
  const g = sprite.getContext("2d");
  const half = size / 2;
  // The flake takes the page's ink colour (--ink).
  const raw = window.getComputedStyle(document.documentElement).getPropertyValue("--ink").trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(raw);
  const n = hex ? parseInt(hex[1], 16) : 0xeef2f9;
  const rgb = `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
  const glow = g.createRadialGradient(half, half, 0, half, half, half);
  glow.addColorStop(0, `rgb(${rgb} / 1)`);
  glow.addColorStop(0.3, `rgb(${rgb} / 0.85)`);
  glow.addColorStop(1, `rgb(${rgb} / 0)`);
  g.fillStyle = glow;
  g.fillRect(0, 0, size, size);
  return sprite;
}

function createSnow() {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext && canvas.getContext("2d");
  if (!ctx) return null;
  canvas.className = "motion-snow";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);

  const random = makeRandom(1996);
  const sprite = makeSprite();
  let width = 0;
  let height = 0;
  let flakes = [];
  let raf = 0;
  let last = 0;
  let runningSince = 0;
  let sampleStart = 0;
  let sampleFrames = 0;
  let slowSamples = 0;
  let fade = 0;
  let fadingOut = false;
  let fadeOutMs = FADE_MS;

  function newFlake(anywhere) {
    const depth = 0.3 + random() * 0.7; // 0.3 far away, 1 close
    return {
      x: random() * width,
      y: anywhere ? random() * height : -12,
      // Close flakes are bigger and drawn softer, like an out-of-focus lens.
      size: 2 + depth * depth * 9,
      speed: 12 + depth * 40, // pixels per second
      sway: 5 + random() * 14,
      swaySpeed: 0.3 + random() * 0.8,
      phase: random() * Math.PI * 2,
      alpha: 0.2 + depth * 0.5,
    };
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    // Phone address bars change the height while scrolling; ignore small changes.
    if (w === width && Math.abs(h - height) < 150) return;
    width = w;
    height = h;
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const count = Math.max(MIN_FLAKES, Math.min(MAX_FLAKES, Math.round((width * height) / AREA_PER_FLAKE)));
    while (flakes.length < count) flakes.push(newFlake(true));
    flakes.length = count;
    for (const f of flakes) if (f.x > width) f.x = random() * width;
  }

  function watchFrameRate(now, gap) {
    if (recording || fadingOut || now - runningSince < WARMUP_MS) return;
    // One long gap is a stall (tab switch, screenshot, a busy moment), not a
    // slow device: throw that sample away.
    if (!sampleStart || gap > STALL_MS) {
      sampleStart = now;
      sampleFrames = 0;
      return;
    }
    sampleFrames += 1;
    const elapsed = now - sampleStart;
    if (elapsed < SAMPLE_MS) return;
    slowSamples = elapsed / sampleFrames > SLOW_FRAME_MS ? slowSamples + 1 : 0;
    if (slowSamples >= SLOW_SAMPLES_TO_STOP) fadingOut = true;
    sampleStart = 0;
  }

  function frame(now) {
    raf = window.requestAnimationFrame(frame);
    if (!last) {
      last = now;
      runningSince = now;
    }
    const gap = now - last;
    const dtMs = Math.min(gap, 50);
    last = now;
    watchFrameRate(now, gap);

    fade = fadingOut ? fade - dtMs / fadeOutMs : Math.min(1, fade + dtMs / FADE_MS);
    if (fade <= 0 && fadingOut) {
      destroy();
      return;
    }

    const dt = dtMs / 1000;
    ctx.clearRect(0, 0, width, height);
    for (const f of flakes) {
      f.y += f.speed * dt;
      f.phase += f.swaySpeed * dt;
      if (f.y - f.size > height) {
        Object.assign(f, newFlake(false));
      }
      const x = f.x + Math.sin(f.phase) * f.sway;
      ctx.globalAlpha = f.alpha * fade;
      ctx.drawImage(sprite, x - f.size / 2, f.y - f.size / 2, f.size, f.size);
    }
  }

  function play() {
    if (raf) return;
    last = 0;
    sampleStart = 0;
    raf = window.requestAnimationFrame(frame);
  }

  function pause() {
    window.cancelAnimationFrame(raf);
    raf = 0;
  }

  function onVisibility() {
    if (document.hidden) pause();
    else play();
  }

  let resizeQueued = false;
  function onResize() {
    if (resizeQueued) return;
    resizeQueued = true;
    window.requestAnimationFrame(() => {
      resizeQueued = false;
      resize();
    });
  }

  function destroy() {
    pause();
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("resize", onResize);
    canvas.remove();
    if (snow && snow.destroy === destroy) snow = null;
  }

  function stop() {
    if (!raf) {
      destroy(); // paused (hidden tab): nothing to fade
      return;
    }
    fadingOut = true;
    fadeOutMs = STOP_FADE_MS;
  }

  resize();
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("resize", onResize);
  if (!document.hidden) play();
  return { destroy, stop };
}
