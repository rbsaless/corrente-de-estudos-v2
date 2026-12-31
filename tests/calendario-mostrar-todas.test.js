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
    S: { subjects: opts.subjects || [subj] },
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
  sandbox.window = sandbox;
  sandbox.window.innerWidth = 1400;
  sandbox.window.scrollY = 0;
  sandbox.window.addEventListener = () => {};
  vm.runInNewContext(src, sandbox);
  sandbox.window.renderCal();
  const clickToggle = (a) => {
    const btn = { dataset: { a: a || "gcall" } };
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

test("sem data: desligado só com data, ligado somente sem data", () => {
  const subj = { id: "s1", name: "Programação", color: "#6C5CE7", days: {} };
  const items = [
    { s: subj, x: { id: "a", name: "Com data", date: "2026-12-30", time: "", done: false } },
    { s: subj, x: { id: "b", name: "Sem data um", date: "", time: "", done: false } },
    { s: subj, x: { id: "c", name: "Sem data dois", done: false } },
    { s: subj, x: { id: "d", name: "Sem data feita", date: "", done: true, doneAt: "2026-12-29" } },
    { s: subj, x: { id: "e", name: "Com data feita", date: "2026-12-28", done: true, doneAt: "2026-12-28" } },
  ];
  const off = mount({}, { items });
  assert.match(off.el.innerHTML, /data-a='gcnodate' aria-pressed='false'/);
  assert.match(off.el.innerHTML, /Somente tarefas sem data \(2\)/);
  assert.doesNotMatch(off.el.innerHTML, /Sem data um/);
  assert.doesNotMatch(off.el.innerHTML, /Sem data feita/);
  assert.match(off.el.innerHTML, /Com data/);
  assert.match(off.el.innerHTML, /Com data feita/);
  const on = mount({ "corrente-gc-nodate": "1" }, { items });
  assert.match(on.el.innerHTML, /data-a='gcnodate' aria-pressed='true'/);
  assert.match(on.el.innerHTML, /Sem data \(2\)/);
  assert.match(on.el.innerHTML, /Sem data um/);
  assert.match(on.el.innerHTML, /Sem data dois/);
  assert.match(on.el.innerHTML, /Sem data feita/);
  /* ligado é SOMENTE sem data na lista: nada com data, nem concluída
     (na grade do mês a tarefa com data continua no dia dela) */
  const tl = on.el.innerHTML.split("class='gc-tl'")[1];
  assert.doesNotMatch(tl, /Com data/);
  assert.doesNotMatch(tl, /Anteriores/);
  /* clicável/concluível igual às outras: mesma linha e caixinha */
  assert.match(on.el.innerHTML, /gc-tr wk-tc' data-sid='s1' data-tid='b'/);
  assert.match(on.el.innerHTML, /data-a='ctog' data-id='s1' data-tid='b'/);
  /* clicar alterna e guarda fora do estado sincronizado */
  on.clickToggle("gcnodate");
  assert.strictEqual(on.store["corrente-gc-nodate"], "0");
  assert.doesNotMatch(on.el.innerHTML, /Sem data um/);
  assert.doesNotMatch(src, /gcnodate[\s\S]{0,200}save\(\)/);
});

test("somente sem data sem nenhuma: mensagem clara, sem vazar com data", () => {
  const subj = { id: "s1", name: "Programação", color: "#111", days: {} };
  const items = [
    { s: subj, x: { id: "a", name: "Com data", date: "2026-12-30", done: false } },
  ];
  const { el } = mount({ "corrente-gc-nodate": "1" }, { items });
  assert.match(el.innerHTML, /Nenhuma tarefa sem data pendente/);
  assert.doesNotMatch(el.innerHTML.split("class='gc-tl'")[1], /Com data/);
});

test("sem data respeita o filtro de matéria", () => {
  const s1 = { id: "s1", name: "Programação", color: "#111", days: {} };
  const s2 = { id: "s2", name: "Korean", color: "#222", days: {} };
  const items = [
    { s: s1, x: { id: "a", name: "Sem data prog", date: "", done: false } },
    { s: s2, x: { id: "b", name: "Sem data korean", date: "", done: false } },
  ];
  const { el } = mount({ "corrente-gc-nodate": "1" }, { items, subjects: [s1, s2] });
  assert.match(el.innerHTML, /Sem data \(2\)/);
  /* troca o filtro como a tela faz: change no select */
  assert.ok(src.includes('TF === "all" || o.s.id === TF'));
  assert.ok(src.includes("nod = open.filter((o) => !o.x.date)"));
});

test("nenhuma faixa de período no mensal (funcionalidade rejeitada fora)", () => {
  const { el } = mount({});
  assert.doesNotMatch(el.innerHTML, /gc-pband|gc-pdrop/);
  assert.doesNotMatch(src, /partOrd|gc-pband|gc-pdrop|hasChosenPart|groupDay/);
  assert.doesNotMatch(css, /gc-pband|gc-pdrop/);
});

test("cache-busting dos arquivos alterados", () => {
  assert.match(index, /css\/calendario-gcal\.css\?v=11/);
  assert.match(index, /js\/calendario-gcal\.js\?v=11/);
});

console.log("\n" + passed + " testes passaram.");
