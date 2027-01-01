/* ===== Desafios rápidos, de vários dias e criados por você =====
   Regras: no máximo 2 ao mesmo tempo, 1 rápido (vale até meia-noite, repetível) e 1 longo
   (este desafio de vários dias OU o desafio de sobrevivência de corrente.js). Prêmio principal: Elos + XP extra.
   Sem punição. Só contam sessões do cronômetro (com nota de foco) de matérias planejadas.
   Estado: S.qc = {q, l, hist, cap:{d,v}}  (entra no backup).
   Carregar DEPOIS de corrente.js, registro-foco.js, lazer-loja.js e loja-v2.js. */
(() => {
  "use strict";
  const CAP = 150; /* limite de Elos por dia vindos de desafios rápidos */
  const FC = { 3: "3★ ou mais", 4: "4★ ou mais", 5: "5★" };
  const LV = ["Iniciante", "Fácil", "Médio", "Difícil", "Lendário"];
  const KN = {
    sess: "Uma sessão seguida",
    nsess: "Várias sessões",
    msub: "Matérias diferentes",
    fday: "Dias diferentes",
    mins: "Total de minutos focados",
  };
  /* k: sess (1 sessão) · nsess (N sessões) · msub (N matérias) · fday (N dias) · mins (total de minutos)
     sm: minutos mínimos por sessão · f: foco mínimo · ct: quantidade · tot: total de min · b: começar antes de Xh */
  const TPL = [
    {
      id: "q-relampago",
      sc: "q",
      e: "🎯",
      n: "Foco Relâmpago",
      lv: 0,
      k: "sess",
      sm: 25,
      f: 5,
      el: 3,
      xp: 25,
    },
    {
      id: "q-madrugador",
      sc: "q",
      e: "⏰",
      n: "Madrugador",
      lv: 1,
      k: "sess",
      sm: 30,
      f: 3,
      b: 8,
      el: 5,
      xp: 40,
    },
    {
      id: "q-multi",
      sc: "q",
      e: "📚",
      n: "Multimatéria",
      lv: 0,
      k: "msub",
      sm: 20,
      f: 3,
      ct: 2,
      el: 6,
      xp: 40,
    },
    {
      id: "q-trio",
      sc: "q",
      e: "🔁",
      n: "Trio de Foco",
      lv: 1,
      k: "nsess",
      sm: 20,
      f: 4,
      ct: 3,
      el: 8,
      xp: 50,
    },
    {
      id: "q-ouro",
      sc: "q",
      e: "🧠",
      n: "Hora de Ouro",
      lv: 1,
      k: "sess",
      sm: 60,
      f: 5,
      el: 10,
      xp: 60,
    },
    {
      id: "q-total90",
      sc: "q",
      e: "🔥",
      n: "Foco Total",
      lv: 2,
      k: "sess",
      sm: 90,
      f: 5,
      el: 20,
      xp: 120,
    },
    {
      id: "q-maratona",
      sc: "q",
      e: "🏃",
      n: "Maratona",
      lv: 2,
      k: "sess",
      sm: 120,
      f: 4,
      el: 22,
      xp: 130,
    },
    {
      id: "q-muralha",
      sc: "q",
      e: "🧱",
      n: "Muralha do Dia",
      lv: 2,
      k: "mins",
      tot: 240,
      f: 4,
      el: 25,
      xp: 150,
    },
    {
      id: "q-imersao",
      sc: "q",
      e: "🏔️",
      n: "Imersão",
      lv: 3,
      k: "sess",
      sm: 180,
      f: 4,
      el: 40,
      xp: 220,
    },
    {
      id: "q-lenda",
      sc: "q",
      e: "👑",
      n: "Lenda do Foco",
      lv: 4,
      k: "sess",
      sm: 240,
      f: 5,
      el: 70,
      xp: 400,
    },
    {
      id: "l-diario",
      sc: "l",
      e: "📓",
      n: "Diário de Foco",
      lv: 1,
      k: "fday",
      sm: 30,
      f: 4,
      ct: 3,
      days: 3,
      el: 14,
      xp: 90,
    },
    {
      id: "l-tour",
      sc: "l",
      e: "🗂️",
      n: "Tour das Matérias",
      lv: 1,
      k: "msub",
      sm: 30,
      f: 3,
      ct: 4,
      days: 5,
      el: 18,
      xp: 100,
    },
    {
      id: "l-constante",
      sc: "l",
      e: "🔁",
      n: "Foco Constante",
      lv: 1,
      k: "nsess",
      sm: 25,
      f: 4,
      ct: 5,
      days: 7,
      el: 25,
      xp: 150,
    },
    {
      id: "l-5estrelas",
      sc: "l",
      e: "⭐",
      n: "Sequência 5★",
      lv: 2,
      k: "fday",
      sm: 25,
      f: 5,
      ct: 5,
      days: 7,
      el: 35,
      xp: 200,
    },
    {
      id: "l-profunda",
      sc: "l",
      e: "🌊",
      n: "Semana Profunda",
      lv: 2,
      k: "mins",
      tot: 600,
      f: 4,
      days: 7,
      el: 50,
      xp: 300,
    },
    {
      id: "l-maratonas",
      sc: "l",
      e: "🏃",
      n: "Três Maratonas",
      lv: 3,
      k: "nsess",
      sm: 90,
      f: 4,
      ct: 3,
      days: 7,
      el: 55,
      xp: 320,
    },
    {
      id: "l-muralha",
      sc: "l",
      e: "🏰",
      n: "Muralha da Semana",
      lv: 4,
      k: "mins",
      tot: 1200,
      f: 4,
      days: 7,
      el: 100,
      xp: 600,
    },
  ];
  /* modelos para o formulário do desafio de sobrevivência (corrente.js) */
  const PRE = [
    { n: "🟢 2h/dia · 3 dias", l: "leve", t: "day", g: 120, d: 3 },
    { n: "🟢 10h no total · 5 dias", l: "leve", t: "total", g: 600, d: 5 },
    { n: "🟢 1h em 5 de 7 dias", l: "leve", t: "const", g: 60, need: 5, d: 7 },
    { n: "🟠 4h/dia · 5 dias", l: "forte", t: "day", g: 240, d: 5 },
    { n: "🟠 Foco 3h/dia · 4 dias", l: "forte", t: "focus", g: 180, d: 4 },
    { n: "🔴 5h/dia · 3 dias", l: "extremo", t: "day", g: 300, d: 3 },
    { n: "🔴 30h no total · 5 dias", l: "extremo", t: "total", g: 1800, d: 5 },
  ];

  /* ---------- estado ---------- */
  function Q() {
    const q = (S.qc = S.qc && typeof S.qc === "object" ? S.qc : {});
    q.q = q.q || null;
    q.l = q.l || null;
    q.hist = Array.isArray(q.hist) ? q.hist : [];
    q.cap = q.cap && typeof q.cap === "object" ? q.cap : { d: "", v: 0 };
    return q;
  }
  const today = () => fmt(now());
  function capLeft() {
    const q = Q(),
      t = today();
    if (q.cap.d !== t) q.cap = { d: t, v: 0 };
    return Math.max(0, CAP - q.cap.v);
  }

  /* ---------- prêmio calculado automaticamente (desafios criados por você) ---------- */
  function calc(k, p) {
    let eff;
    if (k === "sess") eff = p.sm;
    else if (k === "nsess") eff = p.ct * p.sm;
    else if (k === "msub") eff = p.ct * p.sm * 1.2;
    else if (k === "fday") eff = p.ct * p.sm * 1.3;
    else eff = p.tot;
    const fm = { 3: 1, 4: 1.25, 5: 1.5 }[p.f] || 1,
      cont = k === "sess" ? 1 + Math.max(0, p.sm - 60) / 240 : 1;
    const el = Math.max(2, Math.min(150, Math.round((eff / 9) * fm * cont)));
    return { el, xp: Math.max(10, Math.round((el * 6) / 5) * 5) };
  }

  function desc(c) {
    const p = c.par,
      f = FC[p.f] || "";
    let s;
    if (c.k === "sess")
      s = `1 sessão seguida de ${hh(p.sm)} ou mais, com foco ${f}${p.b ? `, começando antes das ${p.b}h` : ""}`;
    else if (c.k === "nsess")
      s = `${p.ct} sessões de ${hh(p.sm)} ou mais, com foco ${f}`;
    else if (c.k === "msub")
      s = `sessões de ${hh(p.sm)} ou mais, com foco ${f}, em ${p.ct} matérias diferentes`;
    else if (c.k === "fday")
      s = `${p.ct} dias diferentes, cada um com uma sessão de ${hh(p.sm)} ou mais e foco ${f}`;
    else s = `${hh(p.tot)} em sessões com foco ${f}`;
    return (
      s + (c.sc === "q" ? " · hoje, até meia-noite" : ` · em ${c.days} dias`)
    );
  }
  function mk(t) {
    return {
      id: lzId(),
      tpl: t.id,
      sc: t.sc,
      e: t.e,
      n: t.n,
      k: t.k,
      par: {
        sm: t.sm || 0,
        f: t.f,
        ct: t.ct || 1,
        tot: t.tot || 0,
        b: t.b || 0,
      },
      days: t.sc === "l" ? t.days : 0,
      el: t.el,
      xp: t.xp,
      lv: t.lv,
      created: Date.now(),
      end: t.sc === "q" ? today() : fmt(addD(now(), t.days - 1)),
      prog: {},
    };
  }
  function prog(c) {
    const p = c.par,
      r = c.prog || {};
    let cur = 0,
      tg = 1,
      txt = "";
    if (c.k === "sess") {
      cur = r.best || 0;
      tg = p.sm;
      txt = cur
        ? `Melhor sessão válida: ${hh(cur)} de ${hh(tg)}`
        : "Nenhuma sessão válida ainda";
    } else if (c.k === "nsess") {
      cur = r.n || 0;
      tg = p.ct;
      txt = `${cur} de ${tg} sessões`;
    } else if (c.k === "msub") {
      cur = (r.subs || []).length;
      tg = p.ct;
      txt = `${cur} de ${tg} matérias`;
    } else if (c.k === "fday") {
      cur = (r.days || []).length;
      tg = p.ct;
      txt = `${cur} de ${tg} dias`;
    } else {
      cur = r.m || 0;
      tg = p.tot;
      txt = `${hh(cur)} de ${hh(tg)}`;
    }
    return { txt, pct: Math.min(100, Math.floor((cur / (tg || 1)) * 100)) };
  }

  /* ---------- eventos ---------- */
  function onSession(ev) {
    if (ev.u || !(ev.m > 0) || !(ev.f > 0)) return;
    const s = S.subjects.find((x) => x.id === ev.sid);
    if (!s) return;
    if (typeof impAt === "function" && impAt(s, ev.d) === 0) return;
    const q = Q(),
      start = ev.t0 - ev.m * 6e4,
      done = [];
    ["q", "l"].forEach((sl) => {
      const c = q[sl];
      if (!c || ev.d > c.end || start < c.created - 60000) return;
      const p = c.par,
        pr = (c.prog = c.prog || {}),
        good = ev.f >= p.f;
      let ok = false;
      if (c.k === "sess") {
        const hOk = !p.b || ev.h < p.b;
        if (good && hOk) {
          pr.best = Math.max(pr.best || 0, ev.m);
          ok = ev.m >= p.sm;
        }
      } else if (c.k === "nsess") {
        if (good && ev.m >= p.sm) {
          pr.n = (pr.n || 0) + 1;
          ok = pr.n >= p.ct;
        }
      } else if (c.k === "msub") {
        if (good && ev.m >= p.sm) {
          pr.subs = pr.subs || [];
          if (!pr.subs.includes(ev.sid)) pr.subs.push(ev.sid);
          ok = pr.subs.length >= p.ct;
        }
      } else if (c.k === "fday") {
        if (good && ev.m >= p.sm) {
          pr.days = pr.days || [];
          if (!pr.days.includes(ev.d)) pr.days.push(ev.d);
          ok = pr.days.length >= p.ct;
        }
      } else if (good) {
        pr.m = (pr.m || 0) + ev.m;
        ok = pr.m >= p.tot;
      }
      if (ok) done.push(sl);
    });
    done.forEach(award);
  }
  function award(sl) {
    const q = Q(),
      c = q[sl];
    if (!c) return;
    q[sl] = null;
    let el = c.el;
    if (c.sc === "q") {
      const g = Math.min(el, capLeft());
      q.cap.v += g;
      el = g;
    }
    if (el > 0) elosAdd(el);
    if (c.xp > 0) chCfg().adj.push({ d: today(), v: c.xp });
    q.hist.push({
      n: c.n,
      e: c.e,
      sc: c.sc,
      res: "win",
      el,
      xp: c.xp,
      d: today(),
      ds: desc(c),
    });
    q.hist = q.hist.slice(-40);
    const msg = `${c.e} Desafio "${c.n}" cumprido! +${el} Elos 🪙 + ${c.xp} XP${el < c.el ? " (limite diário de Elos de desafios rápidos atingido)" : ""}`;
    setTimeout(() => toast(msg), 700);
  }
  function tick() {
    const q = Q(),
      t = today();
    let ch = false;
    ["q", "l"].forEach((sl) => {
      const c = q[sl];
      if (c && t > c.end) {
        q.hist.push({
          n: c.n,
          e: c.e,
          sc: c.sc,
          res: "exp",
          el: 0,
          xp: 0,
          d: c.end,
          ds: desc(c),
        });
        q.hist = q.hist.slice(-40);
        q[sl] = null;
        ch = true;
      }
    });
    if (ch) save();
  }
  function start(c) {
    const q = Q();
    if (q[c.sc])
      return toast(
        c.sc === "q"
          ? "Você já tem um desafio rápido ativo. Conclua ou cancele para aceitar outro."
          : "Você já tem um desafio longo ativo (vaga longa).",
      );
    if (c.sc === "l" && chCfg().cur)
      return toast(
        "O desafio de sobrevivência ocupa a vaga de desafio longo. Conclua ou cancele antes.",
      );
    q[c.sc] = c;
    save();
    render();
    toast(
      `${c.e} Desafio aceito: ${c.n}. Use o cronômetro e dê a nota de foco ao final!`,
    );
  }

  /* ---------- encaixes no cronômetro ---------- */
  const _as = askSession;
  askSession = function () {
    const r = _as.apply(this, arguments);
    try {
      if (sPend) sPend.t0 = Date.now();
    } catch (e) {}
    return r;
  };
  const _al = addLog;
  addLog = function (s, k, m, tm, w, f) {
    const e = _al.apply(this, arguments);
    try {
      if (
        sPend &&
        !sPend.cq &&
        sPend.sid === s.id &&
        sPend.d === k &&
        sPend.m === m &&
        sPend.t0
      ) {
        sPend.cq = 1;
        onSession({
          sid: s.id,
          d: k,
          h: sPend.h,
          m,
          f: +f || 0,
          u: !!sPend.u,
          t0: sPend.t0,
        });
      }
    } catch (x) {
      console.error("Desafios rápidos:", x);
    }
    return e;
  };

  /* ---------- UI ---------- */
  const CSS_C =
    "background:var(--bg);border:1px solid var(--line);border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:6px";
  const GRID =
    "display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;margin-top:10px";
  function tplCard(t) {
    const q = Q(),
      busy = !!q[t.sc] || (t.sc === "l" && !!chCfg().cur),
      c = mk(t);
    return `<div style="${CSS_C}"><div style="display:flex;justify-content:space-between;gap:6px;align-items:baseline"><b>${t.e} ${esc(t.n)}</b><small class="sub">${LV[t.lv]}</small></div>
<p class="sub" style="margin:0;flex:1">${esc(desc(c))}</p><div class="chinfo good" style="margin:0">🏆 +${t.el} Elos 🪙 + ${t.xp} XP</div>
<button type="button" class="btn${busy ? "" : " main"}" data-qc="acc" data-i="${t.id}"${busy ? " disabled" : ""}>Aceitar</button></div>`;
  }
  function slotHtml(sl) {
    const c = Q()[sl],
      lab = sl === "q" ? "⚡ Vaga rápida" : "🗓️ Vaga longa",
      bx =
        "background:var(--bg);border:1px solid var(--line);border-radius:14px;padding:12px";
    if (!c) {
      if (sl === "l" && chCfg().cur)
        return `<div style="${bx}"><b>${lab}</b><p class="sub" style="margin:4px 0 0">Ocupada pelo desafio de sobrevivência (mais abaixo).</p></div>`;
      return `<div style="${bx}"><b>${lab}</b><p class="sub" style="margin:4px 0 0">Livre. Aceite um desafio abaixo.</p></div>`;
    }
    const p = prog(c);
    return `<div style="${bx};border-left:5px solid var(--flame)"><b>${lab}</b> · ${c.e} <b>${esc(c.n)}</b>
<p class="sub" style="margin:4px 0 8px">${esc(desc(c))}</p>
<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.pct}"><div style="width:${p.pct}%"></div></div>
<p class="sub" style="margin:8px 0">${p.txt} · ${c.sc === "q" ? "vale até meia-noite" : "até " + br(c.end)} · 🏆 +${c.el} Elos 🪙 + ${c.xp} XP</p>
<button type="button" class="btn" data-qc="cancel" data-sl="${sl}">Cancelar (sem punição)</button></div>`;
  }
  function histHtml() {
    const h = Q().hist.slice().reverse().slice(0, 10);
    if (!h.length) return "";
    return `<h3 style="margin:18px 0 6px;font-size:1rem">Histórico recente</h3>${h
      .map(
        (x) =>
          `<div class="lzrow"><span>${x.e} ${esc(x.n)}<small>${bd(x.d)} · ${esc(x.ds || "")}</small></span><b class="${x.res === "win" ? "p" : "n"}">${x.res === "win" ? "✅ +" + x.el + " Elos" : x.res === "cancel" ? "✖ cancelado" : "⌛ não concluído"}</b></div>`,
      )
      .join("")}`;
  }
  function section() {
    const left = capLeft(),
      qs = TPL.filter((t) => t.sc === "q"),
      ls = TPL.filter((t) => t.sc === "l");
    return `<div class="mgs" id="qc-sec"><h2>⚡ Desafios de foco</h2>
<p class="sub" style="margin-top:0">Você pode ter <b>2 desafios ao mesmo tempo: 1 rápido e 1 longo</b>. O rápido vale até meia-noite e pode ser repetido quantas vezes quiser. O longo ocupa a mesma vaga do desafio de sobrevivência. O prêmio principal é <b>Elos 🪙</b> mais XP extra, e não há punição. Contam só sessões do <b>cronômetro</b> com nota de foco, em matérias planejadas, iniciadas depois de aceitar. Limite de ${CAP} Elos por dia em desafios rápidos (hoje restam <b>${left}</b>).</p>
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px">${slotHtml("q")}${slotHtml("l")}</div>
<h3 style="margin:18px 0 0;font-size:1rem">⚡ Rápidos (hoje)</h3><div style="${GRID}">${qs.map(tplCard).join("")}</div>
<h3 style="margin:18px 0 0;font-size:1rem">🗓️ Longos (3 a 7 dias)</h3><div style="${GRID}">${ls.map(tplCard).join("")}</div>
<details style="margin-top:18px"><summary style="cursor:pointer;font-weight:800">🛠️ Criar meu próprio desafio</summary>
<div class="mgf" style="margin-top:10px"><p class="sub" style="margin:0">O prêmio é calculado automaticamente pelo esforço pedido (mais tempo, mais foco e sessões mais longas rendem mais).</p>
<div class="mgr"><label>Vaga<select id="qc-sc"><option value="q">Rápido (hoje)</option><option value="l">Longo (vários dias)</option></select></label>
<label>Tipo<select id="qc-k">${Object.entries(KN)
      .map(([k, n]) => `<option value="${k}">${n}</option>`)
      .join("")}</select></label>
<label>Foco mínimo<select id="qc-f"><option value="3">3★ ou mais</option><option value="4" selected>4★ ou mais</option><option value="5">5★</option></select></label></div>
<div class="mgr"><label id="qc-lsm">Minutos por sessão<input type="number" id="qc-sm" min="10" max="240" step="5" value="30" style="width:90px"></label>
<label id="qc-lct">Quantidade<input type="number" id="qc-ct" min="1" max="20" value="3" style="width:90px"></label>
<label id="qc-ltot">Total de minutos focados<input type="number" id="qc-tot" min="30" max="3000" step="10" value="120" style="width:100px"></label>
<label id="qc-ld">Prazo (dias)<input type="number" id="qc-d" min="2" max="30" value="5" style="width:90px"></label></div>
<div class="mgr"><label style="flex:1 1 220px">Nome (opcional)<input type="text" id="qc-nm" maxlength="40" placeholder="Ex.: Meu desafio de sábado"></label></div>
<div id="qc-pv"></div><button type="button" class="btn main" data-qc="new">Criar e começar</button></div></details>
${histHtml()}</div>`;
  }

  /* formulário próprio: leitura, validação e prévia do prêmio */
  const g = (id) => document.getElementById(id);
  function cuRead() {
    if (!g("qc-sc")) return null;
    const sc = g("qc-sc").value,
      k = g("qc-k").value,
      f = +g("qc-f").value,
      sm = parseInt(g("qc-sm").value) || 0,
      ct = parseInt(g("qc-ct").value) || 0,
      tot = parseInt(g("qc-tot").value) || 0,
      days = parseInt(g("qc-d").value) || 0,
      needSm = k !== "mins",
      needCt = k === "nsess" || k === "msub" || k === "fday";
    let err = "";
    if (needSm && (sm < 10 || sm > 240))
      err = "Minutos por sessão: de 10 a 240.";
    else if (needCt && (ct < 1 || ct > 20)) err = "Quantidade: de 1 a 20.";
    else if (k === "msub" && ct > S.subjects.length)
      err = `Você só tem ${S.subjects.length} matéria(s).`;
    else if (k === "mins" && (tot < 30 || tot > 3000))
      err = "Total de minutos: de 30 a 3000.";
    else if (sc === "q" && k === "fday")
      err = "“Dias diferentes” só existe em desafios longos.";
    else if (sc === "q" && k === "mins" && tot > 720)
      err = "Em um dia, o total fica entre 30 e 720 min.";
    else if (sc === "q" && k === "nsess" && ct * sm > 720)
      err = "Isso não cabe em um dia. Reduza as sessões.";
    else if (sc === "l" && (days < 2 || days > 30))
      err = "Prazo: de 2 a 30 dias.";
    const par = {
        sm: needSm ? sm : 0,
        f,
        ct: needCt ? ct : 1,
        tot: k === "mins" ? tot : 0,
        b: 0,
      },
      pz = err ? { el: 0, xp: 0 } : calc(k, par);
    return {
      err,
      sc,
      k,
      par,
      days: sc === "l" ? days : 0,
      el: pz.el,
      xp: pz.xp,
      nm: (g("qc-nm").value || "").trim().slice(0, 40),
    };
  }
  function cuInst(r) {
    return {
      id: lzId(),
      tpl: "custom",
      sc: r.sc,
      e: "🛠️",
      n: r.nm || "Meu desafio",
      k: r.k,
      par: r.par,
      days: r.days,
      el: r.el,
      xp: r.xp,
      lv: -1,
      created: Date.now(),
      end: r.sc === "q" ? today() : fmt(addD(now(), r.days - 1)),
      prog: {},
    };
  }
  function cuSync() {
    if (!g("qc-sc")) return;
    const sc = g("qc-sc").value,
      fd = g("qc-k").querySelector('option[value="fday"]');
    if (fd) fd.disabled = sc === "q";
    if (sc === "q" && g("qc-k").value === "fday") g("qc-k").value = "sess";
    const k = g("qc-k").value;
    g("qc-lsm").style.display = k === "mins" ? "none" : "";
    g("qc-lct").style.display =
      k === "nsess" || k === "msub" || k === "fday" ? "" : "none";
    g("qc-ltot").style.display = k === "mins" ? "" : "none";
    g("qc-ld").style.display = sc === "l" ? "" : "none";
    const r = cuRead(),
      pv = g("qc-pv");
    if (!r || !pv) return;
    pv.innerHTML = r.err
      ? `<p style="color:#e5484d;margin:0 0 6px">${esc(r.err)}</p>`
      : `<div class="chinfo good">🏆 <b>Prêmio calculado:</b> +${r.el} Elos 🪙 + ${r.xp} XP<br><small>${esc(desc(cuInst(r)))}</small></div>`;
  }

  /* modelos do desafio de sobrevivência */
  function preHtml() {
    return `<div id="qc-pre" style="margin:8px 0"><span class="sub" style="display:block;margin-bottom:6px">Modelos prontos (preenchem o formulário abaixo):</span><div style="display:flex;flex-wrap:wrap;gap:6px">${PRE.map((p, i) => `<button type="button" class="btn" data-qc="pre" data-i="${i}">${p.n}</button>`).join("")}</div></div>`;
  }
  function applyPre(p) {
    const set = (id, v) => {
      const e = g(id);
      if (e) {
        e.value = v;
        e.dispatchEvent(new Event("input", { bubbles: true }));
      }
    };
    const t = today();
    set("ch-l", p.l);
    set("ch-t", p.t);
    set("ch-s", t);
    set("ch-e", fmt(addD(now(), p.d - 1)));
    document.querySelectorAll(".ch-ex").forEach((x) => (x.checked = false));
    set("ch-g", p.g);
    if (p.need) set("ch-n", p.need);
    set("ch-g", p.g);
    toast("Modelo aplicado. Confira e toque em “Começar desafio”.");
  }

  function inject() {
    const el = g("ch");
    if (!el || curPage !== "relatorio" || !OBJ.includes(rTab)) return;
    const old = g("qc-sec");
    if (old) old.remove();
    const w = document.createElement("div");
    w.innerHTML = section();
    const first = el.firstElementChild;
    if (first) first.after(w.firstElementChild);
    else el.appendChild(w.firstElementChild);
    const sb = el.querySelector('[data-ch="start"]');
    if (sb) {
      const box = sb.closest(".mgs"),
        p = box && box.querySelector("p.sub");
      if (p && !g("qc-pre")) p.insertAdjacentHTML("afterend", preHtml());
    }
    cuSync();
  }
  const _rc = renderCh;
  renderCh = function () {
    const r = _rc.apply(this, arguments);
    try {
      inject();
    } catch (e) {
      console.error("Desafios rápidos:", e);
    }
    return r;
  };
  const _rb = renderChBar;
  renderChBar = function () {
    const r = _rb.apply(this, arguments);
    try {
      const el = $("#chb"),
        q = Q();
      if (el)
        ["q", "l"].forEach((sl) => {
          const c = q[sl];
          if (c)
            el.insertAdjacentHTML(
              "beforeend",
              `<div class="lzb"><button type="button" data-a="nav" data-p="desafio">${c.e} ${sl === "q" ? "Desafio rápido" : "Desafio longo"}: ${esc(c.n)} · ${prog(c).txt}</button></div>`,
            );
        });
    } catch (e) {}
    return r;
  };
  const _r = render;
  render = function () {
    try {
      tick();
    } catch (e) {
      console.error("Desafios rápidos:", e);
    }
    return _r.apply(this, arguments);
  };

  /* ---------- ações ---------- */
  window.addEventListener(
    "click",
    (e) => {
      const b = e.target.closest && e.target.closest('[data-ch="start"]');
      if (b && Q().l) {
        e.stopImmediatePropagation();
        e.preventDefault();
        toast(
          "Você já tem um desafio longo ativo (vaga longa). Conclua ou cancele antes.",
        );
      }
    },
    true,
  );
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-qc]");
    if (!b || b.disabled) return;
    const a = b.dataset.qc,
      q = Q();
    if (a === "acc") {
      const t = TPL.find((x) => x.id === b.dataset.i);
      if (t) start(mk(t));
    } else if (a === "cancel") {
      const sl = b.dataset.sl,
        c = q[sl];
      if (!c) return;
      if (
        sl === "l" &&
        !confirm(
          `Cancelar o desafio "${c.n}"? Não há punição, mas você perde o progresso.`,
        )
      )
        return;
      q.hist.push({
        n: c.n,
        e: c.e,
        sc: c.sc,
        res: "cancel",
        el: 0,
        xp: 0,
        d: today(),
        ds: desc(c),
      });
      q.hist = q.hist.slice(-40);
      q[sl] = null;
      save();
      render();
    } else if (a === "new") {
      const r = cuRead();
      if (!r) return;
      if (r.err) return toast(r.err);
      start(cuInst(r));
    } else if (a === "pre") {
      const p = PRE[+b.dataset.i];
      if (p) applyPre(p);
    }
  });
  const onF = (e) => {
    if (e.target && e.target.id && e.target.id.startsWith("qc-")) cuSync();
  };
  document.addEventListener("input", onF);
  document.addEventListener("change", onF);

  window.CorrenteDesafios = { templates: () => TPL, state: Q, calc };
})();
