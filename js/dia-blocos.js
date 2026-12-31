/* ===== Dia em blocos (Planejar > Calendário) =====
   Lógica pura da visão do dia dividido em períodos.
   Ordem de exibição decidida pelo dono: Sem horário · Madrugada ·
   Manhã · Tarde · Noite.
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
    { id: "madrugada", label: "Madrugada", hint: "0h–5h" },
    { id: "manha", label: "Manhã", hint: "5h–12h" },
    { id: "tarde", label: "Tarde", hint: "12h–18h" },
    { id: "noite", label: "Noite", hint: "18h–24h" },
  ];
  const IDS = PARTS.map((p) => p.id);
  /* os 4 períodos do dia (sem o "Sem horário") */
  const DAY_PARTS = PARTS.slice(1);
  const DAY_IDS = DAY_PARTS.map((p) => p.id);
  const isPart = (v) => IDS.includes(v);
  const isDayPart = (v) => DAY_IDS.includes(v);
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

  /* Ordem de colocação no período: carimbo crescente gravado em
     x.partOrd ao soltar a tarefa num período. Dentro do período as
     tarefas empilham nessa ordem (nova embaixo das anteriores);
     tarefa antiga sem carimbo fica acima das colocadas depois. */
  let lastOrd = 0;
  function nextOrd() {
    lastOrd = Math.max(Date.now(), lastOrd + 1);
    return lastOrd;
  }
  const ordOf = (o) => {
    const v = +(o && o.x ? o.x.partOrd : o && o.partOrd);
    return Number.isFinite(v) && v > 0 ? v : 0;
  };

  /* Move a tarefa para dia+bloco. Toca date, part e o carimbo de
     ordem (soltar de novo no mesmo período manda p/ o fim da pilha);
     time/dur e o resto ficam como estão. */
  function moveToPart(x, day, part) {
    if (!x || !day || !isPart(part)) return false;
    x.date = day;
    x.part = part;
    x.partOrd = nextOrd();
    return true;
  }

  /* Alguma tarefa do dia tem período escolhido (x.part num dos 4)?
     Aceita itens {s,x} do calendário ou a tarefa pura. É isso que
     faz o dia do mensal mostrar as faixas de período. */
  function hasChosenPart(list) {
    return (list || []).some((o) => isDayPart(o && o.x ? o.x.part : o && o.part));
  }

  /* Agrupa as tarefas do dia p/ o mensal: as sem período nem horário
     vão em `sem`; as demais caem num dos 4 períodos pela
     classificação de partOfTask (part explícito vence o horário).
     Dentro de cada grupo, ordem de colocação (partOrd); empate e
     tarefa antiga mantêm a ordem de entrada. Grupo vazio vem com
     items: [] e a tela simplesmente não o mostra. */
  function groupDay(list) {
    const sem = [],
      bands = DAY_PARTS.map((p) => ({ id: p.id, label: p.label, hint: p.hint, items: [] }));
    (list || []).forEach((o, i) => {
      const id = partOfTask(o && o.x ? o.x : o),
        item = { o, i };
      if (id === "sem") sem.push(item);
      else bands[DAY_IDS.indexOf(id)].items.push(item);
    });
    const byOrd = (a, b) => ordOf(a.o) - ordOf(b.o) || a.i - b.i;
    const flat = (arr) => arr.sort(byOrd).map((e) => e.o);
    return { sem: flat(sem), bands: bands.map((b) => ({ ...b, items: flat(b.items) })) };
  }

  return {
    PARTS, IDS, DAY_PARTS, DAY_IDS, isPart, isDayPart, labelOf,
    partOfTime, partOfTask, moveToPart, nextOrd, hasChosenPart, groupDay,
  };
});
