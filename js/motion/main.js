// Motion entry point. Loaded after app.js; nothing here is needed to use the page.

import { recording } from "./env.js";
import { initSnow } from "./snow.js";
import { initCountUp } from "./count-up.js";

if (recording) document.documentElement.classList.add("motion-recording");

initCountUp(document.getElementById("deaths"));
initSnow();
