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
  // Fond d'une destination : sa photo créditée si elle existe, sinon son dégradé de couleurs.
  const bgOf = d => (d.photo ? "url('" + encodeURI(d.photo) + "')," : "") + d.gradient;
  // Petites images (640 px) pour les vignettes et miniatures : beaucoup moins de mémoire sur iPhone.
  const thumb = p => p.replace("assets/photos/", "assets/photos/thumb/");
  const bgThumb = d => (d.photo ? "url('" + encodeURI(thumb(d.photo)) + "')," : "") + d.gradient;
  const month = m => { try { return new Intl.DateTimeFormat(lang, { month: "long" }).format(new Date(2026, m - 1, 1)); } catch (e) { return m; } };

  /* ---------- i18n + RTL + thème ---------- */
  function applyLang() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    $$("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
    $$("[data-i18n-ph]").forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
    // Titres avec un mot en italique doré : « Où partez-vous *cette fois* ? »
    $$("[data-i18n-em]").forEach(el => { el.innerHTML = esc(t(el.dataset.i18nEm)).replace(/\*([^*]+)\*/g, "<em>$1</em>"); });
    $("#langLabel").textContent = lang.toUpperCase();
    $("#stepLabel").textContent = t("step").replace("{n}", step);
    $("#nextBtn").textContent = step === 3 ? t("create") : t("next");
    $$("#interestChips,#planChips").forEach(renderChips);
    renderCards();
    renderFeat();
    if (sheet.classList.contains("open") && currentDest) openSheet(currentDest);
    if ($("#s-budget").classList.contains("active")) animateBudget();
    if (tripBuilt) renderTrip();
    renderSaved();
    renderCredits();
    renderAccount();
    syncFields();
    renderProfile();
    moveIndicator();
    $("#themeBtn").setAttribute("aria-label", t(theme === "dark" ? "th_to_light" : "th_to_dark"));
    $("#sheetX").setAttribute("aria-label", t("close"));
  }
  /* ---------- Bouton nuit / jour : la lune se couche, le soleil se lève ---------- */
  // Les deux astres glissent sur un arc sous le bouton ; le ciel passe de la nuit au jour.
  const SM = { dur: 1400, arc: 115, steps: 30, moon: { side: -1, spin: 25 }, sun: { side: 1, spin: 120 } };
  const smPoint = (side, a) => ({ x: side * SM.arc * Math.sin(a), y: SM.arc * (1 - Math.cos(a)) });
  const smBack = t => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
  const smFrames = (b, rising) => Array.from({ length: SM.steps + 1 }, (_, i) => {
    const t = i / SM.steps, k = rising ? 1 - smBack(t) : t * t * t, p = smPoint(b.side, k * Math.PI / 2);
    return { offset: t, opacity: rising ? Math.min(1, t / .3) : (t < .55 ? 1 : (1 - t) / .45),
      transform: "translate(" + p.x + "%," + p.y + "%) rotate(" + b.side * b.spin * k + "deg)" + (rising ? " scale(" + (1 - .28 * k) + ")" : "") };
  });
  let smFlight = [];
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  function swapSky(next) {
    if (smFlight.length) { smFlight.forEach(a => a.reverse()); return; } // second appui en vol : on rejoue à l'envers
    const btn = $("#themeBtn"), moon = $(".sm-moon", btn), sun = $(".sm-sun", btn);
    if (reduced() || typeof moon.animate !== "function") return;
    const toLight = next === "light", f = { fill: "both" };
    const pair = [
      (toLight ? moon : sun).animate(smFrames(toLight ? SM.moon : SM.sun, false), { ...f, duration: SM.dur * .65 }),
      (toLight ? sun : moon).animate(smFrames(toLight ? SM.sun : SM.moon, true), { ...f, duration: SM.dur * .64, delay: SM.dur * .36 }),
      $(".sm-night", btn).animate([{ opacity: toLight ? 1 : 0 }, { opacity: toLight ? 0 : 1 }], { ...f, duration: SM.dur, easing: "cubic-bezier(.65,0,.35,1)" }),
      $(".sm-day", btn).animate([{ opacity: toLight ? 0 : 1 }, { opacity: toLight ? 1 : 0 }], { ...f, duration: SM.dur, easing: "cubic-bezier(.65,0,.35,1)" })];
    smFlight = pair;
    Promise.all(pair.map(a => a.finished)).then(() => { if (smFlight === pair) { smFlight = []; pair.forEach(a => a.cancel()); } }, () => {});
  }
  function applyTheme(animate) {
    const root = document.documentElement;
    if (animate && !reduced()) { // fondu des couleurs de la page pendant le changement
      root.classList.add("theme-fade"); clearTimeout(applyTheme.t);
      applyTheme.t = setTimeout(() => root.classList.remove("theme-fade"), SM.dur + 100);
    }
    root.dataset.theme = theme;
    const btn = $("#themeBtn"); btn.dataset.state = theme;
    btn.setAttribute("aria-label", t(theme === "dark" ? "th_to_light" : "th_to_dark"));
    if (animate) swapSky(theme);
  }
  $("#langBtn").onclick = () => { lang = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length]; store.set("pv_lang", lang); applyLang(); };
  $("#themeBtn").onclick = () => { theme = theme === "dark" ? "light" : "dark"; store.set("pv_theme", theme); applyTheme(true); };

  /* ---------- Navigation ---------- */
  function go(name) {
    $$(".screen").forEach(s => s.classList.toggle("active", s.dataset.screen === name));
    $$(".nav button").forEach(b => b.classList.toggle("active", b.dataset.go === name));
    window.scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" });
    moveIndicator();
    onPhoto();
    if (name === "budget") animateBudget();
    if (name === "trip") renderTripBudget();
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

  /* ---------- Chips ---------- */
  function renderChips(el) {
    el.innerHTML = "";
    INTERESTS.forEach(key => {
      const c = document.createElement("button");
      c.type = "button"; c.className = "chip" + (selected.has(key) ? " on" : "");
      c.innerHTML = '<svg aria-hidden="true"><use href="#i-int-' + key + '"/></svg><span>' + esc(t("int_" + key)) + "</span>";
      c.setAttribute("aria-pressed", selected.has(key));
      c.onclick = () => { selected.has(key) ? selected.delete(key) : selected.add(key); $$("#interestChips,#planChips").forEach(renderChips); };
      el.appendChild(c);
    });
  }

  /* ---------- Cartes destination (flou → net) ---------- */
  // Régions de l'onglet Explorer (codes pays ISO) : une rangée qui défile par région.
  const REGIONS = [["reg_nafrica", ["TN", "MA", "EG"]], ["reg_med", ["TR", "GR", "HR"]], ["reg_south", ["ES", "PT", "IT", "MT"]],
    ["reg_europe", ["FR", "NL", "DE", "AT", "CZ", "HU", "GB"]],
    ["reg_gulf", ["AE", "QA", "OM", "AZ", "GE", "UZ"]], ["reg_asia", ["MY", "ID", "TH", "MV", "SG", "JP"]], ["reg_africa", ["TZ", "ZA", "MU"]]];
  function card(d, i) {
    const b = document.createElement("button");
    b.className = "card reveal in"; b.style.transitionDelay = Math.min(i, 6) * 60 + "ms";
    // Vignette : photo plein cadre, voile de la couleur sombre de la destination, texte par-dessus.
    b.style.setProperty("--th", (d.gradient.match(/#[0-9a-f]{6}/gi) || ["#1B3A4B"]).pop());
    const best = t("best_period") + " · " + month(d.months[0]) + " – " + month(d.months[1]);
    b.setAttribute("aria-label", L(d.name) + (lang === "ar" ? "، " : ", ") + country(d.cc) + ". " + best);
    b.innerHTML = '<div class="ph" style="background-image:' + d.gradient + '">' + (d.photo ? '<img alt="" decoding="async" data-src="' + esc(thumb(d.photo)) + '">' : "") +
      '<div class="ov" aria-hidden="true"></div><div class="cap" aria-hidden="true"><b class="t">' + esc(L(d.name)) + '</b><span class="sub">' + esc(country(d.cc)) + '</span>' +
      '<span class="sub">' + esc(best) + '</span></div></div>';
    const img = $("img", b);
    if (img) { img.onload = () => img.classList.add("loaded"); img.onerror = () => img.remove(); }
    b.onclick = () => openSheet(d);
    return b;
  }
  function renderCards() {
    const box = $("#cards"); box.innerHTML = "";
    const known = new Set(REGIONS.flatMap(r => r[1]));
    const groups = REGIONS.map(([key, ccs]) => [key, DESTINATIONS.filter(d => ccs.includes(d.cc))]);
    const other = DESTINATIONS.filter(d => !known.has(d.cc));
    if (other.length) groups.push(["inspiration", other]);
    groups.filter(g => g[1].length).forEach(([key, list]) => {
      const h = document.createElement("h2"); h.className = "section-title row-title";
      h.innerHTML = esc(t(key)) + ' <span class="muted small">' + list.length + "</span>";
      const row = document.createElement("div"); row.className = "cards scroller";
      // Destinations avec photo d'abord, sinon ordre du fichier.
      list.slice().sort((a, b) => (!a.photo) - (!b.photo)).forEach((d, i) => row.appendChild(card(d, i)));
      box.append(h, row);
      lazyRow(row);
    });
  }
  // Chargement des photos seulement quand elles approchent de l'écran (mémoire iPhone) :
  // une rangée proche de l'écran observe ses propres photos dans le sens du défilement.
  let rowIO = null;
  function loadImg(img) { if (img.dataset.src) { img.src = img.dataset.src; img.removeAttribute("data-src"); } }
  function lazyRow(row) {
    const imgs = $$("img[data-src]", row);
    if (!("IntersectionObserver" in window)) return imgs.forEach(loadImg);
    rowIO = rowIO || new IntersectionObserver(es => es.forEach(en => {
      if (!en.isIntersecting) return;
      rowIO.unobserve(en.target);
      const inner = new IntersectionObserver(xs => xs.forEach(x => { if (x.isIntersecting) { loadImg(x.target); inner.unobserve(x.target); } }),
        { root: en.target, rootMargin: "0px 60%" });
      $$("img[data-src]", en.target).forEach(i => inner.observe(i));
    }), { rootMargin: "300px 0px" });
    rowIO.observe(row);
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
      "<li><b>" + esc(creditPlace(c)) + "</b> · " + esc(c.author) + "<br>" + a(c.source, c.site || "Wikimedia Commons") + " · " + a(c.licenseUrl, c.license) + "</li>").join("");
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

  /* ---------- À la une : destinations de saison en plein écran (Explorer) ---------- */
  // Choix du jour : jusqu'à 4 destinations avec photo dont la meilleure période contient le mois en cours.
  const inSeason = (d, m) => d.months[0] <= d.months[1] ? m >= d.months[0] && m <= d.months[1] : (m >= d.months[0] || m <= d.months[1]);
  let featList = [], featI = 0, featTimer = null, featLayer = 0;
  function pickFeat() {
    const now = new Date(), m = now.getMonth() + 1;
    let pool = DESTINATIONS.filter(d => d.photo && inSeason(d, m));
    if (pool.length < 4) pool = DESTINATIONS.filter(d => d.photo);
    const n = Math.min(4, pool.length), f = Math.max(1, Math.floor(pool.length / 4));
    const seed = now.getFullYear() * 372 + now.getMonth() * 31 + now.getDate();
    return Array.from({ length: n }, (_, k) => pool[(seed + k * f) % pool.length]);
  }
  function showFeat(i, animate) {
    if (!featList.length) return;
    featI = (i + featList.length) % featList.length;
    const d = featList[featI], lay = $$("#feat .feat-bg i");
    if (animate) featLayer = 1 - featLayer;
    lay[featLayer].style.backgroundImage = bgOf(d);
    lay.forEach((x, k) => x.classList.toggle("on", k === featLayer));
    // Le texte de la nouvelle destination sort de son masque, ligne après ligne.
    const tx = $("#feat .feat-txt"); tx.classList.remove("rise"); if (animate) { void tx.offsetWidth; tx.classList.add("rise"); }
    $("#featName").textContent = L(d.name);
    $("#featText").textContent = L(d.text);
    $("#featPills").innerHTML = '<span class="pill">' + esc(month(d.months[0]) + " – " + month(d.months[1])) + '</span><span class="pill">' + esc(country(d.cc)) + "</span>";
    setCredit($("#featCredit"), d.id);
    $$("#featDots button").forEach((b, k) => { b.classList.toggle("on", k === featI); b.setAttribute("aria-current", k === featI ? "true" : "false"); });
  }
  function featAuto() {
    clearInterval(featTimer); featTimer = null;
    if (reduceMotion() || featList.length < 2) return;
    featTimer = setInterval(() => {
      if (document.hidden || !$("#s-explore").classList.contains("active") || window.scrollY > 300 || $("#sheet").classList.contains("open")) return;
      showFeat(featI + 1, true);
    }, 7000);
  }
  function renderFeat() {
    featList = pickFeat();
    $("#featDots").innerHTML = featList.map((d, k) => '<button type="button" aria-label="' + esc(t("feat_dot").replace("{n}", k + 1).replace("{m}", featList.length) + " : " + L(d.name)) + '"><i></i></button>').join("");
    $$("#featDots button").forEach((b, k) => { b.onclick = () => { if (k !== featI) showFeat(k, true); featAuto(); }; });
    showFeat(featI, false);
    featAuto();
  }
  $("#featCta").onclick = () => { if (featList[featI]) openSheet(featList[featI]); };
  // Glisser du doigt sur la photo : destination suivante ou précédente (sens inversé en arabe).
  (function featSwipe() {
    const el = $("#feat"); let x0 = null, y0 = 0;
    el.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    el.addEventListener("touchend", e => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy)) return;
      showFeat(featI + ((dx < 0) !== (lang === "ar") ? 1 : -1), true); featAuto();
    }, { passive: true });
  })();
  // Barre du haut transparente tant qu'on est sur la photo d'Explorer.
  const onPhoto = () => document.body.classList.toggle("on-photo", $("#s-explore").classList.contains("active") && window.scrollY < 40);
  window.addEventListener("scroll", onPhoto, { passive: true });
  // Défilement sur la photo « à la une » : la photo recule et se rapproche un peu, le texte s'efface en montant
  // (comme une caméra qui avance avec le doigt). Transform et opacity seulement ; rien si mouvement réduit.
  (function featScroll() {
    const feat = $("#feat"), bg = $(".feat-bg", feat), txt = $(".feat-txt", feat);
    let ticking = false;
    const draw = () => {
      ticking = false;
      if (reduceMotion() || !$("#s-explore").classList.contains("active")) return;
      const h = feat.offsetHeight || 1, p = Math.min(1, Math.max(0, window.scrollY / h));
      bg.style.transform = p ? "translate3d(0," + (p * h * 0.35).toFixed(1) + "px,0) scale(" + (1 + p * 0.08).toFixed(4) + ")" : "";
      txt.style.opacity = p ? Math.max(0, 1 - p * 1.6).toFixed(3) : "";
      txt.style.transform = p ? "translate3d(0," + (-p * 46).toFixed(1) + "px,0)" : "";
    };
    window.addEventListener("scroll", () => { if (!ticking && window.scrollY < 1200) { ticking = true; requestAnimationFrame(draw); } }, { passive: true });
  })();

  /* ---------- Fiche destination (bottom sheet) + services ---------- */
  const sheet = $("#sheet"), scrim = $("#scrim");
  let lastFocus = null;
  async function openSheet(d) {
    currentDest = d;
    const token = ++sheetToken, name = L(d.name);
    $("#sheetTitle").textContent = name;
    $("#sheetKicker").textContent = country(d.cc);
    $("#sheetText").textContent = L(d.text);
    const tile = (lab, val) => '<div class="dtile"><span>' + esc(lab) + "</span><b>" + esc(val) + "</b></div>";
    $("#sheetTiles").innerHTML = tile(t("best_period"), month(d.months[0]) + " – " + month(d.months[1])) + tile(t("tile_air"), d.iata) + tile(t("tile_cur"), d.currency);
    const sees = ((window.PLACES && PLACES[d.id]) || []).slice(0, 3);
    $("#sheetSee").innerHTML = sees.length ? '<h3 class="see-h">' + esc(t("see_title")) + '</h3><ol class="see">' + sees.map((p, k) =>
      '<li><span class="n" aria-hidden="true">' + (k + 1) + "</span><span><b>" + esc(placeName(p)) + "</b><small>" + esc(L(p.t)) + "</small></span></li>").join("") + "</ol>" : "";
    $("#sheetPhoto").style.backgroundImage = bgOf(d);
    setCredit($("#sheetCredit"), d.id);
    const row = (lab, val) => '<li><span class="lab">' + lab + '</span><span class="val">' + val + "</span></li>";
    $("#sheetFxNote").innerHTML = ""; $("#sheetVisaNote").innerHTML = "";
    $("#sheetInfo").innerHTML = '<li><div class="skeleton" style="height:44px;width:100%;margin:0"></div></li>';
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
    let html = "";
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
  $("#sheetX").onclick = closeSheet;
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
  $("#sheetCta").onclick = () => { plan.dest = currentDest.id; syncFields(); const n = L(currentDest.name); closeSheet(); step = 1; showStep(); go("plan"); toast(n); };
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
  // Message d'erreur sur un champ (bulle native du navigateur), effacé dès la saisie suivante.
  function invalid(el, msg) {
    el.setCustomValidity(msg); el.reportValidity();
    el.addEventListener("input", () => el.setCustomValidity(""), { once: true });
    return false;
  }
  function validStep(form) {
    const box = $('.step[data-step="' + step + '"]', form);
    if (step === 1) {
      if (!destMatch(form.querySelector("#destInput").value)) return invalid($("#destInput"), t("err_dest"));
      if (!COUNTRIES.includes($("#natValue").value)) return invalid($("#natInput"), t("err_nat"));
      if (!form.from.value.trim()) return invalid(form.from, t("err_from"));
      const n = +form.trav.value;
      if (!Number.isInteger(n) || n < 1 || n > 20) return invalid(form.trav, t("err_trav"));
    }
    if (step === 2) {
      if (!form.d1.value) return invalid(form.d1, t("err_d1"));
      if (form.d1.min && form.d1.value < form.d1.min) return invalid(form.d1, t("err_past"));
      if (!form.d2.value) return invalid(form.d2, t("err_d2"));
      if (form.d2.value < form.d1.value) return invalid(form.d2, t("err_dates"));
      if (!(form.budget.value !== "" && +form.budget.value >= 0)) return invalid(form.budget, t("err_budget"));
    }
    if (step === 3 && !selected.size) { toast(t("err_interest")); return false; }
    return $$("input", box).every(x => x.type === "hidden" || x.reportValidity());
  }
  $("#planForm").onsubmit = e => {
    e.preventDefault();
    if (!validStep(e.target)) return;
    const f = new FormData(e.target);
    if (step < 3) { step++; showStep(); return; }
    plan.dest = destMatch($("#destInput").value).id;
    plan.nat = f.get("nat"); plan.from = f.get("from").trim(); plan.trav = +f.get("trav") || 1;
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
  function dayHtml(day, i, dest, places, animate) {
    const ps = day.items.map(it => it.k != null ? places[it.k] : null);
    const kind = day.kind === "arrive" || day.kind === "leave" ? day.kind : (day.items.length ? "explore" : "free");
    // Titre d'une journée de visites : ses thèmes (en priorité ceux choisis par le voyageur).
    const themes = [...new Set(ps.filter(Boolean).map(p => p.i.find(x => selected.has(x)) || p.i[0]))];
    const title = kind === "explore" ? (themes.length ? themes.map(x => t("int_" + x)).join(" · ") : t("it_custom")) : t("it_" + kind);
    const btn = (act, j, icon, label) => '<button type="button" class="icon-btn" data-mv="' + act + '" data-d="' + i + '" data-j="' + j + '" aria-label="' + esc(t(label)) + '"><svg><use href="#' + icon + '"/></svg></button>';
    const lines = day.items.map((it, j) => {
      const p = ps[j], nm = p ? placeName(p) : it.c, q = p ? p.q : it.c + ", " + L(dest.name);
      const a = '<a class="place" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q) +
        '" target="_blank" rel="noopener noreferrer"><span class="pn">' + esc(nm) + '</span><span class="muted small">' + esc(p ? L(p.t) : t("it_mine")) + "</span></a>";
      return editItin ? '<div class="place-edit">' + a + '<span class="ctrl">' + btn("up", j, "i-up", "it_up") + btn("down", j, "i-down", "it_down") + btn("del", j, "i-close", "it_del") + "</span></div>" : a;
    }).join("");
    const add = editItin ? '<div class="cb-host it-add"><svg><use href="#i-plus"/></svg><input data-add="' + i + '" enterkeyhint="done" maxlength="80" placeholder="' + esc(t("it_add_ph")) + '" aria-label="' + esc(t("it_add_ph")) + '"></div>' : "";
    const pos = ["center", "20% 50%", "80% 50%", "50% 20%", "50% 80%"][i % 5];
    return '<div class="day glass reveal' + (animate ? "" : " in") + '" style="transition-delay:' + (animate ? Math.min(i, 6) * 70 : 0) + 'ms"><div class="th" style="background-image:' + esc(bgThumb(dest)) + ";background-position:" + pos + '"></div>' +
      '<div class="day-body"><div class="k">' + t("day") + " " + (i + 1) + '</div><div class="tt serif">' + esc(title) + "</div>" + (kind === "free" && !editItin ? '<div class="muted small">' + t("it_free_s") + "</div>" : lines) + add + "</div></div>";
  }
  // Itinéraire affiché ; en mode modification : monter, descendre (y compris vers le jour voisin), retirer, ajouter.
  function renderItin(dest, animate) {
    const box = $("#itin"); if (!box) return;
    const itin = ensureItin(dest), places = (window.PLACES && PLACES[dest.id]) || [];
    box.classList.toggle("editing", editItin);
    box.innerHTML = itin.map((d, i) => dayHtml(d, i, dest, places, animate)).join("");
    observeReveals();
    dayPills(box, itin.length);
    const redraw = () => renderItin(dest, false);
    box.onclick = e => {
      const b = e.target.closest("[data-mv]"); if (!b) return;
      const di = +b.dataset.d, j = +b.dataset.j, act = b.dataset.mv;
      patchTrip(d => {
        const days = d.itin, day = days[di]; if (!day || !day.items[j]) return;
        const [it] = day.items.splice(j, 1);
        if (act === "del") return;
        const nj = j + (act === "up" ? -1 : 1);
        if (nj < 0) (di > 0 ? days[di - 1].items.push(it) : day.items.unshift(it));
        else if (nj > day.items.length) (di < days.length - 1 ? days[di + 1].items.unshift(it) : day.items.push(it));
        else day.items.splice(nj, 0, it);
      });
      redraw();
      const again = $('[data-mv="' + act + '"][data-d="' + di + '"][data-j="' + j + '"]', box) || $("[data-add]", box);
      if (again) again.focus({ preventScroll: true });
    };
    const addTo = (di, item) => { patchTrip(d => { if (d.itin[di]) d.itin[di].items.push(item); }); redraw(); const inp = $('[data-add="' + di + '"]', box); if (inp) inp.focus({ preventScroll: true }); };
    $$("[data-add]", box).forEach(inp => {
      const di = +inp.dataset.add;
      Combobox(inp, {
        showAll: true,
        source: q => {
          const used = new Set(ensureItin(dest).flatMap(d => d.items.filter(x => x.k != null).map(x => x.k))), n = Combobox.norm(q);
          const res = places.map((p, k) => ({ p, k })).filter(x => !used.has(x.k) && (!n || Combobox.norm(placeName(x.p) + " " + (typeof x.p.n === "string" ? x.p.n : Object.values(x.p.n).join(" ")) + " " + L(x.p.t)).includes(n)))
            .map(x => ({ label: placeName(x.p), sub: L(x.p.t), value: { k: x.k } }));
          if (q.trim()) res.push({ label: t("it_add_custom").replace("{q}", q.trim()), value: { c: q.trim().slice(0, 80) } });
          return res;
        },
        onPick: it => addTo(di, it.value),
        onEnter: q => { if (q.trim()) addTo(di, { c: q.trim().slice(0, 80) }); }
      });
    });
  }

  // Jours en pilules au-dessus de l'itinéraire : un appui fait défiler jusqu'au jour, la pilule suit la lecture.
  let dayIO = null;
  function dayPills(box, n) {
    const pills = $("#dayPills"); if (!pills) return;
    const dw = t("day"), dayWord = dw.charAt(0) + dw.slice(1).toLocaleLowerCase(lang);
    pills.innerHTML = Array.from({ length: n }, (_, i) => '<button type="button" class="chip' + (i ? "" : " on") + '" data-day="' + i + '">' + esc(dayWord + " " + (i + 1)) + "</button>").join("");
    const mark = i => $$("button", pills).forEach((b, k) => { const on = k === i; b.classList.toggle("on", on); if (on && pills.scrollWidth > pills.clientWidth) b.scrollIntoView({ block: "nearest", inline: "nearest" }); });
    pills.onclick = e => {
      const b = e.target.closest("[data-day]"); if (!b) return;
      const el = box.children[+b.dataset.day]; if (!el) return;
      mark(+b.dataset.day);
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - pills.offsetHeight - 70, behavior: reduceMotion() ? "auto" : "smooth" });
    };
    if (dayIO) dayIO.disconnect();
    if (!("IntersectionObserver" in window)) return;
    dayIO = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) mark([...box.children].indexOf(en.target)); }), { rootMargin: "-40% 0px -55% 0px" });
    [...box.children].forEach(c => dayIO.observe(c));
  }

  /* ---------- Voyage courant (affiché dans « Mon voyage », suivi dans « Budget ») ---------- */
  let current = null, editItin = false;
  const curTrip = () => { if (!current) return null; const x = loadTrips().find(y => y.id === current); return x && !x.deleted ? x : null; };
  // Modifie les données du voyage courant, l'enregistre et le synchronise.
  function patchTrip(fn) {
    const list = loadTrips(), x = list.find(y => y.id === current);
    if (!x || x.deleted) return null;
    fn(x.data); x.updatedAt = Date.now(); storeTrips(list); syncSoon();
    return x;
  }
  // Itinéraire enregistré : [{ kind, items: [{ k: index dans PLACES } | { c: "lieu ajouté" }] }]
  const serializeItin = (dest, days) => { const ps = (window.PLACES && PLACES[dest.id]) || []; return days.map(d => ({ kind: d.kind, items: d.places.map(p => ({ k: ps.indexOf(p) })) })); };
  function ensureItin(dest) {
    const tr = curTrip();
    if (tr && Array.isArray(tr.data.itin)) return tr.data.itin;
    const gen = serializeItin(dest, buildItinerary(dest, dayCount()));
    if (tr) patchTrip(d => { d.itin = gen; });
    return gen;
  }

  function renderTrip() {
    const dest = destById(plan.dest), name = L(dest.name), days = dayCount();
    $("#tripMeta").textContent = days + " " + t("days") + " · " + t("n_trav").replace("{n}", plan.trav) + (plan.from ? " · " + t("dep_from").replace("{c}", plan.from) : "");
    $("#tripTitle").textContent = name;
    $(".hero-bg.alt").style.backgroundImage = bgOf(dest);
    $("#tripBody").innerHTML = '<div class="itin-head"><h2 class="serif">' + t("itin_title") + '</h2><button type="button" class="btn text" id="itinEdit"><svg><use href="#i-edit"/></svg><span>' + t(editItin ? "itin_done" : "itin_edit") + "</span></button></div>" +
      '<div class="itin-wrap"><div class="day-pills scroller" id="dayPills" role="group" aria-label="' + esc(t("days_nav")) + '"></div><div id="itin" class="itin"></div></div>' +
      (days > MAX_DAYS ? '<p class="muted small">' + t("it_capped").replace("{n}", MAX_DAYS) + "</p>" : "") +
      '<p class="muted small">' + t("it_note") + '</p><button type="button" class="trip-budget card-box" id="tripBudget"></button><section id="tripDocs" class="docs glass"></section><div class="links" id="tripLinks"></div>' +
      '<div class="fl-head"><svg><use href="#i-plane"/></svg><h2 class="serif">' + t("fl_title") + '</h2></div><div id="tripFlights"></div>';
    setCredit($("#tripCredit"), dest.id);
    $("#itinEdit").onclick = () => { editItin = !editItin; $("#itinEdit span").textContent = t(editItin ? "itin_done" : "itin_edit"); renderItin(dest, false); };
    renderItin(dest, true);
    renderTripBudget();
    renderDocs(dest);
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
  // Carte budget de « Mon voyage » : budget, dépensé, reste et part dépensée (dépenses réelles saisies).
  function renderTripBudget() {
    const box = $("#tripBudget"); if (!box) return;
    const tr = curTrip(), total = tr ? (+tr.data.budget || 0) : (plan.budget >= 0 ? plan.budget : 0), spent = tr ? spentOf(tr.data) : 0;
    const pct = total > 0 ? Math.min(100, Math.round(spent / total * 100)) : 0, C = 2 * Math.PI * 24;
    box.innerHTML = '<span class="tb-txt"><span class="muted small">' + esc(t("trip_budget")) + "</span><b>" + fmt(total) + " DA</b>" +
      '<span class="muted small">' + esc(t("budget_spent").replace("{s}", fmt(spent) + " DA").replace("{r}", fmt(total - spent) + " DA")) + "</span></span>" +
      '<svg class="tb-ring" viewBox="0 0 60 60" role="img" aria-label="' + esc(t("trip_spent_pct").replace("{p}", pct)) + '"><circle class="bg" cx="30" cy="30" r="24" stroke-width="6"/>' +
      '<circle class="fg" cx="30" cy="30" r="24" stroke-width="6" stroke-dasharray="' + (C * pct / 100).toFixed(1) + " " + C.toFixed(1) + '" transform="rotate(-90 30 30)"/>' +
      '<text x="30" y="35" text-anchor="middle">' + pct + "%</text></svg>" + '<svg class="chev" aria-hidden="true"><use href="#i-chev"/></svg>';
    box.onclick = () => go("budget");
  }
  function buildTrip() {
    $("#tripBody").innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
    go("trip");
    setTimeout(() => { tripBuilt = true; saveTrip(); renderTrip(); toast(t("created")); }, 1100);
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
    const dest = destById(plan.dest), id = newId();
    list.unshift({ id, updatedAt: Date.now(), deleted: false, data: { dest: plan.dest, d1: plan.d1, d2: plan.d2, trav: plan.trav, budget: plan.budget,
      interests: [...selected], from: plan.from, nat: plan.nat, itin: serializeItin(dest, buildItinerary(dest, dayCount())), docs: {}, exp: [], people: [] } });
    current = id; editItin = false;
    storeTrips(list); renderSaved(); syncSoon();
  }
  function deleteTrip(id) {
    const list = loadTrips(), x = list.find(y => y.id === id); if (!x) return;
    Object.assign(x, { deleted: true, updatedAt: Date.now(), data: {} });
    if (current === id) { current = null; tripBuilt = false; }
    storeTrips(list); renderSaved(); syncSoon();
  }
  const liveTrips = () => loadTrips().filter(x => !x.deleted && x.data.dest && destById(x.data.dest)).sort((a, b) => b.updatedAt - a.updatedAt);
  // « 12–17 mai 2027 » (formatRange regroupe le mois et l'année communs).
  const dRange = d => { if (!d.d1) return ""; const day = x => new Date(x + "T12:00:00");
    try { const f = new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", year: "numeric" });
      return d.d2 && d.d2 !== d.d1 && f.formatRange ? f.formatRange(day(d.d1), day(d.d2)) : f.format(day(d.d1)); } catch (e) { return d.d1 + (d.d2 ? " – " + d.d2 : ""); } };
  function openSaved(id) {
    const x = liveTrips().find(y => y.id === id); if (!x) return;
    Object.assign(plan, { dest: x.data.dest, d1: x.data.d1 || "", d2: x.data.d2 || "", trav: x.data.trav || 1, budget: x.data.budget || 0 });
    // Centres d'intérêt du voyage (anciens voyages sans cette donnée : sélection actuelle conservée).
    if (Array.isArray(x.data.interests)) { selected = new Set(x.data.interests.filter(k => INTERESTS.includes(k))); $$("#interestChips,#planChips").forEach(renderChips); }
    current = x.id; editItin = false;
    tripBuilt = true; renderTrip(); go("trip");
  }
  function renderSaved() {
    const box = $("#savedTrips"), trips = liveTrips();
    renderResume(trips); renderPCard(trips);
    if (!trips.length) { box.innerHTML = '<p class="muted small">' + t("no_trips") + "</p>"; return; }
    box.innerHTML = trips.map(x => { const d = destById(x.data.dest);
      return '<div class="tcard card-box"><button class="saved" data-id="' + esc(x.id) + '"><span class="tthumb" style="background-image:' + esc(bgThumb(d)) + '"></span>' +
        '<span class="tinfo"><b>' + esc(L(d.name)) + '</b><span class="muted">' + esc(dRange(x.data)) + '</span><span class="muted small">' + esc(t("n_trav").replace("{n}", x.data.trav || 1)) + "</span></span></button>" +
        '<button class="icon-btn del" data-id="' + esc(x.id) + '" aria-label="' + esc(t("delete_trip")) + '"><svg><use href="#i-trash"/></svg></button></div>'; }).join("");
    $$(".saved", box).forEach(b => b.onclick = () => openSaved(b.dataset.id));
    $$(".del", box).forEach(b => b.onclick = () => deleteTrip(b.dataset.id));
  }
  // Explorer : reprendre le dernier voyage (données réelles de l'appareil), sinon inviter à planifier.
  function renderResume(trips) {
    const el = $("#resume"); if (!el) return;
    const x = trips[0], d = x && destById(x.data.dest);
    const ph = esc(bgThumb(d || DESTINATIONS[0])), ph2 = esc(bgThumb(DESTINATIONS[1] || DESTINATIONS[0]));
    el.innerHTML = '<span class="r-txt"><span class="r-k muted small"><svg><use href="#' + (x ? "i-trip" : "i-plan") + '"/></svg>' + esc(t(x ? "nav_trip" : "nav_plan")) + "</span>" +
      "<b>" + esc(t(x ? "ex_continue" : "ex_start")) + '</b><span class="muted">' + esc(x ? L(d.name) + (x.data.d1 ? " · " + dRange(x.data) : "") : t("ex_start_sub")) + '<svg class="chev"><use href="#i-chev"/></svg></span></span>' +
      '<span class="r-stack" aria-hidden="true"><i style="background-image:' + (x ? ph : ph2) + '"></i><i style="background-image:' + ph + '"></i></span>';
    el.onclick = () => { if (x) openSaved(x.id); else { step = 1; showStep(); go("plan"); } };
  }
  // Profil : carte d'identité + chiffres réels calculés à partir des voyages enregistrés.
  function renderPCard(trips) {
    const av = $("#pAvatar"); if (!av) return;
    trips = trips || liveTrips();
    const email = acct.user && acct.user.email;
    av.innerHTML = email ? esc(email.charAt(0).toUpperCase()) : '<svg><use href="#i-user"/></svg>';
    $("#pName").textContent = email ? email.split("@")[0] : t("pf_guest");
    $("#pSub").textContent = t(email ? "pf_synced" : "pf_local");
    const days = trips.reduce((n, x) => n + (x.data.d1 && x.data.d2 ? Math.max(1, Math.round((new Date(x.data.d2) - new Date(x.data.d1)) / 864e5) + 1) : 0), 0);
    const stats = [[trips.length, "pf_trips"], [new Set(trips.map(x => x.data.dest)).size, "pf_dests"], [days, "pf_days"]];
    $("#pStats").innerHTML = stats.map(v => "<div><b>" + v[0] + '</b><span class="small">' + esc(t(v[1])) + "</span></div>").join("");
  }

  /* ---------- Compte et synchronisation (backend facultatif) ---------- */
  const acct = { available: false, user: null, mail: false, lastSync: 0, busy: false, err: "", resetToken: null };
  const errMsg = e => { const k = "err_" + (e && e.code); return I18N.fr[k] ? t(k) : t("err_generic"); };
  function renderAccount() {
    const box = $("#account"); if (!box) return; renderPCard();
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


  /* ---------- Documents et dossier visa (Schengen : pièces du code des visas de l'UE) ---------- */
  let docsToken = 0;
  const addDays = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return d; };
  const isoDay = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  // Fichier calendrier (.ics) : ouvert par Calendrier (iPhone), Google Agenda, Outlook…
  function downloadIcs(file, ev) {
    const e = x => String(x).replace(/[\;,]/g, m => "\\" + m).replace(/\n/g, "\\n");
    const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    const L2 = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Plan Voyage//FR", "CALSCALE:GREGORIAN", "BEGIN:VEVENT", "UID:" + newId() + "@plan-voyage", "DTSTAMP:" + stamp,
      ev.allDay ? "DTSTART;VALUE=DATE:" + ev.start : "DTSTART:" + ev.start, ev.allDay ? "DTEND;VALUE=DATE:" + ev.end : "DTEND:" + ev.end, "SUMMARY:" + e(ev.title)];
    if (ev.desc) L2.push("DESCRIPTION:" + e(ev.desc));
    if (ev.alarm) L2.push("BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", "DESCRIPTION:" + e(ev.title), "END:VALARM");
    L2.push("END:VEVENT", "END:VCALENDAR");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([L2.join("\r\n") + "\r\n"], { type: "text/calendar;charset=utf-8" }));
    a.download = file; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  async function renderDocs(dest) {
    const box = $("#tripDocs"); if (!box) return;
    const token = ++docsToken, tr = curTrip(), data = tr ? tr.data : {}, nat = data.nat || plan.nat;
    box.innerHTML = '<div class="skeleton" style="height:120px;margin:0"></div>';
    const visa = await Services.call("visa", "check", { nationality: nat, cc: dest.cc, officialUrl: dest.visaUrl }).catch(() => ({ status: "unknown", source: "sample", officialUrl: dest.visaUrl }));
    if (token !== docsToken || !$("#tripDocs")) return;
    const needVisa = !["visa_free", "same"].includes(visa.status);
    const sv = SCHENGEN.includes(dest.cc) && needVisa;
    const keys = sv ? VISA_DOCS.schengen.map(k => "sv_" + k) : (needVisa ? ["doc_visa"] : []).concat(VISA_DOCS.base.map(k => "doc_" + k));
    const done = data.docs || {};
    const count = () => keys.filter(k => (curTrip() || { data: {} }).data.docs && curTrip().data.docs[k]).length;
    const a = (h, x) => '<a href="' + esc(h) + '" target="_blank" rel="noopener noreferrer">' + esc(x) + "</a>";
    let html = '<div class="docs-head"><h2 class="serif">' + t(sv ? "docs_schengen" : "docs_title") + '</h2><span class="muted small" id="docsCount"></span></div>' +
      '<p class="small">' + esc(t("visa")) + " : " + esc(visaText(visa)) + " " + tag(visa.source) + "</p>";
    if (sv && plan.d1) {
      const from = addDays(plan.d1, -VISA_DOCS.earliestDays), to = addDays(plan.d1, -VISA_DOCS.latestDays), late = isoDay(to) < isoDay(new Date());
      html += '<p class="small' + (late ? " warn" : "") + '">' + esc(t(late ? "sv_late" : "sv_window").replace("{a}", dateFmt(from)).replace("{b}", dateFmt(to))) + "</p>";
    }
    if (sv) html += '<p class="small" id="svFee">' + esc(t("sv_fee_eur").replace("{v}", VISA_DOCS.feeEur + " €")) + "</p>";
    html += '<div class="checks">' + keys.map(k => '<label class="check"><input type="checkbox" data-doc="' + k + '"' + (done[k] ? " checked" : "") + "><span>" + esc(t(k)) + "</span></label>").join("") + "</div>";
    if (sv) html += '<label class="field glass"><span class="muted">' + t("sv_appt_date") + '</span><input type="datetime-local" id="apptInput" value="' + esc(data.appt || "") + '"></label>' +
      '<button type="button" class="link-btn glass cal-btn" id="apptIcs"><span>' + t("sv_appt_cal") + '</span><svg><use href="#i-calendar"/></svg></button>';
    if (plan.d1) html += '<button type="button" class="link-btn glass cal-btn" id="tripIcs"><span>' + t("trip_cal") + '</span><svg><use href="#i-calendar"/></svg></button>';
    html += '<p class="muted small fx-note">' + (sv ? t("sv_source").replace("{l}", a(VISA_DOCS.source, t("sv_source_name"))).replace("{d}", esc(dateFmt(Date.parse(VISA_DOCS.checkedAt + "T12:00:00")))) + " " : "") + visaNote(visa) + "</p>";
    box.innerHTML = html;
    const showCount = () => { const c = $("#docsCount"); if (c) c.textContent = t("docs_ready").replace("{n}", count()).replace("{t}", keys.length); };
    showCount();
    $$("[data-doc]", box).forEach(cb => cb.onchange = () => { patchTrip(d => { d.docs = d.docs || {}; if (cb.checked) d.docs[cb.dataset.doc] = true; else delete d.docs[cb.dataset.doc]; }); showCount(); });
    const ai = $("#apptInput");
    if (ai) ai.onchange = () => patchTrip(d => { d.appt = ai.value; });
    const name = L(dest.name);
    if ($("#apptIcs")) $("#apptIcs").onclick = () => {
      if (!ai.value) { invalid(ai, t("sv_appt_need")); return; }
      const st = new Date(ai.value), en = new Date(st.getTime() + 3600e3), f = d => isoDay(d).replace(/-/g, "") + "T" + String(d.getHours()).padStart(2, "0") + String(d.getMinutes()).padStart(2, "0") + "00";
      downloadIcs("rendez-vous-visa.ics", { start: f(st), end: f(en), title: t("sv_appt_title").replace("{d}", name), desc: keys.map(k => "- " + t(k)).join("\n"), alarm: true });
    };
    if ($("#tripIcs")) $("#tripIcs").onclick = () => downloadIcs("voyage.ics", { allDay: true, start: plan.d1.replace(/-/g, ""), end: isoDay(addDays(plan.d2 || plan.d1, 1)).replace(/-/g, ""), title: t("trip_to").replace("{d}", name) });
    if (sv) {
      const fx = await Services.call("fx", "rate", { from: "DZD", to: "EUR" }).catch(() => null), el = $("#svFee");
      if (token !== docsToken || !el || !fx || !fx.rate) return;
      const v = fmt(VISA_DOCS.feeEur * fx.rate) + " DA";
      el.innerHTML = esc(t(fx.source === "live" ? "sv_fee_dzd" : "sv_fee_dzd_sample").replace("{e}", VISA_DOCS.feeEur + " €").replace("{v}", v).replace("{d}", fx.updatedAt ? dateFmt(fx.updatedAt) : "")) + " " + tag(fx.source);
    }
  }

  /* ---------- Dépenses du voyage : multi-devises, converties au taux officiel du jour, partage ---------- */
  const EXP_CATS = ["transport", "stay", "activities", "meals", "other"], EXP_MAX = 150;
  const CURRENCIES = (() => { try { return Intl.supportedValuesOf("currency"); } catch (e) { return []; } })();
  const curName = c => { try { return new Intl.DisplayNames([lang], { type: "currency" }).of(c); } catch (e) { return c; } };
  const validCur = c => /^[A-Z]{3}$/.test(c) && (!CURRENCIES.length || CURRENCIES.includes(c) || c === "DZD");
  const moneyX = (v, cur) => { try { return new Intl.NumberFormat(lang, { style: "currency", currency: cur, maximumFractionDigits: 2 }).format(+v); } catch (e) { return v + " " + cur; } };
  const peopleOf = d => { const n = Math.max(1, Math.min(20, +d.trav || 1)), p = Array.isArray(d.people) ? d.people.slice(0, n) : []; while (p.length < n) p.push(""); return p; };
  const personName = (d, i) => peopleOf(d)[i] || t("person_n").replace("{n}", i + 1);
  const spentOf = d => (Array.isArray(d.exp) ? d.exp : []).reduce((s, x) => s + (x.dzd || 0), 0);
  // Remboursements : chacun doit la même part ; les soldes négatifs remboursent les positifs (méthode gloutonne).
  function settlements(d) {
    const n = peopleOf(d).length, paid = Array(n).fill(0), exp = (d.exp || []).filter(x => x.dzd != null);
    exp.forEach(x => { if (x.by < n) paid[x.by] += x.dzd; });
    const share = paid.reduce((a, b) => a + b, 0) / n, bal = paid.map((p, i) => ({ i, v: p - share }));
    const deb = bal.filter(x => x.v < -1).sort((a, b) => a.v - b.v), cre = bal.filter(x => x.v > 1).sort((a, b) => b.v - a.v), out = [];
    while (deb.length && cre.length) {
      const m = Math.min(-deb[0].v, cre[0].v);
      out.push({ from: deb[0].i, to: cre[0].i, v: m });
      deb[0].v += m; cre[0].v -= m;
      if (deb[0].v > -1) deb.shift();
      if (cre[0].v < 1) cre.shift();
    }
    return out;
  }
  function renderExpenses() {
    const box = $("#expenses"); if (!box) return;
    const tr = curTrip();
    if (!tr) {
      box.innerHTML = '<p class="muted small">' + t("exp_need_trip") + '</p><button type="button" class="btn ghost block" id="expPlan">' + t("nav_plan") + "</button>";
      $("#expPlan").onclick = () => go("plan"); return;
    }
    const d = tr.data, dest = destById(d.dest), exp = (Array.isArray(d.exp) ? d.exp : []).slice().sort((a, b) => b.t - a.t), people = peopleOf(d);
    const opt = (v, txt, sel) => '<option value="' + esc(v) + '"' + (sel ? " selected" : "") + ">" + esc(txt) + "</option>";
    const last = exp[0] || {};
    let html = '<p class="muted small" style="margin-top:0">' + esc(t("exp_for").replace("{d}", L(dest.name))) + "</p>" +
      '<form class="exp-form glass" novalidate>' +
      '<div class="cb-host"><input name="l" maxlength="60" enterkeyhint="next" placeholder="' + esc(t("exp_label")) + '" aria-label="' + esc(t("exp_label")) + '"></div>' +
      '<div class="exp-row"><input name="a" type="number" inputmode="decimal" min="0" step="any" placeholder="' + esc(t("exp_amount")) + '" aria-label="' + esc(t("exp_amount")) + '">' +
      '<div class="cb-host"><input name="c" maxlength="40" autocapitalize="characters" value="' + esc(last.c || dest.currency) + '" aria-label="' + esc(t("exp_cur")) + '"></div></div>' +
      '<div class="exp-row"><select name="cat" aria-label="' + esc(t("exp_cat")) + '">' + EXP_CATS.map(c => opt(c, t("b_" + c), c === (last.cat || "meals"))).join("") + "</select>" +
      '<select name="by" aria-label="' + esc(t("exp_by")) + '">' + people.map((x, i) => opt(i, t("exp_paid_by").replace("{p}", personName(d, i)), i === (last.by || 0))).join("") + "</select></div>" +
      '<button class="btn gold block" type="submit">' + t("exp_add") + "</button></form>";
    html += exp.length ? exp.map(x => '<div class="exp glass"><div class="exp-main"><b>' + esc(x.l) + '</b><span class="muted small">' + esc(t("b_" + x.cat) + " · " + personName(d, x.by) + " · " + dShort(new Date(x.t).toISOString())) + "</span></div>" +
        '<div class="exp-amt"><b>' + esc(moneyX(x.a, x.c)) + "</b>" + (x.c !== "DZD" ? '<span class="muted small">' + (x.dzd != null ? "≈ " + fmt(x.dzd) + " DA" : esc(t("exp_unconverted"))) + (x.src === "sample" ? " " + tag("sample") : "") + "</span>" : "") + "</div>" +
        '<button type="button" class="icon-btn del" data-del="' + esc(x.id) + '" aria-label="' + esc(t("exp_delete")) + '"><svg><use href="#i-trash"/></svg></button></div>').join("")
      : '<p class="muted small">' + t("exp_none") + "</p>";
    if (exp.some(x => x.c !== "DZD" && x.dzd != null)) html += '<p class="muted small">' + t("exp_rate_note") + "</p>";
    if (people.length > 1) {
      const st = settlements(d);
      html += '<div class="settle glass"><h3 class="serif">' + t("exp_settle") + "</h3>" +
        (st.length ? st.map(x => '<p class="small">' + esc(t("exp_owes").replace("{a}", personName(d, x.from)).replace("{b}", personName(d, x.to)).replace("{v}", fmt(x.v) + " DA")) + "</p>").join("") : '<p class="muted small">' + t("exp_settled") + "</p>") +
        (exp.some(x => x.dzd == null) ? '<p class="muted small">' + t("exp_unconv_note") + "</p>" : "") + "</div>";
    }
    html += '<details class="people glass"><summary>' + t("exp_people") + "</summary>" + people.map((x, i) =>
      '<input data-person="' + i + '" maxlength="30" value="' + esc(x) + '" placeholder="' + esc(t("person_n").replace("{n}", i + 1)) + '" aria-label="' + esc(t("person_n").replace("{n}", i + 1)) + '">').join("") + "</details>";
    box.innerHTML = html;

    const form = $(".exp-form", box);
    // Suggestions : libellés déjà saisis pour ce voyage, puis libellés courants.
    Combobox(form.l, {
      minChars: 0,
      source: q => {
        const n = N(q), mine = [...new Set((d.exp || []).map(x => x.l))];
        const common = ["exp_s_flight", "exp_s_hotel", "exp_s_taxi", "exp_s_restaurant", "exp_s_museum", "exp_s_groceries", "exp_s_sim", "exp_s_souvenirs", "exp_s_visa", "exp_s_insurance"].map(t);
        return [...new Set(mine.concat(common))].filter(x => !n || N(x).includes(n)).map(x => ({ label: x }));
      },
      onPick: it => { form.l.value = it.label; form.a.focus(); }
    });
    Combobox(form.c, {
      showAll: true, max: 12,
      source: q => {
        const n = N(q), top = [...new Set(["DZD", dest.currency, "EUR", "USD", "TND", "MAD", "TRY"])];
        const all = [...new Set(top.concat(CURRENCIES))];
        return all.filter(c => !n || c.toLowerCase().startsWith(n) || N(curName(c)).includes(n)).map(c => ({ label: c, sub: curName(c), value: c }));
      },
      onPick: it => { form.c.value = it.value; }
    });
    form.onsubmit = async e => {
      e.preventDefault();
      const l = form.l.value.trim(), a = +String(form.a.value).replace(",", "."), c = form.c.value.trim().toUpperCase();
      if (!l) return invalid(form.l, t("exp_err_label"));
      if (!(a > 0) || a > 1e9) return invalid(form.a, t("exp_err_amount"));
      if (!validCur(c)) return invalid(form.c, t("exp_err_cur"));
      if ((d.exp || []).length >= EXP_MAX) { toast(t("exp_full").replace("{n}", EXP_MAX)); return; }
      $$("button", form).forEach(b => b.disabled = true);
      let dzd = null, src = null, at = null;
      if (c === "DZD") dzd = a;
      else {
        const fx = await Services.call("fx", "rate", { from: "DZD", to: c }).catch(() => null);
        if (fx && fx.rate) { dzd = Math.round(a * fx.rate * 100) / 100; src = fx.source; at = fx.updatedAt || null; }
      }
      patchTrip(x => { x.exp = Array.isArray(x.exp) ? x.exp : []; x.exp.push({ id: newId(), l, a, c, cat: form.cat.value, by: +form.by.value, dzd, src, at, t: Date.now() }); });
      toast(dzd == null ? t("exp_added_unconv") : t("exp_added"));
      animateBudget();
    };
    $$("[data-del]", box).forEach(b => b.onclick = () => {
      if (!confirm(t("exp_confirm_del"))) return;
      patchTrip(x => { x.exp = (x.exp || []).filter(y => y.id !== b.dataset.del); }); animateBudget();
    });
    $$("[data-person]", box).forEach(inp => inp.onchange = () => {
      patchTrip(x => { const p = peopleOf(x); p[+inp.dataset.person] = inp.value.trim().slice(0, 30); x.people = p; });
      animateBudget(); const det = $("details.people", box); if (det) det.open = true;
    });
  }

  /* ---------- Profil + sélecteur de nationalité ---------- */
  /* ---------- Champs avec suggestions : recherche, destination, nationalité, départ ---------- */
  const N = Combobox.norm;
  const destNames = d => [...Object.values(d.name), country(d.cc), d.iata];
  const destMatches = q => { const n = N(q); return DESTINATIONS.filter(d => !n || destNames(d).some(x => N(x).includes(n))); };
  const destMatch = q => { const n = N(q); return n ? DESTINATIONS.find(d => destNames(d).some(x => N(x) === n)) : null; };
  const destItem = d => ({ label: L(d.name), sub: country(d.cc), value: d.id, d });
  const apNames = a => a[2].split("|");
  const apName = a => { const n = apNames(a); return lang === "fr" ? n[0] : lang === "ar" ? n[2] : n[1]; };
  const apLabel = a => apName(a) + " (" + a[0] + ")";
  const POPULAR_FROM = ["ALG", "ORN", "CZL", "AAE", "TUN", "DJE", "CMN", "PAR"];
  // Classement : code exact, puis nom qui commence par le texte, puis nom qui le contient.
  function airportMatches(q) {
    const n = N(q), up = q.trim().toUpperCase();
    if (!n) return POPULAR_FROM.map(c => AIRPORTS.find(a => a[0] === c)).filter(Boolean);
    const rank = a => a[0] === up ? 0 : apNames(a).some(x => N(x).startsWith(n)) ? 1 : (a[0].startsWith(up) || apNames(a).some(x => N(x).includes(n))) ? 2 : 9;
    return AIRPORTS.map(a => [a, rank(a)]).filter(x => x[1] < 9).sort((x, y) => x[1] - y[1]).map(x => x[0]);
  }
  function countryMatches(q) {
    const n = N(q), up = q.trim().toUpperCase();
    const all = COUNTRIES.map(cc => [cc, country(cc)]).sort((a, b) => a[1].localeCompare(b[1], lang));
    if (!n) return [["DZ", country("DZ")], ["TN", country("TN")], ["MA", country("MA")], ["FR", country("FR")]].concat(all.filter(x => !["DZ", "TN", "MA", "FR"].includes(x[0])));
    const rank = x => x[0] === up ? 0 : N(x[1]).startsWith(n) ? 1 : N(x[1]).includes(n) ? 2 : 9;
    return all.map(x => [x, rank(x)]).filter(x => x[1] < 9).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  }
  function syncFields() {
    const di = $("#destInput"); if (di && document.activeElement !== di) di.value = L(destById(plan.dest).name);
    const ni = $("#natInput"), nv = $("#natValue");
    if (ni && document.activeElement !== ni) { nv.value = nv.value || plan.nat; ni.value = country(nv.value); }
    const fi = $("#fromInput"); if (fi && document.activeElement !== fi) {
      const a = AIRPORTS.find(x => fi.value.endsWith("(" + x[0] + ")")); if (a) fi.value = apLabel(a);  // nom dans la langue choisie
    }
  }
  (function setupFields() {
    const hs = $("#heroSearch");
    Combobox(hs, {
      showAll: false, minChars: 0,
      source: q => destMatches(q).map(destItem),
      onPick: it => { hs.value = ""; hs.blur(); openSheet(it.d); },
      onEnter: q => { const m = destMatches(q); if (m.length) { hs.blur(); openSheet(m[0]); } else toast(t("no_match")); }
    });
    const di = $("#destInput");
    Combobox(di, { showAll: true, source: q => destMatches(q).map(destItem), onPick: it => { plan.dest = it.value; di.value = it.label; } });
    di.addEventListener("blur", () => setTimeout(() => { if (document.activeElement === di) return; const m = destMatch(di.value); if (m) plan.dest = m.id; di.value = L(destById(plan.dest).name); }, 150));

    const ni = $("#natInput"), nv = $("#natValue");
    Combobox(ni, { showAll: true, max: 250, source: q => countryMatches(q).map(x => ({ label: x[1], sub: x[0], value: x[0] })), onPick: it => { nv.value = it.value; ni.value = it.label; } });
    ni.addEventListener("blur", () => setTimeout(() => {
      if (document.activeElement === ni) return;
      const m = countryMatches(ni.value)[0]; if (m && (N(m[1]) === N(ni.value) || m[0] === ni.value.trim().toUpperCase())) nv.value = m[0];
      ni.value = country(nv.value || plan.nat);
    }, 150));

    const fi = $("#fromInput");
    Combobox(fi, {
      showAll: true,
      source: async q => {
        const loc = airportMatches(q).map(a => ({ label: apLabel(a), sub: country(a[1]) }));
        if (loc.length >= 3 || q.trim().length < 3) return loc;
        // Peu de résultats locaux : lieux de l'API de vols (si le backend est configuré).
        const api = await Services.call("flights", "suggest", q).catch(() => []);
        const seen = new Set(loc.map(x => x.label));
        return loc.concat(api.map(l => ({ label: l.name.charAt(0) + l.name.slice(1).toLowerCase() + " (" + l.iata + ")", sub: l.country ? country(l.country) : "" })).filter(x => !seen.has(x.label)));
      },
      onPick: it => { fi.value = it.label; }
    });
  })();

  $$("#s-profile [data-plan]").forEach(b => b.onclick = () => { step = 1; showStep(); go("plan"); });
  $("#pLang").onclick = () => $("#langBtn").click();
  $("#pTheme").onclick = () => { $("#themeBtn").click(); renderProfile(); };
  function renderProfile() {
    $("#pNat").textContent = country(plan.nat); $("#pFrom").textContent = plan.from; $("#pTrav").textContent = plan.trav;
    $("#pLangV").textContent = lang.toUpperCase(); $("#pThemeV").textContent = t(theme === "dark" ? "theme_dark" : "theme_light");
    renderPCard();
    const f = $("#planForm"); f.from.value = plan.from; f.trav.value = plan.trav; $("#natValue").value = plan.nat; syncFields();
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
    const tr = curTrip(), total = tr ? (+tr.data.budget || 0) : (plan.budget >= 0 ? plan.budget : 200000);
    const spent = tr ? spentOf(tr.data) : 0, byCat = {};
    if (tr) (tr.data.exp || []).forEach(x => { byCat[x.cat] = (byCat[x.cat] || 0) + (x.dzd || 0); });
    budgetEquiv(total);
    const sp = $("#budgetSpent");
    sp.textContent = tr ? t("budget_spent").replace("{s}", fmt(spent) + " DA").replace("{r}", fmt(total - spent) + " DA") : "";
    sp.classList.toggle("over", spent > total);
    const days = dayCount(), trav = Math.max(1, plan.trav || 1);
    $("#budgetPpd").textContent = t("budget_ppd").replace("{v}", fmt(total / days / trav) + " DA").replace("{d}", days).replace("{p}", trav);
    const el = $("#budgetTotal"), t0 = performance.now();
    (function tick(now) {
      const p = reduceMotion() ? 1 : Math.min(1, (now - t0) / 1200), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(total * e) + " DA";
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
    // Anneau : part du budget déjà dépensée (dépenses enregistrées, converties en DA).
    const frac = total > 0 ? Math.min(1, spent / total) : 0;
    const fg = $("#donutFg"); fg.style.strokeDashoffset = 478; fg.classList.toggle("over", spent > total);
    requestAnimationFrame(() => requestAnimationFrame(() => { fg.style.strokeDashoffset = 478 * (1 - frac); }));
    const rows = BUDGET_SPLIT.map(b => ({ key: b.key, pct: b.pct, plan: total * b.pct / 100 }));
    if (byCat.other) rows.push({ key: "other", pct: 0, plan: 0 });
    $("#bars").innerHTML = rows.map(b => {
      const s = byCat[b.key] || 0, w = b.plan > 0 ? Math.min(100, s / b.plan * 100) : (s > 0 ? 100 : 0);
      const right = s > 0 ? t("bar_spent").replace("{s}", fmt(s)).replace("{p}", fmt(b.plan)) : fmt(b.plan) + " DA · " + b.pct + " %";
      return '<div class="bar"><div class="bar-top"><span>' + t("b_" + b.key) + '</span><span class="muted">' + esc(right) +
        '</span></div><div class="bar-track"><div class="bar-fill' + (s > b.plan && b.plan > 0 ? " over" : "") + '" data-w="' + w + '"></div></div></div>';
    }).join("");
    renderExpenses();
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
  applyTheme(); showStep(); applyLang(); observeReveals(); initAccount(); onPhoto();
  // Animation d'accueil (logo 3D) : une fois par jour, jamais si l'appareil demande moins d'animations (js/intro.js)
  try {
    if (window.PVIntro && PVIntro.due()) PVIntro.play({ tagline: t("intro_tag"), skipLabel: t("intro_skip") });
  } catch (e) {}
  // Mode hors ligne (PWA) : seulement en http(s), pas en ouvrant le fichier directement.
  // (try : dans un cadre isolé, par ex. une visionneuse, l'accès au service worker peut lever une erreur.)
  // Mise à jour : sur iPhone, une app de l'écran d'accueil est souvent reprise sans être rechargée.
  // On vérifie donc la version à chaque retour dans l'app ; une nouvelle version est appliquée en rechargeant
  // la page à ce moment-là (au retour dans l'app, ou tout de suite si elle vient de s'ouvrir), jamais en pleine saisie.
  try {
    if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
      const hadSW = !!navigator.serviceWorker.controller, opened = Date.now();
      let pendingReload = false;
      navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(reg => {
        document.addEventListener("visibilitychange", () => {
          if (document.hidden) return;
          reg.update().catch(() => {});
          if (pendingReload) location.reload();
        });
      }).catch(() => {});
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!hadSW) return; // première installation : la page est déjà à jour
        if (Date.now() - opened < 6000 || document.hidden) location.reload(); else pendingReload = true;
      });
    }
  } catch (e) {}
  requestAnimationFrame(moveIndicator);
})();
