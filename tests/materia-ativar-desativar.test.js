/* Testes: ordenação do Planejado × realizado (maior tempo estudado primeiro)
   e ativar/desativar matéria no Plano semanal sugerido.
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

test("desativada some do Planejado × realizado, mas histórico conta no total", () => {
  const html = mount([subj("spi", "Spiritual", 45), subj("old", "Antiga", 100, true)]);
  assert.ok(!html.includes("Antiga"), "não lista a desativada");
  assert.ok(html.includes("145 min"), "total inclui o histórico dela");
  assert.ok(html.includes("desativadas"));
});

test("matéria antiga sem flag é ativa", () => {
  const s = subj("spi", "Spiritual", 45); delete s.arch;
  assert.ok(mount([s]).includes("Spiritual"));
});

test("controle no plano semanal: chips com escurecida e handler que alterna arch", () => {
  assert.ok(rel.includes("function plTogHtml()"));
  assert.ok(rel.includes('data-a="pltog"'));
  assert.ok(rel.includes("opacity:.4;filter:grayscale(1)"), "desativada escurecida");
  assert.ok(rel.includes("s.arch = !s.arch"), "alterna o arquivamento existente");
  assert.ok(rel.includes("${plTogHtml()}${bar}"), "controle dentro do Plano semanal sugerido");
  assert.ok(rel.includes("Nenhuma matéria ativa"), "controle continua visível sem matéria ativa");
});

test("desativada fora da distribuição do plano (planBuild/plSkip já filtram arch)", () => {
  assert.ok(rel.includes("const A = S.subjects.filter((s) => !s.arch);\n  if (!A.length) return null;"));
  assert.ok(rel.includes("const plSkip = (s, x) =>\n  s.arch ||"));
});

console.log(passed + " testes OK");
