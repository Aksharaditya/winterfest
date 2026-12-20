// Count-up for a big number, with a short focus-pull (blur to sharp).
//
// It watches the element: whenever app.js writes a new number into it, the
// number counts from what is on screen to the new value. The real value is
// written by app.js and stays in the element the whole time (only made
// transparent), so screen readers and the aria-live region only ever get the
// final number; the moving digits are a separate aria-hidden layer on top.
// No animation under reduced motion, when the number is off screen, or when
// the text is not a plain number.

import { motionAllowed, recording } from "./env.js";

const format = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const PLAIN_NUMBER = /^\d{1,3}(,\d{3})*$|^\d+$/;

function easeOutQuart(t) {
  return 1 - Math.pow(1 - t, 4);
}

function durationFor(from, to) {
  if (recording) return 1400;
  const digits = Math.log10(Math.abs(to - from) + 1);
  return 900 + Math.min(700, digits * 160);
}

function onScreen(el) {
  const box = el.getBoundingClientRect();
  return box.height > 0 && box.bottom > 0 && box.top < window.innerHeight;
}

function originFor(el) {
  const align = window.getComputedStyle(el).textAlign;
  if (align === "center") return "50% 50%";
  if (align === "right" || align === "end") return "100% 50%";
  return "0% 50%";
}

export function initCountUp(el) {
  if (!el) return;
  el.classList.add("motion-count");

  let shown = 0; // the number currently on screen
  let lastText = null;
  let ticker = null;
  let raf = 0;

  function finalText() {
    let text = "";
    for (const node of el.childNodes) if (node !== ticker) text += node.textContent;
    return text.trim();
  }

  function settle(value) {
    window.cancelAnimationFrame(raf);
    raf = 0;
    if (ticker) ticker.remove();
    ticker = null;
    el.classList.remove("is-counting");
    shown = value;
  }

  function animate(from, to) {
    const duration = durationFor(from, to);
    if (!el.classList.contains("is-counting")) {
      el.style.setProperty("--motion-count-ink", window.getComputedStyle(el).color);
    }
    if (ticker) ticker.remove();
    ticker = document.createElement("span");
    ticker.className = "motion-count__ticker";
    ticker.setAttribute("aria-hidden", "true");
    ticker.style.transformOrigin = originFor(el);
    ticker.style.animationDuration = duration + "ms";
    ticker.textContent = format.format(from);
    el.classList.add("is-counting");
    el.append(ticker);

    window.cancelAnimationFrame(raf);
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      shown = Math.round(from + (to - from) * easeOutQuart(t));
      if (ticker) ticker.textContent = format.format(shown);
      if (t < 1) raf = window.requestAnimationFrame(step);
      else settle(to);
    };
    raf = window.requestAnimationFrame(step);
  }

  function onChange() {
    const text = finalText();
    if (text === lastText) {
      // app.js rewrote the same value mid-count and wiped the layer: put it back.
      if (raf && ticker && !el.contains(ticker)) el.append(ticker);
      return;
    }
    lastText = text;
    if (!PLAIN_NUMBER.test(text)) {
      settle(0);
      return;
    }
    const target = Number(text.replace(/,/g, ""));
    if (!motionAllowed() || document.hidden || !onScreen(el) || target === shown) {
      settle(target);
      return;
    }
    animate(shown, target);
  }

  new MutationObserver(onChange).observe(el, { childList: true, characterData: true, subtree: true });
  onChange();
}
