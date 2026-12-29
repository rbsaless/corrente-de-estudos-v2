/* ===== Dificuldade por nível =====
   Carregar DEPOIS de faculdade.js e ANTES de lumi.js.
   Nível de dificuldade (S.dif.lv) é SEMPRE igual ao nível atual (sobe e cai junto, sem atraso). O piso novo vale a partir de amanhã
   (histórico por data). Efeitos (por faixa de 5 níveis): mínimo da streak, lazer (sobe com o nível: ×1 até ×2), ociosidade, preços. */
(() => {
  /* Fórmula do mínimo/faixas mora em js/streak-queda.js (CE_QUEDA), fonte
     única compartilhada com a regra de queda de nível e com os testes. */
  const { rep, minF } = window.CE_QUEDA;
  const tt = () => {
    const l = (S.dif && S.dif.lv) || 1;
    return (rep(l) - 1) / 99;
  };
  const MUL = () => {
    const t = tt();
    return { laz: 1 + t, idle: 1 + t, preco: 1 + 1.5 * t };
  };
  window.difMulElos = () =>
    MUL().laz; /* Elos de estudo sobem com o nível (mesmo fator do lazer) */
  const f1 = (x) => x.toFixed(2).replace(/0$/, "").replace(".", ",");

  function floorAt(d) {
    let m = 0;
    if (S.dif && Array.isArray(S.dif.h))
      S.dif.h.forEach((h) => {
        if (h.from <= d) m = minF(h.lv);
      });
    return m;
  }
  function difInit() {
    if (S.dif && Array.isArray(S.dif.h)) return S.dif;
    const t = fmt(now());
    return (S.dif = {
      lv: 1,
      tg: 1,
      ok: t,
      up: t,
      h: [{ from: fmt(addD(now(), 1)), lv: 1 }],
    });
  }
  function difUpdate() {
    const d = difInit(),
      t = fmt(now());
    const cur = Math.max(1, Math.min(100, lvInfo(xpRun().xp).n));
    if (d.lv === cur && d.tg === cur) return;
    d.lv = d.tg = cur;
    const f = fmt(addD(now(), 1));
    d.h = d.h.filter((x) => x.from !== f);
    d.h.push({ from: f, lv: cur });
    if (d.h.length > 300) d.h.splice(0, d.h.length - 300);
    save();
  }

  /* 1) mínimo da streak: nunca abaixo do piso do nível (com histórico por data) */
  const _sm = stkMin;
  stkMin = function (d) {
    return Math.max(_sm.apply(this, arguments), floorAt(d));
  };

  /* 2) lazer ganho */
  const _lg = lzGain;
  lzGain = function () {
    const id = _lg.apply(this, arguments);
    if (id) {
      const e = lzCfg().led.find((x) => x.id === id),
        k = MUL().laz;
      if (e && k !== 1) e.min = Math.round(e.min * k * 100) / 100;
    }
    return id;
  };

  /* 3) ociosidade: escala temporariamente a taxa lr durante o cálculo */
  const withIdle = (fn, rate) =>
    function () {
      const d = idCfg(),
        z = lzCfg(),
        o = d.lr,
        r = z.rate,
        m = MUL();
      d.lr = o * m.idle;
      if (rate) z.rate = r * m.laz;
      try {
        return fn.apply(this, arguments);
      } finally {
        d.lr = o;
        z.rate = r;
      }
    };
  idCharge = withIdle(idCharge);
  idRetro = withIdle(idRetro);
  pdlCalc = withIdle(pdlCalc);
  lpCtx = withIdle(lpCtx, true);

  /* 4) preços da loja (itens grátis continuam grátis) */
  const _si = shInfo;
  shInfo = function () {
    const I = _si.apply(this, arguments);
    if (I.price > 0) I.price = Math.round(I.price * MUL().preco);
    return I;
  };

  /* Redução de mínimo da loja não baixa abaixo do piso */
  document.addEventListener(
    "click",
    (e) => {
      const b = e.target.closest('[data-sp="min"]');
      if (!b) return;
      const v = parseInt((document.getElementById("sk-m") || {}).value),
        f = floorAt(fmt(now()));
      if (v < f) {
        e.stopImmediatePropagation();
        toast(
          "Seu nível exige no mínimo " +
            hh(f) +
            " por dia. Não dá para reduzir abaixo disso.",
        );
      }
    },
    true,
  );

  /* Resumo na tela inicial */
  const _rl = renderLvl;
  renderLvl = function () {
    const r = _rl.apply(this, arguments);
    try {
      const m = document.querySelector("#lvl .lvm");
      if (m && S.dif) {
        const M = MUL(),
          t = fmt(now()),
          n = fmt(addD(now(), 1));
        m.insertAdjacentHTML(
          "beforeend",
          '<div class="lvx">⚙️ Dificuldade nível ' +
            S.dif.lv +
            (S.dif.lv < S.dif.tg ? " (subindo até " + S.dif.tg + ")" : "") +
            " · mínimo " +
            hh(Math.max(stkMin(t), floorAt(n))) +
            "/dia · lazer ×" +
            f1(M.laz) +
            " · ociosidade ×" +
            f1(M.idle) +
            " · preços ×" +
            f1(M.preco) +
            "</div>",
        );
      }
    } catch (e) {}
    return r;
  };

  /* Constância: segunda streak, mínimo FIXO de 15 min/dia (independe do nível, da loja e de folgas) */
  const CST_MIN = 15;
  function cstInfo() {
    const t = fmt(now()),
      ds = new Set();
    S.subjects.forEach((s) =>
      Object.keys(s.days).forEach((k) => {
        if (k <= t) ds.add(k);
      }),
    );
    const ok = (k) => stkTot(k) >= CST_MIN,
      A = [...ds].filter(ok).sort();
    let best = 0,
      run = 0,
      prev = null;
    A.forEach((k) => {
      run = prev && fmt(addD(parse(prev), 1)) === k ? run + 1 : 1;
      prev = k;
      if (run > best) best = run;
    });
    let d = now();
    if (!ok(fmt(d))) d = addD(d, -1);
    let cur = 0;
    while (ok(fmt(d))) {
      cur++;
      d = addD(d, -1);
    }
    return { cur, best: Math.max(best, cur), hoje: Math.round(stkTot(t)) };
  }
  function cstShow() {
    const g = $("#gst"),
      old = $("#cst");
    if (old) old.remove();
    if (!g) return;
    const i = cstInfo(),
      dd = (n) => n + (n === 1 ? " dia" : " dias");
    let e = $("#cst2");
    if (!e) {
      e = document.createElement("div");
      e.id = "cst2";
      g.insertAdjacentElement("afterend", e);
    }
    e.className = "gst" + (i.cur > 0 ? " hot" : "");
    e.innerHTML = `<i>🌱</i><span>${dd(i.cur)} de constância</span><small>recorde: ${dd(i.best)} · ${i.hoje >= CST_MIN ? "hoje ✓" : "hoje " + i.hoje + "/" + CST_MIN + " min"}</small>`;
  }
  const _ic = idChip;
  idChip = function () {
    const r = _ic.apply(this, arguments);
    try {
      cstShow();
    } catch (e) {
      console.error("Constância:", e);
    }
    return r;
  };

  /* ===== Streak com queda de nível (2026-12-28) =====
     Fechamento do dia: abaixo do mínimo do nível, mas com pelo menos
     60 min planejados, a streak conta (+3 Elos no fechamento normal) e o
     nível cai de verdade para o topo da faixa estudada, com 0 XP dentro
     dele, a partir do dia seguinte. Só vale para dias a partir da
     ativação fixa (CE_QUEDA.DN_SINCE = dia da aprovação da regra);
     dias anteriores nunca são recalculados. Idempotente: a queda de cada
     dia fica registrada em S.stk.dn[dia] e o ajuste de XP leva a marca
     dn=dia, então fechar de novo (reabrir, outro aparelho) é no-op.
     Congelamento/Day Off protegem sem contar e sem queda.

     Correção 2026-12-29: a ativação era "primeira abertura desta versão"
     e o registro (S.stk.dnOn) podia ficar só-local e ser apagado por um
     pull da sincronização; o dia 28/12 (137 min, mínimo 155) fechou pela
     regra antiga e a streak zerou. Agora a ativação é fixa, o dia 28 é
     reparado uma única vez mesmo já fechado, e applyState funde dn/dnOn
     em vez de descartar (js/v2-ui.js). Se um conflito real aparecer e a
     versão do banco for escolhida, só o registro do reparo sobrevive à
     fusão e dnCompleteRepair reaplica ajuste/dificuldade/+3 Elos uma
     única vez (a trava é o ajuste com marca dn). */
  const DN_SINCE = window.CE_QUEDA.DN_SINCE;
  const REPAIR_DAY = window.CE_QUEDA.REPAIR_DAY;
  function dnEnsureOn() {
    const k = stkCfg();
    if (!k.dn || typeof k.dn !== "object") k.dn = {};
    if (!k.dnOn || k.dnOn > DN_SINCE) {
      k.dnOn = DN_SINCE;
      save();
    }
    return k;
  }
  /* XP total como estava no fim do dia d (mesma conta do xpRun, até d). */
  function xpAt(d) {
    if (!S.xpStart) xpRun(); /* inicializa S.xpStart como o app já faz */
    const start = S.xpStart;
    let min = 0;
    S.subjects.forEach((s) =>
      Object.keys(s.days).forEach((k) => {
        if (k >= start && k <= d) min += plOf(s, k);
      }),
    );
    return Math.max(
      0,
      Math.floor(
        (min * 100) / 60 + xbSum(start, d) + chAdj(start, d, 1) + chAdj(start, d, -1),
      ),
    );
  }
  /* Aplica a queda de um dia já decidido como count-drop: registro em
     S.stk.dn, ajuste de XP datado do dia seguinte e dificuldade no nível
     novo a partir do dia seguinte. No reparo, o registro leva
     repair:true e o ajuste é gravado mesmo se for 0 (é a trava que
     impede completar/pagar os +3 Elos duas vezes). */
  function dnApplyDrop(k, d, cur, dest, tot, repair) {
    const target = window.CE_QUEDA.xpForLevelStart(dest, XPC),
      adj = target - xpAt(d),
      next = fmt(addD(parse(d), 1));
    k.dn[d] = { from: cur, to: dest, tot: Math.round(tot), min: stkMin(d) };
    if (repair) k.dn[d].repair = true;
    if ((adj !== 0 || repair) && !chCfg().adj.some((x) => x.dn === d))
      chCfg().adj.push({ d: next, v: adj, dn: d });
    /* Dificuldade acompanha o novo nível a partir do dia seguinte. */
    const dif = difInit();
    dif.lv = dif.tg = dest;
    /* Remove registros futuros (ex.: piso de amanhã gravado antes do
       fechamento com o nível antigo): vale o nível novo daqui em diante. */
    dif.h = dif.h.filter((x) => x.from < next);
    dif.h.push({ from: next, lv: dest });
    dif.h.sort((a, b) => (a.from < b.from ? -1 : 1));
    toast(
      "📉 " +
        br(d) +
        ": " +
        Math.round(tot) +
        " min mantiveram a streak, mas o nível caiu de " +
        cur +
        " para " +
        dest +
        " (0 XP no nível).",
    );
  }
  /* Reparo único do dia da aprovação (2026-12-28), mesmo se ele já foi
     fechado pela regra antiga (k.last >= dia): só se ainda não há
     registro nem ajuste dele, o dia não foi protegido e o estudo ficou
     entre 60 min e o mínimo. O fechamento antigo não pagou os +3 Elos
     (o dia não contou), então o reparo paga — uma única vez, porque a
     criação de dn[dia] é a trava. Nenhum outro dia é tocado. */
  function dnRepair(k, off, fz) {
    const d = REPAIR_DAY;
    if (fmt(now()) <= d) return false; /* dia ainda não fechou */
    if (k.dn[d]) return false;
    if (chCfg().adj.some((x) => x.dn === d)) return false;
    const tot = stkTot(d),
      cur = lvInfo(xpAt(d)).n,
      plan = window.CE_QUEDA.planDay({
        tot,
        min: stkMin(d),
        cur,
        prot: off.has(d) || fz.has(d),
        already: false,
        active: true,
      });
    if (plan.action !== "count-drop") return false;
    dnApplyDrop(k, d, cur, plan.dest, tot, true);
    /* +3 Elos só aqui se o dia já tinha fechado (o fechamento antigo
       não pagou). Se ainda vai fechar no laço normal, quem paga é o
       fechamento base — nunca os dois. */
    if (k.last && k.last >= d) elosAdd(3);
    return true;
  }
  /* Completa um reparo cujo registro sobreviveu à fusão da sincronização
     mas cujo ajuste de XP não veio junto (conflito resolvido para a
     versão do banco): reaplica ajuste, dificuldade e os +3 Elos uma
     única vez. Se o ajuste já existe, é no-op e nada duplica. */
  function dnCompleteRepair(k) {
    if (!window.CE_QUEDA.repairCompletionNeeded(k.dn, chCfg().adj))
      return false;
    const d = REPAIR_DAY,
      rec = k.dn[d];
    dnApplyDrop(k, d, rec.from, rec.to, rec.tot, true);
    if (k.last && k.last >= d) elosAdd(3);
    return true;
  }
  function dnProcess() {
    const k = dnEnsureOn(),
      y = fmt(addD(now(), -1)),
      off = new Set(chCfg().off),
      fz = new Set(k.fz);
    let changed = false;
    if (dnRepair(k, off, fz)) changed = true;
    else if (dnCompleteRepair(k)) changed = true;
    if (k.last && k.last < y) {
      for (
        let d = fmt(addD(parse(k.last), 1));
        d <= y;
        d = fmt(addD(parse(d), 1))
      ) {
        const tot = stkTot(d),
          cur = lvInfo(xpAt(d)).n,
          plan = window.CE_QUEDA.planDay({
            tot,
            min: stkMin(d),
            cur,
            prot: off.has(d) || fz.has(d),
            already: !!k.dn[d],
            active: d >= k.dnOn,
          });
        if (plan.action !== "count-drop") continue;
        dnApplyDrop(k, d, cur, plan.dest, tot, false);
        changed = true;
      }
    }
    /* Persistir já: o reparo/queda marca dirty pelo save() e sincroniza
       como mudança normal deste aparelho (sem conflito falso quando o
       banco está na mesma base). */
    if (changed) save();
    return changed;
  }
  const _ssDn = stkSettle;
  stkSettle = function () {
    try {
      dnProcess();
    } catch (e) {
      /* Erro na queda não pode fechar o dia: se o fechamento base
         avançasse k.last, a queda se perderia para sempre. Tenta de
         novo na próxima renderização. */
      console.error("Queda de nível:", e);
      return;
    }
    return _ssDn.apply(this, arguments);
  };

  const _r = render;
  render = function () {
    try {
      dnEnsureOn();
      difUpdate();
    } catch (e) {
      console.error("Dificuldade:", e);
    }
    return _r.apply(this, arguments);
  };
  window.__dif = { minF, rep, floorAt, MUL, difUpdate, cstInfo, dnProcess, xpAt };
})();
