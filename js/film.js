// Film au défilement de la page vitrine (presentation.html) : la position de défilement est la tête de lecture.
// Le film ne joue pas tout seul : la caméra n'avance que si la page défile, plus lentement là où un texte se lit,
// plus vite entre deux destinations. Images : le logo 3D (js/logo3d.js) puis de vraies photos créditées
// (js/data.js). Textes : noms et descriptions des destinations (6 langues). Mouvement réduit : image fixe.
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const root = $("#film"); if (!root) return;
  const reduce = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const gentle = t => t * t * (3 - 2 * t);

  // Scènes en secondes de film : [début, fin] ; les photos se recouvrent par fondu poussé.
  const SCENES = [
    { id: "globe", t: [0, 4.2] },
    { id: "santorini", t: [3.6, 8] },
    { id: "marrakech", t: [7.4, 11.6] },
    { id: "cappadocia", t: [11, 15.2] },
    { id: "chefchaouen", t: [14.6, 18.4] },
    { id: "hero", t: [17.8, 21] }
  ];
  const HALT = 20;
  // Défilement (0 à 1) → secondes de film. Les paliers plats sont les moments où l'on lit.
  const TRAVEL = [[0, 0], [0.03, 0.3], [0.12, 2.3], [0.19, 4.5], [0.27, 6.6], [0.32, 8.1], [0.41, 10.4], [0.46, 11.8],
    [0.55, 14], [0.6, 15.3], [0.69, 17.3], [0.75, 18.5], [0.86, 19.6], [0.92, HALT], [1, HALT]];
  // Courbe cubique monotone : la vitesse change sans à-coup et ne recule jamais.
  const TAN = (() => {
    const n = TRAVEL.length, d = [], m = new Array(n);
    for (let i = 0; i < n - 1; i++) d.push((TRAVEL[i + 1][1] - TRAVEL[i][1]) / (TRAVEL[i + 1][0] - TRAVEL[i][0]));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (let i = 0; i < n - 1; i++) {
      if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
      const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
      if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; }
    }
    return m;
  })();
  function filmTime(p) {
    let i = 0;
    while (i < TRAVEL.length - 2 && p > TRAVEL[i + 1][0]) i++;
    const [x0, y0] = TRAVEL[i], [x1, y1] = TRAVEL[i + 1], h = x1 - x0, t = clamp((p - x0) / h), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * TAN[i] + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * TAN[i + 1];
  }
  // Textes : [entrée, sortie] en secondes de film. Le dernier reste.
  const BEATS = { t0: [0.15, 2.9], t1: [4.7, 7.2], t2: [8.4, 10.9], t3: [12.1, 14.5], t4: [15.5, 17.9], t5: [18.7, 99] };

  const layers = [...root.querySelectorAll(".fm-layer")];
  const blocks = Object.keys(BEATS).map(k => ({ k, el: root.querySelector('[data-beat="' + k + '"]') })).filter(b => b.el);
  blocks.forEach(b => { b.lines = [...b.el.querySelectorAll(".fz-i")]; });
  const seg = $(".fm-seg", root), frame = $(".fm-frame", root), dark = $(".fm-exposure", root), hand = $(".fm-handover", root), hint = $(".fm-hint", root);
  const globeBox = $(".fm-globe", root);
  let logo = null;

  // Écrit un style seulement s'il change (la plupart des images, rien ne bouge).
  const last = new WeakMap();
  const put = (el, prop, val) => { let o = last.get(el); if (!o) last.set(el, o = {}); if (o[prop] === val) return; o[prop] = val; el.style.setProperty(prop, val); };

  function render(p, travelPx, rangePx, high) {
    const time = Math.min(filmTime(p), HALT);
    // Caméra : chaque photo arrive en poussée (agrandie, transparente) puis recule doucement en dérivant.
    SCENES.forEach((sc, i) => {
      const el = layers[i]; if (!el) return;
      const [a, b] = sc.t, life = clamp((time - a) / (b - a));
      const fadeIn = i === 0 ? 1 : gentle(clamp((time - a) / 0.6));
      const next = SCENES[i + 1], covered = next ? gentle(clamp((time - next.t[0]) / 0.6)) : 0;
      const shown = time >= a - 0.01 && (covered < 1);
      put(el, "visibility", shown ? "visible" : "hidden");
      if (!shown) return;
      put(el, "opacity", fadeIn.toFixed(3));
      if (sc.id === "globe") {
        // Le globe tourne avec le défilement puis la caméra plonge vers lui.
        const dive = gentle(clamp((time - 2.6) / 1.6));
        put(el, "transform", "scale(" + (1 + dive * 2.6).toFixed(4) + ")");
        if (logo) logo.scrub(time, -0.6 + time * 0.32);
      } else {
        const push = (1 - fadeIn) * 0.14, drift = (i % 2 ? -1 : 1) * (life - 0.5) * 2.2;
        const scale = i === SCENES.length - 1 ? 1.1 - 0.08 * gentle(clamp((time - a) / (HALT - a))) + 0.02 * gentle(clamp((p - 0.92) / 0.08)) : 1.2 - 0.14 * life + push;
        put(el, "transform", "translate3d(" + drift.toFixed(2) + "%,0,0) scale(" + scale.toFixed(4) + ")");
      }
    });
    // Textes : chaque ligne sort de son masque, le bloc s'efface en montant un peu.
    blocks.forEach(b => {
      const [a, z] = BEATS[b.k], en = gentle(clamp((time - a) / 0.55)), ex = gentle(clamp((time - (z - 0.5)) / 0.5));
      const vis = en * (1 - ex);
      put(b.el, "opacity", vis.toFixed(3));
      put(b.el, "transform", "translate3d(0," + (-ex * 10).toFixed(2) + "px,0)");
      put(b.el, "visibility", vis < 0.02 ? "hidden" : "visible");
      b.lines.forEach((ln, j) => { const e = gentle(clamp((time - a - j * 0.12) / 0.55)); put(ln, "transform", "translate3d(0," + ((1 - e) * 108).toFixed(1) + "%,0)"); });
    });
    const textOn = blocks.reduce((m, b) => Math.max(m, parseFloat(last.get(b.el).opacity || 0)), 0);
    put(dark, "opacity", (0.12 * textOn).toFixed(3));
    if (hint) put(hint, "opacity", (1 - clamp(p / 0.03)).toFixed(3));
    // Fin : le bas de l'image devient la couleur de la page qui suit.
    put(hand, "opacity", gentle(clamp((travelPx - (rangePx - high * 0.6)) / (high * 0.6))).toFixed(3));
  }

  if (reduce()) { root.classList.add("fm-calm"); return; }

  let running = false, raf = 0, actual = null, lastT = 0;
  function beat(now) {
    if (!running) return;
    raf = requestAnimationFrame(beat);
    const dt = lastT ? Math.min(64, now - lastT) : 16.7; lastT = now;
    const high = frame.clientHeight, r = seg.getBoundingClientRect(), range = Math.max(1, r.height - high), travel = -r.top;
    const goal = clamp(travel / range);
    if (actual === null) actual = goal;
    actual += (goal - actual) * (1 - Math.pow(1 - 0.14, dt / 16.7));
    if (Math.abs(goal - actual) < 0.0003) actual = goal;
    render(actual, travel, range, high);
  }
  // La boucle ne tourne que si le film est près de l'écran.
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !running) { running = true; lastT = 0; raf = requestAnimationFrame(beat); }
    else if (!e.isIntersecting) { running = false; cancelAnimationFrame(raf); }
  }, { rootMargin: "30% 0px" }).observe(seg);

  // Logo 3D (à la demande) ; sans WebGL, l'image fixe du logo reste.
  const mod = new URL("js/logo3d.js", document.baseURI).href;
  import(mod).then(L => L.supported() ? L.mount(globeBox, { halo: true }) : null).then(api => {
    if (!api) return;
    logo = api; root.classList.add("fm-3d");
    // Libère le contexte WebGL quand on quitte la page (mémoire iPhone).
    window.addEventListener("pagehide", () => { try { api.dispose(); } catch (e) {} logo = null; }, { once: true });
  }).catch(() => {});
})();
