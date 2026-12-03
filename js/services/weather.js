// Météo : Open-Meteo (gratuit, sans clé) ; si le réseau échoue, valeur d'exemple clairement étiquetée.
(function () {
  function toCondition(code) {
    if (code === 0 || code === 1) return "clear";
    if (code >= 51 && code <= 67 || code >= 80 && code <= 82 || code >= 95) return "rain";
    return "cloud";
  }
  function sample(dest) {
    const m = new Date().getMonth() + 1, inSeason = m >= dest.months[0] && m <= dest.months[1];
    return { tempC: inSeason ? 24 : 14, condition: inSeason ? "clear" : "cloud", source: "sample" };
  }
  Services.register("weather", {
    async current(dest) {
      try {
        const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 4000);
        const url = "https://api.open-meteo.com/v1/forecast?latitude=" + dest.lat + "&longitude=" + dest.lon + "&current=temperature_2m,weather_code";
        const r = await fetch(url, { signal: ctl.signal }); clearTimeout(to);
        if (!r.ok) throw new Error("HTTP " + r.status);
        const j = await r.json();
        return { tempC: Math.round(j.current.temperature_2m), condition: toCondition(j.current.weather_code), source: "live" };
      } catch (e) { return sample(dest); }
    }
  });
})();
