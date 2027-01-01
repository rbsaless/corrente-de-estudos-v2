/* ===== Resumo: comparação de mesmo período (ano anterior e média histórica) =====
   Só cálculo/exibição a partir do mapa dia→minutos; nada é gravado.
   Trecho parcial compara trecho parcial equivalente no ano anterior e na média.
   Média histórica: anos anteriores em que o registro já tinha começado até o
   fim do trecho comparado (ano sem nenhum registro antes disso não entra,
   para não puxar a média para baixo com ano que não existia). */
(function (g) {
  "use strict";
  const p2 = (n) => String(n).padStart(2, "0");
  const key = (y, m, d) => y + "-" + p2(m) + "-" + p2(d);
  const parts = (k) => k.split("-").map(Number);
  const toDate = (k) => { const [y, m, d] = parts(k); return new Date(y, m - 1, d, 12); };
  const fromDate = (d) => key(d.getFullYear(), d.getMonth() + 1, d.getDate());
  const addDays = (k, n) => { const d = toDate(k); d.setDate(d.getDate() + n); return fromDate(d); };
  const daysInMonth = (y, m) => new Date(y, m, 0).getDate();
  /* mesma data em outro ano; 29/02 vira 28/02 em ano não bissexto */
  const sameDate = (k, y) => { const [, m, d] = parts(k); return key(y, m, Math.min(d, daysInMonth(y, m))); };
  function range(a, b) { const L = []; for (let k = a; k <= b; k = addDays(k, 1)) L.push(k); return L; }
  function sumKeys(map, keys) {
    let min = 0, active = 0;
    keys.forEach((k) => { const m = map[k] || 0; min += m; if (m > 0) active++; });
    return { min, active, days: keys.length };
  }
  /* primeiro dia com qualquer registro (para saber quais anos contam na média) */
  function firstData(map) {
    let f = null;
    Object.keys(map).forEach((k) => { if ((map[k] || 0) > 0 && (!f || k < f)) f = k; });
    return f;
  }
  /* keysForYear(y) devolve as chaves do trecho naquele ano.
     curYear = ano do período atual. Retorna atual, ano anterior e média. */
  function compare(map, curYear, keysForYear) {
    const cur = sumKeys(map, keysForYear(curYear));
    const first = firstData(map);
    const prevKeys = keysForYear(curYear - 1);
    const prevEnd = prevKeys[prevKeys.length - 1];
    const prev = first && first <= prevEnd ? sumKeys(map, prevKeys) : null;
    const years = [];
    for (let y = curYear - 1; y >= curYear - 30; y--) {
      const ks = keysForYear(y), end = ks[ks.length - 1];
      if (!first || first > end) break;
      years.push({ y, ...sumKeys(map, ks) });
    }
    const avg = years.length
      ? { min: years.reduce((a, x) => a + x.min, 0) / years.length,
          active: years.reduce((a, x) => a + x.active, 0) / years.length,
          n: years.length, from: years[years.length - 1].y, to: years[0].y }
      : null;
    const diff = (b) => (b == null ? null : { min: cur.min - b, pct: b > 0 ? Math.round(((cur.min - b) / b) * 100) : null, falta: Math.max(0, b - cur.min) });
    return { cur, prev, avg, vsPrev: prev ? diff(prev.min) : null, vsAvg: avg ? diff(avg.min) : null };
  }
  /* ---------- construtores de trecho por nível ---------- */
  /* dia: mesma data nos anos anteriores */
  const dayKeys = (k) => (y) => [sameDate(k, y)];
  /* mês: dia 1 até o mesmo dia do mês (trecho parcial) ou mês cheio */
  const monthKeys = (k, full) => (y) => {
    const [, m, d] = parts(k);
    return range(key(y, m, 1), key(y, m, full ? daysInMonth(y, m) : Math.min(d, daysInMonth(y, m))));
  };
  /* ano: 1º de janeiro até a mesma data (trecho parcial) ou ano cheio */
  const yearKeys = (k, full) => (y) => range(key(y, 1, 1), full ? key(y, 12, 31) : sameDate(k, y));
  /* 1 a 7 de janeiro (primeira semana do ano), parcial se ainda estamos nela */
  const jan7Keys = (todayK) => (y) => {
    const [, m, d] = parts(todayK);
    const last = m === 1 && d < 7 ? d : 7;
    return range(key(y, 1, 1), key(y, 1, last));
  };
  /* semana de segunda a domingo: mesma semana do ano nos anos anteriores.
     Âncora = primeira segunda-feira do ano (início da primeira semana completa
     seg-dom); a semana atual é a de número n a partir dessa âncora (n pode ser
     -1 na semana parcial que cruza o ano novo). Trecho parcial mantém o mesmo
     número de dias decorridos. */
  function firstMonday(y) {
    let k = key(y, 1, 1);
    while (toDate(k).getDay() !== 1) k = addDays(k, 1);
    return k;
  }
  function weekIndex(mondayK) {
    const y = parts(addDays(mondayK, 6))[0]; /* ano do domingo da semana */
    return { y, n: Math.round((toDate(mondayK) - toDate(firstMonday(y))) / 6048e5) };
  }
  const weekKeys = (mondayK, elapsed) => {
    const { y, n } = weekIndex(mondayK);
    return { year: y, n, keysForYear: (yy) => range(addDays(firstMonday(yy), 7 * n), addDays(firstMonday(yy), 7 * n + elapsed - 1)) };
  };
  const api = { compare, dayKeys, monthKeys, yearKeys, jan7Keys, weekKeys, firstMonday, weekIndex, sumKeys, range, sameDate, addDays };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  g.RC = api;

  /* ---------- exibição (usa hh/rdBar/rdLn já existentes na tela) ---------- */
  if (typeof document === "undefined") return;
  const sgn = (d) => (d.min > 0 ? "+" : d.min < 0 ? "−" : "") + hh(Math.abs(d.min)) + (d.pct == null ? "" : " (" + (d.pct > 0 ? "▲ +" : d.pct < 0 ? "▼ −" : "= ") + Math.abs(d.pct) + "%)");
  function block(title, c, labels, proj) {
    if (!c.prev && !c.avg) return "";
    const rows = [[labels.cur, c.cur.min, "var(--flame)", 1]];
    if (c.prev) rows.push([labels.prev, c.prev.min, "#7c83d6", 1]);
    if (c.avg) rows.push([labels.avg + " (" + c.avg.n + (c.avg.n === 1 ? " ano" : " anos") + ")", c.avg.min, "#7c83d6", 0.55]);
    const mx = Math.max(...rows.map((r) => r[1]), 1);
    let o = `<p class="sub" style="margin:12px 0 2px"><b style="color:var(--ink)">${title}</b></p>` +
      rows.map((r) => rdBar(r[0], r[1], mx, r[2], r[3])).join("");
    const bits = [];
    if (c.vsPrev) bits.push("vs ano anterior " + sgn(c.vsPrev));
    if (c.vsAvg) bits.push("vs média histórica " + sgn(c.vsAvg));
    if (bits.length) o += rdLn("📊 " + bits.join(" · "));
    if (c.vsPrev && c.vsPrev.falta > 0) o += rdLn(`➡️ Faltam <b style="color:var(--ink)">${hh(c.vsPrev.falta)}</b> para empatar com o mesmo período do ano anterior.`);
    else if (c.vsAvg && c.vsAvg.falta > 0) o += rdLn(`➡️ Faltam <b style="color:var(--ink)">${hh(c.vsAvg.falta)}</b> para empatar com a média histórica do mesmo período.`);
    const act = ["atual " + c.cur.active];
    if (c.prev) act.push("ano anterior " + c.prev.active);
    if (c.avg) act.push("média " + c.avg.active.toFixed(1).replace(".", ","));
    o += rdLn("📆 Dias com estudo no trecho: " + act.join(" · ") + ".");
    if (proj && proj.value > 0) {
      const pb = [];
      if (proj.prevFull > 0) pb.push(Math.round((proj.value / proj.prevFull) * 100) + "% do mesmo período cheio do ano anterior (" + hh(proj.prevFull) + ")");
      if (proj.avgFull > 0) pb.push(Math.round((proj.value / proj.avgFull) * 100) + "% da média histórica do período cheio (" + hh(proj.avgFull) + ")");
      if (pb.length) o += rdLn(`🔮 Pela projeção, fecha em ≈<b style="color:var(--ink)">${hh(proj.value)}</b>: ` + pb.join(" · ") + ".");
    }
    return o;
  }
  function fullRefs(map, curYear, keysForYearFull) {
    const c = compare(map, curYear, keysForYearFull);
    return { prevFull: c.prev ? c.prev.min : 0, avgFull: c.avg ? c.avg.min : 0 };
  }
  /* d = dados do Resumo; proj = projeção existente da tela (ou null) */
  g.rcSamePeriod = function (d, proj) {
    const map = allDayMap(), t = fmt(new Date()), K = d.keys;
    const curK = K.filter((k) => k <= t);
    const last = curK.length ? curK[curK.length - 1] : K[0];
    let o = "";
    if (d.v === "day") {
      const y = parts(K[0])[0];
      o += block("Mesmo dia nos anos anteriores", compare(map, y, dayKeys(K[0])),
        { cur: d.cur ? "Hoje" : "Este dia", prev: "Mesmo dia do ano anterior", avg: "Média histórica deste dia" },
        d.cur && proj ? { value: proj, ...fullRefs(map, y, dayKeys(K[0])) } : null);
    } else if (d.v === "week") {
      const elapsed = Math.max(1, Math.min(7, curK.length || 7));
      const w = weekKeys(K[0], elapsed), wFull = weekKeys(K[0], 7);
      const first = w.n === 0;
      o += block(first ? "Primeira semana completa de segunda a domingo" : "Semana de segunda a domingo (mesma semana do ano)",
        compare(map, w.year, w.keysForYear),
        { cur: d.cur ? "Esta semana até hoje" : "Esta semana", prev: "Mesma semana do ano anterior", avg: "Média histórica desta semana" },
        d.cur && proj ? { value: proj, ...fullRefs(map, w.year, wFull.keysForYear) } : null);
      /* começo do ano: também 1 a 7 de janeiro, conceito diferente, rotulado */
      const y = parts(K[6] || K[0])[0];
      if (K[0] <= key(y, 1, 7) && (K[6] || K[0]) >= key(y, 1, 1)) {
        o += block("Primeira semana do ano (1 a 7 de janeiro)",
          compare(map, y, jan7Keys(last)),
          { cur: "1 a 7 de janeiro deste ano" + (last < key(y, 1, 7) ? " até hoje" : ""), prev: "1 a 7 de janeiro do ano anterior", avg: "Média histórica de 1 a 7 de janeiro" }, null);
      }
    } else if (d.v === "month") {
      const y = parts(K[0])[0];
      o += block("Mesmo mês nos anos anteriores (até o mesmo dia)",
        compare(map, y, monthKeys(last, !d.cur)),
        { cur: d.cur ? "Este mês até hoje" : "Este mês", prev: "Mesmo mês do ano anterior", avg: "Média histórica deste mês" },
        d.cur && proj ? { value: proj, ...fullRefs(map, y, monthKeys(last, true)) } : null);
    } else if (d.v === "year") {
      const y = parts(K[0])[0];
      o += block("Mesmo trecho do ano nos anos anteriores",
        compare(map, y, yearKeys(last, !d.cur)),
        { cur: d.cur ? "Este ano até hoje" : "Este ano", prev: "Ano anterior até a mesma data", avg: "Média histórica até esta data" },
        d.cur && proj ? { value: proj, ...fullRefs(map, y, yearKeys(last, true)) } : null);
    }
    return o ? `<h3>📅 Mesmo período: ano anterior e média histórica</h3>` + o : "";
  };
})(typeof window !== "undefined" ? window : globalThis);
