/* ===== Setinhas de posição nas classificações =====
   Compara a classificação de agora com a do save anterior (neste aparelho):
   ▲ verde = ganhou posição; ▼ amarela = perdeu posição; sem seta = igual.
   Só atualiza quando o tempo estudado muda de verdade: save de rotina
   (ociosidade etc.) não apaga as setinhas. Guardado fora do estado
   sincronizado, em localStorage próprio. */
(function (g) {
  "use strict";
  const LS = "corrente-ranking-setas-v1";
  const p2 = (n) => String(n).padStart(2, "0");
  const fmtD = (d) => d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate());

  /* ordem anterior -> ordem nova: {id: 1 ganhou | -1 perdeu} */
  function compareOrders(oldIds, newIds) {
    const oldPos = {};
    (oldIds || []).forEach((id, i) => (oldPos[id] = i));
    const out = {};
    (newIds || []).forEach((id, i) => {
      if (!(id in oldPos)) out[id] = 1; /* entrou na classificação */
      else if (i < oldPos[id]) out[id] = 1;
      else if (i > oldPos[id]) out[id] = -1;
    });
    return out;
  }

  /* classificações atuais a partir dos subjects:
     histórico geral + dia/semana/mês/ano correntes (só quem tem tempo) */
  function orders(subjects, today) {
    const t = today || new Date();
    const monday = new Date(t); monday.setDate(t.getDate() - ((t.getDay() + 6) % 7));
    const periods = {
      historico: null,
      ["plan:day:" + fmtD(t)]: [fmtD(t), fmtD(t)],
      ["plan:week:" + fmtD(monday)]: null,
      ["plan:month:" + t.getFullYear() + "-" + p2(t.getMonth() + 1) + "-01"]: null,
      ["plan:year:" + t.getFullYear() + "-01-01"]: null,
    };
    const weekEnd = new Date(monday); weekEnd.setDate(monday.getDate() + 6);
    periods["plan:week:" + fmtD(monday)] = [fmtD(monday), fmtD(weekEnd)];
    const mEnd = new Date(t.getFullYear(), t.getMonth() + 1, 0);
    periods["plan:month:" + t.getFullYear() + "-" + p2(t.getMonth() + 1) + "-01"] =
      [t.getFullYear() + "-" + p2(t.getMonth() + 1) + "-01", fmtD(mEnd)];
    periods["plan:year:" + t.getFullYear() + "-01-01"] =
      [t.getFullYear() + "-01-01", t.getFullYear() + "-12-31"];
    const out = {};
    Object.keys(periods).forEach((key) => {
      const range = periods[key];
      const rows = (subjects || []).map((s) => {
        let m = 0;
        Object.keys(s.days || {}).forEach((k) => {
          if (!range || (k >= range[0] && k <= range[1])) m += s.days[k] || 0;
        });
        return { id: s.id, name: s.name, m };
      }).filter((r) => r.m > 0)
        .sort((a, b) => b.m - a.m || String(a.name).localeCompare(String(b.name)));
      out[key] = {
        order: rows.map((r) => r.id),
        sig: rows.map((r) => r.id + ":" + r.m).join(","),
      };
    });
    return out;
  }

  const api = { compareOrders, orders };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  g.RS = api;
  if (typeof document === "undefined") return;

  function loadStore() {
    try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; }
  }
  /* a cada save com mudança real de tempo: compara com o save anterior */
  function refresh() {
    try {
      if (typeof S === "undefined" || !S.subjects) return;
      const store = loadStore();
      const cur = orders(S.subjects, new Date());
      let changed = false;
      Object.keys(cur).forEach((key) => {
        const prev = store[key];
        if (!prev) {
          store[key] = { order: cur[key].order, sig: cur[key].sig, arrows: {} };
          changed = true;
        } else if (prev.sig !== cur[key].sig) {
          store[key] = {
            order: cur[key].order,
            sig: cur[key].sig,
            arrows: compareOrders(prev.order, cur[key].order),
          };
          changed = true;
        }
      });
      if (changed) localStorage.setItem(LS, JSON.stringify(store));
    } catch (e) { /* setinha nunca pode quebrar o save */ }
  }
  g.rsRefresh = refresh;
  g.rsArrow = function (key, id) {
    try {
      const a = (loadStore()[key] || {}).arrows || {};
      if (a[id] === 1)
        return ' <span style="color:#16a34a;font-size:.8rem" title="Ganhou posição desde o último save">▲</span>';
      if (a[id] === -1)
        return ' <span style="color:#d97706;font-size:.8rem" title="Perdeu posição desde o último save">▼</span>';
    } catch (e) {}
    return "";
  };
  /* envolve o save(): depois de salvar, atualiza as setinhas */
  if (typeof save === "function" && !save.__rs) {
    const origSave = save;
    const wrapped = function () {
      const ok = origSave.apply(this, arguments);
      if (ok) refresh();
      return ok;
    };
    wrapped.__rs = true;
    g.save = wrapped;
  }
  refresh(); /* primeira abertura: grava a classificação atual, sem setas */
})(typeof window !== "undefined" ? window : globalThis);
