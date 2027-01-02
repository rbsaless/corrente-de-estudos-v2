/* ===== Temas da Loja =====
   Compra com Elos (uma vez, vale para sempre) ou teste grátis (uma vez por tema, TRIAL_H horas).
   Estado em S.shop.th  -> entra no backup e não é afetado pelo reset de Elos.
     own:[ids]  temas comprados · used:[ids] testes já usados · tr:{id:expira(ms)} · act:id ativo
   O visual de cada tema está em css/temas.css (html[data-skin="id"]).
   Carregar DEPOIS de loja-v2.js. */
(() => {
  "use strict";
  const TRIAL_H = 24; /* duração do teste grátis (horas) */
  const SKINS = [
    {
      id: "gta6",
      e: "🌴",
      n: "GTA VI · Vice City",
      d: "Artes oficiais como fundo (uma por área do app), logo na abertura da tela inicial, cores índigo, rosa e pêssego e botões pastel.",
      p: 0,
      sw: ["#463771", "#8878bd", "#f99ac7", "#fdc5a2", "#f2d36b"],
      pv: "url(img/gta6/thumb.jpg) center/cover no-repeat, linear-gradient(180deg,#463771,#f99ac7)",
      band: "none",
      logo: "img/gta6/logo.png",
      font: "https://fonts.googleapis.com/css2?family=Bowlby+One&display=swap",
    },
    {
      id: "lockin",
      e: "🔒",
      n: "Lock In",
      d: "Preto e branco, caixa alta, bordas retas. Frase do dia e números grandes na tela inicial. Sem distração. Só executar.",
      p: 500,
      sw: ["#000000", "#111111", "#333333", "#888888", "#ffffff"],
      pv: "linear-gradient(180deg,#000,#1a1a1a)",
      band: "none",
      font: "https://fonts.googleapis.com/css2?family=Archivo:wght@500;700;900&display=swap",
    },
    {
      id: "dharma",
      e: "📟",
      n: "Iniciativa Dharma",
      d: "Fósforo verde sobre preto, fonte de terminal e linhas de monitor CRT. Combina com o Terminal Lost.",
      p: 400,
      sw: ["#0a100c", "#111b15", "#24402e", "#6bff8a", "#dff5e1"],
      pv: "radial-gradient(ellipse at 50% 0%,#1d4a2a 0%,#0a100c 70%)",
      band: "repeating-linear-gradient(180deg,transparent 0 2px,rgba(0,0,0,.35) 2px 3px)",
      font: "https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap",
    },
  ];
  const sk = (id) => SKINS.find((x) => x.id === id);
  const esc = (t) =>
    String(t == null ? "" : t).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );

  /* ---------- estado ---------- */
  function T() {
    const h = shCfg(),
      t = (h.th = h.th && typeof h.th === "object" ? h.th : {});
    t.own = Array.isArray(t.own) ? t.own : [];
    t.used = Array.isArray(t.used) ? t.used : [];
    t.tr = t.tr && typeof t.tr === "object" ? t.tr : {};
    t.act = typeof t.act === "string" ? t.act : "";
    return t;
  }
  const owned = (id) => T().own.includes(id);
  const trialLeft = (id) => Math.max(0, (T().tr[id] || 0) - Date.now());
  const live = (id) => owned(id) || trialLeft(id) > 0;
  const leftTxt = (ms) => {
    const m = Math.ceil(ms / 6e4),
      h = Math.floor(m / 60);
    return h >= 1 ? h + "h" + String(m % 60).padStart(2, "0") : m + " min";
  };

  /* ---------- aplicar no <html> ---------- */
  const loaded = {};
  function font(s) {
    if (!s.font || loaded[s.id]) return;
    loaded[s.id] = 1;
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = s.font;
    document.head.appendChild(l);
  }
  function apply() {
    const t = T(),
      r = document.documentElement;
    let expired = "";
    if (t.act && !live(t.act)) {
      expired = t.act;
      t.act = "";
      delete t.tr[expired];
      save();
    }
    const s = t.act && sk(t.act);
    r.dataset.pg = (typeof curPage !== "undefined" && curPage) || "home";
    if (s) {
      r.dataset.skin = s.id;
      font(s);
    } else delete r.dataset.skin;
    if (expired && sk(expired)) {
      try {
        toast(
          "🎨 O teste de " +
            sk(expired).n +
            " terminou. Compre na Loja para manter.",
        );
      } catch (e) {}
      if (
        typeof curPage !== "undefined" &&
        (curPage === "loja" || curPage === "config")
      )
        try {
          render();
        } catch (e) {}
    }
  }

  /* ---------- ações ---------- */
  function trial(id) {
    const s = sk(id),
      t = T();
    if (!s || owned(id)) return;
    if (t.used.includes(id))
      return toast("Você já usou o teste grátis deste tema.");
    t.used.push(id);
    t.tr[id] = Date.now() + TRIAL_H * 36e5;
    t.act = id;
    save();
    render();
    toast("🎨 Teste grátis de " + s.n + " por " + TRIAL_H + "h. Aproveite!");
  }
  function buy(id) {
    const s = sk(id),
      t = T();
    if (!s || owned(id)) return;
    if (elBal() < s.p)
      return toast("Elos insuficientes. Faltam " + (s.p - elBal()) + " 🪙.");
    elCfg().s += s.p;
    t.own.push(id);
    delete t.tr[id];
    t.act = id;
    save();
    render();
    toast("🎨 " + s.n + " desbloqueado e ativado!");
  }
  function use(id) {
    if (!sk(id) || !live(id)) return;
    T().act = id;
    save();
    render();
  }
  function off() {
    T().act = "";
    save();
    render();
    toast("Tema da loja removido. Voltou ao tema padrão.");
  }

  /* ---------- UI na Loja ---------- */
  function cardHtml(s) {
    const t = T(),
      own = owned(s.id),
      tl = trialLeft(s.id),
      on = t.act === s.id && live(s.id),
      used = t.used.includes(s.id),
      bal = elBal();
    let tag = "",
      btns = "";
    if (own) tag = '<span class="sk-tag">✅ Seu</span>';
    else if (tl > 0)
      tag = `<span class="sk-tag">⏳ Teste: restam ${leftTxt(tl)}</span>`;
    if (on)
      btns += `<button type="button" class="btn" data-sk="off">Remover tema</button>`;
    else if (live(s.id))
      btns += `<button type="button" class="btn main" data-sk="use" data-i="${s.id}">Usar</button>`;
    if (!own) {
      if (!used)
        btns += `<button type="button" class="btn${live(s.id) ? "" : " main"}" data-sk="trial" data-i="${s.id}">🎁 Testar grátis ${TRIAL_H}h</button>`;
      btns += `<button type="button" class="btn${bal >= s.p ? " main" : ""}" data-sk="buy" data-i="${s.id}">Comprar</button>`;
    }
    return `<div class="sk-c${on ? " on" : ""}"><div class="sk-pv" style="background:${s.pv}"><b aria-hidden="true">${s.e}</b>${s.logo ? `<img class="sk-lg" src="${s.logo}" alt="" loading="lazy">` : ""}<i style="--pvb:${s.band}"></i></div>
<div class="sk-bd"><h3>${esc(s.n)}</h3>${tag}<p>${esc(s.d)}</p><div class="sk-sw" aria-hidden="true">${s.sw.map((c) => `<span style="background:${c}"></span>`).join("")}</div>
<div class="sk-f"><span class="sk-pr">${own ? "Comprado" : s.p + " 🪙"}${!own && bal < s.p ? `<small class="sub" style="font-weight:500;font-size:.75rem"> · faltam ${s.p - bal}</small>` : ""}</span><div class="sk-bt">${btns}</div></div></div></div>`;
  }
  function section() {
    return `<div class="mgs" id="sk-sec"><h2>🎨 Temas</h2><p class="sub" style="margin:0 0 12px">Mudam o visual do app inteiro, inclusive o calendário. Compra única com Elos. Cada tema tem <b>${TRIAL_H}h de teste grátis</b>, uma vez.</p><div class="sk-g">${SKINS.map(cardHtml).join("")}</div></div>`;
  }
  const _rs = renderShop;
  renderShop = function () {
    const r = _rs.apply(this, arguments);
    try {
      const el = document.getElementById("shp");
      if (!el || curPage !== "loja") return r;
      const old = document.getElementById("sk-sec");
      if (old) old.remove();
      const cat = [...el.querySelectorAll(".mgs")].find((x) => {
        const h = x.querySelector("h2");
        return h && /Cat[aá]logo/.test(h.textContent);
      });
      if (cat) cat.insertAdjacentHTML("beforebegin", section());
      else el.insertAdjacentHTML("beforeend", section());
    } catch (e) {
      console.error("Temas:", e);
    }
    return r;
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-sk]");
    if (!b) return;
    const a = b.dataset.sk,
      i = b.dataset.i;
    if (a === "trial") trial(i);
    else if (a === "buy") buy(i);
    else if (a === "use") use(i);
    else if (a === "off") off();
  });

  /* ---------- faixa Lock In na tela inicial ---------- */
  const PHRASES = [
    "A maioria desiste em janeiro. Não seja a maioria.",
    "Mesma lista amanhã. Esse é o segredo inteiro.",
    "Melhorar 1% hoje. Repetir amanhã.",
    "Sem atualizações. Eles vão ver o resultado.",
    "Cabeça baixa. Executando.",
    "Todo ano parece igual até você quebrar o padrão.",
    "Menos ruído. Mais trabalho.",
  ];
  function hero() {
    const el = document.getElementById("lock-hero");
    if (!el) return;
    const on = document.documentElement.dataset.skin === "lockin";
    el.hidden = !on;
    if (!on) return;
    const now = new Date(),
      start = new Date(now.getFullYear(), 0, 0),
      doy = Math.floor((now - start) / 864e5),
      pct = (doy / 365 * 100).toFixed(1).replace(".", ",");
    let streak = 0, todayMin = 0;
    try { streak = gstreak(); } catch (e) {}
    try { todayMin = stkTot(fmt(now)); } catch (e) {}
    el.innerHTML =
      '<div class="lh-top"><span>LOCK IN</span><span>DIA ' + doy + "/365</span></div>" +
      '<div class="lh-phrase">' + PHRASES[doy % PHRASES.length] + "</div>" +
      '<div class="lh-nums">' +
      '<div><b>' + streak + '</b><small>DIAS DE STREAK</small></div>' +
      '<div><b>' + todayMin + '</b><small>MIN HOJE</small></div>' +
      '<div><b>' + pct + '%</b><small>DO ANO PASSOU</small></div>' +
      "</div>" +
      '<div class="lh-bar"><i style="width:' + pct.replace(",", ".") + '%"></i></div>' +
      '<div class="lh-list"><span>ESTUDAR</span><span>TREINAR</span><span>LER</span><span>SEM ROLAR TELA</span><span>REPETIR AMANHÃ</span></div>';
  }

  /* ---------- encaixe ---------- */
  const _r = render;
  render = function () {
    try {
      apply();
    } catch (e) {
      console.error("Temas:", e);
    }
    const r = _r.apply(this, arguments);
    try { hero(); } catch (e) {}
    return r;
  };
  window.addEventListener("hashchange", () => {
    try {
      apply();
    } catch (e) {}
  });
  setInterval(() => {
    try {
      apply();
    } catch (e) {}
  }, 30000);

  /* API para a página de Configurações */
  window.CorrenteSkins = {
    list: () =>
      SKINS.map((s) => ({
        id: s.id,
        n: s.n,
        e: s.e,
        own: owned(s.id),
        live: live(s.id),
        active: T().act === s.id && live(s.id),
        left: trialLeft(s.id),
      })),
    use,
    off,
    leftTxt,
  };
  apply();
})();
