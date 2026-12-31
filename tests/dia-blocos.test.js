/* Testes do dia em blocos (branch teste/dia-em-blocos).
   Rode com: node tests/dia-blocos.test.js
   Dados sintéticos, nenhum dado pessoal. */
"use strict";
const assert = require("node:assert");
const B = require("../js/dia-blocos.js");
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log("ok - " + name); };

test("ordem de exibição: sem, madrugada, manhã, tarde, noite", () => {
  assert.deepStrictEqual(B.IDS, ["sem", "madrugada", "manha", "tarde", "noite"]);
});
test("faixas por horário", () => {
  assert.strictEqual(B.partOfTime("00:00"), "madrugada");
  assert.strictEqual(B.partOfTime("04:59"), "madrugada");
  assert.strictEqual(B.partOfTime("05:00"), "manha");
  assert.strictEqual(B.partOfTime("11:59"), "manha");
  assert.strictEqual(B.partOfTime("12:00"), "tarde");
  assert.strictEqual(B.partOfTime("17:59"), "tarde");
  assert.strictEqual(B.partOfTime("18:00"), "noite");
  assert.strictEqual(B.partOfTime("23:59"), "noite");
  assert.strictEqual(B.partOfTime(""), null);
  assert.strictEqual(B.partOfTime("25:00"), null);
});
test("tarefa antiga sem campo: horário classifica, sem horário cai em sem", () => {
  assert.strictEqual(B.partOfTask({ date: "2026-12-29", time: "09:00" }), "manha");
  assert.strictEqual(B.partOfTask({ date: "2026-12-29" }), "sem");
  assert.strictEqual(B.partOfTask({ date: "2026-12-29", time: "" }), "sem");
});
test("part explícito vence o horário", () => {
  assert.strictEqual(B.partOfTask({ time: "09:00", part: "noite" }), "noite");
  assert.strictEqual(B.partOfTask({ time: "09:00", part: "sem" }), "sem");
  assert.strictEqual(B.partOfTask({ time: "09:00", part: "lixo" }), "manha");
});
test("arrastar entre blocos muda só o período", () => {
  const x = { id: "a", name: "T", date: "2026-12-29", time: "09:00", dur: 90, done: false };
  assert.strictEqual(B.moveToPart(x, "2026-12-29", "madrugada"), true);
  assert.strictEqual(x.part, "madrugada");
  assert.strictEqual(x.time, "09:00");
  assert.strictEqual(x.dur, 90);
  assert.ok(x.partOrd > 0); /* carimbo da ordem de colocação */
  assert.strictEqual(B.partOfTask(x), "madrugada");
});
test("arrastar de outro dia muda data+período, preserva horário", () => {
  const x = { id: "b", date: "2026-12-30", time: "15:30" };
  B.moveToPart(x, "2026-12-29", "manha");
  assert.strictEqual(x.date, "2026-12-29");
  assert.strictEqual(x.part, "manha");
  assert.strictEqual(x.time, "15:30");
});
test("soltar de novo no mesmo período manda p/ o fim da pilha; inválido não mexe", () => {
  const x = { date: "2026-12-29", part: "tarde", partOrd: 1 };
  assert.strictEqual(B.moveToPart(x, "2026-12-29", "tarde"), true);
  assert.ok(x.partOrd > 1);
  const antes = { ...x };
  assert.strictEqual(B.moveToPart(x, "2026-12-29", "xx"), false);
  assert.deepStrictEqual(x, antes);
});
test("empilha em ordem de colocação: nova embaixo da anterior", () => {
  const a = { id: "a", date: "2026-12-31" },
    b = { id: "b", date: "2026-12-31" },
    c = { id: "c", date: "2026-12-31", part: "manha" }; /* antiga, sem carimbo */
  B.moveToPart(a, "2026-12-31", "manha");
  B.moveToPart(b, "2026-12-31", "manha");
  /* entrada fora de ordem não muda a pilha: antiga, a, b */
  const g = B.groupDay([{ x: b }, { x: a }, { x: c }]);
  assert.deepStrictEqual(
    g.bands.find((p) => p.id === "manha").items.map((o) => o.x.id),
    ["c", "a", "b"],
  );
});
test("mensal: dia sem período escolhido não mostra faixas", () => {
  assert.deepStrictEqual(B.DAY_IDS, ["madrugada", "manha", "tarde", "noite"]);
  assert.strictEqual(B.hasChosenPart([{ x: { time: "09:00" } }, { x: {} }]), false);
  assert.strictEqual(B.hasChosenPart([{ x: { part: "sem" } }]), false);
  assert.strictEqual(B.hasChosenPart([]), false);
  assert.strictEqual(B.hasChosenPart([{ x: { part: "tarde" } }]), true);
});
test("mensal: dia com período agrupa nos 4 períodos, vazios sem itens", () => {
  const L = [
    { x: { id: "a", part: "manha" } },
    { x: { id: "b", time: "20:00" } },
    { x: { id: "c" } },
    { x: { id: "d", part: "sem", time: "08:00" } },
  ];
  const g = B.groupDay(L);
  assert.deepStrictEqual(g.bands.map((b) => b.id), B.DAY_IDS);
  assert.deepStrictEqual(g.bands.map((b) => b.items.map((o) => o.x.id)),
    [[], ["a"], [], ["b"]]); /* madrugada/tarde vazias; noite pelo horário */
  assert.deepStrictEqual(g.sem.map((o) => o.x.id), ["c", "d"]);
});
test("soltar numa faixa grava o campo part certo e mantém o dia", () => {
  const x = { id: "a", date: "2026-12-31", time: "", part: "" };
  B.moveToPart(x, "2026-12-31", "noite");
  assert.strictEqual(x.part, "noite");
  assert.strictEqual(x.date, "2026-12-31");
  assert.strictEqual(B.hasChosenPart([{ x }]), true);
});
console.log(passed + " testes passaram");
