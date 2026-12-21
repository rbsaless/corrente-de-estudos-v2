/* Atalhos das abas (Plano, Planejador, Tarefas, Calendário, Matérias, Rotinas...) na tela inicial.
   Você escolhe em Configurações > Início quais aparecem. Salvo em localStorage "ce_atalhos". */
(function () {
  const KEY = "ce_atalhos";
  const esc = (t) =>
    String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const load = () => {
    try {
      const a = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(a) ? a : [];
    } catch (e) {
      return [];
    }
  };
  const store = (a) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(a));
    } catch (e) {}
  };
  const groups = () => (typeof RPG !== "undefined" ? RPG : []);
  const all = () => groups().flatMap((g) => g[2]);
  const style = document.createElement("style");
  style.textContent =
    "#atalhos{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}#atalhos[hidden]{display:none}" +
    "#atalhos button{flex:1 1 auto;border:1px solid var(--sd-bd,rgba(255,255,255,.2));background:rgba(30,22,60,.55);color:inherit;border-radius:12px;padding:10px 14px;font:inherit;font-weight:600;cursor:pointer;backdrop-filter:blur(6px)}" +
    "#atalhos button:hover{background:rgba(255,255,255,.14)}" +
    ".at-cfg label{display:flex;align-items:center;gap:8px;padding:5px 0;cursor:pointer}.at-cfg input{width:auto}";
  document.head.appendChild(style);

  function draw() {
    const home = document.getElementById("home");
    if (!home) return;
    let el = document.getElementById("atalhos");
    if (!el) {
      el = document.createElement("div");
      el.id = "atalhos";
      el.setAttribute("role", "group");
      el.setAttribute("aria-label", "Atalhos");
      const ref = document.getElementById("lzp") || document.getElementById("panel");
      if (ref) ref.parentNode.insertBefore(el, ref);
      else home.appendChild(el);
    }
    const sel = load(),
      tabs = all().filter((t) => sel.includes(t[0]));
    const html = tabs.map((t) => `<button type="button" data-at="${esc(t[0])}">${esc(t[1])}</button>`).join("");
    if (el.dataset.h !== html) {
      el.innerHTML = html;
      el.dataset.h = html;
    }
    el.hidden = !tabs.length;
  }

  function cfgHtml() {
    const sel = load();
    const g = groups()
      .map(
        (x) =>
          `<p class="sub" style="margin:10px 0 2px"><b>${esc(x[1])}</b></p>` +
          x[2]
            .map(
              (t) =>
                `<label><input type="checkbox" data-atk="${esc(t[0])}" ${sel.includes(t[0]) ? "checked" : ""}> ${esc(t[1])}</label>`,
            )
            .join(""),
      )
      .join("");
    return `<div class="cg-card at-cfg"><h2>⚡ Atalhos na tela inicial</h2><p class="sub">Marque as abas que você quer ter a um clique na tela inicial. Todas podem ser adicionadas; a escolha é sua.</p>${g}</div>`;
  }

  document.addEventListener("change", (e) => {
    const c = e.target.closest && e.target.closest("[data-atk]");
    if (!c) return;
    const k = c.dataset.atk;
    let a = load().filter((x) => x !== k);
    if (c.checked) a.push(k);
    /* mantém a ordem original das abas */
    const order = all().map((t) => t[0]);
    a.sort((p, q) => order.indexOf(p) - order.indexOf(q));
    store(a);
    draw();
  });

  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-at]");
    if (!b) return;
    rTab = b.dataset.at;
    try {
      fromHome = true;
    } catch (x) {}
    if (location.hash === "#relatorio") route();
    else location.hash = "relatorio";
  });

  window.atalhos = { cfgHtml, draw, sig: () => JSON.stringify(load()) };

  const _r = render;
  render = function () {
    const r = _r.apply(this, arguments);
    try {
      draw();
    } catch (e) {
      console.error("Atalhos:", e);
    }
    return r;
  };
  draw();
})();
