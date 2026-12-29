/* Semente de teste da branch teste/dia-em-blocos.
   Só roda com ?demo=blocos na URL e somente se este navegador ainda
   não tem dados do Corrente (nunca sobrescreve dado existente).
   Serve para o link de teste isolado abrir já com tarefas de mentira
   em todos os blocos, sem login e sem tocar em dados reais.
   Remover este arquivo e a tag dele no index.html antes de promover. */
(function () {
  "use strict";
  try {
    if (!/[?&]demo=blocos\b/.test(location.search)) return;
    const K = "corrente-estudos-v1";
    const cur = JSON.parse(localStorage.getItem(K) || "null");
    if (cur && Array.isArray(cur.subjects) && cur.subjects.length) return;
    const p2 = (n) => String(n).padStart(2, "0");
    const fmt = (d) =>
      d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate());
    const hoje = fmt(new Date());
    const amanha = fmt(new Date(Date.now() + 864e5));
    const t = (id, name, date, time, part) => {
      const x = { id, name, date, time: time || "", done: false, est: 60 };
      if (part) x.part = part;
      return x;
    };
    const S = {
      subjects: [
        {
          id: "demo-mat",
          name: "Matemática (teste)",
          color: "#6C5CE7",
          goals: [],
          days: {},
          topics: [
            t("demo-1", "Revisar anotações", hoje, ""),
            t("demo-2", "Aula gravada", hoje, "09:00"),
            t("demo-3", "Exercícios do capítulo", hoje, "15:30"),
            t("demo-4", "Leitura leve", hoje, "20:00"),
            t("demo-5", "Fechar o dia", hoje, "01:00"),
            t("demo-6", "Tarefa de amanhã (arraste para um bloco)", amanha, ""),
          ],
        },
        {
          id: "demo-prog",
          name: "Programação (teste)",
          color: "#00A878",
          goals: [],
          days: {},
          topics: [t("demo-7", "Praticar código", hoje, "", "tarde")],
        },
      ],
    };
    localStorage.setItem(K, JSON.stringify(S));
  } catch (e) {}
})();
