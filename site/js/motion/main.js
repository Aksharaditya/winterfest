// Motion entry point. Loaded after the page's own script; nothing here is
// needed to use the page, and every part checks that its elements exist.

import { recording } from "./env.js";
import { initSnow } from "./snow.js";
import { initCountUp } from "./count-up.js";
import { initUmblesMotion } from "./umbles-motion.js";

if (recording) document.documentElement.classList.add("motion-recording");

// The record page (index.html)
initCountUp(document.getElementById("deaths"));

// The Umbles Test (umbles.html). Sets which screens get snow before it starts.
initUmblesMotion();
initCountUp(document.getElementById("u-headline"), { fromZero: true });

initSnow();
