/* ===== Corrente de Estudos v2 — backup automático de segurança =====
   Desenho compartilhado com o Velora (tabela public.app_backups,
   app='corrente' aqui):

   - Depois de uma sincronização bem-sucedida, com sessão, sem conflito
     pendente e estado de verdade (não vazio, não exemplo), a PRIMEIRA
     cópia do dia local (kind='daily') fica guardada e nunca é
     sobrescrita no mesmo dia — é ela que protege contra um estrago
     feito depois, no mesmo dia.
   - Backup IMUTÁVEL: nada de upsert em lugar nenhum (o banco nem tem
     policy de UPDATE). Daily é único por dia; cada pré-restauração é
     uma linha nova, nunca sobrescreve a anterior.
   - Retenção: cópias (diárias e pré-restauração) com mais de 14 dias
     são apagadas, no máximo uma limpeza por dia por aparelho
     (controle em localStorage), só depois do daily confirmado e
     nunca a única cópia existente.
   - Restaurar valida a cópia (app, estrutura e hash), grava antes o
     estado atual como uma NOVA linha kind='pre-restore', aplica a
     cópia pelo mesmo caminho de aplicar a versão do banco e envia como
     nova revisão pelo CAS existente, para a vigia propagar.
   - Falha de rede ou tabela ainda não criada: silêncio total no
     backup automático. Nunca quebra a sincronização, nunca mostra
     erro; tenta de novo no próximo sync/abertura. Só a restauração,
     que é ação explícita da pessoa, mostra erro claro.

   Este módulo não conhece DOM nem o estado global: quem chama
   (js/v2-ui.js) injeta cloud/data/storage e as funções de ler o
   estado, aplicar a cópia e publicar a nova revisão. Assim a mesma
   lógica é testada no Node com fetch/cloud falsos (tests/). */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.CE_V2_BACKUP = api;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";

  var APP = "corrente";
  var RETENTION_DAYS = 14;
  var CLEANUP_KEY = "corrente-v2-backup-cleanup-day";

  function pad2(n) {
    return String(n).padStart(2, "0");
  }
  /* Dia no fuso do aparelho (não UTC): a cópia é "do dia" de quem usa. */
  function localDay(date) {
    var d = date instanceof Date ? date : new Date(date);
    return (
      d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate())
    );
  }
  function addDays(dayKey, delta) {
    var parts = String(dayKey).split("-").map(Number);
    var d = new Date(parts[0], parts[1] - 1, parts[2] + delta, 12, 0, 0, 0);
    return localDay(d);
  }
  /* Estado que vale proteger: tem matérias de verdade. Vazio (app
     recém-aberto, subjects=[]) e estado de exemplo/demonstração nunca
     viram cópia — senão a primeira cópia do dia protegeria o nada. */
  function isUsableState(state) {
    if (!state || typeof state !== "object" || Array.isArray(state))
      return false;
    if (state._example || state.example || state.demo || state._demo)
      return false;
    return Array.isArray(state.subjects) && state.subjects.length > 0;
  }
  /* Da mais nova para a mais antiga por created_at (daily e
     pré-restauração misturadas, como a lista da tela mostra). */
  function sortBackups(rows) {
    return (Array.isArray(rows) ? rows.slice() : []).sort(function (a, b) {
      var ca = String(a.created_at || "");
      var cb = String(b.created_at || "");
      if (ca !== cb) return ca < cb ? 1 : -1;
      if (a.day !== b.day) return a.day < b.day ? 1 : -1;
      if (a.kind !== b.kind) return a.kind === "pre-restore" ? -1 : 1;
      return 0;
    });
  }

  function create(deps) {
    deps = deps || {};
    var cloud = deps.cloud;
    var data = deps.data;
    var storage = deps.storage || null;
    var now = deps.now || function () { return new Date(); };
    var getState = deps.getState || function () { return null; };
    var getRevision = deps.getRevision || function () { return 0; };
    /* false = conflito pendente ou mudança ainda não sincronizada:
       não gravar cópia de um estado que o banco ainda não confirmou. */
    var canBackup = deps.canBackup || function () { return true; };
    /* true libera restaurar; string bloqueia com esse aviso claro
       (conflito pendente, alteração local não sincronizada etc.). */
    var canRestore = deps.canRestore || function () { return true; };

    var running = false;
    var restoring = false;
    /* Dia já confirmado nesta sessão (cópia existe ou foi gravada),
       por usuário: evita uma consulta a cada sync do mesmo dia. Só é
       marcado em sucesso — falha tenta de novo no próximo sync. */
    var confirmedDayByUser = {};

    function cleanupDoneDay() {
      try {
        return storage ? storage.getItem(CLEANUP_KEY) : null;
      } catch (e) {
        return null;
      }
    }
    function markCleanupDone(day) {
      try {
        if (storage) storage.setItem(CLEANUP_KEY, day);
      } catch (e) {}
    }
    /* Limpeza no máximo uma vez por dia por aparelho, só chamada
       depois do daily do dia confirmado (gravado, já existente ou
       colisão idempotente) e nunca durante restauração. Apaga daily E
       pré-restauração com mais de 14 dias, mas nunca a única cópia
       existente: se tudo que há está velho, a mais recente fica.
       Só marca o dia depois que o DELETE deu certo; se falhar
       (rede/tabela), o próximo sync tenta de novo. Nunca lança e
       falha aqui não invalida backup nem sincronização. */
    async function cleanupOld(session, today) {
      if (restoring) return { action: "cleanup-skip", reason: "restaurando" };
      if (cleanupDoneDay() === today) return { action: "cleanup-skip" };
      try {
        var rows = sortBackups(await cloud.fetchBackups(session));
        if (!rows.length) return { action: "cleanup-error" };
        var cutoff = addDays(today, -RETENTION_DAYS);
        var candidates = rows.filter(function (r) {
          return r.day && r.day < cutoff;
        });
        if (candidates.length && candidates.length === rows.length)
          candidates = candidates.slice(1); // preserva a mais recente
        if (candidates.length)
          await cloud.deleteBackupsByIds(
            session,
            candidates.map(function (r) { return r.id; })
          );
        markCleanupDone(today);
        return { action: "cleanup-done", deleted: candidates.length };
      } catch (e) {
        return { action: "cleanup-error" };
      }
    }

    /* Backup diário automático. NUNCA lança: qualquer falha vira
       {action:"error"|"skipped", reason} em silêncio para quem chama
       seguir com a sincronização como se nada tivesse acontecido. */
    async function ensureDaily(session) {
      try {
        if (!cloud || !data) return { action: "skipped", reason: "sem-modulo" };
        if (!session || !session.user || !session.user.id)
          return { action: "skipped", reason: "sem-sessao" };
        if (running) return { action: "skipped", reason: "ja-rodando" };
        if (restoring) return { action: "skipped", reason: "restaurando" };
        if (!canBackup())
          return { action: "skipped", reason: "conflito-ou-pendente" };
        /* Snapshot consistente: só depois de sync confirmado com
           revisão conhecida. Sem revisão, não há garantia de que este
           estado é o que o banco confirmou — não grava. */
        if (!(Number(getRevision()) > 0))
          return { action: "skipped", reason: "sem-revisao-conhecida" };
        var state = getState();
        /* Vazio legítimo ou falha de carregamento, em dúvida não grava
           vazio: a primeira cópia do dia não pode proteger o nada. */
        if (!isUsableState(state))
          return { action: "skipped", reason: "estado-vazio-ou-exemplo" };
        var today = localDay(now());
        if (confirmedDayByUser[session.user.id] === today) {
          await cleanupOld(session, today);
          return { action: "exists", reason: "confirmado-nesta-sessao" };
        }
        running = true;
        try {
          var existing = await cloud.fetchBackupForDay(session, today, "daily");
          if (existing) {
            confirmedDayByUser[session.user.id] = today;
            await cleanupOld(session, today);
            return { action: "exists", day: today };
          }
          /* Snapshot canônico capturado depois da conferência: é o
             mesmo estado que a sincronização acabou de confirmar no
             banco (sem relógio de ociosidade nem Ocupado/Fora). */
          var snapshot = data.canonicalState(getState());
          if (!isUsableState(snapshot))
            return { action: "skipped", reason: "estado-vazio-ou-exemplo" };
          var revision = Number(getRevision()) || 0;
          try {
            await cloud.insertBackup(session, {
              user_id: session.user.id,
              app: APP,
              day: today,
              kind: "daily",
              state: snapshot,
              revision: revision || null,
              hash: data.hashState(snapshot),
            });
          } catch (e) {
            /* Outro aparelho gravou a primeira cópia do dia entre a
               conferência e o insert: o unique recusou e a cópia
               dele (a primeira) fica intacta. Isso é sucesso. */
            if (e && e.status === 409) {
              confirmedDayByUser[session.user.id] = today;
              await cleanupOld(session, today);
              return { action: "exists", day: today, reason: "outro-aparelho" };
            }
            throw e;
          }
          confirmedDayByUser[session.user.id] = today;
          await cleanupOld(session, today);
          return { action: "created", day: today };
        } finally {
          running = false;
        }
      } catch (e) {
        /* Rede fora, tabela ainda não criada, sessão vencida: silêncio.
           Nada foi marcado, então o próximo sync/abertura tenta de novo. */
        return { action: "error", reason: "falha-silenciosa" };
      }
    }

    async function listBackups(session) {
      var rows = await cloud.fetchBackups(session);
      return sortBackups(rows);
    }
    async function fetchBackup(session, id) {
      return cloud.fetchBackupById(session, id);
    }

    /* Restauração explícita (a pessoa confirmou no modal). Ordem
       obrigatória:
       1. valida a cópia (inválida/vazia: erro claro, nada muda);
       2. grava o estado atual como pre-restore do dia (falhou: erro
          claro, nada muda — sem rede de segurança, não restaura);
       3. aplica a cópia localmente (apply = mesmo caminho de aplicar
          a versão do banco, com normalizações e backup anterior);
       4. publica como nova revisão pelo CAS (publish recebe a revisão
          conhecida de antes da aplicação).
       Se o passo 4 falhar, a cópia já está aplicada neste aparelho e o
       erro de publish deve dizer isso; a pré-restauração do passo 2 é
       o caminho de volta. */
    async function restore(session, backup, hooks) {
      hooks = hooks || {};
      if (!session || !session.user || !session.user.id)
        throw new Error("Entre no banco online para restaurar uma cópia.");
      if (!backup || !backup.state)
        throw new Error("Não encontrei os dados desta cópia. Nada foi alterado.");
      if (backup.app && backup.app !== APP)
        throw new Error(
          "Esta cópia não é do Corrente de Estudos. Nada foi alterado."
        );
      if (!isUsableState(backup.state))
        throw new Error(
          "Esta cópia está vazia e não pode ser restaurada. Nada foi alterado."
        );
      /* Normalização defensiva antes de qualquer gravação: se a cópia
         estiver corrompida, o erro aparece com os dados atuais intactos. */
      data.normalizeState(backup.state);
      /* Hash confere com o estado (mesma normalização canônica do
         sync)? Cópia adulterada/corrompida é recusada antes de tudo. */
      if (!backup.hash || data.canonicalHash(backup.state) !== backup.hash)
        throw new Error(
          "Esta cópia não passou na conferência de integridade " +
            "(hash não confere) e não será restaurada. Nada foi alterado."
        );
      if (typeof hooks.apply !== "function" || typeof hooks.publish !== "function")
        throw new Error("Restauração indisponível nesta tela. Nada foi alterado.");

      var blocker = canRestore();
      if (blocker !== true)
        throw new Error(
          typeof blocker === "string" && blocker
            ? blocker
            : "Não dá para restaurar agora. Nada foi alterado."
        );
      if (restoring)
        throw new Error("Já há uma restauração em andamento. Aguarde terminar.");
      if (running)
        throw new Error(
          "Um backup automático está sendo gravado agora. " +
            "Aguarde alguns segundos e tente restaurar de novo."
        );
      restoring = true;
      try {
        var expectedRevision = Number(getRevision()) || 0;
        var current = data.canonicalState(getState());
        var today = localDay(now());
        /* Revalida a revisão remota vigente antes de mexer em qualquer
           coisa: se outro aparelho gravou depois da última
           sincronização conhecida, interrompe aqui, com os dados
           atuais intactos, em vez de descobrir só no envio. */
        if (typeof hooks.revalidate === "function")
          await hooks.revalidate(
            expectedRevision > 0 ? expectedRevision : null
          );
        /* Pré-restauração confirmada no banco ANTES de substituir
           qualquer dado, sempre como linha NOVA (imutável: nunca
           sobrescreve uma pré-restauração anterior). Se falhar, nada
           muda. O estado canônico não leva Ocupado/Fora (presença
           separada) nem relógio de ociosidade. */
        await cloud.insertBackup(session, {
          user_id: session.user.id,
          app: APP,
          day: today,
          kind: "pre-restore",
          state: current,
          revision: expectedRevision || null,
          hash: data.hashState(current),
        });
        var published;
        try {
          await hooks.apply(backup.state);
          /* publish relê a revisão vigente imediatamente antes do CAS
             e só resolve com a nova revisão aceita pelo banco. */
          published = await hooks.publish(
            expectedRevision > 0 ? expectedRevision : null
          );
        } catch (e) {
          /* Falha aplicando ou publicando (inclusive concorrência:
             revisão mudou no meio): volta ao estado anterior neste
             aparelho para não ficar divergência silenciosa entre
             aparelho e banco. A pré-restauração já guardada continua
             sendo o caminho de volta manual. */
          if (typeof hooks.rollback === "function") {
            try {
              await hooks.rollback(current);
              var recovered = new Error(
                (e && e.message ? e.message : "A restauração falhou.") +
                  " Seus dados anteriores foram mantidos neste aparelho."
              );
              recovered.code = (e && e.code) || "restore-failed";
              recovered.rolledBack = true;
              throw recovered;
            } catch (rollbackError) {
              if (rollbackError && rollbackError.rolledBack)
                throw rollbackError;
              var diverged = new Error(
                "A cópia foi aplicada neste aparelho, mas não consegui " +
                  "publicá-la no banco nem voltar aos dados anteriores. " +
                  "Sua cópia pré-restauração de hoje ficou guardada; " +
                  "sincronize para ver o conflito e escolher a versão."
              );
              diverged.code = "restore-diverged";
              throw diverged;
            }
          }
          throw e;
        }
        return {
          restoredDay: backup.day || null,
          restoredKind: backup.kind || null,
          preRestoreDay: today,
          revision: published && published.revision,
        };
      } finally {
        restoring = false;
      }
    }

    return {
      ensureDaily: ensureDaily,
      listBackups: listBackups,
      fetchBackup: fetchBackup,
      restore: restore,
    };
  }

  return {
    APP: APP,
    RETENTION_DAYS: RETENTION_DAYS,
    CLEANUP_KEY: CLEANUP_KEY,
    localDay: localDay,
    addDays: addDays,
    isUsableState: isUsableState,
    sortBackups: sortBackups,
    create: create,
  };
});
