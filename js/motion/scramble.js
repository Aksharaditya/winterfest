// Scramble-in for small mono labels: the characters flicker through digits
// and signs, then lock in from left to right on the exact text.
//
// The real text never changes. It is made transparent while a separate
// aria-hidden layer on top shows the scramble, so screen readers and live
// regions only ever get the real text, and the layout never moves (mono
// labels keep their width). A timer always removes the layer on time, so the
// label ends exact even if the browser hands out no frames. Off under reduced
// motion.

import { motionAllowed, makeRandom } from "./env.js";

const GLYPHS = "0123456789#%+-/<>_";

export function scrambleIn(el, { duration = 650, delay = 0 } = {}) {
  if (!el || !motionAllowed() || el.classList.contains("motion-scramble")) return;
  const text = el.textContent;
  if (!text.trim()) return;
  const random = makeRandom(7);

  const begin = () => {
    if (!el.isConnected || el.textContent !== text) return; // rewritten meanwhile
    el.style.setProperty("--motion-scramble-ink", window.getComputedStyle(el).color);
    const layer = document.createElement("span");
    layer.className = "motion-scramble__layer";
    layer.setAttribute("aria-hidden", "true");
    el.classList.add("motion-scramble");
    el.append(layer);

    let raf = 0;
    let safety = 0;
    const done = () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(safety);
      layer.remove();
      el.classList.remove("motion-scramble");
    };
    const start = performance.now();
    const frame = (now) => {
      const t = Math.min(1, (now - start) / duration);
      let out = "";
      for (let i = 0; i < text.length; i += 1) {
        const ch = text[i];
        const locksAt = ((i + 1) / text.length) * 0.85;
        out += ch === " " || t >= locksAt ? ch : GLYPHS[Math.floor(random() * GLYPHS.length)];
      }
      layer.textContent = out;
      if (t < 1) raf = window.requestAnimationFrame(frame);
      else done();
    };
    layer.textContent = text.replace(/\S/g, "_");
    raf = window.requestAnimationFrame(frame);
    safety = window.setTimeout(done, duration + 200);
  };

  if (delay > 0) window.setTimeout(begin, delay);
  else begin();
}
