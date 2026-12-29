/* ===== Dia em blocos (Planejar > Calendário) =====
   Lógica pura da visão do dia dividido em períodos.
   Ordem de exibição decidida pelo dono: Sem horário · Manhã · Tarde ·
   Noite · Madrugada (madrugada por último, é o fim do dia dele).
   Faixas pelo horário da tarefa: madrugada 0h-5h, manhã 5h-12h,
   tarde 12h-18h, noite 18h-24h.
   O período escolhido ao arrastar fica no campo opcional x.part e
   vence o horário na classificação (arrastar muda só o período,
   preservando date/time). Tarefa antiga sem part: classifica pelo
   horário; sem horário e sem part cai em Sem horário. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.CE_BLOCOS = api;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";
  const PARTS = [
    { id: "sem", label: "Sem horário", hint: "sem período" },
    { id: "manha", label: "Manhã", hint: "5h–12h" },
    { id: "tarde", label: "Tarde", hint: "12h–18h" },
    { id: "noite", label: "Noite", hint: "18h–24h" },
    { id: "madrugada", label: "Madrugada", hint: "0h–5h" },
  ];
  const IDS = PARTS.map((p) => p.id);
  const isPart = (v) => IDS.includes(v);
  const labelOf = (id) => (PARTS.find((p) => p.id === id) || PARTS[0]).label;

  /* "HH:MM" -> bloco; inválido/vazio -> null */
  function partOfTime(time) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(time || "").trim());
    if (!m) return null;
    const h = +m[1];
    if (h > 23 || +m[2] > 59) return null;
    if (h < 5) return "madrugada";
    if (h < 12) return "manha";
    if (h < 18) return "tarde";
    return "noite";
  }

  /* Bloco onde a tarefa aparece: part explícito vence; senão horário;
     senão Sem horário. */
  function partOfTask(x) {
    if (!x) return "sem";
    if (isPart(x.part)) return x.part;
    return partOfTime(x.time) || "sem";
  }

  /* Move a tarefa para dia+bloco. Só toca date e part; time/dur e o
     resto ficam como estão. Retorna true se algo mudou. */
  function moveToPart(x, day, part) {
    if (!x || !day || !isPart(part)) return false;
    const changed = x.date !== day || x.part !== part;
    x.date = day;
    x.part = part;
    return changed;
  }

  return { PARTS, IDS, isPart, labelOf, partOfTime, partOfTask, moveToPart };
});
