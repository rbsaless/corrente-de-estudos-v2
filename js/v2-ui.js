/* ===== Corrente de Estudos v2 — interface de dados, importação e sync =====
   Camada separada, carregada por último:
   - valida/normaliza o estado atual ao abrir (fecha injeção por cor/id
     vindos de um backup antigo);
   - substitui a importação antiga por uma com prévia, conciliação de
     contagens, backup anterior e confirmação explícita;
   - mostra o painel v2 em Configurações (status, importar, exportar,
     restaurar backup anterior, login/sincronização quando configurado);
   - observa save() para agendar sincronização sem loops.

   Nenhum dado do usuário é inserido com innerHTML aqui: só textContent. */
(function () {
  "use strict";
  var D = window.CE_V2_DATA;
  var CLOUD = window.CE_V2_CLOUD;
  if (!D) return;

  var PREV_KEY = "corrente-v2-backup-anterior";
  var applyingRemote = false;
  var syncTimer = null;
  var syncing = false;
  var syncQueued = false;
  var pendingConflict = null;
  var statusText = "Modo local. Seus dados ficam neste aparelho.";
  var sessionInfo = null;
  var sendingMagicLink = false;

  function el(tag, text, cls) {
    var n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  }
  function btn(label, cls) {
    var b = el("button", label, cls || "btn");
    b.type = "button";
    return b;
  }
  function fmtDate(iso) {
    if (!iso) return "não informada";
    var d = new Date(iso);
    return Number.isNaN(d.getTime())
      ? String(iso)
      : d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  }
  function notify(msg) {
    try {
      toast(msg);
    } catch (e) {}
    setStatus(msg);
  }

  /* ---------- saneamento do estado atual ---------- */
  function deepReplace(value, map) {
    if (typeof value === "string") return map[value] || value;
    if (Array.isArray(value))
      return value.map(function (v) { return deepReplace(v, map); });
    if (value && typeof value === "object") {
      var out = {};
      Object.keys(value).forEach(function (k) {
        out[k] = deepReplace(value[k], map);
      });
      return out;
    }
    return value;
  }
  try {
    if (typeof S !== "undefined" && S && Array.isArray(S.subjects)) {
      var oldIds = S.subjects.map(function (s) { return s && s.id; });
      var normalized = D.normalizeState(S).state;
      var idMap = {};
      normalized.subjects.forEach(function (s, i) {
        if (oldIds[i] && oldIds[i] !== s.id) idMap[oldIds[i]] = s.id;
      });
      var next = Object.keys(idMap).length
        ? deepReplace(normalized, idMap)
        : normalized;
      if (D.hashState(next) !== D.hashState(S)) {
        S = next;
        try {
          localStorage.setItem("corrente-estudos-v1", JSON.stringify(S));
          if (window.__correnteRawSync) window.__correnteRawSync();
        } catch (e) {}
      } else {
        S = next;
      }
    }
  } catch (e) {
    console.error("v2: não consegui validar o estado atual:", e);
  }

  /* ---------- backup anterior / aplicar estado ---------- */
  function readPrevious() {
    try {
      return JSON.parse(localStorage.getItem(PREV_KEY) || "null");
    } catch (e) {
      return null;
    }
  }
  function storePrevious(reason) {
    var payload = {
      savedAt: new Date().toISOString(),
      reason: reason || "",
      state: S,
    };
    try {
      localStorage.setItem(PREV_KEY, JSON.stringify(payload));
      return true;
    } catch (e) {
      return false;
    }
  }
  function downloadJson(data, name) {
    var url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
    );
    var a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  async function collectImages() {
    var images = {};
    if (!window.NT) return images;
    try {
      NT.flush();
      for (var id of NT.imgIds()) {
        var blob = await NT.imgGet(id);
        if (!blob) continue;
        images[id] = await new Promise(function (resolve) {
          var r = new FileReader();
          r.onload = function () { resolve(r.result); };
          r.onerror = function () { resolve(null); };
          r.readAsDataURL(blob);
        });
        if (!images[id]) delete images[id];
      }
    } catch (e) {}
    return images;
  }
  async function restoreImages(images) {
    if (!window.NT || !images) return 0;
    var n = 0;
    for (var id of Object.keys(images)) {
      try {
        var blob = await (await fetch(images[id])).blob();
        await NT.imgPut(id, blob);
        n++;
      } catch (e) {}
    }
    return n;
  }
  async function applyState(state, options) {
    options = options || {};
    if (!storePrevious(options.reason || "antes-de-substituir")) {
      downloadJson(
        D.makeExport(S, await collectImages()),
        "backup-corrente-antes-da-importacao.json"
      );
      notify(
        "Não coube guardar o backup anterior no navegador, então ele foi baixado como arquivo."
      );
    }
    if (options.images) await restoreImages(options.images);
    var keepLast = S && S.idl ? S.idl.last : null;
    // Ocupado/Fora vem do registro de presença, nunca do estado baixado.
    var keepAw = S && S.idl && S.idl.aw ? S.idl.aw : null;
    applyingRemote = true;
    try {
      S = D.normalizeState(state).state;
      if (keepLast && S.idl && !S.idl.last) S.idl.last = keepLast;
      if (S.idl && typeof S.idl === "object") S.idl.aw = keepAw;
      else if (keepAw) S.idl = { aw: keepAw };
      delete S._imgs;
      if (typeof migrate === "function") migrate();
      save();
      if (window.NT) NT.reload();
      if (typeof render === "function") render();
    } finally {
      applyingRemote = false;
    }
    refreshPanel();
  }

  /* ---------- prévia de importação ---------- */
  function summaryRows(current, incoming) {
    return [
      ["Matérias/itens", current.subjects, incoming.subjects],
      ["Tarefas/tópicos", current.topics, incoming.topics],
      ["Tarefas concluídas", current.doneTopics, incoming.doneTopics],
      ["Sessões de estudo", current.sessions, incoming.sessions],
      ["Dias com estudo", current.studyDays, incoming.studyDays],
      ["Minutos estudados", current.studyMinutes, incoming.studyMinutes],
      ["Saldo de elos", current.elosBalance, incoming.elosBalance],
      ["Compras na loja", current.shopPurchases, incoming.shopPurchases],
      ["Anos de conquistas", current.awardYears, incoming.awardYears],
      ["Notas/páginas", current.notes, incoming.notes],
    ];
  }
  function previewDialog(parsed, fileName) {
    return new Promise(function (resolve) {
      var current = D.summarize(S);
      var d = document.createElement("dialog");
      d.className = "ce-v2-dialog";
      var box = el("div", null, "dl");
      box.appendChild(el("h2", "Importar este backup?"));
      box.appendChild(
        el(
          "p",
          "Nada foi alterado ainda. Confira a prévia: ao confirmar, os dados " +
            "deste aparelho são substituídos pelos do arquivo. Antes disso, " +
            "o estado atual é guardado como backup anterior para você poder voltar."
        )
      );
      var meta = el("ul");
      [
        "Arquivo: " + fileName,
        "Formato detectado: " +
          (parsed.format === "backup-direto"
            ? "backup direto"
            : "envelope da nuvem (corrente-save.json)"),
        "Data do save: " + fmtDate(parsed.savedAt),
        "Período no arquivo: " +
          (parsed.summary.firstDate
            ? parsed.summary.firstDate + " a " + parsed.summary.lastDate
            : "sem datas detectadas"),
        "Imagens embutidas: " + Object.keys(parsed.images || {}).length,
      ].forEach(function (line) { meta.appendChild(el("li", line)); });
      box.appendChild(meta);

      var table = el("table", null, "ce-v2-table");
      var head = el("tr");
      ["", "Neste aparelho", "No arquivo"].forEach(function (h) {
        head.appendChild(el("th", h));
      });
      table.appendChild(head);
      summaryRows(current, parsed.summary).forEach(function (row) {
        var tr = el("tr");
        tr.appendChild(el("th", row[0]));
        tr.appendChild(el("td", String(row[1])));
        tr.appendChild(el("td", String(row[2])));
        table.appendChild(tr);
      });
      var wrap = el("div", null, "ce-v2-table-wrap");
      wrap.appendChild(table);
      box.appendChild(wrap);
      box.appendChild(
        el(
          "p",
          "XP e nível são recalculados pelo app a partir das sessões e da " +
            "sequência; por isso a prévia mostra sessões, minutos e elos.",
          "sub"
        )
      );
      (parsed.warnings || []).forEach(function (w) {
        box.appendChild(el("p", "⚠ " + w, "sub"));
      });
      var actions = el("div", null, "ce-v2-actions");
      var cancel = btn("Cancelar (não alterar nada)");
      var ok = btn("Substituir pelos dados do arquivo", "btn main");
      actions.appendChild(cancel);
      actions.appendChild(ok);
      box.appendChild(actions);
      d.appendChild(box);
      var result = false;
      cancel.addEventListener("click", function () { d.close(); });
      ok.addEventListener("click", function () {
        result = true;
        d.close();
      });
      d.addEventListener("close", function () {
        d.remove();
        resolve(result);
      });
      document.body.appendChild(d);
      d.showModal();
      cancel.focus();
    });
  }

  async function handleImportFile(file) {
    if (!file) return;
    if (file.size > D.MAX_BYTES) {
      notify(
        "Arquivo grande demais (limite de " +
          Math.round(D.MAX_BYTES / 1048576) +
          " MB). Nada foi alterado."
      );
      return;
    }
    var parsed;
    try {
      parsed = D.parseImport(await file.text());
    } catch (e) {
      notify((e && e.message ? e.message : "Arquivo inválido.") + " Nada foi alterado.");
      return;
    }
    var ok = await previewDialog(parsed, file.name);
    if (!ok) {
      notify("Importação cancelada. Nada foi alterado.");
      return;
    }
    await applyState(parsed.state, {
      images: parsed.images,
      reason: "antes-de-importar-" + file.name,
    });
    notify("Backup importado ✓ O estado anterior ficou guardado para restauração.");
    if (CLOUD && CLOUD.isConfigured()) {
      syncNow({ explicit: true }).catch(function (e) {
        notify("Importado neste aparelho. Banco online: " + e.message);
      });
    }
  }


  /* ---------- presença separada (Ocupado/Fora) ---------- */
  var PRESENCE_PENDING_KEY = "corrente-v2-presence-pending";
  var presenceLastAttempt = 0;
  var presenceSyncing = false;
  var presenceOk = false;
  function currentAwMs() {
    return S && S.idl && S.idl.aw && S.idl.aw.s ? S.idl.aw.s : null;
  }
  function readPendingPresence() {
    try {
      return JSON.parse(localStorage.getItem(PRESENCE_PENDING_KEY) || "null");
    } catch (e) { return null; }
  }
  function writePendingPresence(awMs) {
    try {
      if (awMs === undefined)
        localStorage.removeItem(PRESENCE_PENDING_KEY);
      else
        localStorage.setItem(
          PRESENCE_PENDING_KEY,
          JSON.stringify({ aw_since: awMs, at: Date.now() })
        );
    } catch (e) {}
  }
  function applyPresence(awMs) {
    if (!S.idl || typeof S.idl !== "object") S.idl = {};
    var cur = currentAwMs();
    if (cur === awMs) return false;
    S.idl.aw = awMs ? { s: awMs } : null;
    if (awMs) S.idl.rt = null;
    S.idl.last = Date.now();
    applyingRemote = true;
    try { save(); } finally { applyingRemote = false; }
    if (typeof render === "function") render();
    return true;
  }
  async function pushPresenceNow(awMs) {
    if (!CLOUD || !CLOUD.isConfigured() || !navigator.onLine) {
      writePendingPresence(awMs);
      return false;
    }
    try {
      var session = await CLOUD.currentSession();
      if (!session) { writePendingPresence(awMs); return false; }
      await CLOUD.pushPresence(session, awMs);
      writePendingPresence(undefined);
      CLOUD.setMeta({ presenceSeeded: true });
      return true;
    } catch (e) {
      // Tabela ausente/erro de rede: guarda pendente e degrada sem
      // quebrar o app nem a sincronização principal.
      writePendingPresence(awMs);
      return false;
    }
  }
  async function syncPresence() {
    if (!CLOUD || !CLOUD.isConfigured() || presenceSyncing) return false;
    if (!navigator.onLine) return false;
    presenceSyncing = true;
    presenceLastAttempt = Date.now();
    try {
      var session = await CLOUD.currentSession();
      if (!session) { presenceOk = false; return false; }
      // Pendente (clique offline) vai antes de ler, para a leitura não
      // sobrescrever o clique do usuário.
      var pending = readPendingPresence();
      if (pending) {
        await CLOUD.pushPresence(session, pending.aw_since || null);
        writePendingPresence(undefined);
        CLOUD.setMeta({ presenceSeeded: true });
        applyPresence(pending.aw_since || null);
        presenceOk = true;
        return true;
      }
      var row = await CLOUD.fetchPresence(session);
      if (!row) {
        // Migração: sem linha de presença, semeia uma vez a partir do
        // aw local atual (pode ser null, criando a linha).
        if (!CLOUD.getMeta().presenceSeeded) {
          await CLOUD.pushPresence(session, currentAwMs());
          CLOUD.setMeta({ presenceSeeded: true });
        }
        presenceOk = true;
        return true;
      }
      CLOUD.setMeta({ presenceSeeded: true });
      applyPresence(row.aw_since ? Date.parse(row.aw_since) : null);
      presenceOk = true;
      return true;
    } catch (e) {
      presenceOk = false;
      return false;
    } finally {
      presenceSyncing = false;
    }
  }
  window.CE_V2_PRESENCE = {
    toggle: function (awMs) { pushPresenceNow(awMs || null); },
    refresh: function () { syncPresence(); },
    /* idTick pergunta antes de cobrar: se a presença está velha e dá
       para ler agora, adia a cobrança deste tick e lê primeiro. */
    needsRefresh: function () {
      if (!CLOUD || !CLOUD.isConfigured() || !navigator.onLine) return false;
      // Sem sessão/sem tabela (presenceOk falso), nunca adiar a cobrança.
      if (!presenceOk && !readPendingPresence()) return false;
      if (Date.now() - presenceLastAttempt < 10000) return false;
      syncPresence();
      return true;
    },
  };

  /* ---------- sincronização ---------- */
  function localHash() {
    return D.canonicalHash(S);
  }
  function markDirty() {
    if (applyingRemote) return;
    if (CLOUD) CLOUD.setMeta({ dirty: true, localUpdatedAt: new Date().toISOString() });
    scheduleSync();
  }
  function scheduleSync() {
    if (!CLOUD || !CLOUD.isConfigured()) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function () {
      syncPresence();
      syncNow({}).catch(function (e) {
        setStatus("Sincronização pendente: " + e.message);
      });
    }, 2500);
  }
  function isRevisionConflict(e) {
    return !!(e && (e.revisionConflict || e.code === "revision-conflict"));
  }
  async function syncNow(options) {
    options = options || {};
    if (!CLOUD || !CLOUD.isConfigured()) {
      setStatus("Modo local. Banco online ainda não configurado.");
      return { action: "local" };
    }
    if (syncing) {
      // Não perder o pedido: roda de novo ao terminar a rodada atual.
      syncQueued = true;
      return { action: "busy", queued: true };
    }
    if (!navigator.onLine) {
      setStatus("Sem internet. A sincronização fica pendente neste aparelho.");
      return { action: "offline" };
    }
    syncing = true;
    try {
      setStatus("Sincronizando com o banco online…");
      var session = await CLOUD.currentSession();
      sessionInfo = session;
      if (!session) {
        var authError = CLOUD.getLastAuthError && CLOUD.getLastAuthError();
        setStatus(
          authError ||
            "Banco configurado. Entre com seu e-mail para sincronizar."
        );
        refreshPanel();
        return { action: "login" };
      }
      // Loop de tentativas: escrita atrasada (CAS recusado), mudança
      // local durante a busca ou durante a gravação fazem reler o banco
      // e decidir de novo, em vez de sobrescrever ou aplicar por cima.
      for (var attempt = 0; attempt < 3; attempt++) {
        var hashAtStart = localHash();
        var remote = await CLOUD.fetchRemote(session);
        // Outra aba gravou algo mais novo: recarregar e decidir de novo.
        if (window.fresh && !fresh()) continue;
        var meta = CLOUD.getMeta();
        var lh = localHash();
        var remoteState = remote
          ? D.normalizeState(remote.state).state
          : null;
        var remoteCanon = remoteState ? D.canonicalState(remoteState) : null;
        var rh = remoteCanon ? D.hashState(remoteCanon) : null;
        var decision =
          rh && meta.remoteHash === rh && lh === meta.baseHash
            ? { action: "none", reason: "ja-aplicado-neste-aparelho" }
            : D.decideSync({
                localHash: lh,
                remoteHash: rh,
                baseHash: meta.baseHash || null,
              });
        // Diferença só de cobrança automática (idl/lz/ch, stk.bal
        // ignorado): pull seguro, pois o Ocupado/Fora vive na presença
        // separada e applyState preserva o aw local.
        if (
          decision.action === "conflict" &&
          remoteState &&
          D.isIdleOnlyDiff(S, remoteState)
        )
          decision = { action: "pull", reason: "so-cobranca-automatica" };
        else if (decision.action === "conflict" && !meta.dirty)
          decision = { action: "pull", reason: "banco-mais-novo" };
        var localEmpty = !S.subjects || S.subjects.length === 0;
        if (decision.action === "conflict" && localEmpty && remoteState)
          decision = { action: "pull", reason: "aparelho-vazio" };

        if (decision.action === "none") {
          if (localHash() !== lh) continue;
          CLOUD.setMeta({
            baseHash: lh,
            remoteHash: rh,
            revision: remote.revision || meta.revision || 0,
            dirty: false,
            lastSyncAt: new Date().toISOString(),
          });
          pendingConflict = null;
          setStatus("Sincronizado ✓ " + fmtDate(new Date().toISOString()));
        } else if (decision.action === "pull") {
          // Mudou neste aparelho durante a busca (ex.: ligou
          // Ocupado/Fora): não aplicar o banco por cima; reler e decidir.
          if (lh !== hashAtStart || localHash() !== lh) continue;
          await applyState(remoteState, { reason: "antes-de-baixar-do-banco" });
          CLOUD.setMeta({
            baseHash: localHash(),
            remoteHash: rh,
            revision: remote.revision || 0,
            dirty: false,
            lastSyncAt: new Date().toISOString(),
          });
          pendingConflict = null;
          setStatus("Dados do banco aplicados neste aparelho ✓");
        } else if (decision.action === "push") {
          // Snapshot e hash capturados juntos: é exatamente isto que vai
          // para o banco, mesmo se o estado mudar durante a gravação.
          var snapshot = D.canonicalState(S);
          var snapHash = D.hashState(snapshot);
          var revision = (remote ? remote.revision || 0 : 0) + 1;
          var saved;
          try {
            saved = await CLOUD.pushRemote(
              session,
              snapshot,
              revision,
              remote ? remote.revision : null
            );
          } catch (e) {
            if (isRevisionConflict(e)) continue;
            throw e;
          }
          var changedDuringPush = localHash() !== lh;
          CLOUD.setMeta({
            baseHash: snapHash,
            remoteHash: snapHash,
            revision: (saved && saved.revision) || revision,
            // Só limpa o pendente se nada mudou durante a gravação.
            dirty: changedDuringPush,
            lastSyncAt: new Date().toISOString(),
          });
          pendingConflict = null;
          setStatus("Sincronizado ✓ " + fmtDate(new Date().toISOString()));
          if (changedDuringPush) scheduleSync();
        } else {
          pendingConflict = { remote: remote, remoteState: remoteState, remoteHash: rh, localHash: lh };
          var localCanon = D.canonicalState(S);
          var diffKeys = Object.keys(
            Object.assign({}, localCanon, remoteCanon)
          ).filter(function (k) {
            return (
              D.cmpIdleValue(k, localCanon[k]) !==
              D.cmpIdleValue(k, remoteCanon[k])
            );
          });
          setStatus(
            "⚠ Conflito: este aparelho e o banco têm versões diferentes. " +
              "Nada foi sobrescrito. Escolha abaixo qual versão manter. " +
              "(Diferenças: " +
              (diffKeys.join(", ") || "nenhuma visível") +
              " · revisão do banco " +
              ((remote && remote.revision) || "?") +
              ")"
          );
          if (options.explicit && typeof askConfirm === "function") {
            var keepLocal = await askConfirm({
              title: "Enviar para o banco?",
              text:
                "O banco tem uma versão diferente da deste aparelho. " +
                "Enviar agora substitui a versão do banco pela daqui.",
              lines: [
                "Versão do banco: " + fmtDate(remote && remote.updated_at),
                "O estado anterior deste aparelho já está guardado como backup.",
              ],
              okLabel: "Substituir o banco",
            });
            if (keepLocal) return await resolveConflict("local");
          }
        }
        refreshPanel();
        return decision;
      }
      // Três rodadas sem conseguir fechar (banco mudando sem parar):
      // mantém pendente e tenta de novo em seguida, sem sobrescrever.
      setStatus("Sincronização pendente: o banco mudou durante a gravação. Tentando de novo…");
      scheduleSync();
      refreshPanel();
      return { action: "retry", reason: "banco-mudou-durante-gravacao" };
    } finally {
      syncing = false;
      if (syncQueued) {
        syncQueued = false;
        syncNow(options).catch(function (e) {
          setStatus("Sincronização pendente: " + e.message);
        });
      }
    }
  }
  async function resolveConflict(which) {
    if (!pendingConflict) return;
    var session = await CLOUD.currentSession();
    if (!session) throw new Error("Entre com seu e-mail para resolver o conflito.");
    if (which === "remote") {
      // Se este aparelho mudou depois que o conflito apareceu, não
      // aplicar o banco por cima: sincronizar de novo e redecidir.
      if (localHash() !== pendingConflict.localHash) {
        pendingConflict = null;
        return syncNow({ explicit: true });
      }
      await applyState(pendingConflict.remoteState, {
        reason: "antes-de-resolver-conflito-com-banco",
      });
      CLOUD.setMeta({
        baseHash: localHash(),
        remoteHash: pendingConflict.remoteHash,
        revision: pendingConflict.remote.revision || 0,
        dirty: false,
        lastSyncAt: new Date().toISOString(),
      });
      setStatus("Versão do banco mantida ✓");
    } else {
      var snapshot = D.canonicalState(S);
      var snapHash = D.hashState(snapshot);
      var lhBefore = localHash();
      var expected = pendingConflict.remote
        ? pendingConflict.remote.revision
        : null;
      var revision = (expected || 0) + 1;
      var saved;
      try {
        saved = await CLOUD.pushRemote(session, snapshot, revision, expected);
      } catch (e) {
        if (isRevisionConflict(e)) {
          // Banco avançou depois do conflito: reler e mostrar de novo,
          // sem sobrescrever a versão nova.
          pendingConflict = null;
          setStatus("O banco mudou de novo; conferindo a versão atual…");
          return syncNow({ explicit: true });
        }
        throw e;
      }
      var changedDuringPush = localHash() !== lhBefore;
      CLOUD.setMeta({
        baseHash: snapHash,
        remoteHash: snapHash,
        revision: (saved && saved.revision) || revision,
        dirty: changedDuringPush,
        lastSyncAt: new Date().toISOString(),
      });
      setStatus("Versão deste aparelho enviada ao banco ✓");
      if (changedDuringPush) scheduleSync();
    }
    pendingConflict = null;
    refreshPanel();
  }

  /* ---------- painel em Configurações ---------- */
  var panel = null;
  var statusEl = null;
  var conflictBox = null;
  var prevBtn = null;
  function setStatus(text) {
    statusText = text;
    if (statusEl) statusEl.textContent = text;
  }
  function refreshPanel() {
    if (!panel) return;
    if (statusEl) statusEl.textContent = statusText;
    var prev = readPrevious();
    if (prevBtn) {
      prevBtn.disabled = !prev;
      prevBtn.textContent = prev
        ? "↩ Restaurar backup anterior (" + fmtDate(prev.savedAt) + ")"
        : "↩ Restaurar backup anterior";
    }
    if (conflictBox) conflictBox.hidden = !pendingConflict;
    var loginBox = panel.querySelector("[data-v2='login-box']");
    var logoutBtn = panel.querySelector("[data-v2='logout']");
    var syncBtn = panel.querySelector("[data-v2='sync']");
    var configured = CLOUD && CLOUD.isConfigured();
    if (loginBox) loginBox.hidden = !configured || !!sessionInfo;
    if (logoutBtn) logoutBtn.hidden = !configured || !sessionInfo;
    if (syncBtn) syncBtn.hidden = !configured;
  }
  function buildPanel() {
    var host = document.getElementById("pg-config");
    if (!host || document.getElementById("ce-v2-panel")) return;
    panel = el("section", null, "cg-card ce-v2-panel");
    panel.id = "ce-v2-panel";
    panel.setAttribute("aria-label", "Dados e sincronização v2");
    panel.appendChild(el("h2", "🛡️ Dados e sincronização (v2)"));
    panel.appendChild(
      el(
        "p",
        "Importação com prévia e backup anterior, exportação completa e, " +
          "quando o banco online estiver configurado, login por e-mail e " +
          "sincronização sem sobrescrever em silêncio. Sem configuração, " +
          "o app continua local, sem login.",
        "sub"
      )
    );
    statusEl = el("p", statusText, "ce-v2-status");
    statusEl.setAttribute("role", "status");
    statusEl.setAttribute("aria-live", "polite");
    panel.appendChild(statusEl);

    var row = el("div", null, "cg-row");
    var importBtn = btn("📥 Importar save JSON (com prévia)", "btn main");
    importBtn.dataset.v2 = "import";
    var exportBtn = btn("💾 Exportar backup completo");
    exportBtn.dataset.v2 = "export";
    prevBtn = btn("↩ Restaurar backup anterior");
    prevBtn.dataset.v2 = "previous";
    var syncBtn = btn("☁ Sincronizar agora");
    syncBtn.dataset.v2 = "sync";
    var logoutBtn = btn("Sair do banco online");
    logoutBtn.dataset.v2 = "logout";
    [importBtn, exportBtn, prevBtn, syncBtn, logoutBtn].forEach(
      function (b) { row.appendChild(b); }
    );
    panel.appendChild(row);

    var loginBox = el("div", null, "cg-row ce-v2-login");
    loginBox.dataset.v2 = "login-box";
    var emailLabel = el("label", "E-mail para sincronizar", "ce-v2-login-label");
    emailLabel.htmlFor = "ce-v2-email";
    var emailInput = document.createElement("input");
    emailInput.type = "email";
    emailInput.id = "ce-v2-email";
    emailInput.name = "email";
    emailInput.autocomplete = "email";
    emailInput.inputMode = "email";
    emailInput.placeholder = "seu@email.com";
    emailInput.className = "ce-v2-email";
    emailInput.dataset.v2 = "email";
    var loginBtn = btn("Enviar link de entrada", "btn main");
    loginBtn.dataset.v2 = "login-email";
    var loginHint = el(
      "p",
      "Sem senha: enviamos um link para o seu e-mail. Toque nele para " +
        "voltar ao aplicativo já conectado e sincronizar.",
      "sub ce-v2-login-hint"
    );
    var githubBtn = btn("Entrar com GitHub", "btn main");
    githubBtn.dataset.v2 = "login-github";
    var githubHint = el(
      "p",
      "Um toque, sem e-mail: você confirma sua conta do GitHub e volta " +
        "ao aplicativo já conectado. Ou entre pelo link de e-mail abaixo.",
      "sub ce-v2-login-hint"
    );
    loginBox.appendChild(githubBtn);
    loginBox.appendChild(githubHint);
    loginBox.appendChild(emailLabel);
    loginBox.appendChild(emailInput);
    loginBox.appendChild(loginBtn);
    loginBox.appendChild(loginHint);
    panel.appendChild(loginBox);
    emailInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        loginBtn.click();
      }
    });

    conflictBox = el("div", null, "ce-v2-conflict");
    conflictBox.hidden = true;
    conflictBox.appendChild(
      el("p", "Conflito de sincronização: escolha qual versão fica valendo.")
    );
    var crow = el("div", null, "cg-row");
    var keepLocal = btn("Manter este aparelho", "btn main");
    keepLocal.dataset.v2 = "keep-local";
    var keepRemote = btn("Usar a versão do banco");
    keepRemote.dataset.v2 = "keep-remote";
    crow.appendChild(keepLocal);
    crow.appendChild(keepRemote);
    conflictBox.appendChild(crow);
    panel.appendChild(conflictBox);

    var file = document.createElement("input");
    file.type = "file";
    file.accept = ".json,application/json";
    file.hidden = true;
    file.id = "ce-v2-file";
    panel.appendChild(file);

    panel.addEventListener("click", async function (e) {
      var b = e.target.closest("[data-v2]");
      if (!b) return;
      try {
        if (b.dataset.v2 === "import") file.click();
        else if (b.dataset.v2 === "export") {
          downloadJson(
            D.makeExport(S, await collectImages()),
            "backup-corrente-" + new Date().toISOString().slice(0, 10) + ".json"
          );
          notify("Backup completo exportado ✓");
        } else if (b.dataset.v2 === "previous") {
          var prev = readPrevious();
          if (!prev) return;
          var ok =
            typeof askConfirm === "function"
              ? await askConfirm({
                  title: "Restaurar o backup anterior?",
                  text:
                    "Isso substitui os dados atuais pelos guardados em " +
                    fmtDate(prev.savedAt) +
                    ". O estado atual vira o novo backup anterior.",
                  okLabel: "Restaurar",
                })
              : window.confirm("Restaurar o backup anterior?");
          if (ok) {
            await applyState(prev.state, { reason: "antes-de-restaurar-anterior" });
            notify("Backup anterior restaurado ✓");
            scheduleSync();
          }
        } else if (b.dataset.v2 === "login-github") {
          setStatus("Abrindo o GitHub para você confirmar a entrada…");
          CLOUD.loginGitHub();
        } else if (b.dataset.v2 === "login-email") {
          if (sendingMagicLink) return;
          var emailInput = panel.querySelector("[data-v2='email']");
          var email = emailInput ? emailInput.value : "";
          if (!CLOUD.isValidEmail(email)) {
            setStatus("Digite um e-mail válido para receber o link de entrada.");
            if (emailInput) emailInput.focus();
            return;
          }
          sendingMagicLink = true;
          b.disabled = true;
          if (emailInput) emailInput.disabled = true;
          var originalLabel = b.textContent;
          b.textContent = "Enviando link…";
          setStatus("Enviando o link de entrada para o seu e-mail…");
          try {
            var sent = await CLOUD.sendMagicLink(email);
            setStatus(
              "Link enviado para " +
                sent.email +
                " ✓ Abra seu e-mail e toque no link para voltar ao " +
                "aplicativo já conectado. Se não chegar, confira o spam."
            );
          } finally {
            sendingMagicLink = false;
            b.disabled = false;
            b.textContent = originalLabel;
            if (emailInput) emailInput.disabled = false;
          }
        } else if (b.dataset.v2 === "logout") {
          await CLOUD.logout();
          sessionInfo = null;
          setStatus("Você saiu do banco online. O app continua local.");
          refreshPanel();
        } else if (b.dataset.v2 === "sync") await syncNow({ explicit: true });
        else if (b.dataset.v2 === "keep-local") await resolveConflict("local");
        else if (b.dataset.v2 === "keep-remote") await resolveConflict("remote");
      } catch (err) {
        notify(err && err.message ? err.message : "Algo falhou. Nada foi sobrescrito.");
      }
    });
    file.addEventListener("change", function () {
      var f = file.files && file.files[0];
      file.value = "";
      handleImportFile(f);
    });

    var cfg = document.getElementById("cfg");
    if (cfg && cfg.parentNode === host) cfg.after(panel);
    else host.appendChild(panel);
    refreshPanel();
  }

  /* ---------- ligação com o app existente ---------- */
  if (typeof save === "function") {
    var originalSave = save;
    save = function () {
      var r = originalSave.apply(this, arguments);
      try {
        if (r !== false) markDirty();
      } catch (e) {}
      return r;
    };
  }
  var oldFile = document.getElementById("file");
  if (oldFile) {
    oldFile.onchange = function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = "";
      handleImportFile(f);
    };
  }
  window.addEventListener("online", function () {
    setStatus("Internet de volta. Verificando sincronização…");
    syncPresence();
    scheduleSync();
  });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) syncPresence();
  });
  setInterval(function () { syncPresence(); }, 15000);
  window.addEventListener("offline", function () {
    setStatus("Sem internet. Você pode continuar usando; sincroniza depois.");
  });

  function init() {
    buildPanel();
    if (CLOUD && CLOUD.isConfigured()) {
      CLOUD.captureAuthCallback();
      var authError = CLOUD.getLastAuthError && CLOUD.getLastAuthError();
      if (authError) setStatus(authError);
      syncNow({}).catch(function (e) {
        setStatus("Banco online: " + e.message);
        refreshPanel();
      });
    } else {
      setStatus(
        "Modo local (sem login). Banco online opcional ainda não configurado."
      );
      refreshPanel();
    }
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else init();

  window.CE_V2 = {
    importFile: handleImportFile,
    syncNow: syncNow,
    resolveConflict: resolveConflict,
    applyState: applyState,
    status: function () { return statusText; },
  };
})();
