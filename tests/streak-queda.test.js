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

console.log("\n" + passed + " testes passaram.");
