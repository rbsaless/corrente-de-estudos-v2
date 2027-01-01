/* Testes: visão Histórico do Resumo (todos os tempos).
   Rode: node tests/resumo-historico.test.js — dados sintéticos. */
"use strict";
const assert = require("node:assert");
const RH = require("../js/resumo-historico.js");
let passed = 0;
const test = (n, f) => { f(); passed++; console.log("ok - " + n); };

/* 2024-01-01 é segunda; semana seg-dom 01..07/01/2024 */
const subjects = [
  { name: "Programação", color: "#f0f", arch: false, days: {
    "2024-01-01": 60, "2024-01-02": 60, "2024-01-03": 60, "2025-03-10": 120 } },
  { name: "Coreano", color: "#fa0", arch: true, days: {
    "2024-01-02": 30, "2024-02-05": 90 } },
  { name: "Um minuto", color: "#0f0", arch: true, days: { "2025-03-11": 1 } },
  { name: "Sem tempo", color: "#00f", arch: false, days: { "2025-03-11": 0 } },
];
const log = [
  { d: "2024-01-01", f: 4 }, { d: "2025-01-06", f: 2 }, /* janeiro, segundas */
  { d: "2024-02-05", f: 5 },                            /* fevereiro, segunda */
  { d: "2025-03-10", f: 3 },                            /* março, segunda */
  { d: "2025-03-11", f: 0 }, { d: "lixo", f: 5 },      /* inválidos fora */
];
const d = RH.compute(subjects, log, "2025-03-11");

test("classificação completa: arquivada e 1 minuto entram, sem tempo fora", () => {
  assert.deepStrictEqual(d.ranking.map((r) => r.s.name),
    ["Programação", "Coreano", "Um minuto"]);
  assert.strictEqual(d.ranking[0].m, 300);
  assert.strictEqual(d.ranking[1].m, 120);
  assert.strictEqual(d.ranking[2].m, 1);
});

test("total, dias com estudo, média e maior sequência", () => {
  assert.strictEqual(d.total, 421);
  assert.strictEqual(d.activeDays, 6); /* 01,02,03 jan/24, 05 fev/24, 10,11 mar/25 */
  assert.ok(Math.abs(d.avgPerActiveDay - 421 / 6) < 0.01);
  assert.strictEqual(d.bestStreak, 3); /* 01-03/01/2024 */
});

test("primeiro e último registro e há quantos dias", () => {
  assert.strictEqual(d.first, "2024-01-01");
  assert.strictEqual(d.last, "2025-03-11");
  assert.strictEqual(d.daysSinceFirst, 435);
});

test("evolução ano a ano com meses do mapa de calor", () => {
  assert.deepStrictEqual(d.years.map((y) => [y.y, y.m]), [[2024, 300], [2025, 121]]);
  assert.strictEqual(d.years[0].months[0], 210); /* jan/2024 */
  assert.strictEqual(d.years[0].months[1], 90);  /* fev/2024 */
  assert.strictEqual(d.years[1].months[2], 121); /* mar/2025 */
});

test("recordes: dia, semana seg-dom, mês e ano", () => {
  assert.deepStrictEqual(d.records.day, { id: "2025-03-10", m: 120 });
  assert.deepStrictEqual(d.records.week, { id: "2024-01-01", m: 210 });
  assert.deepStrictEqual(d.records.month, { id: "2024-01", m: 210 });
  assert.deepStrictEqual(d.records.year, { id: "2024", m: 300 });
  assert.strictEqual(RH.mondayOf("2024-01-07"), "2024-01-01"); /* domingo */
});

test("foco médio mensal e semanal, com tempo ao lado e sem inventar", () => {
  assert.strictEqual(d.focusMonth[0].n, 2);            /* janeiro */
  assert.strictEqual(d.focusMonth[0].avg, 3);          /* (4+2)/2 */
  assert.strictEqual(d.focusMonth[0].min, 210);        /* tempo de janeiro */
  assert.strictEqual(d.focusMonth[3].n, 0);            /* abril sem registro */
  assert.strictEqual(d.focusMonth[3].avg, null);
  assert.strictEqual(d.focusWeekday[0].n, 4);          /* segundas */
  assert.strictEqual(d.focusWeekday[0].avg, 3.5);      /* (4+2+5+3)/4 */
  assert.strictEqual(d.focusWeekday[6].n, 0);          /* domingo */
});

test("sem dados não quebra nem inventa", () => {
  const e = RH.compute([], [], "2025-01-01");
  assert.strictEqual(e.total, 0);
  assert.strictEqual(e.first, null);
  assert.deepStrictEqual(e.ranking, []);
  assert.strictEqual(e.records.day, null);
});

console.log(passed + " testes OK");
