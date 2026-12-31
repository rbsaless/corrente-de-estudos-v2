/* Testes: interruptor "Mostrar todas as tarefas" do calendário.
   Rode: node tests/calendario-mostrar-todas.test.js
   Dados sintéticos, nenhum dado pessoal. */
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log("ok - " + name); };

const src = fs.readFileSync(
  path.join(__dirname, "../js/calendario-gcal.js"), "utf8");
const css = fs.readFileSync(
  path.join(__dirname, "../css/calendario-gcal.css"), "utf8");
const index = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");

/* monta o calendário mensal sintético com 11 tarefas num dia só */
function mount(stored, opts) {
  opts = opts || {};
  const subj = { id: "s1", name: "Programação", color: "#6C5CE7", days: {} };
  const items = opts.items || Array.from({ length: 11 }, (_, i) => ({
    s: subj,
    x: { id: "t" + i, name: "Tarefa " + i, date: "2026-12-30", time: "", done: false },
  }));
  const fmt = (d) => d.toISOString().slice(0, 10);
  const parse = (k) => new Date(k + "T12:00:00Z");
  const addD = (d, n) => { const x = new Date(d); x.setUTCDate(x.getUTCDate() + n); return x; };
  const el = { innerHTML: "", querySelector: () => null };
  const store = Object.assign({}, stored);
  const listeners = {};
  const sandbox = {
    console, setTimeout, clearTimeout, URLSearchParams,
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = v; },
    },
    requestAnimationFrame: () => {},
    document: {
      body: { classList: { toggle: () => {}, add: () => {} } },
      addEventListener: (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); },
      querySelector: () => null,
      querySelectorAll: () => [],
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
    now: () => parse(opts.now || "2026-12-30"),
    esc: (t) => String(t),
    xn: (x) => x.name,
    br: (k) => k,
    pl: (n) => (n === 1 ? "" : "s"),
    allTot: () => 0,
    revN: () => 0,
    dayTop: () => "",
    dayStudy: () => "",
    curPage: "relatorio", rTab: "cal",
    calM: opts.calM || "2026-12", calSel: opts.calSel || "2026-12-30", calV: "month",
    calW: "2026-12-28", wkScroll: null,
  };
  sandbox.CE_BLOCOS = require("../js/dia-blocos.js");
  sandbox.window = sandbox;
  sandbox.window.innerWidth = 1400;
  sandbox.window.scrollY = 0;
  sandbox.window.addEventListener = () => {};
  vm.runInNewContext(src, sandbox);
  sandbox.window.renderCal();
  const clickToggle = () => {
    const btn = { dataset: { a: "gcall" } };
    const target = {
      closest: (sel) => (sel === "[data-a]" ? btn : null),
    };
    listeners.click.forEach((fn) => fn({ target }));
  };
  return { el, store, sandbox, clickToggle };
}
const chips = (html) => (html.match(/gc-chip mc/g) || []).length;

test("lógica do corte: ligado mostra todas, desligado reserva o '+N mais'", () => {
  const { sandbox } = mount({});
  const vis = sandbox.window.CE_CAL.visCount;
  assert.strictEqual(vis(11, 3, true), 11);
  assert.strictEqual(vis(11, 3, false), 2);
  assert.strictEqual(vis(3, 3, false), 3);
  assert.strictEqual(vis(2, 3, false), 2);
  assert.strictEqual(vis(0, 3, false), 0);
});

test("padrão desligado: visual compacto atual, interruptor visível", () => {
  const { el } = mount({});
  assert.match(el.innerHTML, /data-a='gcall' aria-pressed='false'/);
  assert.match(el.innerHTML, /Mostrar todas as tarefas/);
  assert.doesNotMatch(el.innerHTML, /gc[^']* showall/);
  assert.match(el.innerHTML, /grid-template-rows:repeat\(\d+,minmax\(0,1fr\)\)/);
  assert.strictEqual(chips(el.innerHTML), 11); /* corte é no fit(), como hoje */
});

test("ligado e guardado: restaura ao abrir, grade cresce, tudo listado", () => {
  const { el } = mount({ "corrente-gc-showall": "1" });
  assert.match(el.innerHTML, /data-a='gcall' aria-pressed='true'/);
  assert.match(el.innerHTML, /class='gc[^']* showall' data-v='month'/);
  assert.match(el.innerHTML, /grid-template-rows:repeat\(\d+,minmax\(118px,auto\)\)/);
  assert.strictEqual(chips(el.innerHTML), 11);
});

test("clicar alterna e guarda a preferência fora do estado sincronizado", () => {
  const { el, store, clickToggle } = mount({});
  clickToggle();
  assert.strictEqual(store["corrente-gc-showall"], "1");
  assert.match(el.innerHTML, /aria-pressed='true'/);
  assert.match(el.innerHTML, /showall/);
  clickToggle();
  assert.strictEqual(store["corrente-gc-showall"], "0");
  assert.match(el.innerHTML, /aria-pressed='false'/);
  assert.doesNotMatch(el.innerHTML, / showall/);
  /* preferência em chave própria; nada de save()/sync nesse caminho */
  assert.doesNotMatch(src, /gcall[\s\S]{0,200}save\(\)/);
});

test("fit() não esconde nada com o interruptor ligado", () => {
  assert.match(src, /if \(!ch\.length \|\| showAll\) return;/);
  assert.match(src, /visCount\(ch\.length, cap, showAll\)/);
});

test("CSS: mensal cresce e rola a página; semanal libera a faixa", () => {
  assert.match(css, /\.gc\.showall\[data-v="month"\] \{[^}]*height:\s*auto !important/);
  assert.match(css, /\.gc\.showall\[data-v="month"\] \.cd\.gc-cell \{[^}]*height:\s*auto !important/);
  assert.match(css, /\.gc\.showall \.wk-ad \{[^}]*max-height:\s*none/);
  assert.match(css, /@media \(max-width: 620px\) \{[\s\S]*?\.gc-all-full \{ display: none; \}/);
  /* grade continua sem rolagem horizontal */
  assert.match(css, /\.gc-mg \{[^}]*grid-template-columns:\s*repeat\(7, minmax\(0, 1fr\)\)/);
});

test("hoje do mês vizinho não fica apagado; vizinho comum continua", () => {
  /* foto do usuário: hoje 31/12 na grade de janeiro */
  const { el } = mount({}, {
    now: "2026-12-31", calM: "2027-01", calSel: "2027-01-04",
  });
  const cell = (k) =>
    el.innerHTML.match(new RegExp("class='cd gc-cell([^']*)' data-a='cday' data-k='" + k + "'"))[1];
  assert.match(cell("2026-12-31"), / today/);
  assert.doesNotMatch(cell("2026-12-31"), / out/);
  assert.match(cell("2026-12-30"), / out/);
  assert.doesNotMatch(cell("2026-12-30"), / today/);
  /* mini calendário: mesmo cuidado */
  const mini = (k) =>
    el.innerHTML.match(new RegExp("class='gc-md([^']*)' data-a='gcgo' data-k='" + k + "'"))[1];
  assert.match(mini("2026-12-31"), / today/);
  assert.doesNotMatch(mini("2026-12-31"), / out/);
  assert.match(mini("2026-12-30"), / out/);
  /* trava no CSS contra o opacity de .cd.out (base.css) */
  assert.match(css, /\.gc-cell\.today \{ opacity: 1; \}/);
});

test("períodos (teste): dia sem período não mostra faixas, só as escondidas do arrastar", () => {
  const { el } = mount({});
  /* nenhuma faixa visível; cada dia tem o .gc-pdrop escondido c/ 4 alvos */
  assert.doesNotMatch(el.innerHTML, /gc-pband(?! dropband)/);
  assert.match(el.innerHTML, /gc-pdrop/);
  assert.strictEqual((el.innerHTML.match(/gc-pband dropband/g) || []).length % 4, 0);
  for (const p of ["madrugada", "manha", "tarde", "noite"])
    assert.match(el.innerHTML, new RegExp("dropband' data-day='2026-12-30' data-part='" + p + "'"));
  /* CSS: escondido até revelar no arrastar */
  assert.match(css, /\.gc-pdrop \{ display: none; \}/);
  assert.match(css, /\.gc-cell\.gc-reveal \.gc-pdrop \{/);
});

test("períodos (teste): dia com período mostra 4 faixas, vazias comprimidas", () => {
  const subj = { id: "s1", name: "Programação", color: "#6C5CE7", days: {} };
  const items = [
    { s: subj, x: { id: "a", name: "De manhã", date: "2026-12-30", time: "", part: "manha", done: false } },
    { s: subj, x: { id: "b", name: "Sem nada", date: "2026-12-30", time: "", done: false } },
    { s: subj, x: { id: "c", name: "Outro dia", date: "2026-12-29", time: "", done: false } },
  ];
  const { el } = mount({}, { items });
  const cell = el.innerHTML.split("data-a='cday' data-k='2026-12-30'")[1].split("data-a='cday' data-k='2026-12-31'")[0];
  for (const p of ["madrugada", "manha", "tarde", "noite"])
    assert.match(cell, new RegExp("gc-pband[^']*' data-day='2026-12-30' data-part='" + p + "'"));
  /* vazias comprimidas; manhã aberta com a tarefa; sem período não some */
  assert.match(cell, /gc-pband empty' data-day='2026-12-30' data-part='madrugada'/);
  assert.match(cell, /gc-pband empty' data-day='2026-12-30' data-part='noite'/);
  assert.match(cell, /data-part='manha'><span class='gc-plab'>Manhã<\/span><div class='gc-chip mc/);
  assert.match(cell, /data-part='sem'><span class='gc-plab'>Sem horário<\/span>/);
  assert.doesNotMatch(cell, /gc-pdrop/); /* dia agrupado já é o alvo */
  /* dia vizinho sem período continua como hoje */
  const other = el.innerHTML.split("data-a='cday' data-k='2026-12-29'")[1].split("data-a='cday' data-k='2026-12-30'")[0];
  assert.doesNotMatch(other, /gc-pband(?! dropband)/);
});

test("cache-busting dos arquivos alterados", () => {
  assert.match(index, /css\/calendario-gcal\.css\?v=10/);
  assert.match(index, /js\/calendario-gcal\.js\?v=10/);
  assert.match(index, /js\/semana-historico\.js\?v=19/);
  assert.match(index, /js\/dia-blocos\.js\?v=3/);
});

console.log("\n" + passed + " testes passaram.");
