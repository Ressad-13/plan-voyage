(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const store = {
    get(k, d) { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = n => new Intl.NumberFormat("fr-FR").format(Math.round(n)).replace(/[  ]/g, " ");

  const reduceMotion = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const LANGS = ["fr", "en", "es", "de", "it", "ar"];
  let lang = store.get("pv_lang", "fr"); if (!LANGS.includes(lang)) lang = "fr";
  let theme = store.get("pv_theme", "dark");
  let step = 1, selected = new Set(["beach", "culture"]), currentDest = null, sheetToken = 0;
  const plan = { nat: "DZ", from: "Djerba", trav: 2, d1: "", d2: "", budget: 200000, dest: DESTINATIONS[0].id };
  // Profil (nationalité, départ, voyageurs) gardé sur l'appareil ; ancienne nationalité en texte → DZ.
  try { const pr = JSON.parse(store.get("pv_profile", "{}")) || {}; Object.assign(plan, { from: pr.from || plan.from, trav: +pr.trav || plan.trav, nat: /^[A-Z]{2}$/.test(pr.nat) ? pr.nat : plan.nat }); } catch (e) {}
  const destById = id => DESTINATIONS.find(x => x.id === id) || DESTINATIONS[0];
  const t = k => (I18N[lang] && I18N[lang][k]) || I18N.fr[k] || k;
  const L = o => o[lang] || o.fr;
  const country = cc => { try { return new Intl.DisplayNames([lang], { type: "region" }).of(cc); } catch (e) { return cc; } };
  const month = m => { try { return new Intl.DateTimeFormat(lang, { month: "long" }).format(new Date(2026, m - 1, 1)); } catch (e) { return m; } };

  /* ---------- i18n + RTL + thème ---------- */
  function applyLang() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    $$("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
    $("#langLabel").textContent = lang.toUpperCase();
    $("#stepLabel").textContent = t("step").replace("{n}", step);
    $("#nextBtn").textContent = step === 3 ? t("create") : t("next");
    $$("#interestChips,#planChips").forEach(renderChips);
    renderCards();
    if (sheet.classList.contains("open") && currentDest) openSheet(currentDest);
    if ($("#s-budget").classList.contains("active")) animateBudget();
    if (tripBuilt) renderTrip();
    renderSaved();
    renderCredits();
    renderAccount();
    renderNatSelect();
    renderProfile();
    moveIndicator();
  }
  function applyTheme() {
    document.documentElement.dataset.theme = theme;
    $("#themeBtn use").setAttribute("href", theme === "dark" ? "#i-moon" : "#i-sun");
  }
  $("#langBtn").onclick = () => { lang = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length]; store.set("pv_lang", lang); applyLang(); };
  $("#themeBtn").onclick = () => { theme = theme === "dark" ? "light" : "dark"; store.set("pv_theme", theme); applyTheme(); };

  /* ---------- Navigation ---------- */
  function go(name) {
    $$(".screen").forEach(s => s.classList.toggle("active", s.dataset.screen === name));
    $$(".nav button").forEach(b => b.classList.toggle("active", b.dataset.go === name));
    window.scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" });
    moveIndicator();
    if (name === "budget") animateBudget();
    observeReveals();
  }
  function moveIndicator() {
    const b = $(".nav button.active"), ind = $("#navInd");
    if (!b) return;
    ind.style.width = b.offsetWidth - 8 + "px";
    if (document.dir === "rtl") {
      ind.style.left = "auto"; ind.style.right = "0";
      ind.style.transform = "translateX(" + -(b.parentElement.offsetWidth - b.offsetLeft - b.offsetWidth + 4) + "px)";
    } else {
      ind.style.right = "auto"; ind.style.left = "0";
      ind.style.transform = "translateX(" + (b.offsetLeft + 4) + "px)";
    }
  }
  $$(".nav button").forEach(b => b.onclick = () => go(b.dataset.go));
  window.addEventListener("resize", moveIndicator);
  $("#searchBtn").onclick = () => go("plan");

  /* ---------- Chips ---------- */
  function renderChips(el) {
    el.innerHTML = "";
    INTERESTS.forEach(key => {
      const c = document.createElement("button");
      c.type = "button"; c.className = "chip" + (selected.has(key) ? " on" : ""); c.textContent = t("int_" + key);
      c.setAttribute("aria-pressed", selected.has(key));
      c.onclick = () => { selected.has(key) ? selected.delete(key) : selected.add(key); $$("#interestChips,#planChips").forEach(renderChips); };
      el.appendChild(c);
    });
  }

  /* ---------- Cartes destination (flou → net) ---------- */
  function renderCards() {
    const box = $("#cards"); box.innerHTML = "";
    DESTINATIONS.forEach((d, i) => {
      const b = document.createElement("button");
      b.className = "card reveal in"; b.style.transitionDelay = i * 80 + "ms";
      b.innerHTML = '<div class="ph" style="background-image:' + d.gradient + '"><img alt="' + esc(L(d.name)) + '" loading="lazy" src="' + d.photo + '"></div>' +
        '<div class="t serif">' + esc(L(d.name)) + '</div><div class="muted small">' + esc(country(d.cc)) + "</div>";
      const img = $("img", b);
      img.onload = () => img.classList.add("loaded");
      img.onerror = () => img.remove();
      b.onclick = () => openSheet(d);
      box.appendChild(b);
    });
  }

  /* ---------- Icônes météo animées ---------- */
  function wxIcon(c) {
    if (c === "clear") return '<span class="wx wx-sun"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><g class="rays"><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/></g></svg></span>';
    if (c === "rain") return '<span class="wx wx-rain"><svg viewBox="0 0 24 24"><path d="M7 14a4 4 0 010-8 5 5 0 019.6 1A3.5 3.5 0 0116.5 14z"/><path class="drop" d="M8 17v2"/><path class="drop" d="M12 17v3"/><path class="drop" d="M16 17v2"/></svg></span>';
    return '<span class="wx wx-cloud"><svg viewBox="0 0 24 24"><path d="M7 18a4 4 0 010-8 5 5 0 019.6 1A3.5 3.5 0 0116.5 18z"/></svg></span>';
  }
  // live = donnée réelle en direct ; test = environnement de test Amadeus (non réel) ; sinon donnée d'exemple
  const tag = src => '<span class="tag ' + (src === "live" ? "live" : "") + '">' + t(src === "live" ? "live" : src === "test" ? "test_data" : src === "indicative" ? "indicative_tag" : "sample") + "</span>";

  /* ---------- Crédits photos (licences CC BY-SA : auteur + licence + lien obligatoires) ---------- */
  function creditPlace(c) { return c.dest ? L(destById(c.dest).name) : L(c.place || { fr: "" }); }
  function setCredit(el, key) {
    const c = window.PHOTO_CREDITS && PHOTO_CREDITS[key];
    if (!el) return;
    if (!c) { el.textContent = ""; el.removeAttribute("href"); return; }
    el.textContent = t("photo_by").replace("{a}", c.author) + " · " + c.license;
    el.href = c.source;
  }
  function renderCredits() {
    setCredit($("#heroCredit"), "hero");
    setCredit($("#tripCredit"), tripBuilt ? plan.dest : "trip");
    const box = $("#credits"); if (!box || !window.PHOTO_CREDITS) return;
    const a = (href, txt) => '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(txt) + "</a>";
    box.innerHTML = Object.values(PHOTO_CREDITS).map(c =>
      "<li><b>" + esc(creditPlace(c)) + "</b> · " + esc(c.author) + "<br>" + a(c.source, "Wikimedia Commons") + " · " + a(c.licenseUrl, c.license) + "</li>").join("");
  }

  /* ---------- Carte 3D intégrée (MapLibre + OpenStreetMap, chargée à la demande) ---------- */
  let mlPromise = null, mapObj = null;
  function loadMapLib() {
    if (window.maplibregl) return Promise.resolve();
    if (mlPromise) return mlPromise;
    mlPromise = new Promise((res, rej) => {
      // Intégrité (SRI) : le navigateur refuse le fichier s'il ne correspond pas exactement à la version 4.7.1 publiée.
      const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css";
      l.integrity = "sha384-MinO0mNliZ3vwppuPOUnGa+iq619pfMhLVUXfC4LHwSCvF9H+6P/KO4Q7qBOYV5V"; l.crossOrigin = "anonymous"; document.head.appendChild(l);
      const s = document.createElement("script"); s.src = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js";
      s.integrity = "sha384-SYKAG6cglRMN0RVvhNeBY0r3FYKNOJtznwA0v7B5Vp9tr31xAHsZC0DqkQ/pZDmj"; s.crossOrigin = "anonymous";
      s.onload = res; s.onerror = () => { mlPromise = null; rej(new Error("map lib")); }; document.head.appendChild(s);
    });
    return mlPromise;
  }
  function destroyMap() { if (mapObj) { try { mapObj.remove(); } catch (e) {} mapObj = null; } }
  async function showMap(d) {
    const box = $("#sheetMap"); destroyMap(); box.hidden = false; box.setAttribute("aria-label", t("map_hint"));
    try {
      await loadMapLib();
      if (!sheet.classList.contains("open") || currentDest !== d) return;
      mapObj = new maplibregl.Map({
        container: box, center: [d.lon, d.lat], zoom: 11, pitch: 60, bearing: -20, cooperativeGestures: true,
        style: { version: 8, sources: { osm: { type: "raster", tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"], tileSize: 256, attribution: "© OpenStreetMap" } }, layers: [{ id: "osm", type: "raster", source: "osm" }] }
      });
      new maplibregl.Marker({ color: "#D8B26E" }).setLngLat([d.lon, d.lat]).addTo(mapObj);
    } catch (e) { box.hidden = true; }
  }

  /* ---------- Fiche destination (bottom sheet) + services ---------- */
  const sheet = $("#sheet"), scrim = $("#scrim");
  let lastFocus = null;
  async function openSheet(d) {
    currentDest = d;
    const token = ++sheetToken, name = L(d.name);
    $("#sheetTitle").textContent = name + ", " + country(d.cc);
    $("#sheetText").textContent = L(d.text);
    $("#sheetPhoto").style.backgroundImage = "url('" + d.photo + "')," + d.gradient;
    setCredit($("#sheetCredit"), d.id);
    const row = (lab, val) => '<li><span class="lab">' + lab + '</span><span class="val">' + val + "</span></li>";
    $("#sheetFxNote").innerHTML = ""; $("#sheetVisaNote").innerHTML = "";
    $("#sheetInfo").innerHTML = row(t("best_period"), month(d.months[0]) + " – " + month(d.months[1])) +
      '<li><div class="skeleton" style="height:44px;width:100%;margin:0"></div></li>';
    if (!sheet.classList.contains("open")) lastFocus = document.activeElement;
    sheet.classList.add("open"); scrim.classList.add("open");
    $("#sheetTitle").focus({ preventScroll: true });
    showMap(d);

    const [wx, fx, visa] = await Promise.allSettled([
      Services.call("weather", "current", d),
      Services.call("fx", "rate", { from: "DZD", to: d.currency }),
      Services.call("visa", "check", { nationality: plan.nat, cc: d.cc, officialUrl: d.visaUrl })
    ]);
    if (token !== sheetToken) return;
    let html = row(t("best_period"), esc(month(d.months[0]) + " – " + month(d.months[1])));
    if (wx.status === "fulfilled") html += row(t("weather"), wxIcon(wx.value.condition) + wx.value.tempC + "°C · " + t("c_" + wx.value.condition) + tag(wx.value.source));
    if (fx.status === "fulfilled" && fx.value.rate) html += row(t("fx"), esc(t("from_to").replace("{to}", d.currency).replace("{rate}", num(fx.value.rate))) + tag(fx.value.source));
    $("#sheetFxNote").innerHTML = fx.status === "fulfilled" ? fxNote(fx.value) : "";
    if (visa.status === "fulfilled") html += row(t("visa"), esc(visaText(visa.value)) + tag(visa.value.source));
    $("#sheetVisaNote").innerHTML = visa.status === "fulfilled" ? visaNote(visa.value) : "";
    $("#sheetInfo").innerHTML = html;

    const links = [];
    const stays = await Services.call("stays", "links", { city: name, d1: plan.d1, d2: plan.d2, adults: plan.trav }).catch(() => null);
    const map = await Services.call("maps", "link", { city: name }).catch(() => null);
    const fl = await Services.call("flights", "links", { from: plan.from, to: name, d1: plan.d1, d2: plan.d2 }).catch(() => null);
    if (token !== sheetToken) return;
    if (fl) links.push([fl.google, t("flights")]);
    if (stays) links.push([stays.booking, t("hotels")], [stays.airbnb, t("villas")]);
    if (map) links.push([map.url, t("open_map")]);
    $("#sheetLinks").innerHTML = links.map(l => '<a class="link-btn glass" href="' + esc(l[0]) + '" target="_blank" rel="noopener noreferrer"><span>' + esc(l[1]) + '</span><svg><use href="#i-link"/></svg></a>').join("");
  }
  function closeSheet() {
    if (!sheet.classList.contains("open")) return;
    sheetToken++; destroyMap(); sheet.style.transform = ""; sheet.classList.remove("open"); scrim.classList.remove("open");
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
    lastFocus = null;
  }
  scrim.onclick = closeSheet;
  document.addEventListener("keydown", e => {
    if (!sheet.classList.contains("open")) return;
    if (e.key === "Escape") return closeSheet();
    if (e.key !== "Tab") return;  // boîte de dialogue modale : le focus reste dans la fiche
    const f = $$("a[href],button:not([disabled]),[tabindex]:not([tabindex='-1'])", sheet).filter(x => x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || !sheet.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  $("#sheetCta").onclick = () => { plan.dest = currentDest.id; const n = L(currentDest.name); closeSheet(); go("plan"); toast(n); };
  (function drag() {
    const grab = $("#grab"); let y0 = null, dy = 0;
    grab.addEventListener("pointerdown", e => { y0 = e.clientY; sheet.classList.add("dragging"); grab.setPointerCapture(e.pointerId); });
    grab.addEventListener("pointermove", e => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); sheet.style.transform = "translateY(" + dy + "px)"; });
    const end = () => { if (y0 === null) return; sheet.classList.remove("dragging"); y0 = null; dy > 120 ? closeSheet() : (sheet.style.transform = ""); dy = 0; };
    grab.addEventListener("pointerup", end); grab.addEventListener("pointercancel", end);
  })();

  /* ---------- Formulaire en 3 étapes ---------- */
  function showStep() {
    $$(".step").forEach(s => s.classList.toggle("active", +s.dataset.step === step));
    $("#progressBar").style.width = step * 33.4 + "%";
    $("#prevBtn").hidden = step === 1;
    $("#nextBtn").textContent = step === 3 ? t("create") : t("next");
    $("#stepLabel").textContent = t("step").replace("{n}", step);
  }
  // Dates : pas de date passée, la fin ne peut précéder le début.
  (function dateLimits() {
    const f = $("#planForm"), today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    f.d1.min = today; f.d2.min = today;
    f.d1.addEventListener("change", () => { f.d2.min = f.d1.value || today; if (f.d2.value && f.d2.value < f.d1.value) f.d2.value = f.d1.value; });
  })();
  $("#prevBtn").onclick = () => { step = Math.max(1, step - 1); showStep(); };
  $("#planForm").onsubmit = e => {
    e.preventDefault();
    const f = new FormData(e.target);
    if (step === 2 && f.get("d1") && f.get("d2") && f.get("d2") < f.get("d1")) { toast(t("err_dates")); e.target.d2.focus(); return; }
    if (step < 3) { step++; showStep(); return; }
    plan.nat = f.get("nat"); plan.from = f.get("from"); plan.trav = +f.get("trav") || 1;
    store.set("pv_profile", JSON.stringify({ nat: plan.nat, from: plan.from, trav: plan.trav }));
    plan.d1 = f.get("d1"); plan.d2 = f.get("d2"); plan.budget = +f.get("budget") || 0;
    renderProfile();
    buildTrip();
  };

  /* ---------- Plan généré (démo avec skeleton) ---------- */
  let tripBuilt = false;
  function dayCount() {
    if (plan.d1 && plan.d2) { const n = Math.round((new Date(plan.d2) - new Date(plan.d1)) / 864e5) + 1; if (n > 0) return n; }
    return 5;
  }
  /* ---------- Itinéraire : lieux réels (js/places.js) choisis selon les centres d'intérêt ---------- */
  const MAX_DAYS = 14;
  const placeName = p => lang === "ar" ? p.ar : (typeof p.n === "string" ? p.n : L(p.n));
  function buildItinerary(dest, days) {
    const places = (window.PLACES && PLACES[dest.id]) || [];
    const score = p => p.i.filter(x => selected.has(x)).length;
    const queue = places.map((p, k) => ({ p, k, s: score(p) })).sort((a, b) => b.s - a.s || a.k - b.k).map(x => x.p);
    const take = pred => { const i = queue.findIndex(pred); return i < 0 ? [] : queue.splice(i, 1); };
    const n = Math.min(days, MAX_DAYS), out = [];
    for (let d = 1; d <= n; d++) {
      if (d === 1) out.push({ kind: "arrive", places: take(p => p.i.includes("city")) });       // arrivée : une balade en ville
      else if (d === n) out.push({ kind: "leave", places: take(() => true) });                // départ : une dernière visite
      else { const ps = queue.splice(0, 2); out.push({ kind: ps.length ? "explore" : "free", places: ps }); }
    }
    return out;
  }
  function dayHtml(day, i, dest) {
    // Titre d'une journée de visites : ses thèmes (en priorité ceux choisis par le voyageur).
    const themes = [...new Set(day.places.map(p => p.i.find(x => selected.has(x)) || p.i[0]))];
    const title = day.kind === "explore" ? themes.map(x => t("int_" + x)).join(" · ") : t("it_" + day.kind);
    const lines = day.places.map(p => '<a class="place" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.q) +
      '" target="_blank" rel="noopener noreferrer"><span class="pn">' + esc(placeName(p)) + '</span><span class="muted small">' + esc(L(p.t)) + "</span></a>").join("");
    const pos = ["center", "20% 50%", "80% 50%", "50% 20%", "50% 80%"][i % 5];
    return '<div class="day glass reveal" style="transition-delay:' + Math.min(i, 6) * 70 + 'ms"><div class="th" style="background-image:url(\'' + dest.photo + "'),"+ dest.gradient + ";background-position:" + pos + '"></div>' +
      '<div class="day-body"><div class="k">' + t("day") + " " + (i + 1) + '</div><div class="tt serif">' + esc(title) + "</div>" + (day.kind === "free" ? '<div class="muted small">' + t("it_free_s") + "</div>" : lines) + "</div></div>";
  }

  function renderTrip() {
    const dest = destById(plan.dest), name = L(dest.name), days = dayCount();
    const itin = buildItinerary(dest, days);
    $("#tripMeta").textContent = days + " " + t("days") + " · " + t("n_trav").replace("{n}", plan.trav);
    $("#tripTitle").textContent = t("trip_to").replace("{d}", name);
    $(".hero-bg.alt").style.backgroundImage = "url('" + dest.photo + "')," + dest.gradient;
    $("#tripBody").innerHTML = '<div style="height:18px"></div>' + itin.map((d, i) => dayHtml(d, i, dest)).join("") +
      (days > MAX_DAYS ? '<p class="muted small">' + t("it_capped").replace("{n}", MAX_DAYS) + "</p>" : "") +
      '<p class="muted small">' + t("it_note") + '</p><div class="links" id="tripLinks"></div>' +
      '<div class="fl-head"><svg><use href="#i-plane"/></svg><h2 class="serif">' + t("fl_title") + '</h2></div><div id="tripFlights"></div>';
    setCredit($("#tripCredit"), dest.id);
    observeReveals();
    renderFlights(dest);
    Promise.all([
      Services.call("flights", "links", { from: plan.from, to: name, d1: plan.d1, d2: plan.d2 }),
      Services.call("stays", "links", { city: name, d1: plan.d1, d2: plan.d2, adults: plan.trav })
    ]).then(([fl, st]) => {
      const box = $("#tripLinks"); if (!box) return;
      box.innerHTML = [[fl.google, t("flights")], [st.booking, t("hotels")], [st.airbnb, t("villas")]].map(l =>
        '<a class="link-btn glass" href="' + esc(l[0]) + '" target="_blank" rel="noopener noreferrer"><span>' + esc(l[1]) + '</span><svg><use href="#i-link"/></svg></a>').join("");
    }).catch(() => {});
  }
  function buildTrip() {
    $("#tripBody").innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
    go("trip");
    setTimeout(() => { tripBuilt = true; renderTrip(); saveTrip(); toast(t("created")); }, 1100);
  }

  /* ---------- Vols : prix et horaires (API via backend) ou repli Google Flights ---------- */
  let flightToken = 0, flightCache = { key: "", res: null };
  const money = (v, cur) => { try { return new Intl.NumberFormat(lang, { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(+v); } catch (e) { return v + " " + cur; } };
  const hm = iso => (iso || "").slice(11, 16);
  const dayDiff = (a, b) => Math.round((new Date(b.slice(0, 10)) - new Date(a.slice(0, 10))) / 864e5);
  const dShort = iso => { try { return new Intl.DateTimeFormat(lang, { day: "numeric", month: "short" }).format(new Date(iso.slice(0, 10) + "T12:00:00")); } catch (e) { return iso.slice(0, 10); } };
  const dur = p => { const m = /PT(?:(\d+)H)?(?:(\d+)M)?/.exec(p || ""); return m ? (m[1] || 0) + " h " + String(m[2] || 0).padStart(2, "0") : ""; };
  function offerHtml(o, source) {
    const legs = o.itineraries.map((it, i) => {
      const plus = dayDiff(it.dep, it.arr), stops = it.stops ? t("fl_stops").replace("{n}", it.stops) : t("fl_direct");
      return '<div class="leg"><span class="k">' + t(i ? "fl_back" : "fl_out") + " · " + esc(dShort(it.dep)) + "</span>" +
        '<span class="times">' + esc(it.from + " " + hm(it.dep) + " → " + it.to + " " + hm(it.arr) + (plus > 0 ? " (+" + plus + ")" : "")) + "</span>" +
        '<span class="muted small">' + [dur(it.duration), stops, it.carriers.join(", ")].filter(Boolean).map(x => "<bdi>" + esc(x) + "</bdi>").join(" · ") + "</span></div>";
    }).join("");
    return '<div class="offer glass"><div class="offer-top"><b class="serif price">' + esc(money(o.price, o.currency)) + "</b>" + tag(source) + "</div>" + legs + "</div>";
  }
  async function renderFlights(dest) {
    const box = $("#tripFlights"); if (!box) return;
    const q = { from: plan.from, toIata: dest.iata, d1: plan.d1, d2: plan.d2, adults: plan.trav, currency: "EUR" };
    const key = JSON.stringify(q), token = ++flightToken;
    let r = flightCache.key === key ? flightCache.res : null;
    if (!r) {
      box.innerHTML = '<div class="skeleton" style="height:84px"></div>';
      r = await Services.call("flights", "search", q).catch(() => ({ status: "error" }));
      if (r.status !== "error") flightCache = { key, res: r };
    }
    const el = $("#tripFlights"); if (token !== flightToken || !el) return;
    const msg = k => '<p class="fl-msg glass muted small">' + t(k) + "</p>";
    if (r.status === "ok" && r.offers.length) el.innerHTML = r.offers.map(o => offerHtml(o, r.source)).join("") + '<p class="muted small">' + t("fl_note") + "</p>";
    else el.innerHTML = msg({ ok: "fl_none", need_dates: "fl_need_dates", no_origin: "fl_no_origin", unavailable: "fl_unavailable" }[r.status] || "fl_error");
  }

  /* ---------- Voyages sauvegardés : local d'abord, synchronisés si un compte est connecté ---------- */
  // Format : { id, updatedAt, deleted, data: { dest, d1, d2, trav, budget } } (ancien format converti).
  function loadTrips() {
    let raw; try { raw = JSON.parse(store.get("pv_trips", "[]")); } catch (e) { raw = []; }
    if (!Array.isArray(raw)) raw = [];
    return raw.filter(x => x && x.id != null).map(x => x.data ? x :
      { id: String(x.id), updatedAt: +x.id || Date.now(), deleted: false, data: { dest: x.dest, d1: x.d1, d2: x.d2, trav: x.trav, budget: x.budget } });
  }
  function storeTrips(list) {
    const live = list.filter(x => !x.deleted).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 200);
    const dead = list.filter(x => x.deleted).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 100);
    store.set("pv_trips", JSON.stringify(live.concat(dead)));
  }
  const newId = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
  function saveTrip() {
    const list = loadTrips();
    list.unshift({ id: newId(), updatedAt: Date.now(), deleted: false, data: { dest: plan.dest, d1: plan.d1, d2: plan.d2, trav: plan.trav, budget: plan.budget, interests: [...selected] } });
    storeTrips(list); renderSaved(); syncSoon();
  }
  function deleteTrip(id) {
    const list = loadTrips(), x = list.find(y => y.id === id); if (!x) return;
    Object.assign(x, { deleted: true, updatedAt: Date.now(), data: {} });
    storeTrips(list); renderSaved(); syncSoon();
  }
  function renderSaved() {
    const box = $("#savedTrips"), trips = loadTrips().filter(x => !x.deleted && x.data.dest).sort((a, b) => b.updatedAt - a.updatedAt);
    if (!trips.length) { box.innerHTML = '<p class="muted small">' + t("no_trips") + "</p>"; return; }
    box.innerHTML = trips.map(x => '<div class="saved-row"><button class="glass saved" data-id="' + esc(x.id) + '"><b>' + esc(t("trip_to").replace("{d}", L(destById(x.data.dest).name))) +
      '</b><span class="muted small">' + (x.data.d1 ? esc(x.data.d1) : "") + " · " + esc(t("n_trav").replace("{n}", x.data.trav || 1)) + "</span></button>" +
      '<button class="icon-btn glass del" data-id="' + esc(x.id) + '" aria-label="' + esc(t("delete_trip")) + '"><svg><use href="#i-trash"/></svg></button></div>').join("");
    $$(".saved", box).forEach(b => b.onclick = () => {
      const x = trips.find(y => y.id === b.dataset.id); if (!x) return;
      Object.assign(plan, { dest: x.data.dest, d1: x.data.d1 || "", d2: x.data.d2 || "", trav: x.data.trav || 1, budget: x.data.budget || 0 });
      // Centres d'intérêt du voyage (anciens voyages sans cette donnée : sélection actuelle conservée).
      if (Array.isArray(x.data.interests)) { selected = new Set(x.data.interests.filter(k => INTERESTS.includes(k))); $$("#interestChips,#planChips").forEach(renderChips); }
      tripBuilt = true; renderTrip(); go("trip");
    });
    $$(".del", box).forEach(b => b.onclick = () => deleteTrip(b.dataset.id));
  }

  /* ---------- Compte et synchronisation (backend facultatif) ---------- */
  const acct = { available: false, user: null, mail: false, lastSync: 0, busy: false, err: "", resetToken: null };
  const errMsg = e => { const k = "err_" + (e && e.code); return I18N.fr[k] ? t(k) : t("err_generic"); };
  function renderAccount() {
    const box = $("#account"); if (!box) return;
    const typed = { email: ($("input[name=email]", box) || {}).value || "", pw: ($("input[name=password]", box) || {}).value || "" };
    const err = '<p class="err small" role="alert">' + esc(acct.err) + "</p>";
    if (!acct.available) { box.innerHTML = '<p class="muted small" style="margin:0">' + t("acct_offline") + "</p>"; return; }
    if (acct.resetToken) {  // arrivé par le lien « mot de passe oublié » reçu par e-mail
      box.innerHTML = '<form novalidate><p class="small" style="margin:0">' + t("reset_title") + "</p>" +
        '<input name="password" type="password" autocomplete="new-password" minlength="8" required placeholder="' + esc(t("password")) + '" aria-label="' + esc(t("password")) + '">' + err +
        '<div class="row"><button type="button" class="btn ghost" data-act="cancel">' + t("back") + '</button><button type="submit" class="btn gold">' + t("reset_save") + "</button></div></form>";
      const form = $("form", box);
      form.onsubmit = async e => {
        e.preventDefault(); $$("button", form).forEach(b => b.disabled = true);
        try { acct.user = await Services.call("account", "reset", { token: acct.resetToken, password: form.password.value }); acct.resetToken = null; acct.err = ""; toast(t("reset_done")); doSync(); }
        catch (er) { acct.err = errMsg(er); if (er && er.code === "bad_token") acct.resetToken = null; }
        renderAccount();
      };
      $("[data-act=cancel]", form).onclick = () => { acct.resetToken = null; acct.err = ""; renderAccount(); };
      return;
    }
    if (!acct.user) {
      box.innerHTML = '<form novalidate><input name="email" type="email" inputmode="email" autocomplete="username" required placeholder="' + esc(t("email")) + '" aria-label="' + esc(t("email")) + '">' +
        '<input name="password" type="password" autocomplete="current-password" minlength="8" required placeholder="' + esc(t("password")) + '" aria-label="' + esc(t("password")) + '">' + err +
        '<div class="row"><button type="button" class="btn ghost" data-act="register">' + t("sign_up") + '</button><button type="submit" class="btn gold" data-act="login">' + t("sign_in") + "</button></div>" +
        (acct.mail ? '<button type="button" class="btn text" data-act="forgot">' + t("forgot") + "</button>" : "") +
        '<p class="muted small" style="margin:0">' + t("acct_local") + "</p></form>";
      $("input[name=email]", box).value = typed.email; $("input[name=password]", box).value = typed.pw;
      const form = $("form", box);
      const submit = act => async () => {
        const email = form.email.value.trim(), password = form.password.value;
        acct.busy = true; $$("button", form).forEach(b => b.disabled = true);
        try { acct.user = await Services.call("account", act, { email, password, lang }); acct.err = ""; }
        catch (e) { acct.err = errMsg(e); }
        acct.busy = false; renderAccount();
        if (acct.user) { toast(t("acct_signed").replace("{e}", acct.user.email)); doSync(); }
      };
      form.onsubmit = e => { e.preventDefault(); submit("login")(); };
      $("[data-act=register]", form).onclick = submit("register");
      const fg = $("[data-act=forgot]", form);
      if (fg) fg.onclick = async () => {
        const email = form.email.value.trim();
        if (!email) { acct.err = t("err_bad_email"); renderAccount(); return; }
        try { await Services.call("account", "forgot", { email, lang }); acct.err = ""; toast(t("forgot_sent")); }
        catch (e) { acct.err = errMsg(e); }
        renderAccount();
      };
      return;
    }
    const at = acct.lastSync ? t("synced_at").replace("{t}", new Intl.DateTimeFormat(lang, { hour: "2-digit", minute: "2-digit" }).format(acct.lastSync)) : "";
    box.innerHTML = '<div class="who"><b>' + esc(t("acct_signed").replace("{e}", acct.user.email)) + '</b><span class="muted small">' + esc(at) + "</span></div>" + err +
      (acct.mail && acct.user.verified === false ? '<p class="small unverified">' + t("unverified") + ' <button class="btn text" data-act="resend">' + t("resend") + "</button></p>" : "") +
      '<div class="row"><button class="btn gold" data-act="sync"' + (acct.busy ? " disabled" : "") + ">" + t("sync_now") + '</button><button class="btn ghost" data-act="logout">' + t("sign_out") + "</button></div>" +
      '<button class="btn text" data-act="delete">' + t("delete_account") + "</button>";
    $("[data-act=sync]", box).onclick = doSync;
    const rs = $("[data-act=resend]", box);
    if (rs) rs.onclick = async () => { try { await Services.call("account", "resendVerification", { lang }); toast(t("verify_sent")); } catch (e) { acct.err = errMsg(e); renderAccount(); } };
    $("[data-act=logout]", box).onclick = async () => { await Services.call("account", "logout"); acct.user = null; acct.lastSync = 0; acct.err = ""; renderAccount(); };
    $("[data-act=delete]", box).onclick = async () => {
      if (!confirm(t("confirm_delete"))) return;
      try { await Services.call("account", "deleteAccount"); acct.user = null; acct.err = ""; } catch (e) { acct.err = errMsg(e); }
      renderAccount();
    };
  }
  let syncTimer;
  function syncSoon() { if (!acct.user) return; clearTimeout(syncTimer); syncTimer = setTimeout(doSync, 600); }
  async function doSync() {
    if (!acct.user || acct.busy) return;
    acct.busy = true; renderAccount();
    try {
      const r = await Services.call("account", "sync", loadTrips());
      // Fusion locale : on garde, pour chaque id, la version la plus récente (une modif faite pendant l'envoi n'est pas perdue).
      const byId = new Map(loadTrips().map(x => [x.id, x]));
      r.trips.forEach(x => { const l = byId.get(x.id); if (!l || x.updatedAt >= l.updatedAt) byId.set(x.id, x); });
      storeTrips([...byId.values()]); acct.lastSync = r.at; acct.err = ""; renderSaved();
    } catch (e) {
      if (e && e.status === 401) acct.user = null;
      acct.err = errMsg(e);
    }
    acct.busy = false; renderAccount();
  }
  async function initAccount() {
    const st = await Services.call("account", "status").catch(() => ({ available: false, user: null }));
    acct.available = st.available; acct.user = st.user; acct.mail = st.mail; renderAccount();
    if (acct.user) doSync();
    handleEmailLink();
  }
  window.addEventListener("hashchange", handleEmailLink);
  // Retour du réseau : on revérifie le serveur et on resynchronise.
  window.addEventListener("online", () => { Api.resetHealth(); initAccount(); });
  // Liens reçus par e-mail : #verify=<jeton> ou #reset=<jeton> (retirés de l'adresse aussitôt lus).
  async function handleEmailLink() {
    const m = /^#(verify|reset)=([\w-]{20,})$/.exec(location.hash);
    if (!m || !acct.available) return;
    history.replaceState(null, "", location.pathname + location.search);
    if (m[1] === "reset") { acct.resetToken = m[2]; acct.err = ""; renderAccount(); go("profile"); return; }
    try { await Services.call("account", "verify", { token: m[2] }); if (acct.user) acct.user.verified = true; toast(t("verified")); }
    catch (e) { toast(errMsg(e)); }
    renderAccount();
  }

  /* ---------- Visa : statut indicatif + lien officiel ---------- */
  function visaText(v) {
    if (v.status === "visa_free" && v.days) return t("visa_free_days").replace("{n}", v.days);
    return t("visa_" + v.status) || t("unknown");
  }
  function visaNote(v) {
    const a = (h, x) => '<a href="' + esc(h) + '" target="_blank" rel="noopener noreferrer">' + esc(x) + "</a>";
    let s = v.source === "indicative" ? t("visa_source").replace("{p}", a(v.providerUrl, v.provider)).replace("{d}", esc(v.updatedAt ? dateFmt(v.updatedAt) : "?")) + " " : "";
    if (v.officialUrl) s += t("visa_official").replace("{l}", a(v.officialUrl, new URL(v.officialUrl).hostname.replace(/^www\./, "")));
    return s;
  }

  /* ---------- Profil + sélecteur de nationalité ---------- */
  function renderNatSelect() {
    const sel = $("#natSelect"); if (!sel) return;
    const opts = COUNTRIES.map(cc => [cc, country(cc)]).sort((a, b) => a[1].localeCompare(b[1], lang));
    sel.innerHTML = opts.map(o => '<option value="' + o[0] + '">' + esc(o[1]) + "</option>").join("");
    sel.value = plan.nat;
  }
  function renderProfile() {
    $("#pNat").textContent = country(plan.nat); $("#pFrom").textContent = plan.from; $("#pTrav").textContent = plan.trav;
    const f = $("#planForm"); f.from.value = plan.from; f.trav.value = plan.trav;
  }

  /* ---------- Change : format du taux, source, avertissement DZD ---------- */
  const num = v => new Intl.NumberFormat(lang, { maximumFractionDigits: 2 }).format(v);
  const dateFmt = ms => { try { return new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", year: "numeric" }).format(ms); } catch (e) { return ""; } };
  function fxNote(fx) {
    if (fx.source !== "live" || !fx.provider) return "";
    const src = '<a href="' + esc(fx.providerUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(fx.provider) + "</a>";
    return t("fx_source").replace("{p}", src).replace("{d}", esc(dateFmt(fx.updatedAt))) + (fx.from === "DZD" ? " " + t("fx_official") : "");
  }

  /* ---------- Budget animé ---------- */
  let budgetToken = 0;
  async function budgetEquiv(total) {
    const box = $("#budgetFx"), cur = destById(plan.dest).currency, token = ++budgetToken;
    box.innerHTML = "";
    const fx = await Services.call("fx", "rate", { from: "DZD", to: cur }).catch(() => null);
    if (token !== budgetToken || !fx || !fx.rate) return;
    let v; try { v = new Intl.NumberFormat(lang, { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(total / fx.rate); } catch (e) { v = Math.round(total / fx.rate) + " " + cur; }
    box.innerHTML = esc(t(fx.source === "live" ? "budget_equiv" : "budget_equiv_sample").replace("{v}", v)) + tag(fx.source);
  }
  function animateBudget() {
    const total = plan.budget >= 0 ? plan.budget : 200000;
    budgetEquiv(total);
    const days = dayCount(), trav = Math.max(1, plan.trav || 1);
    $("#budgetPpd").textContent = t("budget_ppd").replace("{v}", fmt(total / days / trav) + " DA").replace("{d}", days).replace("{p}", trav);
    const el = $("#budgetTotal"), t0 = performance.now();
    (function tick(now) {
      const p = reduceMotion() ? 1 : Math.min(1, (now - t0) / 1200), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(total * e) + " DA";
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
    const fg = $("#donutFg"); fg.style.strokeDashoffset = 478;
    requestAnimationFrame(() => requestAnimationFrame(() => { fg.style.strokeDashoffset = 478 * 0.3; }));
    $("#bars").innerHTML = BUDGET_SPLIT.map(b =>
      '<div class="bar"><div class="bar-top"><span>' + t("b_" + b.key) + '</span><span class="muted">' + fmt(total * b.pct / 100) + " DA · " + b.pct +
      ' %</span></div><div class="bar-track"><div class="bar-fill" data-w="' + b.pct + '"></div></div></div>').join("");
    requestAnimationFrame(() => requestAnimationFrame(() => $$(".bar-fill").forEach(x => x.style.width = x.dataset.w + "%")));
  }

  /* ---------- Révélation au scroll ---------- */
  let io;
  function observeReveals() {
    io = io || new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { threshold: .12 });
    $$(".reveal:not(.in)").forEach(el => io.observe(el));
  }

  /* ---------- Toast ---------- */
  let tt;
  function toast(msg) { const el = $("#toast"); el.textContent = msg; el.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => el.classList.remove("show"), 2200); }

  /* ---------- Init ---------- */
  applyTheme(); showStep(); applyLang(); observeReveals(); initAccount();
  // Mode hors ligne (PWA) : seulement en http(s), pas en ouvrant le fichier directement.
  // (try : dans un cadre isolé, par ex. une visionneuse, l'accès au service worker peut lever une erreur.)
  try { if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(() => {}); } catch (e) {}
  requestAnimationFrame(moveIndicator);
})();
