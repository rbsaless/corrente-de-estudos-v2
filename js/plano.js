/* ===== Plano: metas (dia/semana/mês/ano) + tarefas + Plano semanal numa só tela ===== */
let plRef = "";
const PLN = { day: "Dia", week: "Semana", month: "Mês", year: "Ano" };
function plRange(per, ref) {
  const d = parse(ref);
  if (per === "day") return [ref, ref];
  if (per === "week") {
    const m = monday(d);
    return [fmt(m), fmt(addD(m, 6))];
  }
  if (per === "month")
    return [
      fmt(new Date(d.getFullYear(), d.getMonth(), 1, 12)),
      fmt(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)),
    ];
  return [d.getFullYear() + "-01-01", d.getFullYear() + "-12-31"];
}
const plStudied = (s, a, b) =>
  Object.keys(s.days || {}).reduce(
    (n, k) => n + (k >= a && k <= b ? s.days[k] : 0),
    0,
  );
function plLabel(g) {
  const [a, b] = plRange(g.per, g.key),
    d = parse(a);
  return g.per === "day"
    ? "Dia " + br(a)
    : g.per === "week"
      ? "Semana " + br(a) + " a " + br(b)
      : g.per === "month"
        ? "Mês " + MESES[d.getMonth()] + "/" + d.getFullYear()
        : "Ano " + d.getFullYear();
}
function plGoalRow(g, A) {
  const [a, b] = plRange(g.per, g.key),
    subs = g.sid ? S.subjects.filter((s) => s.id === g.sid) : A,
    got = subs.reduce((n, s) => n + plStudied(s, a, b), 0),
    pc = g.min ? Math.min(100, Math.round((got / g.min) * 100)) : 0,
    s0 = S.subjects.find((x) => x.id === g.sid),
    nm = s0
      ? `<span style="color:${s0.color}">● ${esc(s0.name)}</span>`
      : "Todas as matérias";
  return `<div style="margin:8px 0"><div class="ch" style="gap:8px"><span><b>${plLabel(g)}</b> · ${nm}${g.text ? " · " + esc(g.text) : ""}</span><span>${hh(got)} / ${hh(g.min)} ${pc >= 100 ? "✅" : ""} <button class="btn" data-a="plxdel" data-id="${g.id}" aria-label="Remover meta">✕</button></span></div><div style="height:8px;border-radius:99px;background:var(--line);margin-top:4px"><div style="height:8px;border-radius:99px;width:${pc}%;background:${pc >= 100 ? "#00A878" : "var(--flame)"}"></div></div></div>`;
}
/* metas vindas de "Matérias da semana": 6-7 dias (ou nenhum) = semana; 1 dia = dia; 2-5 dias = especial */
function plDerived(A, t) {
  const [a, b] = plRange("week", t),
    mon = monday(parse(t));
  return A.filter((x) => x.pmin > 0 && x.pmin === x.pmax).map((x) => {
    const pd = x.pdays || [],
      n = pd.length,
      per = n === 1 ? "day" : n >= 2 && n <= 5 ? "special" : "week",
      got = n === 1 ? x.days[fmt(addD(mon, pd[0]))] || 0 : plStudied(x, a, b);
    return {
      s: x,
      per,
      min: x.pmin,
      got,
      dias: n && n < 6 ? pd.map((d) => DIAS[d]).join(", ") : "",
    };
  });
}
function plDRow(g) {
  const pc = g.min ? Math.min(100, Math.round((g.got / g.min) * 100)) : 0;
  return `<div style="margin:8px 0"><div class="ch" style="gap:8px"><span><b>Semana</b> · <span style="color:${g.s.color}">● ${esc(g.s.name)}</span>${g.dias ? " · " + g.dias : ""} <small style="color:var(--muted)">(Matérias da semana)</small></span><span>${hh(g.got)} / ${hh(g.min)} ${pc >= 100 ? "✅" : ""}</span></div><div style="height:8px;border-radius:99px;background:var(--line);margin-top:4px"><div style="height:8px;border-radius:99px;width:${pc}%;background:${pc >= 100 ? "#00A878" : "var(--flame)"}"></div></div></div>`;
}
function plHtml() {
  const t = fmt(now());
  if (!plRef) plRef = t;
  S.plano = S.plano || { goals: [] };
  const A = S.subjects.filter((s) => !s.arch),
    d0 = parse(plRef),
    y = d0.getFullYear(),
    m = d0.getMonth(),
    [ma, mb] = plRange("month", plRef);
  /* calendário */
  const first = new Date(y, m, 1, 12),
    start = monday(first),
    total =
      Math.ceil(
        (((first.getDay() + 6) % 7) + new Date(y, m + 1, 0).getDate()) / 7,
      ) * 7,
    T = allTasks().filter((o) => o.x.date && !o.s.arch),
    has = {};
  T.forEach(
    (o) => !o.x.done && (has[o.x.date] = o.x.exam ? 2 : has[o.x.date] || 1),
  );
  let cells = DIAS.map(
    (x) =>
      `<div style="text-align:center;font-size:.7rem;color:var(--muted)">${x}</div>`,
  ).join("");
  for (let i = 0; i < total; i++) {
    const d = addD(start, i),
      k = fmt(d),
      sel = k === plRef;
    cells += `<button data-a="plxday" data-k="${k}" style="border:1px solid ${k === t ? "var(--flame)" : "var(--line)"};background:${sel ? "var(--ink)" : "var(--bg)"};color:${sel ? "var(--bg)" : "var(--ink)"};opacity:${d.getMonth() !== m ? ".45" : 1};border-radius:8px;padding:6px 0;font:inherit;font-size:.82rem;cursor:pointer">${d.getDate()}${has[k] ? `<br><b style="font-size:.5rem">${has[k] === 2 ? "🔴" : "🟢"}</b>` : ""}</button>`;
  }
  const cal = `<div class="mgs"><div class="ch"><b>${MESES[m]} de ${y}</b><span style="display:flex;gap:6px"><button class="btn" data-a="plxnav" data-v="-1" aria-label="Mês anterior">‹</button><button class="btn" data-a="plxnav" data-v="0">Hoje</button><button class="btn" data-a="plxnav" data-v="1" aria-label="Próximo mês">›</button></span></div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-top:8px">${cells}</div><p class="sub" style="font-size:.75rem;margin:8px 0 0">Dia selecionado: <b style="color:var(--ink)">${br(plRef)}</b> (usado ao criar metas e tarefas) · 🟢 tarefas · 🔴 provas</p></div>`;
  /* resumo por matéria: hoje / semana / mês / ano */
  const R = ["day", "week", "month"].map((p) => plRange(p, plRef)),
    sumRows = A.map(
      (s) =>
        `<tr><td style="color:${s.color};padding:5px 0;line-height:1.2">● ${esc(s.name)}</td>${R.map(([a, b]) => `<td style="text-align:right;white-space:nowrap;padding:5px 0 5px 8px">${plStudied(s, a, b) ? hh(plStudied(s, a, b)).replace(" min", "m") : '<span style="color:var(--muted)">–</span>'}</td>`).join("")}</tr>`,
    ).join(""),
    sum = `<div class="mgs"><h2 style="text-transform:none">📚 Estudado por matéria</h2><div style="overflow-x:auto"><table style="width:100%;font-size:.8rem;border-collapse:collapse"><tr style="color:var(--muted)"><th style="text-align:left;padding-bottom:4px">Matéria</th><th style="text-align:right;padding-left:8px">Dia</th><th style="text-align:right;padding-left:8px">Sem.</th><th style="text-align:right;padding-left:8px">Mês</th></tr>${sumRows || ""}</table></div>${A.length ? "" : '<p class="sub">Adicione matérias na aba Matérias.</p>'}</div>`;
  /* metas: todas juntas, agrupadas por período */
  const G = S.plano.goals,
    cur = (g) => plRange(g.per, g.key)[1] >= t,
    order = ["day", "week", "month", "year"],
    DV = plDerived(A, t),
    grp = [...order, "special"]
      .map((p) => {
        const L =
            p === "special"
              ? []
              : G.filter((g) => g.per === p && cur(g)).sort((x, z) =>
                  x.key < z.key ? -1 : 1,
                ),
          Dl = DV.filter((x) => x.per === p);
        if (!L.length && !Dl.length) return "";
        return `<div style="margin-top:10px"><b style="font-size:.78rem;letter-spacing:.05em;text-transform:uppercase;color:var(--muted)">${p === "special" ? "Metas especiais (dias escolhidos)" : "Metas do " + PLN[p].toLowerCase()}</b>${L.map((g) => plGoalRow(g, A)).join("")}${Dl.map(plDRow).join("")}</div>`;
      })
      .join(""),
    old = G.filter((g) => !cur(g)).sort((x, z) => (x.key < z.key ? 1 : -1)),
    wg =
      typeof weeklyGoals === "function"
        ? weeklyGoals().find((x) => x.type === "total")
        : null,
    opts =
      `<option value="">Todas as matérias</option>` +
      A.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join(""),
    goals = `<div class="mgs"><h2 style="text-transform:none">🎯 Metas</h2>${wg ? `<p class="sub" style="margin:0">Meta semanal global (aba Metas): <b style="color:var(--ink)">${hh(wg.min)}</b></p>` : ""}
 <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px"><select id="pl-gp" style="flex:1 1 110px" aria-label="Período da meta">${order.map((p) => `<option value="${p}">Meta do ${PLN[p].toLowerCase()}</option>`).join("")}</select><select id="pl-gs" style="flex:1 1 140px" aria-label="Matéria">${opts}</select><input id="pl-gh" type="number" min="0" step="0.5" placeholder="horas" style="width:80px"><input id="pl-gt" placeholder="Descrição (opcional)" maxlength="60" style="flex:2 1 140px"><button class="btn main" data-a="plxadd">+ Meta</button></div>
 <p class="sub" style="font-size:.75rem;margin:4px 0 0">O período é contado a partir do dia selecionado no calendário (${br(plRef)}).</p>
 ${grp || '<p class="sub" style="margin:10px 0 0">Nenhuma meta ativa. Crie uma acima.</p>'}
 ${old.length ? `<details style="margin-top:10px"><summary class="sub">Metas de períodos anteriores (${old.length})</summary>${old.map((g) => plGoalRow(g, A)).join("")}</details>` : ""}</div>`;
  /* tarefas do mês selecionado */
  const TL = T.filter(
      (o) => o.x.date >= ma && o.x.date <= mb && !o.x.done,
    ).sort((p, q) => (p.x.date < q.x.date ? -1 : 1)),
    late = T.filter((o) => o.x.date < t && !o.x.done).length,
    est = TL.reduce((n, o) => n + (o.x.exam ? 0 : o.x.est || 0), 0),
    tHtml =
      TL.map(
        (o) =>
          `<div class="ch" style="margin:4px 0"><span>${o.x.exam ? "📝" : "▫️"} <span role="button" tabindex="0" data-a="tedit" data-id="${o.s.id}" data-tid="${o.x.id}" style="cursor:pointer;text-decoration:underline dotted">${esc(o.x.name)}</span> <small style="color:${o.s.color}">${esc(o.s.name)}</small></span><span style="font-size:.8rem;color:var(--muted)">${br(o.x.date)}${o.x.est ? " · " + hh(o.x.est) : ""}</span></div>`,
      ).join("") ||
      '<p class="sub" style="margin:4px 0">Nenhuma tarefa pendente neste mês.</p>',
    tasks = `<div class="mgs"><h2 style="text-transform:none">✅ Tarefas de ${MESES[m]}${est ? " · " + hh(est) + " planejadas" : ""}</h2>${late ? `<p class="sub" style="margin:0 0 6px">⚠️ ${late} tarefa${late > 1 ? "s" : ""} atrasada${late > 1 ? "s" : ""} (veja na aba Tarefas).</p>` : ""}${tHtml}
 <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px"><select id="pl-ts" style="flex:1 1 120px">${A.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("")}</select><input id="pl-tn" placeholder="Nova tarefa" maxlength="80" style="flex:2 1 150px"><input id="pl-td" type="date" value="${plRef}" style="flex:1 1 130px"><input id="pl-te" type="number" min="0" step="5" placeholder="min" style="width:64px"><button class="btn main" data-a="plxtask">+ Tarefa</button></div></div>`;
  return `<div id="tm-plano-slot" style="margin-bottom:12px"></div><div class="mgs"><h2 style="text-transform:none">🗺️ Plano</h2><p class="sub" style="margin:0">Planeje dia, semana, mês e ano aqui. Metas e tarefas ficam todas nesta página; o Plano semanal está no final.</p></div>
 <div class="pn-lay"><div class="pn-cal">${cal}${sum}</div><div class="pn-tk">${goals}${tasks}</div></div>
 <div id="pl-semanal" style="margin-top:16px">${typeof mpPlanBox === "function" ? mpPlanBox() : ""}${planHtml()}${typeof planOn === "function" && !planOn() ? "" : plPick()}</div>`;
}
/* ----- escolha das matérias da semana ----- */
function plCurSel() {
  const A = S.subjects.filter((x) => !x.arch);
  return (
    (S.planSel && S.planSel[plWk(pOff)]) ||
    A.filter((x) => impOf(x) !== 0).map((x) => x.id)
  );
}
function plEnsureSel(sid) {
  const c = plCurSel();
  S.planSel = S.planSel || {};
  if (!c.includes(sid)) S.planSel[plWk(pOff)] = c.concat(sid);
}
function plPick() {
  const A0 = S.subjects.filter((x) => !x.arch),
    A = A0.filter((x) => !(window.mpHide && window.mpHide(x, pOff))),
    HID = A0.filter((x) => !A.includes(x)),
    P = planBuild(pOff),
    cur = plCurSel(),
    mm = {};
  if (P) P.subj.forEach((o) => (mm[o.s.id] = o.m));
  const btn = "padding:3px 9px;min-height:30px;font-size:.78rem";
  const rows = A.map((x) => {
    const on = cur.includes(x.id),
      pd = x.pdays || [],
      q =
        x.pmin && x.pmin === x.pmax
          ? p2(Math.floor(x.pmin / 60)) + ":" + p2(x.pmin % 60)
          : "";
    return `<div style="border-top:1px solid var(--line);padding:10px 0;${on ? "" : "opacity:.6"}">
 <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
  <button class="tq${on ? " on" : ""}" data-a="plxsel" data-sid="${x.id}" aria-pressed="${on}" style="border-color:${x.color};flex:1 1 150px;text-align:left">${on ? "✓ " : "＋ "}${esc(x.name)}</button>
  <label style="display:flex;align-items:center;gap:4px;font-size:.8rem;color:var(--muted)">Tempo/semana <input type="text" inputmode="text" maxlength="6" autocomplete="off" value="${q}" placeholder="--:--" data-plxq="${x.id}" style="width:78px;text-align:center;font-variant-numeric:tabular-nums" aria-label="Tempo por semana de ${esc(x.name)} (HH:MM)"></label><button class="btn" data-a="plxqok" data-sid="${x.id}" style="padding:4px 10px">OK</button>
 </div>
 <div class="tq-r" style="margin-top:8px;align-items:center"><span style="font-size:.78rem;color:var(--muted)">Dias:</span>${DIAS.map((d, n) => `<button class="tq${pd.includes(n) ? " on" : ""}" data-a="plxwd" data-sid="${x.id}" data-d="${n}" aria-pressed="${pd.includes(n)}" style="${btn}">${d}</button>`).join("")}${pd.length ? "" : '<span style="font-size:.75rem;color:var(--muted)">qualquer dia</span>'}</div>
 ${on && mm[x.id] ? `<div style="font-size:.78rem;color:var(--muted);margin-top:6px">Sugerido na semana: <b style="color:var(--ink)">${hh(mm[x.id])}</b></div>` : ""}${typeof mpRowHint === "function" ? mpRowHint(x) : ""}</div>`;
  }).join("");
  return `<div class="mgs"><h2 style="text-transform:none">📚 Matérias da ${pOff ? "próxima semana" : "semana"}</h2><p class="sub" style="margin:0 0 8px">Marque as matérias que quer estudar, defina o tempo por semana (digite como 1:30, 0:05 ou 130 e toque em OK ou Enter) e os dias em que pretende estudar cada uma (sem dias marcados = qualquer dia). O plano sugerido é montado com isso, mais as tarefas pendentes, que sempre entram. Horas e dias valem para todas as semanas até você mudar.</p>
 <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px"><button class="btn" data-a="plxselall">Marcar todas</button><button class="btn" data-a="plxselnone">Limpar</button><button class="btn" data-a="plxselauto" title="Volta ao automático">↺ Automático</button></div>
 ${rows || '<span class="sub">Adicione matérias na aba Matérias.</span>'}${HID.length ? `<details style="margin-top:10px;border-top:1px solid var(--line);padding-top:8px"><summary class="sub" style="cursor:pointer">Fora do foco (80/20) · ${HID.length}</summary><p class="sub" style="margin:6px 0 0;font-size:.8rem">Escondidas do plano pelo Modo Prova. Voltam sozinhas quando a prova passar: ${HID.map((x) => `<span style="color:${x.color}">● ${esc(x.name)}</span>`).join(" ")}</p></details>` : ""}</div>`;
}
const plFmtT = (m) => p2(Math.floor(m / 60)) + ":" + p2(Math.round(m) % 60);
function plParseT(v) {
  v = String(v).trim().toLowerCase();
  if (!v) return 0;
  if (/[:h]/.test(v)) {
    const p = v.split(/[:h]/);
    return (parseInt(p[0]) || 0) * 60 + (parseInt(p[1]) || 0);
  }
  const d = v.replace(/\D/g, "").padStart(4, "0").slice(-4);
  return parseInt(d.slice(0, 2)) * 60 + parseInt(d.slice(2));
}
function plCommitQ(sid, val) {
  const s = S.subjects.find((x) => x.id === sid);
  if (!s) return;
  const m = Math.min(plParseT(val), 99 * 60 + 59);
  if (m > 0) {
    s.pmin = m;
    s.pmax = m;
    plEnsureSel(sid);
    toast("Tempo semanal salvo: " + p2(Math.floor(m / 60)) + ":" + p2(m % 60));
  } else {
    s.pmin = 0;
    s.pmax = 0;
  }
  save();
  render();
}
document.addEventListener("change", (e) => {
  const sid = e.target.dataset && e.target.dataset.plxq;
  if (sid) plCommitQ(sid, e.target.value);
});
document.addEventListener("keydown", (e) => {
  const sid = e.target.dataset && e.target.dataset.plxq;
  if (sid && e.key === "Enter") {
    e.preventDefault();
    plCommitQ(sid, e.target.value);
  }
});
/* ----- controle das matérias no Plano semanal ----- */
let plMS = null;
function plSetLock(k, sid, v) {
  S.planLock = S.planLock || {};
  const L = (S.planLock[k] = S.planLock[k] || {});
  if (v == null) delete L[sid];
  else L[sid] = Math.max(0, Math.min(720, Math.round(v)));
  if (!Object.keys(L).length) delete S.planLock[k];
}
function plMenu(k, sid, cur) {
  const s = S.subjects.find((x) => x.id === sid);
  if (!s) return;
  plMS = { k, sid };
  plMenuClose();
  const w = document.createElement("div");
  w.id = "plm";
  w.style.cssText =
    "position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:9999;display:flex;align-items:center;justify-content:center;padding:12px";
  w.innerHTML = `<div style="background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:16px;padding:16px;width:min(420px,100%);max-height:90vh;overflow:auto" role="dialog" aria-label="Editar matéria no plano">
  <h3 style="margin:0 0 4px;color:${s.color}">● ${esc(s.name)}</h3><p class="sub" style="margin:0 0 12px">${bd(k).slice(0, 5)} · ${cur ? "hoje planejado: " + hh(cur) : "sem tempo planejado"}</p>
  <b style="font-size:.78rem">Neste dia</b>
  <div style="display:flex;gap:6px;margin:6px 0"><input id="plm-min" type="text" inputmode="text" maxlength="6" autocomplete="off" value="${plFmtT(cur || 60)}" placeholder="--:--" style="flex:1;min-width:0;text-align:center;font-size:1.1rem" aria-label="Tempo neste dia (horas e minutos)"><button class="btn main" data-a="plxmsave">Salvar</button></div><p class="sub" style="margin:0 0 6px;font-size:.75rem">Formato horas:minutos. Ex.: 1:30, 0:10 ou 2:00.</p>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" data-a="plxmzero">🚫 Tirar deste dia</button><button class="btn" data-a="plxmauto">↺ Automático</button></div>
  <b style="font-size:.78rem;display:block;margin-top:14px">Na semana toda</b>
  <div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0"><button class="btn" data-a="plxmweek">🚫 Tirar da semana</button></div>
  <div style="display:flex;gap:6px;margin:6px 0"><input id="plm-wk" type="text" inputmode="text" maxlength="6" autocomplete="off" placeholder="--:--" value="${s.pmin && s.pmin === s.pmax ? plFmtT(s.pmin) : ""}" style="flex:1;min-width:0;text-align:center;font-size:1.1rem" aria-label="Tempo por semana (horas e minutos)"><button class="btn" data-a="plxmwk">Fixar na semana</button><button class="btn" data-a="plxmwk0" title="Voltar ao automático">↺</button></div>
  <div style="text-align:right;margin-top:12px"><button class="btn" data-a="plxmx">Fechar</button></div></div>`;
  w.addEventListener("click", (e) => {
    if (e.target === w) plMenuClose();
  });
  document.body.appendChild(w);
}
function plMenuClose() {
  const e = document.getElementById("plm");
  if (e) e.remove();
}
document.addEventListener("click", (e) => {
  const b = e.target.closest('[data-a^="plx"]');
  if (!b) return;
  const a = b.dataset.a;
  if (a.startsWith("plxm")) {
    const { k, sid } = plMS || {},
      s = S.subjects.find((x) => x.id === sid);
    if (a === "plxmx") return plMenuClose();
    if (!s) return;
    if (a === "plxmsave") {
      const raw = $("#plm-min").value.trim();
      if (!raw) return toast("Informe o tempo (ex.: 1:30).");
      plSetLock(k, sid, plParseT(raw));
    } else if (a === "plxmzero") plSetLock(k, sid, 0);
    else if (a === "plxmauto") plSetLock(k, sid, null);
    else if (a === "plxmweek") {
      const P = planBuild(pOff),
        t = fmt(now());
      if (P) P.days.forEach((D) => D.k >= t && plSetLock(D.k, sid, 0));
    } else if (a === "plxmwk") {
      const v = Math.min(plParseT($("#plm-wk").value), 99 * 60 + 59);
      if (!(v > 0)) return toast("Informe o tempo da semana (ex.: 5:00).");
      s.pmin = v;
      s.pmax = v;
      plEnsureSel(sid);
    } else if (a === "plxmwk0") {
      s.pmin = 0;
      s.pmax = 0;
    }
    save();
    plMenuClose();
    render();
    return;
  }
  if (a.startsWith("plxsel")) {
    const A = S.subjects.filter((x) => !x.arch),
      key = plWk(pOff);
    S.planSel = S.planSel || {};
    let cur =
      S.planSel[key] || A.filter((x) => impOf(x) !== 0).map((x) => x.id);
    if (a === "plxsel") {
      const id = b.dataset.sid;
      cur = cur.includes(id) ? cur.filter((x) => x !== id) : cur.concat(id);
      S.planSel[key] = cur;
    } else if (a === "plxselall") S.planSel[key] = A.map((x) => x.id);
    else if (a === "plxselnone") S.planSel[key] = [];
    else delete S.planSel[key];
    Object.keys(S.planSel)
      .sort()
      .slice(0, -10)
      .forEach((k) => delete S.planSel[k]);
    save();
    render();
    return;
  }
  if (a === "plxqok") {
    const inp = document.querySelector('[data-plxq="' + b.dataset.sid + '"]');
    if (inp) plCommitQ(b.dataset.sid, inp.value);
    return;
  }
  if (a === "plxwd") {
    const x = S.subjects.find((y) => y.id === b.dataset.sid),
      n = +b.dataset.d;
    if (!x) return;
    const pd = x.pdays || [];
    x.pdays = pd.includes(n) ? pd.filter((v) => v !== n) : pd.concat(n).sort();
    if (x.pdays.length) plEnsureSel(x.id);
    save();
    render();
    return;
  }
  if (a === "plxday") plRef = b.dataset.k;
  else if (a === "plxnav") {
    const v = +b.dataset.v,
      d = parse(plRef || fmt(now()));
    plRef = v
      ? fmt(new Date(d.getFullYear(), d.getMonth() + v, 1, 12))
      : fmt(now());
  } else if (a === "plxadd") {
    const h = parseFloat($("#pl-gh").value);
    if (!(h > 0)) return toast("Informe as horas da meta.");
    const per = $("#pl-gp").value;
    S.plano.goals.push({
      id: "g" + Date.now().toString(36),
      per,
      key: plRange(per, plRef)[0],
      sid: $("#pl-gs").value,
      min: Math.round(h * 60),
      text: $("#pl-gt").value.trim(),
    });
    save();
  } else if (a === "plxdel") {
    S.plano.goals = S.plano.goals.filter((g) => g.id !== b.dataset.id);
    save();
  } else if (a === "plxtask") {
    const s = S.subjects.find((x) => x.id === $("#pl-ts").value),
      n = $("#pl-tn").value.trim();
    if (!s) return toast("Escolha uma matéria.");
    if (!n) return toast("Escreva o nome da tarefa.");
    (s.topics = s.topics || []).push({
      id: "t" + Date.now().toString(36),
      name: n,
      date: $("#pl-td").value || "",
      est: parseInt($("#pl-te").value) || 0,
      done: false,
    });
    save();
  }
  renderRep();
});

/* ----- cronômetro no topo da aba Plano (volta para o início ao sair) ----- */
function plTmHome() {
  const tm = document.getElementById("tm"),
    h = document.getElementById("tm-home");
  if (tm && h && tm.parentNode !== h && tm.closest("#rp")) h.appendChild(tm);
}
function plTmPut() {
  const tm = document.getElementById("tm"),
    sl = document.getElementById("tm-plano-slot");
  if (tm && sl && tm.parentNode !== sl) sl.appendChild(tm);
}
(function () {
  const pg = document.getElementById("pg-relatorio");
  if (pg)
    new MutationObserver(() => pg.hidden && plTmHome()).observe(pg, {
      attributes: true,
      attributeFilter: ["hidden"],
    });
})();
