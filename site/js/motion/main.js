// Motion entry point, loaded after the page's own script on both pages.
// Nothing here is needed to use a page, and every part does nothing when its
// elements are missing, so the same file is safe on index.html and record.html.

import { recording } from "./env.js";
import { initSnow } from "./snow.js";
import { initCountUp } from "./count-up.js";
import { initUmblesMotion } from "./umbles-motion.js";

if (recording) document.documentElement.classList.add("motion-recording");

// The 31-year record (record.html)
initCountUp(document.getElementById("deaths"));

// The Umbles Test (index.html). Sets which screens get snow before it starts.
initUmblesMotion();
const headline = initCountUp(document.getElementById("u-headline"), { fromZero: true });
if (headline) document.addEventListener("umbles:result", () => headline.replay());

initSnow();
