/* Testes da captura de fim de sessão — rode com: node tests/sessao-captura.test.js
   Carrega js/registro-foco.js num sandbox com DOM mínimo; dados sintéticos. */
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const vm = require("node:vm");

let passed = 0;
function test(name, fn) { fn(); passed++; console.log("ok - " + name); }

const listeners = [];
const els = {};
function el(sel) {
  if (!els[sel]) els[sel] = {
    innerHTML: "", value: "", open: false, style: {},
    addEventListener: (ev, fn) => listeners.push([sel, ev, fn]),
    showModal() { this.open = true; }, close() { this.open = false; },
    focus() {}, querySelector: () => null, setProperty() {},
  };
  return els[sel];
}
const revCalls = [];
const ctx = {
  console, setTimeout: () => 0,
  S: { subjects: [{ id: "s1", name: "Cálculo", topics: [{ id: "t1", name: "Limites", done: false }] }], log: [] },
  $: el,
  document: { addEventListener() {}, querySelectorAll: () => [] },
  esc: (x) => String(x).replace(/</g, "&lt;"),
  hh: (m) => m + "min", fmt: () => "2027-01-01", bd: (d) => d, p2: (n) => String(n).padStart(2, "0"),
  save() {}, render() {}, toast() {}, xbCalc: () => 0, lzBonus() {},
  schedRev: (s, x, k) => revCalls.push([s.id, x.id, x.name, k]),
};
vm.createContext(ctx);
const code = fs.readFileSync(__dirname + "/../js/registro-foco.js", "utf8");
vm.runInContext(code + "\n;globalThis.__x={addLog,lgLine,askSession,sessExtra,get sPend(){return sPend}};", ctx);
const { addLog, lgLine, askSession, sessExtra } = ctx.__x;
const s = ctx.S.subjects[0];

test("grava compreensão, cansaço, dificuldade e revisão no registro da sessão", () => {
  const e = addLog(s, "2027-01-01", 50, "10", "Limites", 4, { comp: 3, cans: 2, dif: 3, rev: 1 });
  assert.deepStrictEqual([e.f, e.comp, e.cans, e.dif, e.rev], [4, 3, 2, 3, 1]);
});

test("só os campos novos, sem texto nem concentração, também grava", () => {
  const e = addLog(s, "2027-01-01", 30, "11", "", 0, { comp: 5 });
  assert.ok(e && e.comp === 5 && !("cans" in e) && !("rev" in e));
});

test("valores fora da escala são ignorados, sem lixo no registro", () => {
  assert.deepStrictEqual({ ...sessExtra({ comp: 9, cans: 0, dif: "x", rev: 2 }) }, {});
  assert.strictEqual(addLog(s, "2027-01-01", 30, "11", "", 0, { comp: 99 }), undefined);
  assert.strictEqual(addLog(s, "2027-01-01", 30, "11", "", 0), undefined);
});

test("sessão antiga sem os campos continua exibindo igual", () => {
  const old = { d: "2026-12-01", h: 10, m: 60, w: "Funções", f: 5 };
  assert.ok(lgLine(old).includes("concentração 5/5"));
  assert.ok(!/compreensão|cansaço|dificuldade|revisar/.test(lgLine(old)));
});

test("histórico mostra os novos dados quando existem", () => {
  const line = lgLine({ d: "2027-01-01", h: 10, m: 50, w: "Limites", f: 4, comp: 3, cans: 3, dif: 2, rev: 1 });
  assert.ok(line.includes("compreensão 3/5") && line.includes("cansaço: esgotado"));
  assert.ok(line.includes("dificuldade: no ponto") && line.includes("revisar"));
});

test("janela de fim de sessão traz os quatro campos, opcionais, um toque cada", () => {
  askSession(s, new Date(2027, 0, 1, 10), 50, "t1", "", false);
  const html = els["#sBody"].innerHTML;
  for (const t of ["Concentração", "Compreensão", "Cansaço ao terminar", "Dificuldade do conteúdo", "Preciso revisar isso?", "Tudo opcional", "Pular"])
    assert.ok(html.includes(t), "faltou: " + t);
  for (const a of ['data-sq="comp:5"', 'data-sq="cans:3"', 'data-sq="dif:3"', 'data-sq="rev:1"', 'data-sq="rev:0"'])
    assert.ok(html.includes(a), "faltou botão: " + a);
});

const click = listeners.filter(([sel, ev]) => sel === "#sdlg" && ev === "click").map((x) => x[2]);
function fire(dataset) {
  const target = { closest: (sel) => {
    if (sel === "[data-sf]" && dataset.sf) return { dataset: { sf: dataset.sf } };
    if (sel === "[data-sq]" && dataset.sq) return { dataset: { sq: dataset.sq } };
    if (sel === "[data-sd]" && dataset.sd) return { dataset: { sd: dataset.sd } };
    return null;
  } };
  click.forEach((fn) => fn({ target, currentTarget: els["#sdlg"] }));
}

test("salvar com revisão marcada grava e agenda as revisões da tarefa", () => {
  ctx.S.log.length = 0; revCalls.length = 0;
  askSession(s, new Date(2027, 0, 1, 10), 50, "t1", "", false);
  el("#sess-w").value = "Limites";
  el("#sess-c").value = "0";
  fire({ sq: "comp:2" }); fire({ sq: "cans:3" }); fire({ sq: "dif:3" }); fire({ sq: "rev:1" });
  fire({ sd: "save" });
  assert.strictEqual(ctx.S.log.length, 1);
  const e = ctx.S.log[0];
  assert.deepStrictEqual([e.comp, e.cans, e.dif, e.rev], [2, 3, 3, 1]);
  assert.deepStrictEqual(revCalls, [["s1", "t1", "Limites", "2027-01-01"]]);
});

test("pular não grava nada nem agenda revisão", () => {
  ctx.S.log.length = 0; revCalls.length = 0;
  askSession(s, new Date(2027, 0, 1, 10), 50, "t1", "", false);
  el("#sess-w").value = "Limites";
  fire({ sq: "rev:1" });
  fire({ sd: "skip" });
  assert.strictEqual(ctx.S.log.length, 0);
  assert.strictEqual(revCalls.length, 0);
});

test("tocar de novo no mesmo botão desmarca (volta a não respondido)", () => {
  askSession(s, new Date(2027, 0, 1, 10), 50, "", "", false);
  fire({ sq: "comp:4" }); assert.strictEqual(ctx.__x.sPend.comp, 4);
  fire({ sq: "comp:4" }); assert.strictEqual(ctx.__x.sPend.comp, 0);
  fire({ sq: "rev:0" }); assert.strictEqual(ctx.__x.sPend.rev, 0);
  fire({ sq: "rev:0" }); assert.strictEqual(ctx.__x.sPend.rev, null);
});

console.log("\n" + passed + " testes passaram.");
