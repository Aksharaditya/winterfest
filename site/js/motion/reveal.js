// Small entrance helpers shared by the pages.
//
// Every entrance uses opacity and transform only, holds its start look during
// its delay, and is finished by a timer when its time is up, so content always
// ends up fully visible even if the browser hands out few or no frames.
// Under reduced motion, entrances are a short opacity fade with no movement.

import { motionAllowed } from "./env.js";

export const EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)";
const MAX_STAGGER = 6; // later items start together, so a long list never drags

export function play(el, keyframes, { duration = 440, delay = 0, easing = EASE_OUT, evenReduced = false } = {}) {
  if (!el || typeof el.animate !== "function") return null;
  if (!motionAllowed() && !evenReduced) return null;
  const animation = el.animate(keyframes, { duration, delay, easing, fill: "backwards" });
  window.setTimeout(() => {
    try {
      if (animation.playState !== "finished" && animation.playState !== "idle") animation.finish();
    } catch (error) {
      // already gone
    }
  }, delay + duration + 200);
  return animation;
}

// Fade up a list of elements one after another.
export function riseIn(elements, { step = 50, start = 0, distance = 10, duration = 420 } = {}) {
  const gentle = !motionAllowed();
  let index = 0;
  for (const el of elements) {
    if (!el || el.hidden) continue;
    if (gentle) {
      // Reduced motion: a quiet fade, together, no movement.
      play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, evenReduced: true });
    } else {
      play(el, [
        { opacity: 0, transform: `translateY(${distance}px)` },
        { opacity: 1, transform: "none" },
      ], { duration, delay: start + Math.min(index, MAX_STAGGER) * step });
    }
    index += 1;
  }
}

// Run `callback(el)` once, when the element is at least `share` in view.
export function whenSeen(el, callback, share = 0.5) {
  if (!el) return;
  if (!("IntersectionObserver" in window)) {
    callback(el);
    return;
  }
  const watcher = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      watcher.disconnect();
      callback(el);
    }
  }, { threshold: share });
  watcher.observe(el);
}
