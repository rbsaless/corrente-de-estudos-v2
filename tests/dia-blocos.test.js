/* Testes do dia em blocos (branch teste/dia-em-blocos).
   Rode com: node tests/dia-blocos.test.js
   Dados sintéticos, nenhum dado pessoal. */
"use strict";
const assert = require("node:assert");
const B = require("../js/dia-blocos.js");
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log("ok - " + name); };

test("ordem de exibição: sem, manhã, tarde, noite, madrugada", () => {
  assert.deepStrictEqual(B.IDS, ["sem", "manha", "tarde", "noite", "madrugada"]);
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
  assert.deepStrictEqual(x, { id: "a", name: "T", date: "2026-12-29", time: "09:00", dur: 90, done: false, part: "madrugada" });
  assert.strictEqual(B.partOfTask(x), "madrugada");
});
test("arrastar de outro dia muda data+período, preserva horário", () => {
  const x = { id: "b", date: "2026-12-30", time: "15:30" };
  B.moveToPart(x, "2026-12-29", "manha");
  assert.strictEqual(x.date, "2026-12-29");
  assert.strictEqual(x.part, "manha");
  assert.strictEqual(x.time, "15:30");
});
test("mover para o mesmo bloco é no-op; bloco inválido não mexe", () => {
  const x = { date: "2026-12-29", part: "tarde" };
  assert.strictEqual(B.moveToPart(x, "2026-12-29", "tarde"), false);
  assert.strictEqual(B.moveToPart(x, "2026-12-29", "xx"), false);
  assert.deepStrictEqual(x, { date: "2026-12-29", part: "tarde" });
});
console.log(passed + " testes passaram");
