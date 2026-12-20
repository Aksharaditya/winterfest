// Count-up for a big number, with a short focus-pull (blur to sharp).
//
// It watches the element: whenever app.js writes a new number into it, the
// number counts from what is on screen to the new value. The real value is
// written by app.js and stays in the element the whole time (only made
// transparent), so screen readers and the aria-live region only ever get the
// final number; the moving digits are a separate aria-hidden layer on top.
// No animation under reduced motion, when the number is off screen, or when
// the text is not a number. Handles "4,069", "4.3", "+12%" and "-18%".

import { motionAllowed, recording } from "./env.js";

// sign, whole part (with or without commas), decimals, optional percent sign
const NUMBER = /^([+\-−]?)(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?(%?)$/;

function parse(text) {
  const match = NUMBER.exec(text);
  if (!match) return null;
  const [, sign, whole, fraction, suffix] = match;
  const negative = sign !== "" && sign !== "+";
  const magnitude = Number(whole.replace(/,/g, "") + (fraction ? "." + fraction : ""));
  const decimals = fraction ? fraction.length : 0;
  return {
    value: negative ? -magnitude : magnitude,
    decimals,
    plus: sign === "+",
    minus: negative ? sign : "-",
    suffix,
    digits: new Intl.NumberFormat("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }),
  };
}

function formatAs(spec, value) {
  const factor = Math.pow(10, spec.decimals);
  const rounded = Math.round(value * factor) / factor;
  let sign = "";
  if (rounded < 0) sign = spec.minus;
  else if (rounded > 0 && spec.plus) sign = "+";
  return sign + spec.digits.format(Math.abs(rounded)) + spec.suffix;
}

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

// options.fromZero: count from 0 every time (a fresh result), instead of from
// the number already on screen (switching between states).
export function initCountUp(el, options = {}) {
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

  let safety = 0;

  function settle(value) {
    window.cancelAnimationFrame(raf);
    window.clearTimeout(safety);
    raf = 0;
    if (ticker) ticker.remove();
    ticker = null;
    el.classList.remove("is-counting");
    shown = value;
  }

  function animate(from, spec) {
    const to = spec.value;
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
    ticker.textContent = formatAs(spec, from);
    el.classList.add("is-counting");
    el.append(ticker);

    window.cancelAnimationFrame(raf);
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      shown = from + (to - from) * easeOutQuart(t);
      if (ticker) ticker.textContent = formatAs(spec, shown);
      if (t < 1) raf = window.requestAnimationFrame(step);
      else settle(to);
    };
    raf = window.requestAnimationFrame(step);
    // If the browser hands out few or no frames (a page loading in the
    // background, a power-saving mode), still land on the real number on time.
    window.clearTimeout(safety);
    safety = window.setTimeout(() => settle(to), duration + 150);
  }

  function onChange() {
    const text = finalText();
    if (text === lastText) {
      // app.js rewrote the same value mid-count and wiped the layer: put it back.
      if (raf && ticker && !el.contains(ticker)) el.append(ticker);
      return;
    }
    lastText = text;
    const spec = parse(text);
    if (!spec) {
      settle(0);
      return;
    }
    const from = options.fromZero ? 0 : shown;
    if (!motionAllowed() || document.hidden || !onScreen(el) || spec.value === from) {
      settle(spec.value);
      return;
    }
    animate(from, spec);
  }

  new MutationObserver(onChange).observe(el, { childList: true, characterData: true, subtree: true });
  onChange();

  // Count again even if the text is the same as last time (a repeat result).
  return {
    replay() {
      lastText = null;
      onChange();
    },
  };
}
