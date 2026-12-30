/* Testes: layout semanal, cor sólida, faixa sem-horário alinhada e
   tarefas recorrentes. Rode: node tests/recorrentes-semana.test.js
   Dados sintéticos, nenhum dado pessoal. */
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const L = require("../js/semana-layout.js");
const R = require("../js/recorrentes.js");
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log("ok - " + name); };

/* ---------- layout semanal ---------- */
test("sem sobreposição: largura total, um embaixo do outro", () => {
  const out = L.layoutBlocks([
    { id: "a", a: 15 * 60 + 53, b: 16 * 60 + 5 },
    { id: "b", a: 16 * 60 + 12, b: 16 * 60 + 40 },
  ]);
  assert.deepStrictEqual(out.map((z) => [z.id, z.c, z.n]),
    [["a", 0, 1], ["b", 0, 1]]);
});
test("altura mínima visual não cria sobreposição falsa (item curto)", () => {
  /* 12 min reais; caixa mínima antiga esticava p/ 23 min e dividia */
  const out = L.layoutBlocks([
    { id: "curto", a: 600, b: 612 },
    { id: "depois", a: 615, b: 660 },
  ]);
  assert.ok(out.every((z) => z.n === 1 && z.c === 0));
});
test("sobreposição real: lado a lado", () => {
  const out = L.layoutBlocks([
    { id: "a", a: 600, b: 700 },
    { id: "b", a: 650, b: 720 },
  ]);
  assert.deepStrictEqual(out.map((z) => [z.c, z.n]), [[0, 2], [1, 2]]);
});
test("cadeia A-B-C: A e C reusam coluna, cluster com 2 colunas", () => {
  const out = L.layoutBlocks([
    { id: "a", a: 600, b: 700 },
    { id: "b", a: 650, b: 750 },
    { id: "c", a: 720, b: 800 },
  ]);
  assert.deepStrictEqual(out.map((z) => [z.id, z.c, z.n]),
    [["a", 0, 2], ["b", 1, 2], ["c", 0, 2]]);
});
test("encostando (fim = início) não é sobreposição", () => {
  const out = L.layoutBlocks([
    { id: "a", a: 600, b: 660 },
    { id: "b", a: 660, b: 720 },
  ]);
  assert.ok(out.every((z) => z.n === 1));
});

/* ---------- cor sólida + faixa sem-horário alinhada (CSS) ---------- */
const css = fs.readFileSync(
  path.join(__dirname, "../css/calendario-gcal.css"), "utf8");
test("cartão de sessão sólido, sem transparência", () => {
  const ss = /\n\.wk-ss \{([^}]*)\}/.exec(css)[1];
  assert.match(ss, /background:\s*var\(--c/);
  assert.doesNotMatch(ss, /transparent|color-mix/);
  assert.match(ss, /color:\s*var\(--k/);
});
test("faixa sem-horário: mesma altura nas 7 colunas, grade alinhada", () => {
  assert.match(css, /\.gc-wad \{[^}]*align-items:\s*stretch/);
  assert.match(css, /\.wk-ad \{[^}]*height:\s*100%/);
  assert.match(css, /\.wk-ad \{[^}]*max-height:/);
  assert.match(css, /\.gc-wb \{[^}]*align-items:\s*start/);
});

/* ---------- recorrentes ---------- */
const mk = (rec) => ({ id: "t1", name: "Coreano", date: rec.start, time: "09:00", dur: 60, rec });
test("sem término é recusado (nunca para sempre)", () => {
  assert.match(R.validate({ freq: "weekly", days: [0], start: "2027-01-04", end: "" }),
    /término/);
  assert.match(R.validate({ freq: "weekly", days: [], start: "2027-01-04", end: "2027-02-01" }),
    /dia da semana/);
  assert.match(R.validate({ freq: "weekly", days: [0], start: "2027-02-01", end: "2027-01-01" }),
    /depois do início/);
});
test("semanal nos dias escolhidos, só dentro do período", () => {
  const x = mk({ freq: "weekly", days: [0, 2, 4], start: "2027-01-04", end: "2027-01-15", ex: {} });
  const ds = R.expand(x, "2026-12-01", "2027-03-01").map((o) => o.date);
  assert.deepStrictEqual(ds,
    ["2027-01-04", "2027-01-06", "2027-01-08", "2027-01-11", "2027-01-13", "2027-01-15"]);
});
test("mensal dia 31 cai no último dia de fevereiro", () => {
  const x = mk({ freq: "monthly", start: "2027-01-31", end: "2027-04-30", ex: {} });
  assert.deepStrictEqual(
    R.expand(x, "2027-01-01", "2027-12-31").map((o) => o.date),
    ["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
});
test("anual 29/02 cai em 28/02 fora de ano bissexto", () => {
  const x = mk({ freq: "annual", start: "2028-02-29", end: "2032-12-31", ex: {} });
  assert.deepStrictEqual(
    R.expand(x, "2028-01-01", "2032-12-31").map((o) => o.date),
    ["2028-02-29", "2029-02-28", "2030-02-28", "2031-02-28", "2032-02-29"]);
});
test("concluir uma ocorrência não conclui as outras", () => {
  const x = mk({ freq: "weekly", days: [1], start: "2027-01-05", end: "2027-01-26", ex: {} });
  R.setOccDone(x, "2027-01-12", true, "2027-01-12");
  const occ = R.expand(x, "2027-01-01", "2027-01-31");
  assert.deepStrictEqual(occ.map((o) => o.done), [false, true, false, false]);
  R.setOccDone(x, "2027-01-12", false, "2027-01-12");
  assert.ok(R.expand(x, "2027-01-01", "2027-01-31").every((o) => !o.done));
});
test("exceção pulada some só naquele dia", () => {
  const x = mk({ freq: "weekly", days: [0], start: "2027-01-04", end: "2027-01-25", ex: {} });
  R.skipOcc(x, "2027-01-11");
  assert.deepStrictEqual(
    R.expand(x, "2027-01-01", "2027-01-31").map((o) => o.date),
    ["2027-01-04", "2027-01-18", "2027-01-25"]);
});
test("editar só esta vez move só aquela ocorrência", () => {
  const x = mk({ freq: "weekly", days: [2], start: "2027-01-06", end: "2027-01-27", ex: {} });
  R.editOcc(x, "2027-01-13", { date: "2027-01-14", time: "20:00" });
  const occ = R.expand(x, "2027-01-01", "2027-01-31");
  assert.deepStrictEqual(occ.map((o) => o.date),
    ["2027-01-06", "2027-01-14", "2027-01-20", "2027-01-27"]);
  assert.strictEqual(R.occTask(x, occ[1]).time, "20:00");
  assert.strictEqual(x.time, "09:00");
});
test("editar todas as próximas preserva o passado", () => {
  const x = mk({ freq: "weekly", days: [0], start: "2027-01-04", end: "2027-03-29", ex: {} });
  R.setOccDone(x, "2027-01-04", true, "2027-01-04");
  const nt = R.splitFuture(x, "2027-02-01",
    { name: "Coreano avançado", date: "2027-02-01", time: "10:00" },
    { freq: "weekly", days: [0, 3], start: "2027-02-01", end: "2027-03-29", ex: {} });
  assert.strictEqual(x.rec.end, "2027-01-31");
  assert.strictEqual(x.name, "Coreano");
  assert.strictEqual(nt.name, "Coreano avançado");
  assert.deepStrictEqual(
    R.expand(x, "2027-01-01", "2027-03-31").map((o) => o.done),
    [true, false, false, false]);
  assert.ok(R.expand(nt, "2027-02-01", "2027-02-28").length >= 7);
});
test("apagar todas as próximas encerra a série dali em diante", () => {
  const x = mk({ freq: "monthly", start: "2027-01-10", end: "2027-12-10", ex: {} });
  assert.strictEqual(R.deleteFuture(x, "2027-04-10"), "trim");
  assert.deepStrictEqual(
    R.expand(x, "2027-01-01", "2027-12-31").map((o) => o.date),
    ["2027-01-10", "2027-02-10", "2027-03-10"]);
  const y = mk({ freq: "monthly", start: "2027-01-10", end: "2027-12-10", ex: {} });
  assert.strictEqual(R.deleteFuture(y, "2027-01-10"), "remove");
});

/* ---------- painel direito do Calendário: todas as recorrentes ---------- */
test("painel direito mostra todas as ocorrências, igual à aba Tarefas", () => {
  const vm = require("node:vm");
  const src = fs.readFileSync(
    path.join(__dirname, "../js/calendario-gcal.js"), "utf8");
  assert.doesNotMatch(src, /seenRec|só a próxima ocorrência aberta/);

  const subj = { id: "s1", name: "Programação", color: "#6C5CE7", days: {} };
  const occ = (date, done) => ({
    s: subj,
    x: {
      id: "ramon", name: "Study Ramon Task", date, time: "",
      done: !!done, doneAt: done ? date : "", recOcc: date,
    },
  });
  const comum = {
    s: subj,
    x: { id: "comum", name: "Tarefa comum", date: "2026-12-31", time: "", done: false },
  };
  const fmt = (d) => d.toISOString().slice(0, 10);
  const parse = (k) => new Date(k + "T12:00:00Z");
  const addD = (d, n) => { const x = new Date(d); x.setUTCDate(x.getUTCDate() + n); return x; };
  const renderPanel = (items) => {
    const el = { innerHTML: "", querySelector: () => null };
    const sandbox = {
      console, setTimeout, clearTimeout,
      localStorage: { getItem: () => null, setItem: () => {} },
      requestAnimationFrame: () => {},
      document: {
        body: { classList: { toggle: () => {} } },
        addEventListener: () => {},
        querySelector: () => el,
      },
      $: () => el,
      S: { subjects: [subj] },
      allTasksV: () => items,
      MESES: ["janeiro","fevereiro","março","abril","maio","junho","julho",
        "agosto","setembro","outubro","novembro","dezembro"],
      DIAS: ["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"],
      fmt, parse, addD,
      monday: (d) => addD(d, -((d.getUTCDay() + 6) % 7)),
      diff: (a, b) => Math.round((parse(b) - parse(a)) / 864e5),
      now: () => parse("2026-12-30"),
      esc: (t) => String(t),
      xn: (x) => x.name,
      br: (k) => k,
      pl: (n) => (n === 1 ? "" : "s"),
      allTot: () => 0,
      revN: () => 0,
      dayTop: () => "",
      dayStudy: () => "",
      curPage: "relatorio", rTab: "cal",
      calM: "2026-12", calSel: "2026-12-30", calV: "month",
      calW: "2026-12-28", wkScroll: null,
    };
    sandbox.window = sandbox;
    sandbox.window.innerWidth = 1400;
    sandbox.window.scrollY = 0;
    sandbox.window.addEventListener = () => {};
    vm.runInNewContext(src, sandbox);
    sandbox.window.renderCal();
    const panel = el.innerHTML.split("gc-tasks")[1] || "";
    return panel;
  };
  const count = (html, text) => html.split(text).length - 1;

  /* aberta hoje + aberta amanhã: as duas aparecem, mais a comum */
  let panel = renderPanel([occ("2026-12-30"), occ("2026-12-31"), comum]);
  assert.strictEqual(count(panel, "Study Ramon Task"), 2);
  assert.strictEqual(count(panel, "Tarefa comum"), 1);
  assert.match(panel, /data-rec='2026-12-30'/);
  assert.match(panel, /data-rec='2026-12-31'/);

  /* concluída hoje não esconde a aberta de amanhã */
  panel = renderPanel([occ("2026-12-30", true), occ("2026-12-31"), comum]);
  assert.strictEqual(count(panel, "Study Ramon Task"), 2);
  assert.match(panel, /data-rec='2026-12-31'/);
  assert.strictEqual(count(panel, "Tarefa comum"), 1);
});


/* ---------- Corrente Tasks (?tasks=1): só a listinha ---------- */
test("modo somente-tarefas: só painel, sem fechar, ações do fluxo existente", () => {
  const vm = require("node:vm");
  const src = fs.readFileSync(
    path.join(__dirname, "../js/calendario-gcal.js"), "utf8");
  const index = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
  assert.match(index, /id="tasks-only"/);
  assert.match(index, /CE_TASKS_ONLY/);
  assert.match(css, /html\.ce-tasks-only \.wrap/);
  assert.match(css, /#tasks-only \.gc-tasks/);

  const subj = { id: "s1", name: "Programação", color: "#6C5CE7", days: {} };
  const subj2 = { id: "s2", name: "Korean", color: "#00b894", days: {} };
  const items = [
    { s: subj, x: { id: "ramon", name: "Study Ramon Task", date: "2026-12-30", time: "", done: false, recOcc: "2026-12-30" } },
    { s: subj, x: { id: "ramon", name: "Study Ramon Task", date: "2026-12-31", time: "", done: false, recOcc: "2026-12-31" } },
    { s: subj2, x: { id: "k1", name: "Korea Class", date: "2026-12-30", time: "", done: false } },
  ];
  const fmt = (d) => d.toISOString().slice(0, 10);
  const parse = (k) => new Date(k + "T12:00:00Z");
  const addD = (d, n) => { const x = new Date(d); x.setUTCDate(x.getUTCDate() + n); return x; };
  const host = { hidden: true, innerHTML: "", querySelector: () => null };
  const slot = { innerHTML: "", querySelector: () => null };
  const listeners = {};
  const opened = [];
  const sandbox = {
    console, setTimeout, clearTimeout, URLSearchParams,
    localStorage: { getItem: () => null, setItem: () => {} },
    requestAnimationFrame: () => {},
    document: {
      body: { classList: { toggle: () => {}, add: () => {} } },
      addEventListener: (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); },
      querySelector: () => null,
      querySelectorAll: () => [],
    },
    $: (sel) => (sel === "#tasks-only" ? host : sel === "#tasks-only-panel" ? slot : null),
    S: { subjects: [subj, subj2] },
    allTasksV: () => items,
    MESES: ["janeiro","fevereiro","março","abril","maio","junho","julho",
      "agosto","setembro","outubro","novembro","dezembro"],
    DIAS: ["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"],
    fmt, parse, addD,
    monday: (d) => addD(d, -((d.getUTCDay() + 6) % 7)),
    diff: (a, b) => Math.round((parse(b) - parse(a)) / 864e5),
    now: () => parse("2026-12-30"),
    esc: (t) => String(t),
    xn: (x) => x.name,
    br: (k) => k,
    pl: (n) => (n === 1 ? "" : "s"),
    allTot: () => 0, revN: () => 0,
    dayTop: () => { throw new Error("sem calendário no modo tasks"); },
    dayStudy: () => { throw new Error("sem calendário no modo tasks"); },
    openTask: (...args) => opened.push(args),
    curPage: "", rTab: "",
    calM: null, calSel: null, calV: "month", calW: null, wkScroll: null,
  };
  sandbox.window = sandbox;
  sandbox.window.innerWidth = 412;
  sandbox.window.scrollY = 0;
  sandbox.window.location = { search: "?tasks=1" };
  sandbox.window.addEventListener = () => {};
  vm.runInNewContext(src, sandbox);
  assert.strictEqual(sandbox.window.CE_TASKS_ONLY, true);
  sandbox.window.renderCal();
  assert.strictEqual(host.hidden, false);
  const html = slot.innerHTML;
  assert.match(html, /TAREFAS/);
  assert.match(html, /Adicionar uma tarefa/);
  assert.doesNotMatch(html, /Fechar tarefas|gc-main|gc-side|Agenda/);
  assert.strictEqual(html.split("Study Ramon Task").length - 1, 2);
  assert.match(html, /data-a='ctog'[^>]*data-rec='2026-12-31'/);
  assert.match(html, /id='gc-tf'/);

  /* filtro por matéria usa o mesmo renderCal do painel */
  listeners.change.forEach((fn) => fn({ target: { id: "gc-tf", value: "s2" } }));
  assert.match(slot.innerHTML, /Korea Class/);
  assert.doesNotMatch(slot.innerHTML, /Study Ramon Task/);
  listeners.change.forEach((fn) => fn({ target: { id: "gc-tf", value: "all" } }));
  assert.match(slot.innerHTML, /Study Ramon Task/);

  /* adicionar chama openTask existente com a data de hoje */
  const addBtn = { dataset: { a: "gcadd" } };
  listeners.click.forEach((fn) => fn({
    target: { closest: (sel) => (sel === "[data-a]" ? addBtn : null) },
  }));
  assert.deepStrictEqual(opened, [["", null, "2026-12-30"]]);

  /* clicar no corpo da tarefa abre a edição daquela ocorrência */
  const row31 = { dataset: { sid: "s1", tid: "ramon", rec: "2026-12-31" } };
  listeners.click.forEach((fn) => fn({
    target: {
      closest: (sel) =>
        sel === ".gc-tr" ? row31 : null,
    },
  }));
  assert.deepStrictEqual(opened[1], ["s1", "ramon", null, null, "2026-12-31"]);

  /* tarefa comum também abre a edição ao clicar no corpo */
  const rowComum = { dataset: { sid: "s2", tid: "k1" } };
  listeners.click.forEach((fn) => fn({
    target: {
      closest: (sel) => (sel === ".gc-tr" ? rowComum : null),
    },
  }));
  assert.deepStrictEqual(opened[2], ["s2", "k1", null, null, null]);

  /* checkbox não abre edição (só conclui/reabre pelo fluxo ctog) */
  const antes = opened.length;
  listeners.click.forEach((fn) => fn({
    target: {
      closest: (sel) =>
        sel === "button,select,a,input"
          ? { dataset: { a: "ctog" } }
          : sel === ".gc-tr"
            ? row31
            : null,
    },
  }));
  assert.strictEqual(opened.length, antes);
});

console.log(`\n${passed} testes passaram`);
