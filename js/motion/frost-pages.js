// Motion for the app's tool pages and tab bar. Every part watches the page
// (MutationObserver) and never changes how the page's own scripts work.
//
// - Tab bar: the current tab's icon settles in when a page opens.
// - Frostbite clock (frost.html): the wind-chill number counts to its new
//   value, and a small frost dial beside it closes a third for each
//   frostbite band (30, 10, 5 minutes), with a crystal growing inside.
// - In a car (car.html): the engine panel breathes once whenever the timer
//   switches between engine on, engine off and not started.

import { motionAllowed } from "./env.js";
import { play, riseIn } from "./reveal.js";
import { buildCrystal } from "./frost-crystal.js";

const NS = "http://www.w3.org/2000/svg";
const $ = (id) => document.getElementById(id);

export function settleTab() {
  const icon = document.querySelector('.tabbar a[aria-current="page"] .icon');
  if (!icon) return;
  if (motionAllowed()) {
    play(icon, [
      { opacity: 0.4, transform: "translateY(3px) scale(0.84)" },
      { opacity: 1, transform: "none" },
    ], { duration: 520, delay: 80 });
  } else {
    play(icon, [{ opacity: 0.4 }, { opacity: 1 }], { duration: 200, evenReduced: true });
  }
}

// ---------- Frostbite clock ----------
// A small frost dial in the empty right side of the number row: its ring
// closes a third for each band (30, 10, 5 minutes) and the crystal inside it
// grows a tier for each band. It hides if a long number needs the room.

const BANDS = { none: 0, 30: 1, 10: 2, 5: 3, beyond: 3 };
const TIER_LEVEL = [1, 1, 2, 2, 3]; // the band level at which each crystal tier shows
const NUMBER = /^([+\-\u2212]?)(\d+)$/;
const RING = "M 50 4 A 46 46 0 1 1 50 96 A 46 46 0 1 1 50 4"; // from the top, clockwise

function readNumber(text) {
  const m = NUMBER.exec((text || "").trim());
  if (!m) return null;
  return (m[1] === "-" || m[1] === "\u2212" ? -1 : 1) * Number(m[2]);
}

export function initFrostClock() {
  const result = $("f-result");
  const chill = $("f-chill");
  const hero = chill && chill.parentElement;
  if (!result || !chill || !hero) return;

  hero.classList.add("motion-chill-hero");
  // Made once and kept: nothing is added to or removed from the live region
  // later, so screen readers hear only the page's own updates.
  const ticker = document.createElement("span");
  ticker.className = "motion-chill-ticker big";
  ticker.setAttribute("aria-hidden", "true");
  const dial = document.createElement("span");
  dial.className = "motion-chill-dial";
  dial.setAttribute("aria-hidden", "true");
  const ring = document.createElementNS(NS, "svg");
  ring.setAttribute("viewBox", "0 0 100 100");
  ring.setAttribute("focusable", "false");
  ring.setAttribute("class", "motion-chill-ring");
  const track = document.createElementNS(NS, "path");
  track.setAttribute("class", "motion-chill-ring__track");
  track.setAttribute("d", RING);
  ring.append(track);
  for (const share of [0, 1 / 3, 2 / 3]) {
    const a = share * Math.PI * 2 - Math.PI / 2;
    const tick = document.createElementNS(NS, "line");
    tick.setAttribute("class", "motion-chill-ring__tick");
    tick.setAttribute("x1", (50 + Math.cos(a) * 40).toFixed(2));
    tick.setAttribute("y1", (50 + Math.sin(a) * 40).toFixed(2));
    tick.setAttribute("x2", (50 + Math.cos(a) * 50).toFixed(2));
    tick.setAttribute("y2", (50 + Math.sin(a) * 50).toFixed(2));
    ring.append(tick);
  }
  const arc = document.createElementNS(NS, "path");
  arc.setAttribute("class", "motion-chill-ring__arc");
  arc.setAttribute("d", RING);
  arc.setAttribute("pathLength", "1");
  ring.append(arc);
  const crystal = buildCrystal("motion-chill-crystal");
  dial.append(ring, crystal);
  hero.append(ticker, dial);

  let shownValue = readNumber(chill.textContent);
  let level = 0;
  let countTimer = 0;
  let raf = 0;

  function place() {
    const on = readNumber(chill.textContent) !== null && result.dataset.band in BANDS;
    // Room to the right of the number and its unit?
    const unit = $("f-chill-unit");
    const used = (unit ? unit.offsetLeft + unit.offsetWidth : chill.offsetLeft + chill.offsetWidth) + 16;
    // As big as the room beside the number allows, from 56 px up to 104 px.
    const size = Math.floor(Math.min(104, chill.offsetHeight, hero.clientWidth - used));
    const fits = size >= 56;
    dial.classList.toggle("is-on", on && fits);
    dial.style.width = size + "px";
    dial.style.height = size + "px";
    dial.style.top = chill.offsetTop + (chill.offsetHeight - size) / 2 + "px";
  }

  function setLevel(next) {
    const from = level;
    level = next;
    arc.style.strokeDasharray = `${next / 3} 1`;
    crystal.dataset.level = String(next);
    if (from === next) return;
    if (motionAllowed()) {
      play(arc, [{ strokeDasharray: `${from / 3} 1` }, { strokeDasharray: `${next / 3} 1` }], { duration: 900 });
    } else {
      play(arc, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, evenReduced: true });
    }
    // The crystal tiers that just appeared draw on, from the middle out.
    for (const path of crystal.querySelectorAll("path")) {
      const tierLevel = TIER_LEVEL[Number(path.dataset.tier) || 0];
      if (tierLevel <= from || tierLevel > next) continue;
      const tier = Number(path.dataset.tier) || 0;
      if (motionAllowed()) {
        play(path, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 500, delay: 200 + tier * 120, easing: "cubic-bezier(0.65, 0, 0.35, 1)" });
      } else {
        play(path, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, evenReduced: true });
      }
    }
  }

  function stopCount() {
    window.clearTimeout(countTimer);
    window.cancelAnimationFrame(raf);
    hero.classList.remove("is-counting");
  }

  function countTo(to) {
    const from = shownValue;
    shownValue = to;
    stopCount();
    if (from === null || to === null || from === to || !motionAllowed()) return;
    const minus = chill.textContent.trim().startsWith("\u2212") ? "\u2212" : "-";
    const write = (value) => {
      ticker.textContent = value < 0 ? minus + Math.abs(value) : String(value);
    };
    ticker.style.left = chill.offsetLeft + "px";
    ticker.style.top = chill.offsetTop + "px";
    hero.classList.add("is-counting");
    const duration = Math.min(700, 250 + Math.abs(to - from) * 12);
    const start = performance.now();
    const frame = (now) => {
      const t = Math.min(1, (now - start) / duration);
      write(Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = window.requestAnimationFrame(frame);
      else stopCount();
    };
    write(from);
    raf = window.requestAnimationFrame(frame);
    countTimer = window.setTimeout(stopCount, duration + 150); // ends exact even with no frames
  }

  function update() {
    place();
    countTo(readNumber(chill.textContent));
    setLevel(readNumber(chill.textContent) === null ? 0 : BANDS[result.dataset.band] || 0);
  }

  new MutationObserver(update).observe(chill, { childList: true, characterData: true, subtree: true });
  new MutationObserver(update).observe(result, { attributes: true, attributeFilter: ["data-band"] });
  // Measure again once the fonts and this file's styles have arrived.
  window.addEventListener("resize", place);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  const sheet = document.querySelector('link[href*="frostfx.css"]');
  if (sheet) sheet.addEventListener("load", place);
  update();
}

// ---------- In a car ----------

export function initEngineBreath() {
  const engine = $("engine");
  const face = engine && (engine.querySelector(".face") || engine);
  if (!face) return;
  new MutationObserver((records) => {
    for (const record of records) {
      if (record.oldValue === engine.dataset.phase) continue;
      if (motionAllowed()) {
        play(face, [
          { transform: "none" },
          { transform: "scale(1.018)", offset: 0.4 },
          { transform: "none" },
        ], { duration: 1100, easing: "ease-in-out" });
      } else {
        play(face, [{ opacity: 1 }, { opacity: 0.75 }, { opacity: 1 }], { duration: 200, evenReduced: true });
      }
      return;
    }
  }).observe(engine, { attributes: true, attributeOldValue: true, attributeFilter: ["data-phase"] });
}


// ---------- Tool pages: enter, and ticks that draw ----------

// frost.html, car.html, crew.html: the page's parts rise in one after another
// on load (opacity and a 14 px rise, about half a second). Reduced motion: a
// short fade, together. Nothing is hidden before the script runs.
export function riseToolPage() {
  const main = document.querySelector("main.page");
  if (!main || document.getElementById("u-ring") || document.getElementById("story")) return;
  if (!document.querySelector(".tabbar")) return;
  const parts = [...main.children].filter((el) => !el.hidden && el.offsetHeight > 0);
  riseIn(parts, { step: 60, distance: 14, duration: 520 });
}

// car.html checklist: when a step is ticked, its check mark draws on.
export function drawTicks() {
  if (!document.querySelector(".car")) return;
  new MutationObserver((records) => {
    for (const record of records) {
      const button = record.target;
      if (!button.classList || !button.classList.contains("car-tick")) continue;
      if (button.getAttribute("aria-pressed") !== "true" || record.oldValue === "true") continue;
      const path = button.querySelector(".car-box path");
      if (!path || typeof path.animate !== "function") continue;
      if (!path.hasAttribute("pathLength")) path.setAttribute("pathLength", "1");
      if (motionAllowed()) {
        play(path, [
          { strokeDasharray: "1 1", strokeDashoffset: 1 },
          { strokeDasharray: "1 1", strokeDashoffset: 0 },
        ], { duration: 320 });
      } else {
        play(path, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, evenReduced: true });
      }
    }
  }).observe(document.body, { attributes: true, attributeOldValue: true, subtree: true, attributeFilter: ["aria-pressed"] });
}

// method.html folds: when one opens, what is inside fades and rises a few px
// into place, one part after another. Opacity and transform only.
export function openFolds() {
  for (const fold of document.querySelectorAll("details.m-fold")) {
    fold.addEventListener("toggle", () => {
      if (!fold.open) return;
      const parts = [...fold.children].filter((el) => el.tagName !== "SUMMARY");
      riseIn(parts, { step: 40, distance: 6, duration: 320 });
    });
  }
}
