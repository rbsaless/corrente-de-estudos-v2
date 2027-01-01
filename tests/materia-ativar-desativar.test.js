/* Testes: ordenação do Planejado × realizado (maior tempo estudado primeiro)
   e ausência da lista de chips de matérias no Plano semanal sugerido.
   Rode: node tests/materia-ativar-desativar.test.js — dados sintéticos. */
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
let passed = 0;
const test = (n, f) => { f(); passed++; console.log("ok - " + n); };

const extras = fs.readFileSync(path.join(__dirname, "../js/resumo-extras.js"), "utf8");
const rel = fs.readFileSync(path.join(__dirname, "../js/relatorios.js"), "utf8");

function mount(subjects) {
  const sandbox = {
    console, window: {},
    S: { subjects, log: [], planSnap: { "2026-12-28": { "2027-01-01": { uf: 90, prog: 60, spi: 30, kor: 30, jap: 30, old: 999 } } } },
    fmt: (d) => (d && d.k === "mon" ? "2026-12-28" : "2027-01-01"),
    monday: () => ({ k: "mon" }),
    parse: (k) => new Date(k + "T12:00:00"),
    keysMin: (keys, s) => keys.reduce((a, k) => a + (s.days[k] || 0), 0),
    plOf: () => 0,
    hh: (m) => Math.round(m) + " min",
    esc: (x) => String(x),
    rdCd: (a, b) => `<div>${a} ${b}</div>`,
    rdS: (x) => x, rdDp: () => "", rdLn: (x) => x, rdBar: (x) => x,
    br: (k) => k, pl: () => "s", DIAS: ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"],
    allDayMap: () => ({}),
  };
  vm.createContext(sandbox);
  vm.runInContext(extras, sandbox);
  return sandbox.window.rxExtras({ keys: ["2027-01-01"], v: "day" });
}
const subj = (id, name, real, arch) => ({ id, name, color: "#123456", days: { "2027-01-01": real }, sessions: [], topics: [], arch: !!arch });

test("ordenação: maior tempo estudado primeiro, empate pela meta e nome", () => {
  const html = mount([
    subj("uf", "UF(Outros)", 0), subj("prog", "Programação", 0),
    subj("spi", "Spiritual", 45), subj("kor", "Korean", 0), subj("jap", "Japanese", 0),
  ]);
  const pos = (n) => html.indexOf(n);
  assert.ok(pos("Spiritual") < pos("UF(Outros)"), "45 min estudados vem antes de meta 1h30 com 0");
  assert.ok(pos("UF(Outros)") < pos("Programação"), "empate 0: meta maior primeiro");
  assert.ok(pos("Japanese") < pos("Korean"), "empate total: nome");
});

test("arquivada com tempo no período aparece no Planejado × realizado", () => {
  const html = mount([subj("spi", "Spiritual", 45), subj("old", "Antiga", 100, true)]);
  assert.ok(html.includes("Antiga"), "lista a arquivada que tem tempo");
  assert.ok(html.includes("(arquivada)"), "rotulada discretamente");
  assert.ok(html.indexOf("Antiga") < html.indexOf("Spiritual"), "ordenação maior tempo primeiro vale para ela");
  assert.ok(html.includes("145 min"), "total soma tudo");
  assert.ok(!html.includes("de desativadas"), "nota antiga removida");
});

test("arquivada sem tempo e ativa sem tempo/meta não aparecem", () => {
  const html = mount([subj("spi", "Spiritual", 45), subj("old", "Antiga", 0, true), subj("zzz", "Zerada", 0)]);
  assert.ok(!html.includes("Antiga"), "arquivada sem tempo fora");
  assert.ok(!html.includes("Zerada"), "ativa sem tempo e sem meta fora");
});

test("mais/menos estudada inclui arquivada com tempo", () => {
  assert.ok(rel.includes("mais/menos estudada: todas com tempo no período, arquivadas incluídas"));
});

test("matéria antiga sem flag é ativa", () => {
  const s = subj("spi", "Spiritual", 45); delete s.arch;
  assert.ok(mount([s]).includes("Spiritual"));
});

test("sem lista de chips de matérias no Plano semanal sugerido", () => {
  assert.ok(!rel.includes("plTogHtml"), "função dos chips removida");
  assert.ok(!rel.includes('data-a="pltog"'), "handler dos chips removido");
  assert.ok(!rel.includes("Matérias: toque para ativar ou desativar"), "texto da lista removido");
});

test("desativada fora da distribuição do plano (planBuild/plSkip já filtram arch)", () => {
  assert.ok(rel.includes("const A = S.subjects.filter((s) => !s.arch);\n  if (!A.length) return null;"));
  assert.ok(rel.includes("const plSkip = (s, x) =>\n  s.arch ||"));
});

test("numeração 1. 2. 3. na ordem exibida", () => {
  const html = mount([subj("spi", "Spiritual", 45), subj("old", "Antiga", 100, true), subj("kor", "Korean", 10)]);
  const p1 = html.indexOf("1.</span>"), p2 = html.indexOf("2.</span>"), p3 = html.indexOf("3.</span>");
  assert.ok(p1 > -1 && p2 > p1 && p3 > p2, "posições numeradas em ordem");
  assert.ok(p1 < html.indexOf("Antiga") && html.indexOf("Antiga") < p2, "1. é a primeira da lista");
  assert.ok(p2 < html.indexOf("Spiritual") && html.indexOf("Spiritual") < p3, "2. é a segunda");
  assert.ok(p3 < html.indexOf("Korean"), "3. é a terceira");
  assert.ok(rel.includes("${i + 1}.</span>"), "lista Matérias do dia também numerada");
});

console.log(passed + " testes OK");
