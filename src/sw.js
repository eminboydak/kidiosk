// kidiosk service worker: network-first, cache as the offline fallback.
//
// Network-first is deliberate: the served build live-reloads when files
// change, and a cache-first shell would fight it (stale asset → version
// mismatch → reload loop). The cache is what keeps the game playable once
// the server is gone.
//
// Bump CACHE whenever the precache list changes; old caches die on activate.

const CACHE = "kidiosk-v5";

const PRECACHE = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "styles.css",
  "main.js",
  "engine/audio.js",
  "engine/bg.js",
  "engine/keyboard-ui.js",
  "engine/particles.js",
  "engine/pwa.js",
  "engine/reload.js",
  "engine/scene.js",
  "engine/input/index.js",
  "engine/input/gamepad.js",
  "engine/input/keyboard.js",
  "engine/input/pointer.js",
  "game/animals.js",
  "game/bubbles.js",
  "game/cars.js",
  "game/menu.js",
  "game/peekaboo.js",
  "game/piano.js",
  "game/stars.js",
  "assets/engine.mp3",
  "assets/horn.mp3",
  "assets/animals/cat.mp3",
  "assets/animals/cow.mp3",
  "assets/animals/dog.mp3",
  "assets/animals/duck.mp3",
  "assets/animals/elephant.mp3",
  "assets/animals/frog.mp3",
  "assets/animals/goat.mp3",
  "assets/animals/horse.mp3",
  "assets/animals/pig.mp3",
  "assets/animals/rooster.mp3",
  "assets/animals/sheep.mp3",
  "icons/icon.svg",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/__")) return; // live-reload endpoint: never cache

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then((hit) => hit ?? caches.match("index.html"))),
  );
});
