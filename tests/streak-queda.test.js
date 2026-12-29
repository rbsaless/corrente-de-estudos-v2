/* Testes da regra "streak conta abaixo do mínimo, nível cai" (2026-12-28).
   Rode com: node tests/streak-queda.test.js
   Sem dependências, dados sintéticos, nenhum dado pessoal.
   A decisão pura vem de js/streak-queda.js (mesmo módulo do navegador);
   o fechamento simulado abaixo espelha o dnProcess de
   js/nivel-dificuldade.js + o reconhecimento do dia em js/lazer-loja.js
   (dia em S.stk.dn conta na streak, +3 Elos, não consome congelamento). */
"use strict";
const assert = require("node:assert");
const Q = require("../js/streak-queda.js");

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log("ok - " + name);
}

/* Custo de nível igual ao do app para quem já passou do nível-base:
   XPC_NEW(n) = 2600 + 4*(n-1) (js/metas-provas.js). */
const XPC = (n) => 2600 + 4 * (n - 1);
function lvInfo(xp) {
  let n = 1,
    r = xp;
  while (n < 100 && r >= XPC(n)) {
    r -= XPC(n);
    n++;
  }
  return { n, r };
}

/* Estado sintético mínimo + fechamento de um dia, na mesma ordem do app:
   1) dnProcess decide e registra queda/ajuste; 2) fechamento normal
   paga +3 Elos se o dia contou e só consome congelamento se o dia
   não contou nem foi protegido. */
function makeState(level, xpInLevel) {
  return {
    xp: Q.xpForLevelStart(level, XPC) + xpInLevel,
    dn: {},
    adj: [],
    tok: 1, // um congelamento guardado
    elos: 0,
    counted: new Set(),
  };
}
function closeDay(st, d, o) {
  const cur = lvInfo(st.xp).n;
  const plan = Q.planDay({
    tot: o.tot,
    min: o.min,
    cur,
    prot: !!o.prot,
    already: !!st.dn[d],
    active: o.active !== false,
  });
  if (plan.action === "count-drop") {
    const target = Q.xpForLevelStart(plan.dest, XPC);
    st.dn[d] = { from: cur, to: plan.dest, tot: o.tot, min: o.min };
    if (!st.adj.some((x) => x.dn === d)) {
      st.adj.push({ dn: d, v: target - st.xp });
      st.xp = target;
    }
  }
  const counted = o.tot >= o.min || !!st.dn[d];
  if (counted) {
    st.counted.add(d);
    st.elos += 3;
  } else if (!o.prot && st.tok > 0 && o.prevCounted) {
    st.tok--; // congelamento protege dia que não contou
  }
  return plan;
}

test("faixas: mínimos 1-5=60, 6-10=105, 11-15=110, 16-20=155", () => {
  assert.strictEqual(Q.minF(1), 60);
  assert.strictEqual(Q.minF(5), 60);
  assert.strictEqual(Q.minF(6), 105);
  assert.strictEqual(Q.minF(10), 105);
  assert.strictEqual(Q.minF(11), 110);
  assert.strictEqual(Q.minF(15), 110);
  assert.strictEqual(Q.minF(16), 155);
  assert.strictEqual(Q.minF(20), 155);
  assert.strictEqual(Q.bandTop(59), 0);
  assert.strictEqual(Q.bandTop(61), 5);
  assert.strictEqual(Q.bandTop(105), 10);
  assert.strictEqual(Q.bandTop(115), 15);
  assert.strictEqual(Q.bandTop(155), 20);
});

test("61 min no nível 16: streak conta, cai para nível 5 com 0 XP", () => {
  const st = makeState(16, 900);
  const plan = closeDay(st, "2026-12-29", { tot: 61, min: 155 });
  assert.deepStrictEqual(plan, { action: "count-drop", dest: 5 });
  assert.ok(st.counted.has("2026-12-29"));
  assert.strictEqual(st.elos, 3);
  assert.strictEqual(st.tok, 1); // congelamento não foi consumido
  assert.deepStrictEqual(lvInfo(st.xp), { n: 5, r: 0 });
});

test("115 min no nível 16: cai para nível 15 com 0 XP", () => {
  const st = makeState(16, 0);
  const plan = closeDay(st, "2026-12-29", { tot: 115, min: 155 });
  assert.deepStrictEqual(plan, { action: "count-drop", dest: 15 });
  assert.deepStrictEqual(lvInfo(st.xp), { n: 15, r: 0 });
  assert.ok(st.counted.has("2026-12-29"));
});

test("105 min no nível 16: cai para nível 10", () => {
  const st = makeState(16, 500);
  assert.strictEqual(
    closeDay(st, "2026-12-29", { tot: 105, min: 155 }).dest,
    10,
  );
  assert.deepStrictEqual(lvInfo(st.xp), { n: 10, r: 0 });
});

test("155 min no nível 16: conta sem queda, XP intacto", () => {
  const st = makeState(16, 900);
  const xpAntes = st.xp;
  const plan = closeDay(st, "2026-12-29", { tot: 155, min: 155 });
  assert.strictEqual(plan.action, "count");
  assert.strictEqual(st.xp, xpAntes);
  assert.strictEqual(st.adj.length, 0);
  assert.ok(st.counted.has("2026-12-29"));
  assert.strictEqual(st.elos, 3);
});

test("59 min: streak quebra, sem queda de nível", () => {
  const st = makeState(16, 900);
  const xpAntes = st.xp;
  const plan = closeDay(st, "2026-12-29", {
    tot: 59,
    min: 155,
    prevCounted: false,
  });
  assert.strictEqual(plan.action, "break");
  assert.strictEqual(st.xp, xpAntes);
  assert.ok(!st.counted.has("2026-12-29"));
  assert.strictEqual(st.elos, 0);
});

test("congelamento/Day Off: dia protegido sem queda e sem contar", () => {
  for (const tot of [0, 30, 61]) {
    const st = makeState(16, 900);
    const xpAntes = st.xp;
    const plan = closeDay(st, "2026-12-29", { tot, min: 155, prot: true });
    assert.strictEqual(plan.action, "none");
    assert.strictEqual(st.xp, xpAntes);
    assert.ok(!st.counted.has("2026-12-29"));
    assert.strictEqual(st.elos, 0);
  }
});

test("fechamento repetido é idempotente (não cai duas vezes)", () => {
  const st = makeState(16, 900);
  closeDay(st, "2026-12-29", { tot: 61, min: 155 });
  const xpDepois = st.xp;
  const plan2 = closeDay(st, "2026-12-29", { tot: 61, min: 155 });
  assert.strictEqual(plan2.action, "none");
  assert.strictEqual(st.xp, xpDepois);
  assert.strictEqual(st.adj.length, 1);
  assert.deepStrictEqual(lvInfo(st.xp), { n: 5, r: 0 });
});

test("dia anterior à ativação: sem queda, sem contar pela regra nova", () => {
  const st = makeState(16, 900);
  const xpAntes = st.xp;
  const plan = closeDay(st, "2026-12-20", {
    tot: 61,
    min: 155,
    active: false,
    prevCounted: false,
  });
  assert.strictEqual(plan.action, "none");
  assert.strictEqual(st.xp, xpAntes);
  assert.ok(!st.counted.has("2026-12-20"));
});

test("mínimo configurado maior que o piso continua valendo", () => {
  // Configurou 200 min (piso do nível 16 é 155): 200 conta sem queda.
  const st = makeState(16, 900);
  const xpAntes = st.xp;
  assert.strictEqual(
    closeDay(st, "2026-12-29", { tot: 200, min: 200 }).action,
    "count",
  );
  assert.strictEqual(st.xp, xpAntes);
  // 180 min fica abaixo do mínimo configurado: conta com queda, e o
  // destino nunca passa do nível atual (faixa de 180 seria 20 -> 16,
  // com 0 XP dentro do nível 16).
  const st2 = makeState(16, 900);
  const plan = closeDay(st2, "2026-12-29", { tot: 180, min: 200 });
  assert.deepStrictEqual(plan, { action: "count-drop", dest: 16 });
  assert.deepStrictEqual(lvInfo(st2.xp), { n: 16, r: 0 });
  assert.ok(st2.counted.has("2026-12-29"));
});

test("nível baixo: 60 min no nível 3 conta sem queda", () => {
  const st = makeState(3, 100);
  const xpAntes = st.xp;
  assert.strictEqual(
    closeDay(st, "2026-12-29", { tot: 60, min: 60 }).action,
    "count",
  );
  assert.strictEqual(st.xp, xpAntes);
});

test("xpForLevelStart: início exato de cada nível", () => {
  assert.strictEqual(Q.xpForLevelStart(1, XPC), 0);
  assert.strictEqual(lvInfo(Q.xpForLevelStart(5, XPC)).n, 5);
  assert.strictEqual(lvInfo(Q.xpForLevelStart(5, XPC)).r, 0);
  assert.strictEqual(lvInfo(Q.xpForLevelStart(16, XPC) - 1).n, 15);
});

/* ===== Correção 2026-12-29: reparo do dia 28 + fusão no sync =====
   Espelha dnRepair/dnCompleteRepair (js/nivel-dificuldade.js) e a fusão
   do applyState (js/v2-ui.js, via Q.mergeStkDn), com a decisão de sync
   real de js/v2-data.js. Cenário do dono: 27/12 congelamento usado
   (streak 4 preservada), 28/12 137 min fechou pela regra antiga,
   29/12 nível 17, streak 0, 114 Elos, dnOn perdido/carimbado 29/12,
   last já em 28/12, estado sincronizado com o banco. */
const D = require("../js/v2-data.js");

function donoState() {
  return {
    xp: Q.xpForLevelStart(17, XPC) + 37,
    elos: 114,
    stk: { dn: {}, dnOn: "2026-12-29", last: "2026-12-28", fz: ["2026-12-27"] },
    adj: [],
    difLv: 17,
    counted: new Set(["2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26"]),
    prot: new Set(["2026-12-27"]),
  };
}
function streakDe(st, ate) {
  const days = new Set([...st.counted, ...st.prot, ...Object.keys(st.stk.dn)]);
  let c = 0,
    d = ate;
  while (days.has(d)) {
    if (st.counted.has(d) || st.stk.dn[d]) c++;
    d = new Date(Date.parse(d + "T12:00:00") - 864e5).toISOString().slice(0, 10);
  }
  return c;
}
function repair(st, o) {
  o = o || {};
  const d = Q.REPAIR_DAY;
  if (st.stk.dn[d] || st.adj.some((x) => x.dn === d)) return false;
  const plan = Q.planDay({
    tot: o.tot != null ? o.tot : 137,
    min: 155,
    cur: lvInfo(st.xp).n,
    prot: !!o.prot,
    already: false,
    active: true,
  });
  if (plan.action !== "count-drop") return false;
  st.stk.dn[d] = {
    from: lvInfo(st.xp).n,
    to: plan.dest,
    tot: o.tot != null ? o.tot : 137,
    min: 155,
    repair: true,
  };
  st.adj.push({ d: "2026-12-29", v: Q.xpForLevelStart(plan.dest, XPC) - st.xp, dn: d });
  st.xp = Q.xpForLevelStart(plan.dest, XPC);
  st.difLv = plan.dest;
  if (st.stk.last >= d) st.elos += 3;
  return true;
}
function completeRepair(st) {
  if (!Q.repairCompletionNeeded(st.stk.dn, st.adj)) return false;
  const rec = st.stk.dn[Q.REPAIR_DAY];
  st.adj.push({
    d: "2026-12-29",
    v: Q.xpForLevelStart(rec.to, XPC) - st.xp,
    dn: Q.REPAIR_DAY,
  });
  st.xp = Q.xpForLevelStart(rec.to, XPC);
  st.difLv = rec.to;
  if (st.stk.last >= Q.REPAIR_DAY) st.elos += 3;
  return true;
}

test("reparo 28/12: dnOn=29/12 e last=28/12 gera streak 5, nível 15, +3 Elos", () => {
  const st = donoState();
  assert.strictEqual(streakDe(st, "2026-12-28"), 0); // como amanheceu
  assert.strictEqual(repair(st), true);
  assert.strictEqual(streakDe(st, "2026-12-28"), 5);
  assert.deepStrictEqual(lvInfo(st.xp), { n: 15, r: 0 });
  assert.strictEqual(st.difLv, 15);
  assert.strictEqual(Q.minF(15), 110); // mínimo de hoje
  assert.strictEqual(st.elos, 117);
  assert.strictEqual(st.adj.length, 1);
  assert.strictEqual(st.adj[0].d, "2026-12-29");
});

test("reparo repetido é no-op (sem +3 duplicado)", () => {
  const st = donoState();
  repair(st);
  assert.strictEqual(repair(st), false);
  assert.strictEqual(completeRepair(st), false);
  assert.strictEqual(st.elos, 117);
  assert.strictEqual(st.adj.length, 1);
  assert.deepStrictEqual(lvInfo(st.xp), { n: 15, r: 0 });
});

test("dia protegido ou tot>=mínimo: reparo não acontece", () => {
  const st1 = donoState();
  assert.strictEqual(repair(st1, { prot: true }), false);
  assert.strictEqual(st1.elos, 114);
  const st2 = donoState();
  assert.strictEqual(repair(st2, { tot: 155 }), false);
  assert.strictEqual(st2.elos, 114);
  const st3 = donoState();
  assert.strictEqual(repair(st3, { tot: 59 }), false);
});

test("applyState: fusão preserva dn/dnOn locais contra banco sem eles", () => {
  const local = donoState();
  repair(local);
  local.stk.dnOn = Q.DN_SINCE;
  const m = Q.mergeStkDn(local.stk, { dn: {}, dnOn: "2026-12-29" });
  assert.ok(m.changed);
  assert.ok(m.dn["2026-12-28"].repair);
  assert.strictEqual(m.dnOn, "2026-12-28");
  // Banco já com a fusão: nada muda, nada a enviar de volta.
  const m2 = Q.mergeStkDn(local.stk, { dn: local.stk.dn, dnOn: "2026-12-28" });
  assert.strictEqual(m2.changed, false);
  // União: dia de queda só do banco também sobrevive.
  const m3 = Q.mergeStkDn(
    { dn: { "2026-12-28": { to: 15 } }, dnOn: "2026-12-28" },
    { dn: { "2026-12-30": { to: 10 } }, dnOn: "2026-12-28" },
  );
  assert.ok(m3.dn["2026-12-28"] && m3.dn["2026-12-30"]);
});

test("reparo sobre estado sincronizado sobe como push, sem conflito", () => {
  // Banco e aparelho na mesma base (streak 0 já sincronizada): o reparo
  // local é a única mudança -> push normal, nenhum pop-up.
  const dec = D.decideSync({
    localHash: "reparado",
    remoteHash: "base",
    baseHash: "base",
  });
  assert.strictEqual(dec.action, "push");
  // Depois de um pull com fusão de dn: base continua sendo o banco e o
  // local fundido difere -> push de volta, também sem conflito.
  const dec2 = D.decideSync({
    localHash: "fundido",
    remoteHash: "banco-novo",
    baseHash: "banco-novo",
  });
  assert.strictEqual(dec2.action, "push");
});

test("conflito real + escolher banco: reparo completa sem duplicar +3", () => {
  const local = donoState();
  repair(local); // aparelho: nível 15, 117 Elos, dn+adj
  assert.strictEqual(local.elos, 117);
  // Banco mudou por outro aparelho e NÃO tem o reparo: dono escolhe o
  // banco. applyState funde só o registro dn; ajuste/Elos do banco
  // ficam (114), e a conclusão reaplica o reparo uma única vez.
  const banco = donoState();
  banco.stk.dnOn = "2026-12-28";
  const m = Q.mergeStkDn(local.stk, banco.stk);
  assert.ok(m.changed);
  banco.stk.dn = m.dn;
  banco.stk.dnOn = m.dnOn;
  assert.strictEqual(streakDe(banco, "2026-12-28"), 5);
  assert.strictEqual(completeRepair(banco), true);
  assert.deepStrictEqual(lvInfo(banco.xp), { n: 15, r: 0 });
  assert.strictEqual(banco.difLv, 15);
  assert.strictEqual(banco.elos, 117); // 114 + 3, nunca 120
  assert.strictEqual(completeRepair(banco), false);
  assert.strictEqual(banco.elos, 117);
  assert.strictEqual(banco.adj.length, 1);
});

console.log("\n" + passed + " testes passaram.");
