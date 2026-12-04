// Change : vrais taux, appelés directement depuis le navigateur (gratuit, sans clé, CORS ouvert).
//  1. ExchangeRate-API, accès libre (open.er-api.com) : couvre le DZD et le MAD, mis à jour une fois par jour.
//     Conditions : mention de la source avec lien (affichée dans la fiche destination).
//  2. Secours : fawazahmed0/currency-api via jsDelivr (mise à jour quotidienne).
//  3. Hors ligne : dernier taux reçu (moins de 3 jours), toujours affiché avec sa date ;
//     sinon valeurs d'EXEMPLE, étiquetées « donnée d'exemple ».
// Attention DZD : ce sont des taux officiels. En Algérie, le taux du marché parallèle peut être
// très différent ; l'app le signale à côté du taux.
// Autre source (banque centrale, API payante) : Services.register("fx", { rate({from,to}){...} }) avec la même réponse.
(function () {
  const FRESH = 6 * 3600e3, MAX_AGE = 72 * 3600e3;
  // Ordres de grandeur, NON officiels, utilisés seulement si aucun taux réel n'a jamais pu être obtenu.
  const SAMPLE = { DZD: { EUR: 150, MAD: 14, TRY: 3, USD: 138 } };
  const mem = {};

  const fetchJson = async (url) => {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 5000);
    try {
      const r = await fetch(url, { signal: ctl.signal });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } finally { clearTimeout(to); }
  };

  // Chaque source renvoie { rates: { EUR: 0.00667, ... } (unités de devise par 1 base), updatedAt, provider, providerUrl }.
  const SOURCES = [
    async base => {
      const j = await fetchJson("https://open.er-api.com/v6/latest/" + base);
      if (j.result !== "success" || !j.rates) throw new Error("er-api");
      return { rates: j.rates, updatedAt: j.time_last_update_unix * 1000, provider: "ExchangeRate-API", providerUrl: "https://www.exchangerate-api.com" };
    },
    async base => {
      const b = base.toLowerCase();
      const j = await fetchJson("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/" + b + ".json");
      if (!j[b]) throw new Error("currency-api");
      const rates = {}; Object.keys(j[b]).forEach(k => { rates[k.toUpperCase()] = j[b][k]; });
      return { rates, updatedAt: Date.parse(j.date + "T00:00:00Z"), provider: "currency-api", providerUrl: "https://github.com/fawazahmed0/exchange-api" };
    }
  ];

  const readCache = base => { try { return JSON.parse(localStorage.getItem("pv_fx_" + base)); } catch (e) { return null; } };
  const writeCache = (base, t) => { try { localStorage.setItem("pv_fx_" + base, JSON.stringify(t)); } catch (e) {} };

  async function table(base) {
    const cached = mem[base] || readCache(base);
    if (cached && Date.now() - cached.fetchedAt < FRESH) return cached;
    for (const src of SOURCES) {
      try {
        const t = Object.assign(await src(base), { fetchedAt: Date.now() });
        mem[base] = t; writeCache(base, t); return t;
      } catch (e) { /* source suivante */ }
    }
    if (cached && Date.now() - cached.fetchedAt < MAX_AGE) return cached;
    return null;
  }

  Services.register("fx", {
    // → { rate: nombre de {from} pour 1 {to}, from, to, source: "live" | "sample", provider, providerUrl, updatedAt }
    async rate({ from = "DZD", to }) {
      if (from === to) return { rate: 1, from, to, source: "live" };
      const t = await table(from);
      const r = t && t.rates[to];
      if (r > 0) return { rate: 1 / r, from, to, source: "live", provider: t.provider, providerUrl: t.providerUrl, updatedAt: t.updatedAt };
      const s = SAMPLE[from] && SAMPLE[from][to];
      return { rate: s || null, from, to, source: "sample" };
    }
  });
})();
