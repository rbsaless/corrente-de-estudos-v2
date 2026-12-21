/* ===== Fantasma + Hora do ponto sem retorno =====
   Carregar por ÚLTIMO (depois de bonus-extras.js). Não grava nada em S: só lê.
   Preferências (modo do fantasma, painel aberto/fechado) em localStorage `corrente-fan`.

   👻 Fantasma: no cronômetro, uma linha com os minutos acumulados, hora a hora, do seu
      melhor dia (últimos 90), do recorde (todo o histórico), da média (últimos 30) ou de ontem, contra o seu dia de hoje.
      Só entram dias com sessões que têm horário (cronômetro ou registro com hora de início).

   ⏳ Ponto sem retorno: até que horas você ainda consegue
      1) bater o mínimo da streak de hoje (considera as pausas da técnica escolhida) e
      2) evitar fechar o dia abaixo de −10h de lazer (estudando sem parar até meia-noite;
         usa a taxa de ociosidade e o ganho de lazer atuais, sem contar bônus temporários). */
(() => {
  "use strict";
  const LS = "corrente-fan",
    LSA = "corrente-fan-alert",
    DAY = 1440,
    FLOOR = -600;
  const cfg = () => {
    try {
      return Object.assign(
        { mode: "best", open: true },
        JSON.parse(localStorage.getItem(LS)) || {},
      );
    } catch (e) {
      return { mode: "best", open: true };
    }
  };
  const setCfg = (o) => {
    try {
      localStorage.setItem(LS, JSON.stringify(Object.assign(cfg(), o)));
    } catch (e) {}
  };
  const dstart = (k) => +new Date(k + "T00:00:00");
  const hmm = (m) => p2(Math.floor(m / 60)) + ":" + p2(Math.floor(m % 60));
  const todayK = () => fmt(new Date());
  const cd = (ms) => {
    const s = Math.max(0, Math.floor(ms / 1000)),
      h = Math.floor(s / 3600),
      m = Math.floor((s % 3600) / 60);
    return h >= 1 ? h + "h" + p2(m) : p2(m) + ":" + p2(s % 60);
  };

  /* ---------- índice de sessões por dia (cache de 20 s) ---------- */
  let IX = null,
    IXat = 0;
  function index() {
    if (IX && Date.now() - IXat < 20000) return IX;
    const ix = {};
    S.subjects.forEach((s) =>
      (s.sessions || []).forEach((q) =>
        sesIv(q).forEach(([a0, e]) => {
          let a = a0;
          if (!(e > a)) return;
          while (a < e) {
            const d = new Date(a),
              k = fmt(d),
              n = +new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1),
              z = Math.min(e, n);
            (ix[k] = ix[k] || []).push([a, z]);
            a = z;
          }
        }),
      ),
    );
    IX = ix;
    IXat = Date.now();
    return ix;
  }
  const cumAt = (L, c) => {
    let m = 0;
    for (const [a, z] of L) {
      const o = Math.min(z, c) - a;
      if (o > 0) m += o / 6e4;
    }
    return m;
  };
  const sum = (L) => L.reduce((a, [x, y]) => a + (y - x) / 6e4, 0);

  /* ---------- o dia de hoje (sempre fresco, inclui o cronômetro rodando) ---------- */
  function todayList() {
    const k = todayK(),
      t0 = dstart(k),
      L = [];
    S.subjects.forEach((s) =>
      (s.sessions || []).forEach((q) => {
        if (q[1] < k + "T00:00:00") return;
        sesIv(q).forEach(([a0, e]) => {
          const a = Math.max(a0, t0);
          if (e > a) L.push([a, Math.min(e, t0 + DAY * 6e4)]);
        });
      }),
    );
    const T = S.timer;
    if (T && !T.unp) {
      const a = Math.max(T.start, t0);
      if (Date.now() > a) L.push([a, Date.now()]);
    }
    return L;
  }

  /* ---------- escolha do fantasma ---------- */
  function ghost(mode) {
    const ix = index(),
      today = todayK(),
      G = [];
    Object.keys(ix).forEach((k) => {
      if (k >= today) return;
      const i = diff(k, today),
        L = ix[k];
      if (mode !== "all" && i > 90) return;
      const ss = sum(L);
      if (ss >= 30 && ss >= allTot(k) * 0.8) G.push({ k, L, ss, i, t0: dstart(k) });
    });
    if (mode === "yest") {
      const y = G.find((g) => g.i === 1);
      if (!y)
        return {
          err: "Ontem não tem sessões com horário. Escolha outro fantasma.",
        };
      return {
        label: "Ontem",
        total: y.ss,
        f: (m) => cumAt(y.L, y.t0 + m * 6e4),
      };
    }
    if (mode === "avg") {
      const A = G.filter((g) => g.i <= 30);
      if (A.length < 3)
        return {
          err: "A média precisa de pelo menos 3 dias com sessões com horário nos últimos 30.",
        };
      return {
        label: "Média de " + A.length + " dias",
        total: A.reduce((a, g) => a + g.ss, 0) / A.length,
        f: (m) => A.reduce((a, g) => a + cumAt(g.L, g.t0 + m * 6e4), 0) / A.length,
      };
    }
    if (!G.length)
      return {
        err: "O fantasma aparece quando houver um dia com sessões com horário (cronômetro ou registro com hora de início).",
      };
    const b = G.reduce((x, y) => (y.ss > x.ss ? y : x));
    return {
      label: (mode === "all" ? "Recorde · " : "Melhor dia · ") + bd(b.k),
      total: b.ss,
      f: (m) => cumAt(b.L, b.t0 + m * 6e4),
    };
  }

  /* ---------- gráfico ---------- */
  function chartHtml(g, minT) {
    const t0 = dstart(todayK()),
      nm = (Date.now() - t0) / 6e4,
      TL = todayList(),
      td = (m) => cumAt(TL, t0 + m * 6e4),
      tNow = td(nm),
      gNow = g.f(nm);
    /* janela: do começo do dia útil (padrão 06:00, antes se houver estudo mais cedo) até 24h */
    let first = null;
    for (let m = 0; m < 360; m += 10)
      if (g.f(m) > 0 || td(m) > 0) {
        first = m;
        break;
      }
    const ws = first == null ? 360 : Math.max(0, Math.floor((first - 20) / 60) * 60);
    const W = 600,
      H = 176,
      pl = 40,
      pr = 12,
      pt = 12,
      pb = 24;
    const top = Math.max(g.total, minT * 1.15, tNow * 1.08, 60),
      ymax = Math.ceil(top / 60) * 60,
      X = (m) => pl + ((m - ws) / (DAY - ws)) * (W - pl - pr),
      Y = (v) => H - pb - (v / ymax) * (H - pt - pb);
    const path = (fn, from, to, step) => {
      let d = "";
      for (let m = from; m < to; m += step)
        d += (d ? "L" : "M") + X(m).toFixed(1) + " " + Y(fn(m)).toFixed(1);
      return d + (d ? "L" : "M") + X(to).toFixed(1) + " " + Y(fn(to)).toFixed(1);
    };
    const yStep = ymax > 480 ? 120 : 60;
    let grid = "";
    for (let v = 0; v <= ymax; v += yStep)
      grid += `<line class="fan-gl" x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}"/><text class="fan-tx" x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end">${v / 60}h</text>`;
    for (let m = Math.ceil(ws / 180) * 180; m <= DAY; m += 180)
      grid += `<text class="fan-tx" x="${X(m)}" y="${H - 6}" text-anchor="${m === DAY ? "end" : "middle"}">${p2((m / 60) % 24)}h</text>`;
    const diff = Math.round(tNow - gNow);
    const sit =
      diff >= 1
        ? `<b class="fan-ok">${hh(diff)} à frente</b> do fantasma`
        : diff <= -1
          ? `<b class="fan-warn">${hh(-diff)} atrás</b> do fantasma`
          : `<b>Empatado</b> com o fantasma`;
    const aria = `Fantasma (${g.label}): ${hh(gNow)} até agora. Você: ${hh(tNow)}.`;
    return `<svg class="fan-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${aria}">${grid}
<line class="fan-min" x1="${pl}" x2="${W - pr}" y1="${Y(minT)}" y2="${Y(minT)}"/><text class="fan-tx fan-txm" x="${W - pr}" y="${Y(minT) - 4}" text-anchor="end">mínimo da streak ${hh(minT)}</text>
<line class="fan-now" x1="${X(nm)}" x2="${X(nm)}" y1="${pt}" y2="${H - pb}"/>
<path class="fan-gh" d="${path(g.f, ws, DAY, 10)}"/>
<path class="fan-me" d="${path(td, ws, Math.max(ws + 1, nm), 5)}"/>
<circle class="fan-gd" cx="${X(nm)}" cy="${Y(gNow)}" r="4.5"/><circle class="fan-md" cx="${X(nm)}" cy="${Y(tNow)}" r="5"/></svg>
<div class="fan-leg"><span class="fan-k fan-kg"></span>${esc(g.label)} <small>(hoje até agora: ${hh(gNow)}; no fim do dia: ${hh(g.total)})</small><span class="fan-k fan-km"></span>Você: ${hh(tNow)}<span class="fan-sit">${sit}</span></div>`;
  }

  /* ---------- ponto sem retorno ---------- */
  function risk() {
    const today = todayK(),
      t0 = dstart(today),
      nowMs = Date.now(),
      nm = (nowMs - t0) / 6e4,
      T = S.timer,
      studying = !!(T && !T.unp),
      live = studying ? (nowMs - T.start) / 6e4 : 0,
      k = stkCfg(),
      min = stkMin(today),
      done = stkTot(today) + live,
      tok = k.tok || 0,
      frz = tok > 0 ? `<br><span class="fan-sm">🧊 Você tem ${tok} Congelamento${tok > 1 ? "s" : ""}.</span>` : "";
    const items = []; /* {kind, lvl, html, dl (minuto do dia) | null} */

    /* 1) streak */
    const prot = chCfg().off.includes(today) || k.fz.includes(today);
    if (prot)
      items.push({ kind: "streak", lvl: "ok", html: "<b>Streak:</b> hoje está protegido (folga ou congelamento)." });
    else if (done >= min && done > 0)
      items.push({ kind: "streak", lvl: "ok", html: `<b>Streak:</b> mínimo batido (${hh(done)} de ${hh(min)}).` });
    else {
      const need = Math.max(1, Math.ceil(min - done)),
        th = TECH[techId()],
        wall = th && th.f ? need + (Math.ceil(need / th.f) - 1) * th.b : need,
        tech = th && th.f ? ` (com as pausas do ${th.n})` : "";
      if (studying) {
        const fin = nm + wall;
        items.push(
          fin <= DAY
            ? { kind: "streak", lvl: "ok", html: `<b>Streak:</b> estudando. Faltam ${hh(need)}; se continuar, bate às ${hmm(fin)}${tech}.` }
            : { kind: "streak", lvl: "bad", html: `<b>Streak:</b> faltam ${hh(need)}${tech}, mas só restam ${hh(DAY - nm)} de dia. O mínimo de hoje não fecha mais.${frz}` },
        );
      } else {
        const dl = DAY - wall;
        items.push(
          dl >= nm
            ? { kind: "streak", dl, html: `<b>Streak:</b> faltam ${hh(need)} de estudo${tech}. Comece até <b>${hmm(dl)}</b>.` }
            : { kind: "streak", lvl: "bad", html: `<b>Streak:</b> faltam ${hh(need)}${tech}, mas só restam ${hh(DAY - nm)} de dia. O mínimo de hoje não fecha mais.${frz}` },
        );
      }
    }

    /* 2) reset de −10h (só se lazer e ociosidade estiverem ligados) */
    const z = lzCfg();
    if (z.on && idCfg().on) {
      const pc = pdlCalc(),
        rd = pc.left > 0 ? pc.drain / pc.left : 0;
      if (rd > 0) {
        const mu = 1,
          g =
            (z.rate / 60) *
            (window.difMulElos ? window.difMulElos() : 1) *
            chMul() *
            (lzStep() >= 2 ? 0.5 : 1) *
            (z.bonus > 1 ? z.bonus : 1);
        let bal = pc.bal,
          D = lzDebt();
        if (live > 0) {
          bal += g * Math.max(0, live - D / mu);
          D = Math.max(0, D - live * mu);
        }
        const f = (t) => bal - rd * (t - nm) + g * Math.max(0, DAY - t - D / mu),
          idleEnd = bal - rd * (DAY - nm),
          f0 = f(nm);
        if (Math.round(idleEnd) >= FLOOR)
          items.push({ kind: "reset", lvl: "ok", html: `<b>Reset de −10h:</b> mesmo sem estudar mais nada você fecha o dia em ${lzS(idleEnd)}.` });
        else if (Math.round(f0) < FLOOR)
          items.push({ kind: "reset", lvl: "bad", html: `<b>Reset de −10h:</b> sem volta. Mesmo estudando até a meia-noite você fecha em ${lzS(f0)}.<br><span class="fan-sm">O Congelamento só evita o reset se o mínimo do dia estiver cumprido.</span>${tok > 0 ? frz : ""}` });
        else {
          let lo = nm,
            hi = DAY;
          for (let i = 0; i < 30; i++) {
            const mid = (lo + hi) / 2;
            if (Math.round(f(mid)) >= FLOOR) lo = mid;
            else hi = mid;
          }
          const dl = Math.floor(lo);
          items.push({
            kind: "reset",
            dl,
            html: studying
              ? `<b>Reset de −10h:</b> se parar agora, volte a estudar até <b>${hmm(dl)}</b> para não fechar abaixo de −10h.`
              : `<b>Reset de −10h:</b> volte a estudar até <b>${hmm(dl)}</b> para não fechar abaixo de −10h (streak, dívida e Elos zeram).`,
          });
        }
      }
    }
    return { items, nm, t0, studying };
  }

  /* ---------- painel do risco ---------- */
  const lvlOf = (slackMin) => (slackMin > 120 ? "ok" : slackMin > 45 ? "warn" : "bad");
  function riskHtml(R) {
    R.items.forEach((i) => {
      if (i.dl == null) return;
      i.ms = R.t0 + i.dl * 6e4;
      i.slack = (i.ms - Date.now()) / 6e4;
      i.lvl = lvlOf(i.slack);
    });
    const open = R.items.filter((i) => i.dl != null && !R.studying);
    const next = open.length ? open.reduce((a, b) => (b.ms < a.ms ? b : a)) : null,
      bad = R.items.some((i) => i.lvl === "bad"),
      allOk = R.items.length && R.items.every((i) => i.lvl === "ok");
    let head;
    if (next)
      head = `<div class="fan-big num ${next.lvl}">${hmm(next.dl)}</div><div class="fan-cd ${next.lvl}">${next.kind === "streak" ? "último momento para começar e salvar a streak" : "último momento para voltar e evitar o reset"} · <b>em ${cd(next.ms - Date.now())}</b></div>`;
    else if (R.studying && !bad)
      head = `<div class="fan-big num ok">Em dia</div><div class="fan-cd ok">Cronômetro rodando</div>`;
    else if (allOk) head = `<div class="fan-big num ok">Sem risco</div><div class="fan-cd ok">Nada pode te derrubar hoje</div>`;
    else head = `<div class="fan-big num bad">Passou</div><div class="fan-cd bad">Há um ponto sem retorno que já ficou para trás</div>`;
    const rows = R.items.map((i) => `<div class="fan-row ${i.lvl}">${i.html}</div>`).join("");
    return { html: head + rows, next };
  }

  /* ---------- avisos (uma vez por dia e limite) ---------- */
  function alerts(next) {
    if (!next) return;
    const sig = [30, 10].find((t) => next.slack <= t && next.slack > 0);
    if (!sig) return;
    const key = todayK() + "|" + next.kind + "|" + sig;
    let seen = "";
    try {
      seen = localStorage.getItem(LSA) || "";
    } catch (e) {}
    if (seen.split(",").includes(key)) return;
    try {
      localStorage.setItem(LSA, (seen ? seen.split(",").slice(-8).join(",") + "," : "") + key);
    } catch (e) {}
    const txt = `⏳ Faltam ${sig} min para o ponto sem retorno (${next.kind === "streak" ? "streak" : "reset de −10h"}). Começa agora!`;
    try {
      toast(txt);
    } catch (e) {}
  }

  /* ---------- montagem ---------- */
  let box = null,
    chartAt = 0,
    lastMode = "";
  function ensure() {
    const tm = $("#tm");
    if (!tm) return null;
    if (!box) {
      box = document.createElement("section");
      box.id = "fan";
      box.className = "fan";
      box.setAttribute("aria-label", "Fantasma e ponto sem retorno");
      box.innerHTML = `<div class="fan-head"><b class="fan-t">👻 Fantasma e ponto sem retorno</b><span class="fan-sum" id="fan-sum"></span><span class="fan-ctl"><span class="fan-modes" role="group" aria-label="Qual fantasma"><button class="fan-m" data-fan="best" title="Melhor dia dos últimos 90 dias">Melhor 90d</button><button class="fan-m" data-fan="all" title="Melhor dia de todo o histórico">Recorde</button><button class="fan-m" data-fan="avg">Média</button><button class="fan-m" data-fan="yest">Ontem</button></span><button class="ghost fan-tg" data-fan="tg" aria-expanded="true"></button></span></div>
<div class="fan-grid" id="fan-grid"><div class="fan-ghost" id="fan-ghost"></div><div class="fan-risk" id="fan-risk" aria-live="off"></div></div>`;
      box.addEventListener("click", (e) => {
        const b = e.target.closest("[data-fan]");
        if (!b) return;
        const a = b.dataset.fan;
        if (a === "tg") setCfg({ open: !cfg().open });
        else setCfg({ mode: a });
        chartAt = 0;
        paintHead();
        tick();
      });
    }
    if (tm.nextElementSibling !== box) tm.insertAdjacentElement("afterend", box);
    return tm;
  }
  function paintHead() {
    const c = cfg();
    box.querySelectorAll(".fan-m").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.fan === c.mode ? "true" : "false");
      b.classList.toggle("on", b.dataset.fan === c.mode);
    });
    const tg = box.querySelector(".fan-tg");
    tg.textContent = c.open ? "Recolher" : "Expandir";
    tg.setAttribute("aria-expanded", c.open ? "true" : "false");
    box.querySelector("#fan-grid").hidden = !c.open;
    box.querySelector(".fan-modes").hidden = !c.open;
  }
  function tick() {
    try {
      const tm = ensure();
      if (!tm) return;
      box.hidden = tm.hidden;
      if (tm.hidden || document.hidden) return;
      if (!box.dataset.init) {
        box.dataset.init = 1;
        paintHead();
      }
      const c = cfg(),
        R = risk(),
        rr = riskHtml(R);
      const sum = box.querySelector("#fan-sum");
      sum.className = "fan-sum " + (rr.next ? rr.next.lvl : R.items.some((i) => i.lvl === "bad") ? "bad" : "ok");
      sum.textContent = rr.next
        ? `${hmm(rr.next.dl)} · em ${cd(rr.next.ms - Date.now())}`
        : R.studying
          ? "estudando"
          : R.items.some((i) => i.lvl === "bad")
            ? "ponto sem retorno passou"
            : "sem risco hoje";
      alerts(rr.next);
      if (!c.open) return;
      box.querySelector("#fan-risk").innerHTML = rr.html;
      if (Date.now() - chartAt > 5000 || lastMode !== c.mode) {
        chartAt = Date.now();
        lastMode = c.mode;
        const g = ghost(c.mode);
        box.querySelector("#fan-ghost").innerHTML = g.err
          ? `<p class="fan-empty">${g.err}</p>`
          : chartHtml(g, stkMin(todayK()));
      }
    } catch (e) {
      console.error("fantasma-risco", e);
    }
  }
  setInterval(tick, 1000);
  document.addEventListener("DOMContentLoaded", () => setTimeout(tick, 300));
  if (document.readyState !== "loading") setTimeout(tick, 300);
})();
