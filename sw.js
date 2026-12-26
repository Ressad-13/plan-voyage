// Service worker : l'app s'ouvre hors connexion.
//  * Fichiers de l'app (HTML, CSS, JS) : réseau d'abord (toujours la dernière version), cache si hors ligne.
//  * Photos, icônes et polices : cache d'abord (elles ne changent pas).
//  * API (/api/…), taux, visa, météo, cartes : jamais mis en cache ici (chaque service gère son propre cache
//    avec la date des données, pour ne jamais présenter une vieille donnée comme actuelle).
// À chaque mise en production, augmenter VERSION pour vider les anciens caches.
const VERSION = "pv-2026-12-26b";
const SHELL = [
  "./", "index.html", "manifest.webmanifest", "css/styles.css",
  "css/intro.css", "js/intro.js", "assets/brand/logo-mark.png", "assets/brand/logo-3d.webp", "assets/intro/plane.webp", "assets/intro/plane-shadow.webp",
  "js/logo3d.js", "js/vendor/three/three.module.min.js", "js/vendor/three/GLTFLoader.js", "js/vendor/three/RoomEnvironment.js", "js/vendor/three/BufferGeometryUtils.js", "assets/logo3d/plan-voyage-logo.glb",
  "assets/fonts/CormorantGaramond-italic-latin-ext-0365c5.woff2", "assets/fonts/CormorantGaramond-italic-latin-fe99e3.woff2", "assets/fonts/CormorantGaramond-normal-latin-e99b45.woff2", "assets/fonts/CormorantGaramond-normal-latin-ext-211149.woff2", "assets/fonts/Inter-normal-latin-85f3b6.woff2", "assets/fonts/Inter-normal-latin-ext-8db985.woff2", "assets/fonts/PinyonScript-normal-latin-a437a4.woff2", "assets/fonts/PinyonScript-normal-latin-ext-d3453f.woff2", "assets/fonts/fonts.css",
  "js/data.js", "js/airports.js", "js/combobox.js", "js/places.js", "js/i18n.js", "js/app.js",
  "js/services/registry.js", "js/services/api.js", "js/services/weather.js", "js/services/fx.js", "js/services/visa.js",
  "js/services/stays.js", "js/services/maps.js", "js/services/flights.js", "js/services/account.js", "presentation.html", "css/landing.css", "js/landing.js", "css/film.css", "js/film.js",
  "assets/photos/hero.jpg", "assets/icons/icon-192.png"
];
const STATIC_HOSTS = []; // polices désormais dans assets/fonts/

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function networkFirst(req) {
  const cache = await caches.open(VERSION);
  try {
    // no-cache : toujours revalider auprès du serveur (sinon le cache HTTP sert l'ancienne version jusqu'à 10 min)
    const res = await fetch(req, { cache: "no-cache" });
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (e) {
    return (await cache.match(req, { ignoreSearch: true })) || (req.mode === "navigate" && await cache.match("index.html")) || Response.error();
  }
}
async function cacheFirst(req) {
  const cache = await caches.open(VERSION), hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === "opaque") cache.put(req, res.clone());
  return res;
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (url.pathname.includes("/api/")) return;                        // données du compte : toujours le réseau
    if (/\.(jpg|jpeg|png|svg|webp|glb|woff2)$/i.test(url.pathname)) return e.respondWith(cacheFirst(req));
    return e.respondWith(networkFirst(req));
  }
  if (STATIC_HOSTS.includes(url.hostname)) return e.respondWith(cacheFirst(req));
  // autres origines (API externes, tuiles, bibliothèque de carte) : comportement normal du navigateur
});
