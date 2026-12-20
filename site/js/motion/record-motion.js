// Motion for the record page (record.html). app.js builds the page from data;
// this file watches what it builds and animates it, without changing it:
// - the state squares sweep in as a diagonal wave, from Alaska to Florida;
// - on wide screens the map fills in west to east, like a weather front;
// - the picked state pulses (squares) or has its outline drawn (map);
// - the place-of-death bars grow from zero each time the state changes;
// - NOAA's accounts rise in as they are added;
// - the big figures in the "what this record misses" boxes count up when
//   they scroll into view.

import { motionAllowed } from "./env.js";
import { play, riseIn, whenSeen, EASE_OUT } from "./reveal.js";
import { initCountUp } from "./count-up.js";
import { scrambleIn } from "./scramble.js";

const $ = (id) => document.getElementById(id);

function waveTiles(grid) {
  for (const tile of grid.querySelectorAll(".tile")) {
    const column = parseInt(tile.style.gridColumn, 10) - 1 || 0;
    const row = parseInt(tile.style.gridRow, 10) - 1 || 0;
    play(tile, [
      { opacity: 0, transform: "scale(0.5)" },
      { opacity: 1, transform: "none" },
    ], { duration: 420, delay: (column + row) * 28 });
  }
}

function sweepMap(map) {
  const box = map.viewBox && map.viewBox.baseVal;
  if (!box || !box.width) return;
  for (const shape of map.querySelectorAll("path[data-slug]")) {
    let centre = box.x + box.width / 2;
    try {
      const b = shape.getBBox();
      centre = b.x + b.width / 2;
    } catch (error) {
      // not rendered yet: use the middle
    }
    const share = Math.min(1, Math.max(0, (centre - box.x) / box.width));
    play(shape, [{ opacity: 0 }, { opacity: 1 }], { duration: 520, delay: share * 750 });
  }
}

function drawOutline(outline) {
  if (!outline.getAttribute("d") || typeof outline.getTotalLength !== "function") return;
  let length = 0;
  try {
    length = outline.getTotalLength();
  } catch (error) {
    return;
  }
  if (!length) return;
  play(outline, [
    { strokeDasharray: `${length} ${length}`, strokeDashoffset: `${length}` },
    { strokeDasharray: `${length} ${length}`, strokeDashoffset: "0" },
  ], { duration: 700, easing: "cubic-bezier(0.65, 0, 0.35, 1)" });
}

function pulseTile(tile) {
  play(tile, [
    { transform: "scale(1.28)" },
    { transform: "none" },
  ], { duration: 380, easing: EASE_OUT });
}

// The bars grow from zero when they are in view: at once if they already are,
// otherwise the first time they scroll into view.
function growBars(rows) {
  const grow = () => {
    let index = 0;
    for (const row of rows) {
      const fill = row.querySelector(".bar-fill");
      if (!fill || !fill.isConnected) continue;
      play(fill, [{ transform: "scaleX(0)" }, { transform: "none" }], { duration: 600, delay: index * 60 });
      scrambleIn(row.querySelector(".bar-value"), { delay: index * 60 });
      index += 1;
    }
  };
  const first = rows[0];
  if (!first) return;
  const box = first.getBoundingClientRect();
  if (box.top < window.innerHeight && box.bottom > 0) grow();
  else whenSeen(first, grow, 0.5);
}

// A photo arrives slowly as it scrolls into view: the frame rises a little and
// fades in, and the picture settles from a 4% zoom inside it. It waits until
// the image has loaded, so nothing pops in half-drawn. Once only, no parallax.
// The frame (.photo) clips the zoom.
function revealPhoto(photo) {
  const img = photo.querySelector("img");
  if (!img) return;
  const hero = photo.classList.contains("photo-hero");
  whenSeen(photo, () => {
    const go = () => {
      if (hero) {
        // The hero (masked, full-bleed, first screen): only the picture moves.
        // It comes up out of a slow 8% zoom, like eyes adjusting to the cold.
        play(img, [
          { opacity: 0, transform: "scale(1.08)" },
          { opacity: 1, transform: "none" },
        ], { duration: 1600 });
        return;
      }
      play(photo, [
        { opacity: 0, transform: "translateY(20px)" },
        { opacity: 1, transform: "none" },
      ], { duration: 900 });
      play(img, [{ transform: "scale(1.04)" }, { transform: "none" }], { duration: 1100 });
    };
    if (img.complete && img.naturalWidth) go();
    else {
      img.addEventListener("load", go, { once: true });
      img.addEventListener("error", () => {}, { once: true }); // a broken image just stays as it is
    }
  }, 0.2);
}

export function initRecordMotion() {
  const app = $("app");
  if (!app) return;
  const seen = new WeakSet();

  const once = (el, fn) => {
    if (!el || seen.has(el)) return;
    seen.add(el);
    fn(el);
  };

  // New pieces of the page: the squares, the map, the big figures, photos.
  const scan = () => {
    for (const photo of document.querySelectorAll(".photo")) once(photo, revealPhoto);
    const grid = $("tiles");
    if (grid && grid.querySelector(".tile")) once(grid, waveTiles);
    once($("state-map"), sweepMap);
    // Bars already drawn before this script ran grow too, once, when seen.
    const places = $("places");
    if (places && places.querySelector(".bar-row")) once(places, (el) => growBars([...el.querySelectorAll(".bar-row")]));
    for (const figure of document.querySelectorAll(".gap-figure .big")) {
      once(figure, (el) => whenSeen(el, () => initCountUp(el, { fromZero: true }), 0.6));
    }
  };

  new MutationObserver((records) => {
    scan();
    for (const record of records) {
      const target = record.target;
      // Bars: app.js redraws #places on every pick.
      if (target.id === "places") {
        const rows = [...record.addedNodes].filter((n) => n.classList && n.classList.contains("bar-row"));
        if (rows.length) growBars(rows);
      }
      // Accounts: rise in as they are added (first page, "Show more", filters).
      if (target.id === "accounts") {
        riseIn([...record.addedNodes].filter((n) => n.classList && n.classList.contains("account")), { step: 50 });
      }
    }
  }).observe(app, { childList: true, subtree: true });
  // Photos may sit anywhere on the page, outside #app.
  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });

  // The picked state.
  new MutationObserver((records) => {
    if (!motionAllowed()) return;
    for (const record of records) {
      const el = record.target;
      if (record.attributeName === "aria-pressed" && el.classList.contains("tile")) {
        if (el.getAttribute("aria-pressed") === "true" && record.oldValue !== "true") pulseTile(el);
      }
      if (record.attributeName === "d" && el.id === "state-map-outline") drawOutline(el);
    }
  }).observe(app, { attributes: true, attributeOldValue: true, subtree: true, attributeFilter: ["aria-pressed", "d"] });

  scan();
}
