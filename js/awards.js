/* ===== Awards: premiação anual. Carregar depois de como-funciona.js (e depois de ligas.js) =====
   Dados desde o 1º ano com estudo. Data de corte = dia anterior à cerimônia (padrão: cerimônia em 1º/jan do ano seguinte).
   Parciais congelam 60 dias antes da cerimônia. Resultado final fica salvo em S.aw.res[ano]. */
(() => {
  const MN = [
    "Janeiro",
    "Fevereiro",
    "Março",
    "Abril",
    "Maio",
    "Junho",
    "Julho",
    "Agosto",
    "Setembro",
    "Outubro",
    "Novembro",
    "Dezembro",
  ];
  const WDN = [
    "Segunda",
    "Terça",
    "Quarta",
    "Quinta",
    "Sexta",
    "Sábado",
    "Domingo",
  ];
  const GEN0 = [
    "outros",
    "others",
    "others (language)",
    "uf(outros)",
    "class",
    "curso",
  ];
  const SHN = {
    bst: "Boost",
    frz: "Congelar streak",
    min: "Reduzir mínimo",
    pdv: "Perdão de dívida",
    lzx: "Lazer extra",
  };
  const LANG0 = [
    "korean",
    "english",
    "japanese",
    "arabic",
    "chinese",
    "italian",
    "spanish",
    "french",
    "indu",
  ];
  const LV = ["", "Leve", "Forte", "Extremo"],
    LVR = { leve: 1, forte: 2, extremo: 3 };
  const FRZ = 60; /* dias antes da cerimônia em que as parciais congelam */
  const MEMO = {};
  const memo = (k, fn) => {
    const n = Date.now(),
      e = MEMO[k];
    if (e && n - e.t < 12e4) return e.v;
    const v = fn();
    MEMO[k] = { t: n, v };
    return v;
  };
  const clr = () => Object.keys(MEMO).forEach((k) => delete MEMO[k]);
  const addK = (k, n) => fmt(addD(parse(k), n)),
    mnS = (a, b) => (a < b ? a : b),
    mxS = (a, b) => (a > b ? a : b);
  const pn = (n, a, b) => Math.round(n) + " " + (Math.round(n) === 1 ? a : b);
  const F = {
    min: (v) => hh(Math.round(v)),
    md: (v) => hh(Math.round(v)) + "/dia",
    d: (v) => pn(v, "dia", "dias"),
    b: (v) => pn(v, "bloco", "blocos"),
    t: (v) => pn(v, "tarefa", "tarefas"),
    mt: (v) => pn(v, "matéria", "matérias"),
    id: (v) => pn(v, "idioma", "idiomas"),
    st: (v) => (Math.round(v * 100) / 100 + "").replace(".", ",") + " ★",
    lv: (v) => "nível " + Math.round(v),
    up: (v) => "+" + pn(v, "liga", "ligas"),
    el: (v) => pn(v, "Elo", "Elos"),
    cp: (v) => pn(v, "compra", "compras"),
    vt: (v) => pn(v, "vitória", "vitórias"),
    rk: (v) => LV[Math.round(v)] || "—",
    dh: (v) => "+" + hh(Math.round(v)),
    pc: (v) => "+" + Math.round(v) + "%",
    mo: (v) => pn(v, "mês", "meses"),
  };
  const sn = (id) =>
    (S.subjects.find((s) => s.id === id) || { name: "Matéria removida" }).name;
  const LGN = (i) =>
    window.__liga && window.__liga.LG[i - 1]
      ? window.__liga.LG[i - 1][0]
      : "Liga " + i;
  let awTab = "",
    awCer = null;

  function cfg() {
    const a = (S.aw = S.aw && typeof S.aw === "object" ? S.aw : {});
    a.cer = a.cer || {};
    a.frz = a.frz || {};
    a.res = a.res || {};
    a.seen = a.seen || {};
    if (!Array.isArray(a.gen))
      a.gen = S.subjects
        .filter((s) => GEN0.includes(String(s.name).trim().toLowerCase()))
        .map((s) => s.id);
    if (!Array.isArray(a.lang))
      a.lang = S.subjects
        .filter(
          (s) =>
            !a.gen.includes(s.id) &&
            LANG0.some((n) => String(s.name).toLowerCase().includes(n)),
        )
        .map((s) => s.id);
    if (!a.init) {
      a.init = 1;
      const cy = now().getFullYear();
      for (let y = 2000; y < cy; y++) a.seen[y] = 1;
      save();
    }
    return a;
  }
  const cerDate = (Y) => cfg().cer[Y] || Y + 1 + "-01-01";
  /* dia em que as parciais congelam: escolhido em "Configurar"; sem escolha (ou inválido), usa FRZ dias antes da cerimônia */
  const frzDate = (Y) => {
    const C = cerDate(Y),
      c = cfg().frz[Y];
    return c && c > Y + "-01-01" && c < C ? c : addK(C, -FRZ);
  };
  const cutoff = (Y) => mnS(addK(cerDate(Y), -1), Y + "-12-31");
  const toFor = (Y) => mnS(fmt(now()), cutoff(Y));
  const first = () =>
    memo("first", () => {
      let f = "";
      S.subjects.forEach((s) =>
        Object.keys(s.days).forEach((k) => {
          if ((s.days[k] || 0) > 0 && (!f || k < f)) f = k;
        }),
      );
      return f;
    });
  const yrs = () => {
    const f = first();
    if (!f) return [];
    const r = [];
    for (let y = +f.slice(0, 4); y <= now().getFullYear(); y++) r.push(y);
    return r;
  };
  const lvOf = (xp) => {
    let n = 1,
      r = xp;
    while (n < 100) {
      const c = 100 * (1 + 0.25 * (n - 1));
      if (r < c) break;
      r -= c;
      n++;
    }
    return n;
  };
  function runs(keys, D) {
    const r = [];
    let a = null,
      p = null,
      n = 0,
      m = 0;
    keys.forEach((k) => {
      if (p && diff(p, k) === 1) {
        n++;
        m += D[k] || 0;
      } else {
        if (a) r.push({ a, b: p, n, m });
        a = k;
        n = 1;
        m = D[k] || 0;
      }
      p = k;
    });
    if (a) r.push({ a, b: p, n, m });
    return r;
  }

  /* ---------- preparação dos dados de um ano (conta TODO o estudo, planejado ou não) ---------- */
  function prep(Y, to) {
    const from = Y + "-01-01",
      gen = cfg().gen,
      FS = first(),
      D = {},
      SB = [],
      ses = [];
    S.subjects.forEach((s) => {
      const days = {};
      let tot = 0,
        n = 0,
        before = false,
        prevTot = 0;
      Object.keys(s.days).forEach((k) => {
        const m = s.days[k] || 0;
        if (m <= 0) return;
        if (k >= from && k <= to) {
          days[k] = m;
          tot += m;
          n++;
          D[k] = (D[k] || 0) + m;
        } else if (k < from) before = true;
        if (k.slice(0, 4) === String(Y - 1)) prevTot += m;
      });
      const o = {
        s,
        id: s.id,
        nm: s.name,
        gen: gen.includes(s.id),
        days,
        tot,
        n,
        before,
        prevTot,
        blocks: 0,
      };
      SB.push(o);
      SS(s).forEach((x) => {
        const k = fmt(x.a);
        if (k < from || k > to) return;
        const m = (x.b - x.a) / 6e4;
        if (m > 0) {
          ses.push({ o, a: x.a, b: x.b, m, k, h: x.ra.getHours() });
          o.blocks++;
        }
      });
    });
    const dk = Object.keys(D).sort(),
      mo = Array.from({ length: 12 }, () => ({ m: 0, d: 0, b: 0 })),
      W = {},
      wd = Array.from({ length: 7 }, () => ({ m: 0, n: 0 }));
    dk.forEach((k) => {
      const i = +k.slice(5, 7) - 1;
      mo[i].m += D[k];
      mo[i].d++;
      const w = fmt(monday(parse(k))),
        o = (W[w] = W[w] || { m: 0, d: 0 });
      o.m += D[k];
      o.d++;
      wd[(parse(k).getDay() + 6) % 7].m += D[k];
    });
    ses.forEach((x) => mo[+x.k.slice(5, 7) - 1].b++);
    const end = mnS(to, Y + "-12-31");
    for (let k = mxS(from, FS || from); k <= end; k = addK(k, 1))
      wd[(parse(k).getDay() + 6) % 7].n++;
    const H = Array(24).fill(0);
    ses.forEach((x) => {
      let a = +x.a;
      const b = +x.b;
      while (a < b) {
        const d = new Date(a),
          e = Math.min(
            b,
            new Date(
              d.getFullYear(),
              d.getMonth(),
              d.getDate(),
              d.getHours() + 1,
            ).getTime(),
          );
        H[d.getHours()] += (e - a) / 6e4;
        a = e;
      }
    });
    const R = runs(dk, D);
    const subjDay = {};
    SB.forEach((o) => Object.keys(o.days).forEach((k) => (subjDay[k] = (subjDay[k] || 0) + 1)));
    const hourDays = {};
    ses.forEach((x) => { (hourDays[x.h] = hourDays[x.h] || new Set()).add(x.k); });
    const stat = {
      m: dk.reduce((a, k) => a + D[k], 0),
      d: dk.length,
      st: R.reduce((a, r) => Math.max(a, r.n), 0),
      b: ses.length,
      day: Math.max(0, ...dk.map((k) => D[k])),
      wk: Math.max(0, ...Object.values(W).map((o) => o.m)),
      mon: Math.max(0, ...mo.map((o) => o.m)),
      blk: ses.reduce((a, x) => Math.max(a, x.m), 0),
      cst: runs(dk.filter((k) => D[k] >= 15), D).reduce((a, r) => Math.max(a, r.n), 0),
      pol: Math.max(0, ...Object.values(subjDay)),
      iron: Math.max(0, ...Object.values(hourDays).map((set) => runs([...set].sort(), D).reduce((a, r) => Math.max(a, r.n), 0))),
      sst: SB.reduce((a, o) => Math.max(a, runs(Object.keys(o.days).sort(), o.days).reduce((x, r) => Math.max(x, r.n), 0)), 0),
      avg: dk.length ? dk.reduce((a, k) => a + D[k], 0) / dk.length : 0,
      fav: SB.reduce((a, o) => Math.max(a, o.tot), 0),
      tp: S.subjects.reduce((a, x) => a + (x.topics || []).filter((t) => t.done && t.doneAt >= from && t.doneAt <= to).length, 0),
      lvl: ((S.dif && S.dif.h) || []).filter((h) => h.from >= from && h.from <= to).reduce((a, h) => Math.max(a, h.lv || 0), 0),
    };
    return {
      Y,
      from,
      to,
      D,
      SB,
      ses,
      dk,
      mo,
      W,
      wd,
      H,
      R,
      stat,
      full: to >= Y + "-12-31",
      FS,
    };
  }
  const P = (Y, to) =>
    memo(
      "p" +
        Y +
        "|" +
        to +
        "|" +
        cfg().gen.join(",") +
        "|" +
        cfg().lang.join(","),
      () => prep(Y, to),
    );

  /* ---------- auxiliares das categorias ---------- */
  const monthsC = (p) => {
    const r = [];
    for (let i = 0; i < 12; i++) {
      const e = fmt(new Date(p.Y, i + 1, 0, 12));
      if (e <= p.to && e >= p.FS) r.push(i);
    }
    return r;
  };
  const dim = (Y, i) => new Date(Y, i + 1, 0).getDate();
  const lg = (p) =>
    p.SB.filter((o) => cfg().lang.includes(o.id) && !o.gen && o.tot > 0);
  const ng = (p) => p.SB.filter((o) => !o.gen && o.tot > 0);
  const LOGY = (p) =>
    (S.log || []).filter((x) => x.f > 0 && x.d >= p.from && x.d <= p.to);
  const grp = (L, key) => {
    const m = {};
    L.forEach((x) => {
      const k = key(x);
      if (k == null) return;
      (m[k] = m[k] || []).push(x);
    });
    return Object.entries(m);
  };
  const avg = (a) => a.reduce((s, x) => s + x.f, 0) / a.length;
  const DONE = (p) => {
    const r = [];
    S.subjects.forEach((s) =>
      (s.topics || []).forEach((x) => {
        if (x.done && !x.exam && x.doneAt >= p.from && x.doneAt <= p.to)
          r.push({ s, x });
      }),
    );
    return r;
  };
  const LGH = (p) =>
    ((S.leg && S.leg.hist) || []).filter(
      (x) => x.w >= p.from && x.w <= p.to && !x.ref,
    );
  const CHH = (p) =>
    ((S.ch && S.ch.hist) || []).filter((x) => x.end >= p.from && x.end <= p.to);
  const LED = (p) =>
    ((S.lz && S.lz.led) || []).filter((x) => {
      const k = fmt(new Date(x.t));
      return k >= p.from && k <= p.to;
    });
  const mcount = (L, key, f) => {
    const o = Array.from({ length: 12 }, () => ({ v: 0, t: 0 }));
    L.forEach((x) => {
      o[+key(x).slice(5, 7) - 1].v += f(x);
    });
    return o;
  };
  const sem = (p, h1) =>
    ng(p).map((o) => ({
      l: o.nm,
      v: Object.keys(o.days).reduce(
        (a, k) => (+k.slice(5, 7) <= 6 === h1 ? a + o.days[k] : a),
        0,
      ),
      t: o.n,
    }));
  const chTot = (x) =>
    x.type === "total" ? x.goal : x.goal * (diff(x.start, x.end) + 1);

  /* ---------- categorias ---------- */
  const G = {
    t: "📅 Tempo e constância",
    h: "⏰ Horários e blocos",
    m: "📚 Matérias",
    i: "🌍 Idiomas",
    g: "🌐 Prêmios gerais",
    f: "🧠 Foco",
    k: "✅ Tarefas",
    s: "⚙️ Sistema do app",
  };
  const CATS = [
    {
      id: "dwa",
      g: "t",
      e: "📊",
      n: "Dia da semana com maior média",
      f: F.md,
      tn: "maior acúmulo no ano",
      fn: (p) =>
        p.wd.map((w, i) => ({ l: WDN[i], v: w.n ? w.m / w.n : 0, t: w.m })),
    },
    {
      id: "dwt",
      g: "t",
      e: "🗓️",
      n: "Dia da semana com maior acúmulo",
      f: F.min,
      tn: "maior média",
      fn: (p) =>
        p.wd.map((w, i) => ({ l: WDN[i], v: w.m, t: w.n ? w.m / w.n : 0 })),
    },
    {
      id: "mes",
      g: "t",
      e: "🌙",
      n: "Melhor mês",
      f: F.min,
      tn: "mais dias estudados",
      fn: (p) => p.mo.map((o, i) => ({ l: MN[i], v: o.m, t: o.d })),
    },
    {
      id: "sem",
      g: "t",
      e: "⚡",
      n: "Melhor semana",
      f: F.min,
      tn: "mais dias estudados",
      fn: (p) =>
        Object.keys(p.W).map((k) => ({
          l: br(k) + " a " + br(addK(k, 6)),
          v: p.W[k].m,
          t: p.W[k].d,
        })),
    },
    {
      id: "mar",
      g: "t",
      e: "🏃",
      n: "Maratona do ano (melhor dia)",
      f: F.min,
      tn: "dia mais recente",
      fn: (p) =>
        p.dk.map((k) => ({
          l: DIAS[(parse(k).getDay() + 6) % 7] + " " + bd(k),
          v: p.D[k],
          t: +k.replace(/-/g, ""),
        })),
    },
    {
      id: "str",
      g: "t",
      e: "🔥",
      n: "Maior streak do ano",
      f: F.d,
      tn: "mais horas na sequência",
      fn: (p) =>
        p.R.map((r) => ({ l: "Começou em " + bd(r.a), v: r.n, t: r.m })),
    },
    {
      id: "mco",
      g: "t",
      e: "🧲",
      n: "Mês mais constante",
      f: F.d,
      tn: "mais horas no mês",
      fn: (p) => p.mo.map((o, i) => ({ l: MN[i], v: o.d, t: o.m })),
    },
    {
      id: "spf",
      g: "t",
      e: "💯",
      n: "Semana perfeita (7 de 7 dias)",
      f: F.min,
      tn: "mais horas",
      fn: (p) =>
        Object.keys(p.W)
          .filter((k) => p.W[k].d === 7 && k >= p.from && addK(k, 6) <= p.to)
          .map((k) => ({
            l: br(k) + " a " + br(addK(k, 6)),
            v: p.W[k].m,
            t: 0,
          })),
    },
    {
      id: "mpf",
      g: "t",
      e: "🌕",
      n: "Mês perfeito (todos os dias)",
      f: F.min,
      tn: "mais horas",
      fn: (p) =>
        monthsC(p)
          .filter(
            (i) =>
              p.mo[i].d === dim(p.Y, i) &&
              p.Y + "-" + p2(i + 1) + "-01" >= p.FS,
          )
          .map((i) => ({ l: MN[i], v: p.mo[i].m, t: 0 })),
    },
    {
      id: "vir",
      g: "t",
      e: "🚀",
      n: "Virada do ano (2º semestre sobre o 1º)",
      f: F.dh,
      tn: "—",
      fn: (p) => {
        if (!p.full) return [];
        const a = p.mo.slice(0, 6).reduce((s, o) => s + o.m, 0),
          b = p.mo.slice(6).reduce((s, o) => s + o.m, 0);
        return a > 0 && b > a
          ? [
              {
                l: "2º semestre vs 1º semestre",
                v: b - a,
                t: 0,
                x: hh(a) + " → " + hh(b),
              },
            ]
          : [];
      },
    },
    {
      id: "hib",
      g: "t",
      e: "🧸",
      n: "Hibernação (mês mais fraco)",
      f: F.min,
      asc: 1,
      tn: "menos dias estudados",
      fn: (p) =>
        monthsC(p).map((i) => ({ l: MN[i], v: p.mo[i].m, t: -p.mo[i].d })),
    },
    {
      id: "pic",
      g: "h",
      e: "🕐",
      n: "Horário de pico do ano",
      f: F.min,
      tn: "—",
      fn: (p) =>
        p.H.map((m, i) => ({ l: i + "h–" + (i + 1) + "h", v: m, t: 0 })),
    },
    {
      id: "mad",
      g: "h",
      e: "🌅",
      n: "Mês Madrugador (início entre 4h e 6h)",
      f: F.d,
      tn: "mais horas",
      fn: (p) => {
        const E = Array.from({ length: 12 }, () => new Set());
        p.ses
          .filter((x) => x.h >= 4 && x.h < 6)
          .forEach((x) => E[+x.k.slice(5, 7) - 1].add(x.k));
        return E.map((s, i) => ({ l: MN[i], v: s.size, t: p.mo[i].m }));
      },
    },
    {
      id: "cor",
      g: "h",
      e: "🦉",
      n: "Mês Coruja (início entre 0h e 4h)",
      f: F.d,
      tn: "mais horas",
      fn: (p) => {
        const E = Array.from({ length: 12 }, () => new Set());
        p.ses
          .filter((x) => x.h < 4)
          .forEach((x) => E[+x.k.slice(5, 7) - 1].add(x.k));
        return E.map((s, i) => ({ l: MN[i], v: s.size, t: p.mo[i].m }));
      },
    },
    {
      id: "foa",
      g: "h",
      e: "🎯",
      n: "Foco absoluto (maior bloco contínuo)",
      f: F.min,
      tn: "bloco mais recente",
      fn: (p) => {
        const b =
          {}; /* um bloco por matéria/dia (o maior), para não repetir a mesma linha sem o horário */
        p.ses.forEach((x) => {
          const k = x.o.id + "|" + x.k;
          if (!b[k] || x.m > b[k].m) b[k] = x;
        });
        return Object.values(b).map((x) => ({
          l: x.o.nm + " · " + bd(x.k),
          v: x.m,
          t: +x.a,
        }));
      },
    },
    {
      id: "cro",
      g: "h",
      e: "⏱️",
      n: "Mês do Cronometrista (mais blocos)",
      f: F.b,
      tn: "mais horas",
      fn: (p) => p.mo.map((o, i) => ({ l: MN[i], v: o.b, t: o.m })),
    },
    {
      id: "fer",
      g: "h",
      e: "🧱",
      n: "Hábito de Ferro (mesmo horário, dias seguidos)",
      f: F.d,
      tn: "mais recente",
      fn: (p) => {
        const S_ = Array.from({ length: 24 }, () => new Set());
        p.ses.forEach((x) => S_[x.h].add(x.k));
        const r = [];
        S_.forEach((s, h) =>
          runs([...s].sort(), {}).forEach((q) => {
            if (q.n > 1)
              r.push({
                l: "~" + h + "h · " + bd(q.a) + " a " + bd(q.b),
                v: q.n,
                t: +q.b.replace(/-/g, ""),
              });
          }),
        );
        return r;
      },
    },
    {
      id: "mul",
      g: "h",
      e: "🎭",
      n: "Dia mais multitarefa (matérias no mesmo dia)",
      f: F.mt,
      tn: "mais horas no dia",
      fn: (p) => {
        const m = {};
        p.SB.filter((o) => !o.gen).forEach((o) =>
          Object.keys(o.days).forEach((k) =>
            (m[k] = m[k] || new Set()).add(o.id),
          ),
        );
        return Object.keys(m).map((k) => ({
          l: DIAS[(parse(k).getDay() + 6) % 7] + " " + bd(k),
          v: m[k].size,
          t: p.D[k],
        }));
      },
    },
    {
      id: "mai",
      g: "m",
      e: "🏔️",
      n: "Maioral (mais horas acumuladas)",
      ds: "Matéria com mais horas somadas desde o seu primeiro estudo até o fim deste ano.",
      f: F.min,
      tn: "mais dias estudados",
      fn: (p) =>
        S.subjects
          .filter((s) => !cfg().gen.includes(s.id))
          .map((s) => {
            let m = 0,
              n = 0;
            Object.keys(s.days).forEach((k) => {
              if (k <= p.to && (s.days[k] || 0) > 0) {
                m += s.days[k];
                n++;
              }
            });
            return { l: s.name, v: m, t: n };
          }),
    },
    {
      id: "mat",
      g: "m",
      e: "👑",
      n: "Matéria do Ano",
      f: F.min,
      tn: "mais dias estudados",
      fn: (p) => ng(p).map((o) => ({ l: o.nm, v: o.tot, t: o.n })),
    },
    {
      id: "mco2",
      g: "m",
      e: "🧭",
      n: "Matéria mais constante",
      f: F.d,
      tn: "mais horas",
      fn: (p) => ng(p).map((o) => ({ l: o.nm, v: o.n, t: o.tot })),
    },
    {
      id: "cbk",
      g: "m",
      e: "🔁",
      n: "Comeback (voltou a ser estudada)",
      f: F.dh,
      tn: "mais horas no ano",
      fn: (p) =>
        ng(p)
          .filter((o) => o.before && o.tot > o.prevTot)
          .map((o) => ({
            l: o.nm,
            v: o.tot - o.prevTot,
            t: o.tot,
            x: hh(o.prevTot) + " → " + hh(o.tot),
          })),
    },
    {
      id: "rev",
      g: "m",
      e: "🌟",
      n: "Revelação (matéria nova do ano)",
      f: F.min,
      tn: "mais dias estudados",
      fn: (p) =>
        ng(p)
          .filter((o) => !o.before)
          .map((o) => ({ l: o.nm, v: o.tot, t: o.n })),
    },
    {
      id: "cre",
      g: "m",
      e: "📈",
      n: "Matéria em ascensão (maior crescimento % sobre o ano anterior)",
      ds: "Matéria que mais cresceu em horas, em %, sobre o ano anterior (precisa de pelo menos 10h no ano anterior).",
      f: F.pc,
      tn: "mais horas no ano",
      fn: (p) =>
        ng(p)
          .filter((o) => o.prevTot >= 600 && o.tot > o.prevTot)
          .map((o) => ({
            l: o.nm,
            v: (o.tot / o.prevTot - 1) * 100,
            t: o.tot,
            x: hh(o.prevTot) + " → " + hh(o.tot),
          })),
    },
    {
      id: "due",
      g: "m",
      e: "⚔️",
      n: "Duelo do ano (matéria que mais liderou meses)",
      ds: "Em cada mês, a matéria mais estudada leva o ponto. Vence quem liderou mais meses.",
      f: F.mo,
      tn: "mais horas no ano",
      fn: (p) => {
        const A = ng(p);
        if (A.length < 2) return [];
        const cnt = new Map();
        let N = 0;
        for (let i = 0; i < 12; i++) {
          const pre = p.Y + "-" + String(i + 1).padStart(2, "0");
          let best = null,
            bm = 0;
          A.forEach((o) => {
            let m = 0;
            Object.keys(o.days).forEach((k) => {
              if (k.slice(0, 7) === pre) m += o.days[k];
            });
            if (m > bm) {
              bm = m;
              best = o;
            }
          });
          if (best) {
            N++;
            cnt.set(best, (cnt.get(best) || 0) + 1);
          }
        }
        const r = A.filter((o) => cnt.get(o)).map((o) => ({
          l: o.nm,
          v: cnt.get(o),
          t: o.tot,
          x: "liderou " + cnt.get(o) + " de " + N + " meses",
        }));
        return r.length >= 2 ? r : [];
      },
    },
    {
      id: "qda",
      g: "m",
      e: "📉",
      n: "Queda livre (maior queda sobre o ano anterior)",
      f: F.min,
      tn: "maior volume no ano anterior",
      fn: (p) =>
        p.SB.filter((o) => !o.gen && o.prevTot > o.tot).map((o) => ({
          l: o.nm,
          v: o.prevTot - o.tot,
          t: o.prevTot,
          x: hh(o.prevTot) + " → " + hh(o.tot),
        })),
    },
    {
      id: "s1",
      g: "m",
      e: "🥇",
      n: "Matéria de Ouro do 1º semestre",
      f: F.min,
      tn: "mais dias estudados",
      fn: (p) => sem(p, true),
    },
    {
      id: "s2",
      g: "m",
      e: "🥇",
      n: "Matéria de Ouro do 2º semestre",
      f: F.min,
      tn: "mais dias estudados",
      fn: (p) => sem(p, false),
    },
    {
      id: "mmr",
      g: "m",
      e: "🏋️",
      n: "Maratona de matéria (maior dia numa matéria)",
      f: F.min,
      tn: "—",
      fn: (p) => {
        const r = [];
        ng(p).forEach((o) =>
          Object.keys(o.days).forEach((k) =>
            r.push({
              l: o.nm + " · " + bd(k),
              v: o.days[k],
              t: +k.replace(/-/g, ""),
            }),
          ),
        );
        return r;
      },
    },
    {
      id: "idi",
      g: "i",
      e: "🌍",
      n: "Idioma do Ano",
      f: F.min,
      tn: "mais dias estudados",
      fn: (p) => lg(p).map((o) => ({ l: o.nm, v: o.tot, t: o.n })),
    },
    {
      id: "idc",
      g: "i",
      e: "🗣️",
      n: "Idioma mais constante",
      f: F.d,
      tn: "mais horas",
      fn: (p) => lg(p).map((o) => ({ l: o.nm, v: o.n, t: o.tot })),
    },
    {
      id: "ipo",
      g: "i",
      e: "🎌",
      n: "Poliglota (mais idiomas no mesmo dia)",
      f: F.id,
      tn: "mais horas no dia",
      fn: (p) => {
        const m = {};
        lg(p).forEach((o) =>
          Object.keys(o.days).forEach((k) =>
            (m[k] = m[k] || new Set()).add(o.id),
          ),
        );
        return Object.keys(m).map((k) => ({
          l: DIAS[(parse(k).getDay() + 6) % 7] + " " + bd(k),
          v: m[k].size,
          t: p.D[k],
        }));
      },
    },
    {
      id: "ire",
      g: "i",
      e: "🌱",
      n: "Idioma Revelação (novo do ano)",
      f: F.min,
      tn: "mais dias estudados",
      fn: (p) =>
        lg(p)
          .filter((o) => !o.before)
          .map((o) => ({ l: o.nm, v: o.tot, t: o.n })),
    },
    {
      id: "icb",
      g: "i",
      e: "🔄",
      n: "Idioma Comeback (voltou a ser estudado)",
      f: F.dh,
      tn: "mais horas no ano",
      fn: (p) =>
        lg(p)
          .filter((o) => o.before && o.tot > o.prevTot)
          .map((o) => ({
            l: o.nm,
            v: o.tot - o.prevTot,
            t: o.tot,
            x: hh(o.prevTot) + " → " + hh(o.tot),
          })),
    },
    {
      id: "imm",
      g: "i",
      e: "📖",
      n: "Maratona de idiomas (melhor dia)",
      f: F.min,
      tn: "dia mais recente",
      fn: (p) => {
        const m = {};
        lg(p).forEach((o) =>
          Object.keys(o.days).forEach((k) => (m[k] = (m[k] || 0) + o.days[k])),
        );
        return Object.keys(m).map((k) => ({
          l: DIAS[(parse(k).getDay() + 6) % 7] + " " + bd(k),
          v: m[k],
          t: +k.replace(/-/g, ""),
        }));
      },
    },
    {
      id: "av1",
      g: "g",
      e: "🧩",
      n: "Atividade avulsa do ano (Outros, Curso…)",
      f: F.min,
      tn: "mais dias estudados",
      fn: (p) =>
        p.SB.filter((o) => o.gen && o.tot > 0).map((o) => ({
          l: o.nm,
          v: o.tot,
          t: o.n,
        })),
    },
    {
      id: "av2",
      g: "g",
      e: "📦",
      n: "Mais blocos registrados (qualquer atividade)",
      f: F.b,
      tn: "mais horas",
      fn: (p) =>
        p.SB.filter((o) => o.blocks > 0).map((o) => ({
          l: o.nm,
          v: o.blocks,
          t: o.tot,
        })),
    },
    {
      id: "fma",
      g: "f",
      e: "🧠",
      n: "Matéria com mais foco",
      f: F.st,
      tn: "mais registros",
      fn: (p) =>
        grp(
          LOGY(p).filter((x) => !cfg().gen.includes(x.sid)),
          (x) => x.sid,
        ).map(([id, a]) => ({
          l: sn(id),
          v: avg(a),
          t: a.length,
          x: pn(a.length, "registro", "registros"),
        })),
    },
    {
      id: "fme",
      g: "f",
      e: "🔆",
      n: "Mês com mais foco",
      f: F.st,
      tn: "mais registros",
      fn: (p) =>
        grp(LOGY(p), (x) => x.d.slice(5, 7)).map(([k, a]) => ({
          l: MN[+k - 1],
          v: avg(a),
          t: a.length,
          x: pn(a.length, "registro", "registros"),
        })),
    },
    {
      id: "fpe",
      g: "f",
      e: "🌤️",
      n: "Período do dia com mais concentração",
      f: F.st,
      tn: "mais registros",
      fn: (p) => {
        const N = [
          "Madrugada (0h–6h)",
          "Manhã (6h–12h)",
          "Tarde (12h–18h)",
          "Noite (18h–24h)",
        ];
        return grp(
          LOGY(p).filter((x) => x.h != null),
          (x) => (x.h < 6 ? 0 : x.h < 12 ? 1 : x.h < 18 ? 2 : 3),
        ).map(([k, a]) => ({
          l: N[k],
          v: avg(a),
          t: a.length,
          x: pn(a.length, "registro", "registros"),
        }));
      },
    },
    {
      id: "fse",
      g: "f",
      e: "💎",
      n: "Sessão mais produtiva (foco e duração)",
      f: F.st,
      tn: "maior duração",
      fn: (p) =>
        LOGY(p).map((x) => ({
          l: sn(x.sid) + " · " + bd(x.d) + (x.h != null ? " " + x.h + "h" : ""),
          v: x.f,
          t: x.m || 0,
          x: hh(x.m || 0),
        })),
    },
    {
      id: "tma",
      g: "k",
      e: "✅",
      n: "Matéria com mais tarefas concluídas",
      f: F.t,
      tn: "—",
      fn: (p) =>
        grp(
          DONE(p).filter((o) => !cfg().gen.includes(o.s.id)),
          (o) => o.s.id,
        ).map(([id, a]) => ({ l: sn(id), v: a.length, t: 0 })),
    },
    {
      id: "tme",
      g: "k",
      e: "📋",
      n: "Mês mais produtivo em tarefas",
      f: F.t,
      tn: "—",
      fn: (p) =>
        grp(DONE(p), (o) => o.x.doneAt.slice(5, 7)).map(([k, a]) => ({
          l: MN[+k - 1],
          v: a.length,
          t: 0,
        })),
    },
    {
      id: "lsu",
      g: "s",
      e: "🏅",
      n: "Maior subida de liga",
      f: F.up,
      tn: "mais horas na semana",
      fn: (p) =>
        LGH(p)
          .filter((x) => x.r === "up")
          .map((x) => ({
            l: LGN(x.from) + " → " + LGN(x.to) + " · sem. " + br(x.w),
            v: x.to - x.from,
            t: x.h,
          })),
    },
    {
      id: "lpi",
      g: "s",
      e: "📈",
      n: "Semana de pico na liga",
      f: F.min,
      tn: "—",
      fn: (p) =>
        LGH(p).map((x) => ({
          l: br(x.w) + " a " + br(addK(x.w, 5)),
          v: x.h * 60,
          t: 0,
        })),
    },
    {
      id: "lfi",
      g: "s",
      e: "🎖️",
      n: "Liga final do ano",
      f: F.lv,
      tn: "—",
      fn: (p) =>
        LGH(p)
          .slice(-1)
          .map((x) => ({ l: LGN(x.to), v: x.to, t: 0 })),
    },
    {
      id: "dfi",
      g: "s",
      e: "⛓️",
      n: "Desafio mais difícil concluído",
      f: F.rk,
      tn: "maior meta total",
      fn: (p) =>
        CHH(p)
          .filter((x) => x.res === "win")
          .map((x) => ({
            l:
              "Desafio " +
              LV[LVR[x.lvl] || 1] +
              " · " +
              br(x.start) +
              " a " +
              br(x.end),
            v: LVR[x.lvl] || 1,
            t: chTot(x),
          })),
    },
    {
      id: "dvi",
      g: "s",
      e: "🛡️",
      n: "Nível de desafio mais vencido",
      f: F.vt,
      tn: "nível mais alto",
      fn: (p) =>
        [1, 2, 3].map((r) => ({
          l: "Desafio " + LV[r],
          v: CHH(p).filter((x) => x.res === "win" && (LVR[x.lvl] || 1) === r)
            .length,
          t: r,
        })),
    },
    {
      id: "dsq",
      g: "s",
      e: "⚔️",
      n: "Maior sequência de desafios vencidos",
      f: F.vt,
      tn: "—",
      fn: (p) => {
        const r = [];
        let n = 0,
          a = null,
          b = null;
        CHH(p).forEach((x) => {
          if (x.res === "win") {
            if (!n) a = x.start;
            n++;
            b = x.end;
          } else {
            if (n) r.push({ l: br(a) + " a " + br(b), v: n, t: 0 });
            n = 0;
          }
        });
        if (n) r.push({ l: br(a) + " a " + br(b), v: n, t: 0 });
        return r;
      },
    },
    {
      id: "lzm",
      g: "s",
      e: "😴",
      n: "Mês que mais rendeu lazer",
      f: F.min,
      tn: "—",
      fn: (p) =>
        mcount(
          LED(p).filter((x) => x.min > 0 && x.type !== "loan"),
          (x) => fmt(new Date(x.t)),
          (x) => x.min,
        ).map((o, i) => ({ l: MN[i], v: o.v, t: 0 })),
    },
    {
      id: "lzd",
      g: "s",
      e: "🧘",
      n: "Mês mais disciplinado (menor perda por ociosidade)",
      f: F.min,
      asc: 1,
      tn: "mais lazer ganho",
      fn: (p) => {
        const L = LED(p),
          K = (x) => fmt(new Date(x.t)),
          g = mcount(
            L.filter((x) => x.type === "gain" && x.min > 0),
            K,
            (x) => x.min,
          ),
          i2 = mcount(
            L.filter((x) => x.type === "idle" && x.min < 0),
            K,
            (x) => -x.min,
          );
        return g
          .map((o, i) => ({ l: MN[i], v: i2[i].v, t: o.v }))
          .filter((c) => c.t > 0);
      },
    },
    {
      id: "lzu",
      g: "s",
      e: "🛋️",
      n: "Maior descanso do ano",
      f: F.min,
      tn: "—",
      fn: (p) =>
        LED(p)
          .filter((x) => x.type === "use" && x.min < 0)
          .map((x) => ({
            l: bd(fmt(new Date(x.t))) + " " + hm(new Date(x.t)),
            v: -x.min,
            t: 0,
          })),
    },
    {
      id: "elo",
      g: "s",
      e: "🪙",
      n: "Mês com mais Elos ganhos",
      f: F.el,
      tn: "—",
      fn: (p) => {
        const o = Array(12).fill(0);
        Object.entries((S.elos && S.elos.h) || {}).forEach(([k, v]) => {
          if (k >= p.from && k <= p.to) o[+k.slice(5, 7) - 1] += Math.max(0, v);
        });
        return o.map((v, i) => ({ l: MN[i], v, t: 0 }));
      },
    },
    {
      id: "loj",
      g: "s",
      e: "🛒",
      n: "Item mais comprado na Loja",
      f: F.cp,
      tn: "—",
      fn: (p) =>
        grp(
          ((S.shop && S.shop.buy) || []).filter((x) => {
            const k = fmt(new Date(x.t));
            return k >= p.from && k <= p.to;
          }),
          (x) => x.id,
        ).map(([id, a]) => ({
          l: SHN[id] || String(id).toUpperCase(),
          v: a.length,
          t: 0,
        })),
    },
    {
      id: "xpl",
      g: "s",
      e: "📈",
      n: "Sequência com maior nível de XP (estimado)",
      ds: "Cada sequência de dias seguidos de estudo acumula XP (100 XP por hora estudada). Vence a sequência que chegou ao maior nível.",
      f: F.lv,
      tn: "mais XP",
      fn: (p) =>
        p.R.map((r) => {
          const xp = (r.m / 60) * 100;
          return {
            l: "Sequência iniciada em " + bd(r.a),
            v: lvOf(xp),
            t: xp,
            x: Math.round(xp) + " XP",
          };
        }),
    },
  ];
  const CBY = {};
  CATS.forEach((c) => (CBY[c.id] = c));

  /* ---------- Estudante do Ano, recordes e construção do resultado ---------- */
  const HK = [
    ["m", "Horas", "min"],
    ["d", "Dias estudados", "d"],
    ["st", "Maior streak", "d"],
    ["b", "Blocos", "b"],
  ];
  function hero(Y, to) {
    const S_ = yrs().map((y) => ({ y, s: P(y, y === Y ? to : toFor(y)).stat })),
      mx = (k) => Math.max(1, ...S_.map((o) => o.s[k])),
      sc = (o) =>
        Math.round(
          (HK.reduce((a, [k]) => a + o.s[k] / mx(k), 0) / HK.length) * 100,
        ),
      me = S_.find((o) => o.y === Y);
    return {
      sc: sc(me),
      rk:
        S_.slice()
          .sort((a, b) => sc(b) - sc(a))
          .findIndex((o) => o.y === Y) + 1,
      n: S_.length,
      p: HK.map(([k, n, f]) => ({ n, f, v: me.s[k], mx: mx(k) })),
    };
  }
  /* Todos os recordes que podem ser quebrados entram na contagem. */
  const RM = [
    ["day", "Maratona (melhor dia)", "min"],
    ["wk", "Melhor semana", "min"],
    ["mon", "Melhor mês", "min"],
    ["st", "Maior streak", "d"],
    ["blk", "Maior bloco contínuo", "min"],
    ["m", "Ano com mais horas", "min"],
    ["d", "Ano com mais dias estudados", "d"],
    ["b", "Ano com mais blocos", "b"],
    ["cst", "Constância (15 min/dia)", "d"],
    ["pol", "Polímata (matérias num dia)", "mt"],
    ["iron", "Hábito de ferro", "d"],
    ["sst", "Maior streak por matéria", "d"],
    ["avg", "Maior média por dia estudado", "md"],
    ["fav", "Matéria com mais horas no ano", "min"],
    ["tp", "Tópicos concluídos no ano", "t"],
    ["lvl", "Recorde de nível", "lv"],
  ];
  function records(Y, to) {
    const ys = yrs().filter((y) => y < Y);
    if (!ys.length) return [];
    const me = P(Y, to).stat,
      r = [];
    RM.forEach(([k, n, f]) => {
      const pm = Math.max(0, ...ys.map((y) => P(y, toFor(y)).stat[k]));
      if (pm > 0 && me[k] > pm) r.push({ n, f, v: me[k], p: pm });
    });
    return r.sort((a, b) => b.v / b.p - a.v / a.p);
  }
  function build(Y, to) {
    const p = P(Y, to),
      out = [];
    CATS.forEach((c) => {
      let a;
      try {
        a = c.fn(p) || [];
      } catch (e) {
        console.error("Awards", c.id, e);
        a = [];
      }
      a = a.filter((x) => x && isFinite(x.v) && (x.v > 0 || c.asc));
      if (!a.length) return;
      a.sort(
        (x, y) => (c.asc ? x.v - y.v : y.v - x.v) || (y.t || 0) - (x.t || 0),
      );
      out.push({
        id: c.id,
        n: a.slice(0, 5).map((x) => ({ l: x.l, v: x.v, x: x.x || "" })),
      });
    });
    return {
      v: 4,
      Y,
      to,
      at: Date.now(),
      c: out,
      stat: p.stat,
      hero: p.stat.m > 0 ? hero(Y, to) : null,
      rec: records(Y, to),
    };
  }
  function resFor(Y) {
    const a = cfg(),
      C = cerDate(Y),
      t = fmt(now()),
      cut = cutoff(Y),
      fr = frzDate(Y),
      gk = a.gen.join(",") + "|" + a.lang.join(",");
    if (t >= C) {
      if (!a.res[Y] || a.res[Y].v !== 4) {
        a.res[Y] = build(Y, cut);
        save();
      }
      return { st: "final", R: a.res[Y], C };
    }
    const to = t >= fr ? mnS(addK(fr, -1), cut) : mnS(t, cut);
    return {
      st: t >= fr ? "frozen" : "live",
      R: memo("b" + Y + "|" + to + "|" + gk, () => build(Y, to)),
      C,
      fr,
      to,
    };
  }

  /* ---------- P e S ao lado do vencedor ----------
     P = quantas vezes esse vencedor já ganhou ESTA categoria (contando o ano Y).
     S = quantos anos seguidos ele vem ganhando, terminando em Y (só é mostrado a partir de 2).
     Só vale para vencedores que podem se repetir; rótulos com data (ex.: "Sábado 12/03") nunca repetem e ficam sem selo.
     Calculado na hora a partir dos resultados já salvos dos anos encerrados (nada novo é salvo). */
  function wins(Y, c) {
    const w = c.n && c.n[0];
    if (!w || !w.l || /\d{1,2}\/\d{1,2}/.test(w.l)) return null;
    const won = (y) => {
      const r = resFor(y);
      if (r.st !== "final") return false;
      const k = r.R.c.find((x) => x.id === c.id);
      return !!(k && k.n[0] && k.n[0].l === w.l);
    };
    let P = 0,
      S = 0,
      run = true;
    yrs()
      .filter((y) => y <= Y)
      .reverse()
      .forEach((y) => {
        if (won(y)) {
          P++;
          if (run) S++;
        } else run = false;
      });
    const H = yrs().filter((y) => {
      if (y >= Y) return false;
      const r = resFor(y);
      return r.st === "final" && r.R.c.some((x) => x.id === c.id);
    }).length;
    return { P, S, H };
  }
  const badge = (Y, c) => {
    const t = wins(Y, c);
    return t && t.P
      ? "P" +
          t.P +
          (t.S >= 2 ? " · S" + t.S : "") +
          (t.P === 1 && t.H > 0 ? " · 🆕 1ª vez" : "")
      : "";
  };

  /* ---------- 🎤 Comentário do apresentador (só na cerimônia; regras fixas, sem IA) ---------- */
  const say = (Y, c) => {
    const t = wins(Y, c),
      n = c.n || [];
    if (t) {
      if (t.S >= 2) return "De novo! " + t.S + "º ano seguido no topo.";
      if (t.P >= 2)
        return "Voltou ao topo! Já são " + t.P + " vitórias nesta categoria.";
      if (t.P === 1 && t.H > 0) return "Novo nome no topo desta categoria!";
    }
    if (n.length > 1 && n[1].v > 0) {
      if (n[0].v >= 2 * n[1].v)
        return "Atropelou: mais que o dobro do 2º lugar!";
      if (n[0].v !== n[1].v && (n[0].v - n[1].v) / n[0].v <= 0.03)
        return "Disputa apertada: venceu por pouco!";
    }
    return "";
  };
  /* ---------- 📈 Comparação com o ano anterior (Estudante do Ano; só resultado final) ---------- */
  const cmpHtml = (R) => {
    const Y = R.Y,
      st = R.stat;
    if (!st || !yrs().includes(Y - 1)) return "";
    const r0 = resFor(Y - 1);
    if (r0.st !== "final" || !r0.R.stat) return "";
    const f = (cur, prev, nm) => {
      if (!(prev > 0)) return "";
      const d = Math.round((cur / prev - 1) * 100);
      return (d > 0 ? "▲ +" + d : d < 0 ? "▼ " + d : "= 0") + "% " + nm;
    };
    const parts = [
      f(st.m, r0.R.stat.m, "horas"),
      f(st.d, r0.R.stat.d, "dias estudados"),
    ].filter(Boolean);
    return parts.length
      ? `<div class="aw-m">${parts.join(" · ")} vs ${Y - 1}</div>`
      : "";
  };

  /* ---------- Maiores vencedores da noite ----------
     Classificação única de quem levou mais prêmios. Só entram 3 tipos de vencedor: dia da semana, mês e matéria
     (idiomas contam como matéria). "Mesmo vencedor" = mesmo rótulo (ex.: "Terça", "Março", "Matemática").
     Só entra quem levou 2+ prêmios. Calculado a partir de R.c (nada novo é salvo). */
  const TOPN = 5;
  const kindOf = (l) =>
    WDN.includes(l)
      ? "Dia da semana"
      : MN.includes(l)
        ? "Mês"
        : S.subjects.some((s) => s.name === l)
          ? "Matéria"
          : "";
  function tally(R) {
    const m = new Map();
    R.c.forEach((c, i) => {
      const w = c.n && c.n[0];
      if (!w || !w.l || !CBY[c.id]) return;
      const k = kindOf(w.l);
      if (!k) return;
      const e = m.get(w.l) || { l: w.l, k, cats: [], i };
      e.cats.push(c.id);
      m.set(w.l, e);
    });
    return [...m.values()];
  }
  function topWinners(R) {
    return tally(R)
      .filter((e) => e.cats.length >= 2)
      .sort((a, b) => b.cats.length - a.cats.length || a.i - b.i)
      .slice(0, TOPN);
  }
  function topCards(T) {
    return `<div class="aw-sc"><table><thead><tr><th>#</th><th>Vencedor</th><th>Tipo</th><th>Prêmios</th><th>Categorias</th></tr></thead><tbody>${T.map(
      (e, i) =>
        `<tr><td>${["🥇", "🥈", "🥉"][i] || i + 1 + "º"}</td><td><b>${esc(e.l)}</b></td><td>${e.k}</td><td><b>${e.cats.length}</b></td><td><span class="sub">${e.cats.map((id) => CBY[id].e + " " + esc(CBY[id].n)).join(" · ")}</span></td></tr>`,
    ).join("")}</tbody></table></div>`;
  }
  function topHtml(R) {
    const T = topWinners(R);
    return T.length
      ? `<div class="aw-sec"><h2>🏅 Maiores vencedores da noite</h2>${topCards(T)}</div>`
      : "";
  }
  /* itens da cerimônia: categorias → Estudante do Ano → maiores vencedores (só se houver) */
  const cerItems = (R) =>
    (R.stat ? [{ intro: 1 }] : []).concat(
      R.c,
      [{ hero: 1 }],
      topWinners(R).length ? [{ top: 1 }] : [],
      chalData(R).length ? [{ chal: 1 }] : [],
    );

  /* ---------- Resumo de abertura, gráficos e desafios (calculados na hora; nada novo é salvo) ---------- */
  const MI = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
  const hr = (v) => Math.round(v / 60) + "h";
  const barsHtml = (vals, labels, hi) => {
    const mx = Math.max(1, ...vals);
    return `<div style="display:flex;align-items:flex-end;gap:4px;height:130px;margin:10px 0 2px">${vals
      .map((v, i) => {
        const h = Math.max(2, Math.round((v / mx) * 82));
        return `<div style="flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%" title="${esc(labels[i])}: ${hh(v)}"><span style="font-size:.62rem;opacity:.8;white-space:nowrap">${v > 0 ? hr(v) : ""}</span><div style="width:100%;height:${h}%;border-radius:6px 6px 0 0;background:${i === hi ? "var(--flame)" : "var(--track)"}"></div></div>`;
      })
      .join(
        "",
      )}</div><div style="display:flex;gap:4px">${labels.map((l, i) => `<span style="flex:1;text-align:center;font-size:.7rem;${i === hi ? "font-weight:800" : "opacity:.7"}">${esc(l)}</span>`).join("")}</div>`;
  };
  function monthsHtml(Y, to) {
    const v = P(Y, to).mo.map((o) => o.m),
      mx = Math.max(0, ...v);
    if (mx <= 0) return "";
    const hi = v.indexOf(mx);
    return `<div class="aw-sec"><h2>📊 Horas por mês</h2>${barsHtml(v, MI, hi)}<div class="aw-m">Melhor mês: <b>${MN[hi]}</b> · ${hh(mx)}</div></div>`;
  }
  function hofChart(ys) {
    if (ys.length < 2) return "";
    const v = ys.map((y) => (resFor(y).R.stat || {}).m || 0),
      mx = Math.max(0, ...v);
    if (mx <= 0) return "";
    const hi = v.indexOf(mx);
    return `<div class="aw-sec"><h2>📊 Horas por ano</h2>${barsHtml(v, ys.map(String), hi)}<div class="aw-m">Melhor ano: <b>${ys[hi]}</b> · ${hh(mx)}</div></div>`;
  }
  /* ---------- 🎬 Seu ano em 60 segundos · Wrapped v2 ----------
     Slides em formato story (9:16). Toque nas laterais ou deslize para navegar, segure para pausar.
     Tipografia em cqw (escala com o cartão) + autoajuste (data-fit) + escala de segurança: nada é cortado. */
  const WRN = ["Aurora", "Tradicional"],
    WRC = ["#8b6cff", "#1ed760"],
    WR = { t: 0, i: 0, paused: false, t0: 0, rem: 0, keep: null, ro: null },
    WR_DUR = 7000;
  const wrSt = () => {
    const v = +cfg().wrs;
    return v >= 0 && v < WRN.length ? v : 0;
  };
  const wrPick = () =>
    `<div class="wr-pick"><span class="sub">Estilo do resumo</span>${WRN.map((n, k) => `<button class="${k === wrSt() ? "on" : ""}" data-aw="wrs" data-v="${k}" style="--sw:${WRC[k]}"><i></i>${n}</button>`).join("")}</div>`;
  function wrCss() {
    if (document.getElementById("aw-wr-css")) return;
    const s = document.createElement("style");
    s.id = "aw-wr-css";
    s.textContent = `
.wr-wrap{position:relative;display:flex;justify-content:center;width:100%;isolation:isolate;margin:4px auto}
.wr-glow{position:absolute;inset:8% 10%;z-index:-1;border-radius:50%;background:radial-gradient(closest-side,var(--g,#6d4aff),transparent);filter:blur(46px);opacity:.6;transition:background 1s}
#aw-wr{--dsp:"Bricolage Grotesque","DM Sans",system-ui,sans-serif;--bg:#07060d;--fg:#fff;--fg2:rgba(255,255,255,.78);--gl:rgba(255,255,255,.09);--gb:rgba(255,255,255,.18);
position:relative;width:min(100%,400px,calc(78vh*.5625));aspect-ratio:9/16;border-radius:28px;overflow:hidden;isolation:isolate;container-type:size;color:var(--fg);background:var(--bg);font-family:"DM Sans",system-ui,sans-serif;box-shadow:0 30px 70px rgba(0,0,0,.55),0 0 0 1px rgba(255,255,255,.1);user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
#aw-wr:after{content:"";position:absolute;inset:0;z-index:8;pointer-events:none;opacity:.2;mix-blend-mode:overlay;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E")}
#aw-wr *{box-sizing:border-box}
/* slides */
#aw-wr .wr-s{position:absolute;inset:0;visibility:hidden;opacity:0;overflow:hidden;pointer-events:none;z-index:2;--c1:var(--p1);--c2:var(--p2);--c3:var(--p3);--ac:var(--p4);--inkc:var(--ac);transition:opacity .55s ease,transform .55s cubic-bezier(.3,.7,.2,1),filter .55s,visibility 0s .55s}
#aw-wr .wr-s.on{visibility:visible;opacity:1;z-index:3;transition-delay:0s;animation:wr-enter .75s cubic-bezier(.2,.8,.2,1) both}
#aw-wr .wr-s.out{visibility:visible;opacity:0;z-index:2;transform:translateX(-8%) scale(.94);filter:blur(5px);transition-delay:0s}
#aw-wr.rev .wr-s.out{transform:translateX(8%) scale(.94)}
#aw-wr.rev .wr-s.on{animation-name:wr-enter-r}
#aw-wr .wr-s:before{content:"";position:absolute;inset:-25%;pointer-events:none;background:radial-gradient(40% 32% at 22% 18%,var(--c1),transparent 70%),radial-gradient(38% 30% at 82% 44%,var(--c2),transparent 70%),radial-gradient(58% 42% at 40% 100%,var(--c3),transparent 72%);opacity:.92}
#aw-wr .wr-s.on:before{animation:wr-mesh 16s ease-in-out infinite alternate}
#aw-wr .wr-s:after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(0,0,0,.45),transparent 24%,transparent 56%,rgba(0,0,0,.6))}
#aw-wr .wr-c{position:absolute;inset:0;z-index:3;padding:19cqw 7cqw 12cqw;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3.4cqw;text-align:center;transform:scale(var(--k,1))}
#aw-wr .wr-c>*{max-width:100%;min-width:0}
#aw-wr .wr-fx{position:absolute;inset:0;z-index:1;pointer-events:none;overflow:hidden}
#aw-wr .wr-fx b{position:absolute;bottom:-4cqw;left:var(--x);width:var(--s);height:var(--s);border-radius:50%;background:#fff;opacity:0;animation:wr-rise var(--t) var(--d) linear infinite}
/* texto */
#aw-wr .wr-k{font:800 3.2cqw/1 var(--dsp);letter-spacing:.2em;text-transform:uppercase;padding:2.3cqw 4.2cqw;border-radius:99px;background:var(--gl);border:1px solid var(--gb);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);overflow-wrap:anywhere}
#aw-wr .wr-b{--fs:12.5cqw;font:800 var(--fs)/1.04 var(--dsp);letter-spacing:-.035em;width:100%;overflow-wrap:normal;text-wrap:balance;text-shadow:0 .6cqw 5cqw rgba(0,0,0,.35)}
#aw-wr .wr-b.brk,#aw-wr .wr-num.brk{overflow-wrap:anywhere}
#aw-wr .wr-num{--fs:27cqw;font:800 var(--fs)/.92 var(--dsp);letter-spacing:-.06em;font-variant-numeric:tabular-nums;max-width:100%;background:linear-gradient(180deg,#fff 15%,var(--ac));-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 1.2cqw 4cqw rgba(0,0,0,.35))}
#aw-wr .wr-num small{font-size:.34em;margin-left:.15em;font-weight:800;letter-spacing:0}
#aw-wr .wr-sm{font:500 4.3cqw/1.4 "DM Sans",system-ui,sans-serif;color:var(--fg2);max-width:92%;text-wrap:pretty}
#aw-wr .wr-sm b{color:var(--fg);font-weight:800}
#aw-wr .wr-em{font-size:15cqw;line-height:1}
#aw-wr .wr-row{width:100%;padding:3cqw 4.5cqw;border-radius:4.5cqw;background:var(--gl);border:1px solid var(--gb);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);font:700 4.1cqw/1.3 var(--dsp);overflow-wrap:anywhere}
#aw-wr .wr-dot{display:inline-block;width:3.2cqw;height:3.2cqw;border-radius:50%;margin-right:2.4cqw;vertical-align:-.2cqw}
#aw-wr .wr-tiles{display:grid;grid-template-columns:1fr 1fr;gap:2.6cqw;width:100%}
#aw-wr .wr-tile{padding:4cqw 3cqw;border-radius:4.5cqw;background:var(--gl);border:1px solid var(--gb);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);display:flex;flex-direction:column;gap:1.4cqw;align-items:center;justify-content:center;min-width:0}
#aw-wr .wr-tile b{--fs:8cqw;font:800 var(--fs)/1.05 var(--dsp);letter-spacing:-.03em;max-width:100%;overflow-wrap:anywhere}
#aw-wr .wr-tile span{font:600 3.1cqw/1.25 "DM Sans",sans-serif;color:var(--fg2);overflow-wrap:anywhere}
#aw-wr .wr-tile.w2{grid-column:1/-1}
/* entradas */
#aw-wr .on .wu{animation:wr-up .75s cubic-bezier(.2,.8,.2,1) both}
#aw-wr .on .wp{animation:wr-pop .9s cubic-bezier(.2,1.3,.4,1) both}
#aw-wr .on .wd1{animation-delay:.15s}#aw-wr .on .wd2{animation-delay:.5s}#aw-wr .on .wd3{animation-delay:.9s}#aw-wr .on .wd4{animation-delay:1.35s}#aw-wr .on .wd5{animation-delay:1.8s}#aw-wr .on .wd6{animation-delay:2.2s}
/* heatmap */
#aw-wr .wr-hm{display:grid;gap:.9cqw;width:100%}
#aw-wr .wr-hr{display:grid;grid-template-columns:5.2cqw repeat(31,1fr);gap:.6cqw;align-items:center}
#aw-wr .wr-hr em{font:700 2.5cqw var(--dsp);font-style:normal;opacity:.7;text-align:left}
#aw-wr .wr-hr i{aspect-ratio:1;border-radius:32%;background:rgba(255,255,255,.08)}
#aw-wr .wr-hr i.l1{background:color-mix(in srgb,var(--inkc) 32%,transparent)}#aw-wr .wr-hr i.l2{background:color-mix(in srgb,var(--inkc) 58%,transparent)}#aw-wr .wr-hr i.l3{background:color-mix(in srgb,var(--inkc) 82%,transparent)}#aw-wr .wr-hr i.l4{background:var(--inkc);box-shadow:0 0 1.4cqw var(--inkc)}
#aw-wr .on .wr-hr i{animation:wr-cell .45s calc(.35s + var(--n)*.0032s) both}
/* calendário do dia mais insano */
#aw-wr .wr-cal{width:46cqw;border-radius:5cqw;background:#fff;color:#14101f;overflow:hidden;box-shadow:0 3cqw 8cqw rgba(0,0,0,.45);transform-origin:50% 0}
#aw-wr .on .wr-cal{animation:wr-drop .9s .3s cubic-bezier(.2,1.2,.4,1) both}
#aw-wr .wr-cal b{display:block;background:linear-gradient(135deg,#ff4d4d,#c2185b);color:#fff;font:800 3.8cqw var(--dsp);letter-spacing:.22em;padding:2.4cqw;text-transform:uppercase}
#aw-wr .wr-cal strong{display:block;font:800 22cqw/1 var(--dsp);padding:2.4cqw 0 0;letter-spacing:-.04em}
#aw-wr .wr-cal span{display:block;font:700 3.5cqw var(--dsp);padding:0 2cqw 3.4cqw;color:#6b6480}
/* corrente / chama */
#aw-wr .wr-flame{font-size:17cqw;line-height:1;filter:drop-shadow(0 0 5cqw #ff7a00);animation:wr-fl 1.1s ease-in-out infinite alternate}
#aw-wr .wr-chain{display:flex;justify-content:center;flex-wrap:wrap;padding-left:2.2cqw;row-gap:1.6cqw}
#aw-wr .wr-lk{width:9cqw;height:5.4cqw;margin-left:-2.2cqw;border:1.1cqw solid var(--ac);border-radius:99px;opacity:.95}
#aw-wr .on .wr-lk{animation:wr-lk .5s calc(.6s + var(--n)*.09s) both}
/* gráficos */
#aw-wr .wr-bars{display:flex;align-items:flex-end;gap:1.5cqw;height:36cqw;width:100%;padding-top:5cqw}
#aw-wr .wr-bars i{position:relative;flex:1;height:var(--h);border-radius:1.6cqw 1.6cqw .5cqw .5cqw;background:linear-gradient(180deg,rgba(255,255,255,.7),rgba(255,255,255,.2));transform-origin:bottom}
#aw-wr .wr-bars i.hi{background:linear-gradient(180deg,#fff,var(--ac));box-shadow:0 0 5cqw var(--ac)}
#aw-wr .wr-bars u{position:absolute;bottom:100%;left:50%;transform:translateX(-50%);margin-bottom:1cqw;font:800 3.1cqw var(--dsp);text-decoration:none;white-space:nowrap}
#aw-wr .on .wr-bars i{animation:wr-grow .8s calc(.5s + var(--n)*.07s) cubic-bezier(.2,.9,.3,1) both}
#aw-wr .wr-lb{display:flex;gap:1.5cqw;width:100%;font:700 2.9cqw var(--dsp);opacity:.8}#aw-wr .wr-lb span{flex:1}
#aw-wr .wr-rad{position:relative;width:76cqw;height:76cqw}
#aw-wr .wr-rad svg{width:100%;height:100%;overflow:visible}
#aw-wr .wr-rad rect{fill:rgba(255,255,255,.42);transform-box:fill-box;transform-origin:50% 100%}
#aw-wr .wr-rad rect.hi{fill:var(--ac);filter:drop-shadow(0 0 1.6cqw var(--ac))}
#aw-wr .wr-rad text{fill:currentColor;opacity:.7;font:700 7px var(--dsp)}
#aw-wr .on .wr-rad rect{animation:wr-grow .8s calc(.4s + var(--n)*.045s) cubic-bezier(.2,.9,.3,1) both}
#aw-wr .wr-rc{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none}
#aw-wr .wr-rc b{font:800 12cqw/1 var(--dsp);letter-spacing:-.05em}#aw-wr .wr-rc span{font:600 3cqw var(--dsp);opacity:.75;margin-top:1cqw}
#aw-wr .wr-rk{position:relative;width:100%;display:grid;grid-template-columns:7cqw 1fr auto;gap:2.6cqw;align-items:center;text-align:left;padding:3cqw 4cqw 4.2cqw;border-radius:4cqw;background:var(--gl);border:1px solid var(--gb);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);overflow:hidden}
#aw-wr .wr-rk em{font:800 3.6cqw var(--dsp);font-style:normal;width:6.6cqw;height:6.6cqw;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.16)}
#aw-wr .wr-k + .wr-rk em{background:var(--ac);color:#111}
#aw-wr .wr-rk span{font:700 4cqw/1.2 var(--dsp);overflow-wrap:anywhere;min-width:0}
#aw-wr .wr-rk b{font:800 3.8cqw var(--dsp);white-space:nowrap}
#aw-wr .wr-rk i{position:absolute;left:0;bottom:0;height:1.3cqw;width:var(--w);background:var(--sc,var(--ac));transform-origin:left;box-shadow:0 0 3cqw var(--sc,var(--ac))}
#aw-wr .on .wr-rk i{animation:wr-growx 1s calc(.7s + var(--n)*.25s) cubic-bezier(.2,.9,.3,1) both}
#aw-wr .wr-st{font:800 12cqw/1 var(--dsp);letter-spacing:.6cqw;background:linear-gradient(90deg,var(--ac) var(--f),rgba(255,255,255,.22) var(--f));-webkit-background-clip:text;background-clip:text;color:transparent}
#aw-wr .wr-cmp{display:flex;gap:7cqw;align-items:flex-end;height:38cqw;justify-content:center}
#aw-wr .wr-cb{width:20cqw;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:1.4cqw;font:800 3.4cqw var(--dsp)}
#aw-wr .wr-cb i{display:block;width:100%;height:var(--h);border-radius:3cqw 3cqw 1cqw 1cqw;background:rgba(255,255,255,.35);transform-origin:bottom}
#aw-wr .wr-cb.me i{background:linear-gradient(180deg,#fff,var(--ac));box-shadow:0 0 6cqw var(--ac)}
#aw-wr .wr-cb span{font-weight:600;opacity:.8}
#aw-wr .on .wr-cb i{animation:wr-grow .9s .6s cubic-bezier(.2,.9,.3,1) both}
#aw-wr .wr-id{position:relative;width:78%;padding:8cqw 5cqw;border-radius:6cqw;overflow:hidden;background:linear-gradient(145deg,rgba(255,255,255,.22),rgba(255,255,255,.05));border:1px solid var(--gb);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);box-shadow:0 5cqw 12cqw rgba(0,0,0,.45);display:flex;flex-direction:column;align-items:center;gap:3cqw}
#aw-wr .wr-id:after{content:"";position:absolute;inset:-50%;background:linear-gradient(105deg,transparent 42%,rgba(255,255,255,.38) 50%,transparent 58%);animation:wr-sh 3.8s ease-in-out infinite;pointer-events:none}
#aw-wr .wr-logo{width:13cqw;height:13cqw;border-radius:4cqw;display:grid;place-items:center;background:var(--gl);border:1px solid var(--gb);backdrop-filter:blur(10px)}
#aw-wr .wr-logo svg{width:7.4cqw;height:7.4cqw}
#aw-wr .wr-cf{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:2}
#aw-wr .wr-cf i{position:absolute;top:-6cqw;left:var(--x);width:2.2cqw;height:3.6cqw;background:var(--cc);border-radius:.5cqw;opacity:0}
#aw-wr .on .wr-cf i{animation:wr-fall var(--t) var(--d) ease-in infinite}
#aw-wr .wr-btns{display:flex;flex-direction:column;gap:2.4cqw;width:100%;align-items:center}
#aw-wr .wr-btn{pointer-events:auto;cursor:pointer;font:800 4cqw var(--dsp);padding:3.2cqw 6cqw;border-radius:99px;border:0;background:#fff;color:#1b1030;box-shadow:0 2cqw 6cqw rgba(0,0,0,.3);transition:transform .2s}
#aw-wr .wr-btn:hover{transform:translateY(-.4cqw) scale(1.03)}
#aw-wr .wr-btn.g{background:var(--gl);color:var(--fg);border:1px solid var(--gb);box-shadow:none;backdrop-filter:blur(10px)}
/* chrome */
#aw-wr .wr-top{position:absolute;top:0;left:0;right:0;z-index:6;padding:3.6cqw 4.4cqw 0;pointer-events:none}
#aw-wr .wr-pg{display:flex;gap:1.1cqw}
#aw-wr .wr-pg i{flex:1;height:.9cqw;min-height:3px;border-radius:9px;background:rgba(255,255,255,.25);overflow:hidden;position:relative}
#aw-wr .wr-pg i.done:after,#aw-wr .wr-pg i.cur:after{content:"";position:absolute;inset:0;background:var(--fg)}
#aw-wr .wr-pg i.cur:after{right:auto;width:0;animation:wr-fill var(--dur,7s) linear forwards}
#aw-wr.wr-paused .wr-pg i.cur:after{animation-play-state:paused}
#aw-wr .wr-hd{display:flex;justify-content:space-between;align-items:center;margin-top:3cqw}
#aw-wr .wr-lg{display:flex;gap:1.8cqw;align-items:center;font:800 3.4cqw var(--dsp);letter-spacing:.06em}
#aw-wr .wr-lg svg{width:5cqw;height:5cqw}
#aw-wr .wr-pb{pointer-events:auto;width:8cqw;height:8cqw;border-radius:50%;border:1px solid var(--gb);background:var(--gl);color:var(--fg);backdrop-filter:blur(10px);cursor:pointer;display:grid;place-items:center;padding:0;opacity:.8}
#aw-wr .wr-pb:hover{opacity:1}#aw-wr .wr-pb svg{width:3.4cqw;height:3.4cqw;fill:currentColor}#aw-wr .wr-pb .i2{display:none}#aw-wr.wr-paused .wr-pb .i1{display:none}#aw-wr.wr-paused .wr-pb .i2{display:block}
#aw-wr .wr-ft{position:absolute;left:0;right:0;bottom:3.6cqw;z-index:6;display:flex;justify-content:center;gap:2.4cqw;font:700 2.7cqw var(--dsp);letter-spacing:.16em;text-transform:uppercase;opacity:.6;pointer-events:none}
#aw-wr .wr-z{position:absolute;top:17cqw;bottom:0;z-index:1;cursor:pointer;touch-action:pan-y}#aw-wr .wr-z.l{left:0;width:32%}#aw-wr .wr-z.r{right:0;width:68%}
/* animações */
@keyframes wr-enter{from{opacity:0;transform:translateX(9%) scale(1.05)}to{opacity:1;transform:none}}
@keyframes wr-enter-r{from{opacity:0;transform:translateX(-9%) scale(1.05)}to{opacity:1;transform:none}}
@keyframes wr-mesh{from{transform:translate(-4%,-3%) rotate(0) scale(1)}to{transform:translate(5%,4%) rotate(14deg) scale(1.14)}}
@keyframes wr-up{from{opacity:0;transform:translateY(5cqw);filter:blur(6px)}to{opacity:1;transform:none;filter:none}}
@keyframes wr-pop{0%{opacity:0;transform:scale(.4) rotate(-5deg)}60%{opacity:1;transform:scale(1.1) rotate(1.5deg)}100%{opacity:1;transform:none}}
@keyframes wr-grow{from{transform:scaleY(0)}to{transform:scaleY(1)}}
@keyframes wr-growx{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes wr-fill{to{width:100%}}
@keyframes wr-cell{from{opacity:0;transform:scale(.2)}to{opacity:1;transform:none}}
@keyframes wr-drop{from{opacity:0;transform:perspective(60cqw) rotateX(-70deg)}to{opacity:1;transform:none}}
@keyframes wr-fl{from{transform:scale(1) rotate(-3deg)}to{transform:scale(1.1) rotate(3deg)}}
@keyframes wr-lk{from{opacity:0;transform:translateY(-3cqw) scale(.5)}to{opacity:.95;transform:none}}
@keyframes wr-sh{0%{transform:translateX(-60%)}60%,100%{transform:translateX(60%)}}
@keyframes wr-rise{0%{opacity:0;transform:translateY(0)}15%{opacity:.5}100%{opacity:0;transform:translateY(-160cqw)}}
@keyframes wr-fall{0%{opacity:0;transform:translateY(0) rotate(0)}10%{opacity:1}100%{opacity:.9;transform:translateY(175cqw) rotate(560deg)}}
@keyframes wr-bg{from{background-position:0 0}to{background-position:0 100%}}
@keyframes wr-drift{from{transform:translate(0,0) scale(1)}to{transform:translate(-26px,30px) scale(1.15)}}
@keyframes wr-grid{to{background-position:0 8cqw,8cqw 0}}
@media (max-width:520px){#aw-wr{width:min(100%,calc(78vh*.5625))}}
@media (prefers-reduced-motion:reduce){#aw-wr *{animation-duration:.01s!important;animation-delay:0s!important;transition:none!important}}`;
    document.head.appendChild(s);
  }
  function wrCount(el) {
    const to = +el.dataset.cu,
      fm = el.dataset.fm,
      pf = el.dataset.pf || "",
      sf = el.dataset.sf || "",
      t0 = performance.now() + 450,
      D = 1700;
    const put = (v) => {
      el.textContent =
        pf +
        (fm === "hm"
          ? hh(Math.round(v))
          : Math.round(v).toLocaleString("pt-BR")) +
        sf;
    };
    put(0);
    const step = (t) => {
      if (!document.contains(el)) return;
      const k = Math.max(0, Math.min(1, (t - t0) / D));
      put(to * (1 - Math.pow(1 - k, 4)));
      if (k < 1 && el.closest(".wr-s.on")) requestAnimationFrame(step);
      else put(to);
    };
    requestAnimationFrame(step);
  }
  /* autoajuste: reduz fontes que não cabem e, se o conjunto ainda passar da altura do slide, reduz o conteúdo todo */
  function wrFit(root) {
    if (!root || !root.isConnected || !root.clientWidth) return;
    root.querySelectorAll(".wr-s").forEach((s) => {
      const c = s.querySelector(".wr-c");
      if (!c) return;
      c.style.setProperty("--k", 1);
      s.querySelectorAll("[data-fit]").forEach((el) => {
        const max = +el.dataset.fit || 2;
        el.style.fontSize = "";
        el.classList.remove("brk");
        const bad = () => {
          const cs = getComputedStyle(el),
            lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.05;
          return (
            el.scrollWidth > el.clientWidth + 1 || el.offsetHeight > lh * max + 3
          );
        };
        let k = 1;
        while (bad() && k > 0.4) {
          k -= 0.05;
          el.style.fontSize = `calc(var(--fs) * ${k.toFixed(2)})`;
        }
        if (bad()) el.classList.add("brk");
      });
      const cs = getComputedStyle(c),
        avail =
          c.clientHeight -
          (parseFloat(cs.paddingTop) || 0) -
          (parseFloat(cs.paddingBottom) || 0),
        kids = [...c.children].filter(
          (x) => getComputedStyle(x).position !== "absolute",
        );
      if (!kids.length) return;
      const top = Math.min(...kids.map((x) => x.offsetTop)),
        bot = Math.max(...kids.map((x) => x.offsetTop + x.offsetHeight)),
        need = bot - top;
      if (need > avail && need > 0)
        c.style.setProperty("--k", Math.max(0.5, avail / need).toFixed(3));
    });
  }
  function wrArm(root, i, ms) {
    clearTimeout(WR.t);
    WR.rem = ms;
    WR.t0 = Date.now();
    const n = root.querySelectorAll(".wr-s").length;
    if (WR.paused || i >= n - 1) return;
    WR.t = setTimeout(() => {
      if (document.getElementById("aw-wr") === root) wrGo(i + 1, 1);
    }, ms);
  }
  function wrGo(i, dir) {
    const root = document.getElementById("aw-wr");
    clearTimeout(WR.t);
    if (!root) return;
    const SL = root.querySelectorAll(".wr-s"),
      G = root.querySelectorAll(".wr-pg i");
    i = Math.max(0, Math.min(SL.length - 1, i));
    root.classList.toggle("rev", dir == null ? i < WR.i : dir < 0);
    WR.i = i;
    const ct = root.querySelector(".wr-ct");
    if (ct) ct.textContent = i + 1 + " / " + SL.length;
    const dur = +SL[i].dataset.d || WR_DUR;
    SL.forEach((s, k) => {
      if (k === i) s.classList.remove("out");
      else if (s.classList.contains("on")) {
        s.classList.add("out");
        setTimeout(() => s.classList.remove("out"), 650);
      }
      s.classList.toggle("on", k === i);
    });
    G.forEach((g, k) => {
      g.className = k < i ? "done" : k === i ? "cur" : "";
      if (k === i) g.style.setProperty("--dur", dur + "ms");
    });
    if (root.parentElement)
      root.parentElement.style.setProperty("--g", SL[i].dataset.g || "#6d4aff");
    root.querySelectorAll(".wr-s.on [data-cu]").forEach(wrCount);
    wrArm(root, i, dur);
  }
  function wrPause(on) {
    const root = document.getElementById("aw-wr");
    if (!root) return;
    const want = on == null ? !WR.paused : on;
    if (want === WR.paused) return;
    WR.paused = want;
    root.classList.toggle("wr-paused", want);
    const b = root.querySelector(".wr-pb");
    if (b) b.setAttribute("aria-label", want ? "Continuar" : "Pausar");
    if (want) {
      clearTimeout(WR.t);
      WR.rem = Math.max(400, WR.rem - (Date.now() - WR.t0));
    } else wrArm(root, WR.i, Math.max(400, WR.rem));
  }
  function wrInit() {
    const root = document.getElementById("aw-wr");
    if (!root) {
      clearTimeout(WR.t);
      if (WR.ro) WR.ro.disconnect();
      WR.ro = null;
      return;
    }
    WR.paused = false;
    wrFit(root);
    if (document.fonts && document.fonts.ready)
      document.fonts.ready.then(() => wrFit(root));
    if (WR.ro) WR.ro.disconnect();
    if (window.ResizeObserver) {
      WR.ro = new ResizeObserver(() => wrFit(root));
      WR.ro.observe(root);
    }
    const k = WR.keep;
    WR.keep = null;
    WR.i = 0;
    wrGo(k == null ? 0 : k, 1);
  }
  async function wrShare(b) {
    const t = b.dataset.t || "";
    try {
      if (navigator.share)
        await navigator.share({ title: "Meu ano em estudos", text: t });
      else {
        await navigator.clipboard.writeText(t);
        toast("Resumo copiado. É só colar onde quiser.");
      }
    } catch (e) {}
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-wr]");
    if (!b) return;
    const a = b.dataset.wr;
    if (a === "replay") wrGo(0, -1);
    else if (a === "pause") wrPause();
    else if (a === "share") wrShare(b);
  });
  /* toque: lateral avança/volta · segurar pausa · deslizar navega */
  let wrHd = null;
  document.addEventListener("pointerdown", (e) => {
    const z = e.target.closest && e.target.closest("[data-wz]");
    if (!z) return;
    wrHd = { x: e.clientX, z: z.dataset.wz, was: WR.paused, held: false };
    wrHd.to = setTimeout(() => {
      if (wrHd) {
        wrHd.held = true;
        wrPause(true);
      }
    }, 260);
  });
  document.addEventListener("pointerup", (e) => {
    if (!wrHd) return;
    clearTimeout(wrHd.to);
    const h = wrHd,
      dx = e.clientX - h.x;
    wrHd = null;
    if (h.held) {
      if (!h.was) wrPause(false);
      return;
    }
    if (Math.abs(dx) > 50) wrGo(WR.i + (dx < 0 ? 1 : -1));
    else wrGo(WR.i + (h.z === "next" ? 1 : -1));
  });
  document.addEventListener("pointercancel", () => {
    if (!wrHd) return;
    clearTimeout(wrHd.to);
    if (wrHd.held && !wrHd.was) wrPause(false);
    wrHd = null;
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) wrPause(true);
  });
  document.addEventListener("keydown", (e) => {
    if (!document.getElementById("aw-wr")) return;
    const tg = e.target;
    if (tg && /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(tg.tagName)) return;
    if (e.key === " ") {
      e.preventDefault();
      wrPause();
    } else if (e.key === "ArrowRight") wrGo(WR.i + 1, 1);
    else if (e.key === "ArrowLeft") wrGo(WR.i - 1, -1);
  });
  function wrapHtml(R) {
    wrCss();
    const Y = R.Y,
      p = P(Y, R.to),
      st = R.stat,
      sl = [],
      col = (c) => (/^#[0-9a-f]{3,8}$/i.test(c || "") ? c : null),
      add = (pal, inner, d) =>
        sl.push(
          `<section class="wr-s v${sl.length % 4}" data-g="${pal[0]}" data-d="${d || WR_DUR}" style="--p1:${pal[0]};--p2:${pal[1]};--p3:${pal[2]};--p4:${pal[3]}"><div class="wr-c">${inner}</div></section>`,
        );
    const hrs = Math.round(st.m / 60),
      tot = Math.max(1, diff(p.from, R.to) + 1),
      cnt = (v, extra) =>
        `<span data-cu="${v}"${extra || ""}>${v.toLocaleString("pt-BR")}</span>`,
      row = (txt, k) =>
        `<div class="wr-row wu" style="animation-delay:${(0.5 + k * 0.4).toFixed(2)}s">${txt}</div>`,
      pl_ = (n, a, b) => n + " " + (n === 1 ? a : b),
      pc = (n) => String(n).replace(".", ","),
      barsW = (v, hi, labs, valTxt) => {
        const mx = Math.max(1, ...v);
        return `<div class="wr-bars">${v.map((x, k) => `<i${k === hi ? ' class="hi"' : ""} style="--h:${Math.max(4, Math.round((x / mx) * 100))}%;--n:${k}">${k === hi && valTxt ? `<u>${valTxt}</u>` : ""}</i>`).join("")}</div><div class="wr-lb">${labs.map((l) => `<span>${l}</span>`).join("")}</div>`;
      },
      fx = (n) =>
        `<div class="wr-fx">${Array.from({ length: n }, (_, k) => `<b style="--x:${(k * 37 + 11) % 100}%;--s:${(0.8 + ((k * 13) % 7) / 4).toFixed(2)}cqw;--d:${(((k * 29) % 40) / 10).toFixed(1)}s;--t:${5 + (k % 5)}s"></b>`).join("")}</div>`,
      cf = () =>
        `<div class="wr-cf">${Array.from({ length: 30 }, (_, k) => `<i style="--x:${(k * 41 + 7) % 100}%;--cc:${["#f6c453", "#ff4ecd", "#00d4ff", "#b6ff1a", "#fff"][k % 5]};--d:${(((k * 17) % 30) / 10).toFixed(1)}s;--t:${(3 + (k % 4) * 0.6).toFixed(1)}s"></i>`).join("")}</div>`;
    let bk = null,
      bm = 0;
    p.dk.forEach((k) => {
      if (p.D[k] > bm) {
        bm = p.D[k];
        bk = k;
      }
    });
    const SBA = ng(p)
        .slice()
        .sort((a, b) => b.tot - a.tot),
      SBs = SBA.slice(0, 3),
      mv = p.mo.map((o) => o.m),
      mmx = Math.max(0, ...mv),
      hi = mv.indexOf(mmx);
    /* horário, dia da semana e perfil */
    const H = p.H,
      sumH = H.reduce((a, x) => a + x, 0),
      per = [
        ["🦉 Coruja da madrugada", 0, 5, "Seu foco acorda quando o mundo dorme.", "da madrugada (0h às 5h)"],
        ["🌅 Estudante matinal", 5, 12, "Você aproveita as primeiras horas do dia.", "da manhã (5h às 12h)"],
        ["☀️ Estudante da tarde", 12, 18, "A tarde é o seu território.", "da tarde (12h às 18h)"],
        ["🌙 Guardião da noite", 18, 24, "É quando o silêncio ajuda o seu foco.", "da noite (18h às 24h)"],
      ].map(([n, a, b, d, w]) => ({ n, d, w, v: H.slice(a, b).reduce((s, x) => s + x, 0) })),
      dom = sumH > 0 ? per.slice().sort((a, b) => b.v - a.v)[0] : null,
      pk = H.indexOf(Math.max(...H)),
      wv = p.wd.map((w) => (w.n ? w.m / w.n : 0)),
      wmx = Math.max(0, ...wv),
      wi = wv.indexOf(wmx),
      cons = st.d / tot,
      avgD = st.d ? st.m / st.d : 0,
      trait =
        cons >= 0.75
          ? ["🎯 Constante", "estudou em " + Math.round(cons * 100) + "% dos dias do ano"]
          : avgD > 0 && bm >= 3 * avgD
            ? ["🏃 Maratonista", "chegou a estudar " + hh(Math.round(bm)) + " em um único dia"]
            : SBA.length >= 5
              ? ["🧭 Explorador", "passeou por " + SBA.length + " matérias"]
              : null,
      persona = dom ? dom.n : trait ? trait[0] : "📚 Estudante dedicado",
      pe = persona.split(" ")[0],
      pn = persona.split(" ").slice(1).join(" ") || persona;
    /* 1 abertura */
    add(
      ["#6d4aff", "#ff4ecd", "#00b8ff", "#d6c9ff"],
      `${fx(14)}<div class="wr-logo wp wd1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="1.5" y="8" width="12.5" height="8" rx="4"/><rect x="10" y="8" width="12.5" height="8" rx="4"/></svg></div><div class="wr-k wu wd2">Corrente de Estudos</div><div class="wr-num wp wd3" data-fit="1" style="--fs:36cqw">${Y}</div><div class="wr-b wu wd4" data-fit="2" style="--fs:10cqw">seu ano em estudos</div><div class="wr-sm wu wd5">Vamos ver como foi?</div>`,
    );
    /* 2 horas */
    add(
      ["#ff4ecd", "#7b2ff7", "#2a0f5e", "#ffd0f4"],
      `<div class="wr-sm wu wd1">Você estudou</div><div class="wr-num wp wd2" data-fit="1">${cnt(hrs)}<small>h</small></div><div class="wr-sm wu wd3">o equivalente a <b>${pc((hrs / 24).toFixed(1))} dias inteiros</b>, 24 horas por dia.</div><div class="wr-tiles wu wd4"><div class="wr-tile"><b>🎬 ${Math.round(hrs / 2).toLocaleString("pt-BR")}</b><span>filmes de 2 horas</span></div><div class="wr-tile"><b>💼 ${Math.round(hrs / 8).toLocaleString("pt-BR")}</b><span>jornadas de 8 horas</span></div></div>`,
    );
    /* 3 dias + mapa do ano */
    {
      const pos = p.dk.map((k) => p.D[k]).filter((v) => v > 0).sort((a, b) => a - b),
        q = (f) => pos[Math.min(pos.length - 1, Math.floor(pos.length * f))] || 0,
        q1 = q(0.25), q2 = q(0.5), q3 = q(0.75),
        lv = (v) => (v <= 0 ? 0 : v <= q1 ? 1 : v <= q2 ? 2 : v <= q3 ? 3 : 4),
        z = (n) => String(n).padStart(2, "0");
      const hm = MI.map((m, mi) => {
        const nd = dim(Y, mi);
        let cells = "";
        for (let d = 1; d <= 31; d++)
          cells +=
            d > nd
              ? `<i style="visibility:hidden"></i>`
              : `<i class="l${lv(p.D[Y + "-" + z(mi + 1) + "-" + z(d)] || 0)}" style="--n:${mi * 31 + d}"></i>`;
        return `<div class="wr-hr"><em>${MN[mi].slice(0, 3)}</em>${cells}</div>`;
      }).join("");
      add(
        ["#ffb100", "#ff5e2b", "#3a0f0b", "#ffe3a0"],
        `<div class="wr-sm wu wd1">Foram</div><div class="wr-num wp wd2" data-fit="1" style="--fs:22cqw">${cnt(st.d)}<small>dias</small></div><div class="wr-sm wu wd3"><b>${Math.round((st.d / tot) * 100)}%</b> do ano com estudo. Cada quadradinho é um dia.</div><div class="wr-hm">${hm}</div>`,
        7500,
      );
    }
    /* 4 sequência */
    if (st.st > 0) {
      const nl = Math.min(12, st.st);
      add(
        ["#ff3b3b", "#c2185b", "#2a0a1a", "#ffb199"],
        `<div class="wr-flame wp wd1">🔥</div><div class="wr-sm wu wd2">Sua maior sequência</div><div class="wr-num wp wd3" data-fit="1" style="--fs:24cqw">${cnt(st.st)}<small>dias</small></div><div class="wr-chain">${Array.from({ length: nl }, (_, k) => `<i class="wr-lk" style="--n:${k}"></i>`).join("")}</div><div class="wr-sm wu wd5">${st.st > nl ? "+" + (st.st - nl) + " elos. " : ""}Seguidos, sem deixar a corrente quebrar.</div>`,
      );
    }
    /* 5 dia mais insano */
    if (bk) {
      const dd = parse(bk);
      add(
        ["#2d7dff", "#5b2bd8", "#0b0a2e", "#a9c8ff"],
        `<div class="wr-k wu wd1">Seu dia mais insano</div><div class="wr-cal"><b>${MN[dd.getMonth()].slice(0, 3)}</b><strong>${dd.getDate()}</strong><span>${DIAS[(dd.getDay() + 6) % 7]}</span></div><div class="wr-num wp wd4" data-fit="1" style="--fs:20cqw"><span data-cu="${Math.round(bm)}" data-fm="hm">${hh(Math.round(bm))}</span></div><div class="wr-sm wu wd5">de estudo em um único dia.</div>`,
      );
    }
    /* 6 matéria do ano */
    if (SBs.length) {
      const c0 = col(SBs[0].s && SBs[0].s.color) || "#00d4b4";
      add(
        [c0, "#0a7d8c", "#04141f", "#8ff5e3"],
        `<div class="wr-k wu wd1">Sua matéria do ano</div><div class="wr-b wp wd2" data-fit="3" style="--fs:14cqw">${esc(SBs[0].nm)}</div><div class="wr-sm wu wd3"><b>${hh(SBs[0].tot)}</b> de dedicação${st.m > 0 ? ", " + Math.round((SBs[0].tot / st.m) * 100) + "% do seu tempo" : ""}.</div>${SBs.slice(1).map((o, k) => `<div class="wr-row wu wd${4 + k}">${k + 2}º ${esc(o.nm)} · ${hh(o.tot)}</div>`).join("")}`,
      );
    }
    /* 7 top 5 */
    if (SBA.length >= 2)
      add(
        ["#ff8a00", "#e52e71", "#2a0a24", "#ffd08a"],
        `<div class="wr-k wu wd1">Seu top ${Math.min(5, SBA.length)} do ano</div>${SBA.slice(0, 5).map((o, k) => `<div class="wr-rk wu" style="animation-delay:${(0.45 + k * 0.3).toFixed(2)}s${col(o.s && o.s.color) ? ";--sc:" + col(o.s.color) : ""}"><em>${k + 1}</em><span>${esc(o.nm)}</span><b>${hh(o.tot)}</b><i style="--w:${Math.max(4, Math.round((o.tot / SBA[0].tot) * 100))}%;--n:${k}"></i></div>`).join("")}`,
        8500,
      );
    /* 8 matéria nova */
    const nv = SBA.filter((o) => !o.before);
    if (nv.length)
      add(
        ["#a8e063", "#2e8b57", "#06180f", "#d8ff9e"],
        `<div class="wr-em wp wd1">🌱</div><div class="wr-k wu wd2">Nova na sua vida</div><div class="wr-b wp wd3" data-fit="3" style="--fs:13cqw">${esc(nv[0].nm)}</div><div class="wr-sm wu wd4">Você começou em ${Y} e já somou <b>${hh(nv[0].tot)}</b>.</div>${nv.length > 1 ? `<div class="wr-sm wu wd5">E mais ${pl_(nv.length - 1, "matéria nova", "matérias novas")}.</div>` : ""}`,
      );
    /* 9 mês mais forte */
    if (mmx > 0)
      add(
        ["#ffd400", "#ff7a00", "#3a1a00", "#fff3a0"],
        `<div class="wr-k wu wd1">Seu mês mais forte</div><div class="wr-b wp wd2" data-fit="1" style="--fs:15cqw">${MN[hi]}</div><div class="wr-sm wu wd3"><b>${hh(mmx)}</b> estudadas</div>${barsW(mv, hi, MI, hh(mmx))}`,
      );
    /* 10 dia da semana */
    if (wmx > 0)
      add(
        ["#36d1dc", "#5b86e5", "#0b1330", "#b8f2ff"],
        `<div class="wr-k wu wd1">Seu dia da semana</div><div class="wr-b wp wd2" data-fit="1" style="--fs:14cqw">${WDN[wi]}</div><div class="wr-sm wu wd3">é o seu dia, com média de <b>${hh(Math.round(wmx))}</b></div>${barsW(wv, wi, ["S", "T", "Q", "Q", "S", "S", "D"], "")}`,
      );
    /* 11 horário nobre (relógio de 24h) */
    if (sumH > 0) {
      const mxH = Math.max(1, ...H),
        bars = H.map((v, h) => {
          const len = Math.max(2.5, (v / mxH) * 44);
          return `<g transform="rotate(${h * 15} 100 100)"><rect class="${h === pk ? "hi" : ""}" style="--n:${h}" x="97.8" y="${(100 - 42 - len).toFixed(1)}" width="4.4" height="${len.toFixed(1)}" rx="2.2"/></g>`;
        }).join(""),
        lab = [["0h", 100, 8], ["6h", 192, 103], ["12h", 100, 197], ["18h", 8, 103]]
          .map(([t, x, y]) => `<text x="${x}" y="${y}" text-anchor="middle">${t}</text>`)
          .join("");
      add(
        ["#8e54e9", "#4776e6", "#0d0716", "#e0c9ff"],
        `<div class="wr-k wu wd1">Seu horário nobre</div><div class="wr-rad wp wd2"><svg viewBox="0 0 200 200">${bars}${lab}</svg><div class="wr-rc"><b>${pk}h</b><span>às ${(pk + 1) % 24}h</span></div></div><div class="wr-sm wu wd4">${dom ? "Você estuda mais no período <b>" + dom.w + "</b>." : ""}</div>`,
      );
    }
    /* 12 blocos de foco */
    const ses = p.ses || [];
    if (ses.length) {
      const sm = ses.reduce((a, x) => a + x.m, 0);
      add(
        ["#00c6ff", "#0072ff", "#02102e", "#aeeaff"],
        `<div class="wr-sm wu wd1">Você fez</div><div class="wr-num wp wd2" data-fit="1" style="--fs:24cqw">${cnt(ses.length)}<small>blocos</small></div><div class="wr-sm wu wd4">de foco, com <b>${hh(Math.round(sm / ses.length))}</b> em média cada.</div>${st.blk ? `<div class="wr-row wu wd5">⏱️ Maior bloco: ${hh(Math.round(st.blk))} sem parar</div>` : ""}`,
      );
    }
    /* 13 foco e aprendizados */
    const lg2 = (S.log || []).filter((x) => x.d >= p.from && x.d <= p.to),
      fo = lg2.filter((x) => x.f > 0),
      apr = lg2.filter((x) => x.w).length,
      dn = DONE(p).length,
      af = fo.length ? fo.reduce((a, x) => a + x.f, 0) / fo.length : 0;
    if (fo.length || apr || dn) {
      let k = 0;
      add(
        ["#f7971e", "#ffd200", "#5a2308", "#fff0a8"],
        `<div class="wr-k wu wd1">Foco e aprendizados</div>${fo.length ? `<div class="wr-st wp wd2" style="--f:${Math.round((af / 5) * 100)}%">★★★★★</div><div class="wr-sm wu wd3">foco médio <b>${pc(af.toFixed(1))}</b> de 5</div>` : ""}${apr ? row("📝 " + pl_(apr, "aprendizado registrado", "aprendizados registrados"), k++ + 3) : ""}${dn ? row("✅ " + pl_(dn, "tópico concluído", "tópicos concluídos"), k++ + 3) : ""}`,
      );
    }
    /* 14 conquistas */
    const lgh = LGH(p),
      ups = lgh.filter((x) => x.r === "up").length,
      chh = CHH(p),
      chw = chh.filter((x) => x.res === "win").length,
      buys = ((S.shop && S.shop.buy) || []).filter((x) => {
        const k = fmt(new Date(x.t));
        return k >= p.from && k <= p.to;
      }).length;
    let elos = 0;
    Object.entries((S.elos && S.elos.h) || {}).forEach(([k, v]) => {
      if (k >= p.from && k <= p.to) elos += Math.max(0, v);
    });
    const cq = [];
    if (lgh.length) cq.push(["🏅", esc(LGN(lgh[lgh.length - 1].to)), ups ? "liga final · " + pl_(ups, "subida", "subidas") : "liga final"]);
    if (chh.length) cq.push(["🛡️", chw + "/" + chh.length, chh.length === 1 ? "desafio vencido" : "desafios vencidos"]);
    if (elos > 0) cq.push(["🪙", Math.round(elos).toLocaleString("pt-BR"), "Elos ganhos"]);
    if (buys) cq.push(["🛒", String(buys), buys === 1 ? "compra na loja" : "compras na loja"]);
    if (cq.length)
      add(
        ["#f6d365", "#fda085", "#3b1f0a", "#fff0c9"],
        `<div class="wr-em wp wd1">🏆</div><div class="wr-k wu wd2">Suas conquistas</div><div class="wr-tiles">${cq.map(([e, v, l], k) => `<div class="wr-tile wu${cq.length % 2 && k === cq.length - 1 ? " w2" : ""}" style="animation-delay:${(0.6 + k * 0.3).toFixed(2)}s"><b data-fit="2">${e} ${v}</b><span>${l}</span></div>`).join("")}</div>`,
      );
    /* 15 comparação com o ano anterior */
    const pv = yrs().includes(Y - 1) ? resFor(Y - 1) : null;
    if (pv && pv.st === "final" && pv.R.stat && pv.R.stat.m > 0) {
      const d = Math.round((st.m / pv.R.stat.m - 1) * 100),
        mx = Math.max(st.m, pv.R.stat.m),
        ar = d >= 0 ? "▲ +" : "▼ −";
      add(
        ["#1ed760", "#0a8f6a", "#04140f", "#c9ffd9"],
        `<div class="wr-k wu wd1">Comparado a ${Y - 1}</div><div class="wr-num wp wd2" data-fit="1" style="--fs:24cqw"><span data-cu="${Math.abs(d)}" data-pf="${ar}" data-sf="%">${ar}${Math.abs(d)}%</span></div><div class="wr-cmp"><div class="wr-cb"><span>${hh(Math.round(pv.R.stat.m))}</span><i style="--h:${Math.max(6, Math.round((pv.R.stat.m / mx) * 100))}%"></i><span>${Y - 1}</span></div><div class="wr-cb me"><span>${hh(Math.round(st.m))}</span><i style="--h:${Math.max(6, Math.round((st.m / mx) * 100))}%"></i><span>${Y}</span></div></div><div class="wr-sm wu wd4">${d >= 0 ? "mais horas de estudo do que no ano passado." : "um ano mais leve. O próximo é a hora da virada."}</div>`,
      );
    }
    /* 16 tipo de estudante */
    if (dom || trait)
      add(
        ["#6a11cb", "#2575fc", "#0a0a2a", "#cfe0ff"],
        `${fx(10)}<div class="wr-k wu wd1">Seu tipo de estudante</div><div class="wr-id wp wd2"><div class="wr-em">${pe}</div><div class="wr-b" data-fit="3" style="--fs:10.5cqw">${esc(pn)}</div></div>${dom ? `<div class="wr-sm wu wd4">${dom.d} <b>${Math.round((dom.v / sumH) * 100)}%</b> do seu estudo foi no período ${dom.w}.</div>` : ""}${trait ? `<div class="wr-row wu wd5">com um toque de ${trait[0]}: ${trait[1]}</div>` : ""}`,
      );
    /* 17 cor do ano */
    const CL = SBA.slice(0, 6).filter((o) => o.s && col(o.s.color)),
      ctot = CL.reduce((a, o) => a + o.tot, 0);
    if (CL.length >= 2 && ctot > 0)
      add(
        [col(CL[0].s.color), col(CL[1].s.color), col((CL[2] || CL[0]).s.color), "#ffffff"],
        `<div class="wr-k wu wd1">A cor do seu ano</div><div class="wr-sm wu wd2">Misturamos as cores das suas matérias, na proporção das horas.</div>${CL.slice(0, 4).map((o, k) => row(`<span class="wr-dot" style="background:${col(o.s.color)}"></span>${esc(o.nm)} · ${Math.round((o.tot / ctot) * 100)}%`, k + 2)).join("")}`,
      );
    /* 18 resumo + frase */
    add(
      ["#ff8a00", "#e52e71", "#1a0a2e", "#ffd0a0"],
      `<div class="wr-k wu wd1">Seu ano em uma frase</div><div class="wr-b wp wd2" data-fit="3" style="--fs:11cqw">Você é ${esc(persona)}</div><div class="wr-tiles wu wd4"><div class="wr-tile"><b>${hrs.toLocaleString("pt-BR")}h</b><span>estudadas</span></div><div class="wr-tile"><b>${st.d}</b><span>${st.d === 1 ? "dia" : "dias"} de estudo</span></div><div class="wr-tile"><b>${st.st || 0}</b><span>maior sequência</span></div><div class="wr-tile"><b>${SBA.length}</b><span>${SBA.length === 1 ? "matéria" : "matérias"}</span></div></div>${wmx > 0 && mmx > 0 ? `<div class="wr-sm wu wd5">${WDN[wi]} como dia forte e ${MN[hi]} como mês de ouro.</div>` : ""}`,
      8000,
    );
    /* 19 final */
    const shareTxt = `Meu ${Y} em estudos: ${hrs}h em ${st.d} dias, sequência de ${st.st || 0} dias${SBs.length ? ", matéria do ano: " + SBs[0].nm : ""}. 🔗 #CorrenteDeEstudos`;
    add(
      ["#4b1fa8", "#f6c453", "#150f30", "#ffe9a8"],
      `${cf()}${fx(12)}<div class="wr-em wp wd1">🏆</div><div class="wr-b wp wd2" data-fit="3" style="--fs:13cqw">Foi um ano e tanto!</div><div class="wr-sm wu wd4">Agora vem a premiação.</div><div class="wr-btns wu wd5"><button class="wr-btn" data-wr="share" data-t="${esc(shareTxt)}">Compartilhar resumo</button><button class="wr-btn g" data-wr="replay">Rever resumo</button></div>`,
    );
    return `<div class="wr-wrap"><div class="wr-glow"></div><div id="aw-wr" class="st${wrSt()}"><div class="wr-top"><div class="wr-pg">${sl.map(() => "<i></i>").join("")}</div><div class="wr-hd"><div class="wr-lg"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="1.5" y="8" width="12.5" height="8" rx="4"/><rect x="10" y="8" width="12.5" height="8" rx="4"/></svg>SEU ${Y}</div><button class="wr-pb" data-wr="pause" aria-label="Pausar" title="Pausar (barra de espaço)"><svg class="i1" viewBox="0 0 10 10"><rect x="1.5" y="1" width="2.4" height="8" rx=".8"/><rect x="6.1" y="1" width="2.4" height="8" rx=".8"/></svg><svg class="i2" viewBox="0 0 10 10"><path d="M2.2 1.2 8.6 5 2.2 8.8z"/></svg></button></div></div>${sl.join("")}<div class="wr-z l" data-wz="prev"></div><div class="wr-z r" data-wz="next"></div><div class="wr-ft"><span>Corrente de Estudos</span><b class="wr-ct">1 / ${sl.length}</b></div></div></div>`;
  }
  /* ---------- Wrapped Tradicional (forma original de mostrar) ---------- */
  /* ---------- 🎬 Seu ano em 60 segundos (estilo "Wrapped": slides animados, avançam sozinhos; toque nas laterais para navegar) ---------- */
  const WO = { t: 0, i: 0, paused: false, t0: 0, rem: 0 },
    WO_DUR = 7500;
  function woCss() {
    if (document.getElementById("aw-wo-css")) return;
    const s = document.createElement("style");
    s.id = "aw-wo-css";
    s.textContent = `#aw-wo{position:relative;width:100%;max-width:380px;aspect-ratio:9/14;max-height:78vh;margin:0 auto;border-radius:28px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.55),0 0 0 1px rgba(255,255,255,.08);color:#fff;text-align:center;user-select:none;-webkit-user-select:none;font-family:"Inter","Helvetica Neue",Helvetica,Arial,sans-serif}
#aw-wo:after{content:"";position:absolute;inset:0;z-index:2;pointer-events:none;opacity:.22;mix-blend-mode:overlay;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")}
#aw-wo .wo-chip{position:absolute;top:28px;left:14px;z-index:4;font-size:.62rem;font-weight:900;letter-spacing:.16em;text-transform:uppercase;padding:4px 9px;border-radius:999px;background:rgba(0,0,0,.3);backdrop-filter:blur(6px)}
#aw-wo .wo-ft{position:absolute;left:16px;right:16px;bottom:12px;z-index:4;display:flex;justify-content:space-between;font-size:.6rem;font-weight:800;letter-spacing:.14em;text-transform:uppercase;opacity:.65}
#aw-wo .wo-s{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:56px 22px 30px;opacity:0;visibility:hidden;transition:opacity .45s;background-size:100% 170%;overflow:hidden}
#aw-wo .wo-s.on{opacity:1;visibility:visible;animation:wo-bg 9s ease-in-out infinite alternate,wo-in .6s cubic-bezier(.2,.8,.2,1)}
#aw-wo .wo-s.on:before{animation:wo-spin 22s linear infinite}
#aw-wo .wo-s:before,#aw-wo .wo-s:after{content:"";position:absolute;pointer-events:none;border-radius:50%;background:rgba(255,255,255,.13)}
#aw-wo .v0:before{width:300px;height:300px;top:-100px;right:-120px}
#aw-wo .v0:after{width:240px;height:240px;bottom:-90px;left:-100px;background:none;border:34px solid rgba(255,255,255,.12)}
#aw-wo .v1:before{width:260px;height:260px;top:-60px;left:-110px;border-radius:70px;transform:rotate(24deg)}
#aw-wo .v1:after{width:300px;height:110px;bottom:-30px;right:-90px;border-radius:999px;background:rgba(0,0,0,.16);transform:rotate(-18deg)}
#aw-wo .v2:before{width:320px;height:320px;top:-120px;right:-100px;background:repeating-linear-gradient(135deg,rgba(255,255,255,.16) 0 14px,transparent 14px 30px)}
#aw-wo .v2:after{width:260px;height:130px;bottom:-4px;left:-60px;border-radius:260px 260px 0 0;background:rgba(255,255,255,.1)}
#aw-wo .v3:before{width:300px;height:270px;top:-80px;left:-90px;border-radius:60% 40% 30% 70%/60% 30% 70% 40%;background:rgba(255,255,255,.14)}
#aw-wo .v3:after{width:200px;height:200px;bottom:-70px;right:-60px;background:none;border:26px solid rgba(0,0,0,.14)}
#aw-wo .wo-s.on:after{animation:wo-drift 8s ease-in-out infinite alternate-reverse}
#aw-wo .wo-s>*{position:relative;z-index:1}
#aw-wo .wo-k{font-size:.86rem;font-weight:900;letter-spacing:.2em;text-transform:uppercase;padding:5px 12px;border-radius:999px;background:rgba(0,0,0,.26)}
#aw-wo .wo-b{font-size:clamp(2.1rem,10.5vw,3.3rem);font-weight:900;line-height:.95;letter-spacing:-.04em;text-transform:uppercase;overflow-wrap:break-word;hyphens:auto;text-shadow:3px 3px 0 rgba(0,0,0,.2)}
#aw-wo .wo-num{font-size:clamp(4.2rem,21vw,7rem);font-weight:900;line-height:.9;letter-spacing:-.06em;text-shadow:5px 5px 0 rgba(0,0,0,.22)}
#aw-wo .wo-num small{font-size:.36em;margin-left:6px;font-weight:800;letter-spacing:0}
#aw-wo .wo-sm{font-size:1.02rem;font-weight:600;opacity:.95;max-width:26ch;line-height:1.35}
#aw-wo .wo-em{font-size:4.4rem;line-height:1}
#aw-wo .wo-row{font-size:1.05rem;font-weight:800;background:rgba(0,0,0,.26);border-radius:16px;padding:9px 16px;min-width:70%;backdrop-filter:blur(4px)}
#aw-wo .wu,#aw-wo .wp,#aw-wo .wsp{opacity:0}
#aw-wo .on .wu{animation:wo-up .7s ease-out both}
#aw-wo .on .wp{animation:wo-pop .85s cubic-bezier(.2,1.4,.4,1) both}
#aw-wo .on .wsp{animation:wo-float 3.6s ease-in infinite}
#aw-wo .wd1{animation-delay:.15s!important}#aw-wo .wd2{animation-delay:.55s!important}#aw-wo .wd3{animation-delay:1s!important}#aw-wo .wd4{animation-delay:1.5s!important}#aw-wo .wd5{animation-delay:2s!important}#aw-wo .wd6{animation-delay:2.5s!important}
#aw-wo .wsp{position:absolute!important;bottom:6%;font-size:1.4rem}
#aw-wo .wo-bars{display:flex;align-items:flex-end;gap:5px;height:110px;width:100%;margin-top:8px}
#aw-wo .wo-bars i{flex:1;border-radius:999px 999px 3px 3px;background:rgba(255,255,255,.42);transform-origin:bottom;height:var(--h);transform:scaleY(0)}
#aw-wo .wo-bars i.hi{background:#e8ff4a;box-shadow:0 0 22px rgba(232,255,74,.8)}
#aw-wo .on .wo-bars i{animation:wo-grow .7s calc(.6s + var(--n)*.08s) both}
#aw-wo .wo-lb{display:flex;gap:5px;width:100%;font-size:.68rem;opacity:.85}#aw-wo .wo-lb span{flex:1}
#aw-wo .wo-pg{position:absolute;top:12px;left:12px;right:12px;display:flex;gap:4px;z-index:4}
#aw-wo .wo-pg i{flex:1;height:4px;border-radius:3px;background:rgba(255,255,255,.3);overflow:hidden;position:relative}
#aw-wo .wo-pg i.done:after{content:"";position:absolute;inset:0;background:#fff}
#aw-wo .wo-pg i.cur:after{content:"";position:absolute;left:0;top:0;bottom:0;background:#fff;animation:wo-fill ${WO_DUR}ms linear forwards}
#aw-wo .wo-t{position:absolute;top:28px;bottom:0;z-index:3;cursor:pointer}#aw-wo .wo-t.l{left:0;width:34%}#aw-wo .wo-t.r{right:0;width:66%}
#aw-wo .wo-btn{margin-top:12px;padding:10px 20px;border-radius:999px;border:0;background:#fff;color:#1b1030;font-weight:800;cursor:pointer;position:relative;z-index:5}
#aw-wo .wo-bars.t24{gap:2px}#aw-wo .wo-lb.t24{gap:2px;font-size:.58rem}
#aw-wo .wo-rk{width:100%;position:relative;text-align:left;font-weight:800;font-size:.98rem;padding:9px 12px 12px;border-radius:14px;background:rgba(0,0,0,.28);overflow:hidden;display:flex;align-items:center;gap:10px}#aw-wo .wo-rk em{font-style:normal;font-weight:900;font-size:1.9rem;line-height:1;letter-spacing:-.05em;min-width:1ch;color:#e8ff4a}#aw-wo .wo-rk span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#aw-wo .wo-rk i{position:absolute;left:0;bottom:0;height:5px;width:var(--w);background:#e8ff4a;transform-origin:left;transform:scaleX(0)}
#aw-wo .on .wo-rk i{animation:wo-growx .9s calc(.7s + var(--n)*.3s) both}
#aw-wo .wo-dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px}
#aw-wo .wo-pb{position:absolute;top:22px;right:12px;z-index:6;width:26px;height:26px;border-radius:50%;border:0;background:rgba(0,0,0,.28);color:#fff;font-size:.68rem;line-height:1;cursor:pointer;opacity:.5;padding:0;display:flex;align-items:center;justify-content:center}
#aw-wo .wo-pb:hover,#aw-wo.wo-paused .wo-pb{opacity:1}
#aw-wo.wo-paused .wo-pg i.cur:after{animation-play-state:paused}
@keyframes wo-growx{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes wo-bg{from{background-position:0 0}to{background-position:0 100%}}
@keyframes wo-drift{from{transform:translate(0,0) scale(1)}to{transform:translate(-26px,30px) scale(1.15)}}
@keyframes wo-up{from{opacity:0;transform:translateY(34px) skewY(3deg);filter:blur(6px)}to{opacity:1;transform:none;filter:none}}
@keyframes wo-pop{0%{opacity:0;transform:scale(.3) rotate(-6deg)}60%{opacity:1;transform:scale(1.14) rotate(2deg)}100%{opacity:1;transform:scale(1) rotate(0)}}
@keyframes wo-in{from{clip-path:circle(0% at 85% 12%)}to{clip-path:circle(150% at 85% 12%)}}
@keyframes wo-spin{to{rotate:360deg}}
@keyframes wo-grow{from{transform:scaleY(0)}to{transform:scaleY(1)}}
@keyframes wo-fill{from{width:0}to{width:100%}}
@keyframes wo-float{0%{opacity:0;transform:translateY(0) rotate(0)}15%{opacity:1}100%{opacity:0;transform:translateY(-190px) rotate(40deg)}}
@keyframes wo-up0{from{opacity:0;transform:translateY(28px)}to{opacity:1;transform:none}}
@keyframes wo-pop0{0%{opacity:0;transform:scale(.35)}60%{opacity:1;transform:scale(1.12)}100%{opacity:1;transform:scale(1)}}
/* ===== estilo 1: Clássico (o visual anterior) ===== */
#aw-wo.st1{border-radius:26px;box-shadow:0 18px 50px rgba(0,0,0,.45)}
#aw-wo.st1:after,#aw-wo.st1 .wo-chip,#aw-wo.st1 .wo-ft{display:none}
#aw-wo.st1 .wo-s.on{animation:wo-bg 9s ease-in-out infinite alternate}
#aw-wo.st1 .wo-s:before{width:280px;height:280px;top:-90px;right:-110px;left:auto;bottom:auto;border:0;border-radius:50%;transform:none;background:rgba(255,255,255,.13)}
#aw-wo.st1 .wo-s:after{width:220px;height:220px;bottom:-80px;left:-90px;top:auto;right:auto;border:0;border-radius:50%;transform:none;background:rgba(255,255,255,.09)}
#aw-wo.st1 .wo-s.on:before{animation:wo-drift 7s ease-in-out infinite alternate}
#aw-wo.st1 .wo-k{font-size:1rem;font-weight:800;letter-spacing:.14em;padding:0;border-radius:0;background:none;opacity:.92}
#aw-wo.st1 .wo-b{font-size:clamp(2rem,9vw,3rem);line-height:1.05;letter-spacing:0;text-transform:none;text-shadow:0 2px 14px rgba(0,0,0,.25)}
#aw-wo.st1 .wo-num{font-size:clamp(3.6rem,18vw,6rem);line-height:1;letter-spacing:-.03em;text-shadow:0 4px 22px rgba(0,0,0,.3)}
#aw-wo.st1 .wo-sm{font-weight:400}
#aw-wo.st1 .wo-row{font-size:1.15rem;font-weight:700;background:rgba(0,0,0,.2);border-radius:14px;padding:8px 16px;backdrop-filter:none}
#aw-wo.st1 .wo-bars i{border-radius:5px 5px 0 0;background:rgba(255,255,255,.5)}
#aw-wo.st1 .wo-bars i.hi{background:#fff;box-shadow:0 0 18px rgba(255,255,255,.85)}
#aw-wo.st1 .wo-rk{font-weight:700;border-radius:12px;background:rgba(0,0,0,.24);justify-content:space-between;gap:8px}
#aw-wo.st1 .wo-rk em{display:none}
#aw-wo.st1 .wo-rk span{flex:none;white-space:normal}
#aw-wo.st1 .wo-rk i{height:4px;background:#fff}
#aw-wo.st1 .wo-pg i{height:3px}
#aw-wo.st1 .on .wu{animation:wo-up0 .7s ease-out both}
#aw-wo.st1 .on .wp{animation:wo-pop0 .85s cubic-bezier(.2,1.4,.4,1) both}
/* ===== estilo 2: Neon (escuro, brilho) ===== */
#aw-wo.st2{background:#05050b;font-family:"Space Grotesk","Inter",system-ui,sans-serif;box-shadow:0 24px 60px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.12)}
#aw-wo.st2:after{opacity:.1}
#aw-wo.st2 .wo-s{--ac:#00f0ff;background-image:radial-gradient(circle at 50% 0%,color-mix(in srgb,var(--ac) 38%,transparent),transparent 62%)!important;background-color:#05050b}
#aw-wo.st2 .v1{--ac:#ff2bd6}#aw-wo.st2 .v2{--ac:#b6ff1a}#aw-wo.st2 .v3{--ac:#ff9d00}
#aw-wo.st2 .wo-s:before{top:0;left:0;right:0;bottom:0;width:auto;height:auto;border:0;border-radius:0;transform:none;opacity:.12;background:linear-gradient(var(--ac) 1px,transparent 1px) 0 0/100% 36px,linear-gradient(90deg,var(--ac) 1px,transparent 1px) 0 0/36px 100%}
#aw-wo.st2 .wo-s.on:before{animation:none;rotate:none}
#aw-wo.st2 .wo-s:after{width:240px;height:240px;bottom:-120px;left:50%;margin-left:-120px;top:auto;right:auto;border:2px solid var(--ac);border-radius:50%;background:none;transform:none;opacity:.55;box-shadow:0 0 40px var(--ac),inset 0 0 40px var(--ac)}
#aw-wo.st2 .wo-k{color:var(--ac);background:none;border:1px solid var(--ac);letter-spacing:.24em;box-shadow:0 0 14px color-mix(in srgb,var(--ac) 50%,transparent)}
#aw-wo.st2 .wo-b{text-shadow:0 0 22px var(--ac),0 0 3px var(--ac)}
#aw-wo.st2 .wo-num{color:var(--ac);text-shadow:0 0 34px var(--ac),0 0 8px var(--ac)}
#aw-wo.st2 .wo-sm{color:#d5d8ff}
#aw-wo.st2 .wo-row,#aw-wo.st2 .wo-rk{background:rgba(255,255,255,.05);border:1px solid color-mix(in srgb,var(--ac) 65%,transparent);box-shadow:0 0 16px color-mix(in srgb,var(--ac) 25%,transparent)}
#aw-wo.st2 .wo-rk em{color:var(--ac);text-shadow:0 0 12px var(--ac)}
#aw-wo.st2 .wo-rk i{background:var(--ac);box-shadow:0 0 10px var(--ac)}
#aw-wo.st2 .wo-bars i{background:rgba(255,255,255,.18)}
#aw-wo.st2 .wo-bars i.hi{background:var(--ac);box-shadow:0 0 22px var(--ac)}
#aw-wo.st2 .wo-btn{background:var(--ac);color:#000;box-shadow:0 0 20px var(--ac)}
/* ===== estilo 3: Jornal (papel, serifa, tinta) ===== */
#aw-wo.st3{font-family:Georgia,"Times New Roman",serif;color:#1c1712;background:#f2e8d0}
#aw-wo.st3:after{opacity:.16;mix-blend-mode:multiply}
#aw-wo.st3 .wo-s{background-image:radial-gradient(rgba(28,23,18,.14) 1.2px,transparent 1.5px)!important;background-size:9px 9px!important;background-color:#f2e8d0}
#aw-wo.st3 .v1{background-color:#efd9c4}#aw-wo.st3 .v2{background-color:#e4e8d2}#aw-wo.st3 .v3{background-color:#e9dfd0}
#aw-wo.st3 .wo-s.on{animation:wo-in .6s cubic-bezier(.2,.8,.2,1)}
#aw-wo.st3 .wo-s:before{top:14px;left:14px;right:14px;bottom:14px;width:auto;height:auto;border:2px solid #1c1712;border-radius:0;background:none;transform:none}
#aw-wo.st3 .wo-s:after{top:20px;left:20px;right:20px;bottom:20px;width:auto;height:auto;border:1px solid #1c1712;border-radius:0;background:none;transform:none}
#aw-wo.st3 .wo-s.on:before,#aw-wo.st3 .wo-s.on:after{animation:none;rotate:none}
#aw-wo.st3 .wo-k{font-style:italic;letter-spacing:.12em;color:#b3261e;background:none;border-radius:0;border-top:2px solid #1c1712;border-bottom:2px solid #1c1712;padding:4px 10px}
#aw-wo.st3 .wo-b{font-style:italic;letter-spacing:-.02em;text-transform:none;text-shadow:none}
#aw-wo.st3 .wo-num{color:#b3261e;letter-spacing:-.04em;text-shadow:4px 4px 0 rgba(28,23,18,.12)}
#aw-wo.st3 .wo-sm{font-style:italic;font-weight:400;color:#3b322a}
#aw-wo.st3 .wo-row{background:none;border-radius:0;border-top:1px solid #1c1712;border-bottom:1px solid #1c1712;backdrop-filter:none}
#aw-wo.st3 .wo-rk{background:none;border-radius:0;border-bottom:1px dotted #1c1712}
#aw-wo.st3 .wo-rk em{color:#b3261e;font-style:italic}
#aw-wo.st3 .wo-rk i{background:#1c1712}
#aw-wo.st3 .wo-bars i{border-radius:2px 2px 0 0;background:rgba(28,23,18,.35)}
#aw-wo.st3 .wo-bars i.hi{background:#b3261e;box-shadow:none}
#aw-wo.st3 .wo-pg i{background:rgba(28,23,18,.2)}#aw-wo.st3 .wo-pg i.done:after,#aw-wo.st3 .wo-pg i.cur:after{background:#1c1712}
#aw-wo.st3 .wo-chip{background:#1c1712;color:#f2e8d0;backdrop-filter:none}
#aw-wo.st3 .wo-ft{color:#1c1712;left:28px;right:28px;bottom:24px}
#aw-wo.st3 .wo-pb{background:rgba(28,23,18,.15);color:#1c1712}
#aw-wo.st3 .wo-btn{background:#1c1712;color:#f2e8d0}
/* ===== estilo 4: Pop (cores chapadas, contorno preto, sombra dura) ===== */
#aw-wo.st4{color:#111;border:3px solid #111;box-shadow:8px 8px 0 #111;margin-bottom:12px}
#aw-wo.st4:after{opacity:.1}
#aw-wo.st4 .wo-s{background-image:none!important;background-color:#ffd23f}
#aw-wo.st4 .v1{background-color:#ff7eb6}#aw-wo.st4 .v2{background-color:#5ce1e6}#aw-wo.st4 .v3{background-color:#b8f27b}
#aw-wo.st4 .wo-s.on{animation:wo-in .6s cubic-bezier(.2,.8,.2,1)}
#aw-wo.st4 .wo-s:before{width:200px;height:200px;top:-60px;right:-60px;left:auto;bottom:auto;border:3px solid #111;border-radius:50%;background:#fff;transform:none}
#aw-wo.st4 .wo-s:after{width:170px;height:170px;bottom:-50px;left:-40px;top:auto;right:auto;border:3px solid #111;border-radius:24px;background:repeating-linear-gradient(45deg,#111 0 6px,transparent 6px 14px);transform:rotate(12deg)}
#aw-wo.st4 .wo-s.on:before{animation:none;rotate:none}
#aw-wo.st4 .wo-k{background:#111;color:#fff}
#aw-wo.st4 .wo-b{text-shadow:3px 3px 0 #fff}
#aw-wo.st4 .wo-num{text-shadow:5px 5px 0 #fff}
#aw-wo.st4 .wo-sm{font-weight:700}
#aw-wo.st4 .wo-row,#aw-wo.st4 .wo-rk{background:#fff;border:3px solid #111;box-shadow:4px 4px 0 #111;backdrop-filter:none}
#aw-wo.st4 .wo-rk em{color:#111}
#aw-wo.st4 .wo-rk i{background:#111}
#aw-wo.st4 .wo-bars i{background:#111;border-radius:8px 8px 0 0}
#aw-wo.st4 .wo-bars i.hi{background:#fff;box-shadow:0 0 0 3px #111}
#aw-wo.st4 .wo-lb{opacity:1}
#aw-wo.st4 .wo-pg i{background:rgba(17,17,17,.25)}#aw-wo.st4 .wo-pg i.done:after,#aw-wo.st4 .wo-pg i.cur:after{background:#111}
#aw-wo.st4 .wo-chip{background:#fff;color:#111;border:2px solid #111;backdrop-filter:none}
#aw-wo.st4 .wo-ft{color:#111;opacity:1}#aw-wo.st4 .wo-ft span,#aw-wo.st4 .wo-ft b{background:#fff;border:2px solid #111;padding:1px 7px;border-radius:99px}
#aw-wo.st4 .wo-pb{background:#fff;color:#111;border:2px solid #111}
#aw-wo.st4 .wo-btn{background:#111;color:#fff}
#aw-wo.st4 .wo-dot{border:2px solid #111}
@media (prefers-reduced-motion:reduce){#aw-wo *{animation-duration:.01s!important;animation-delay:0s!important;transition:none!important}}`;
    document.head.appendChild(s);
  }
  function woCount(el) {
    const to = +el.dataset.cu,
      fm = el.dataset.fm,
      pf = el.dataset.pf || "",
      sf = el.dataset.sf || "",
      t0 = performance.now() + 350,
      D = 1500;
    const put = (v) => {
      el.textContent =
        pf +
        (fm === "hm"
          ? hh(Math.round(v))
          : Math.round(v).toLocaleString("pt-BR")) +
        sf;
    };
    put(0);
    const step = (t) => {
      if (!document.contains(el)) return;
      const k = Math.max(0, Math.min(1, (t - t0) / D));
      put(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1 && el.closest(".wo-s.on")) requestAnimationFrame(step);
      else put(to);
    };
    requestAnimationFrame(step);
  }
  function woArm(root, i, ms) {
    clearTimeout(WO.t);
    WO.rem = ms;
    WO.t0 = Date.now();
    const n = root.querySelectorAll(".wo-s").length;
    if (WO.paused || i >= n - 1) return;
    WO.t = setTimeout(() => {
      if (document.getElementById("aw-wo") === root) woGo(i + 1);
    }, ms);
  }
  function woGo(i) {
    const root = document.getElementById("aw-wo");
    clearTimeout(WO.t);
    if (!root) return;
    const SL = root.querySelectorAll(".wo-s"),
      G = root.querySelectorAll(".wo-pg i");
    i = Math.max(0, Math.min(SL.length - 1, i));
    WO.i = i;
    const ct = root.querySelector(".wo-ct");
    if (ct) ct.textContent = i + 1 + "/" + SL.length;
    SL.forEach((s, k) => s.classList.toggle("on", k === i));
    G.forEach((g, k) => {
      g.className = k < i ? "done" : k === i ? "cur" : "";
    });
    root.querySelectorAll(".wo-s.on [data-cu]").forEach(woCount);
    woArm(root, i, WO_DUR);
  }
  function woPause() {
    const root = document.getElementById("aw-wo");
    if (!root) return;
    const b = root.querySelector(".wo-pb");
    if (WO.paused) {
      WO.paused = false;
      root.classList.remove("wo-paused");
      if (b) {
        b.textContent = "⏸";
        b.setAttribute("aria-label", "Pausar");
      }
      woArm(root, WO.i, Math.max(400, WO.rem));
    } else {
      WO.paused = true;
      clearTimeout(WO.t);
      WO.rem = Math.max(400, WO.rem - (Date.now() - WO.t0));
      root.classList.add("wo-paused");
      if (b) {
        b.textContent = "▶";
        b.setAttribute("aria-label", "Continuar");
      }
    }
  }
  function woInit() {
    const root = document.getElementById("aw-wo");
    if (!root) {
      clearTimeout(WO.t);
      return;
    }
    WO.paused = false;
    woGo(0);
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-wo]");
    if (!b) return;
    const a = b.dataset.wo;
    if (a === "next") woGo(WO.i + 1);
    else if (a === "prev") woGo(WO.i - 1);
    else if (a === "replay") woGo(0);
    else if (a === "pause") woPause();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== " " || !document.getElementById("aw-wo")) return;
    const tg = e.target;
    if (tg && /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(tg.tagName)) return;
    e.preventDefault();
    woPause();
  });
  function woHtml(R) {
    woCss();
    const Y = R.Y,
      p = P(Y, R.to),
      st = R.stat,
      sl = [],
      add = (bg, inner) =>
        sl.push(
          `<div class="wo-s v${sl.length % 4}" style="background-image:${bg}">${inner}</div>`,
        );
    const hrs = Math.round(st.m / 60),
      tot = Math.max(1, diff(p.from, R.to) + 1),
      cnt = (v, extra) =>
        `<span data-cu="${v}"${extra || ""}>${v.toLocaleString("pt-BR")}</span>`,
      row = (txt, k) =>
        `<div class="wo-row wu" style="animation-delay:${(0.5 + k * 0.4).toFixed(2)}s">${txt}</div>`,
      pl_ = (n, a, b) => n + " " + (n === 1 ? a : b),
      barsW = (v, hi, labs, cls) => {
        const mx = Math.max(1, ...v);
        return `<div class="wo-bars ${cls || ""}">${v.map((x, k) => `<i${k === hi ? ' class="hi"' : ""} style="--h:${Math.max(3, Math.round((x / mx) * 100))}%;--n:${k}"></i>`).join("")}</div><div class="wo-lb ${cls || ""}">${labs.map((l) => `<span>${l}</span>`).join("")}</div>`;
      };
    let bk = null,
      bm = 0;
    p.dk.forEach((k) => {
      if (p.D[k] > bm) {
        bm = p.D[k];
        bk = k;
      }
    });
    const SBA = ng(p)
        .slice()
        .sort((a, b) => b.tot - a.tot),
      SBs = SBA.slice(0, 3),
      mv = p.mo.map((o) => o.m),
      mmx = Math.max(0, ...mv),
      hi = mv.indexOf(mmx);
    /* horário, dia da semana e perfil */
    const H = p.H,
      sumH = H.reduce((a, x) => a + x, 0),
      per = [
        [
          "🦉 Coruja da madrugada",
          0,
          5,
          "Seu foco acorda quando o mundo dorme.",
          "da madrugada (0h às 5h)",
        ],
        [
          "🌅 Estudante matinal",
          5,
          12,
          "Você aproveita as primeiras horas do dia.",
          "da manhã (5h às 12h)",
        ],
        [
          "☀️ Estudante da tarde",
          12,
          18,
          "A tarde é o seu território.",
          "da tarde (12h às 18h)",
        ],
        [
          "🌙 Guardião da noite",
          18,
          24,
          "É quando o silêncio ajuda o seu foco.",
          "da noite (18h às 24h)",
        ],
      ].map(([n, a, b, d, w]) => ({
        n,
        d,
        w,
        v: H.slice(a, b).reduce((s, x) => s + x, 0),
      })),
      dom = sumH > 0 ? per.slice().sort((a, b) => b.v - a.v)[0] : null,
      pk = H.indexOf(Math.max(...H)),
      wv = p.wd.map((w) => (w.n ? w.m / w.n : 0)),
      wmx = Math.max(0, ...wv),
      wi = wv.indexOf(wmx),
      cons = st.d / tot,
      avgD = st.d ? st.m / st.d : 0,
      trait =
        cons >= 0.75
          ? [
              "🎯 Constante",
              "estudou em " + Math.round(cons * 100) + "% dos dias do ano",
            ]
          : avgD > 0 && bm >= 3 * avgD
            ? [
                "🏃 Maratonista",
                "chegou a estudar " + hh(Math.round(bm)) + " em um único dia",
              ]
            : SBA.length >= 5
              ? ["🧭 Explorador", "passeou por " + SBA.length + " matérias"]
              : null,
      persona = dom ? dom.n : trait ? trait[0] : "📚 Estudante dedicado";
    const sp = [
      [8, 0, "✨"],
      [24, 1.1, "🎧"],
      [42, 0.5, "⭐"],
      [60, 1.8, "✨"],
      [76, 0.9, "🎵"],
      [90, 2.2, "⭐"],
    ]
      .map(
        ([l, d, e]) =>
          `<span class="wsp" style="left:${l}%;animation-delay:${d}s">${e}</span>`,
      )
      .join("");
    /* 1 abertura */
    add(
      "linear-gradient(160deg,#1ed760 0%,#0b8a45 45%,#06170e 100%)",
      `${sp}<div class="wo-k wu wd1">Seu ${Y}</div><div class="wo-b wp wd2">em estudos</div><div class="wo-sm wu wd4">Vamos ver como foi o seu ano?</div>`,
    );
    /* 2 horas */
    add(
      "linear-gradient(160deg,#ff4ecd 0%,#7b2ff7 55%,#1b0b3a 100%)",
      `<div class="wo-sm wu wd1">Você estudou</div><div class="wo-num wp wd2">${cnt(hrs)}<small>h</small></div><div class="wo-sm wu wd4">É o mesmo que ${(hrs / 24).toFixed(1).replace(".", ",")} dias inteiros, 24 horas por dia.</div>`,
    );
    /* 3 dias */
    add(
      "linear-gradient(160deg,#ffb100 0%,#ff5e2b 55%,#3a0f0b 100%)",
      `<div class="wo-sm wu wd1">Foram</div><div class="wo-num wp wd2">${cnt(st.d)}<small>dias</small></div><div class="wo-sm wu wd4">de estudo, ${Math.round((st.d / tot) * 100)}% do ano. A constância é o seu superpoder.</div>`,
    );
    /* 4 sequência */
    if (st.st > 0)
      add(
        "linear-gradient(160deg,#ff3b3b 0%,#c2185b 55%,#2a0a1a 100%)",
        `<div class="wo-em wp wd1">🔥</div><div class="wo-sm wu wd2">Sua maior sequência</div><div class="wo-num wp wd3">${cnt(st.st)}<small>dias</small></div><div class="wo-sm wu wd5">seguidos, sem deixar a chama apagar.</div>`,
      );
    /* 5 dia mais insano */
    if (bk)
      add(
        "linear-gradient(160deg,#2d7dff 0%,#5b2bd8 55%,#0b0a2e 100%)",
        `<div class="wo-k wu wd1">Seu dia mais insano</div><div class="wo-b wp wd2">${DIAS[(parse(bk).getDay() + 6) % 7]}, ${bd(bk)}</div><div class="wo-num wp wd4"><span data-cu="${Math.round(bm)}" data-fm="hm">${hh(Math.round(bm))}</span></div><div class="wo-sm wu wd5">de estudo em um único dia.</div>`,
      );
    /* 6 matéria do ano */
    if (SBs.length)
      add(
        "linear-gradient(160deg,#00d4b4 0%,#0a7d8c 55%,#04141f 100%)",
        `<div class="wo-k wu wd1">Sua matéria do ano</div><div class="wo-b wp wd2">${esc(SBs[0].nm)}</div><div class="wo-sm wu wd3">${hh(SBs[0].tot)} de dedicação</div>${SBs.slice(
          1,
        )
          .map(
            (o, k) =>
              `<div class="wo-row wu wd${4 + k}">${k + 2}º ${esc(o.nm)} · ${hh(o.tot)}</div>`,
          )
          .join("")}`,
      );
    /* 7 top 5 */
    if (SBA.length >= 2)
      add(
        "linear-gradient(160deg,#ff8a00 0%,#e52e71 55%,#2a0a24 100%)",
        `<div class="wo-k wu wd1">Seu top ${Math.min(5, SBA.length)} do ano</div>${SBA.slice(
          0,
          5,
        )
          .map(
            (o, k) =>
              `<div class="wo-rk wu" style="animation-delay:${(0.45 + k * 0.3).toFixed(2)}s"><em>${k + 1}</em><span>${esc(o.nm)}</span><b>${hh(o.tot)}</b><i style="--w:${Math.max(4, Math.round((o.tot / SBA[0].tot) * 100))}%;--n:${k}"></i></div>`,
          )
          .join("")}`,
      );
    /* 8 matéria nova do ano */
    const nv = SBA.filter((o) => !o.before);
    if (nv.length)
      add(
        "linear-gradient(160deg,#a8e063 0%,#2e8b57 55%,#06180f 100%)",
        `<div class="wo-em wp wd1">🌱</div><div class="wo-k wu wd2">Nova na sua vida</div><div class="wo-b wp wd3">${esc(nv[0].nm)}</div><div class="wo-sm wu wd4">Você começou em ${Y} e já somou ${hh(nv[0].tot)}.</div>${nv.length > 1 ? `<div class="wo-sm wu wd5">E mais ${pl_(nv.length - 1, "matéria nova", "matérias novas")}.</div>` : ""}`,
      );
    /* 9 mês mais forte */
    if (mmx > 0)
      add(
        "linear-gradient(160deg,#ffd400 0%,#ff7a00 55%,#3a1a00 100%)",
        `<div class="wo-k wu wd1">Seu mês mais forte</div><div class="wo-b wp wd2">${MN[hi]}</div><div class="wo-sm wu wd3">${hh(mmx)} estudadas</div>${barsW(mv, hi, MI)}`,
      );
    /* 10 dia da semana */
    if (wmx > 0)
      add(
        "linear-gradient(160deg,#36d1dc 0%,#5b86e5 55%,#0b1330 100%)",
        `<div class="wo-k wu wd1">Seu dia da semana</div><div class="wo-b wp wd2">${WDN[wi]} é o seu dia</div><div class="wo-sm wu wd3">média de ${hh(Math.round(wmx))} por dia</div>${barsW(wv, wi, ["S", "T", "Q", "Q", "S", "S", "D"])}`,
      );
    /* 11 horário nobre */
    if (sumH > 0)
      add(
        "linear-gradient(160deg,#42275a 0%,#734b6d 50%,#0d0716 100%)",
        `<div class="wo-k wu wd1">Seu horário nobre</div><div class="wo-b wp wd2">${pk}h às ${(pk + 1) % 24}h</div><div class="wo-sm wu wd3">${dom ? "Você estuda mais no período " + dom.w + "." : ""}</div>${barsW(
          H,
          pk,
          H.map((_, k) => (k % 6 === 0 ? k + "h" : "")),
          "t24",
        )}`,
      );
    /* 12 blocos de foco */
    const ses = p.ses || [];
    if (ses.length) {
      const sm = ses.reduce((a, x) => a + x.m, 0);
      add(
        "linear-gradient(160deg,#00c6ff 0%,#0072ff 55%,#02102e 100%)",
        `<div class="wo-sm wu wd1">Você fez</div><div class="wo-num wp wd2">${cnt(ses.length)}<small>blocos</small></div><div class="wo-sm wu wd4">de foco, com ${hh(Math.round(sm / ses.length))} em média cada.</div>${st.blk ? `<div class="wo-row wu wd5">⏱️ Maior bloco: ${hh(Math.round(st.blk))} sem parar</div>` : ""}`,
      );
    }
    /* 13 foco e aprendizados */
    const lg2 = (S.log || []).filter((x) => x.d >= p.from && x.d <= p.to),
      fo = lg2.filter((x) => x.f > 0),
      apr = lg2.filter((x) => x.w).length,
      dn = DONE(p).length,
      af = fo.length ? fo.reduce((a, x) => a + x.f, 0) / fo.length : 0;
    if (fo.length || apr || dn) {
      let k = 0;
      add(
        "linear-gradient(160deg,#f7971e 0%,#ffd200 40%,#c2410c 100%)",
        `<div class="wo-k wu wd1">Foco e aprendizados</div>${fo.length ? `<div class="wo-num wp wd2">★ ${af.toFixed(1).replace(".", ",")}</div><div class="wo-sm wu wd3">foco médio, de 1 a 5</div>` : ""}${apr ? row("📝 " + pl_(apr, "aprendizado registrado", "aprendizados registrados"), k++ + 3) : ""}${dn ? row("✅ " + pl_(dn, "tópico concluído", "tópicos concluídos"), k++ + 3) : ""}`,
      );
    }
    /* 14 conquistas */
    const lgh = LGH(p),
      ups = lgh.filter((x) => x.r === "up").length,
      chh = CHH(p),
      chw = chh.filter((x) => x.res === "win").length,
      buys = ((S.shop && S.shop.buy) || []).filter((x) => {
        const k = fmt(new Date(x.t));
        return k >= p.from && k <= p.to;
      }).length;
    let elos = 0;
    Object.entries((S.elos && S.elos.h) || {}).forEach(([k, v]) => {
      if (k >= p.from && k <= p.to) elos += Math.max(0, v);
    });
    const cq = [];
    if (lgh.length)
      cq.push(
        "🏅 Liga final: " +
          LGN(lgh[lgh.length - 1].to) +
          (ups ? " · " + pl_(ups, "subida", "subidas") : ""),
      );
    if (chh.length)
      cq.push(
        "🛡️ " +
          chw +
          " de " +
          pl_(chh.length, "desafio vencido", "desafios vencidos"),
      );
    if (elos > 0) cq.push("🪙 " + Math.round(elos) + " Elos ganhos");
    if (buys) cq.push("🛒 " + pl_(buys, "compra", "compras") + " na loja");
    if (cq.length)
      add(
        "linear-gradient(160deg,#f6d365 0%,#fda085 45%,#3b1f0a 100%)",
        `<div class="wo-em wp wd1">🏆</div><div class="wo-k wu wd2">Suas conquistas</div>${cq.map((x, k) => row(x, k + 2)).join("")}`,
      );
    /* 15 comparação com o ano anterior */
    const pv = yrs().includes(Y - 1) ? resFor(Y - 1) : null;
    if (pv && pv.st === "final" && pv.R.stat && pv.R.stat.m > 0) {
      const d = Math.round((st.m / pv.R.stat.m - 1) * 100);
      add(
        "linear-gradient(160deg,#1ed760 0%,#0a8f6a 55%,#04140f 100%)",
        `<div class="wo-k wu wd1">Comparado a ${Y - 1}</div><div class="wo-num wp wd2"><span data-cu="${Math.abs(d)}" data-pf="${d >= 0 ? "▲ +" : "▼ −"}" data-sf="%">${d >= 0 ? "▲ +" : "▼ −"}${Math.abs(d)}%</span></div><div class="wo-sm wu wd4">${d >= 0 ? "mais horas de estudo do que no ano passado." : "um ano mais leve. O próximo é a hora da virada."}</div>`,
      );
    }
    /* 16 tipo de estudante */
    if (dom || trait)
      add(
        "linear-gradient(160deg,#6a11cb 0%,#2575fc 55%,#0a0a2a 100%)",
        `${sp}<div class="wo-k wu wd1">Seu tipo de estudante</div><div class="wo-b wp wd3">${persona}</div>${dom ? `<div class="wo-sm wu wd4">${dom.d} ${Math.round((dom.v / sumH) * 100)}% do seu estudo foi no período ${dom.w}.</div>` : ""}${trait ? `<div class="wo-row wu wd5">com um toque de ${trait[0]}: ${trait[1]}</div>` : ""}`,
      );
    /* 17 cor do ano */
    const CL = SBA.slice(0, 6).filter((o) => o.s && o.s.color),
      ctot = CL.reduce((a, o) => a + o.tot, 0);
    if (CL.length >= 2 && ctot > 0) {
      let acc = 0;
      const stops = CL.map((o) => {
        const mid = Math.round(((acc + o.tot / 2) / ctot) * 100);
        acc += o.tot;
        return `${o.s.color} ${mid}%`;
      }).join(",");
      add(
        `linear-gradient(160deg,${stops})`,
        `<div class="wo-k wu wd1">A cor do seu ano</div><div class="wo-sm wu wd2">Misturamos as cores das suas matérias, na proporção das horas.</div>${CL.slice(
          0,
          4,
        )
          .map((o, k) =>
            row(
              `<span class="wo-dot" style="background:${o.s.color}"></span>${esc(o.nm)} · ${Math.round((o.tot / ctot) * 100)}%`,
              k + 2,
            ),
          )
          .join("")}`,
      );
    }
    /* 18 seu ano em uma frase */
    add(
      "linear-gradient(160deg,#ff8a00 0%,#e52e71 55%,#1a0a2e 100%)",
      `<div class="wo-k wu wd1">Seu ano em uma frase</div><div class="wo-b wp wd2">Você é ${persona}</div>${wmx > 0 ? `<div class="wo-sm wu wd3">tem ${WDN[wi]} como dia forte</div>` : ""}${mmx > 0 ? `<div class="wo-sm wu wd4">e ${MN[hi]} como mês de ouro.</div>` : ""}<div class="wo-row wu wd5">${pl_(st.d, "dia", "dias")} · ${hrs}h · sequência de ${pl_(st.st || 0, "dia", "dias")}</div>`,
    );
    /* 19 final */
    add(
      "linear-gradient(160deg,#4b1fa8 0%,#2a1d5c 55%,#150f30 100%)",
      `${sp}<div class="wo-em wp wd1">🏆</div><div class="wo-b wp wd2">Foi um ano e tanto!</div><div class="wo-sm wu wd4">Agora vem a premiação.</div><button class="wo-btn wu wd5" data-wo="replay">🔁 Rever resumo</button>`,
    );
    return `<div id="aw-wo" class="st1"><div class="wo-chip">Seu ${Y}</div><div class="wo-ft"><span>Corrente de Estudos</span><b class="wo-ct">1/${sl.length}</b></div><div class="wo-pg">${sl.map(() => "<i></i>").join("")}</div>${sl.join("")}<div class="wo-t l" data-wo="prev"></div><div class="wo-t r" data-wo="next"></div><button class="wo-pb" data-wo="pause" aria-label="Pausar" title="Pausar (barra de espaço)">⏸</button></div>`;
  }
  /* ---------- 🎵 Música do resumo: sorteia 1 de 2 faixas a cada vez que o resumo abre ---------- */
  const WM = { a: null, root: null, n: -1 },
    WM_T = ["audio/wrapped-1.mp3", "audio/wrapped-2.mp3"];
  const wmStop = () => {
    if (WM.a) {
      WM.a.pause();
      WM.a = null;
    }
    WM.root = null;
  };
  const wmNew = (root) => {
    wmStop();
    WM.root = root;
    const a = new Audio(WM_T[Math.floor(Math.random() * WM_T.length)]);
    a.loop = true;
    a.volume = 0.6;
    WM.a = a;
    a.play().catch(() => {});
  };
  setInterval(() => {
    const root = document.getElementById("aw-wr") || document.getElementById("aw-wo");
    if (!root || !root.isConnected) return wmStop();
    if (root !== WM.root) wmNew(root);
    const paused = root.classList.contains("wr-paused") || root.classList.contains("wo-paused");
    if (paused && !WM.a.paused) WM.a.pause();
    else if (!paused && WM.a.paused) WM.a.play().catch(() => {});
  }, 300);
  document.addEventListener("click", (e) => {
    if (e.target.closest('[data-wr="replay"],[data-wo="replay"]') && WM.root) wmNew(WM.root);
  });
  /* desafios para o ano seguinte: metas por regra, a partir dos recordes até o ano da cerimônia */
  function chalData(R) {
    if (!R.stat) return [];
    const ys = yrs().filter((y) => y <= R.Y),
      st = ys.map((y) => (y === R.Y ? R.stat : P(y, toFor(y)).stat));
    return RM.map(([k, n, f]) => ({
      k,
      n,
      f,
      rec: Math.max(0, ...st.map((s) => s[k] || 0)),
      cur: R.stat[k] || 0,
    })).filter((x) => x.rec > 0);
  }
  const chalGoal = (x) =>
    ({
      day: "Estudar mais de " + hh(x.rec) + " em um único dia",
      wk: "Passar de " + hh(x.rec) + " em uma semana",
      mon: "Passar de " + hh(x.rec) + " em um mês",
      st: "Fazer uma sequência de " + (x.rec + 1) + " dias seguidos",
      blk: "Fazer um bloco contínuo maior que " + hh(x.rec),
      m:
        "Passar de " +
        hh(x.rec) +
        " no ano (média de " +
        hh(Math.ceil(x.rec / 365)) +
        " por dia)",
    })[x.k];
  function chalTable(R) {
    const L = chalData(R);
    return `<div class="aw-sc"><table><thead><tr><th>Desafio</th><th>Recorde atual</th><th>${R.Y}</th></tr></thead><tbody>${L.map(
      (x) =>
        `<tr><td><b>${chalGoal(x)}</b><br><span class="sub">${x.n}</span></td><td>${F[x.f](x.rec)}</td><td>${F[x.f](x.cur)}${x.cur >= x.rec ? " 🔨" : ""}</td></tr>`,
    ).join(
      "",
    )}</tbody></table></div><p class="sub">Metas calculadas a partir dos seus recordes. Passar do recorde atual é recorde histórico.</p>`;
  }
  const chalSec = (R) =>
    chalData(R).length
      ? `<div class="aw-sec"><h2>🎯 Desafios para ${R.Y + 1}</h2>${chalTable(R)}</div>`
      : "";

  /* ---------- HTML ---------- */
  const marg = (d, n) =>
    n.length < 2
      ? "único indicado"
      : Math.abs(n[0].v - n[1].v) < 1e-9
        ? "empate em " + d.f(n[0].v) + " · desempate: " + d.tn
        : "vantagem de " + d.f(Math.abs(n[0].v - n[1].v));
  const nom = (d, n) =>
    n
      .slice(1, 3)
      .map(
        (x, i) =>
          `<div class="aw-n">${i ? "🥉" : "🥈"} ${esc(x.l)} <b>${d.f(x.v)}</b></div>`,
      )
      .join("");
  const rankAll = (d, n) =>
    n
      .slice(1)
      .map(
        (x, i) =>
          `<div class="aw-n">${["🥈", "🥉", "4º", "5º"][i]} ${esc(x.l)} <b>${d.f(x.v)}</b>${x.x ? " · " + esc(x.x) : ""}</div>`,
      )
      .join("");
  const noms = (d, n) =>
    `<div class="aw-noms"><div class="aw-m">${n.length > 1 ? "Indicados" : "Único indicado"}</div>${n
      .slice()
      .sort((a, b) => a.l.localeCompare(b.l, "pt"))
      .map((x) => `<div class="aw-nm">${esc(x.l)}</div>`)
      .join("")}</div>`;
  function card(c, lead, Y) {
    const d = CBY[c.id],
      w = c.n[0],
      bg = !lead && Y ? badge(Y, c) : "";
    return `<div class="aw-card${lead ? " lead" : ""}"><div class="aw-ct"><span>${d.e}</span>${esc(d.n)}</div>${d.ds ? `<div class="aw-m">${esc(d.ds)}</div>` : ""}<div class="aw-w">${lead ? "👑" : "🥇"} ${esc(w.l)}${bg ? ` <span style="font-size:.6em;font-weight:600;opacity:.85;white-space:nowrap">${bg}</span>` : ""}</div><div class="aw-v">${d.f(w.v)}${w.x ? " · " + esc(w.x) : ""}</div>${lead ? '<div class="aw-m">líder na parcial</div>' : `<div class="aw-m">${marg(d, c.n)}</div>${nom(d, c.n)}`}</div>`;
  }
  function heroHtml(R, lead) {
    const h = R.hero;
    if (!h) return "";
    return `<div class="aw-hero"><div class="aw-ht">🎓 Estudante do Ano${lead ? " (parcial)" : ""}</div><div class="aw-big aw-shine">${h.sc}<small>/100</small></div><div class="aw-m">${h.rk}º melhor ano entre ${h.n} anos com dados</div>${lead ? "" : cmpHtml(R)}<div class="aw-bars">${h.p.map((q) => `<div><span>${q.n}</span><div class="aw-bar"><i style="width:${Math.max(3, Math.round((q.v / q.mx) * 100))}%"></i></div><b>${F[q.f](q.v)}</b></div>`).join("")}</div></div>`;
  }
  function recHtml(R) {
    if (!R.rec || !R.rec.length) return "";
    return `<div class="aw-sec"><h2>🔨 Recordes quebrados no ano</h2><div class="aw-grid">${R.rec.map((r, i) => `<div class="aw-card"><div class="aw-ct"><span>${i ? "🔨" : "👑"}</span>${r.n}${i ? "" : " · Recorde do Ano"}</div><div class="aw-w">${F[r.f](r.v)}</div><div class="aw-m">antes: ${F[r.f](r.p)} (+${Math.round((r.v / r.p - 1) * 100)}%)</div></div>`).join("")}</div></div>`;
  }
  function stage(Y, R) {
    const it = cerItems(R),
      N = it.length,
      i = awCer.i,
      c = it[i],
      last = i + 1 >= N;
    let h = `<div class="aw-stage"><div class="aw-prog">Cerimônia ${Y} · ${i + 1} de ${N}</div>`;
    if (c.intro) {
      h += `<div class="aw-ct big">🎬 Seu ano em 60 segundos</div>${wrSt() === 1 ? woHtml(R) : wrapHtml(R)}<div class="aw-m">Toque nas laterais ou deslize para navegar · segure para pausar</div>${wrPick()}`;
    } else if (c.chal) {
      h += `<div class="aw-ct big">🎯 Desafios para ${Y + 1}</div><div class="aw-sec">${chalTable(R)}</div>`;
    } else if (c.top) {
      h += `<div class="aw-ct big">🏅 Maiores vencedores da noite</div><div class="aw-sec">${topCards(topWinners(R))}</div>`;
    } else if (c.hero) {
      h +=
        `<div class="aw-ct big">🎓 Prêmio principal</div>` +
        (awCer.open
          ? heroHtml(R, false)
          : `<div class="aw-env">✉️</div><button class="btn main" data-aw="open">Abrir envelope</button>`);
    } else {
      const d = CBY[c.id],
        w = c.n[0],
        bg = awCer.open ? badge(Y, c) : "",
        sy = awCer.open ? say(Y, c) : "";
      h += `<div class="aw-ct big"><span>${d.e}</span>${esc(d.n)}</div>`;
      if (d.ds) h += `<div class="aw-m">${esc(d.ds)}</div>`;
      h += awCer.open
        ? `<div class="aw-win"><div class="aw-sparks">✨ 🎉 ✨</div><div class="aw-wbig aw-shine">${esc(w.l)}</div>${bg ? `<div class="aw-m"><b>${bg}</b> <span style="opacity:.7">(P = vezes que ganhou · S = anos seguidos)</span></div>` : ""}${sy ? `<div class="aw-m">🎤 ${esc(sy)}</div>` : ""}<div class="aw-vbig">${d.f(w.v)}${w.x ? " · " + esc(w.x) : ""}</div><div class="aw-m">${marg(d, c.n)}</div>${rankAll(d, c.n)}</div>`
        : `${noms(d, c.n)}<div class="aw-env">✉️</div><button class="btn main" data-aw="open">Abrir envelope</button>`;
    }
    if (awCer.open || c.top || c.intro || c.chal)
      h += `<div class="aw-act"><button class="btn main" data-aw="next">${last ? "Ver resultado final" : "Próxima categoria →"}</button></div>`;
    return (
      h +
      `<div class="aw-act"><button class="btn" data-aw="skip" data-y="${Y}">Pular cerimônia</button></div></div>`
    );
  }
  const days = (a, b) => Math.max(0, diff(a, b));
  function yearHtml(Y) {
    const a = cfg(),
      r = resFor(Y),
      R = r.R,
      t = fmt(now());
    if (awCer && awCer.Y === Y) return stage(Y, R);
    if (r.st === "final" && !a.seen[Y] && R.c.length)
      return `<div class="aw-stage"><div class="aw-ct big">🏆 Awards ${Y}</div><p class="aw-m">A cerimônia chegou! ${R.c.length} categorias, uma por vez.</p><div class="aw-env">🎬</div><div class="aw-act"><button class="btn main" data-aw="start" data-y="${Y}">▶ Começar cerimônia</button> <button class="btn" data-aw="skip" data-y="${Y}">Ver tudo de uma vez</button></div></div>`;
    const to = r.st === "final" ? R.to : r.to,
      lead = r.st !== "final";
    let st =
      r.st === "final"
        ? `🏆 Resultado oficial · cerimônia em ${bd(r.C)} · dados até ${bd(R.to)}`
        : r.st === "frozen"
          ? `🔒 Parciais congeladas em ${bd(r.fr)} (dados até ${bd(r.to)}). Faltam ${days(t, r.C)} dia(s) para a cerimônia de ${bd(r.C)}: os líderes podem mudar!`
          : `⏳ Parciais ao vivo até ${bd(r.to)}. Faltam ${days(t, r.C)} dia(s) para a cerimônia (${bd(r.C)}). Elas congelam em ${bd(r.fr)}.`;
    let h = `<div class="aw-hd"><div class="aw-st">${st}</div></div>`;
    if (!R.c.length)
      return (
        h +
        `<p class="sub">Sem dados suficientes em ${Y} para premiar.</p>` +
        cfgHtml(Y, r)
      );
    if (!lead)
      h += `<p class="sub">Ao lado dos vencedores: P = vezes que ganhou a categoria · S = anos seguidos vencendo (só aparece a partir de 2).</p>`;
    h += heroHtml(R, lead);
    h += monthsHtml(Y, to);
    Object.keys(G).forEach((g) => {
      const L = R.c.filter((c) => CBY[c.id].g === g);
      if (L.length)
        h += `<div class="aw-sec"><h2>${G[g]}</h2><div class="aw-grid">${L.map((c) => card(c, lead, Y)).join("")}</div></div>`;
    });
    if (!lead) h += recHtml(R) + topHtml(R) + chalSec(R);
    return h + cfgHtml(Y, r);
  }
  function cfgHtml(Y, r) {
    const a = cfg();
    return `<details class="aw-cfg"><summary>⚙️ Configurar ${Y}</summary><div class="aw-row"><label>Data da cerimônia <input type="date" id="aw-cd" data-y="${Y}" value="${cerDate(Y)}"></label><span class="sub">Os dados contam até o dia anterior.</span></div>
 <div class="aw-row"><label>Dia que congela as parciais <input type="date" id="aw-fd" data-y="${Y}" value="${frzDate(Y)}"></label><button class="btn" data-aw="frzreset" data-y="${Y}">Padrão (${FRZ} dias antes)</button><span class="sub">A partir desse dia as parciais deixam de atualizar (suspense até a cerimônia). Tem que ser antes da cerimônia.</span></div>
 ${wrPick()}
 <div class="aw-row">${r.st === "final" ? `<button class="btn" data-aw="redo" data-y="${Y}">🎬 Rever cerimônia</button><button class="btn" data-aw="recalc" data-y="${Y}">♻️ Recalcular resultado</button>` : ""}</div>
 <details><summary>🧩 Atividades que não são matérias (ficam fora das categorias de matéria)</summary><div class="aw-gen">${S.subjects.map((s) => `<label><input type="checkbox" data-awgen="${s.id}"${a.gen.includes(s.id) ? " checked" : ""}> ${esc(s.name)}</label>`).join("")}</div><p class="sub">Depois de mudar, use "Recalcular" nos anos já encerrados.</p></details>
 <details><summary>🌍 Matérias que contam como idioma</summary><div class="aw-gen">${S.subjects.map((s) => `<label><input type="checkbox" data-awlang="${s.id}"${a.lang.includes(s.id) ? " checked" : ""}> ${esc(s.name)}</label>`).join("")}</div></details></details>`;
  }
  function hof(ys) {
    const rows = ys
      .slice()
      .reverse()
      .map((y) => {
        const r = resFor(y),
          R = r.R,
          w = (id) => {
            const c = R.c.find((x) => x.id === id);
            return c ? esc(c.n[0].l) : "—";
          },
          s = R.stat || {};
        return `<tr><td><button class="btn" data-aw="tab" data-v="${y}">${y}</button></td><td>${hh(s.m || 0)}</td><td>${s.d || 0}</td><td>${s.st || 0}</td><td>${R.hero ? R.hero.sc + "/100" : "—"}</td><td>${w("mat")}</td><td>${w("mes")}</td><td>${(R.rec || []).length}</td><td>${r.st === "final" ? "🏆" : r.st === "frozen" ? "🔒" : "⏳"}</td></tr>`;
      })
      .join("");
    return `<div class="aw-sec"><h2>🏛️ Hall da fama</h2><div class="aw-sc"><table><thead><tr><th>Ano</th><th>Horas</th><th>Dias</th><th>Streak</th><th>Estudante do Ano</th><th>Matéria do Ano</th><th>Melhor mês</th><th>Recordes</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></div>${hofChart(ys)}${hofRank(ys)}${hofRecs(ys)}${hofCats(ys)}`;
  }
  /* classificação geral: soma de todos os prêmios de todas as cerimônias encerradas (só dia da semana, mês e matéria) */
  function hofRank(ys) {
    const fin = ys
      .map((y) => ({ y, r: resFor(y) }))
      .filter((o) => o.r.st === "final");
    if (!fin.length) return "";
    const m = new Map();
    fin.forEach(({ y, r }) =>
      tally(r.R).forEach((e) => {
        const o = m.get(e.l) || { l: e.l, k: e.k, n: 0, ys: new Set() };
        o.n += e.cats.length;
        o.ys.add(y);
        m.set(e.l, o);
      }),
    );
    const T = [...m.values()]
      .sort(
        (a, b) =>
          b.n - a.n || b.ys.size - a.ys.size || a.l.localeCompare(b.l, "pt"),
      )
      .slice(0, 10);
    if (!T.length) return "";
    return `<div class="aw-sec"><h2>🏆 Classificação geral dos maiores vencedores</h2><p class="sub">Soma de todos os prêmios de todas as cerimônias encerradas (${fin.length} ${fin.length === 1 ? "ano" : "anos"}). Entram dia da semana, mês e matéria; desempate por mais cerimônias vencidas.</p><div class="aw-sc"><table><thead><tr><th>#</th><th>Vencedor</th><th>Tipo</th><th>Prêmios</th><th>Cerimônias</th></tr></thead><tbody>${T.map(
      (o, i) =>
        `<tr><td>${["🥇", "🥈", "🥉"][i] || i + 1 + "º"}</td><td><b>${esc(o.l)}</b></td><td>${o.k}</td><td><b>${o.n}</b></td><td>${o.ys.size}</td></tr>`,
    ).join("")}</tbody></table></div></div>`;
  }
  /* recordes das premiações, somando só as cerimônias já encerradas */
  function hofRecs(ys) {
    const fin = ys
      .map((y) => ({ y, r: resFor(y) }))
      .filter((o) => o.r.st === "final");
    if (!fin.length) return "";
    const best = (arr, key) => {
      if (!arr.length) return [];
      const mx = Math.max(...arr.map(key));
      return arr.filter(
        (x) => key(x) === mx,
      ); /* todos que empatam no recorde */
    };
    const lst = (L, f) =>
      L.slice(0, 3).map(f).join("<br>") +
      (L.length > 3 ? "<br>+" + (L.length - 3) : "");
    const rows = [];
    /* 1) vencedor com mais prêmios numa única noite */
    const nights = [];
    fin.forEach(({ y, r }) =>
      tally(r.R).forEach((e) => nights.push({ y, l: e.l, n: e.cats.length })),
    );
    const a = best(nights, (x) => x.n);
    if (a.length && a[0].n >= 2)
      rows.push([
        "🏅 Mais prêmios numa noite",
        lst(a, (x) => `<b>${esc(x.l)}</b> · ${x.y}`),
        pn(a[0].n, "prêmio", "prêmios"),
      ]);
    /* 2) e 3) o mesmo vencedor na mesma categoria, em vários anos (rótulos com data nunca repetem, ficam de fora) */
    const byCat = new Map();
    fin.forEach(({ y, r }) =>
      r.R.c.forEach((c) => {
        const w = c.n && c.n[0];
        if (!w || !w.l || !CBY[c.id] || /\d{1,2}\/\d{1,2}/.test(w.l)) return;
        const k = c.id + "\u0001" + w.l,
          e = byCat.get(k) || { id: c.id, l: w.l, ys: [] };
        e.ys.push(y);
        byCat.set(k, e);
      }),
    );
    const reps = [...byCat.values()].map((e) => {
      e.ys.sort((x, z) => x - z);
      let run = 1,
        rs = e.ys[0],
        bn = 1,
        bs = e.ys[0];
      for (let i = 1; i < e.ys.length; i++) {
        if (e.ys[i] === e.ys[i - 1] + 1) run++;
        else {
          run = 1;
          rs = e.ys[i];
        }
        if (run > bn) {
          bn = run;
          bs = rs;
        }
      }
      return { id: e.id, l: e.l, P: e.ys.length, S: bn, from: bs };
    });
    const who = (x) =>
      `<b>${esc(x.l)}</b> · ${CBY[x.id].e} ${esc(CBY[x.id].n)}`;
    const b = best(reps, (x) => x.P);
    if (b.length && b[0].P >= 2)
      rows.push([
        "🔁 Mais vitórias na mesma categoria",
        lst(b, who),
        b[0].P + "×",
      ]);
    const c = best(reps, (x) => x.S);
    if (c.length && c[0].S >= 2)
      rows.push([
        "🔥 Maior sequência de anos seguidos",
        lst(c, (x) => who(x) + " · " + x.from + "–" + (x.from + x.S - 1)),
        c[0].S + " anos",
      ]);
    /* 4) maior nota de Estudante do Ano */
    const hs = fin
      .filter((o) => o.r.R.hero)
      .map((o) => ({ y: o.y, sc: o.r.R.hero.sc }));
    const d = best(hs, (x) => x.sc);
    if (d.length)
      rows.push([
        "🎓 Maior nota de Estudante do Ano",
        lst(d, (x) => String(x.y)),
        d[0].sc + "/100",
      ]);
    if (!rows.length) return "";
    return `<div class="aw-sec"><h2>🏛️ Recordes das premiações</h2><p class="sub">Conta só cerimônias já encerradas (${fin.length} ${fin.length === 1 ? "ano" : "anos"}).</p><div class="aw-sc"><table><thead><tr><th>Recorde</th><th>Quem</th><th>Valor</th></tr></thead><tbody>${rows.map((q) => `<tr><td>${q[0]}</td><td>${q[1]}</td><td><b>${q[2]}</b></td></tr>`).join("")}</tbody></table></div></div>`;
  }
  /* maiores vencedores de cada categoria, somando só as cerimônias já encerradas */
  function hofCats(ys) {
    const fin = ys.map((y) => resFor(y)).filter((r) => r.st === "final");
    if (!fin.length) return "";
    const out = [];
    Object.keys(G).forEach((g) => {
      const part = [];
      CATS.filter((c) => c.g === g).forEach((c) => {
        const m = new Map();
        fin.forEach((r) => {
          const k = r.R.c.find((x) => x.id === c.id),
            w = k && k.n[0];
          if (w) m.set(w.l, (m.get(w.l) || 0) + 1);
        });
        if (!m.size) return;
        const mx = Math.max(...m.values()),
          T = [...m].filter(([, n]) => n === mx).map(([l]) => l),
          tot = [...m.values()].reduce(
            (q, n) => q + n,
            0,
          ); /* anos em que a categoria foi premiada */
        let who, cnt;
        if (mx === 1 && fin.length > 1) {
          who =
            '<span class="sub">sem repetição (um vencedor diferente por ano)</span>';
          cnt = mx + "×/" + tot;
        } else {
          who =
            "<b>" +
            T.slice(0, 3).map(esc).join(", ") +
            "</b>" +
            (T.length > 3 ? " +" + (T.length - 3) : "");
          cnt = mx + "×/" + tot;
        }
        part.push(
          `<tr><td>${c.e} ${esc(c.n)}</td><td>${who}</td><td>${cnt}</td></tr>`,
        );
      });
      if (part.length)
        out.push(`<tr><th colspan="3">${G[g]}</th></tr>` + part.join(""));
    });
    if (!out.length) return "";
    return `<div class="aw-sec"><h2>🏆 Maiores vencedores de cada categoria</h2><p class="sub">Conta só cerimônias já encerradas (${fin.length} ${fin.length === 1 ? "ano" : "anos"}). Ex.: 2×/3 = ganhou 2 dos 3 anos em que a categoria foi premiada.</p><div class="aw-sc"><table><thead><tr><th>Categoria</th><th>Maior vencedor</th><th>Vitórias/anos</th></tr></thead><tbody>${out.join("")}</tbody></table></div></div>`;
  }
  function draw() {
    if (curPage !== "awards") return;
    const el = document.getElementById("aw");
    if (!el) return;
    const ys = yrs();
    if (!ys.length) {
      el.innerHTML =
        '<p class="sub">Registre estudos para começar a premiação.</p>';
      return;
    }
    if (!awTab || (awTab !== "hof" && !ys.includes(+awTab)))
      awTab = String(ys[ys.length - 1]);
    let h = `<div class="aw-tabs">${["hof"]
      .concat(ys.slice().reverse())
      .map(
        (v) =>
          `<button class="${String(v) === awTab ? "on" : ""}" data-aw="tab" data-v="${v}">${v === "hof" ? "🏛️ Hall da fama" : v}</button>`,
      )
      .join("")}</div>`;
    h += awTab === "hof" ? hof(ys) : yearHtml(+awTab);
    if (el._h !== h) {
      el.innerHTML = h;
      el._h = h;
      try {
        wrInit();
        woInit();
      } catch (e) {
        console.error("Wrapped:", e);
      }
    }
  }

  /* ---------- eventos ---------- */
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-aw]");
    if (!b) return;
    const a = b.dataset.aw,
      Y = +(b.dataset.y || awTab);
    if (a === "tab") {
      awTab = b.dataset.v;
      awCer = null;
    } else if (a === "start" || a === "redo") awCer = { Y, i: 0, open: false };
    else if (a === "open") {
      if (awCer) awCer.open = true;
    } else if (a === "next") {
      if (awCer) {
        const N = cerItems(resFor(awCer.Y).R).length;
        if (awCer.i + 1 >= N) {
          cfg().seen[awCer.Y] = 1;
          save();
          awCer = null;
        } else {
          awCer.i++;
          awCer.open = false;
        }
      }
    } else if (a === "skip") {
      cfg().seen[Y] = 1;
      save();
      awCer = null;
    } else if (a === "wrs") {
      cfg().wrs = +b.dataset.v;
      if (document.getElementById("aw-wr")) WR.keep = WR.i;
      save();
    } else if (a === "frzreset") {
      delete cfg().frz[Y];
      clr();
      save();
      toast("Congelamento de " + Y + " voltou ao padrão.");
    } else if (a === "recalc") {
      if (
        !confirm(
          "Recalcular o resultado de " +
            Y +
            " com os dados atuais? O resultado salvo será substituído.",
        )
      )
        return;
      delete cfg().res[Y];
      clr();
      save();
    }
    render();
  });
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (!t) return;
    if (t.id === "aw-cd") {
      const Y = +t.dataset.y,
        a = cfg();
      if (t.value && t.value > Y + "-01-01") a.cer[Y] = t.value;
      else delete a.cer[Y];
      delete a.res[Y];
      clr();
      save();
      render();
      toast("Data da cerimônia de " + Y + " atualizada.");
    } else if (t.id === "aw-fd") {
      const Y = +t.dataset.y,
        a = cfg();
      if (t.value && t.value > Y + "-01-01" && t.value < cerDate(Y)) {
        a.frz[Y] = t.value;
        toast("Parciais de " + Y + " congelam em " + bd(t.value) + ".");
      } else {
        delete a.frz[Y];
        toast("Dia inválido: precisa ser antes da cerimônia. Voltei ao padrão.");
      }
      clr();
      save();
      render();
    } else if (t.dataset && t.dataset.awlang) {
      const a = cfg(),
        id = t.dataset.awlang;
      a.lang = a.lang.filter((x) => x !== id);
      if (t.checked) a.lang.push(id);
      clr();
      save();
      render();
    } else if (t.dataset && t.dataset.awgen) {
      const a = cfg(),
        id = t.dataset.awgen;
      a.gen = a.gen.filter((x) => x !== id);
      if (t.checked) a.gen.push(id);
      clr();
      save();
      render();
    }
  });

  /* ---------- integração (mesmo padrão da aba "Como funciona") ---------- */
  function ensure() {
    if (!document.getElementById("pg-awards")) {
      const pg = document.createElement("div");
      pg.className = "page";
      pg.id = "pg-awards";
      pg.hidden = true;
      pg.innerHTML =
        '<div class="ptop"><button class="btn" data-a="back" aria-label="Voltar para a tela inicial">← Início</button><h1>🏆 Awards</h1></div><section id="aw" aria-label="Premiação anual"></section>';
      const ref = document.getElementById("pg-feed");
      (ref && ref.parentNode
        ? ref.parentNode
        : document.querySelector(".wrap")
      ).appendChild(pg);
    }
    if (!document.getElementById("aw-btn")) {
      const t = document.querySelector(".tools"),
        b = document.createElement("button");
      b.className = "btn";
      b.id = "aw-btn";
      b.dataset.a = "nav";
      b.dataset.p = "awards";
      b.textContent = "🏆 Awards";
      if (t) {
        const ex = document.getElementById("exp");
        t.insertBefore(b, ex || null);
      }
    }
    if (!PAGES.includes("awards")) PAGES.push("awards");
  }
  ensure();
  const _r = render;
  render = function () {
    const r = _r.apply(this, arguments);
    try {
      draw();
    } catch (e) {
      console.error("Awards:", e);
    }
    return r;
  };
  window.__aw = { build, resFor, CATS, prep, P, cfg, yrs };
  if (decodeURIComponent(location.hash.slice(1)) === "awards") route();
})();
