const CACHE_NAME = "sis-cache-v34"; // change la version pour forcer la mise à jour chez tout le monde
const urlsToCache = [
  "index.html",
  "classement.html",
  "envoyer.html",
  "voir.html",
  "compte.html",
  "pays.html",
  "app-nav.js",
  "bottom-nav.js",
  "leaderboard-utils.js",
  "share-canvas.js",
  "share-export.js",
  "sis-cache.js",
  "sis-bundle.js",
  "sis-ui.js",
  "sis-ui-extras.js",
  "sis-vault.js",
  "sis-account.js",
  "sis-ui.css",
  "leaderboard-sync.js",
  "firebase-config.js",
  "geo-country.js",
  "theme.js",
  "avis.html",
  "demarrer.html",
  "ajouter.html",
  "salons.html",
  "conditions.html",
  "politiques.html",
  "propos.html",
  "icon.svg",
  "icon-192.png",
  "icon-512.png",
  "favicon-32.png",
  "apple-touch-icon.png",
  "manifest.json"
];

// INSTALL : mise en cache direct
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(urlsToCache);
    })
  );
  self.skipWaiting(); // active direct
});

// ACTIVATE : nettoie anciens caches
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      );
    })
  );
  self.clients.claim();
});

// FETCH
self.addEventListener("fetch", event => {
  const req = event.request;

  // Les envois (POST, etc.) ne passent jamais par le cache
  if (req.method !== "GET") return;

  const isPage = req.mode === "navigate" || (req.headers.get("accept") || "").includes("text/html");

  if (isPage) {
    // Pages : réseau d'abord (toujours la dernière version), cache en secours hors ligne
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then(r => r || caches.match("index.html")))
    );
    return;
  }

  // Images, scripts, polices : cache d'abord, sinon réseau
  event.respondWith(
    caches.match(req).then(response => response || fetch(req))
  );
});
