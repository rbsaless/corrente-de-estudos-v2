/* ===== Corrente de Estudos v2 — camada de dados (lógica pura, sem DOM) =====
   Funciona no navegador (window.CE_V2_DATA) e no Node (module.exports),
   para a mesma validação ser testada fora da página.

   Responsabilidades:
   - reconhecer o backup direto e o envelope da nuvem (corrente-save.json);
   - validar e normalizar o estado importado sem confiar no arquivo;
   - remover chaves perigosas (__proto__, prototype, constructor);
   - resumir o conteúdo para a prévia de importação;
   - decidir sincronização/conflito entre aparelho e banco sem sobrescrever
     silenciosamente.

   Não acessa localStorage, rede nem o estado global S. Quem chama decide
   o que fazer com o resultado. */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.CE_V2_DATA = api;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";

  var SCHEMA = 2;
  var MAX_BYTES = 50 * 1024 * 1024; // backups com imagens em base64 podem ser grandes
  var MAX_DEPTH = 40;
  var MAX_NODES = 200000;
  var DANGEROUS = { __proto__: 1, prototype: 1, constructor: 1 };
  var PALETTE = [
    "#6C5CE7", "#00A878", "#E8478B", "#2D8CFF", "#F59E0B",
    "#14B8A6", "#EF4444", "#C026D3", "#84CC16", "#64748B",
  ];
  var SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
  var HEX = /^#[0-9a-fA-F]{6}$/;
  var DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

  function fail(code, message) {
    var e = new Error(message);
    e.code = code;
    return e;
  }
  function isPlainObject(v) {
    return !!v && typeof v === "object" && !Array.isArray(v);
  }
  function byteLength(text) {
    if (typeof TextEncoder !== "undefined")
      return new TextEncoder().encode(text).length;
    return unescape(encodeURIComponent(text)).length;
  }

  /* Clona removendo chaves perigosas e valores não-JSON. Não usa
     Object.assign com dados do arquivo, então não polui protótipos. */
  function sanitize(value, depth, counter) {
    depth = depth || 0;
    counter = counter || { n: 0 };
    if (++counter.n > MAX_NODES)
      throw fail("too-complex", "O arquivo é complexo demais para importar com segurança.");
    if (depth > MAX_DEPTH)
      throw fail("too-deep", "O arquivo tem níveis demais de profundidade.");
    if (value === null) return null;
    var t = typeof value;
    if (t === "string" || t === "boolean") return value;
    if (t === "number") return Number.isFinite(value) ? value : null;
    if (Array.isArray(value)) {
      var out = new Array(value.length);
      for (var i = 0; i < value.length; i++)
        out[i] = sanitize(value[i], depth + 1, counter);
      return out;
    }
    if (isPlainObject(value)) {
      var obj = {};
      Object.keys(value).forEach(function (k) {
        if (DANGEROUS[k]) return;
        obj[k] = sanitize(value[k], depth + 1, counter);
      });
      return obj;
    }
    return null;
  }

  function safeId(value, fallback, used) {
    var id = typeof value === "string" && SAFE_ID.test(value) ? value : fallback;
    var base = id, n = 2;
    while (used[id]) id = base + "-" + n++;
    used[id] = 1;
    return id;
  }
  function cleanText(value, fallback, max) {
    var s = typeof value === "string" ? value.trim() : "";
    if (!s) s = fallback;
    return s.slice(0, max || 500);
  }
  function cleanDays(days) {
    var out = {};
    if (!isPlainObject(days)) return out;
    Object.keys(days).forEach(function (k) {
      var v = Number(days[k]);
      if (DATE_KEY.test(k) && Number.isFinite(v) && v >= 0)
        out[k] = Math.min(v, 24 * 60);
    });
    return out;
  }
  function cleanSessions(sessions) {
    if (!Array.isArray(sessions)) return [];
    return sessions.filter(function (q) {
      return (
        Array.isArray(q) &&
        typeof q[0] === "string" &&
        typeof q[1] === "string" &&
        !Number.isNaN(Date.parse(q[0])) &&
        !Number.isNaN(Date.parse(q[1]))
      );
    });
  }

  /* Normalização defensiva: preserva todos os campos conhecidos e
     desconhecidos do estado (o app tem muitos módulos), mas garante os
     campos que entram em HTML/atributos (id, color) e as estruturas que
     o restante do código assume (subjects/topics/days/sessions/goals). */
  function normalizeState(input) {
    if (!isPlainObject(input) || !Array.isArray(input.subjects))
      throw fail(
        "invalid-state",
        "Arquivo inválido: não encontrei a lista de matérias (subjects) deste app."
      );
    /* Serialização completa primeiro, igual à gravação no aparelho:
       respeita toJSON de módulos (ex.: Faculdade expõe `arch` só no
       toJSON, com enumerable:false). Sem isto, sanitize() copiava só
       Object.keys e o arquivamento sumia do hash e do envio ao banco.
       Depois da serialização, sanitize/normalize continuam removendo
       apenas chaves perigosas e ajustando estruturas conhecidas;
       campos futuros/desconhecidos atravessam a ida e a volta. */
    var serialized;
    try {
      serialized = JSON.parse(JSON.stringify(input));
    } catch (e) {
      throw fail("invalid-state", "Estado inválido: não foi possível serializar os dados.");
    }
    var state = sanitize(serialized);
    var usedSubjects = {};
    var warnings = [];
    state.subjects = state.subjects
      .filter(isPlainObject)
      .map(function (s, i) {
        var before = s.id;
        s.id = safeId(s.id, "materia-" + (i + 1), usedSubjects);
        if (before !== s.id)
          warnings.push("Um identificador de matéria foi ajustado para uso seguro.");
        s.name = cleanText(s.name, "Matéria sem nome", 120);
        if (!HEX.test(s.color || "")) {
          s.color = PALETTE[i % PALETTE.length];
          warnings.push("Uma cor de matéria inválida foi substituída pela cor padrão.");
        }
        s.days = cleanDays(s.days);
        s.sessions = cleanSessions(s.sessions);
        s.goals = Array.isArray(s.goals) ? s.goals.filter(isPlainObject) : [];
        var usedTopics = {};
        s.topics = (Array.isArray(s.topics) ? s.topics : [])
          .filter(isPlainObject)
          .map(function (x, j) {
            x.id = safeId(x.id, "tarefa-" + (i + 1) + "-" + (j + 1), usedTopics);
            x.name = cleanText(x.name, "Tarefa sem nome", 500);
            if (x.date != null && !DATE_KEY.test(String(x.date))) delete x.date;
            if (x.doneAt != null && !DATE_KEY.test(String(x.doneAt))) delete x.doneAt;
            return x;
          });
        return s;
      });
    ["log", "rw", "mg", "rev"].forEach(function (k) {
      if (state[k] != null && !Array.isArray(state[k])) state[k] = [];
    });
    return { state: state, warnings: unique(warnings) };
  }
  function unique(list) {
    return list.filter(function (x, i) { return list.indexOf(x) === i; });
  }

  function validImageDataUrl(v) {
    return (
      typeof v === "string" &&
      /^data:image\/(png|jpe?g|gif|webp|avif);base64,[A-Za-z0-9+/=]+$/.test(v)
    );
  }
  function extractImages(raw) {
    var images = {};
    var warnings = [];
    if (isPlainObject(raw)) {
      Object.keys(raw).forEach(function (id) {
        if (!SAFE_ID.test(id)) {
          warnings.push("Uma imagem com identificador inválido foi ignorada.");
          return;
        }
        if (validImageDataUrl(raw[id])) images[id] = raw[id];
        else warnings.push("Uma imagem em formato não reconhecido foi ignorada.");
      });
    }
    return { images: images, warnings: unique(warnings) };
  }

  function summarize(state) {
    var topics = 0, done = 0, sessions = 0, dayEntries = 0, minutes = 0;
    var dates = [];
    (state.subjects || []).forEach(function (s) {
      (s.topics || []).forEach(function (x) {
        topics++;
        if (x.done) done++;
        if (x.date) dates.push(x.date);
        if (x.doneAt) dates.push(x.doneAt);
      });
      sessions += (s.sessions || []).length;
      Object.keys(s.days || {}).forEach(function (k) {
        dayEntries++;
        minutes += Number(s.days[k]) || 0;
        dates.push(k);
      });
    });
    dates.sort();
    var notes = 0;
    if (isPlainObject(state.notas) && Array.isArray(state.notas.items))
      notes = state.notas.items.length;
    else if (Array.isArray(state.notas)) notes = state.notas.length;
    var elos = isPlainObject(state.elos) ? state.elos : {};
    var elosEarned = Number(elos.g) || 0;
    var elosSpent = Number(elos.s) || 0;
    return {
      subjects: (state.subjects || []).length,
      topics: topics,
      tasks: topics,
      doneTopics: done,
      pendingTopics: topics - done,
      sessions: sessions,
      studyDays: dayEntries,
      studyMinutes: Math.round(minutes),
      notes: notes,
      /* XP é derivado das sessões/streak pelo app (xpRun), não um campo
         guardado; por isso a prévia mostra minutos/sessões e os elos,
         que são saldos guardados. */
      elosEarned: Math.round(elosEarned),
      elosSpent: Math.round(elosSpent),
      elosBalance: Math.floor(elosEarned - elosSpent + 1e-9),
      shopPurchases:
        isPlainObject(state.shop) && Array.isArray(state.shop.buy)
          ? state.shop.buy.length
          : 0,
      awardYears:
        isPlainObject(state.aw) && isPlainObject(state.aw.res)
          ? Object.keys(state.aw.res).length
          : 0,
      firstDate: dates.length ? dates[0] : null,
      lastDate: dates.length ? dates[dates.length - 1] : null,
    };
  }

  /* Aceita:
     1) backup direto: { subjects: [...], _imgs?: {...} }
     2) envelope da nuvem: { v, savedAt, imgs: [ids], data: { subjects } }
     3) variações razoáveis: { data: {...} }, { state: {...} },
        { backup: {...} } e envelope dentro de envelope (1 nível). */
  function unwrap(parsed) {
    if (!isPlainObject(parsed)) return null;
    if (Array.isArray(parsed.subjects))
      return { format: "backup-direto", state: parsed, savedAt: null, imageIds: [] };
    var keys = ["data", "state", "backup"];
    for (var i = 0; i < keys.length; i++) {
      var inner = parsed[keys[i]];
      if (isPlainObject(inner) && Array.isArray(inner.subjects)) {
        return {
          format: keys[i] === "data" ? "envelope-nuvem" : "envelope-" + keys[i],
          state: inner,
          savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : null,
          imageIds: Array.isArray(parsed.imgs)
            ? parsed.imgs.filter(function (id) { return SAFE_ID.test(String(id)); })
            : [],
        };
      }
      if (isPlainObject(inner)) {
        var nested = unwrap(inner);
        if (nested) {
          nested.format = "envelope-aninhado";
          if (!nested.savedAt && typeof parsed.savedAt === "string")
            nested.savedAt = parsed.savedAt;
          return nested;
        }
      }
    }
    return null;
  }

  function parseImport(input, options) {
    options = options || {};
    var maxBytes = options.maxBytes || MAX_BYTES;
    var parsed = input;
    if (typeof input === "string") {
      if (byteLength(input) > maxBytes)
        throw fail("too-large", "O arquivo é grande demais (limite de " + Math.round(maxBytes / 1048576) + " MB).");
      try {
        parsed = JSON.parse(input);
      } catch (e) {
        throw fail("invalid-json", "O arquivo não é um JSON válido.");
      }
    } else if (input && typeof input.size === "number" && input.size > maxBytes) {
      throw fail("too-large", "O arquivo é grande demais.");
    }
    var found = unwrap(parsed);
    if (!found)
      throw fail(
        "invalid-backup",
        "Arquivo inválido. Escolha um backup .json do Corrente de Estudos ou o corrente-save.json da nuvem."
      );
    var rawImages = found.state._imgs;
    var normalized = normalizeState(found.state);
    var state = normalized.state;
    delete state._imgs;
    var extracted = extractImages(rawImages);
    return {
      ok: true,
      format: found.format,
      savedAt: found.savedAt,
      imageIds: found.imageIds,
      images: extracted.images,
      state: state,
      summary: summarize(state),
      warnings: normalized.warnings.concat(extracted.warnings),
    };
  }

  function stableStringify(value) {
    if (value === null || typeof value !== "object") return JSON.stringify(value);
    if (Array.isArray(value))
      return "[" + value.map(stableStringify).join(",") + "]";
    return (
      "{" +
      Object.keys(value)
        .sort()
        .map(function (k) { return JSON.stringify(k) + ":" + stableStringify(value[k]); })
        .join(",") +
      "}"
    );
  }
  function hashState(state) {
    var text = stableStringify(state || {});
    var h1 = 0x811c9dc5, h2 = 0x01000193;
    for (var i = 0; i < text.length; i++) {
      h1 ^= text.charCodeAt(i);
      h1 = Math.imul(h1, 0x01000193);
      h2 = Math.imul(h2 ^ text.charCodeAt(i), 0x85ebca6b);
    }
    return (
      ("00000000" + (h1 >>> 0).toString(16)).slice(-8) +
      ("00000000" + (h2 >>> 0).toString(16)).slice(-8) +
      ":" + text.length
    );
  }

  /* Hash canônico para sincronização: normaliza antes de comparar, para
     que diferenças só de representação (ordem de chaves, _v2, imagens
     embutidas, ajustes da migração) não virem "conflito" entre aparelhos. */
  function canonicalHash(state) {
    return hashState(canonicalState(state));
  }
  function canonicalState(state) {
    var normalized = normalizeState(state).state;
    delete normalized._imgs;
    delete normalized._v2;
    // Campos voláteis de relógio do aparelho: mudam a cada tick de 15s
    // (idTick) sem ação do usuário. Se entrarem na comparação, cada
    // aparelho "muda" o estado o tempo todo, gera conflito e pode
    // sobrescrever mudança real do outro (ex.: Ocupado/Fora sumindo).
    if (normalized.idl && typeof normalized.idl === "object") {
      delete normalized.idl.last;
      // Ocupado/Fora vive no registro separado de presença
      // (corrente_presence); fora do estado sincronizado, nenhuma
      // sincronização do pacote inteiro consegue apagá-lo.
      delete normalized.idl.aw;
    }
    return normalized;
  }

  /* Decisão de sincronização. `baseHash` é o hash da última versão que
     aparelho e banco tinham em comum. Sem base conhecida e com conteúdo
     diferente dos dois lados, o resultado é conflito — nunca sobrescreve
     em silêncio. */
  function decideSync(input) {
    input = input || {};
    var localHash = input.localHash || null;
    var remoteHash = input.remoteHash || null;
    var baseHash = input.baseHash || null;
    if (!remoteHash) return { action: "push", reason: "sem-versao-no-banco" };
    if (localHash && localHash === remoteHash)
      return { action: "none", reason: "iguais" };
    var localChanged = !!localHash && localHash !== baseHash;
    var remoteChanged = remoteHash !== baseHash;
    if (localChanged && remoteChanged)
      return { action: "conflict", reason: "ambos-alterados" };
    if (remoteChanged && !localChanged)
      return { action: "pull", reason: "banco-mais-novo" };
    if (localChanged && !remoteChanged)
      return { action: "push", reason: "aparelho-mais-novo" };
    return { action: "conflict", reason: "sem-base-comum" };
  }


  /* Comparação para fins de cobrança automática: stk.bal é saldo
     derivado que muda junto com a cobrança; ignorá-lo evita que ele
     quebre a detecção de "diferença só de cobrança". */
  function cmpIdleValue(key, value) {
    if (key === "stk" && value && typeof value === "object") {
      var copy = Object.assign({}, value);
      delete copy.bal;
      return JSON.stringify(copy);
    }
    return JSON.stringify(value);
  }
  /* true se local e remoto diferem apenas pela cobrança automática de
     ociosidade (idl/lz/ch, com stk.bal ignorado). Nesse caso o pull é
     seguro: o Ocupado/Fora não está mais no estado sincronizado
     (presença separada) e applyState preserva o aw local. */
  function isIdleOnlyDiff(localState, remoteState) {
    var local = canonicalState(localState);
    var remote = canonicalState(remoteState);
    var idleKeys = { idl: 1, lz: 1, ch: 1 };
    var diff = Object.keys(Object.assign({}, local, remote)).filter(
      function (k) {
        return cmpIdleValue(k, local[k]) !== cmpIdleValue(k, remote[k]);
      }
    );
    return (
      diff.length > 0 &&
      diff.every(function (k) { return idleKeys[k]; })
    );
  }

  /* Decisão pura da vigia entre aparelhos: vale disparar a
     sincronização normal agora? Só quando o banco avançou além da
     revisão conhecida (mudança de outro aparelho), com sessão, online,
     aba visível, ninguém digitando num campo (o pull redesenha a tela
     e apagaria texto ainda não salvo) e nenhuma rodada em andamento.
     Conflito já pendente na mesma revisão não redispara; se o banco
     avançou além dele, sincroniza para mostrar o conflito atual.
     Quem decide baixar/conflitar continua sendo o syncNow. */
  function watcherShouldSync(input) {
    input = input || {};
    if (!input.hasSession || !input.online || !input.visible) return false;
    if (input.syncing || input.resolving || input.editing) return false;
    var remote = Number(input.remoteRevision) || 0;
    var known = Number(input.knownRevision) || 0;
    if (remote <= known) return false;
    var pending = Number(input.pendingRevision) || 0;
    if (pending && remote <= pending) return false;
    return true;
  }

  function makeExport(state, images) {
    var normalized = normalizeState(state).state;
    delete normalized._imgs;
    var out = {};
    Object.keys(normalized).forEach(function (k) { out[k] = normalized[k]; });
    out._v2 = { schema: SCHEMA, exportedAt: new Date().toISOString() };
    if (images && Object.keys(images).length) out._imgs = images;
    return out;
  }

  return {
    SCHEMA: SCHEMA,
    MAX_BYTES: MAX_BYTES,
    parseImport: parseImport,
    normalizeState: normalizeState,
    summarize: summarize,
    sanitize: sanitize,
    hashState: hashState,
    canonicalHash: canonicalHash,
    canonicalState: canonicalState,
    decideSync: decideSync,
    cmpIdleValue: cmpIdleValue,
    isIdleOnlyDiff: isIdleOnlyDiff,
    watcherShouldSync: watcherShouldSync,
    makeExport: makeExport,
    validImageDataUrl: validImageDataUrl,
  };
});
