const assert = require("assert");
const RS = require("../js/ranking-setas.js");
let n = 0;
const t = (name, fn) => { fn(); n++; };

t("subiu ganha, desceu perde, igual sem seta", () => {
  assert.deepStrictEqual(RS.compareOrders(["a", "b", "c"], ["b", "a", "c"]), { b: 1, a: -1 });
});
t("entrou na classificação ganha", () => {
  assert.deepStrictEqual(RS.compareOrders(["a"], ["a", "b"]), { b: 1 });
});
t("sem mudança, sem setas", () => {
  assert.deepStrictEqual(RS.compareOrders(["a", "b"], ["a", "b"]), {});
});
t("ordens: histórico e períodos correntes", () => {
  const subs = [
    { id: "a", name: "A", days: { "2026-12-31": 100, "2027-01-01": 10 } },
    { id: "b", name: "B", days: { "2027-01-01": 50 } },
    { id: "c", name: "C", days: {} },
  ];
  const o = RS.orders(subs, new Date(2027, 0, 1, 12));
  assert.deepStrictEqual(o.historico.order, ["a", "b"]);
  assert.deepStrictEqual(o["plan:day:2027-01-01"].order, ["b", "a"]);
  assert.deepStrictEqual(o["plan:month:2027-01-01"].order, ["b", "a"]);
  assert.deepStrictEqual(o["plan:year:2027-01-01"].order, ["b", "a"]);
  assert.ok(o["plan:week:2026-12-28"], "semana começa na segunda 28/12/2026");
  assert.deepStrictEqual(o["plan:week:2026-12-28"].order, ["a", "b"]);
});
console.log("ranking-setas:", n, "testes OK");
