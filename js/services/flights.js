// Vols.
//  * links()  : lien de recherche réel Google Flights (toujours disponible, aucune clé).
//  * search() : prix et horaires via l'API Amadeus, appelée par le backend (server/app.py) pour que
//               les clés ne soient jamais dans le navigateur.
// Mode de repli : sans backend, sans clés Amadeus, sans dates ou en cas d'erreur, search() renvoie
// { status: "unavailable" | "need_dates" | "error" } et l'app n'affiche que le lien Google Flights.
// Aucun prix inventé : seuls des résultats renvoyés par l'API sont affichés, étiquetés
// « En direct » (production) ou « Test Amadeus, non réel » (environnement de test).
// Autre fournisseur : réimplémenter search() avec la même forme de réponse et Services.register("flights", …).
(function () {
  const iataCache = {};
  // Nom tapé ou choisi dans les suggestions : « Alger (ALG) », « ALG », « Alger » (liste js/airports.js), sinon API.
  const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  function localIata(p) {
    const m = /\(([A-Z]{3})\)\s*$/.exec(p); if (m) return m[1];
    const n = norm(p), a = (window.AIRPORTS || []).find(x => x[2].split("|").some(y => norm(y) === n));
    return a ? a[0] : null;
  }
  async function resolveIata(place) {
    const p = String(place || "").trim();
    if (/^[A-Za-z]{3}$/.test(p)) return p.toUpperCase();
    const loc = localIata(p); if (loc) return loc;
    if (p.length < 2) return null;
    const k = p.toLowerCase();
    if (!(k in iataCache)) {
      iataCache[k] = Api.req("GET", "/api/flights/locations?keyword=" + encodeURIComponent(p))
        .then(j => (j.locations.find(l => l.type === "CITY") || j.locations[0] || {}).iata || null)
        .catch(e => { delete iataCache[k]; throw e; });
    }
    return iataCache[k];
  }

  Services.register("flights", {
    links({ from, to, d1, d2 }) {
      from = localIata(String(from || "")) || from;
      const q = "Flights from " + from + " to " + to + (d1 ? " on " + d1 : "") + (d1 && d2 ? " returning " + d2 : "");
      return { google: "https://www.google.com/travel/flights?q=" + encodeURIComponent(q) };
    },

    // Suggestions de lieux par l'API de vols (si le backend est configuré) : [{ iata, name, type, country }].
    async suggest(q) {
      const h = await Api.health();
      if (!h || !h.flights || String(q).trim().length < 3) return [];
      const j = await Api.req("GET", "/api/flights/locations?keyword=" + encodeURIComponent(String(q).trim()), undefined, 6000);
      return j.locations || [];
    },
    // Google Flights : le code entre parenthèses est retiré du texte (« Alger (ALG) » → « ALG »).
    // { from: "Djerba" | "DJE", toIata: "JTR", d1, d2, adults, currency }
    // → { status: "ok", offers: [...], source: "live" | "test", fetchedAt } ou { status: "unavailable" | "need_dates" | "no_origin" | "error" }
    async search({ from, toIata, d1, d2, adults, currency }) {
      const h = await Api.health();
      if (!h || !h.flights) return { status: "unavailable" };
      if (!d1) return { status: "need_dates" };
      try {
        const origin = await resolveIata(from);
        if (!origin || !toIata) return { status: "no_origin" };
        const qs = new URLSearchParams({ origin, destination: toIata, departureDate: d1, adults: String(Math.max(1, +adults || 1)), currency: currency || "EUR" });
        if (d2 && d2 > d1) qs.set("returnDate", d2);
        const j = await Api.req("GET", "/api/flights/search?" + qs, undefined, 30000);
        return { status: "ok", offers: j.offers, source: j.env === "production" ? "live" : "test", fetchedAt: j.fetchedAt, origin };
      } catch (e) { return { status: "error" }; }
    }
  });
})();
