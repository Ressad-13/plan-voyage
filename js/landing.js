// Page vitrine (presentation.html) : langues (mêmes réglages que l'app), titres avec mot en italique,
// FAQ, apparition au défilement et capture qui suit l'étape lue. Aucune donnée externe n'est chargée ici.
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const LANGS = ["fr", "en", "es", "de", "it", "ar"];
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Langue : celle choisie dans l'app, sinon celle du navigateur si elle est proposée, sinon le français.
  let lang = store.get("pv_lang");
  if (!LANGS.includes(lang)) { const nav = (navigator.language || "fr").slice(0, 2); lang = LANGS.includes(nav) ? nav : "fr"; }
  const t = k => (I18N[lang] && I18N[lang][k]) || I18N.fr[k] || k;
  // « Votre voyage, *enfin* simple. » → le mot entre astérisques en italique doré.
  const withEm = s => esc(s).replace(/\*([^*]+)\*/g, "<em>$1</em>");
  const reduce = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function renderFaq() {
    const box = $("#faqList"); if (!box) return;
    const open = $$("details[open]", box).map(d => d.dataset.n);
    box.innerHTML = [1, 2, 3, 4, 5, 6].map(n => '<details data-n="' + n + '"' + (open.includes(String(n)) ? " open" : "") + '><summary><span>' + esc(t("lp_q" + n)) +
      '</span><svg aria-hidden="true"><use href="#i-plus"/></svg></summary><p>' + esc(t("lp_a" + n)) + "</p></details>").join("");
  }
  // Destination à la une et grandes photos : noms, textes et périodes de js/data.js, crédit de chaque photo.
  const L = o => (o && (o[lang] || o.fr)) || "";
  const country = cc => { try { return new Intl.DisplayNames([lang], { type: "region" }).of(cc); } catch (e) { return cc; } };
  const month = m => { try { return new Intl.DateTimeFormat(lang, { month: "long" }).format(new Date(2026, m - 1, 1)); } catch (e) { return String(m); } };
  const dest = id => (window.DESTINATIONS || []).find(d => d.id === id);
  const credit = id => { const c = window.PHOTO_CREDITS && PHOTO_CREDITS[id]; return c ? t("photo_by").replace("{a}", c.author) + " · " + c.license : ""; };
  function renderDest() {
    const d = dest("santorini"), band = $("#bandName");
    if (d && band) {
      $("#bandBg").style.backgroundImage = "url('" + encodeURI(d.photo) + "')";
      band.textContent = L(d.name);
      $("#bandText").textContent = L(d.text);
      $("#bandPills").innerHTML = [t("best_period") + " · " + month(d.months[0]) + " – " + month(d.months[1]), country(d.cc), t("tile_air") + " " + d.iata].map(x => "<span>" + esc(x) + "</span>").join("");
      const a = $("#bandCredit"), c = PHOTO_CREDITS[d.id]; a.textContent = credit(d.id); if (c) a.href = c.source;
    }
    const g = $("#destGrid"); if (!g) return;
    // « Cette saison » : destinations avec photo dont la meilleure période contient le mois en cours.
    const m = new Date().getMonth() + 1, inSeason = d => d.months[0] <= d.months[1] ? m >= d.months[0] && m <= d.months[1] : (m >= d.months[0] || m <= d.months[1]);
    let list = (window.DESTINATIONS || []).filter(d => d.photo && inSeason(d));
    if (list.length < 4) list = ["marrakech", "cappadocia", "chefchaouen", "bali"].map(dest).filter(Boolean);
    g.innerHTML = list.slice(0, 4).map(d =>
      '<a class="dcard" href="index.html"><img src="' + esc(d.photo.replace("assets/photos/", "assets/photos/thumb/")) + '" alt="" loading="lazy"><span class="cap"><b>' + esc(L(d.name)) + "</b><span>" +
      esc(country(d.cc) + " · " + month(d.months[0]) + " – " + month(d.months[1])) + "</span><small>" + esc(credit(d.id)) + "</small></span></a>").join("");
  }
  // Film au défilement : surtitre « 01 · Pays », nom, description et crédit de chaque photo.
  function renderFilm() {
    $$("#film [data-dest]").forEach((box, i) => {
      const d = dest(box.dataset.dest); if (!d) return;
      $('[data-f="k"]', box).textContent = "0" + (i + 1) + " · " + country(d.cc);
      $('[data-f="name"]', box).textContent = L(d.name);
      $('[data-f="text"]', box).textContent = L(d.text);
      $('[data-f="credit"]', box).textContent = credit(d.id);
    });
    const h = $('#film [data-f="credit-hero"]'); if (h) h.textContent = credit("hero");
    const r = $("#fmRingText"); if (r) r.textContent = (t("lp_open") + " · ").repeat(2);
  }
  function apply() {
    const h = document.documentElement;
    h.lang = lang; h.dir = lang === "ar" ? "rtl" : "ltr";
    document.title = t("lp_title");
    $$("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
    $$("[data-i18n-em]").forEach(el => { el.innerHTML = withEm(t(el.dataset.i18nEm)); });
    $$("[data-i18n-alt]").forEach(el => { el.alt = t("lp_shot") + " : " + t(el.dataset.i18nAlt).replace(/\*/g, ""); });
    $$("[data-i18n-aria]").forEach(el => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
    $("#lpLangLabel").textContent = lang.toUpperCase();
    renderFaq();
    renderDest();
    renderFilm();
  }
  $("#lpLang").onclick = () => { lang = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length]; store.set("pv_lang", lang); apply(); };

  // Barre de navigation : fond plus opaque dès qu'on défile.
  const nav = $(".lp-nav");
  const film = $("#film");
  const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > (film ? film.offsetHeight - 80 : 8));
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

  // Apparition douce des blocs (désactivée si « réduire les animations »).
  if (reduce() || !("IntersectionObserver" in window)) $$(".lp-reveal").forEach(el => el.classList.add("in"));
  else {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    $$(".lp-reveal").forEach(el => io.observe(el));
  }

  // Étapes : sur grand écran, la capture fixe à côté montre l'étape au centre de l'écran.
  const shot = $("#stepShot"), steps = $$(".step");
  if (shot && "IntersectionObserver" in window) {
    const so = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      steps.forEach(s => s.classList.toggle("active", s === e.target));
      const src = e.target.dataset.shot;
      if (shot.getAttribute("src") === src) return;
      if (reduce()) { shot.src = src; return; }
      shot.classList.add("swap");
      setTimeout(() => { shot.onload = () => shot.classList.remove("swap"); shot.src = src; }, 180);
    }), { rootMargin: "-45% 0px -45% 0px" });
    steps.forEach(s => so.observe(s));
    if (steps[0]) steps[0].classList.add("active");
  }

  apply();
})();
