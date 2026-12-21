/* ===== Configurações do aplicativo + cronômetro acima do calendário =====
   1) Página "⚙️ Configurações" (tema, calendário, matérias, cronômetro, dados).
   2) O bloco do cronômetro (#tm) é movido para cima do calendário quando a aba
      Planejar › Calendário está aberta, e volta para a tela inicial ao sair.
   As preferências visuais ficam em localStorage ("corrente-config"). As cores das
   matérias continuam em S.subjects[].color (entram no backup normalmente). */
(function () {
  "use strict";
  const KEY = "corrente-config",
    THEME_KEY = "corrente_theme",
    DEF = { calStyle: "theme", calAcc: "", timerOnCal: true, calView: "" };
  const THEMES = [
    ["auto", "🌓", "Automático", "Segue o claro/escuro do aparelho"],
    ["light", "☀️", "Claro", "Fundo claro"],
    ["dark", "🌙", "Escuro", "Roxo escuro (padrão do app)"],
    ["gcal", "🖤", "Preto", "Cinza quase preto, estilo Google Agenda"],
  ];
  const ACCS = [
    "#1a73e8",
    "#6C5CE7",
    "#00A878",
    "#E8478B",
    "#F59E0B",
    "#EF4444",
    "#14B8A6",
    "#8ab4f8",
  ];
  const SECS = [
    ["ap", "🎨 Aparência"],
    ["ca", "📅 Calendário"],
    ["ma", "📚 Matérias"],
    ["cr", "⏱ Cronômetro"],
    ["st", "🔥 Streak"],
    ["pr", "🎯 Provas"],
    ["lz", "😴 Lazer"],
    ["ho", "🏠 Início"],
    ["da", "💾 Dados"],
  ];
  let sec = "ap",
    lastKey = "";

  const $1 = (q, r) => (r || document).querySelector(q);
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
  const note = (m) => {
    try {
      toast(m);
    } catch (e) {}
  };
  const lsGet = (k) => {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  };
  const lsSet = (k, v) => {
    try {
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch (e) {}
  };
  function load() {
    try {
      return Object.assign({}, DEF, JSON.parse(lsGet(KEY) || "{}"));
    } catch (e) {
      return Object.assign({}, DEF);
    }
  }
  let C = load();
  const store = () => lsSet(KEY, JSON.stringify(C));
  const validHex = (c) => /^#[0-9a-f]{6}$/i.test(c || "");
  const inkOn = (c) => {
    const n = parseInt(String(c).slice(1), 16);
    const L =
      (0.299 * ((n >> 16) & 255) +
        0.587 * ((n >> 8) & 255) +
        0.114 * (n & 255)) /
      255;
    return L > 0.6 ? "#1f1f1f" : "#ffffff";
  };
  const curTheme = () => {
    const t = lsGet(THEME_KEY);
    return t === "light" || t === "dark" || t === "gcal" ? t : "auto";
  };

  /* ---------- aplicar preferências ---------- */
  function apply() {
    const r = document.documentElement;
    if (C.calStyle === "classic") r.dataset.cal = "classic";
    else delete r.dataset.cal;
    if (validHex(C.calAcc)) {
      r.style.setProperty("--cal-acc", C.calAcc);
      r.style.setProperty("--cal-acc-tx", inkOn(C.calAcc));
    } else {
      r.style.removeProperty("--cal-acc");
      r.style.removeProperty("--cal-acc-tx");
    }
    placeTm();
  }
  function setTheme(t) {
    const r = document.documentElement;
    if (t === "auto") {
      delete r.dataset.theme;
      lsSet(THEME_KEY, null);
    } else {
      r.dataset.theme = t;
      lsSet(THEME_KEY, t);
    }
  }

  /* ---------- cronômetro acima do calendário ---------- */
  function placeTm() {
    const tm = document.getElementById("tm"),
      home = document.getElementById("tm-home"),
      slot = document.getElementById("tm-cal-slot"),
      cw = document.getElementById("rp-cal");
    if (!tm || !home || !slot) return;
    /* aba Plano: o cronômetro fica no topo dela */
    const ps = document.getElementById("tm-plano-slot"),
      pgR = document.getElementById("pg-relatorio");
    if (ps && pgR && !pgR.hidden) {
      if (tm.parentNode !== ps) ps.appendChild(tm);
      tm.classList.remove("tm-on-cal");
      return;
    }
    const onCalTab =
      !!cw && !cw.hidden && !document.getElementById("pg-relatorio").hidden;
    const want = onCalTab && C.timerOnCal ? slot : home;
    if (tm.parentNode !== want) want.appendChild(tm);
    tm.classList.toggle("tm-on-cal", want === slot);
  }
  function watchTm() {
    const obs = new MutationObserver(placeTm);
    ["rp-cal", "pg-relatorio"].forEach((id) => {
      const e = document.getElementById(id);
      if (e) obs.observe(e, { attributes: true, attributeFilter: ["hidden"] });
    });
    placeTm();
  }

  /* ---------- montagem da página ---------- */
  const swatch = (c, on, attrs) =>
    `<button type="button" class="cg-sw${on ? " on" : ""}" style="--c:${c}" ${attrs} aria-label="Cor ${c}" aria-pressed="${on}"></button>`;

  function pAp() {
    const t = curTheme();
    return `<div class="cg-card"><h2>Tema geral</h2><p class="sub">Define as cores de todo o aplicativo, inclusive o calendário (quando ele está no estilo adaptado).</p>
<div class="cg-opts">${THEMES.map(
      (x) =>
        `<button type="button" class="cg-opt${t === x[0] ? " on" : ""}" data-cg="theme" data-v="${x[0]}" aria-pressed="${t === x[0]}"><span class="cg-ic" aria-hidden="true">${x[1]}</span><b>${x[2]}</b><small>${x[3]}</small></button>`,
    ).join("")}</div></div>`;
  }
  function pCa() {
    const acc = validHex(C.calAcc) ? C.calAcc : "";
    const view = C.calView || (typeof calV !== "undefined" ? calV : "month");
    return `<div class="cg-card"><h2>Estilo do calendário</h2><p class="sub">Escolha entre o calendário com as cores do tema ou o visual preto original.</p>
<div class="cg-opts two">
<button type="button" class="cg-opt${C.calStyle !== "classic" ? " on" : ""}" data-cg="calStyle" data-v="theme" aria-pressed="${C.calStyle !== "classic"}"><span class="cg-ic" aria-hidden="true">🎨</span><b>Adaptado ao tema</b><small>Usa o fundo, o texto e as bordas do tema escolhido</small></button>
<button type="button" class="cg-opt${C.calStyle === "classic" ? " on" : ""}" data-cg="calStyle" data-v="classic" aria-pressed="${C.calStyle === "classic"}"><span class="cg-ic" aria-hidden="true">🖤</span><b>Padrão (preto)</b><small>Visual original, sempre escuro</small></button>
</div></div>
<div class="cg-card"><h2>Cor de destaque do calendário</h2><p class="sub">Usada no dia de hoje, no dia selecionado e nos botões ativos.</p>
<div class="cg-row"><button type="button" class="cg-chip${acc ? "" : " on"}" data-cg="calAcc" data-v="">Automática</button>${ACCS.map((c) => swatch(c, acc.toLowerCase() === c.toLowerCase(), `data-cg="calAcc" data-v="${c}"`)).join("")}<label class="cg-pick" title="Escolher outra cor"><input type="color" data-cgc="calAcc" value="${acc || "#1a73e8"}"><span>Outra…</span></label></div></div>
<div class="cg-card"><h2>Visão inicial</h2><p class="sub">Como o calendário abre.</p>
<div class="cg-row"><button type="button" class="cg-chip${view !== "week" ? " on" : ""}" data-cg="calView" data-v="month">Mês</button><button type="button" class="cg-chip${view === "week" ? " on" : ""}" data-cg="calView" data-v="week">Semana</button></div></div>`;
  }
  function pMa() {
    const L = (S.subjects || []).slice();
    if (!L.length)
      return `<div class="cg-card"><h2>Cores das matérias</h2><p class="sub">Você ainda não tem matérias. Crie uma em Relatório e Planejamento › Planejar › Matérias.</p></div>`;
    return `<div class="cg-card"><h2>Cores das matérias</h2><p class="sub">A cor aparece nos cartões, no calendário, no cronômetro e nos relatórios.</p>
<div class="cg-subs">${L.map(
      (s) =>
        `<div class="cg-sub" style="--c:${esc(s.color)}"><div class="cg-sn"><i class="cg-dot"></i><b>${esc(s.name)}</b>${s.arch ? "<small>arquivada</small>" : ""}</div><div class="cg-row">${COLORS.map((c) => swatch(c, String(s.color).toLowerCase() === c.toLowerCase(), `data-cg="scol" data-sid="${esc(s.id)}" data-v="${c}"`)).join("")}<label class="cg-pick" title="Escolher outra cor"><input type="color" data-cgc="scol" data-sid="${esc(s.id)}" value="${validHex(s.color) ? s.color : "#6C5CE7"}"><span>Outra…</span></label></div></div>`,
    ).join("")}</div></div>`;
  }
  function pCr() {
    const ton = !!(S.cf && S.cf.allOrNothing);
    return `<div class="cg-card"><h2>Cronômetro</h2>
<label class="cg-tg"><input type="checkbox" data-cgk="timerOnCal" ${C.timerOnCal ? "checked" : ""}><span><b>Mostrar o cronômetro acima do calendário</b><small>Na aba Planejar › Calendário, o mesmo cronômetro da tela inicial aparece em cima da agenda.</small></span></label>
<label class="cg-tg"><input type="checkbox" data-cgk="ton" ${ton ? "checked" : ""}><span><b>⚡ Modo Tudo ou Nada</b><small>Exige cumprir 80% do tempo planejado; parar antes custa lazer. Os ajustes finos ficam em Objetivos › Compromissos.</small></span></label></div>`;
  }
  function pSt() {
    const cur = stkMin(fmt(now()));
    return `<div class="cg-card"><h2>🔥 Mínimo da streak</h2><p class="sub">Quantos minutos de estudo planejado o dia precisa somar para contar na streak. Hoje vale <b>${cur} min</b>. Você pode aumentar ou diminuir à vontade (1 a 720 min); a mudança vale a partir de hoje e não altera dias passados.</p>
<div class="cg-row"><label>Minutos por dia <input type="number" id="cg-stk" min="1" max="720" step="5" value="${cur}" style="width:90px"></label><button type="button" class="btn main" data-cg="stkmin">Salvar mínimo</button></div></div>`;
  }
  function pPr() {
    return `<div class="cg-card"><h2>🎯 Modo Prova</h2>${tg.trim()}</div>`;
  }
  function pLz() {
    const z = lzCfg();
    return `<div class="cg-card"><h2>😴 Lazer</h2><p class="sub">Como o estudo vira lazer.</p>
<div class="cg-row"><label>Lazer ganho por hora de estudo (min) <input type="number" id="cg-lzr" min="0" max="120" step="1" value="${z.rate}" style="width:90px"></label></div>
<div class="cg-row"><label>Multiplicador de bônus (1 = sem bônus) <input type="number" id="cg-lzb" min="1" max="5" step="0.1" value="${z.bonus}" style="width:90px"></label></div>
<div class="cg-row"><button type="button" class="btn main" data-cg="lzsave">Salvar lazer</button></div>
<label class="cg-tg"><input type="checkbox" data-cgk="lzwarn" ${z.warn ? "checked" : ""}><span><b>Avisos de lazer</b><small>Mostra os alertas sobre saldo de lazer.</small></span></label></div>`;
  }
  function pDa() {
    return `<div class="cg-card"><h2>Backup</h2><p class="sub">Tudo fica salvo neste navegador. Baixe um backup de vez em quando.</p>
<div class="cg-row"><button type="button" class="btn" data-cg="exp">💾 Salvar backup</button><button type="button" class="btn" data-cg="imp">Importar backup</button></div></div>
<div class="cg-card"><h2>Restaurar aparência</h2><p class="sub">Volta tema, estilo e cor do calendário e o cronômetro ao padrão. Não apaga estudos nem matérias.</p>
<div class="cg-row"><button type="button" class="btn" data-cg="reset">Restaurar padrões visuais</button></div></div>`;
  }
  const BODY = { ap: pAp, ca: pCa, ma: pMa, cr: pCr, st: pSt, pr: pPr, lz: pLz, ho: () => (window.homeTabs ? window.homeTabs.cfgHtml() : "") + (window.atalhos ? window.atalhos.cfgHtml() : ""), da: pDa };

  function build() {
    return `<div class="tabs cg-tabs" role="tablist" aria-label="Seções das configurações">${SECS.map(
      (s) =>
        `<button type="button" role="tab" data-cgs="${s[0]}" class="${sec === s[0] ? "on" : ""}" aria-selected="${sec === s[0]}">${s[1]}</button>`,
    ).join("")}</div><div class="cg-body">${BODY[sec]()}</div>`;
  }
  function draw(force) {
    if (typeof curPage === "undefined" || curPage !== "config") {
      lastKey = "";
      return;
    }
    const el = document.getElementById("cfg");
    if (!el) return;
    const key = JSON.stringify([
      sec,
      C,
      curTheme(),
      sec === "ma"
        ? (S.subjects || []).map((s) => [s.id, s.name, s.color, !!s.arch])
        : 0,
      sec === "cr" ? !!(S.cf && S.cf.allOrNothing) : 0,
      sec === "pr" ? !!(S.mp && S.mp.off) : 0,
      sec === "st" ? stkMin(fmt(now())) : 0,
      sec === "lz" ? [lzCfg().rate, lzCfg().bonus, lzCfg().warn] : 0,
      sec === "ho" && window.atalhos ? window.atalhos.sig() : 0,
    ]);
    if (!force && key === lastKey && el.children.length) return;
    lastKey = key;
    el.innerHTML = build();
  }

  /* ---------- eventos ---------- */
  function setSubjectColor(sid, c, redraw) {
    const s = (S.subjects || []).find((x) => x.id === sid);
    if (!s || !validHex(c)) return;
    s.color = c;
    save();
    if (redraw) {
      render();
      note("Cor da matéria atualizada.");
    }
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-cgs]");
    if (t && t.closest("#cfg")) {
      sec = t.dataset.cgs;
      draw(true);
      return;
    }
    const b = e.target.closest("[data-cg]");
    if (!b || !b.closest("#cfg")) return;
    const k = b.dataset.cg,
      v = b.dataset.v;
    if (k === "theme") {
      setTheme(v);
      note("Tema alterado.");
    } else if (k === "calStyle") {
      C.calStyle = v;
      store();
      apply();
    } else if (k === "calAcc") {
      C.calAcc = v;
      store();
      apply();
    } else if (k === "calView") {
      C.calView = v;
      store();
      try {
        localStorage.setItem("corrente-cal-view", v);
        if (typeof calV !== "undefined") calV = v;
      } catch (x) {}
      note(
        v === "week" ? "Calendário abre na semana." : "Calendário abre no mês.",
      );
    } else if (k === "scol") {
      setSubjectColor(b.dataset.sid, v, true);
      lastKey = "";
    } else if (k === "exp") {
      const x = document.getElementById("exp");
      if (x) x.click();
    } else if (k === "imp") {
      const x = document.getElementById("imp");
      if (x) x.click();
    } else if (k === "stkmin") {
      const v = parseInt(($1("#cg-stk") || {}).value),
        sk = stkCfg(),
        t = fmt(now());
      if (!(v >= 1 && v <= 720)) return note("Use um valor entre 1 e 720 minutos.");
      sk.hist = sk.hist.filter((x) => x.from !== t).concat({ from: t, min: v });
      save();
      try {
        render();
      } catch (x) {}
      draw(true);
      note("Mínimo da streak: " + v + " min por dia, a partir de hoje.");
    } else if (k === "lzsave") {
      const r = parseFloat(($1("#cg-lzr") || {}).value),
        bn = parseFloat(($1("#cg-lzb") || {}).value);
      if (!(r >= 0 && r <= 120) || !(bn >= 1 && bn <= 5)) return note("Valores inválidos.");
      const z = lzCfg();
      z.rate = r;
      z.bonus = bn;
      save();
      try {
        render();
      } catch (x) {}
      draw(true);
      note("Lazer atualizado.");
    } else if (k === "reset") {
      C = Object.assign({}, DEF);
      store();
      setTheme("dark");
      apply();
      note("Aparência restaurada.");
    }
    draw(true);
    if (typeof render === "function" && (k === "calStyle" || k === "calAcc"))
      try {
        render();
      } catch (x) {}
  });
  /* seletor de cor livre: aplica ao soltar (change), pré-visualiza ao arrastar (input) */
  document.addEventListener("input", (e) => {
    const i = e.target.closest && e.target.closest("[data-cgc]");
    if (!i || !i.closest("#cfg")) return;
    if (i.dataset.cgc === "calAcc") {
      C.calAcc = i.value;
      apply();
    }
  });
  document.addEventListener("change", (e) => {
    const i = e.target;
    if (!i.closest || !i.closest("#cfg")) return;
    if (i.dataset.cgc === "calAcc") {
      C.calAcc = i.value;
      store();
      apply();
      draw(true);
    } else if (i.dataset.cgc === "scol") {
      setSubjectColor(i.dataset.sid, i.value, true);
      lastKey = "";
      draw(true);
    } else if (i.dataset.cgk === "timerOnCal") {
      C.timerOnCal = i.checked;
      store();
      placeTm();
    } else if (i.dataset.cgk === "lzwarn") {
      lzCfg().warn = i.checked;
      save();
      try {
        render();
      } catch (x) {}
    } else if (i.dataset.cgk === "mp") {
      S.mp = S.mp && typeof S.mp === "object" ? S.mp : {};
      S.mp.off = !i.checked;
      save();
      try {
        render();
      } catch (x) {}
      note(i.checked ? "Modo Prova ativado 🎯" : "Modo Prova desativado.");
    } else if (i.dataset.cgk === "ton") {
      S.cf = S.cf || {};
      S.cf.allOrNothing = i.checked;
      save();
      try {
        render();
      } catch (x) {}
      note(
        i.checked
          ? "Modo Tudo ou Nada ativado ⚡"
          : "Modo Tudo ou Nada desativado.",
      );
    }
  });
  /* o botão de tema da tela inicial também muda o tema: mantém a página em dia */
  document.addEventListener("click", (e) => {
    if (e.target.closest("#theme")) setTimeout(() => draw(false), 0);
  });

  /* ---------- encaixe no app ---------- */
  if (typeof PAGES !== "undefined" && !PAGES.includes("config"))
    PAGES.push("config");
  const _r = render;
  render = function () {
    const r = _r.apply(this, arguments);
    try {
      draw(false);
      placeTm();
    } catch (e) {
      console.error("Configurações:", e);
    }
    return r;
  };
  apply();
  watchTm();
})();
