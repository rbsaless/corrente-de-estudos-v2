/* Testes da edição de estudo — rode com: node tests/sessao-edicao.test.js
   Carrega painel-render + semana-historico + registro-foco num sandbox com
   DOM mínimo e stubs de lazer/revisão; dados sintéticos, nada pessoal.
   Cobre: captura na edição, troca de matéria, início/duração/término
   ligados, meia-noite, duração inválida e descrição na linha do tempo. */
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const vm = require("node:vm");

let passed = 0;
function test(name, fn) { fn(); passed++; console.log("ok - " + name); }

const els = {};
function el(sel) {
  if (!els[sel]) els[sel] = {
    innerHTML: "", value: "", open: false, style: { setProperty() {} },
    dataset: {}, classList: { add() {}, remove() {}, toggle() {} },
    addEventListener() {}, showModal() { this.open = true; },
    close() { this.open = false; }, focus() {},
    querySelector: () => null, querySelectorAll: () => [],
    appendChild() {}, insertAdjacentHTML() {}, remove() {},
  };
  return els[sel];
}
const p2 = (n) => String(n).padStart(2, "0");
const fmt = (d) => d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate());
const calls = { refund: [], gain: [], rev: [] };
const ctx = {
  console, setTimeout: () => 0, setInterval: () => 0,
  localStorage: { getItem: () => null, setItem() {} },
  document: { addEventListener() {}, querySelectorAll: () => [], createElement: () => el("x"), head: el("head"), body: el("body") },
  addEventListener() {}, location: { hash: "" }, navigator: {},
  S: { subjects: [], log: [], rev: [] },
  calSel: "2026-12-01", COLORS: [],
  $: el,
  esc: (x) => String(x).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])),
  hh: (m) => m + "min", fmt, p2,
  parse: (k) => new Date(k + "T12:00:00"),
  now: () => new Date(),
  addD: (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; },
  hm: (d) => p2(d.getHours()) + ":" + p2(d.getMinutes()),
  iso: (d) => fmt(d) + "T" + p2(d.getHours()) + ":" + p2(d.getMinutes()) + ":" + p2(d.getSeconds()),
  bd: (d) => d, br: (d) => d, pl: (n) => (n === 1 ? "" : "s"),
  toast() {}, save() {}, render() {}, confirm: () => true,
  impOf: (s) => (s.imp != null ? s.imp : 2),
  allTot: () => 60, plTot: () => 60, stkMin: () => 30,
  xbCalc: () => 0,
  SS: (s) => (s.sessions || []).map((q) => ({ a: new Date(q[0]), b: new Date(q[1]), s, q })),
  lzRefundSess: (s, q) => { calls.refund.push(s.id); return { bonus: false, lz: 5 }; },
  lzGain: (s, m) => { calls.gain.push([s.id, m]); return "z1"; },
  lzGainD: (s, m) => { calls.gain.push([s.id, m]); return "z1"; },
  lzCfg: () => ({ led: [] }), lzBonus() {},
  schedRev: (s, x, k) => calls.rev.push([s.id, x.id, x.name, k]),
};
ctx.window = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of ["painel-render.js", "semana-historico.js", "registro-foco.js"])
  vm.runInContext(fs.readFileSync(__dirname + "/../js/" + f, "utf8"), ctx);
vm.runInContext(
  ";globalThis.__x={sessEdit,seDurEnd,seEndTime,seForm,dayStudy,tlWhat,plOf,get sePend(){return sePend}};",
  ctx,
);
const { sessEdit, seDurEnd, seEndTime, seForm, dayStudy, tlWhat, plOf } = ctx.__x;

/* bloco padrão: Cálculo, 2026-12-01 10:00–11:00 (60 min) */
function fresh(logExtra) {
  calls.refund.length = 0; calls.gain.length = 0; calls.rev.length = 0;
  const q = ["2026-12-01T10:00:00", "2026-12-01T11:00:00"];
  const s1 = { id: "s1", name: "Cálculo", color: "#f00", imp: 2, days: { "2026-12-01": 60 }, du: {}, sessions: [q], topics: [] };
  const s2 = { id: "s2", name: "Física", color: "#0f0", imp: 2, days: {}, du: {}, sessions: [], topics: [] };
  const s3 = { id: "s3", name: "Fora do plano", color: "#00f", imp: 0, days: {}, du: {}, sessions: [], topics: [] };
  const log = { id: "l1", sid: "s1", d: "2026-12-01", h: 10, m: 60, w: "Limites", f: 4, ...(logExtra || {}) };
  ctx.S = { subjects: [s1, s2, s3], log: [log], rev: [] };
  return { s1, s2, s3, q, log };
}
const base = { date: "2026-12-01", time: "10:00", dur: 60 };

test("término -> duração e duração -> término (conta ligada)", () => {
  assert.strictEqual(seDurEnd("10:00", "10:10"), 10);
  assert.strictEqual(seDurEnd("10:00", "10:30"), 30);
  assert.strictEqual(seEndTime("10:00", 10), "10:10");
  assert.strictEqual(seEndTime("10:00", 30), "10:30");
});

test("mudar o início mantém a duração e move o término", () => {
  assert.strictEqual(seEndTime("11:00", 60), "12:00");
  const { s1, q } = fresh();
  const r = sessEdit(s1, q, { ...base, time: "11:00" });
  assert.ok(!r.err);
  assert.strictEqual(q[0], "2026-12-01T11:00:00");
  assert.strictEqual(q[1], "2026-12-01T12:00:00");
  assert.strictEqual(s1.days["2026-12-01"], 60);
});

test("meia-noite: término menor que o início é dia seguinte", () => {
  assert.strictEqual(seDurEnd("23:30", "00:30"), 60);
  assert.strictEqual(seEndTime("23:30", 60), "00:30");
  const { s1, q } = fresh();
  const r = sessEdit(s1, q, { date: "2026-12-01", time: "23:30", dur: seDurEnd("23:30", "00:30") });
  assert.ok(!r.err);
  assert.strictEqual(q[1], "2026-12-02T00:30:00");
  assert.strictEqual(s1.days["2026-12-01"], 30);
  assert.strictEqual(s1.days["2026-12-02"], 30);
});

test("duração zero/inválida não salva nada", () => {
  assert.strictEqual(seDurEnd("10:00", "10:00"), 0);
  assert.strictEqual(seDurEnd("10:00", ""), 0);
  assert.strictEqual(seEndTime("10:00", 0), "");
  const { s1, q, log } = fresh();
  for (const dur of [0, -5, 1441, "x"]) {
    const r = sessEdit(s1, q, { ...base, dur });
    assert.ok(r.err, "dur=" + dur);
  }
  assert.deepStrictEqual(q, ["2026-12-01T10:00:00", "2026-12-01T11:00:00"]);
  assert.strictEqual(s1.days["2026-12-01"], 60);
  assert.strictEqual(log.m, 60);
});

test("preencher captura em estudo antigo grava e agenda revisão", () => {
  const { s1, q, log } = fresh();
  const r = sessEdit(s1, q, {
    ...base,
    log: { w: "Limites", f: 5, comp: 3, cans: 2, dif: 3, rev: 1 },
  });
  assert.ok(!r.err && r.revNew);
  assert.deepStrictEqual([log.f, log.comp, log.cans, log.dif, log.rev], [5, 3, 2, 3, 1]);
  assert.deepStrictEqual(calls.rev, [["s1", "l1", "Limites", "2026-12-01"]]);
});

test("desmarcar limpa os campos; Sim->Não não agenda nem apaga revisão", () => {
  const { s1, q, log } = fresh({ comp: 3, cans: 2, dif: 3, rev: 1 });
  const r = sessEdit(s1, q, {
    ...base,
    log: { w: "Limites", f: 0, comp: 0, cans: 0, dif: 0, rev: null },
  });
  assert.ok(!r.err && !r.revNew);
  for (const c of ["comp", "cans", "dif", "rev"]) assert.ok(!(c in log), c);
  assert.strictEqual(log.f, 0);
  assert.strictEqual(calls.rev.length, 0);
});

test("revisão já Sim não duplica ao salvar de novo", () => {
  const { s1, q } = fresh({ rev: 1 });
  const r = sessEdit(s1, q, { ...base, log: { w: "Limites", f: 4, rev: 1 } });
  assert.ok(!r.err && !r.revNew);
  assert.strictEqual(calls.rev.length, 0);
});

test("valor de captura fora da escala é limpo, sem lixo", () => {
  const { s1, q, log } = fresh({ comp: 3 });
  sessEdit(s1, q, { ...base, log: { w: "Limites", f: 9, comp: 99, cans: -1, dif: "x", rev: 7 } });
  assert.strictEqual(log.f, 0);
  for (const c of ["comp", "cans", "dif", "rev"]) assert.ok(!(c in log), c);
});

test("trocar a matéria move bloco, minutos e anotação", () => {
  const { s1, s2, q, log } = fresh();
  const r = sessEdit(s1, q, { ...base, sid: "s2", log: { w: "Limites", f: 4 } });
  assert.ok(!r.err);
  assert.strictEqual(s1.sessions.length, 0);
  assert.deepStrictEqual(s2.sessions, [q]);
  assert.ok(!("2026-12-01" in s1.days));
  assert.strictEqual(s2.days["2026-12-01"], 60);
  assert.strictEqual(log.sid, "s2");
  assert.deepStrictEqual(calls.refund, ["s1"]);
  assert.deepStrictEqual(calls.gain, [["s2", 60]]);
});

test("trocar para matéria fora do plano marca não planejada", () => {
  const { s1, s3, q, log } = fresh();
  log.xb = 1;
  const r = sessEdit(s1, q, { ...base, sid: "s3", log: { w: "Limites", f: 4 } });
  assert.ok(!r.err);
  assert.strictEqual(q[2], 1);
  assert.strictEqual(s3.days["2026-12-01"], 60);
  assert.strictEqual(s3.du["2026-12-01"], 60);
  assert.strictEqual(log.u, 1);
  assert.ok(!("xb" in log));
  assert.strictEqual(calls.gain.length, 0);
});

test("mudar o término recalcula a duração salva", () => {
  const { s1, q, log } = fresh();
  const dur = seDurEnd("10:00", "11:30");
  const r = sessEdit(s1, q, { ...base, dur, log: { w: "Limites", f: 4 } });
  assert.ok(!r.err);
  assert.strictEqual(q[1], "2026-12-01T11:30:00");
  assert.strictEqual(s1.days["2026-12-01"], 90);
  assert.strictEqual(log.m, 90);
});

test("janela de edição traz matéria, término e botões de captura marcados", () => {
  const { q } = fresh({ comp: 3, cans: 2, dif: 1, rev: 1 });
  seForm({ dataset: { sid: "s1", ma: String(+new Date(q[0])), mb: String(+new Date(q[1])) } });
  const html = els["#sBody"].innerHTML;
  for (const t of ["Matéria", "Física", "Término", "id='se-e'", "value='11:00'",
    "Concentração", "Compreensão", "Cansaço ao terminar", "Dificuldade do conteúdo",
    "Preciso revisar isso?", 'data-seq="f:4"', 'data-seq="comp:3"',
    'data-seq="cans:2"', 'data-seq="dif:1"', 'data-seq="rev:1"'])
    assert.ok(html.includes(t), "faltou: " + t);
  assert.ok(/data-seq="comp:3" aria-pressed="true" class="on"/.test(html));
  assert.deepStrictEqual(
    [ctx.__x.sePend.f, ctx.__x.sePend.comp, ctx.__x.sePend.rev], [4, 3, 1]);
});

test("linha do tempo mostra a descrição do bloco", () => {
  fresh();
  ctx.calSel = "2026-12-01";
  const html = dayStudy();
  assert.ok(html.includes("Linha do tempo"));
  assert.ok(html.includes("class='dsw'>· Limites</span>"), html);
  assert.ok(html.includes("title='Limites'"));
});

test("linha do tempo sem descrição fica como antes", () => {
  const { log } = fresh();
  log.w = "";
  ctx.calSel = "2026-12-01";
  const html = dayStudy();
  assert.ok(html.includes("Linha do tempo"));
  assert.ok(!html.includes("dsw"), html);
  assert.strictEqual(tlWhat({ s: { id: "s1" }, oa: new Date(2026, 11, 1, 10), ob: new Date(2026, 11, 1, 11) }), "");
});

test("linha do tempo: mudar no plano / fora do plano dos dois lados", () => {
  const { s1, q, log } = fresh();
  let r = sessEdit(s1, q, { ...base, unp: true });
  assert.ok(!r.err);
  assert.strictEqual(q[2], 1);
  assert.strictEqual(s1.du["2026-12-01"], 60);
  assert.strictEqual(plOf(s1, "2026-12-01"), 0);
  assert.strictEqual(log.u, 1);
  r = sessEdit(s1, q, { ...base, unp: false });
  assert.ok(!r.err);
  assert.strictEqual(q[2], 0);
  assert.strictEqual(plOf(s1, "2026-12-01"), 60);
  assert.strictEqual(log.u, undefined);
});

test("no plano mesmo com importância zero conta (dp)", () => {
  const { s3 } = fresh();
  const q = ["2026-12-01T10:00:00", "2026-12-01T11:00:00", 1];
  s3.days["2026-12-01"] = 60; s3.du["2026-12-01"] = 60; s3.sessions = [q];
  assert.strictEqual(plOf(s3, "2026-12-01"), 0);
  const r = sessEdit(s3, q, { ...base, unp: false });
  assert.ok(!r.err);
  assert.strictEqual(s3.dp["2026-12-01"], 60);
  assert.strictEqual(plOf(s3, "2026-12-01"), 60);
  const r2 = sessEdit(s3, q, { ...base, unp: true });
  assert.ok(!r2.err);
  assert.strictEqual(plOf(s3, "2026-12-01"), 0);
});

console.log("\n" + passed + " testes passaram.");
