/* Intro vidéo à l'ouverture : la carte qui s'illumine et la ville qui sort de
   terre (vidéo fournie par Massi, assets/intro/), puis le logo Plan Voyage.
   Une fois par session ; « Passer », un toucher ou Échap l'arrêtent ; rien si
   l'utilisateur réduit les animations. Si la vidéo ne peut pas démarrer
   (mode économie d'énergie, réseau lent), l'app s'ouvre directement. */
(function () {
  const box = document.getElementById("intro");
  if (!box) return;
  let seen = false;
  try { seen = sessionStorage.getItem("pv_intro") === "1"; sessionStorage.setItem("pv_intro", "1"); } catch (e) {}
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (seen || reduce) { box.remove(); return; }
  document.documentElement.classList.add("intro-on");

  const video = box.querySelector(".iv-main");
  const timers = [];
  let done = false;
  function finish(fast) {
    if (done) return; done = true;
    timers.forEach(clearTimeout);
    document.documentElement.classList.remove("intro-on");
    box.classList.add("out");
    removeEventListener("keydown", onKey);
    setTimeout(() => { video.pause(); video.removeAttribute("src"); video.load(); box.remove(); }, fast ? 400 : 850);
  }
  const onKey = e => { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") finish(true); };
  box.addEventListener("pointerdown", () => finish(true));
  addEventListener("keydown", onKey);

  function showEnd() {
    if (done || box.classList.contains("end")) return;
    box.classList.add("end");
    timers.push(setTimeout(() => finish(false), 1900));
  }

  // Écran en hauteur (téléphone) : version verticale dont le cadre suit l'action ; sinon version large.
  const tall = innerHeight > innerWidth * 1.1;
  video.poster = tall ? "assets/intro/intro-portrait-poster.jpg" : "assets/intro/intro-poster.jpg";
  video.src = tall ? "assets/intro/intro-portrait.mp4" : "assets/intro/intro.mp4";
  video.addEventListener("playing", () => box.classList.add("play"), { once: true });
  video.addEventListener("timeupdate", () => { if (video.duration && video.currentTime > video.duration - 0.9) showEnd(); });
  video.addEventListener("ended", showEnd);
  video.addEventListener("error", () => finish(true));
  const p = video.play();
  if (p && p.catch) p.catch(() => finish(true));
  timers.push(setTimeout(() => { if (!box.classList.contains("play")) finish(true); }, 4000));
  timers.push(setTimeout(() => finish(false), 9000));

  // Libellé traduit une fois les langues chargées
  document.addEventListener("DOMContentLoaded", () => {
    let l = "fr";
    try { l = localStorage.getItem("pv_lang") || "fr"; } catch (e) {}
    const d = window.I18N && (I18N[l] || I18N.fr);
    if (d && d.skip) box.querySelector(".iv-skip").textContent = d.skip;
  });
})();
