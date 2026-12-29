/* ===== Tarefas recorrentes (lógica pura) =====
   Modelo decidido pelo dono: uma tarefa-modelo com x.rec =
   { freq:"weekly"|"monthly"|"annual", days:[0..6] (seg=0, só semanal),
     start:"AAAA-MM-DD", end:"AAAA-MM-DD", ex:{ "AAAA-MM-DD": exceção } }.
   Início E término obrigatórios: nunca repete para sempre.
   Ocorrências são virtuais (expandidas na leitura); concluir/pular/
   editar uma vez guarda só a exceção daquela data:
     ex[d] = { done:true, doneAt } | { skip:true } | { ov:{...campos} }
   Regras de borda: mensal no dia 31 cai no último dia dos meses
   curtos (31/01 -> 28/02); anual em 29/02 cai em 28/02 nos anos
   não bissextos. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.CE_REC = api;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";
  const DAY = 864e5;
  const parse = (k) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(k || ""));
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3], 12);
    return isNaN(d) ? null : d;
  };
  const fmt = (d) =>
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0");
  const addD = (k, n) => fmt(new Date(parse(k).getTime() + n * DAY));
  const dow = (k) => (parse(k).getDay() + 6) % 7; /* seg=0 .. dom=6 */
  const lastDay = (y, m) => new Date(y, m + 1, 0).getDate();

  function validate(rec) {
    if (!rec) return "sem recorrência";
    if (!["weekly", "monthly", "annual"].includes(rec.freq))
      return "Escolha como a tarefa se repete: semanal, mensal ou anual.";
    if (!parse(rec.start)) return "Escolha a data de início da repetição.";
    if (!parse(rec.end))
      return "Escolha a data de término: tarefa recorrente não repete para sempre.";
    if (rec.end < rec.start)
      return "A data de término precisa ser depois do início.";
    if (
      rec.freq === "weekly" &&
      !(Array.isArray(rec.days) && rec.days.some((d) => d >= 0 && d <= 6))
    )
      return "Marque pelo menos um dia da semana para repetir.";
    return null;
  }
  const isRec = (x) => !!(x && x.rec && !validate(x.rec));

  /* datas de ocorrência da regra dentro de [from,to] (sem exceções) */
  function dates(rec, from, to) {
    const out = [];
    if (validate(rec)) return out;
    const a = from > rec.start ? from : rec.start;
    const b = to < rec.end ? to : rec.end;
    if (a > b) return out;
    if (rec.freq === "weekly") {
      const set = new Set(rec.days);
      for (let k = a; k <= b; k = addD(k, 1)) if (set.has(dow(k))) out.push(k);
    } else if (rec.freq === "monthly") {
      const dom = +rec.start.slice(8);
      let y = +a.slice(0, 4),
        m = +a.slice(5, 7) - 1;
      const y2 = +b.slice(0, 4),
        m2 = +b.slice(5, 7) - 1;
      while (y < y2 || (y === y2 && m <= m2)) {
        const k = fmt(new Date(y, m, Math.min(dom, lastDay(y, m)), 12));
        if (k >= a && k <= b && k >= rec.start) out.push(k);
        if (++m > 11) { m = 0; y++; }
      }
    } else {
      const mo = +rec.start.slice(5, 7) - 1,
        dom = +rec.start.slice(8);
      for (let y = +a.slice(0, 4); y <= +b.slice(0, 4); y++) {
        const k = fmt(new Date(y, mo, Math.min(dom, lastDay(y, mo)), 12));
        if (k >= a && k <= b && k >= rec.start) out.push(k);
      }
    }
    return out;
  }

  /* ocorrências visíveis em [from,to]: { orig, date, done, doneAt, ov }
     date pode diferir de orig quando a exceção moveu a ocorrência. */
  function expand(x, from, to) {
    if (!isRec(x)) return [];
    const rec = x.rec,
      ex = rec.ex || {},
      seen = new Set(),
      out = [];
    const push = (orig) => {
      if (seen.has(orig)) return;
      seen.add(orig);
      const e = ex[orig] || {};
      if (e.skip) return;
      const date = (e.ov && e.ov.date) || orig;
      if (date < from || date > to) return;
      out.push({
        orig,
        date,
        done: !!e.done,
        doneAt: e.doneAt || "",
        ov: e.ov || null,
      });
    };
    dates(rec, from, to).forEach(push);
    /* exceções movidas para dentro da janela vindas de fora dela */
    Object.keys(ex).forEach((orig) => {
      const e = ex[orig];
      if (e && e.ov && e.ov.date && e.ov.date >= from && e.ov.date <= to)
        push(orig);
    });
    return out.sort((p, q) => (p.date < q.date ? -1 : p.date > q.date ? 1 : 0));
  }

  /* cópia virtual da tarefa para uma ocorrência */
  function occTask(x, occ) {
    const t = Object.assign({}, x, occ.ov || {}, {
      date: occ.date,
      done: occ.done,
      doneAt: occ.doneAt,
      recOcc: occ.orig,
    });
    delete t.subs;
    return t;
  }

  const exOf = (x, orig) => {
    x.rec.ex = x.rec.ex || {};
    return (x.rec.ex[orig] = x.rec.ex[orig] || {});
  };
  function setOccDone(x, orig, v, today) {
    const e = exOf(x, orig);
    if (v) {
      e.done = true;
      e.doneAt = orig <= today ? orig : today;
    } else {
      delete e.done;
      delete e.doneAt;
    }
    if (!Object.keys(e).length) delete x.rec.ex[orig];
    return !!e.done;
  }
  function skipOcc(x, orig) {
    const e = exOf(x, orig);
    e.skip = true;
    delete e.done;
    delete e.doneAt;
  }
  /* editar só esta vez: guarda os campos diferentes como exceção */
  function editOcc(x, orig, fields) {
    const e = exOf(x, orig);
    e.ov = Object.assign({}, e.ov || {}, fields);
    delete e.skip;
    return e.ov;
  }
  /* apagar todas as próximas: série termina no dia anterior.
     Retorna "remove" se não sobra nada, senão "trim". */
  function deleteFuture(x, orig) {
    if (orig <= x.rec.start) return "remove";
    x.rec.end = addD(orig, -1);
    Object.keys(x.rec.ex || {}).forEach((d) => {
      if (d >= orig) delete x.rec.ex[d];
    });
    return "trim";
  }
  /* editar todas as próximas: se a ocorrência é a primeira, edita o
     modelo; senão encerra a série antiga e devolve o molde da nova
     (quem chama cria a tarefa nova com id novo). fields/rec novos. */
  function splitFuture(x, orig, fields, rec) {
    if (orig <= x.rec.start) {
      Object.assign(x, fields);
      x.rec = rec;
      x.date = rec.start;
      return null;
    }
    const exNew = {};
    Object.keys(x.rec.ex || {}).forEach((d) => {
      if (d >= orig) exNew[d] = x.rec.ex[d];
    });
    deleteFuture(x, orig);
    const nt = Object.assign({}, x, fields, {
      date: rec.start,
      done: false,
      doneAt: "",
      rec: Object.assign({}, rec, { ex: exNew }),
    });
    delete nt.subs;
    return nt;
  }

  return {
    parse, fmt, addD, dow, validate, isRec, dates, expand, occTask,
    setOccDone, skipOcc, editOcc, deleteFuture, splitFuture,
  };
});
