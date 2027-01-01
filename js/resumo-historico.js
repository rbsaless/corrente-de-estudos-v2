/* ===== Resumo: visão Histórico (todos os tempos somados) =====
   Só cálculo/exibição a partir do que já está salvo; nada é gravado.
   Sem projeção, comparação com ano anterior, meta do plano ou dicas:
   histórico não compara com outro período, só retrata a trajetória. */
(function (g) {
  "use strict";
  const p2 = (n) => String(n).padStart(2, "0");
  const toDate = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d, 12); };
  const fromDate = (d) => d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate());
  const addDays = (k, n) => { const d = toDate(k); d.setDate(d.getDate() + n); return fromDate(d); };
  const mondayOf = (k) => addDays(k, -((toDate(k).getDay() + 6) % 7));
  const validKey = (k) => /^\d{4}-\d{2}-\d{2}$/.test(k || "");

  /* subjects: [{name,color,arch,days:{'YYYY-MM-DD':min}}]
     log: [{d:'YYYY-MM-DD',f:1..5}] registros de concentração */
  function compute(subjects, log, todayK) {
    const map = {};
    const ranking = (subjects || [])
      .map((s) => {
        let m = 0;
        Object.keys(s.days || {}).forEach((k) => {
          const v = s.days[k] || 0;
          if (validKey(k) && v > 0) { m += v; map[k] = (map[k] || 0) + v; }
        });
        return { s, m };
      })
      /* tem pelo menos 1 minuto estudado na história, aparece — arquivada ou não */
      .filter((r) => r.m >= 1)
      .sort((a, b) => b.m - a.m || String(a.s.name).localeCompare(String(b.s.name)));
    const keys = Object.keys(map).sort();
    const total = keys.reduce((a, k) => a + map[k], 0);
    const activeDays = keys.length;
    const first = keys[0] || null, last = keys[keys.length - 1] || null;
    /* maior sequência de dias seguidos com estudo */
    let bestStreak = 0, run = 0, prevK = null;
    keys.forEach((k) => {
      run = prevK && addDays(prevK, 1) === k ? run + 1 : 1;
      bestStreak = Math.max(bestStreak, run);
      prevK = k;
    });
    /* evolução ano a ano + mapa de calor ano × mês (tempo) */
    const years = [];
    if (first) {
      const y0 = +first.slice(0, 4);
      const y1 = Math.max(+last.slice(0, 4), validKey(todayK) ? +todayK.slice(0, 4) : 0);
      for (let y = y0; y <= y1; y++) years.push({ y, m: 0, months: Array(12).fill(0) });
      keys.forEach((k) => {
        const row = years[+k.slice(0, 4) - y0];
        if (row) { row.m += map[k]; row.months[+k.slice(5, 7) - 1] += map[k]; }
      });
    }
    /* recordes: melhor dia, semana seg-dom, mês e ano */
    const bestOf = (groupOf) => {
      const acc = {};
      keys.forEach((k) => { const id = groupOf(k); acc[id] = (acc[id] || 0) + map[k]; });
      let best = null;
      Object.keys(acc).sort().forEach((id) => {
        if (!best || acc[id] > best.m) best = { id, m: acc[id] };
      });
      return best;
    };
    const records = {
      day: bestOf((k) => k),
      week: bestOf(mondayOf), /* id = segunda-feira da semana */
      month: bestOf((k) => k.slice(0, 7)),
      year: bestOf((k) => k.slice(0, 4)),
    };
    /* foco (concentração ★): média histórica por mês do ano e por dia da semana.
       Tempo ao lado é o total estudado naquele recorte, para não confundir. */
    const blank = () => ({ sum: 0, n: 0, min: 0 });
    const focusMonth = Array.from({ length: 12 }, blank);
    const focusWeekday = Array.from({ length: 7 }, blank);
    keys.forEach((k) => {
      focusMonth[+k.slice(5, 7) - 1].min += map[k];
      focusWeekday[(toDate(k).getDay() + 6) % 7].min += map[k];
    });
    (log || []).forEach((x) => {
      if (!x || !validKey(x.d) || !(x.f > 0)) return;
      const mo = focusMonth[+x.d.slice(5, 7) - 1];
      mo.sum += x.f; mo.n++;
      const wd = focusWeekday[(toDate(x.d).getDay() + 6) % 7];
      wd.sum += x.f; wd.n++;
    });
    [focusMonth, focusWeekday].forEach((L) =>
      L.forEach((r) => { r.avg = r.n ? r.sum / r.n : null; }));
    return {
      total, activeDays,
      avgPerActiveDay: activeDays ? total / activeDays : 0,
      bestStreak, first, last,
      daysSinceFirst: first && validKey(todayK)
        ? Math.max(0, Math.round((toDate(todayK) - toDate(first)) / 864e5)) : null,
      ranking, years, records, focusMonth, focusWeekday,
    };
  }
  const api = { compute, mondayOf };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  g.RH = api;

  /* ---------- exibição (usa hh/esc/rdCd/rdBar/rdLn/DIAS/MESES/br da tela) ---------- */
  if (typeof document === "undefined") return;
  const fx = (n) => n.toFixed(1).replace(".", ",");
  const pct = (m, tot) => {
    const p = tot > 0 ? (m / tot) * 100 : 0;
    return (p >= 10 ? Math.round(p) : fx(p)) + "%";
  };
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const brY = (k) => k.slice(8) + "/" + k.slice(5, 7) + "/" + k.slice(0, 4);
  function focusBars(title, rows, labels) {
    if (!rows.some((r) => r.n)) return "";
    let o = `<p class="sub" style="margin:12px 0 2px"><b style="color:var(--ink)">${title}</b></p>`;
    o += rows.map((r, i) =>
      rdBar(
        `${labels[i]} <span class="sub" style="font-size:.8rem">· ${r.n ? r.n + " registro" + (r.n === 1 ? "" : "s") + " de foco" : "sem registro de foco"} · ${hh(r.min)} estudados no total</span>`,
        r.avg || 0, 5, "var(--flame)", r.n ? 1 : 0.25,
        r.n ? fx(r.avg) + "/5" : "—",
      )).join("");
    const ok = rows.map((r, i) => ({ r, i })).filter((x) => x.r.n >= 2)
      .sort((a, b) => b.r.avg - a.r.avg);
    if (ok.length)
      o += rdLn(`🧠 Maior concentração média: <b style="color:var(--ink)">${labels[ok[0].i]}</b> (${fx(ok[0].r.avg)}/5, média de ${ok[0].r.n} registros de todos os anos).`);
    return o;
  }
  g.rhHtml = function () {
    const d = compute(S.subjects, S.log, fmt(new Date()));
    if (!d.total)
      return `<div class="mgs"><h2 style="text-transform:none">🏆 Histórico · todos os tempos</h2><p class="sub" style="margin:0">Ainda não há estudo registrado.</p></div>`;
    let o = `<div class="mgs"><h2 style="text-transform:none">🏆 Histórico · todos os tempos</h2>`;
    /* 1) total geral + 5) primeiro/último registro */
    o += `<div class="hsum">${rdCd(hh(d.total), "tempo total de todos os tempos")}${rdCd(d.activeDays, "dias com estudo")}${rdCd(hh(d.avgPerActiveDay), "média por dia com estudo")}${rdCd(d.bestStreak + (d.bestStreak === 1 ? " dia" : " dias"), "maior sequência já alcançada")}</div>`;
    o += rdLn(`🌱 Primeiro estudo em <b style="color:var(--ink)">${brY(d.first)}</b>, há ${d.daysSinceFirst} dia${d.daysSinceFirst === 1 ? "" : "s"}. Último registro em <b style="color:var(--ink)">${brY(d.last)}</b>.`, 8);
    /* 2) classificação completa numerada */
    o += `<h3>🏅 Classificação geral de todos os tempos</h3>`;
    const mx = Math.max(...d.ranking.map((r) => r.m), 1);
    o += d.ranking.map((r, i) =>
      `<div style="margin:10px 0"><div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap"><span class="sub" style="font-size:.85rem;min-width:1.6em;text-align:right">${i + 1}.</span><span style="font-size:.9rem;overflow-wrap:anywhere"><i class="rx-dot" style="background:${r.s.color}"></i>${esc(r.s.name)}${typeof rsArrow==="function"?rsArrow("historico",r.s.id):""}${r.s.arch ? ' <span class="sub" style="font-size:.82rem">(arquivada)</span>' : ""}</span><b>${hh(r.m)}</b><span class="sub" style="font-size:.82rem">${pct(r.m, d.total)} do total</span></div><div class="rx-pb"><div style="width:${Math.max(2, Math.round((r.m / mx) * 100))}%;background:${r.s.color}"></div></div></div>`
    ).join("");
    /* 3) evolução ano a ano */
    o += `<h3>📈 Evolução ano a ano</h3>`;
    const ymx = Math.max(...d.years.map((y) => y.m), 1);
    o += d.years.map((y) => rdBar(String(y.y), y.m, ymx, "var(--flame)", 1)).join("");
    /* 4) recordes */
    const R = d.records;
    o += `<h3>🏆 Recordes</h3><div class="hsum">` +
      rdCd(hh(R.day.m), "melhor dia · " + brY(R.day.id)) +
      rdCd(hh(R.week.m), "melhor semana · " + brY(R.week.id) + " a " + brY(addDays(R.week.id, 6))) +
      rdCd(hh(R.month.m), "melhor mês · " + cap(MESES[+R.month.id.slice(5, 7) - 1]) + " de " + R.month.id.slice(0, 4)) +
      rdCd(hh(R.year.m), "melhor ano · " + R.year.id) +
      `</div>`;
    /* 6) onde é mais focado: média de concentração por mês e por dia da semana */
    o += `<h3>🧠 Onde você é mais focado</h3>`;
    o += `<p class="sub" style="margin:0 0 4px">Barra = concentração média (★ de 1 a 5) somando os registros de todos os anos. O tempo ao lado é o total estudado naquele recorte.</p>`;
    o += focusBars("Por mês do ano", d.focusMonth, MESES.map(cap));
    o += focusBars("Por dia da semana", d.focusWeekday, DIAS);
    if (!d.focusMonth.some((r) => r.n))
      o += `<p class="sub" style="margin:6px 0 0">Ainda não há registros de concentração para mostrar a média de foco.</p>`;
    /* 6) mapa de calor histórico: ano × mês, intensidade = tempo estudado */
    const mmx = Math.max(...d.years.flatMap((y) => y.months), 1);
    o += `<h3>🔥 Mapa de calor histórico</h3>`;
    o += `<p class="sub" style="margin:0 0 6px">Cada quadradinho é um mês; quanto mais forte a cor, mais tempo estudado naquele mês.</p>`;
    o += `<div style="display:flex;gap:3px;align-items:center;margin:0 0 3px"><span style="min-width:2.6em"></span>${MESES.map((m) => `<small style="flex:1;text-align:center;color:var(--muted);font-size:.62rem">${cap(m).slice(0, 3)}</small>`).join("")}</div>`;
    o += d.years.map((y) =>
      `<div style="display:flex;gap:3px;align-items:center;margin:3px 0"><span class="sub" style="min-width:2.6em;font-size:.8rem">${y.y}</span>${y.months.map((m, i) =>
        `<span class="rx-d${m > 0 ? " on" : ""}" style="flex:1;height:16px;--o:${m > 0 ? (0.2 + 0.8 * (m / mmx)).toFixed(2) : 0}" title="${cap(MESES[i])} de ${y.y}: ${m ? hh(m) : "sem estudo"}"></span>`).join("")}</div>`
    ).join("");
    o += `</div>`;
    return o;
  };
})(typeof window !== "undefined" ? window : globalThis);
