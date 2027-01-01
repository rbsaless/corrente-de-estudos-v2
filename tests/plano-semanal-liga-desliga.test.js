/* Testes: ativar/desativar toda a ideia do plano semanal.
   Rode: node tests/plano-semanal-liga-desliga.test.js — dados sintéticos. */
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
let passed = 0;
const test = (n, f) => { f(); passed++; console.log("ok - " + n); };

const rel = fs.readFileSync(path.join(__dirname, "../js/relatorios.js"), "utf8");
const extras = fs.readFileSync(path.join(__dirname, "../js/resumo-extras.js"), "utf8");
const plano = fs.readFileSync(path.join(__dirname, "../js/plano.js"), "utf8");

/* planOn extraído do código real */
function planOnWith(S) {
  const m = rel.match(/const planOn = \(\) => [^;]+;/);
  assert.ok(m, "planOn existe");
  const sb = { S };
  vm.createContext(sb);
  vm.runInContext(m[0] + ";this.f = planOn;", sb);
  return sb.f();
}

test("padrão ativado: sem preferência, planCfg vazio ou on=true", () => {
  assert.strictEqual(planOnWith({}), true);
  assert.strictEqual(planOnWith({ planCfg: {} }), true);
  assert.strictEqual(planOnWith({ planCfg: { on: true } }), true);
  assert.strictEqual(planOnWith({ planCfg: { on: false } }), false);
});

test("preferência persiste em S.planCfg.on (sincronizável) e alterna", () => {
  assert.ok(rel.includes("S.planCfg.on = !planOn()"));
  assert.ok(rel.includes('data-a="plsectog"'));
  assert.ok(rel.includes('"Desativar plano semanal"') && rel.includes('"Ativar plano semanal"'), "botão simples");
  assert.ok(!rel.includes('role="switch"'), "sem interruptor desenhado");
});

test("desativado: planBuild null e nenhum snapshot novo", () => {
  assert.ok(rel.includes("function planBuild(off) {\n  if (!planOn()) return null;"));
  assert.ok(rel.includes("if (!planOn() || !P || P.off !== 0) return false;"));
});

test("desativado: seção mínima escurecida só com botão de ativar", () => {
  const i = rel.indexOf("function planHtml()");
  assert.ok(i > 0);
  const seg = rel.slice(i, rel.indexOf("\n", rel.indexOf("return", i)));
  assert.ok(seg.includes("plSecTogHtml()"), "botão continua no lugar da seção");
  assert.ok(seg.includes("grayscale"), "escurecida");
  assert.ok(!seg.includes("Objetivo de hoje") && !seg.includes("plTogHtml"), "sem conteúdo do plano");
  assert.ok(!seg.includes("pg\""), "sem grade de blocos");
  assert.ok(!seg.includes("Objetivo de hoje"), "sem objetivo do dia do plano");
});

test("ativado: layout original, botão simples no fim da seção", () => {
  assert.ok(rel.includes("Plano semanal sugerido</h2>${seg}"), "cabeçalho como estava");
  assert.ok(rel.includes('data-a="plapply">Adicionar ao calendário</button>${plSecTogHtml()}'), "botão simples ao lado de Adicionar ao calendário");
});

test("controle de matérias do plano some quando desativado", () => {
  assert.ok(plano.includes('typeof planOn === "function" && !planOn() ? "" : plPick()'));
});

/* Planejado × realizado sem meta do plano quando desativado */
function mount(planCfg) {
  const sandbox = {
    console, window: {},
    S: {
      subjects: [{ id: "spi", name: "Spiritual", color: "#123456", days: { "2027-01-01": 45 }, sessions: [], topics: [] }],
      log: [], planCfg,
      planSnap: { "2026-12-28": { "2027-01-01": { spi: 30 } } },
    },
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

test("Planejado × realizado: desativado não usa meta do plano; ativado usa", () => {
  const off = mount({ on: false });
  assert.ok(!off.includes("meta do plano</div>") && !off.includes("do plano cumprido"), "sem meta quando desativado");
  assert.ok(!off.includes("plano semanal está desativado"), "sem relação em outro lugar");
  assert.ok(off.includes("45 min"), "realizado continua");
  const on = mount(undefined);
  assert.ok(on.includes("do plano cumprido"), "ativado mantém a meta (padrão)");
});

test("sem prazo: nada reativa sozinho por semana/ano/virada", () => {
  const writes = rel.match(/S\.planCfg\.on\s*=(?!=)[^;]+;/g) || [];
  assert.deepStrictEqual(writes, ["S.planCfg.on = !planOn();"], "só o botão muda o estado");
  assert.ok(!/planCfg\.on.*(getFullYear|monday|wkKeys)/.test(rel));
});

console.log(passed + " testes OK");
