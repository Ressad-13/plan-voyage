/* Intro Plan Voyage : le logo 3D (js/logo3d.js) entre en scène, puis le nom et la devise.
   PVIntro.play({ tagline, skipLabel, hint, onDone })
   - Sans WebGL, ou si la 3D tarde à charger : version fixe (assets/brand/logo-3d.webp).
   - Rien du tout si l'appareil demande moins d'animations.
   - La 3D est libérée (contexte WebGL rendu) dès la fin de l'intro, pour la mémoire de l'iPhone. */
(function () {
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1l2.2 8.8L23 12l-8.8 2.2L12 23l-2.2-8.8L1 12l8.8-2.2z"/></svg>';
  function play(o) {
    o = o || {};
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { o.onDone && o.onDone(); return null; }
    const el = document.createElement("div");
    el.className = "pvi"; el.setAttribute("role", "img"); el.setAttribute("aria-label", "Plan Voyage");
    el.innerHTML =
      '<div class="pvi-stage"><img class="pvi-still" src="assets/brand/logo-3d.webp" alt=""></div>' +
      '<div class="pvi-word" dir="ltr"><span class="pvi-w1">PLAN</span><span class="pvi-w2">VOYAGE</span></div>' +
      '<div class="pvi-tag"></div>' +
      '<div class="pvi-rule"><i></i>' + STAR + '<i></i></div>' +
      '<div class="pvi-hint"></div>' +
      '<button class="pvi-skip" type="button"></button>';
    const tag = el.querySelector(".pvi-tag");
    (o.tagline || "").split("·").map(s => s.trim()).filter(Boolean).forEach((w, i) => {
      if (i) { const b = document.createElement("b"); b.textContent = "•"; tag.appendChild(b); }
      tag.appendChild(document.createTextNode(w));
    });
    el.querySelector(".pvi-hint").textContent = o.hint || "";
    const skip = el.querySelector(".pvi-skip"); skip.textContent = o.skipLabel || "Passer";
    document.body.appendChild(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("on", "static")));

    let logo = null, done = false, touched = 0, timers = [];
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    function end() {
      if (done) return; done = true; timers.forEach(clearTimeout);
      el.classList.add("out");
      setTimeout(() => { try { logo && logo.dispose(); } catch (e) {} el.remove(); o.onDone && o.onDone(); }, 700);
    }
    skip.addEventListener("click", end);
    el.addEventListener("pointerdown", e => { if (e.target !== skip) touched = Date.now(); });

    // L'image fixe s'affiche tout de suite ; la 3D la remplace dès qu'elle est prête (jusqu'à 5 s).
    later(() => el.classList.add("text"), 1300);
    const t0 = Date.now();
    (function check() { // fin : 6,5 s, prolongée tant que l'on fait tourner le logo (max 14 s)
      const t = Date.now() - t0;
      if (t > 14000 || (t > 6500 && Date.now() - touched > 1800)) end(); else later(check, 300);
    })();
    if (window.WebGLRenderingContext) import(new URL("js/logo3d.js", document.baseURI).href).then(m => {
      if (done || !m.supported()) return;
      return m.mount(el.querySelector(".pvi-stage"), { interactive: true, intro: true }).then(l => {
        if (done || Date.now() - t0 > 5000) { l.dispose(); return; }
        logo = l; el.classList.add("live");
      });
    }).catch(() => {});
    return { el, end };
  }
  window.PVIntro = { play };
})();
