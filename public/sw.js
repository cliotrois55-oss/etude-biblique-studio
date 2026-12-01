// Garde l'appli disponible sans connexion. Change VERSION à chaque mise en ligne.
const VERSION = "v17";
const FICHIERS = [
  "./",
  "index.html",
  "style.css",
  "manifest.webmanifest",
  "js/app.js",
  "js/bloc.js",
  "js/formats.js",
  "consigne-chatgpt.md",
  "js/slide.js",
  "js/zip.js",
  "js/reel/audio.js",
  "js/reel/cairo.js",
  "js/reel/dessin.js",
  "js/reel/decors.js",
  "decors.json",
  "js/reel/mp4lire.js",
  "js/reel/personnages.js",
  "js/reel/reel.js",
  "js/reel/scenes.js",
  "js/reel/video.js",
  "js/vendor/mp4-muxer.mjs",
  "personnages/gabriel.json",
  "personnages/marie.json",
  "personnages/zacharie.json",
  "personnages/index.json",
  "fonts/DejaVuSerif.ttf",
  "fonts/DejaVuSerif-Bold.ttf",
  "fonts/DejaVuSerif-Italic.ttf",
  "fonts/DejaVuSans.ttf",
  "fonts/EBGaramond.woff2",
  "fonts/EBGaramond-Italic.woff2",
  "icons/icon-192.png",
  "icons/icon-512.png",
];

self.addEventListener("install", (e) => {
  // un fichier manquant (ex. personnages en local) ne doit pas empêcher l'installation
  e.waitUntil(caches.open(VERSION)
    .then((c) => Promise.all(FICHIERS.map((f) => c.add(f).catch(() => {}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Réseau d'abord (pour recevoir les mises à jour), cache si pas de connexion.
// Les appels à ElevenLabs ne passent pas par le cache.
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    // « no-cache » : on revalide toujours auprès du serveur, pour ne jamais mélanger d'anciens et de nouveaux fichiers
    fetch(e.request, { cache: "no-cache" })
      .then((r) => {
        const copie = r.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copie));
        return r;
      })
      .catch(() => caches.match(e.request))
  );
});
