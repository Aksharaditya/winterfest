// Service worker: lets the test open with no signal after one visit.
//
// Network first: when there is a connection, every request goes to the
// network and the fresh copy is saved. Only when the network fails is the
// saved copy used. So an online visitor never gets a stale page from here.

const CACHE = "umbles-v5";
const CORE = [
  "./",
  "index.html",
  "record.html",
  "method.html",
  "js/umbles.js",
  "js/umbles-score.js",
  "js/umbles-extras.js",
  "js/umbles-history.js",
  "js/app.js",
  "data/states.json",
  "data/guidance.json",
  "css/test.css",
  "css/pages.css",
  "css/motion.css",
  "js/motion/main.js",
  "js/motion/env.js",
  "js/motion/snow.js",
  "js/motion/count-up.js",
  "js/motion/umbles-motion.js",
  "img/qr-live.svg",
  "fonts/FiraSans-Regular.woff2",
  "fonts/FiraSans-Medium.woff2",
  "fonts/FiraSansCompressed-ExtraBold.woff2",
  "fonts/FiraMono-Medium.woff2",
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

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  if (new URL(request.url).origin !== self.location.origin) return; // leave other sites alone
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() =>
        caches.match(request, { ignoreSearch: true }).then((saved) => saved || Response.error())),
  );
});
