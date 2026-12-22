/* Animation du logo à l'ouverture : la carte s'allume, les routes se tracent,
   la ville s'éclaire, puis la boussole apparaît. Une fois par session, touche
   ou clavier pour passer, rien si l'utilisateur réduit les animations. */
(function () {
  const el = document.getElementById("intro");
  if (!el) return;
  let seen = false;
  try { seen = sessionStorage.getItem("pv_intro") === "1"; sessionStorage.setItem("pv_intro", "1"); } catch (e) {}
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (seen || reduce) { el.remove(); return; }
  document.documentElement.classList.add("intro-on");
  let done = false;
  const end = fast => {
    if (done) return; done = true;
    document.documentElement.classList.remove("intro-on");
    el.classList.add("out");
    setTimeout(() => el.remove(), fast ? 350 : 600);
    removeEventListener("keydown", skip);
  };
  const skip = () => end(true);
  el.addEventListener("pointerdown", skip);
  addEventListener("keydown", skip);
  setTimeout(end, 3300);
})();
