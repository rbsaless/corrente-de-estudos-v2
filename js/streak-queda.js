/* ===== Streak com queda de nível (regra aprovada em 2026-12-28) =====
   Lógica pura, sem DOM nem estado: funciona no navegador (window.CE_QUEDA)
   e no Node (module.exports), para os testes em tests/streak-queda.test.js.

   Regra: no fechamento do dia, se o estudo planejado ficou abaixo do mínimo
   do nível atual, mas atingiu pelo menos 60 min (mínimo do nível 1/faixa
   1–5), a streak CONTA e o usuário cai de nível de verdade para o topo da
   faixa correspondente ao tanto estudado (nunca acima do nível atual), com
   0 XP dentro desse nível, valendo a partir do dia seguinte. Abaixo de
   60 min, nada muda: a streak quebra, salvo Congelamento/Day Off. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.CE_QUEDA = api;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";
  const MIN_BASE = 60; /* mínimo do nível 1 / faixa 1–5 */

  /* Mínimo diário por nível (mesma fórmula histórica da dificuldade):
     nível 1 = 60 min, nível 100 = 600 min, arredondado de 5 em 5. */
  const minF0 = (n) =>
    Math.round(
      (60 + 540 * Math.pow((Math.max(1, Math.min(100, n)) - 1) / 99, 1.05)) / 5,
    ) * 5;
  /* Faixas de 5 níveis: 1–5 usa o nível 1, 6–10 usa o 10, 11–15 usa o 11,
     16–20 usa o 20, e assim por diante. */
  const rep = (n) => {
    n = Math.max(1, Math.min(100, Math.round(+n) || 1));
    const b = Math.floor((n - 1) / 10) * 10;
    return (n - 1) % 10 < 5 ? b + 1 : b + 10;
  };
  const minF = (n) => minF0(rep(n));

  /* Topo da faixa cujo mínimo foi atingido com `tot` minutos estudados.
     Ex.: 61 -> 5 (mín. 60), 105 -> 10 (mín. 105), 115 -> 15 (mín. 110),
     155 -> 20 (mín. 155). Abaixo de 60, nenhuma faixa: retorna 0. */
  function bandTop(tot) {
    let top = 0;
    for (let t = 5; t <= 100; t += 5) if (minF(t) <= tot) top = t;
    return top;
  }

  /* Decide o fechamento de um dia.
     o = { tot, min, cur, prot, already, active }
       tot: minutos planejados estudados no dia
       min: mínimo vigente naquele dia (piso do nível, mínimo configurado
            e acréscimos temporários já combinados por quem chama)
       cur: nível atual do usuário naquele dia
       prot: dia protegido por Congelamento já registrado ou Day Off
       already: dia já fechado com queda registrada (idempotência)
       active: dia é posterior/igual à ativação da regra (só futuros)
     Retorna { action: "count" | "count-drop" | "break" | "none", dest? } */
  function planDay(o) {
    if (!o.active || o.already || o.prot) return { action: "none" };
    if (o.tot >= o.min) return { action: "count" };
    if (o.tot < MIN_BASE) return { action: "break" };
    const dest = Math.min(bandTop(o.tot), o.cur);
    return { action: "count-drop", dest: Math.max(1, dest) };
  }

  /* XP total exato no início do nível `level` (0 XP dentro dele),
     somando o custo de cada nível anterior com a função de custo do app. */
  function xpForLevelStart(level, xpc) {
    let xp = 0;
    for (let n = 1; n < level; n++) xp += xpc(n);
    return xp;
  }

  return { MIN_BASE, minF0, rep, minF, bandTop, planDay, xpForLevelStart };
});
