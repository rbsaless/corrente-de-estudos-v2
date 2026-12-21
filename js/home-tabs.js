/* ===== Abas na tela inicial =====
   Mostra abas do app (ex.: Tarefas) direto na página inicial. Em ⚙️ Configurações → 🏠 Início
   escolhe-se quais aparecem e onde:
     "top" = entre o bloco principal e o cronômetro
     "mid" = entre o fantasma e a faculdade
   Prefs em localStorage `corrente-home-tabs`: { id: {on:bool, pos:"top"|"mid"} }.
   Para adicionar outra aba: window.homeTabs.register({id, label, icon, render: () => htmlString, def:{on,pos}}). */
(function () {
  const KEY = "corrente-home-tabs";
  const REG = [];
  const lsGet = () => {
    try {
      return JSON.parse(localStorage.getItem(KEY) || "{}") || {};
    } catch (e) {
      return {};
    }
  };
  let P = lsGet();
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(P));
    } catch (e) {}
  };
  const cfgOf = (t) => Object.assign({ on: false, pos: "mid" }, t.def || {}, P[t.id] || {});
  function register(t) {
    const i = REG.findIndex((x) => x.id === t.id);
    if (i >= 0) REG[i] = t;
    else REG.push(t);
  }
  register({
    id: "tarefas",
    icon: "✅",
    label: "Tarefas",
    def: { on: true, pos: "mid" },
    render: () => (typeof tkHtml === "function" ? tkHtml() : ""),
  });

  function slot(pos) {
    const id = "ht-" + pos;
    let el = document.getElementById(id);
    const home = document.getElementById("home");
    if (!home) return null;
    if (!el) {
      el = document.createElement("div");
      el.id = id;
      el.className = "ht-slot";
    }
    let ref;
    if (pos === "top") ref = document.getElementById("tm-home");
    else ref = document.getElementById("fac-home") || document.getElementById("panel");
    if (ref && ref.parentNode && el.nextElementSibling !== ref) ref.parentNode.insertBefore(el, ref);
    return el;
  }
  let busy = false;
  function draw() {
    if (busy) return;
    busy = true;
    try {
      const onHome = typeof curPage === "undefined" || curPage === "";
      ["top", "mid"].forEach((pos) => {
        const el = slot(pos);
        if (!el) return;
        if (!onHome) {
          el.innerHTML = "";
          return;
        }
        const act = document.activeElement,
          keep = act && el.contains(act) && act.id ? { id: act.id, v: act.value } : null;
        const html = REG.filter((t) => {
          const c = cfgOf(t);
          return c.on && c.pos === pos;
        })
          .map((t) => {
            try {
              return `<div class="ht-tab" data-ht-id="${t.id}">${t.render()}</div>`;
            } catch (e) {
              console.error("home-tabs", t.id, e);
              return "";
            }
          })
          .join("");
        if (el.innerHTML !== html) el.innerHTML = html;
        if (keep) {
          const n = document.getElementById(keep.id);
          if (n && n !== act) {
            n.focus();
            try {
              n.setSelectionRange(n.value.length, n.value.length);
            } catch (e) {}
          }
        }
      });
    } finally {
      busy = false;
    }
  }
  /* gancho no render do app */
  const _r = window.render || (typeof render === "function" ? render : null);
  if (_r) {
    const wrapped = function () {
      const r = _r.apply(this, arguments);
      try {
        draw();
      } catch (e) {
        console.error("home-tabs", e);
      }
      return r;
    };
    try {
      render = wrapped;
    } catch (e) {}
    window.render = wrapped;
  }
  document.addEventListener("DOMContentLoaded", () => setTimeout(draw, 400));
  if (document.readyState !== "loading") setTimeout(draw, 400);

  /* ---------- configuração ---------- */
  function cfgHtml() {
    const rows = REG.map((t) => {
      const c = cfgOf(t);
      return `<div class="cg-row" style="align-items:center;gap:10px;margin:8px 0"><label style="display:flex;gap:8px;align-items:center;min-width:170px"><input type="checkbox" data-ht="on" data-id="${t.id}"${c.on ? " checked" : ""}> <b>${t.icon || ""} ${t.label}</b></label>
<select data-ht="pos" data-id="${t.id}" aria-label="Posição de ${t.label}"><option value="top"${c.pos === "top" ? " selected" : ""}>Entre o bloco principal e o cronômetro</option><option value="mid"${c.pos === "mid" ? " selected" : ""}>Entre o fantasma e a faculdade</option></select></div>`;
    }).join("");
    return `<div class="cg-card" id="ht-cfg"><h2>Abas na tela inicial</h2><p class="sub">Escolha quais abas aparecem na página inicial e em que posição.</p>${rows}</div>`;
  }
  document.addEventListener("change", (e) => {
    const i = e.target.closest("[data-ht]");
    if (!i) return;
    const t = REG.find((x) => x.id === i.dataset.id);
    if (!t) return;
    P[t.id] = Object.assign({}, P[t.id] || {});
    if (i.dataset.ht === "on") P[t.id].on = i.checked;
    else P[t.id].pos = i.value;
    save();
    draw();
  });
  window.homeTabs = { register, draw, cfgHtml };
})();
