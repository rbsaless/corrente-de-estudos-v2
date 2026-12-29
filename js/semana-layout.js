/* ===== Layout da grade semanal (lógica pura) =====
   Regra do dono: só fica lado a lado quem se sobrepõe de verdade no
   horário (um começa antes de o outro terminar). Sem sobreposição,
   largura total, um embaixo do outro na posição do horário.
   A altura mínima visual da caixa NÃO cria sobreposição: a decisão
   usa o intervalo real [a,b). Itens curtos podem desenhar caixa um
   pouco maior que o intervalo; quem começa depois é desenhado por
   cima (ordem de retorno crescente), então nada fica ilegível.
   Entrada: [{a,b,...}] em minutos. Saída: mesmos objetos com
   c = coluna dentro do cluster, n = nº de colunas do cluster. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.CE_LAYOUT = api;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";
  function layoutBlocks(arr) {
    const ev = arr
      .map((z) => ({ z, a: z.a, b: Math.max(z.b, z.a + 1) }))
      .sort((p, q) => p.a - q.a || q.b - p.b);
    let cl = [],
      ce = 0;
    const out = [];
    const flush = () => {
      const n = cl.reduce((m, z) => Math.max(m, z.c + 1), 1);
      cl.forEach((e) => {
        e.z.c = e.c;
        e.z.n = n;
        out.push(e.z);
      });
      cl = [];
    };
    ev.forEach((e) => {
      /* cluster novo só quando começa depois que tudo do cluster
         atual já terminou (sobreposição real, sem altura mínima) */
      if (cl.length && e.a >= ce) flush();
      const used = cl.filter((z) => z.b > e.a).map((z) => z.c);
      let c = 0;
      while (used.includes(c)) c++;
      e.c = c;
      cl.push(e);
      ce = Math.max(ce, e.b);
    });
    flush();
    return out;
  }
  return { layoutBlocks };
});
