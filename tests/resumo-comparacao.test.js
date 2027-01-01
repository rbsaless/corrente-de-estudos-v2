/* Testes: comparação de mesmo período do Resumo.
   Rode: node tests/resumo-comparacao.test.js — dados sintéticos. */
"use strict";
const assert = require("node:assert");
const RC = require("../js/resumo-comparacao.js");
let passed = 0;
const test = (n, f) => { f(); passed++; console.log("ok - " + n); };

/* histórico sintético: jan 2024, 2025, 2026 e começo de 2027 */
const map = {
  "2024-01-01": 60, "2024-01-02": 60, "2024-01-03": 0, "2024-01-05": 120,
  "2025-01-01": 30, "2025-01-02": 90, "2025-01-04": 60,
  "2026-01-01": 100, "2026-01-02": 100, "2026-01-03": 100, "2026-01-06": 50,
  "2027-01-01": 45,
};

test("1 a 7 de janeiro parcial compara mesmo trecho", () => {
  const c = RC.compare(map, 2027, RC.jan7Keys("2027-01-01"));
  assert.strictEqual(c.cur.min, 45);
  assert.strictEqual(c.prev.min, 100); /* 01/01/2026 */
  assert.strictEqual(c.avg.n, 3); /* 2024, 2025, 2026 */
  assert.ok(Math.abs(c.avg.min - (60 + 30 + 100) / 3) < 0.01);
  assert.strictEqual(c.vsPrev.falta, 55);
  assert.strictEqual(c.cur.active, 1);
});

test("1 a 7 de janeiro cheio", () => {
  const c = RC.compare(map, 2026, RC.jan7Keys("2026-01-20"));
  assert.strictEqual(c.cur.min, 350);
  assert.strictEqual(c.prev.min, 180); /* 2025: 30+90+60 */
  assert.strictEqual(c.avg.n, 2);
});

test("primeira segunda-feira e semana seg-dom são conceito distinto de 1-7 jan", () => {
  /* 2027: 1º jan é sexta; primeira semana completa seg-dom começa 04/01 */
  assert.strictEqual(RC.firstMonday(2027), "2027-01-04");
  /* 2026: 1º jan quinta; primeira seg-dom começa 05/01 */
  assert.strictEqual(RC.firstMonday(2026), "2026-01-05");
  const w = RC.weekKeys("2027-01-04", 7);
  assert.strictEqual(w.n, 0);
  assert.deepStrictEqual(w.keysForYear(2026).slice(0, 2), ["2026-01-05", "2026-01-06"]);
  assert.deepStrictEqual(RC.jan7Keys("2027-01-20")(2026).slice(0, 2), ["2026-01-01", "2026-01-02"]);
});

test("semana parcial mantém dias decorridos", () => {
  const w = RC.weekKeys("2027-01-04", 3); /* seg a qua */
  assert.strictEqual(w.keysForYear(2027).length, 3);
  assert.strictEqual(w.keysForYear(2026)[2], "2026-01-07");
});

test("mês parcial até o mesmo dia", () => {
  const m = { "2025-03-01": 10, "2025-03-15": 20, "2025-03-31": 999, "2026-03-01": 40, "2026-03-15": 10 };
  const c = RC.compare(m, 2026, RC.monthKeys("2026-03-15", false));
  assert.strictEqual(c.cur.min, 50);
  assert.strictEqual(c.prev.min, 30); /* sem o dia 31 do ano anterior */
});

test("ano parcial até a mesma data; 29/02 vira 28/02", () => {
  assert.strictEqual(RC.sameDate("2024-02-29", 2023), "2023-02-28");
  const c = RC.compare(map, 2027, RC.yearKeys("2027-01-01", false));
  assert.strictEqual(c.prev.min, 100);
});

test("dia: mesma data, média e falta para empatar", () => {
  const c = RC.compare(map, 2027, RC.dayKeys("2027-01-01"));
  assert.strictEqual(c.vsPrev.min, -55);
  assert.strictEqual(c.vsPrev.pct, -55);
  assert.strictEqual(c.vsPrev.falta, 55);
});

test("ano sem registro antes do trecho não entra na média nem inventa anterior", () => {
  const m = { "2026-06-01": 100, "2027-01-01": 50 };
  const c = RC.compare(m, 2027, RC.jan7Keys("2027-01-01"));
  assert.strictEqual(c.prev, null); /* registro começou depois de jan/2026 */
  assert.strictEqual(c.avg, null);
});

test("zero no ano anterior não divide por zero", () => {
  const m = { "2024-06-01": 10, "2025-01-01": 0, "2026-01-01": 80 };
  const c = RC.compare(m, 2026, RC.dayKeys("2026-01-01"));
  assert.strictEqual(c.prev.min, 0);
  assert.strictEqual(c.vsPrev.pct, null);
  assert.strictEqual(c.vsPrev.falta, 0);
});

test("dias ativos atual vs anterior vs média", () => {
  const c = RC.compare(map, 2026, RC.jan7Keys("2026-01-20"));
  assert.strictEqual(c.cur.active, 4);
  assert.strictEqual(c.prev.active, 3);
  assert.ok(c.avg.active > 0);
});

console.log(passed + " testes OK");
