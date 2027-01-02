const CACHE_NAME = "bw-radio-shell-v2";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png"
];

const SHELL_PATH_SET = new Set(
  APP_SHELL.map((path) => new URL(path, self.location.href).pathname)
);
const HTML_PATH_SET = new Set(
  ["./", "./index.html"].map((path) => new URL(path, self.location.href).pathname)
);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (event.request.destination === "audio" || event.request.headers.has("range")) return;

  const url = new URL(event.request.url);
  // Bypass all cross-origin requests (radio streams, search API, external logos)
  if (url.origin !== self.location.origin) return;
  // Only intercept pre-cached static app shell files
  if (!SHELL_PATH_SET.has(url.pathname)) return;

  if (event.request.mode === "navigate" || HTML_PATH_SET.has(url.pathname)) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() =>
          caches.match(event.request).then((cached) => cached || caches.match("./index.html"))
        )
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
