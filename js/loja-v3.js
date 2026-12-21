/* ===== Loja v3: Madrugador, Passe de revisão, Aposta em si mesmo, Moldura de streak e Roleta diária =====
   Carregar DEPOIS de loja-v2.js. Estende sem alterar a lógica antiga.
   Estado em S.shop (entra no backup):
     mad, prv  → timestamps de fim dos efeitos · madD → dia do bônus da 1ª sessão · prvA → revisões já premiadas
     rb        → {dia: +min} acréscimo ao mínimo da streak (roleta) · rol → histórico da roleta
     apo       → aposta ativa {wk, stake, goal, at} · apoH → histórico · frm → {own, on} moldura
   Os números abaixo ficam todos em CFG para ajustar o equilíbrio. */
(() => {
  "use strict";
  const CFG = {
    MAD_H: 72 /* duração do Madrugador (horas) */,
    MAD_END: 9 /* vale para estudo que termina antes desta hora */,
    MAD_X: 1 /* bônus sobre XP e Elos da sessão (1 = +100%) */,
    MAD_FIRST: 15 /* Elos extras na 1ª sessão da manhã de cada dia */,
    MAD_MIN: 25 /* duração mínima (min) dessa 1ª sessão */,
    PRV_H: 24 /* duração do Passe de revisão (horas) */,
    PRV_EL: 8 /* Elos por revisão concluída */,
    ROL_COST: 40 /* custo do giro */,
    ROL_UNTIL: 21 /* a roleta fecha a esta hora (para dar tempo de cumprir punições) */,
    FRM_P: 150 /* preço da moldura */,
    APO_MIN: 20,
    APO_MAX: 500,
    APO_LAST_DAY: 2 /* apostar só até quarta (seg=0) */,
  };
  const ROL = [
    { w: 25, k: "el", v: 10 },
    { w: 20, k: "el", v: 30 },
    { w: 10, k: "el", v: 60 },
    { w: 3, k: "el", v: 200 },
    { w: 10, k: "xp", v: 50 },
    { w: 7, k: "lz", v: 20 },
    { w: 12, k: "no", v: 0 },
    { w: 7, k: "lzp", v: -30 },
    { w: 6, k: "mn", v: 30 },
  ];
  const rolTxt = (o) =>
    o.k === "el"
      ? "+" + o.v + " Elos"
      : o.k === "xp"
        ? "+" + o.v + " XP"
        : o.k === "lz"
          ? "+" + o.v + " min de lazer"
          : o.k === "no"
            ? "Nada desta vez"
            : o.k === "lzp"
              ? "−30 min de lazer"
              : "+30 min no mínimo de estudo de hoje";
  const sf = (f, d) => {
    try {
      return f();
    } catch (e) {
      return d;
    }
  };
  const H = () => {
    const h = shCfg();
    h.mad = +h.mad || 0;
    h.prv = +h.prv || 0;
    h.prvA = Array.isArray(h.prvA) ? h.prvA : [];
    h.rb = h.rb && typeof h.rb === "object" ? h.rb : {};
    h.rol = Array.isArray(h.rol) ? h.rol : [];
    h.apoH = Array.isArray(h.apoH) ? h.apoH : [];
    h.frm = h.frm && typeof h.frm === "object" ? h.frm : {};
    return h;
  };

  /* ---------- itens comuns (entram no catálogo e na compra normal) ---------- */
  SHOP.push(
    {
      id: "mad",
      e: "🌅",
      n: "Madrugador",
      d:
        "Por 3 dias, estudo no cronômetro que termina antes das " +
        CFG.MAD_END +
        "h rende XP e Elos em dobro, e a 1ª sessão da manhã (" +
        CFG.MAD_MIN +
        " min ou mais) dá +" +
        CFG.MAD_FIRST +
        " Elos por dia.",
      p: 110,
      l: 2,
    },
    {
      id: "prv",
      e: "📚",
      n: "Passe de revisão",
      d:
        "Por 24h, cada revisão espaçada concluída rende +" +
        CFG.PRV_EL +
        " Elos (uma vez por revisão).",
      p: 70,
      l: 3,
    },
  );
  const _sb = shBuy;
  shBuy = function (id) {
    if (id !== "mad" && id !== "prv") return _sb(id);
    const it = SHOP.find((x) => x.id === id),
      h = H(),
      n = Date.now(),
      I = shInfo(it);
    let msg = "";
    if (I.left <= 0) return toast("Limite semanal atingido para este item.");
    if (elBal() < I.price) return toast("Elos insuficientes.");
    if (id === "mad") {
      h.mad = Math.max(n, h.mad) + CFG.MAD_H * 36e5;
      msg = "🌅 Madrugador ativo até " + idHM(h.mad) + ". Estude cedo!";
    } else {
      h.prv = Math.max(n, h.prv) + CFG.PRV_H * 36e5;
      msg = "📚 Passe de revisão ativo até " + idHM(h.prv) + ".";
    }
    elCfg().s += I.price;
    h.buy.push({ id, t: n });
    h.buy = h.buy.filter((x) => x.t > n - 14 * 864e5);
    save();
    render();
    toast(msg);
  };

  /* ---------- XP extra (mesmo registro do XP em dobro da loja) ---------- */
  function xpAdd(v) {
    const c = chCfg(),
      t = fmt(now());
    let e = c.adj.find((y) => y.sh && y.d === t);
    if (!e) {
      e = { d: t, v: 0, sh: 1 };
      c.adj.push(e);
    }
    e.v = Math.round((e.v + v) * 100) / 100;
  }

  /* ---------- Madrugador: só estudo de cronômetro (registro manual não conta) ---------- */
  const _lg = lzGain;
  lzGain = function (s, m, src) {
    const r = _lg.apply(this, arguments);
    try {
      const h = H(),
        d = new Date();
      if (
        src === "timer" &&
        m > 0 &&
        h.mad > Date.now() &&
        d.getHours() < CFG.MAD_END
      ) {
        elosAdd((m / 10) * CFG.MAD_X);
        xpAdd(((m * 100) / 60) * CFG.MAD_X);
        const t = fmt(d);
        if (m >= CFG.MAD_MIN && h.madD !== t) {
          h.madD = t;
          elosAdd(CFG.MAD_FIRST);
          toast(
            "🌅 Madrugador: +" + CFG.MAD_FIRST + " Elos pela sessão da manhã!",
          );
        }
      }
    } catch (e) {
      console.error("Madrugador:", e);
    }
    return r;
  };

  /* ---------- Passe de revisão (roda depois do clique original, que já alterna r.done) ---------- */
  document.addEventListener("click", (e) => {
    const b = e.target.closest('[data-a="rvdone"]');
    if (!b) return;
    try {
      const r = (S.rev || []).find((x) => x.id === b.dataset.rid),
        h = H();
      if (!r || !r.done || !(h.prv > Date.now()) || h.prvA.includes(r.id))
        return;
      h.prvA.push(r.id);
      if (h.prvA.length > 300) h.prvA.splice(0, h.prvA.length - 300);
      elosAdd(CFG.PRV_EL);
      save();
      render();
      toast("📚 Passe de revisão: +" + CFG.PRV_EL + " Elos!");
    } catch (er) {
      console.error("Passe de revisão:", er);
    }
  });

  /* ---------- Mínimo da streak com acréscimo do dia (roleta) ---------- */
  const _sm = stkMin;
  let noBump = false;
  stkMin = function (d) {
    const b = _sm(d);
    if (noBump) return b;
    const x = (shCfg().rb || {})[d];
    return x ? b + x : b;
  };
  /* ao salvar o mínimo na Loja, o acréscimo do dia não pode virar o novo mínimo fixo */
  document.addEventListener(
    "click",
    (e) => {
      if (e.target.closest('[data-sp="min"]')) {
        noBump = true;
        setTimeout(() => (noBump = false), 0);
      }
    },
    true,
  );

  /* ---------- Roleta diária ---------- */
  let spinning = false;
  const rolToday = () => H().rol.find((x) => x.d === fmt(now()));
  function pickRol(pool) {
    let r = Math.random() * pool.reduce((a, o) => a + o.w, 0);
    for (const o of pool) {
      if (r < o.w) return o;
      r -= o.w;
    }
    return pool[0];
  }
  function rolApply(o) {
    const h = H(),
      z = lzCfg(),
      t = fmt(now()),
      n = Date.now();
    let msg = "";
    if (o.k === "el") {
      elosAdd(o.v);
      msg = (o.v >= 200 ? "🎉 JACKPOT! " : "🎰 ") + "+" + o.v + " Elos!";
    } else if (o.k === "xp") {
      xpAdd(o.v);
      msg = "🎰 +" + o.v + " XP!";
    } else if (o.k === "lz") {
      z.led.push({
        id: lzId(),
        t: n,
        type: "chal",
        min: o.v,
        note: "🎰 Roleta: lazer",
      });
      msg = "🎰 +" + o.v + " min de lazer!";
    } else if (o.k === "lzp") {
      z.led.push({
        id: lzId(),
        t: n,
        type: "pun",
        min: o.v,
        owe: 0,
        note: "🎰 Roleta: azar! −30 min de lazer",
      });
      msg = "💥 Azar! −30 min de lazer.";
    } else if (o.k === "mn") {
      h.rb[t] = (h.rb[t] || 0) + o.v;
      Object.keys(h.rb).forEach((k) => {
        if (k < fmt(addD(now(), -60))) delete h.rb[k];
      });
      msg =
        "⚠️ Azar! Hoje o mínimo da streak é " +
        hh(stkMin(t)) +
        " (+30 min, só hoje).";
    } else msg = "🎰 Nada desta vez. Amanhã tem mais.";
    h.rol.push({ d: t, t: n, k: o.k, v: o.v, tx: rolTxt(o) });
    if (h.rol.length > 40) h.rol.splice(0, h.rol.length - 40);
    return msg;
  }
  function rolSpin() {
    if (spinning) return;
    const h = H(),
      z = lzCfg();
    if (rolToday()) return toast("Você já girou a roleta hoje. Volte amanhã.");
    if (new Date().getHours() >= CFG.ROL_UNTIL)
      return toast(
        "A roleta fecha às " +
          CFG.ROL_UNTIL +
          "h, para dar tempo de cumprir as punições.",
      );
    if (elBal() < CFG.ROL_COST)
      return toast(
        "Elos insuficientes. Faltam " + (CFG.ROL_COST - elBal()) + " 🪙.",
      );
    spinning = true;
    const sym = ["🍀", "💰", "⚡", "😴", "💥", "🎰", "⏱️", "🪙"],
      el = document.getElementById("v3-rs"),
      btn = document.querySelector('[data-v3="rol"]');
    if (btn) btn.disabled = true;
    let i = 0;
    const iv = setInterval(() => {
      if (el) el.textContent = sym[i++ % sym.length] + " girando…";
    }, 90);
    setTimeout(() => {
      clearInterval(iv);
      spinning = false;
      try {
        const pool = ROL.filter((o) => z.on || (o.k !== "lz" && o.k !== "lzp")),
          o = pickRol(pool);
        elCfg().s += CFG.ROL_COST;
        const msg = rolApply(o);
        save();
        render();
        toast(msg);
      } catch (e) {
        console.error("Roleta:", e);
        render();
      }
    }, 1100);
  }

  /* ---------- Aposta em si mesmo ---------- */
  const wkDay = () => (new Date().getDay() + 6) % 7;
  const wkTot = (mon) => {
    let t = 0;
    for (let i = 0; i < 7; i++) t += allTot(fmt(addD(parse(mon), i)));
    return t;
  };
  function apoPlace() {
    const h = H();
    if (h.apo) return toast("Você já tem uma aposta ativa nesta semana.");
    if (wkDay() > CFG.APO_LAST_DAY)
      return toast("Apostas só até quarta-feira. Aposte na próxima semana.");
    const P = sf(() => planBuild(0), null);
    if (!P) return toast("Adicione matérias para ter uma meta semanal.");
    if (P.remWeek <= 0)
      return toast("A meta desta semana já foi cumprida. Aposte na próxima.");
    const inp = document.getElementById("v3-ap"),
      v = Math.round(parseInt(inp && inp.value) || 0);
    if (v < CFG.APO_MIN || v > CFG.APO_MAX)
      return toast(
        "Aposte entre " + CFG.APO_MIN + " e " + CFG.APO_MAX + " Elos.",
      );
    if (elBal() < v) return toast("Elos insuficientes.");
    elCfg().s += v;
    h.apo = {
      wk: fmt(monday(now())),
      stake: v,
      goal: Math.round(P.Teff),
      at: Date.now(),
    };
    save();
    render();
    toast(
      "🤝 Aposta feita: " +
        v +
        " Elos na meta de " +
        hh(P.Teff) +
        " até domingo.",
    );
  }
  function apoSettle() {
    const h = H(),
      a = h.apo;
    if (!a || a.wk >= fmt(monday(now()))) return;
    const tot = Math.round(wkTot(a.wk)),
      ok = tot >= a.goal;
    if (ok) elosAdd(a.stake * 2);
    h.apoH.push({ wk: a.wk, stake: a.stake, goal: a.goal, tot, ok });
    if (h.apoH.length > 20) h.apoH.splice(0, h.apoH.length - 20);
    h.apo = null;
    save();
    toast(
      ok
        ? "🤝 Aposta ganha! Você fez " +
            hh(tot) +
            " e recebeu " +
            a.stake * 2 +
            " Elos."
        : "🤝 Aposta perdida: " +
            hh(tot) +
            " de " +
            hh(a.goal) +
            ". Foram-se " +
            a.stake +
            " Elos.",
    );
  }

  /* ---------- Moldura de streak ---------- */
  const css = document.createElement("style");
  css.textContent = `
@property --frm-a{syntax:'<angle>';initial-value:0deg;inherits:false}
@keyframes frm-spin{to{--frm-a:360deg}}
#gst.frm{border:3px solid transparent;border-radius:18px;padding:8px 14px;width:fit-content;max-width:100%;
 background:linear-gradient(var(--bg),var(--bg)) padding-box,conic-gradient(from var(--frm-a),#ff7a18,#ffd23f,#ff3d71,#a855f7,#ff7a18) border-box;animation:frm-spin 3.5s linear infinite}
#gst.frm.hot{box-shadow:0 0 14px color-mix(in srgb,#ff7a18 45%,transparent)}
#shp .v3-t{width:100%;border-collapse:collapse;font-size:.8rem;margin:6px 0}#shp .v3-t td{padding:2px 4px;border-bottom:1px solid var(--line)}#shp .v3-t td:last-child{text-align:right;color:var(--muted)}
#shp .v3-in{width:90px;background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:6px;font:inherit}
@media (prefers-reduced-motion:reduce){#gst.frm{animation:none}}`;
  document.head.appendChild(css);
  const frmOn = () => {
    const f = H().frm;
    return !!(f.own && f.on);
  };
  function frmClick(a) {
    const h = H();
    if (a === "buy") {
      if (h.frm.own) return;
      if (elBal() < CFG.FRM_P)
        return toast(
          "Elos insuficientes. Faltam " + (CFG.FRM_P - elBal()) + " 🪙.",
        );
      elCfg().s += CFG.FRM_P;
      h.frm = { own: 1, on: 1 };
      toast("🔥 Moldura de streak desbloqueada e ativada!");
    } else if (h.frm.own) h.frm.on = h.frm.on ? 0 : 1;
    save();
    render();
  }

  /* ---------- seção na Loja ---------- */
  function section() {
    const h = H(),
      bal = elBal(),
      t = fmt(now()),
      rt = rolToday(),
      z = lzCfg(),
      late = new Date().getHours() >= CFG.ROL_UNTIL,
      pool = ROL.filter((o) => z.on || (o.k !== "lz" && o.k !== "lzp")),
      W = pool.reduce((a, o) => a + o.w, 0),
      bump = (h.rb || {})[t] || 0;
    const roleta = `<div class="sh-c r2"><div class="sh-t"><span class="sh-e">🎰</span><div><b>Roleta diária</b><small>Arriscada</small></div></div>
 <p>1 giro por dia (até ${CFG.ROL_UNTIL}h). Pode render Elos, XP ou lazer… ou custar <b>−30 min de lazer</b> ou <b>+30 min no mínimo de estudo de hoje</b> (só no dia do giro).</p>
 <span class="sh-n" id="v3-rs">${rt ? "Hoje: " + esc(rt.tx) : "Ainda não girou hoje."}${bump ? " · mínimo de hoje: " + hh(stkMin(t)) : ""}</span>
 <details><summary>Ver chances</summary><table class="v3-t">${pool.map((o) => `<tr><td>${esc(rolTxt(o))}</td><td>${Math.round((o.w / W) * 100)}%</td></tr>`).join("")}</table>${z.on ? "" : '<span class="sh-n">Com o banco de lazer desligado, as saídas de lazer ficam de fora.</span>'}</details>
 <div class="sh-f"><div><span class="sh-pr">${CFG.ROL_COST} 🪙</span>${bal < CFG.ROL_COST ? `<span class="sh-n"> · faltam ${CFG.ROL_COST - bal}</span>` : ""}</div><button class="btn${!rt && !late && bal >= CFG.ROL_COST ? " main" : ""}" data-v3="rol" ${rt || late ? "disabled" : ""}>${rt ? "Já girou hoje" : late ? "Fechada" : "Girar"}</button></div></div>`;

    const a = h.apo,
      P = sf(() => planBuild(0), null),
      can = !a && P && P.remWeek > 0 && wkDay() <= CFG.APO_LAST_DAY,
      cur = a ? Math.round(wkTot(a.wk)) : P ? Math.round(P.doneNow) : 0;
    const aposta = `<div class="sh-c r3"><div class="sh-t"><span class="sh-e">🤝</span><div><b>Aposta em si mesmo</b><small>Épico</small></div></div>
 <p>Aposte Elos que você bate a meta de estudo da semana (do Plano). Bateu até domingo: recebe <b>o dobro</b>. Não bateu: perde o que apostou. A meta fica travada na hora da aposta.</p>
 ${
   a
     ? `<span class="sh-n">Aposta ativa: <b>${a.stake} 🪙</b> · meta ${hh(a.goal)} · feito ${hh(cur)} (${Math.min(100, Math.round((cur / Math.max(1, a.goal)) * 100))}%)</span>`
     : P
       ? `<span class="sh-n">Meta atual: <b>${hh(P.Teff)}</b> · feito ${hh(P.doneNow)} · ${wkDay() > CFG.APO_LAST_DAY ? "apostas só até quarta" : P.remWeek <= 0 ? "meta já cumprida" : "faltam " + hh(P.remWeek)}</span>`
       : '<span class="sh-n">Adicione matérias para ter uma meta semanal.</span>'
 }
 ${
   h.apoH.length
     ? `<span class="sh-n">Histórico: ${h.apoH
         .slice(-5)
         .map((x) => (x.ok ? "✅" : "❌"))
         .join(
           " ",
         )} (${h.apoH.filter((x) => x.ok).length} de ${h.apoH.length})</span>`
     : ""
 }
 <div class="sh-f"><div><label class="sh-n">Aposta (Elos) <input class="v3-in" type="number" id="v3-ap" min="${CFG.APO_MIN}" max="${CFG.APO_MAX}" step="10" value="${Math.min(50, Math.max(CFG.APO_MIN, bal))}" ${can ? "" : "disabled"}></label></div><button class="btn${can ? " main" : ""}" data-v3="apo" ${can ? "" : "disabled"}>${a ? "Aposta ativa" : "Apostar"}</button></div></div>`;

    const f = h.frm,
      moldura = `<div class="sh-c r3"><div class="sh-t"><span class="sh-e">🔥</span><div><b>Moldura de streak</b><small>${f.own ? "Seu" : "Épico"}</small></div></div>
 <p>Borda animada em volta do contador de streak na tela inicial.</p>
 <div class="sh-f"><div><span class="sh-pr">${f.own ? "Comprada" : CFG.FRM_P + " 🪙"}</span>${!f.own && bal < CFG.FRM_P ? `<span class="sh-n"> · faltam ${CFG.FRM_P - bal}</span>` : ""}</div><button class="btn${f.own ? "" : bal >= CFG.FRM_P ? " main" : ""}" data-v3="${f.own ? "frmt" : "frm"}">${f.own ? (f.on ? "Desativar" : "Ativar") : "Comprar"}</button></div></div>`;
    return `<div class="mgs" id="v3-sec"><h2>🎲 Jogos e estilo</h2><div class="sh-g">${roleta}${aposta}${moldura}</div></div>`;
  }

  const _rs = renderShop;
  renderShop = function () {
    const r = _rs.apply(this, arguments);
    try {
      const el = document.getElementById("shp");
      if (!el || curPage !== "loja") return r;
      const old = document.getElementById("v3-sec");
      if (old) old.remove();
      const cat = [...el.querySelectorAll(".mgs")].find((x) => {
        const hh2 = x.querySelector("h2");
        return hh2 && /Cat[aá]logo/.test(hh2.textContent);
      });
      const html = section();
      if (cat) cat.insertAdjacentHTML("beforebegin", html);
      else el.insertAdjacentHTML("beforeend", html);
      /* o campo do mínimo mostra o valor base, sem o acréscimo do dia */
      const t = fmt(now()),
        i = document.getElementById("sk-m");
      if (i && ((H().rb || {})[t] || 0) > 0) {
        i.value = _sm(t);
        const sm =
          i.closest("details") && i.closest("details").querySelector("summary");
        if (sm) sm.textContent += " · roleta: +30 min só hoje";
      }
      /* efeitos ativos */
      const fx = el.querySelector(".sh-fx"),
        h = H(),
        n = Date.now(),
        add = [
          h.mad > n ? "🌅 Madrugador até " + idHM(h.mad) : "",
          h.prv > n ? "📚 Passe de revisão até " + idHM(h.prv) : "",
          h.apo ? "🤝 Aposta de " + h.apo.stake + " Elos ativa" : "",
        ].filter(Boolean);
      if (add.length) {
        const sp = add.map((x) => `<span>${x}</span>`).join("");
        if (fx) fx.insertAdjacentHTML("beforeend", sp);
        else {
          const w = el.querySelector(".sh-w");
          if (w)
            w.parentElement.insertAdjacentHTML(
              "beforeend",
              `<div class="sh-fx">${sp}</div>`,
            );
        }
      }
    } catch (e) {
      console.error("Loja v3:", e);
    }
    return r;
  };

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-v3]");
    if (!b || b.disabled) return;
    const a = b.dataset.v3;
    if (a === "rol") rolSpin();
    else if (a === "apo") apoPlace();
    else if (a === "frm" || a === "frmt") frmClick(a === "frm" ? "buy" : "tog");
  });

  /* ---------- encaixe no render: liquida apostas e aplica a moldura ---------- */
  const _r = render;
  render = function () {
    try {
      apoSettle();
    } catch (e) {
      console.error("Aposta:", e);
    }
    const r = _r.apply(this, arguments);
    try {
      const g = document.getElementById("gst");
      if (g) g.classList.toggle("frm", frmOn());
    } catch (e) {}
    return r;
  };
})();
