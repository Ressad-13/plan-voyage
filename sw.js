// Service worker : l'app s'ouvre hors connexion.
//  * Fichiers de l'app (HTML, CSS, JS) : réseau d'abord (toujours la dernière version), cache si hors ligne.
//  * Photos, icônes et polices : cache d'abord (elles ne changent pas).
//  * API (/api/…), taux, visa, météo, cartes : jamais mis en cache ici (chaque service gère son propre cache
//    avec la date des données, pour ne jamais présenter une vieille donnée comme actuelle).
// À chaque mise en production, augmenter VERSION pour vider les anciens caches.
const VERSION = "pv-2026-12-22m";
const SHELL = [
  "./", "index.html", "manifest.webmanifest", "css/styles.css",
  "css/intro.css", "js/intro.js", "assets/brand/logo-mark.png", "assets/brand/logo-3d.webp", "assets/intro/plane.webp", "assets/intro/plane-shadow.webp",
  "js/data.js", "js/airports.js", "js/combobox.js", "js/places.js", "js/i18n.js", "js/app.js",
  "js/services/registry.js", "js/services/api.js", "js/services/weather.js", "js/services/fx.js", "js/services/visa.js",
  "js/services/stays.js", "js/services/maps.js", "js/services/flights.js", "js/services/account.js", "presentation.html", "css/landing.css", "js/landing.js",
  "assets/photos/hero.jpg", "assets/icons/icon-192.png"
];
const STATIC_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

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
    if (/\.(jpg|jpeg|png|svg|webp|glb)$/i.test(url.pathname)) return e.respondWith(cacheFirst(req));
    return e.respondWith(networkFirst(req));
  }
  if (STATIC_HOSTS.includes(url.hostname)) return e.respondWith(cacheFirst(req));
  // autres origines (API externes, tuiles, bibliothèque de carte) : comportement normal du navigateur
});
