// The 1-to-9 part of the Umbles Test.
//
// - A right number draws a thin line from the last right number to it, so the
//   path you have taken stays on the stage like a trail in frost.
// - A wrong number gives a short cold shiver of that number only.
//
// umbles.js finds which circle was tapped by where each circle is right now,
// so nothing here moves a circle: the line lives in its own layer under the
// circles (pointer-events: none), and the shiver moves only a span wrapped
// around the number's text inside the circle. Under reduced motion the line
// fades in and the wrong number dims for a moment instead of shaking.

import { motionAllowed } from "./env.js";
import { EASE_OUT } from "./reveal.js";

const NS = "http://www.w3.org/2000/svg";

let last = null; // the last right circle in this run

function layerFor(stage) {
  let layer = stage.querySelector(":scope > .motion-order-path");
  if (!layer) {
    layer = document.createElementNS(NS, "svg");
    layer.setAttribute("class", "motion-order-path");
    layer.setAttribute("aria-hidden", "true");
    layer.setAttribute("focusable", "false");
    stage.prepend(layer); // first, so the circles paint over it
  }
  return layer;
}

function centre(el, box) {
  const r = el.getBoundingClientRect();
  return { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2, r: r.width / 2 };
}

function drawLine(stage, from, to) {
  const box = stage.getBoundingClientRect();
  const a = centre(from, box);
  const b = centre(to, box);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  const gapA = a.r + 6;
  const gapB = b.r + 6;
  if (length <= gapA + gapB) return;
  const ux = dx / length;
  const uy = dy / length;
  const line = document.createElementNS(NS, "line");
  line.setAttribute("x1", (a.x + ux * gapA).toFixed(1));
  line.setAttribute("y1", (a.y + uy * gapA).toFixed(1));
  line.setAttribute("x2", (b.x - ux * gapB).toFixed(1));
  line.setAttribute("y2", (b.y - uy * gapB).toFixed(1));
  line.setAttribute("pathLength", "1");
  layerFor(stage).append(line);
  if (typeof line.animate !== "function") return;
  const animation = motionAllowed()
    ? line.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 280, easing: EASE_OUT, fill: "backwards" })
    : line.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, fill: "backwards" });
  window.setTimeout(() => {
    try {
      if (animation.playState !== "finished") animation.finish();
    } catch (error) {
      // gone
    }
  }, 500);
}

// The number's text, wrapped once in a span that can move on its own.
function numberOf(dot) {
  let span = dot.querySelector(":scope > .motion-order-num");
  if (!span) {
    span = document.createElement("span");
    span.className = "motion-order-num";
    span.append(...dot.childNodes);
    dot.append(span);
  }
  return span;
}

function shiver(dot) {
  const span = numberOf(dot);
  if (typeof span.animate !== "function") return;
  for (const animation of span.getAnimations()) animation.cancel();
  if (motionAllowed()) {
    // Small and quick, settling: a shiver, not a bounce.
    span.animate(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(-3px)" },
        { transform: "translateX(3px)" },
        { transform: "translateX(-2px)" },
        { transform: "translateX(1px)" },
        { transform: "translateX(0)" },
      ],
      { duration: 300, easing: "ease-out" },
    );
  } else {
    span.animate([{ opacity: 1 }, { opacity: 0.45 }, { opacity: 1 }], { duration: 200 });
  }
}

export function initOrderMotion() {
  document.addEventListener("umbles:phase", (event) => {
    if ((event.detail || {}).phase === "order") last = null;
  });
  document.addEventListener("umbles:order", (event) => {
    const { number, correct, el } = event.detail || {};
    if (!el || !el.parentElement) return;
    if (!correct) {
      shiver(el);
      return;
    }
    const stage = el.parentElement;
    // A new run of the part (the stage was refilled) starts a new trail.
    if (number === 1 || !last || !last.isConnected || last.parentElement !== stage) {
      last = el;
      return;
    }
    drawLine(stage, last, el);
    last = el;
  });
}
