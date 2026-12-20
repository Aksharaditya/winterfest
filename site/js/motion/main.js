// Motion entry point, loaded after the page's own scripts on index.html and
// record.html. Nothing here is needed to use a page, and every part does
// nothing when its elements are missing.

import { recording } from "./env.js";
import { initSnow } from "./snow.js";
import { initCountUp } from "./count-up.js";
import { initUmblesMotion } from "./umbles-motion.js";
import { initRecordMotion } from "./record-motion.js";

if (recording) document.documentElement.classList.add("motion-recording");

const isTestPage = Boolean(document.getElementById("u-ring"));

if (isTestPage) {
  // The Umbles Test (index.html). Sets which screens get snow before it starts.
  initUmblesMotion();
  const headline = initCountUp(document.getElementById("u-headline"), { fromZero: true });
  if (headline) document.addEventListener("umbles:result", () => headline.replay());
} else {
  // The 31-year record (record.html). Attach to #deaths now, and again if a
  // restyle renders it later or replaces it, so the count-up keeps working.
  let current = null;
  const attach = () => {
    const el = document.getElementById("deaths");
    if (el && el !== current) {
      current = el;
      initCountUp(el);
    }
  };
  attach();
  if (document.body) new MutationObserver(attach).observe(document.body, { childList: true, subtree: true });
  // Map, bars, accounts and figures.
  initRecordMotion();
}

initSnow();
