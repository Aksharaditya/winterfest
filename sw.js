// Service worker: lets the test open with no signal after one visit.
//
// Network first: when there is a connection, every request goes to the
// network and the fresh copy is saved. Only when the network fails is the
// saved copy used. So an online visitor never gets a stale page from here.

const CACHE = "umbles-v41";
const CORE = [
  "./",
  "index.html",
  "app.html",
  "css/story.css",
  "js/story.js",
  "js/story-wall.js",
  "css/story-wall.css",
  "data/people.json",
  "record.html",
  "frost.html",
  "car.html",
  "crew.html",
  "css/frost.css",
  "css/car.css",
  "css/crew.css",
  "js/frost.js",
  "js/frost-calc.js",
  "js/car.js",
  "js/car-timer.js",
  "js/crew.js",
  "js/crew-store.js",
  "js/umbles-crew.js",
  "data/frost.json",
  "data/car.json",
  "method.html",
  "js/umbles.js",
  "js/umbles-score.js",
  "js/umbles-extras.js",
  "js/umbles-history.js",
  "js/app.js",
  "data/states.json",
  "data/guidance.json",
  "fonts/GeistSerif-Regular.woff2",
  "fonts/GeistMono-Variable.woff2",
  "fonts/Inter-Variable.woff2",
  "fonts/InstrumentSerif-Italic.woff2",
  "css/test.css",
  "css/pages.css",
  "css/motion.css",
  "js/motion/main.js",
  "js/motion/env.js",
  "js/motion/snow.js",
  "js/motion/count-up.js",
  "js/motion/umbles-motion.js",
  "js/motion/reveal.js",
  "js/motion/record-motion.js",
  "js/motion/scramble.js",
  "js/motion/frost-overlay.js",
  "js/motion/condensation.js",
  "js/motion/frost-crystal.js",
  "js/motion/frost-order.js",
  "js/motion/frost-pages.js",
  "js/motion/story-motion.js",
  "css/frostfx.css",
  "img/qr-live.svg",
  "img/icon.svg",
  "img/us-states.svg",
  "img/icon-192.png",
  "img/apple-touch-icon.png",
  "manifest.webmanifest",
];

self.addEventListener("install", (event) => {
  // Save what we can; one missing file must not stop the rest.
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.allSettled(CORE.map((url) => cache.add(url))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// Network first, but on a weak signal do not wait for ever: if a saved copy
// exists and the network has not answered in four seconds, use the saved copy.
async function answer(request) {
  const saved = await caches.match(request, { ignoreSearch: true });
  const fresh = fetch(request).then((response) => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(request, copy));
    }
    return response;
  });
  if (!saved) return fresh.catch(() => Response.error());
  const slow = new Promise((resolve) => setTimeout(() => resolve(saved), 4000));
  return Promise.race([fresh.catch(() => saved), slow]);
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  if (new URL(request.url).origin !== self.location.origin) return; // leave other sites alone
  event.respondWith(answer(request));
});
