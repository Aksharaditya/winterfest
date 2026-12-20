// Motion for the website's story (index.html). story.js builds the story
// from the data and already reveals each screen as it scrolls in; this file
// only adds the title screen's frost and never changes the story's text,
// numbers or data.
//
// Title screen: pale frost grows in once from the photo's edges, like frost
// forming on a windscreen, then holds still. One cold colour, behind the
// text, over the photo. Under reduced motion it is drawn complete at once.

import { growFrost } from "./frost-overlay.js";

const LEVEL = 0.85;
const SCALE = 1.5;
const STRENGTH = 1.6; // behind the text, so the lines can be clear

function frostTitle(section) {
  if (section.querySelector(":scope > .motion-frost--story")) return;
  const layer = document.createElement("canvas");
  layer.className = "motion-frost motion-frost--story";
  layer.setAttribute("aria-hidden", "true");
  const photo = section.querySelector(":scope > .st-photo");
  if (photo) photo.after(layer);
  else section.prepend(layer);

  let stop = () => {};
  const draw = (animate) => {
    stop();
    const w = section.clientWidth;
    const h = section.clientHeight;
    if (!w || !h) return;
    stop = growFrost(layer, w, h, { level: LEVEL, scale: SCALE, haze: 0.12, animate, ms: 8000, strength: STRENGTH });
  };
  draw(true);
  layer.classList.add("is-on");

  // A new size: redraw it complete, without growing again.
  let timer = 0;
  window.addEventListener("resize", () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => draw(false), 200);
  });
}

export function initStoryMotion() {
  const story = document.getElementById("story");
  if (!story) return;
  const look = () => {
    const title = document.getElementById("st-title");
    if (title && !story.hidden) frostTitle(title);
  };
  new MutationObserver(look).observe(story, { childList: true, attributes: true, attributeFilter: ["hidden"] });
  look();
}
