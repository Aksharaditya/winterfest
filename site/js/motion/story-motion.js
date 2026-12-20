// Motion for the website's story (index.html). story.js builds the story
// from the data and already reveals each screen as it scrolls in; this file
// only adds the title screen's frosted edge and never changes the story's
// text, numbers or data.
//
// Title screen: a soft pale frost at the corners and edges of the photo, like
// condensation on a windscreen. No lines. It fades in once and stays still,
// behind the text.

import { frostEdge } from "./frost-overlay.js";

function frostTitle(section) {
  if (section.querySelector(":scope > .motion-frost-edge")) return;
  const edge = frostEdge("motion-frost-edge--story");
  const photo = section.querySelector(":scope > .st-photo");
  if (photo) photo.after(edge);
  else section.prepend(edge);
  edge.classList.add("is-on");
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
