// Motion entry point, loaded after the page's own scripts on the app pages
// (app.html, frost.html, car.html, crew.html) and record.html. Nothing here is
// needed to use a page, and every part does nothing when its elements are
// missing.

import { recording } from "./env.js";
import { initSnow } from "./snow.js";
import { initCountUp } from "./count-up.js";
import { initUmblesMotion } from "./umbles-motion.js";
import { initRecordMotion } from "./record-motion.js";
import { initFrostOverlay } from "./frost-overlay.js";
import { initStartCondensation } from "./condensation.js";
import { initTestCrystal, initLoadingCrystal } from "./frost-crystal.js";
import { initOrderMotion } from "./frost-order.js";
import { settleTab, initFrostClock, initEngineBreath, riseToolPage, drawTicks, openFolds } from "./frost-pages.js";
import { initStoryMotion } from "./story-motion.js";

if (recording) document.documentElement.classList.add("motion-recording");

// iPhone Safari only shows :active (the press feedback) when the page listens
// for touches. Passive, so it never delays a tap or a scroll.
document.addEventListener("touchstart", () => {}, { passive: true });

// The frost styles live in their own file; load it once, from next to this one.
if (!document.querySelector('link[href*="frostfx.css"]')) {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = new URL("../../css/frostfx.css?v=6", import.meta.url).href;
  document.head.append(link);
}

const isTestPage = Boolean(document.getElementById("u-ring"));
const isRecordPage = Boolean(document.getElementById("app"));

if (isTestPage) {
  // The Umbles Test (app.html). Sets which screens get snow before it starts.
  initUmblesMotion();
  initFrostOverlay();
  initStartCondensation();
  initTestCrystal();
  initOrderMotion();
  const headline = initCountUp(document.getElementById("u-headline"), { fromZero: true });
  if (headline) document.addEventListener("umbles:result", () => headline.replay());
} else if (isRecordPage) {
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
  initLoadingCrystal();
}

// The app's tab bar and tool pages (each does nothing where its parts are missing).
settleTab();
initFrostClock();
initEngineBreath();
riseToolPage();
drawTicks();
openFolds();
// The website's story (index.html).
initStoryMotion();

// Snow only behind the test and the record; the tool pages stay still.
if (isTestPage || isRecordPage) initSnow();
