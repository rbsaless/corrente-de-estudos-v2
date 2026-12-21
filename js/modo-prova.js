/* ===== Modo Prova (deadlines) =====
   Carregar DEPOIS de bonus-extras.js e ANTES de fantasma-risco.js.
   Estado em S.mp (entra no backup/importação junto com o resto de S):
     S.mp = { modes:[modo...], hist:[relatórios], pend:id|null }
   Fases (n = dias até a prova):
     preparação n 14..8 · obrigatória n 7..1 · dia da prova n 0
   Não reescreve nada: "embrulha" funções existentes (stkMin, stkSettle, idCharge, tStart, shBuy, render),
   no mesmo padrão de nivel-dificuldade.js. */
(() => {
  "use strict";
  const CFG = {
    PREP_FROM: 14, // a configuração aparece com a prova a 14 dias ou menos
    FINAL_FROM: 7, // últimos 7 dias: estudo obrigatório
    PCT_MIN: 80, // % mínimo de foco (não dá para descer disso)
    FLOOR_PREP: 60, // piso diário da matéria da prova na preparação (min) — não dá para baixar
    FLOOR_FINAL: 90, // piso diário da matéria da prova nos 7 dias finais (min)
    DAY_CAP: 720, // teto de estudo planejado por dia (12h)
    IDLE_X: 2, // desvio de foco cobra ociosidade ×2
    UP: 1.5, // após falhar, o mínimo do dia seguinte sobe 50%
    CAP: 120, // teto de lazer perdido por ociosidade em dia cumprido
    BRK_PLUS: 10, // minutos extras de pausa ao focar na prova
    AUTO_AT: 3, // sem configurar até n<=3: ativa sozinho (só a matéria da prova)
    XP_LOSS: 150,
    EL_LOSS: 50,
    EL_ZERO: 25,
    EMG_EL: 150,
    EMG_XP: 200,
    EMG_DEBT: 120,
  };
  const PROT = ["frz", "dof", "pas", "pdv", "pdl", "pmg", "min"]; // itens de proteção (bloqueados na fase obrigatória)
  const LOCK_PAGES = ["ligas", "loja", "lost", "awards"];
  const MS = [
    [3, 30],
    [5, 60],
    [7, 100],
  ]; // marcos de sequência: [dias, Elos]

  /* ---------- estado ---------- */
  const st = () => {
    const m = (S.mp = S.mp && typeof S.mp === "object" ? S.mp : {});
    m.modes = Array.isArray(m.modes) ? m.modes : [];
    m.hist = Array.isArray(m.hist) ? m.hist : [];
    m.pend = m.pend || null;
    m.modes.forEach((x) => {
      x.base = x.base || {};
      x.snap = x.snap || {};
    });
    return m;
  };
  const TD = () => fmt(now());
  const nOf = (m, d) => diff(d, m.date);
  const sub = (id) => S.subjects.find((x) => x.id === id);
  const phaseOf = (m, d) => {
    const n = nOf(m, d);
    return n > CFG.FINAL_FROM ? "prep" : n >= 1 ? "final" : n === 0 ? "rest" : "done";
  };
  const enabled = () => !st().off; // interruptor em Configurações
  const liveModes = () => (enabled() ? st().modes.filter((m) => !m.closed) : []);
  /* modos ativos num dia (inclui encerrados: o passado não pode mudar) */
  const modesAt = (d) => (enabled() ? st().modes.filter((m) => m.start <= d && m.date >= d) : []);
  const primaryAt = (d, onlyLive) => {
    const L = modesAt(d).filter((m) => !onlyLive || !m.closed);
    L.sort((a, b) => nOf(a, d) - nOf(b, d) || (a.start < b.start ? -1 : 1));
    return L[0] || null;
  };
  const focusAt = (d) => {
    const s = new Set();
    modesAt(d).forEach((m) => m.focus.forEach((x) => s.add(x)));
    return s;
  };
  /* ---------- metas por matéria (fonte única: tempo/semana do Plano semanal = s.pmin) ---------- */
  const FLOOR = (ph) => (ph === "prep" ? CFG.FLOOR_PREP : CFG.FLOOR_FINAL);
  const wdOf = (d) => (parse(d).getDay() + 6) % 7;
  const wkMin = (s) => (s && s.pmin > 0 && s.pmin === s.pmax ? s.pmin : 0);
  const pdOf = (s) => (s.pdays && s.pdays.length ? s.pdays : [0, 1, 2, 3, 4, 5, 6]);
  const r5 = (v) => Math.round(v / 5) * 5;
  /* meta do dia (min) da matéria sid no modo m. Matéria da prova: todo dia, nunca abaixo do piso. */
  function goalOf(m, sid, d) {
    const s = sub(sid),
      ph = phaseOf(m, d);
    if (!s || ph === "rest" || ph === "done") return 0;
    const W = wkMin(s);
    if (sid === m.sid) {
      const g = Math.max(FLOOR(ph), r5(W / 7));
      return ph === "final" && m.up && d === TD() ? r5(g * CFG.UP) : g;
    }
    const pd = pdOf(s);
    return W && pd.includes(wdOf(d)) ? r5(W / pd.length) : 0;
  }
  const examGoal = (m, d) => goalOf(m, m.sid, d);
  /* meta da prova "congelada" no dia: só pode subir durante o dia, então o fechamento usa o valor do próprio dia */
  const needAt = (m, d) => {
    const sn = (m.snap && m.snap[d]) || 0;
    return d >= TD() ? Math.max(sn, examGoal(m, d)) : sn || examGoal(m, d);
  };
  /* piso semanal de uma matéria de foco em modo vivo (só aumenta): null se não é foco */
  function weeklyFloor(sid) {
    const d = TD();
    let any = false,
      f = 0;
    liveModes().forEach((m) => {
      if (m.start > d || m.date < d || !m.focus.includes(sid)) return;
      any = true;
      const ph = phaseOf(m, d) === "prep" ? "prep" : "final";
      f = Math.max(f, (m.base && m.base[sid]) || 0, sid === m.sid ? FLOOR(ph) * 7 : 0);
    });
    return any ? f : null;
  }
  const liveNow = () => {
    const d = TD();
    return liveModes().filter((m) => m.start <= d && m.date >= d);
  };
  function sums(m, d) {
    const F = focusAt(d),
      es = sub(m.sid);
    let tot = 0,
      foc = 0;
    S.subjects.forEach((s) => {
      const v = plOf(s, d);
      tot += v;
      if (F.has(s.id)) foc += v;
    });
    return { tot, foc, ex: es ? plOf(es, d) : 0 };
  }
  /* situação de hoje em tempo real */
  function today(m) {
    const d = TD(),
      ph = phaseOf(m, d),
      u = sums(m, d),
      p = m.pct / 100,
      rec = (m.days && m.days[d]) || {};
    const need = needAt(m, d),
      exNeed = need;
    const pctOk = u.tot <= 0 || u.foc >= p * u.tot - 0.5;
    const met = ph === "rest" || !!rec.exc || (u.ex >= need && pctOk);
    return {
      ph,
      n: nOf(m, d),
      need,
      exNeed,
      met,
      pctOk,
      exc: !!rec.exc,
      tot: u.tot,
      foc: u.foc,
      ex: u.ex,
      pct: u.tot > 0 ? u.foc / u.tot : 0,
    };
  }
  /* restrições em vigor agora (só a prova mais próxima manda) */
  function restr() {
    const d = TD(),
      m = primaryAt(d, true);
    if (!m) return { on: false };
    const t = today(m),
      fin = t.ph === "final";
    const tier = fin && !t.met ? Math.min(3, m.miss || 0) : 0;
    return {
      on: true,
      m,
      t,
      fin,
      tier,
      lockShop: fin && tier >= 1,
      protBlock: fin,
      lockLazer: fin && tier >= 2,
      lockTimer: fin && tier >= 3,
      lockdown: fin && t.n <= 3 && tier >= 1,
      noLoan: fin,
      noMinCut: t.ph !== "rest",
    };
  }
  const inWindow = (d) => modesAt(d).length > 0;

  /* ---------- penalidades e prêmios (usam as primitivas do app) ---------- */
  let bypass = false;
  function pIdle(min) {
    if (!(min > 0) || typeof idCharge !== "function") return;
    const n = Date.now();
    bypass = true;
    try {
      idCharge(n - min * 6e4, n);
    } catch (e) {
      console.error("Modo Prova (ociosidade):", e);
    } finally {
      bypass = false;
    }
  }
  const pEl = (n) => {
    if (n > 0) elCfg().s += n;
  };
  function pXp(x) {
    x = Math.min(x, Math.max(0, xpRun().xp));
    if (x > 0) chCfg().adj.push({ d: TD(), v: -Math.round(x), mp: 1 });
    return Math.round(x) || 0;
  }
  const pDebt = (min, note) => {
    if (min > 0)
      lzCfg().led.push({
        id: lzId(),
        t: Date.now(),
        type: "pun",
        min: 0,
        owe: Math.round(min),
        note,
        mp: 1,
      });
  };
  /* sem nenhum Modo Prova em andamento: a dívida de estudo criada por ele é perdoada (inclui as antigas) */
  function forgiveDebt() {
    if (st().modes.some((m) => !m.closed)) return false;
    const z = lzCfg(),
      L = z.led.filter((x) => x.type === "pun" && (x.owe || 0) > 0 && !x.fg && (x.mp || String(x.note || "").startsWith("Modo Prova ·")));
    if (!L.length) return false;
    const E = L.reduce((a, x) => a + x.owe, 0),
      f = Math.min(E, lzDebt());
    L.forEach((x) => (x.fg = 1));
    if (f > 0) z.led.push({ id: lzId(), t: Date.now(), type: "pay", min: 0, owe: 0, st: f, note: "Modo Prova encerrado: dívida zerada" });
    return true;
  }
  function pCast(days) {
    const c = chCfg(),
      n = fmt(addD(now(), days));
    c.cast = c.cast && c.cast > n ? c.cast : n;
  }
  /* devolve a ociosidade já cobrada em d (dia perfeito) */
  function refundIdle(d) {
    const z = lzCfg(),
      c = chCfg();
    let lz = 0,
      xp = 0;
    z.led.forEach((x) => {
      if (x.type === "idle" && x.agg && x.d === d && x.min < 0) lz += -x.min;
    });
    c.adj.forEach((x) => {
      if (x.idle && x.d === d && x.v < 0) xp += -x.v;
    });
    if (lz > 0)
      z.led.push({
        id: lzId(),
        t: Date.now(),
        type: "chal",
        min: Math.round(lz * 100) / 100,
        note: "Modo Prova · dia perfeito: ociosidade de " + br(d) + " devolvida",
      });
    if (xp > 0) c.adj.push({ d: TD(), v: Math.round(xp), mp: 1 });
    return { lz, xp };
  }

  /* ---------- fechamento de dia (ponto de fechamento que o app não tinha) ---------- */
  function evalDay(m, d, out) {
    const rec = (m.days[d] = m.days[d] || {}),
      ph = phaseOf(m, d),
      u = sums(m, d),
      p = m.pct / 100;
    const prim = primaryAt(d);
    rec.ph = ph;
    rec.tot = Math.round(u.tot);
    rec.foc = Math.round(u.foc);
    rec.exm = Math.round(u.ex);
    rec.pen = { idle: 0, el: 0, xp: 0, debt: 0 };
    if (ph === "rest") {
      rec.st = "rest";
      return;
    }
    if (!prim || prim.id !== m.id) {
      rec.st = "queued"; // outra prova mais próxima mandava neste dia
      return;
    }
    if (rec.exc) {
      rec.st = "excused";
      return;
    }
    const need = needAt(m, d);
    rec.mn = need;
    const excess = Math.max(0, p * u.tot - u.foc);
    const dev = excess >= 1;
    const minOk = u.ex >= need;
    const met = minOk && !dev;
    rec.dev = Math.round(excess);

    /* desvio de foco: ociosidade ×2 sobre o excesso + Elos pela metade */
    if (dev) {
      pIdle(excess * CFG.IDLE_X);
      const el = Math.round((excess / 10) * 0.5);
      pEl(el);
      rec.pen.idle = Math.round(excess * CFG.IDLE_X);
      rec.pen.el += el;
    }
    if (ph === "prep" && u.ex <= 0) {
      pEl(CFG.EL_ZERO);
      pCast(3);
      rec.pen.el += CFG.EL_ZERO;
      rec.cast = 1;
    }
    if (ph === "final" && !minOk) { /* dívida = exatamente o que faltou */
      const falta = Math.max(0, need - u.ex);
      const debt = Math.round(falta);
      pDebt(debt, "Modo Prova · faltou estudo da prova em " + br(d));
      const xp = pXp(CFG.XP_LOSS);
      pEl(CFG.EL_LOSS);
      rec.pen.debt = debt;
      rec.pen.xp = xp;
      rec.pen.el += CFG.EL_LOSS;
    }

    if (met) {
      rec.st = "ok";
      m.miss = 0;
      m.up = false;
      if (ph === "final") {
        m.cs = (m.cs || 0) + 1;
        m.okF = (m.okF || 0) + 1;
        m.ms = m.ms || [];
        MS.forEach(([k, el]) => {
          if (m.cs === k && !m.ms.includes(k)) {
            m.ms.push(k);
            elosAdd(el);
            out.push("🏅 " + k + " dias seguidos cumpridos: +" + el + " Elos.");
          }
        });
      }
      /* dia perfeito: ≥90% de foco + média ≥ 4,5★ nas sessões de foco */
      const F = focusAt(d),
        L = (S.log || []).filter((x) => x.d === d && F.has(x.sid) && x.f > 0);
      const wm = L.reduce((a, x) => a + (x.m || 1), 0),
        av = wm ? L.reduce((a, x) => a + x.f * (x.m || 1), 0) / wm : 0;
      if (u.tot > 0 && u.foc >= 0.9 * u.tot && av >= 4.5) {
        rec.st = "perfect";
        const r = refundIdle(d);
        const xb = Math.round((u.tot / 60) * 100 * 0.25);
        if (xb > 0) chCfg().adj.push({ d: TD(), v: xb, mp: 1 });
        elosAdd(20);
        rec.bonus = { lz: Math.round(r.lz), xp: Math.round(r.xp) + xb, el: 20 };
        out.push("🌟 Dia perfeito em " + br(d) + ": ociosidade devolvida, +20 Elos e XP extra.");
      }
    } else {
      rec.st = "miss";
      if (ph === "final") {
        m.miss = (m.miss || 0) + 1;
        m.cs = 0;
        m.up = true;
      }
      out.push(
        "⚠️ Modo Prova · " +
          br(d) +
          ": " +
          (minOk ? "foco abaixo de " + m.pct + "%" : "estudo da prova insuficiente") +
          (rec.pen.xp ? " (−" + rec.pen.xp + " XP)" : "") +
          ".",
      );
    }
  }
  function report(m) {
    const R = {
      id: m.id,
      name: m.name,
      date: m.date,
      pct: m.pct,
      ok: 0,
      perfect: 0,
      miss: 0,
      exc: 0,
      foc: 0,
      tot: 0,
      xp: 0,
      el: 0,
      debt: 0,
      dayoff: false,
    };
    Object.keys(m.days).forEach((d) => {
      const r = m.days[d];
      if (r.st === "ok") R.ok++;
      else if (r.st === "perfect") {
        R.ok++;
        R.perfect++;
      } else if (r.st === "miss") R.miss++;
      else if (r.st === "excused") R.exc++;
      if (["ok", "perfect", "miss"].includes(r.st)) {
        R.foc += r.foc || 0;
        R.tot += r.tot || 0;
      }
      if (r.pen) {
        R.xp += r.pen.xp || 0;
        R.el += r.pen.el || 0;
        R.debt += r.pen.debt || 0;
      }
    });
    R.avg = R.tot > 0 ? Math.round((R.foc / R.tot) * 100) : 0;
    return R;
  }
  function closeMode(m) {
    if (m.closed) return;
    m.closed = true;
    if (m.pd0 && m.pd0[m.sid] && sub(m.sid)) sub(m.sid).pdays = m.pd0[m.sid];
    const R = report(m),
      c = chCfg();
    if ((m.okF || 0) >= 5 && c.dayoff < 1) {
      c.dayoff = 1;
      R.dayoff = true;
    }
    m.rep = R;
    const H = st();
    H.hist.push(R);
    if (H.hist.length > 40) H.hist.splice(0, H.hist.length - 40);
    H.pend = m.id;
  }
  /* prova apagada (ou matéria apagada) => o Modo Prova dela some */
  function purgeDeleted() {
    const H = st();
    let ch = false;
    H.modes = H.modes.filter((m) => {
      if (m.closed) return true;
      const s = sub(m.sid),
        ok = s && (s.topics || []).some((x) => x.exam && m.key === s.id + ":" + x.id);
      if (ok) return true;
      if (s && m.pd0 && m.pd0[m.sid]) s.pdays = m.pd0[m.sid];
      if (H.pend === m.id) H.pend = null;
      ch = true;
      return false;
    });
    return ch;
  }
  function mpSettle() {
    const H = st();
    if (!H.modes.length) return;
    const y = fmt(addD(now(), -1)),
      out = [];
    let ch = false;
    liveModes().forEach((m) => {
      m.days = m.days || {};
      let d = m.last ? fmt(addD(parse(m.last), 1)) : m.start;
      for (; d <= y && d <= m.date; d = fmt(addD(parse(d), 1))) {
        evalDay(m, d, out);
        m.last = d;
        ch = true;
      }
      if (TD() > m.date) {
        closeMode(m);
        ch = true;
      }
    });
    if (ch) {
      save();
      if (out.length) toast(out.slice(0, 2).join("  "));
    }
  }

  /* ---------- criação / saída de emergência ---------- */
  function createMode(ex, focus, pct, hrs, auto) {
    const H = st(),
      c = chCfg(),
      t = TD();
    const m = {
      id: lzId(),
      key: ex.s.id + ":" + ex.x.id,
      sid: ex.s.id,
      tid: ex.x.id,
      name: ex.s.name + " · " + ex.x.name,
      date: ex.x.date,
      focus: focus.slice(0, 3),
      pct: Math.max(CFG.PCT_MIN, Math.min(100, Math.round(pct) || CFG.PCT_MIN)),
      base: {},
      snap: {},
      pd0: {},
      start: t,
      last: null,
      days: {},
      miss: 0,
      cs: 0,
      okF: 0,
      up: false,
      ms: [],
      closed: false,
      emerg: null,
      auto: !!auto,
    };
    H.modes.push(m);
    /* horas semanais por matéria = campo "Tempo/semana" do Plano semanal (s.pmin). Piso na matéria da prova. */
    const fl = FLOOR(phaseOf(m, t) === "prep" ? "prep" : "final") * 7;
    m.focus.forEach((id) => {
      const x = sub(id);
      if (!x) return;
      let W = Math.round((hrs && hrs[id]) || 0);
      if (id === m.sid) W = Math.max(W, fl, wkMin(x));
      else W = Math.max(0, W);
      if (W > 0) {
        x.pmin = W;
        x.pmax = W;
        m.base[id] = W;
      }
    });
    /* matéria da prova estudada todo dia: libera os dias do plano (restaurados ao fim) */
    const ex0 = sub(m.sid);
    if (ex0) {
      m.pd0[m.sid] = (ex0.pdays || []).slice();
      ex0.pdays = [];
    }
    /* o plano passa a listar as matérias de foco (e some com as outras via mpHide) */
    Object.keys(S.planSel || {}).forEach((k) => {
      const L = S.planSel[k];
      if (Array.isArray(L)) m.focus.forEach((id) => !L.includes(id) && L.push(id));
    });
    /* Day Off agendado dentro da janela é cancelado (e devolvido) */
    const before = c.off.length;
    c.off = c.off.filter((d) => d < t || d > m.date);
    if (c.off.length < before) c.dayoff = Math.min(1, c.dayoff + (before - c.off.length));
    save();
    return m;
  }
  function emergency(id) {
    const m = st().modes.find((x) => x.id === id),
      d = TD();
    if (!m || m.closed) return;
    if (m.emerg) return toast("A saída de emergência desta prova já foi usada.");
    const ph = phaseOf(m, d);
    if (ph === "rest" || ph === "done")
      return toast("Não faz sentido usar no dia da prova.");
    if (
      !confirm(
        "🆘 Saída de emergência (1× por prova)\n\nPerdoa o dia de hoje no Modo Prova (sem punições e sem restrições).\nCusto: −" +
          CFG.EMG_EL +
          " Elos, −" +
          CFG.EMG_XP +
          " XP e " +
          hh(CFG.EMG_DEBT) +
          " de dívida de estudo.\nA streak NÃO é protegida.\n\nUsar agora?",
      )
    )
      return;
    m.emerg = d;
    (m.days[d] = m.days[d] || {}).exc = true;
    pEl(CFG.EMG_EL);
    pXp(CFG.EMG_XP);
    pDebt(CFG.EMG_DEBT, "Modo Prova · saída de emergência " + br(d));
    save();
    render();
    toast("🆘 Saída de emergência usada para hoje.");
  }

  /* ---------- sincronia com o Plano semanal ---------- */
  /* trava no plano a meta de cada dia (matéria da prova todo dia; demais nos dias marcados). Idempotente. */
  function syncLocks() {
    const L = liveNow();
    if (!L.length) return false;
    const t = TD();
    let ch = false;
    L.forEach((m) => {
      /* piso semanal da prova sobe sozinho quando a fase muda (60 → 90 min/dia) */
      const ex = sub(m.sid),
        fl = FLOOR(phaseOf(m, t) === "prep" ? "prep" : "final") * 7;
      if (ex && wkMin(ex) < fl) {
        ex.pmin = fl;
        ex.pmax = fl;
        m.base[m.sid] = Math.max(m.base[m.sid] || 0, fl);
        ch = true;
      }
      m.focus.forEach((id) => {
        for (let i = 0; i < 21; i++) {
          const d = fmt(addD(now(), i));
          if (d > m.date) break;
          const g = goalOf(m, id, d);
          if (!(g > 0)) continue;
          const cur = S.planLock && S.planLock[d] && S.planLock[d][id];
          if (!(cur >= g)) {
            S.planLock = S.planLock || {};
            (S.planLock[d] = S.planLock[d] || {})[id] = Math.min(720, g);
            ch = true;
          }
        }
      });
    });
    return ch;
  }
  function snapToday() {
    let ch = false;
    const t = TD();
    liveNow().forEach((m) => {
      const g = examGoal(m, t);
      if (g > 0 && !((m.snap[t] || 0) >= g)) {
        m.snap[t] = g;
        ch = true;
      }
      Object.keys(m.snap)
        .sort()
        .slice(0, -30)
        .forEach((k) => delete m.snap[k]);
    });
    return ch;
  }
  /* o plano esconde as matérias fora do foco enquanto houver Modo Prova vivo nos dias da semana */
  window.mpHide = (x, off) => {
    const mon = addD(monday(now()), 7 * (off || 0)),
      t = TD();
    let any = false,
      keep = false;
    liveModes().forEach((m) => {
      for (let i = 0; i < 7; i++) {
        const d = fmt(addD(mon, i));
        if (d < t || d < m.start || d > m.date) continue;
        any = true;
        if (m.focus.includes(x.id)) keep = true;
      }
    });
    return any && !keep;
  };

  /* ---------- ganchos nas funções do app ---------- */
  /* 1) streak: o dia só conta se o MÍNIMO for batido nas matérias de foco.
        Truque: mínimo exigido = mínimo normal + minutos fora do foco (total ≥ mín + fora ⇔ foco ≥ mín). */
  const _sm = stkMin;
  stkMin = function (d) {
    const base = _sm.apply(this, arguments);
    try {
      const m = primaryAt(d);
      if (!m) return base;
      const n = nOf(m, d);
      if (n < 1) return base;
      const rec = m.days && m.days[d];
      if (rec && (rec.exc || rec.st === "excused")) return base;
      const F = focusAt(d);
      let off = 0;
      S.subjects.forEach((s) => {
        if (!F.has(s.id)) off += plOf(s, d);
      });
      let need = base;
      if (n <= CFG.FINAL_FROM)
        need = Math.max(base, needAt(m, d));
      return need + off;
    } catch (e) {
      return base;
    }
  };

  /* 2) fechamento de dia + Congelamento inutilizável nos dias da fase obrigatória */
  const _ss = stkSettle;
  stkSettle = function () {
    try {
      mpSettle();
    } catch (e) {
      console.error("Modo Prova:", e);
    }
    const k = stkCfg();
    let block = false;
    try {
      const y = fmt(addD(now(), -1));
      if (k.last && st().modes.length)
        for (
          let d = fmt(addD(parse(k.last), 1)), i = 0;
          d <= y && i < 40;
          d = fmt(addD(parse(d), 1)), i++
        )
          if (st().modes.some((m) => m.start <= d && nOf(m, d) >= 1 && nOf(m, d) <= CFG.FINAL_FROM)) {
            block = true;
            break;
          }
    } catch (e) {}
    if (!block) return _ss.apply(this, arguments);
    const tok = k.tok;
    k.tok = 0;
    try {
      return _ss.apply(this, arguments);
    } finally {
      k.tok = tok;
    }
  };

  /* 3) ociosidade: mais leve para quem cumpre, pausada na véspera/dia da prova, com teto diário */
  const _ic = idCharge;
  idCharge = function () {
    if (bypass) return _ic.apply(this, arguments);
    let f = 1,
      cap = false;
    try {
      const m = primaryAt(TD(), true);
      if (m) {
        const t = today(m);
        if (t.ph === "rest" || t.n <= 1) f = 0;
        else if (t.met) {
          f = 0.5;
          cap = true;
        }
      }
    } catch (e) {}
    if (f === 1) return _ic.apply(this, arguments);
    const d = idCfg(),
      o = { lr: d.lr, xr: d.xr };
    if (cap) {
      const t = TD();
      const used = lzCfg().led.reduce(
        (a, x) => (x.type === "idle" && x.agg && x.d === t && x.min < 0 ? a - x.min : a),
        0,
      );
      if (used >= CFG.CAP) return;
    }
    d.lr = o.lr * f;
    d.xr = o.xr * f;
    try {
      return _ic.apply(this, arguments);
    } finally {
      d.lr = o.lr;
      d.xr = o.xr;
    }
  };

  /* 4) cronômetro travado nas matérias de foco (3+ dias faltando) */
  const _ts = tStart;
  tStart = function (sid) {
    try {
      const R = restr();
      if (R.lockTimer && !focusAt(TD()).has(sid)) {
        toast(
          "🔒 Modo Prova: cronômetro travado. Estude as matérias de foco para destravar.",
        );
        return;
      }
    } catch (e) {}
    return _ts.apply(this, arguments);
  };

  /* 5) loja */
  const blockBuy = (id) => {
    const R = restr();
    if (!R.on) return "";
    if (R.lockShop)
      return "🔒 Modo Prova: Loja bloqueada até você cumprir o estudo de hoje.";
    if (R.protBlock && PROT.includes(id))
      return "🔒 Modo Prova: itens de proteção não podem ser usados na fase obrigatória.";
    return "";
  };
  const _sb = shBuy;
  shBuy = function (id) {
    const m = blockBuy(id);
    if (m) return toast(m);
    return _sb.apply(this, arguments);
  };
  const stop = (e, msg) => {
    e.stopImmediatePropagation();
    e.preventDefault();
    toast(msg);
  };
  document.addEventListener(
    "click",
    (e) => {
      const t = e.target;
      if (!t || !t.closest) return;
      let R;
      try {
        R = restr();
      } catch (x) {
        return;
      }
      if (!R.on) return;
      let b;
      if ((b = t.closest('[data-sp="buy"]'))) {
        const m = blockBuy(b.dataset.i);
        if (m) return stop(e, m);
      } else if (t.closest('[data-sp="min"]')) {
        if (R.noMinCut)
          return stop(e, "🔒 Modo Prova: não dá para reduzir o mínimo da streak agora.");
      } else if (t.closest('[data-sp="tk"]')) {
        if (R.lockLazer)
          return stop(e, "🔒 Modo Prova: lazer bloqueado até você cumprir o estudo de hoje.");
      } else if (t.closest('[data-v3]')) {
        if (R.lockShop)
          return stop(e, "🔒 Modo Prova: Loja bloqueada até você cumprir o estudo de hoje.");
      } else if ((b = t.closest("[data-lz]"))) {
        if (b.dataset.lz === "use" && R.lockLazer)
          return stop(e, "🔒 Modo Prova: descanso bloqueado até você cumprir o estudo de hoje.");
        if (b.dataset.lz === "loan" && R.noLoan)
          return stop(e, "🔒 Modo Prova: empréstimo de lazer indisponível na fase obrigatória.");
      } else if (false) {
      } else if (t.closest('[data-ch="dayoff"]')) {
        const dd = (document.getElementById("do-date") || {}).value || TD();
        if (inWindow(dd) || liveModes().some((m) => dd <= m.date))
          return stop(e, "🔒 Modo Prova: Day Off só depois da prova.");
      } else if ((b = t.closest('[data-a="nav"]'))) {
        if (R.lockdown && LOCK_PAGES.includes(b.dataset.p))
          return stop(e, "🔒 Modo Lockdown: cumpra o estudo de hoje para reabrir esta aba.");
      }
    },
    true,
  );
  window.addEventListener("hashchange", () => {
    try {
      const R = restr();
      if (R.lockdown && LOCK_PAGES.includes(decodeURIComponent(location.hash.slice(1)))) {
        toast("🔒 Modo Lockdown: cumpra o estudo de hoje para reabrir esta aba.");
        location.hash = "";
      }
    } catch (e) {}
  });

  /* 6) pausas maiores ao estudar a matéria de foco */
  function brkPlus() {
    const b = S.brk;
    if (!b || b.mp || !b.sid) return;
    const m = primaryAt(TD(), true);
    if (!m || phaseOf(m, TD()) === "done" || !focusAt(TD()).has(b.sid)) return;
    b.mp = 1;
    b.end += CFG.BRK_PLUS * 6e4;
    save();
    toast("🎯 Modo Prova: +" + CFG.BRK_PLUS + " min de pausa por focar na prova.");
  }
  setInterval(() => {
    try {
      brkPlus();
    } catch (e) {}
  }, 1000);

  /* ---------- "só aumenta": campo Tempo/semana do plano ---------- */
  const _pcq = plCommitQ;
  plCommitQ = function (sid, val) {
    const fl = weeklyFloor(sid);
    if (fl != null) {
      const v = Math.min(plParseT(val), 99 * 60 + 59);
      if (v < fl) {
        toast("🎯 Modo Prova: as horas só podem aumentar. Mínimo atual: " + plFmtT(fl) + " por semana.");
        render();
        return;
      }
      liveNow().forEach((m) => m.focus.includes(sid) && (m.base[sid] = Math.max(m.base[sid] || 0, v)));
    }
    return _pcq.apply(this, arguments);
  };
  /* guardas nos botões do plano (fase de captura: roda antes do tratador do plano) */
  document.addEventListener(
    "click",
    (e) => {
      const b = e.target.closest && e.target.closest('[data-a^="plx"]');
      if (!b) return;
      const L = liveNow();
      if (!L.length) return;
      const a = b.dataset.a,
        F = new Set(),
        EX = new Set(L.map((m) => m.sid));
      L.forEach((m) => m.focus.forEach((x) => F.add(x)));
      const no = (msg) => {
        e.stopImmediatePropagation();
        e.preventDefault();
        toast("🎯 Modo Prova: " + msg);
      };
      if (a === "plxsel" && F.has(b.dataset.sid)) return no("matéria de foco não sai do plano.");
      if (a === "plxselall" || a === "plxselnone" || a === "plxselauto")
        return no("o plano mostra só as matérias de foco enquanto estiver ativo.");
      if (a === "plxwd" && EX.has(b.dataset.sid)) return no("a matéria da prova é estudada todos os dias.");
      if (a.startsWith("plxm") && typeof plMS !== "undefined" && plMS && F.has(plMS.sid)) {
        if (["plxmzero", "plxmweek", "plxmwk0"].includes(a))
          return no("não dá para tirar uma matéria de foco do plano.");
        if (a === "plxmsave") {
          const v = plParseT(($("#plm-min") || {}).value || ""),
            g = Math.max(0, ...L.map((m) => goalOf(m, plMS.sid, plMS.k)));
          if (v < g) return no("neste dia a meta é de " + plFmtT(g) + " ou mais.");
        }
        if (a === "plxmwk") {
          const v = Math.min(plParseT(($("#plm-wk") || {}).value || ""), 99 * 60 + 59),
            fl = weeklyFloor(plMS.sid) || 0;
          if (v < fl) return no("as horas só podem aumentar (mínimo " + plFmtT(fl) + "/semana).");
          L.forEach((m) => m.focus.includes(plMS.sid) && (m.base[plMS.sid] = Math.max(m.base[plMS.sid] || 0, v)));
        }
      }
    },
    true,
  );

  /* ---------- sugestão de horas ---------- */
  const avg7 = () => {
    let t = 0;
    for (let i = 1; i <= 7; i++) {
      const d = fmt(addD(now(), -i));
      S.subjects.forEach((x) => (t += x.days[d] || 0));
    }
    return t / 7;
  };
  function suggest(e, L) {
    const n = e.n,
      fl = FLOOR(n > CFG.FINAL_FROM ? "prep" : "final") * 7,
      pend = (x) => {
        const c = typeof contProg === "function" ? contProg(x) : null;
        return c ? c.pend : 50;
      },
      out = {};
    const wex = Math.min(
      2400,
      Math.max(fl, Math.round((fl * (1 + (0.8 * pend(e.s)) / 100) * (n <= 3 ? 1.1 : 1)) / 15) * 15),
    );
    out[e.s.id] = Math.max(wex, wkMin(e.s));
    const rat = [0.4, 0.3];
    L.filter((id) => id !== e.s.id).forEach((id, i) => {
      const x = sub(id),
        cur = wkMin(x),
        v = Math.round((out[e.s.id] * rat[i % 2] * (1 + (0.5 * pend(x)) / 100)) / 15) * 15;
      out[id] = cur > 0 ? cur : Math.min(v, Math.round((out[e.s.id] * 0.6) / 15) * 15);
    });
    return out;
  }

  /* ---------- interface ---------- */
  const PHN = { prep: "Preparação", final: "Obrigatório", rest: "Dia da prova" };
  const STI = { ok: "✅", perfect: "🌟", miss: "❌", excused: "🆘", rest: "📝", queued: "⏸" };
  const mm = (v) => hh(Math.round(v));
  const bar = (v, mx) =>
    `<div class="mp-bar"><i style="width:${Math.max(0, Math.min(100, mx > 0 ? (v / mx) * 100 : 0))}%"></i></div>`;
  const pending = () => {
    if (!enabled()) return [];
    const H = st(),
      keys = new Set(H.modes.map((m) => m.key));
    return exams().filter(
      (e) => e.n <= CFG.PREP_FROM && !keys.has(e.s.id + ":" + e.x.id),
    );
  };

  /* metas por matéria de foco: mesmo campo do Plano semanal (Tempo/semana) */
  function goalsHtml(m) {
    const d = TD(),
      ph = phaseOf(m, d);
    if (ph === "rest" || ph === "done") return "";
    return (
      '<div class="mp-goals"><div class="sub" style="margin:8px 0 2px"><b>Horas por matéria</b> · valem também no Plano semanal · só podem aumentar</div>' +
      m.focus
        .map((id) => {
          const x = sub(id);
          if (!x) return "";
          const fl = weeklyFloor(id) || 0,
            g = goalOf(m, id, d),
            isEx = id === m.sid,
            eff = isEx ? Math.max(wkMin(x), FLOOR(ph) * 7) : wkMin(x);
          return `<div class="mp-g"><span class="mp-gn"><i style="color:${x.color}">●</i> <b>${esc(x.name)}</b>${isEx ? " 📝" : ""}</span><label class="mp-gl">Meta/semana <input type="text" inputmode="text" maxlength="6" autocomplete="off" data-mpq="${id}" value="${eff ? plFmtT(eff) : ""}" placeholder="--:--" aria-label="Meta semanal de ${esc(x.name)} (HH:MM)"></label><button class="btn" data-mp="hrs" data-sid="${id}">OK</button><small class="sub">${g ? "hoje " + mm(plOf(x, d)) + " / " + mm(g) : "sem meta hoje (" + mm(plOf(x, d)) + ")"} · mínimo ${plFmtT(fl)}/sem</small></div>`;
        })
        .join("") +
      "</div>"
    );
  }
  function restrList(R) {
    if (!R.on || !R.fin) return "";
    const L = [];
    L.push("🧊 Congelamento, Day Off, Passe, Perdões e Poções indisponíveis");
    L.push("🚫 Sem empréstimo de lazer (correção retroativa continua liberada)");
    if (R.lockShop) L.push("🛒 Loja bloqueada");
    if (R.lockLazer) L.push("😴 Descanso e tickets de lazer bloqueados");
    if (R.lockTimer) L.push("⏱ Cronômetro só nas matérias de foco");
    if (R.lockdown) L.push("🔒 LOCKDOWN: abas Loja, Ligas, Lost, Awards e Recordes ocultas (Lazer e correção retroativa seguem abertas)");
    return L.map((x) => `<li>${x}</li>`).join("");
  }
  function homeHtml() {
    const H = st(),
      P = pending(),
      R = restr();
    let h = "";
    P.forEach((e) => {
      h += `<div class="mgs mp-warn"><b>🎯 ${esc(e.s.name)} · ${esc(e.x.name)}</b> em ${e.n === 0 ? "poucas horas" : e.n + " dia" + pl(e.n)}.<br><span class="sub">Configure o Modo Prova: escolha as matérias de foco e defina as horas por semana de cada uma (80% do estudo no foco).</span><div style="margin-top:8px"><button class="btn main" data-mp="cfg" data-key="${e.s.id}:${e.x.id}">Configurar Modo Prova</button></div></div>`;
    });
    if (R.on) {
      const m = R.m,
        t = R.t,
        F = m.focus.map((i) => sub(i)).filter(Boolean);
      h += `<div class="mgs mp-card${R.lockdown ? " mp-lock" : ""}"><div class="mp-h"><b>🎯 Modo Prova · ${esc(m.name)}</b><span class="mp-tag mp-${t.ph}">${PHN[t.ph] || ""} · ${t.n === 0 ? "hoje é a prova" : "faltam " + t.n + " dia" + pl(t.n)}</span></div>`;
      if (t.ph !== "rest") {
        h += `<div class="mp-row"><span>Matéria da prova hoje: <b>${mm(t.ex)}</b> / ${mm(t.need)}</span>${bar(t.ex, t.need)}</div>`;
        h += `<div class="mp-row"><span>Foco no total: <b>${Math.round(t.pct * 100)}%</b> (mín. ${m.pct}%)</span>${bar(t.pct * 100, 100)}</div>`;
        h += goalsHtml(m);
      }
      h += `<div class="sub" style="margin:6px 0 0">${t.met ? (t.ph === "rest" ? "😌 Descanse. Ociosidade pausada." : "✅ Dia cumprido: ociosidade pela metade" + (t.n <= 1 ? " (pausada na véspera)" : "") + ".") : t.ph === "final" ? "⛔ Ainda falta cumprir o dia." : "🔻 Falta bater a meta da prova e manter o foco."}</div>`;
      h += `<div class="sub" style="margin:4px 0 0">Foco: ${F.map((s) => esc(s.name)).join(" · ")}</div>`;
      const rl = restrList(R);
      if (rl) h += `<ul class="mp-ul">${rl}</ul>`;
      h += "</div>";
    }
    return h;
  }

  function pageHtml() {
    const H = st(),
      P = pending(),
      live = liveModes();
    let h = `<div class="mgs"><p class="sub" style="margin:0">A 14 dias de uma prova o app te pede <b>até 3 matérias de foco</b> e as <b>horas por semana</b> de cada uma (o mesmo campo "Tempo/semana" do Plano semanal, que passa a mostrar só essas matérias). O foco precisa de <b>${CFG.PCT_MIN}% do seu estudo</b>; o resto vira ociosidade. A matéria da prova tem piso de <b>${hh(CFG.FLOOR_PREP)}/dia</b> na preparação e <b>${hh(CFG.FLOOR_FINAL)}/dia</b> nos 7 dias finais, com punições e restrições. As horas só podem aumentar.</p></div>`;
    P.forEach((e) => {
      h += `<div class="mgs mp-warn"><b>📝 ${esc(e.s.name)} · ${esc(e.x.name)}</b> (${bd(e.x.date)}, em ${e.n} dia${pl(e.n)})<div style="margin-top:8px"><button class="btn main" data-mp="cfg" data-key="${e.s.id}:${e.x.id}">Configurar Modo Prova</button></div></div>`;
    });
    live.forEach((m) => {
      const t = today(m),
        days = Object.keys(m.days).sort().slice(-14);
      h += `<div class="mgs"><h2 style="margin-top:0">🎯 ${esc(m.name)}</h2><p class="sub" style="margin:0">Prova em ${bd(m.date)} · ${PHN[t.ph] || ""} · foco ${m.pct}% · meta da prova hoje ${mm(needAt(m, TD()))}${m.auto ? " · ativado automaticamente" : ""}</p>`;
      h += `<p style="margin:8px 0">Matérias de foco: ${m.focus.map((i) => (sub(i) ? esc(sub(i).name) : "?")).join(" · ")}</p>`;
      h += goalsHtml(m);
      h += `<div class="mp-days">${days.map((d) => `<span title="${bd(d)} · ${m.days[d].foc || 0} min de foco">${STI[m.days[d].st] || "·"}<small>${br(d)}</small></span>`).join("") || '<span class="sub">Os dias aparecem aqui depois do primeiro fechamento (meia-noite).</span>'}</div>`;
      h += `<p class="sub" style="margin:6px 0">Sequência cumprida: <b>${m.cs || 0}</b> · faltas seguidas: <b>${m.miss || 0}</b>${m.up ? " · amanhã o mínimo sobe 50%" : ""}</p>`;
      h += `<button class="ghost danger" data-mp="emg" data-id="${m.id}" ${m.emerg ? "disabled" : ""}>🆘 Saída de emergência${m.emerg ? " (usada)" : " (1× por prova)"}</button></div>`;
    });
    if (H.hist.length)
      h +=
        '<div class="mgs"><h2 style="margin-top:0">📜 Histórico</h2>' +
        H.hist
          .slice()
          .reverse()
          .map(
            (r) =>
              `<div class="lzrow"><span><b>${esc(r.name)}</b><small>${bd(r.date)} · ${r.ok} dia(s) cumprido(s), ${r.miss} falha(s), foco médio ${r.avg}%</small></span><span>${r.perfect ? "🌟" + r.perfect + " " : ""}${r.dayoff ? "🏖️" : ""}</span></div>`,
          )
          .join("") +
        "</div>";
    if (!P.length && !live.length && !H.hist.length)
      h += '<div class="empty"><b>🎯</b>Nenhuma prova a menos de 14 dias. Cadastre uma prova em Relatório → Provas e o Modo Prova aparece aqui.</div>';
    return h;
  }

  /* modal */
  let shown = {},
    modalKey = null;
  function closeModal() {
    const o = document.getElementById("mp-ov");
    if (o) o.remove();
    modalKey = null;
  }
  function openCfg(key) {
    const e = pending().find((x) => x.s.id + ":" + x.x.id === key);
    if (!e) return;
    closeModal();
    modalKey = key;
    const forced = e.n <= CFG.FINAL_FROM,
      subs = S.subjects.filter((s) => !s.arch),
      bad = impOf(e.s) === 0;
    const o = document.createElement("div");
    o.id = "mp-ov";
    o.innerHTML = `<div class="mp-md" role="dialog" aria-modal="true" aria-label="Configurar Modo Prova">
<h2 style="margin:0">🎯 Modo Prova</h2>
<p class="sub" style="margin:4px 0 10px"><b>${esc(e.s.name)} · ${esc(e.x.name)}</b> em ${e.n} dia${pl(e.n)} (${bd(e.x.date)}).${forced ? " <b>Faltam 7 dias ou menos: o Modo Prova é obrigatório.</b>" : ""}</p>
${bad ? `<div class="mp-warn" style="padding:8px;border-radius:10px;margin-bottom:8px">⚠️ A matéria da prova está como “fora do plano” (importância nenhuma). Mude a importância dela antes de ativar.</div>` : ""}
<div class="sub" style="margin:0 0 4px"><b>1.</b> Escolha até 3 matérias de foco (a da prova é obrigatória):</div>
<div class="mp-subs">${subs.map((s) => `<label><input type="checkbox" data-mpf value="${s.id}" ${s.id === e.s.id ? "checked disabled" : ""} ${impOf(s) === 0 && s.id !== e.s.id ? "disabled" : ""}> ${esc(s.name)}</label>`).join("")}</div>
<div class="mgr" style="margin-top:10px"><label>2. Foco mínimo (%)<input type="number" id="mp-pct" min="${CFG.PCT_MIN}" max="100" step="5" value="${CFG.PCT_MIN}"></label></div>
<div class="sub" style="margin:10px 0 4px"><b>3.</b> Horas por semana de cada matéria de foco (sugeridas pelo app; são as mesmas do Plano semanal):</div>
<div id="mp-hrs" class="mp-hrs"></div>
<div id="mp-via" class="sub" style="margin:6px 0"></div>
<div class="sub" style="margin:0 0 6px">Piso da matéria da prova: <b>${hh(CFG.FLOOR_PREP)}/dia</b> na preparação e <b>${hh(CFG.FLOOR_FINAL)}/dia</b> nos 7 dias finais, todos os dias. Depois de ativar, as horas <b>só podem aumentar</b>.</div>
<div class="sub" style="margin:8px 0">Fora das matérias de foco = ociosidade (×${CFG.IDLE_X} acima do que passar de ${100 - CFG.PCT_MIN}%). Nos 7 dias finais, falhar custa XP, Elos, dívida e restrições na loja, no lazer e no cronômetro. Cumprir reduz a ociosidade e aumenta as pausas.</div>
<label class="mp-ck"><input type="checkbox" id="mp-ok"> Entendo que, depois de ativar, <b>não dá para desativar</b> o Modo Prova.</label>
<div class="row" style="margin-top:12px"><button class="btn main" data-mp="go" data-key="${key}" ${bad ? "disabled" : ""}>Ativar Modo Prova</button>${forced ? "" : '<button class="ghost" data-mp="x">Depois</button>'}</div></div>`;
    document.body.appendChild(o);
    const upd = () => {
      const bx = [...o.querySelectorAll("[data-mpf]")];
      const n = bx.filter((b) => b.checked).length;
      bx.forEach((b) => {
        if (!b.checked && !b.disabled) b.dataset.full = n >= 3 ? 1 : "";
      });
      bx.forEach((b) => {
        if (!b.checked && b.dataset.full) b.disabled = true;
        else if (!b.checked && b.disabled && b.dataset.full === "") {
          const s = sub(b.value);
          if (s && impOf(s) !== 0) b.disabled = false;
        }
      });
    };
    /* horas por matéria: sugestão do app, editável */
    const hv = {},
      man = {},
      fl = (e.n > CFG.FINAL_FROM ? CFG.FLOOR_PREP : CFG.FLOOR_FINAL) * 7,
      av = avg7(),
      host = o.querySelector("#mp-hrs"),
      via = o.querySelector("#mp-via"),
      go = o.querySelector('[data-mp="go"]');
    o._hv = hv;
    const ids = () => [e.s.id].concat([...o.querySelectorAll("[data-mpf]")].filter((b) => b.checked && b.value !== e.s.id).map((b) => b.value));
    const chk = () => {
      const L = ids();
      let tot = 0;
      L.forEach((id) => (tot += hv[id] || 0));
      const pd = tot / 7;
      let msg = "",
        block = false;
      if ((hv[e.s.id] || 0) < fl) {
        msg = "⛔ A matéria da prova precisa de pelo menos " + plFmtT(fl) + " por semana (" + hh(fl / 7) + " por dia).";
        block = true;
      } else if (pd > CFG.DAY_CAP) {
        msg = "⛔ Isso dá " + hh(pd) + " por dia, mais que o limite de " + hh(CFG.DAY_CAP) + ". Reduza as horas.";
        block = true;
      } else if (av > 0 && pd > Math.max(180, 2 * av))
        msg = "⚠️ Pede cerca de " + hh(pd) + " por dia; sua média dos últimos 7 dias é " + hh(av) + ". Confirme só se for viável.";
      else msg = "✅ Total de " + plFmtT(tot) + " por semana (cerca de " + hh(pd) + " por dia).";
      via.textContent = msg;
      if (go) go.disabled = block || bad;
    };
    const drawH = () => {
      const L = ids(),
        sg = suggest(e, L);
      L.forEach((id) => {
        if (!man[id] || !(id in hv)) hv[id] = sg[id];
      });
      host.innerHTML = L.map((id) => {
        const x = sub(id);
        return `<div class="mp-g"><span class="mp-gn"><i style="color:${x.color}">●</i> <b>${esc(x.name)}</b>${id === e.s.id ? " 📝" : ""}</span><label class="mp-gl">Meta/semana <input type="text" inputmode="text" maxlength="6" autocomplete="off" data-mph="${id}" value="${plFmtT(hv[id] || 0)}" aria-label="Meta semanal de ${esc(x.name)} (HH:MM)"></label><small class="sub">${id === e.s.id ? "mínimo " + plFmtT(fl) : "sugestão do app"}</small></div>`;
      }).join("");
      chk();
    };
    o.addEventListener("input", (ev) => {
      const t = ev.target;
      if (t.dataset && t.dataset.mph) {
        hv[t.dataset.mph] = Math.min(plParseT(t.value), 99 * 60 + 59);
        man[t.dataset.mph] = 1;
        chk();
      }
    });
    o.addEventListener("change", (ev) => {
      upd();
      if (ev.target.matches && ev.target.matches("[data-mpf]")) drawH();
    });
    upd();
    drawH();
  }
  function openReport() {
    const H = st(),
      r = H.hist.find((x) => x.id === H.pend);
    if (!r || document.getElementById("mp-ov")) return;
    const o = document.createElement("div");
    o.id = "mp-ov";
    o.innerHTML = `<div class="mp-md"><h2 style="margin:0">📊 Resultado do Modo Prova</h2><p class="sub" style="margin:4px 0 10px"><b>${esc(r.name)}</b> · ${bd(r.date)}</p>
<div class="mp-rep"><div><b>${r.ok}</b><small>dias cumpridos</small></div><div><b>${r.miss}</b><small>falhas</small></div><div><b>${r.perfect}</b><small>dias perfeitos</small></div><div><b>${r.avg}%</b><small>foco médio</small></div><div><b>${hh(r.foc)}</b><small>de foco</small></div></div>
<p class="sub">Punições do período: −${r.xp} XP · −${r.el} Elos · ${hh(r.debt)} de dívida.${r.dayoff ? " 🏖️ <b>Day Off pós-prova liberado!</b>" : ""}</p>
<div class="row"><button class="btn main" data-mp="rep">Fechar</button></div></div>`;
    document.body.appendChild(o);
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-mp]");
    if (!b) return;
    const a = b.dataset.mp;
    if (a === "cfg") openCfg(b.dataset.key);
    else if (a === "x") closeModal();
    else if (a === "hrs") {
      const inp = document.querySelector('[data-mpq="' + b.dataset.sid + '"]');
      if (inp) plCommitQ(b.dataset.sid, inp.value);
    }
    else if (a === "emg") emergency(b.dataset.id);
    else if (a === "rep") {
      st().pend = null;
      save();
      closeModal();
    } else if (a === "go") {
      const key = b.dataset.key,
        ex = pending().find((x) => x.s.id + ":" + x.x.id === key);
      if (!ex) return closeModal();
      const ov = document.getElementById("mp-ov");
      if (!ov.querySelector("#mp-ok").checked)
        return toast("Marque que entende o compromisso para ativar.");
      const f = [...ov.querySelectorAll("[data-mpf]")]
        .filter((x) => x.checked)
        .map((x) => x.value);
      if (!f.includes(ex.s.id)) f.unshift(ex.s.id);
      const hv = ov._hv || {};
      if ((hv[ex.s.id] || 0) < FLOOR(ex.n > CFG.FINAL_FROM ? "prep" : "final") * 7)
        return toast("A matéria da prova precisa de pelo menos o piso semanal.");
      createMode(ex, f, parseInt(ov.querySelector("#mp-pct").value), hv);
      closeModal();
      render();
      toast("🎯 Modo Prova ativado. Boa prova!");
    }
  });

  function ensure() {
    if (!document.getElementById("mp-home")) {
      const r = document.getElementById("tm-home") || document.getElementById("lzp") || document.getElementById("chb");
      const d = document.createElement("div");
      d.id = "mp-home";
      if (r && r.parentNode) r.parentNode.insertBefore(d, r);
    }
    if (!document.getElementById("pg-prova")) {
      const pg = document.createElement("div");
      pg.className = "page";
      pg.id = "pg-prova";
      pg.hidden = true;
      pg.innerHTML =
        '<div class="ptop"><button class="btn" data-a="back" aria-label="Voltar para a tela inicial">← Início</button><h1>🎯 Modo Prova</h1></div><section id="mp-pg" aria-label="Modo Prova"></section>';
      const ref = document.getElementById("pg-feed");
      (ref && ref.parentNode ? ref.parentNode : document.querySelector(".wrap")).appendChild(pg);
    }
    if (!document.getElementById("mp-btn")) {
      const t = document.querySelector(".tools"),
        b = document.createElement("button");
      b.className = "btn";
      b.id = "mp-btn";
      b.dataset.a = "nav";
      b.dataset.p = "prova";
      b.textContent = "🎯 Modo Prova";
      if (t) t.insertBefore(b, document.getElementById("exp") || null);
    }
    if (!PAGES.includes("prova")) PAGES.push("prova");
  }
  let lastKey = "";
  function draw() {
    ensure();
    const R = restr();
    document.documentElement.classList.toggle("mp-lock", !!R.lockdown);
    const vis = enabled() && (liveModes().length > 0 || pending().length > 0),
      bt = document.getElementById("mp-btn");
    if (bt) bt.hidden = !vis;
    if (!vis && curPage === "prova") {
      const bk = document.querySelector("#pg-prova [data-a=back]");
      if (bk) bk.click();
    }
    const home = document.getElementById("mp-home");
    if (home) {
      const h = homeHtml();
      if (home.dataset.k !== h && !home.contains(document.activeElement)) {
        home.dataset.k = h;
        home.innerHTML = h;
      }
    }
    if (curPage === "prova") {
      const el = document.getElementById("mp-pg"),
        h = pageHtml();
      if (el && el.dataset.k !== h && !el.contains(document.activeElement)) {
        el.dataset.k = h;
        el.innerHTML = h;
      }
    }
    /* sem configurar: abre o modal (obrigatório com ≤7 dias) e ativa sozinho com ≤3 */
    pending().forEach((e) => {
      const key = e.s.id + ":" + e.x.id;
      if (e.n <= CFG.AUTO_AT && impOf(e.s) !== 0) {
        createMode(e, [e.s.id], CFG.PCT_MIN, null, true);
        toast("🎯 Modo Prova ativado automaticamente (só a matéria da prova).");
      } else if (!shown[key] && (e.n <= CFG.FINAL_FROM || !st().seen || !st().seen[key])) {
        shown[key] = 1;
        (st().seen = st().seen || {})[key] = 1;
        save();
        openCfg(key);
      }
    });
    if (st().pend && !document.getElementById("mp-ov")) openReport();
  }
  /* caixa do Plano semanal: ativar/ver o Modo Prova também por lá */
  window.mpPlanBox = () => {
    let h = "";
    pending().forEach((e) => {
      h += `<div class="mgs mp-warn"><b>🎯 ${esc(e.s.name)} · ${esc(e.x.name)}</b> em ${e.n === 0 ? "poucas horas" : e.n + " dia" + pl(e.n)}.<br><span class="sub">Ative o Modo Prova: o plano passa a mostrar só as matérias de foco, com as horas que você definir.</span><div style="margin-top:8px"><button class="btn main" data-mp="cfg" data-key="${e.s.id}:${e.x.id}">Configurar Modo Prova</button></div></div>`;
    });
    liveNow().forEach((m) => {
      const ph = phaseOf(m, TD()) === "prep" ? "prep" : "final",
        nm = m.focus.map((i) => (sub(i) ? esc(sub(i).name) : "?")).join(" · ");
      h += `<div class="mgs mp-card"><b>🎯 Modo Prova ativo · ${esc(m.name)}</b><div class="sub" style="margin-top:4px">O plano mostra só as matérias de foco (${nm}); as outras ficam em “Fora do foco” e voltam quando a prova passar. Ajuste abaixo o <b>Tempo/semana</b> de cada uma: só pode aumentar. A matéria da prova tem piso de ${hh(FLOOR(ph))} por dia.</div></div>`;
    });
    return h;
  };
  window.mpRowHint = (x) => {
    const f = weeklyFloor(x.id);
    return f == null
      ? ""
      : `<div style="font-size:.78rem;color:var(--muted);margin-top:6px">🎯 Modo Prova · mínimo <b style="color:var(--ink)">${plFmtT(f)}</b> por semana (só aumenta)</div>`;
  };
  document.addEventListener("keydown", (e) => {
    const sid = e.target.dataset && e.target.dataset.mpq;
    if (sid && e.key === "Enter") {
      e.preventDefault();
      plCommitQ(sid, e.target.value);
    }
  });
  ensure();
  const _r = render;
  render = function () {
    try {
      const pg = purgeDeleted();
      mpSettle();
      if (snapToday() | syncLocks() | pg | forgiveDebt()) save();
    } catch (e) {
      console.error("Modo Prova:", e);
    }
    const r = _r.apply(this, arguments);
    try {
      draw();
    } catch (e) {
      console.error("Modo Prova:", e);
    }
    return r;
  };
  setInterval(() => {
    try {
      draw();
    } catch (e) {}
  }, 5000);
  window.__mp = { enabled, st, restr, today, evalDay, mpSettle, createMode, primaryAt, phaseOf, CFG, emergency, goalOf, needAt, weeklyFloor, syncLocks, suggest };
})();
