// Comptes et synchronisation des voyages via le backend (server/app.py).
// Sans backend, status() renvoie { available: false } et les voyages restent sur l'appareil.
// Format d'un voyage synchronisé : { id, updatedAt (ms), deleted, data: { dest, d1, d2, trav, budget } }.
// Fusion : pour chaque id, la version la plus récente (updatedAt) gagne, côté serveur comme côté client.
Services.register("account", {
  async status() {
    const h = await Api.health();
    if (!h || !h.accounts) return { available: false, user: null, mail: false };
    if (!Api.getToken()) return { available: true, user: null, mail: !!h.mail };
    try { const j = await Api.req("GET", "/api/me"); return { available: true, user: j.user, mail: !!h.mail }; }
    catch (e) { return { available: true, user: null, mail: !!h.mail }; }
  },
  async register({ email, password, lang }) {
    const j = await Api.req("POST", "/api/auth/register", { email, password, lang });
    Api.setToken(j.token); return j.user;
  },
  async login({ email, password }) {
    const j = await Api.req("POST", "/api/auth/login", { email, password });
    Api.setToken(j.token); return j.user;
  },
  async logout() {
    try { await Api.req("POST", "/api/auth/logout"); } catch (e) {}
    Api.setToken(null);
  },
  // Mot de passe oublié : envoie un lien {site}/#reset=<jeton> (même réponse si l'e-mail est inconnu).
  async forgot({ email, lang }) { await Api.req("POST", "/api/auth/forgot", { email, lang }); },
  async reset({ token, password }) {
    const j = await Api.req("POST", "/api/auth/reset", { token, password });
    Api.setToken(j.token); return j.user;
  },
  async verify({ token }) { await Api.req("POST", "/api/auth/verify", { token }); },
  async resendVerification({ lang }) { await Api.req("POST", "/api/auth/resend-verification", { lang }); },
  async deleteAccount() {
    await Api.req("DELETE", "/api/me"); Api.setToken(null);
  },
  // Envoie tous les voyages locaux (y compris suppressions), renvoie l'état fusionné du serveur.
  async sync(localTrips) {
    const j = await Api.req("PUT", "/api/trips", { trips: localTrips });
    return { trips: j.trips, at: Date.now() };
  }
});
