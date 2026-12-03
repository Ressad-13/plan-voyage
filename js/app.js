(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const store = {
    get(k, d) { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  const fmt = n => new Intl.NumberFormat("fr-FR").format(Math.round(n)).replace(/ /g, " ");

  let lang = store.get("pv_lang", "fr");
  let theme = store.get("pv_theme", "dark");
  let step = 1, selected = new Set(["Plages", "Culture"]), currentDest = null;
  const t = k => (I18N[lang] && I18N[lang][k]) || I18N.fr[k] || k;

  /* ---------- i18n + RTL + thème ---------- */
  function applyLang() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    $$("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
    $("#langLabel").textContent = lang.toUpperCase();
    $("#nextBtn").textContent = step === 3 ? t("create") : t("next");
    $("#stepLabel").textContent = t("step").replace("{n}", step);
    moveIndicator();
  }
  function applyTheme() {
    document.documentElement.dataset.theme = theme;
    $("#themeBtn use").setAttribute("href", theme === "dark" ? "#i-moon" : "#i-sun");
  }
  $("#langBtn").onclick = () => { lang = { fr: "en", en: "ar", ar: "fr" }[lang]; store.set("pv_lang", lang); applyLang(); };
  $("#themeBtn").onclick = () => { theme = theme === "dark" ? "light" : "dark"; store.set("pv_theme", theme); applyTheme(); };

  /* ---------- Navigation ---------- */
  function go(name) {
    $$(".screen").forEach(s => s.classList.toggle("active", s.dataset.screen === name));
    $$(".nav button").forEach(b => b.classList.toggle("active", b.dataset.go === name));
    window.scrollTo({ top: 0, behavior: "smooth" });
    moveIndicator();
    if (name === "budget") animateBudget();
    observeReveals();
  }
  function moveIndicator() {
    const b = $(".nav button.active"), ind = $("#navInd");
    if (!b) return;
    ind.style.width = b.offsetWidth - 8 + "px";
    const x = b.offsetLeft + 4;
    ind.style.transform = "translateX(" + x + "px)";
    ind.style.left = "0";
    if (document.dir === "rtl") ind.style.left = "auto", ind.style.right = "0",
      ind.style.transform = "translateX(" + -(b.parentElement.offsetWidth - b.offsetLeft - b.offsetWidth + 4) + "px)";
  }
  $$(".nav button").forEach(b => b.onclick = () => go(b.dataset.go));
  window.addEventListener("resize", moveIndicator);
  $("#searchBtn").onclick = () => go("plan");

  /* ---------- Chips ---------- */
  function renderChips(el) {
    el.innerHTML = "";
    INTERESTS.forEach(name => {
      const c = document.createElement("button");
      c.type = "button"; c.className = "chip" + (selected.has(name) ? " on" : ""); c.textContent = name;
      c.setAttribute("aria-pressed", selected.has(name));
      c.onclick = () => { selected.has(name) ? selected.delete(name) : selected.add(name); $$("#interestChips,#planChips").forEach(renderChips); };
      el.appendChild(c);
    });
  }

  /* ---------- Cartes destination (flou → net) ---------- */
  function renderCards() {
    const box = $("#cards"); box.innerHTML = "";
    DESTINATIONS.forEach((d, i) => {
      const b = document.createElement("button");
      b.className = "card reveal"; b.style.transitionDelay = i * 80 + "ms";
      b.innerHTML = '<div class="ph" style="background-image:' + d.gradient + '"><img alt="' + d.name + '" loading="lazy" src="' + d.photo + '"></div>' +
        '<div class="t serif">' + d.name + '</div><div class="muted small">' + d.country + "</div>";
      const img = $("img", b);
      img.onload = () => img.classList.add("loaded");
      img.onerror = () => img.remove();
      b.onclick = () => openSheet(d);
      box.appendChild(b);
    });
  }

  /* ---------- Bottom sheet avec geste de fermeture ---------- */
  const sheet = $("#sheet"), scrim = $("#scrim");
  function openSheet(d) {
    currentDest = d;
    $("#sheetTitle").textContent = d.name + ", " + d.country;
    $("#sheetText").textContent = d.text;
    $("#sheetPhoto").style.backgroundImage = "url('" + d.photo + "')," + d.gradient;
    $("#sheetFacts").innerHTML = d.facts.map(f => '<li><svg><use href="#i-check"/></svg>' + f + "</li>").join("");
    sheet.classList.add("open"); scrim.classList.add("open");
  }
  function closeSheet() { sheet.style.transform = ""; sheet.classList.remove("open"); scrim.classList.remove("open"); }
  scrim.onclick = closeSheet;
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });
  $("#sheetCta").onclick = () => { closeSheet(); go("plan"); toast(currentDest.name); };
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
  $("#prevBtn").onclick = () => { step = Math.max(1, step - 1); showStep(); };
  $("#planForm").onsubmit = e => {
    e.preventDefault();
    if (step < 3) { step++; showStep(); return; }
    const f = new FormData(e.target);
    $("#pNat").textContent = f.get("nat"); $("#pFrom").textContent = f.get("from"); $("#pTrav").textContent = f.get("trav");
    $("#budgetInput").dataset.v = f.get("budget");
    buildTrip(f);
  };

  /* ---------- Plan généré (démo avec skeleton) ---------- */
  function buildTrip(f) {
    const body = $("#tripBody");
    body.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
    go("trip");
    $("#tripMeta").textContent = "5 · " + f.get("trav");
    setTimeout(() => {
      const items = [
        ["1", "Arrivée et installation", "Transfert, hébergement, premier dîner", DESTINATIONS[0].gradient],
        ["2", "Découverte du centre historique", "Balade guidée, point de vue", DESTINATIONS[1].gradient],
        ["3", "Excursion nature ou mer", "Journée complète selon vos intérêts", DESTINATIONS[2].gradient]
      ];
      body.innerHTML = '<div style="height:18px"></div>' + items.map((x, i) =>
        '<div class="day glass reveal" style="transition-delay:' + i * 90 + 'ms"><div class="th" style="background-image:' + x[3] + '"></div>' +
        '<div><div class="k">JOUR ' + x[0] + '</div><div class="tt serif">' + x[1] + '</div><div class="muted small">' + x[2] + "</div></div></div>").join("") +
        '<p class="muted small">Itinéraire d’exemple. Branchez votre moteur de plan (API) dans buildTrip().</p>';
      observeReveals(); toast(t("created"));
    }, 1100);
  }

  /* ---------- Budget animé ---------- */
  function animateBudget() {
    const total = +($("#budgetInput").value || 200000);
    const el = $("#budgetTotal"), t0 = performance.now();
    (function tick(now) {
      const p = Math.min(1, (now - t0) / 1200), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(total * e) + " DA";
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
    const fg = $("#donutFg"); fg.style.strokeDashoffset = 478;
    requestAnimationFrame(() => requestAnimationFrame(() => { fg.style.strokeDashoffset = 478 * 0.3; }));
    $("#bars").innerHTML = BUDGET_SPLIT.map(b =>
      '<div class="bar"><div class="bar-top"><span>' + b.key + '</span><span class="muted">' + fmt(total * b.pct / 100) + " DA · " + b.pct +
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
  applyTheme();
  $$("#interestChips,#planChips").forEach(renderChips);
  renderCards(); applyLang(); showStep(); observeReveals();
  requestAnimationFrame(moveIndicator);
})();
