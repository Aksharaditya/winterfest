// Motion for the website's story (index.html). story.js builds the story
// from the data and already reveals each screen as it scrolls in; this file
// only adds condensation to the title screen's glass and never changes the
// story's text, numbers or data.

import { condensation } from "./condensation.js";

function glassTitle(section) {
  if (section.querySelector(":scope > .motion-glass")) return;
  condensation(section, { before: section.querySelector(":scope > .st-photo") });
}

export function initStoryMotion() {
  const story = document.getElementById("story");
  if (!story) return;
  const look = () => {
    const title = document.getElementById("st-title");
    if (title && !story.hidden) glassTitle(title);
  };
  new MutationObserver(look).observe(story, { childList: true, attributes: true, attributeFilter: ["hidden"] });
  look();
}
