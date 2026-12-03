// Client du backend (server/app.py). Si le front est servi sans backend (python3 -m http.server,
// hébergement statique), health() renvoie null et l'app reste en mode local : rien ne casse.
// Backend sur une autre origine : définir window.PV_API_BASE = "https://api.exemple.com" avant ce script.
window.Api = (function () {
  const BASE = (window.PV_API_BASE || "").replace(/\/$/, "");
  const KEY = "pv_token";
  let healthP = null;
  const getToken = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const setToken = v => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch (e) {} };

  async function req(method, path, body, timeout = 15000) {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), timeout);
    const headers = { "Accept": "application/json" }, tok = getToken();
    if (tok) headers.Authorization = "Bearer " + tok;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    try {
      const r = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: ctl.signal });
      const type = r.headers.get("content-type") || "";
      const j = type.includes("application/json") ? await r.json() : null;
      if (!j) throw Object.assign(new Error("no_backend"), { status: r.status, code: "no_backend" });
      if (!r.ok) {
        if (r.status === 401 && tok) setToken(null);
        throw Object.assign(new Error(j.error || "http_" + r.status), { status: r.status, code: j.error });
      }
      return j;
    } finally { clearTimeout(to); }
  }

  return {
    req, getToken, setToken,
    resetHealth() { healthP = null; },
    // { ok, accounts, flights: "production" | "test" | null } ou null si aucun backend
    health() {
      healthP = healthP || req("GET", "/api/health", undefined, 4000).catch(() => null);
      return healthP;
    }
  };
})();
