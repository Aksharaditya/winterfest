// Motion for the Umbles Test: a ring of rime that shows the time left on the
// timed screens, tap ripples, a lock-on ring when a target appears, and a
// spin-in for the result.
//
// Tap timing is the measurement, so this file never listens to taps itself,
// never sits in the way of a tap (pointer-events: none on everything it adds),
// and never changes the size or position of anything you tap. It only reacts
// to the events umbles.js fires after it has recorded a tap. umbles.js times
// taps from event.timeStamp (set when the finger lands), so the drawing done
// here cannot change a score.

import { motionAllowed, makeRandom } from "./env.js";
import { setSnowWanted } from "./snow.js";
import { riseIn, play } from "./reveal.js";
import { scrambleIn } from "./scramble.js";

// Screens whose contents rise in when they appear. Timed screens are left
// alone, and the numbers the ring is placed around are never moved.
const ENTER_SCREENS = { start: "u-start", result: "u-result", chill: "u-chill" };
const KEEP_STILL = new Set(["u-headline", "u-chill-time"]);

const SCREENS = {
  "u-start": "start",
  "u-countdown": "countdown",
  "u-tap": "tap",
  "u-point": "point",
  "u-sway": "sway",
  "u-result": "result",
  "u-chill": "chill",
};
const SNOW_PHASES = new Set(["start", "result", "chill"]);
const RADIUS = 86;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const RIPPLE_SIZE = 64;
const RIPPLE_POOL = 6;
const EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)";

const $ = (id) => document.getElementById(id);

// The dial is a ring of rime: an ice line with frost needles growing out of
// it, the way hoarfrost grows on a wire. The needles are masked by the same
// dash as the line, so the frost shrinks back with the time left.
function rimeNeedles() {
  const random = makeRandom(11);
  let out = "";
  const count = 96;
  for (let i = 0; i < count; i += 1) {
    const deg = (i / count) * 360 + (random() - 0.5) * 2.5;
    const a = (deg * Math.PI) / 180;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const at = (r) => `${(100 + cos * r).toFixed(2)} ${(100 + sin * r).toFixed(2)}`;
    const outward = 3 + random() * 10;
    const inward = 1.5 + random() * 4;
    out += `M${at(RADIUS - inward)} L${at(RADIUS + outward)} `;
    // Longer needles carry two small barbs, at 60 degrees, like a frost fern.
    if (outward > 8) {
      const r = RADIUS + outward * 0.55;
      const barb = outward * 0.35;
      for (const side of [-1, 1]) {
        const b = a + side * (Math.PI / 3);
        const x = 100 + cos * r;
        const y = 100 + sin * r;
        out += `M${x.toFixed(2)} ${y.toFixed(2)} L${(x + Math.cos(b) * barb).toFixed(2)} ${(y + Math.sin(b) * barb).toFixed(2)} `;
      }
    }
  }
  return out.trim();
}

function ringMarkup() {
  const dash = `stroke-dasharray="${CIRCUMFERENCE.toFixed(2)}" stroke-dashoffset="0"`;
  return (
    '<div class="motion-ring__body">' +
    '<svg class="motion-ring__dial" viewBox="0 0 200 200" focusable="false">' +
    '<defs><mask id="motion-rime-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200">' +
    `<circle class="motion-ring__mask" cx="100" cy="100" r="${RADIUS}" transform="rotate(-90 100 100)" ${dash}/>` +
    "</mask></defs>" +
    `<circle class="motion-ring__track" cx="100" cy="100" r="${RADIUS}"/>` +
    `<path class="motion-ring__rime" mask="url(#motion-rime-mask)" d="${rimeNeedles()}"/>` +
    `<circle class="motion-ring__arc" cx="100" cy="100" r="${RADIUS}" transform="rotate(-90 100 100)" ${dash}/>` +
    "</svg>" +
    "</div>"
  );
}

function canAnimate(el) {
  return motionAllowed() && el && typeof el.animate === "function";
}

export function initUmblesMotion() {
  const ring = $("u-ring");
  if (!ring) return;
  ring.classList.add("motion-ring");
  ring.innerHTML = ringMarkup();
  const arc = ring.querySelector(".motion-ring__arc");
  const rimeMask = ring.querySelector(".motion-ring__mask");
  // Entrances spin and zoom this inner layer. The outer box never moves or
  // scales and clips what is inside it, so the ring can't widen the page.
  const body = ring.querySelector(".motion-ring__body");

  let phase = null;
  let drainAnimation = null;

  // ---- Ripples: a small pool of reused elements, transform and opacity only.
  const ripples = [];
  let nextRipple = 0;
  for (let i = 0; i < RIPPLE_POOL; i += 1) {
    const dot = document.createElement("span");
    dot.className = "motion-ripple";
    dot.setAttribute("aria-hidden", "true");
    document.body.append(dot);
    ripples.push({ el: dot, animation: null });
  }

  function ripple(x, y, size, strong) {
    const slot = ripples[nextRipple];
    nextRipple = (nextRipple + 1) % RIPPLE_POOL;
    if (!canAnimate(slot.el)) return;
    if (slot.animation) slot.animation.cancel();
    const end = (size / RIPPLE_SIZE) * (strong ? 2 : 1.6);
    slot.animation = slot.el.animate(
      [
        { transform: `translate(${x}px, ${y}px) scale(0.3)`, opacity: strong ? 0.9 : 0.6 },
        { transform: `translate(${x}px, ${y}px) scale(${end})`, opacity: 0 },
      ],
      { duration: strong ? 420 : 340, easing: EASE_OUT },
    );
  }

  // ---- Where the ring sits for each phase.
  function containingOrigin() {
    const parent = ring.offsetParent;
    if (parent && !(parent === document.body && getComputedStyle(parent).position === "static")) {
      const box = parent.getBoundingClientRect();
      return { left: box.left + parent.clientLeft, top: box.top + parent.clientTop };
    }
    const box = document.documentElement.getBoundingClientRect();
    return { left: box.left, top: box.top };
  }

  // The box of the digits themselves: text nodes only, so a full-width parent
  // or the count-up's overlay layer doesn't pull the ring off centre.
  function textBox(el) {
    if (!el) return null;
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const node of el.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || !node.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const box = range.getBoundingClientRect();
      if (!box.width) continue;
      left = Math.min(left, box.left);
      top = Math.min(top, box.top);
      right = Math.max(right, box.right);
      bottom = Math.max(bottom, box.bottom);
    }
    if (left === Infinity) return el.getBoundingClientRect();
    // Undo a running zoom on the digits (the countdown's), keeping the centre.
    let scale = 1;
    const transform = getComputedStyle(el).transform;
    if (transform && transform !== "none" && typeof DOMMatrixReadOnly === "function") {
      const m = new DOMMatrixReadOnly(transform);
      scale = Math.hypot(m.a, m.b) || 1;
    }
    const width = (right - left) / scale;
    const height = (bottom - top) / scale;
    const cx = (left + right) / 2;
    const cy = (top + bottom) / 2;
    return { left: cx - width / 2, top: cy - height / 2, width, height };
  }

  // Ring size for a big number: at least `preferred`, big enough that the arc
  // clears the digits, and small enough that the outer ticks clear the nearest
  // text above and below on the same screen. Text clearance wins if both
  // can't hold.
  function fitAround(el, preferred) {
    const box = textBox(el);
    if (!box || !box.width) return null;
    const arcInner = (RADIUS - 3) / 100; // arc's inner edge, as a share of half the ring
    const outer = 0.97; // tick tips, as a share of half the ring
    const needed = Math.ceil((2 * (Math.hypot(box.width, box.height) / 2 + 8)) / arcInner);
    const cy = box.top + box.height / 2;
    let room = Infinity;
    const screen = el.closest("section") || el.parentElement;
    for (const other of screen ? screen.children : []) {
      if (other === el || other.hidden) continue;
      const r = other.getBoundingClientRect();
      if (!r.height) continue;
      if (r.bottom <= box.top) room = Math.min(room, cy - r.bottom);
      else if (r.top >= box.top + box.height) room = Math.min(room, r.top - cy);
    }
    const widest = document.documentElement.clientWidth - 16;
    const most = Math.min(widest, room === Infinity ? Infinity : Math.floor((2 * (room - 6)) / outer));
    return { box, size: Math.max(120, Math.min(Math.max(preferred, needed), most)) };
  }

  function placeAroundNumber(el, preferred) {
    const fit = fitAround(el, preferred);
    return fit ? placeAround(fit.box, fit.size) : false;
  }

  function placeAround(box, size) {
    if (!box || !box.width) return false;
    // Never past the right edge of the screen (the left side may bleed off).
    const viewWidth = document.documentElement.clientWidth;
    const centreX = box.left + box.width / 2;
    size = Math.max(60, Math.min(size, Math.floor(2 * (viewWidth - centreX)) - 2));
    ring.style.position = "absolute";
    ring.style.width = size + "px";
    ring.style.height = size + "px";
    const origin = containingOrigin();
    ring.style.left = box.left + box.width / 2 - origin.left - size / 2 + "px";
    ring.style.top = box.top + box.height / 2 - origin.top - size / 2 + "px";
    return true;
  }

  function placeBackdrop() {
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const size = Math.round(Math.min(vw * 0.9, 440));
    ring.style.position = "fixed";
    ring.style.width = size + "px";
    ring.style.height = size + "px";
    ring.style.left = (vw - size) / 2 + "px";
    ring.style.top = vh * 0.42 - size / 2 + "px";
    return true;
  }

  function position() {
    if (phase === "start") {
      // A still dial behind the headline that scrolls with the page, rather
      // than one pinned to the screen that floats over whatever passes.
      const title = document.querySelector("#u-start h1");
      const size = Math.round(Math.min(document.documentElement.clientWidth * 0.9, 440));
      return title ? placeAround(title.getBoundingClientRect(), size) : placeBackdrop();
    }
    if (phase === "countdown") return placeAroundNumber($("u-countdown-number"), 200);
    if (phase === "sway") return placeAroundNumber($("u-sway-time"), 200);
    if (phase === "chill") {
      // The big one: the screen a visitor watches for two minutes.
      return placeAroundNumber($("u-chill-time"), Math.round(Math.min(document.documentElement.clientWidth * 0.72, 280)));
    }
    if (phase === "tap") {
      const pad = $("u-tap-pad");
      if (!pad) return false;
      const box = pad.getBoundingClientRect();
      return placeAround(box, Math.round(Math.min(260, Math.min(box.width, box.height) * 0.8)));
    }
    if (phase === "result") {
      // No dial around words ("No score"): a dial means something was timed.
      if ($("u-headline") && $("u-headline").dataset.kind === "words") return false;
      const box = textBox($("u-headline"));
      const size = box ? Math.round(Math.max(180, Math.min(300, box.width * 1.5))) : 220;
      return placeAround(box, size);
    }
    return false;
  }

  // ---- The countdown arc.
  let maskAnimation = null;

  function stopDrain() {
    if (drainAnimation) drainAnimation.cancel();
    if (maskAnimation) maskAnimation.cancel();
    drainAnimation = null;
    maskAnimation = null;
    arc.setAttribute("stroke-dashoffset", "0");
    if (rimeMask) rimeMask.setAttribute("stroke-dashoffset", "0");
  }

  function drain(durationMs, startedAt) {
    stopDrain();
    if (!durationMs || typeof arc.animate !== "function") return;
    const elapsed = Math.max(0, performance.now() - startedAt);
    // Reduced motion: the ring still shows time left, but steps once a second.
    // Long timers (the two-minute challenge) move 4 times a second: the arc
    // only travels a pixel or so per step, and the phone repaints far less.
    let easing = "linear";
    if (!motionAllowed()) easing = `steps(${Math.max(1, Math.round(durationMs / 1000))}, end)`;
    else if (durationMs >= 60000) easing = `steps(${Math.round(durationMs / 250)}, end)`;
    const frames = [{ strokeDashoffset: "0px" }, { strokeDashoffset: CIRCUMFERENCE.toFixed(2) + "px" }];
    const timing = { duration: durationMs, delay: -elapsed, fill: "forwards", easing };
    drainAnimation = arc.animate(frames, timing);
    // The frost on the ring melts back with the line.
    if (rimeMask && typeof rimeMask.animate === "function") maskAnimation = rimeMask.animate(frames, timing);
  }

  // The frost needles grow out of the line when a timed screen opens.
  function growRime(durationMs) {
    if (!canAnimate(rimeMask)) return;
    rimeMask.animate([{ strokeWidth: "0px" }, { strokeWidth: "40px" }], { duration: durationMs, easing: EASE_OUT });
  }

  // ---- Entrances. Blur only where nothing is being timed.
  // Every entrance grows from smaller, so nothing is clipped by the ring's box.
  function enter(blur) {
    if (!canAnimate(body)) return;
    const from = { opacity: 0, transform: "scale(0.72)" };
    const to = { opacity: 1, transform: "none" };
    if (blur) {
      from.filter = "blur(8px)";
      to.filter = "blur(0px)";
    }
    body.animate([from, to], { duration: 380, easing: EASE_OUT });
  }

  function spinIn() {
    if (!canAnimate(body)) return;
    body.animate(
      [
        { opacity: 0, transform: "rotate(-160deg) scale(0.55)", filter: "blur(10px)" },
        { opacity: 1, transform: "none", filter: "blur(0px)" },
      ],
      { duration: 900, easing: EASE_OUT },
    );
  }

  // Ripples and lock-on rings belong to the tap and pointing parts only. On any
  // other screen they are stopped and hidden at once.
  function clearTapEffects(allowed) {
    for (const slot of ripples) {
      if (slot.animation) slot.animation.cancel();
      slot.animation = null;
      slot.el.style.visibility = allowed ? "" : "hidden";
    }
    for (const lock of document.querySelectorAll(".motion-target-lock")) {
      if (typeof lock.getAnimations === "function") {
        for (const animation of lock.getAnimations()) animation.cancel();
      }
      lock.style.visibility = allowed ? "" : "hidden";
    }
  }

  function apply(next, detail) {
    phase = next;
    // Drop any entrance still running from the previous screen.
    if (typeof body.getAnimations === "function") {
      for (const animation of body.getAnimations()) animation.cancel();
    }
    clearTapEffects(next === "tap" || next === "point");
    ring.classList.remove("is-done");
    setSnowWanted(SNOW_PHASES.has(next));
    ring.dataset.phase = next || "";
    stopDrain();
    if (!next || next === "point" || !position()) {
      ring.classList.remove("is-on");
      return;
    }
    ring.classList.add("is-on");
    if (next === "countdown") {
      drain(detail.durationMs, detail.startedAt);
      enter(true);
      growRime(1600);
    } else if (next === "tap") {
      enter(false); // full ring until the first tap starts the clock
      growRime(900);
    } else if (next === "sway") {
      drain(detail.durationMs, detail.startedAt);
      enter(false);
      growRime(1200);
    } else if (next === "chill") {
      drain(detail.durationMs, detail.startedAt);
      growRime(2600);
      // A short quarter-turn in that starts half visible, so the ring reads
      // clearly from the first frame even if the phone drops frames.
      if (canAnimate(body)) {
        body.animate(
          [
            { opacity: 0.5, transform: "rotate(-90deg) scale(0.88)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 600, easing: EASE_OUT },
        );
      }
    } else if (next === "result") {
      spinIn();
    } else if (next === "start") {
      enter(true);
    }
  }

  // Run just after umbles.js's own handler returns, never inside it. A timer,
  // not an animation frame, so a phase is never missed in a background tab.
  function later(fn) {
    window.setTimeout(fn, 0);
  }

  // Contents of the start (when you come back to it), result and chill screens
  // rise in one after another. Started at once, before the screen is painted,
  // so nothing flashes; the first screen on page load is never held back.
  function enterScreen(next) {
    const screen = $(ENTER_SCREENS[next]);
    if (!screen) return;
    const items = [];
    for (const child of screen.children) {
      if (child.hidden || KEEP_STILL.has(child.id)) continue;
      if (child.id === "u-rows") items.push(...child.children);
      else items.push(child);
    }
    riseIn(items, { step: 55, start: next === "result" ? 250 : 0 });
    // The "vs baseline" figures in the result rows scramble in as their row
    // arrives, like an instrument read-out settling.
    if (next === "result") {
      items.forEach((item, index) => {
        const change = item.querySelector && item.querySelector(".u-row-change");
        if (change) scrambleIn(change, { delay: 250 + Math.min(index, 6) * 55 + 120 });
      });
    }
  }

  // Timed screens (and any phase this file does not know, like "order") get a
  // short opacity-only fade instead of a hard cut. Opacity never moves a hit
  // area or delays a tap, and timing comes from the tap events themselves.
  function fadeScreen(next) {
    if (ENTER_SCREENS[next] || next === "result") return;
    const screen = document.querySelector("main > section:not([hidden])");
    if (!screen) return;
    play(screen, [{ opacity: 0 }, { opacity: 1 }], { duration: 180, evenReduced: true });
  }

  document.addEventListener("umbles:phase", (event) => {
    const detail = event.detail || {};
    enterScreen(detail.phase);
    fadeScreen(detail.phase);
    later(() => apply(detail.phase, detail));
  });

  document.addEventListener("umbles:clock", (event) => {
    const detail = event.detail || {};
    later(() => {
      if (phase === detail.phase) drain(detail.durationMs, detail.startedAt);
    });
  });

  document.addEventListener("umbles:tap", (event) => {
    const detail = event.detail || {};
    ripple(detail.x, detail.y, RIPPLE_SIZE, false);
    const count = $("u-tap-count");
    if (canAnimate(count)) {
      count.animate([{ transform: "scale(1.12)" }, { transform: "none" }], { duration: 140, easing: EASE_OUT });
    }
  });

  // A target is visible at full size from its first frame. The lock-on ring is
  // a separate decorative layer inside it; the target itself is never animated.
  document.addEventListener("umbles:target", (event) => {
    const target = (event.detail && event.detail.el) || $("u-target");
    if (!target) return;
    let lock = target.querySelector(".motion-target-lock");
    if (!lock) {
      lock = document.createElement("span");
      lock.className = "motion-target-lock";
      lock.setAttribute("aria-hidden", "true");
      target.append(lock);
    }
    if (!canAnimate(lock)) return;
    lock.animate(
      [
        { transform: "scale(1.9)", opacity: 0 },
        { transform: "scale(1)", opacity: 0.9, offset: 0.65 },
        { transform: "scale(1)", opacity: 0 },
      ],
      { duration: 280, easing: EASE_OUT },
    );
  });

  // Fired before the target moves, so its box is still the one that was hit.
  document.addEventListener("umbles:hit", () => {
    const target = $("u-target");
    if (!target || !motionAllowed()) return;
    const box = target.getBoundingClientRect();
    ripple(box.left + box.width / 2, box.top + box.height / 2, box.width, true);
  });

  // Time is up on the cold-hand timer: the dial stops revolving, the arc is
  // shown fully spent, and the dial gives one short settle so the eye goes
  // back to it. Under reduced motion the dial just stops.
  document.addEventListener("umbles:cue", (event) => {
    const detail = event.detail || {};
    if (detail.phase !== "chill" || phase !== "chill") return;
    if (drainAnimation) drainAnimation.finish();
    if (maskAnimation) maskAnimation.finish();
    ring.classList.add("is-done");
    if (canAnimate(body)) {
      body.animate(
        [{ transform: "scale(0.94)", opacity: 0.6 }, { transform: "none", opacity: 1 }],
        { duration: 500, easing: EASE_OUT },
      );
    }
  });

  // The countdown digits zoom in out of focus on each tick (nothing is timed yet).
  const countdownNumber = $("u-countdown-number");
  if (countdownNumber) {
    new MutationObserver(() => {
      if (!canAnimate(countdownNumber)) return;
      countdownNumber.animate(
        [
          // Grows in from smaller: a scale-up on a full-width line would poke
          // past the screen edge and widen the page.
          { transform: "scale(0.6)", filter: "blur(6px)", opacity: 0 },
          { transform: "none", filter: "blur(0px)", opacity: 1 },
        ],
        { duration: 420, easing: EASE_OUT },
      );
    }).observe(countdownNumber, { childList: true, characterData: true, subtree: true });
  }

  let resizeQueued = false;
  window.addEventListener("resize", () => {
    if (resizeQueued) return;
    resizeQueued = true;
    later(() => {
      resizeQueued = false;
      if (ring.classList.contains("is-on")) position();
    });
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (ring.classList.contains("is-on")) position();
    });
  }

  // umbles.js shows its first screen before this file loads: read it off the page.
  const visible = Object.keys(SCREENS).find((id) => $(id) && !$(id).hidden);
  apply(visible ? SCREENS[visible] : null, {});
}
