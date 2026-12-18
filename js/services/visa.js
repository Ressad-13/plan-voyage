// Visa : jeu de données ouvert « Passport Index Data » (licence MIT, collecté sur passportindex.org),
// lu depuis jsDelivr (gratuit, sans clé, CORS ouvert). Ce n'est PAS une source officielle :
// l'app l'étiquette « Indicatif », affiche la date des données et renvoie vers le site officiel du pays.
// Le fichier complet (~370 Ko) n'est téléchargé qu'une fois ; seule la ligne de la nationalité est gardée
// sur l'appareil (rafraîchie tous les 7 jours, utilisable hors ligne jusqu'à 60 jours).
// Sans réseau ni cache : statut « à vérifier », étiqueté « donnée d'exemple ».
// Autre fournisseur (API visa payante, base officielle) : Services.register("visa", { check(){...} }) avec la même réponse.
(function () {
  const REPO = "https://cdn.jsdelivr.net/gh/imorte/passport-index-data@main/";
  const PROVIDER = "Passport Index Data", PROVIDER_URL = "https://github.com/imorte/passport-index-data";
  const FRESH = 7 * 864e5, MAX_AGE = 60 * 864e5;
  const pending = {};  // un téléchargement en cours par nationalité

  const fetchText = async (url, ms) => {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), ms);
    try { const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error("HTTP " + r.status); return await r.text(); }
    finally { clearTimeout(to); }
  };
  const readCache = nat => { try { return JSON.parse(localStorage.getItem("pv_visa_" + nat)); } catch (e) { return null; } };
  const writeCache = (nat, v) => { try { localStorage.setItem("pv_visa_" + nat, JSON.stringify(v)); } catch (e) {} };

  // Télécharge la matrice (passeport × destination) et renvoie la ligne d'une nationalité.
  async function download(nat) {
    const [csv, readme] = await Promise.all([
      fetchText(REPO + "passport-index-matrix-iso2.csv", 15000),
      fetchText(REPO + "README.md", 8000).catch(() => "")
    ]);
    const lines = csv.split(/\r?\n/), head = lines[0].split(",");
    const line = lines.find(l => l.slice(0, 3) === nat + ",");
    if (!line || head[0] !== "Passport") throw new Error("visa data");
    const cells = line.split(","), row = {};
    head.forEach((cc, i) => { if (i) row[cc] = cells[i]; });
    const m = /Last updated:\s*\**([^*\n]+)\**/i.exec(readme);
    const updated = m ? Date.parse(m[1].trim() + " 12:00 UTC") || null : null;
    return { row, updated, fetchedAt: Date.now() };
  }

  async function rowFor(nat) {
    const cached = readCache(nat);
    if (cached && Date.now() - cached.fetchedAt < FRESH) return cached;
    try {
      pending[nat] = pending[nat] || download(nat).finally(() => { delete pending[nat]; });
      const v = await pending[nat]; writeCache(nat, v); return v;
    } catch (e) {
      return cached && Date.now() - cached.fetchedAt < MAX_AGE ? cached : null;
    }
  }

  // Valeur brute du jeu de données → statut normalisé (clé i18n "visa_<statut>").
  function normalize(v) {
    if (v === "-1") return { status: "same" };
    if (/^\d+$/.test(v)) return { status: "visa_free", days: +v };
    return { status: ({ "visa free": "visa_free", "visa on arrival": "on_arrival", "eta": "eta", "e-visa": "e_visa",
      "visa required": "required", "no admission": "no_admission" })[v] || "unknown" };
  }

  Services.register("visa", {
    // { nationality: "DZ", cc: "GR", officialUrl } →
    // { status, days?, source: "indicative" | "sample", provider?, providerUrl?, updatedAt?, officialUrl }
    async check({ nationality, cc, officialUrl }) {
      const nat = String(nationality || "").toUpperCase();
      if (/^[A-Z]{2}$/.test(nat)) {
        const data = await rowFor(nat);
        const v = data && data.row[cc];
        if (v) return Object.assign(normalize(v), { source: "indicative", provider: PROVIDER, providerUrl: PROVIDER_URL, updatedAt: data.updated, officialUrl });
      }
      return { status: "unknown", source: "sample", officialUrl };
    }
  });
})();
