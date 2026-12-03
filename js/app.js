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

  const LANGS = ["fr", "en", "es", "de", "it", "ar"];
  let lang = store.get("pv_lang", "fr"); if (!LANGS.includes(lang)) lang = "fr";
  let theme = store.get("pv_theme", "dark");
  let step = 1, selected = new Set(["beach", "culture"]), currentDest = null, sheetToken = 0;
  const plan = { nat: "Algérienne", from: "Djerba", trav: 2, d1: "", d2: "", budget: 200000 };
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
    window.scrollTo({ top: 0, behavior: "smooth" });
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
  const tag = src => '<span class="tag ' + (src === "live" ? "live" : "") + '">' + t(src === "live" ? "live" : "sample") + "</span>";

  /* ---------- Fiche destination (bottom sheet) + services ---------- */
  const sheet = $("#sheet"), scrim = $("#scrim");
  async function openSheet(d) {
    currentDest = d;
    const token = ++sheetToken, name = L(d.name);
    $("#sheetTitle").textContent = name + ", " + country(d.cc);
    $("#sheetText").textContent = L(d.text);
    $("#sheetPhoto").style.backgroundImage = "url('" + d.photo + "')," + d.gradient;
    const row = (lab, val) => '<li><span class="lab">' + lab + '</span><span class="val">' + val + "</span></li>";
    $("#sheetInfo").innerHTML = row(t("best_period"), month(d.months[0]) + " – " + month(d.months[1])) +
      '<li><div class="skeleton" style="height:44px;width:100%;margin:0"></div></li>';
    sheet.classList.add("open"); scrim.classList.add("open");

    const [wx, fx, visa] = await Promise.allSettled([
      Services.call("weather", "current", d),
      Services.call("fx", "rate", { from: "DZD", to: d.currency }),
      Services.call("visa", "check", { nationality: plan.nat, cc: d.cc })
    ]);
    if (token !== sheetToken) return;
    let html = row(t("best_period"), esc(month(d.months[0]) + " – " + month(d.months[1])));
    if (wx.status === "fulfilled") html += row(t("weather"), wxIcon(wx.value.condition) + wx.value.tempC + "°C · " + t("c_" + wx.value.condition) + tag(wx.value.source));
    if (fx.status === "fulfilled" && fx.value.rate) html += row(t("fx"), esc(t("from_to").replace("{to}", d.currency).replace("{rate}", fx.value.rate)) + tag(fx.value.source));
    if (visa.status === "fulfilled") html += row(t("visa"), t("unknown") + tag(visa.value.source));
    $("#sheetInfo").innerHTML = html;

    const links = [];
    const stays = await Services.call("stays", "links", { city: name, d1: plan.d1, d2: plan.d2, adults: plan.trav }).catch(() => null);
    const map = await Services.call("maps", "link", { city: name }).catch(() => null);
    if (token !== sheetToken) return;
    if (stays) links.push([stays.booking, t("hotels")], [stays.airbnb, t("villas")]);
    if (map) links.push([map.url, t("open_map")]);
    $("#sheetLinks").innerHTML = links.map(l => '<a class="link-btn glass" href="' + esc(l[0]) + '" target="_blank" rel="noopener noreferrer"><span>' + esc(l[1]) + '</span><svg><use href="#i-link"/></svg></a>').join("");
  }
  function closeSheet() { sheetToken++; sheet.style.transform = ""; sheet.classList.remove("open"); scrim.classList.remove("open"); }
  scrim.onclick = closeSheet;
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });
  $("#sheetCta").onclick = () => { const n = L(currentDest.name); closeSheet(); go("plan"); toast(n); };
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
    plan.nat = f.get("nat"); plan.from = f.get("from"); plan.trav = +f.get("trav") || 1;
    plan.d1 = f.get("d1"); plan.d2 = f.get("d2"); plan.budget = +f.get("budget") || 0;
    $("#pNat").textContent = plan.nat; $("#pFrom").textContent = plan.from; $("#pTrav").textContent = plan.trav;
    buildTrip();
  };

  /* ---------- Plan généré (démo avec skeleton) ---------- */
  let tripBuilt = false;
  function dayCount() {
    if (plan.d1 && plan.d2) { const n = Math.round((new Date(plan.d2) - new Date(plan.d1)) / 864e5) + 1; if (n > 0) return n; }
    return 5;
  }
  function renderTrip() {
    const items = [["1", "d1t", "d1s", DESTINATIONS[0].gradient], ["2", "d2t", "d2s", DESTINATIONS[1].gradient], ["3", "d3t", "d3s", DESTINATIONS[2].gradient]];
    $("#tripMeta").textContent = dayCount() + " " + t("days") + " · " + plan.trav;
    $("#tripTitle").textContent = t("nav_trip");
    $("#tripBody").innerHTML = '<div style="height:18px"></div>' + items.map((x, i) =>
      '<div class="day glass reveal" style="transition-delay:' + i * 90 + 'ms"><div class="th" style="background-image:' + x[3] + '"></div>' +
      '<div><div class="k">' + t("day") + " " + x[0] + '</div><div class="tt serif">' + t(x[1]) + '</div><div class="muted small">' + t(x[2]) + "</div></div></div>").join("") +
      '<p class="muted small">' + t("itin_note") + "</p>";
    observeReveals();
  }
  function buildTrip() {
    $("#tripBody").innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
    go("trip");
    setTimeout(() => { tripBuilt = true; renderTrip(); toast(t("created")); }, 1100);
  }

  /* ---------- Budget animé ---------- */
  function animateBudget() {
    const total = plan.budget || 200000;
    const el = $("#budgetTotal"), t0 = performance.now();
    (function tick(now) {
      const p = Math.min(1, (now - t0) / 1200), e = 1 - Math.pow(1 - p, 3);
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
  applyTheme(); showStep(); applyLang(); observeReveals();
  requestAnimationFrame(moveIndicator);
})();
