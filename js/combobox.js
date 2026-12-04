// Champ avec suggestions (motif ARIA « combobox » + « listbox »), sans dépendance.
//   Combobox(input, { source(q) → [{ label, sub?, value }] ou Promise, onPick(item), minChars = 0, max = 8 })
// Clavier : flèches haut/bas, Entrée pour choisir, Échap pour fermer. Toucher : options de 48 px.
// La recherche ignore la casse et les accents (Combobox.norm) ; la partie tapée est mise en gras.
(function () {
  let uid = 0;
  const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Met en gras la première occurrence de q dans le texte (comparaison sans accents, même longueur conservée).
  function mark(text, q) {
    const n = norm(q); if (!n) return esc(text);
    const base = String(text).normalize("NFD").replace(/[̀-ͯ]/g, "");
    if (base.length !== String(text).length) return esc(text);
    const i = base.toLowerCase().indexOf(n);
    return i < 0 ? esc(text) : esc(text.slice(0, i)) + "<b>" + esc(text.slice(i, i + n.length)) + "</b>" + esc(text.slice(i + n.length));
  }

  function Combobox(input, opts) {
    const o = Object.assign({ minChars: 0, max: 8 }, opts);
    const id = "cb" + (++uid), list = document.createElement("ul");
    list.id = id; list.className = "cb-list glass"; list.setAttribute("role", "listbox"); list.hidden = true;
    const host = input.closest(".field, .cb-host") || input.parentElement;
    host.classList.add("cb-anchor");
    host.after(list);
    input.setAttribute("role", "combobox"); input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-expanded", "false"); input.setAttribute("aria-controls", id);
    input.setAttribute("autocomplete", "off"); input.setAttribute("autocorrect", "off"); input.setAttribute("spellcheck", "false");
    let items = [], active = -1, req = 0;

    function close() { list.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); active = -1; }
    function setActive(i) {
      active = i;
      [...list.children].forEach((li, k) => li.setAttribute("aria-selected", k === i ? "true" : "false"));
      if (i >= 0 && list.children[i]) { input.setAttribute("aria-activedescendant", list.children[i].id); list.children[i].scrollIntoView({ block: "nearest" }); }
      else input.removeAttribute("aria-activedescendant");
    }
    function pick(i) {
      const it = items[i]; if (!it) return;
      close();
      o.onPick && o.onPick(it);
    }
    async function update(all) {
      const q = all === true ? "" : input.value, token = ++req;
      if (q.trim().length < o.minChars) return close();
      let res; try { res = await o.source(q); } catch (e) { res = []; }
      if (token !== req || document.activeElement !== input) return;
      const qq = q;
      items = (res || []).slice(0, o.max);
      if (!items.length) return close();
      list.innerHTML = items.map((it, k) => '<li role="option" id="' + id + "-" + k + '" aria-selected="false"><span class="cb-l">' + mark(it.label, qq) + "</span>" +
        (it.sub ? '<span class="cb-s muted small">' + esc(it.sub) + "</span>" : "") + "</li>").join("");
      [...list.children].forEach((li, k) => {
        li.addEventListener("pointerdown", e => e.preventDefault());  // garde le focus dans le champ
        li.addEventListener("click", () => pick(k));
      });
      list.hidden = false; input.setAttribute("aria-expanded", "true"); setActive(-1);
    }
    input.addEventListener("input", update);
    // Au focus : toutes les suggestions (showAll) ou celles du texte déjà saisi.
    input.addEventListener("focus", () => { if (o.showAll) { input.select(); update(true); } else if (o.minChars === 0) update(); });
    input.addEventListener("blur", () => setTimeout(close, 120));
    input.addEventListener("keydown", e => {
      const open = !list.hidden;
      if (e.key === "ArrowDown") { e.preventDefault(); if (!open) return update(); setActive(Math.min(items.length - 1, active + 1)); }
      else if (e.key === "ArrowUp") { if (open) { e.preventDefault(); setActive(Math.max(-1, active - 1)); } }
      else if (e.key === "Enter") {
        if (open && (active >= 0 || items.length === 1)) { e.preventDefault(); pick(active >= 0 ? active : 0); }
        else if (o.onEnter) { e.preventDefault(); close(); o.onEnter(input.value); }
      }
      else if (e.key === "Escape" && open) { e.preventDefault(); e.stopPropagation(); close(); }
    });
    return { close, refresh: update };
  }
  Combobox.norm = norm;
  window.Combobox = Combobox;
})();
