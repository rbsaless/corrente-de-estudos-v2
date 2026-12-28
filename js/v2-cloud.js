/* ===== Corrente de Estudos v2 — banco online opcional (Supabase) =====
   Local-first: sem configuração em js/v2-config.js, nada aqui roda e o
   aplicativo continua local, sem login.

   Com configuração:
   - login por e-mail (magic link) pelo Supabase Auth — caminho escolhido;
   - login com GitHub (um toque) e login por e-mail como alternativa;
   login com Google continua no código como opção futura;
   - um registro por usuário na tabela corrente_state (estado em JSONB);
   - leitura/gravação pela API REST (PostgREST), sem biblioteca externa;
   - quem protege os dados são as regras RLS do banco (docs/banco-de-dados.md);
     a chave anon é pública por desenho e a service_role nunca entra aqui;
   - conflito nunca é resolvido em silêncio: se aparelho e banco mudaram
     desde a última versão comum, a sincronização para e pede escolha.

   A sessão fica em localStorage. Isso é o padrão de apps estáticos, mas
   significa que um XSS poderia lê-la — por isso a importação JSON é
   validada/escapada e as limitações estão documentadas. */
(function (root, factory) {
  "use strict";
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.CE_V2_CLOUD = api;
})(typeof window !== "undefined" ? window : null, function (root) {
  "use strict";

  var SESSION_KEY = "corrente-v2-supabase-session";
  var META_KEY = "corrente-v2-sync-meta";
  var MAX_CLOUD_BYTES = 8 * 1024 * 1024;
  var lastAuthError = null;

  function config() {
    var c = (root && root.CE_V2_CONFIG) || {};
    var url = String(c.supabaseUrl || "").trim().replace(/\/+$/, "");
    var anonKey = String(c.supabaseAnonKey || "").trim();
    var table = /^[A-Za-z_][A-Za-z0-9_]*$/.test(c.table || "")
      ? c.table
      : "corrente_state";
    return { url: url, anonKey: anonKey, table: table };
  }
  function isConfigured() {
    var c = config();
    return /^https:\/\/[A-Za-z0-9.-]+$/.test(c.url) && c.anonKey.length >= 20;
  }
  function authorizeUrl(redirectTo, provider) {
    var c = config();
    return (
      c.url +
      "/auth/v1/authorize?provider=" +
      encodeURIComponent(provider || "google") +
      "&redirect_to=" +
      encodeURIComponent(redirectTo)
    );
  }
  function restUrl(query) {
    var c = config();
    return c.url + "/rest/v1/" + c.table + (query || "");
  }

  function normalizeEmail(email) {
    return String(email || "").trim().toLowerCase();
  }
  function isValidEmail(email) {
    var value = normalizeEmail(email);
    return (
      value.length >= 3 &&
      value.length <= 254 &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) &&
      value.indexOf("..") < 0
    );
  }
  function appRedirectUrl() {
    if (!root || !root.location) return "";
    return root.location.origin + root.location.pathname;
  }
  /* Monta o pedido do magic link sem fazer rede (testável). O corpo segue
     o formato do Supabase Auth (GoTrue) para POST /auth/v1/otp. */
  function buildMagicLinkRequest(email, redirectTo, configOverride) {
    var c = configOverride || config();
    var url = String(c.url || c.supabaseUrl || "").trim().replace(/\/+$/, "");
    var anonKey = String(c.anonKey || c.supabaseAnonKey || "").trim();
    var redirect = redirectTo || appRedirectUrl();
    return {
      // O GoTrue lê o destino do magic link no parâmetro redirect_to
      // da URL do pedido; sem ele, o retorno cai na Site URL do projeto.
      url:
        url +
        "/auth/v1/otp?redirect_to=" +
        encodeURIComponent(redirect),
      options: {
        method: "POST",
        headers: {
          apikey: anonKey,
          Authorization: "Bearer " + anonKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: normalizeEmail(email),
          create_user: true,
          options: {
            email_redirect_to: redirect,
          },
        }),
      },
    };
  }

  function storage() {
    try {
      return root && root.localStorage ? root.localStorage : null;
    } catch (e) {
      return null;
    }
  }
  function readJson(key) {
    var st = storage();
    if (!st) return null;
    try {
      return JSON.parse(st.getItem(key) || "null");
    } catch (e) {
      return null;
    }
  }
  function writeJson(key, value) {
    var st = storage();
    if (!st) return;
    try {
      if (value == null) st.removeItem(key);
      else st.setItem(key, JSON.stringify(value));
    } catch (e) {}
  }
  function getSession() {
    var s = readJson(SESSION_KEY);
    // A sessão recém-chegada do link/Google ainda não tem user (vem null
    // no retorno); quem preenche é ensureUser(). Exigir user.id aqui
    // descartava a sessão logo após o login.
    return s && s.access_token ? s : null;
  }
  function getMeta() {
    return readJson(META_KEY) || {};
  }
  function setMeta(patch) {
    var meta = Object.assign({}, getMeta(), patch || {});
    writeJson(META_KEY, meta);
    return meta;
  }

  function authErrorMessage(params) {
    var code = String(params.get("error_code") || "");
    var description = String(params.get("error_description") || "");
    if (
      code === "otp_expired" ||
      /expired|invalid/i.test(description)
    )
      return "O link de entrada expirou ou já foi usado. Peça um novo link pelo e-mail.";
    if (code === "access_denied" || params.get("error") === "access_denied")
      return "A entrada pelo link foi recusada. Peça um novo link e tente de novo.";
    return "Não consegui concluir a entrada pelo link. Peça um novo link e tente de novo.";
  }
  /* Interpreta a volta do Supabase Auth no fragmento da URL. Serve tanto
     para o magic link (type=magiclink) quanto para o Google (opção
     futura): sucesso traz #access_token=...; falha traz
     #error=...&error_code=...&error_description=... */
  function parseAuthCallback(hash) {
    var raw = String(hash || "").replace(/^#/, "");
    if (!raw) return null;
    var params = new URLSearchParams(raw);
    if (params.get("error") || params.get("error_code")) {
      return {
        session: null,
        type: params.get("type") || "",
        error: authErrorMessage(params),
        errorCode: params.get("error_code") || params.get("error") || "",
      };
    }
    var access = params.get("access_token");
    if (!access) return null;
    return {
      session: {
        access_token: access,
        refresh_token: params.get("refresh_token") || "",
        expires_at:
          Math.floor(Date.now() / 1000) +
          (parseInt(params.get("expires_in") || "3600", 10) || 3600),
        user: null,
      },
      type: params.get("type") || "",
      error: null,
      errorCode: "",
    };
  }
  function getLastAuthError() {
    return lastAuthError;
  }
  /* Volta do login (magic link ou Google): guardamos a sessão e limpamos
     a URL para o token não ficar no histórico/compartilhamento. Em erro,
     limpamos também e guardamos a mensagem para a interface mostrar. */
  function captureAuthCallback() {
    if (!root || !root.location) return null;
    var parsed = parseAuthCallback(root.location.hash || "");
    if (!parsed) return null;
    try {
      root.history.replaceState(
        null,
        "",
        root.location.pathname + root.location.search
      );
    } catch (e) {}
    if (parsed.error) {
      lastAuthError = parsed.error;
      return null;
    }
    lastAuthError = null;
    writeJson(SESSION_KEY, parsed.session);
    return parsed.session;
  }
  var captureOAuthCallback = captureAuthCallback;

  function headers(session, extra) {
    var c = config();
    return Object.assign(
      {
        apikey: c.anonKey,
        Authorization: "Bearer " + (session ? session.access_token : c.anonKey),
        "Content-Type": "application/json",
      },
      extra || {}
    );
  }
  async function request(url, options) {
    var r = await fetch(url, options || {});
    var text = await r.text();
    var body = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch (e) {}
    if (!r.ok) {
      var msg =
        (body && (body.message || body.msg || body.error_description || body.error)) ||
        "Erro " + r.status + " ao falar com o banco online.";
      var err = new Error(msg);
      err.status = r.status;
      throw err;
    }
    return body;
  }

  async function refreshSession(session) {
    if (!session || !session.refresh_token) return session;
    if (session.expires_at && session.expires_at * 1000 > Date.now() + 60000)
      return session;
    var c = config();
    var body = await request(c.url + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      headers: headers(null),
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    });
    var next = {
      access_token: body.access_token,
      refresh_token: body.refresh_token || session.refresh_token,
      expires_at:
        Math.floor(Date.now() / 1000) + (body.expires_in || 3600),
      user: body.user || session.user,
    };
    writeJson(SESSION_KEY, next);
    return next;
  }
  async function ensureUser(session) {
    session = await refreshSession(session);
    if (session && session.user && session.user.id) return session;
    var c = config();
    var user = await request(c.url + "/auth/v1/user", {
      headers: headers(session),
    });
    session.user = user;
    writeJson(SESSION_KEY, session);
    return session;
  }
  async function currentSession() {
    var s = getSession() || captureAuthCallback();
    if (!s) return null;
    try {
      return await ensureUser(s);
    } catch (e) {
      if (e.status === 401 || e.status === 403) writeJson(SESSION_KEY, null);
      throw e;
    }
  }
  function magicLinkError(err) {
    var msg = String((err && err.message) || "");
    var status = err && err.status;
    if (status === 429 || /rate limit|too many/i.test(msg))
      return new Error(
        "Muitos links pedidos em pouco tempo. Aguarde alguns minutos e tente de novo."
      );
    if (/signups? (are )?not allowed|signup.*disabled/i.test(msg))
      return new Error(
        "Novos cadastros por e-mail estão desativados no banco online."
      );
    if (/redirect/i.test(msg))
      return new Error(
        "A URL de retorno do aplicativo não está liberada no banco online."
      );
    if (/invalid.*email|email.*invalid|unable to validate email/i.test(msg))
      return new Error("Confira o e-mail digitado e tente de novo.");
    var translated = new Error(
      "Não consegui enviar o link de entrada. Confira a internet e tente de novo."
    );
    translated.status = status;
    return translated;
  }
  async function sendMagicLink(email, redirectTo) {
    var value = normalizeEmail(email);
    if (!isValidEmail(value))
      throw new Error("Digite um e-mail válido para receber o link de entrada.");
    if (!isConfigured())
      throw new Error("Banco online ainda não configurado (js/v2-config.js).");
    var req = buildMagicLinkRequest(value, redirectTo || appRedirectUrl());
    try {
      await request(req.url, req.options);
    } catch (e) {
      throw magicLinkError(e);
    }
    return { email: value };
  }
  function loginProvider(provider) {
    if (!isConfigured())
      throw new Error("Banco online ainda não configurado (js/v2-config.js).");
    var redirect =
      root.location.origin + root.location.pathname;
    root.location.assign(authorizeUrl(redirect, provider));
  }
  function loginGoogle() { loginProvider("google"); }
  function loginGitHub() { loginProvider("github"); }
  async function logout() {
    var s = getSession();
    writeJson(SESSION_KEY, null);
    if (s && isConfigured()) {
      try {
        await fetch(config().url + "/auth/v1/logout", {
          method: "POST",
          headers: headers(s),
        });
      } catch (e) {}
    }
  }

  async function fetchRemote(session) {
    var rows = await request(
      restUrl("?select=user_id,state,revision,updated_at&limit=1"),
      { headers: headers(session) }
    );
    return Array.isArray(rows) && rows.length ? rows[0] : null;
  }
  /* Consulta enxuta da vigia entre aparelhos: só revision/updated_at,
     sem baixar o estado inteiro. Erro é lançado para quem chama
     degradar em silêncio e tentar no próximo ciclo. */
  async function fetchRevision(session) {
    var rows = await request(
      restUrl("?select=revision,updated_at&limit=1"),
      { headers: headers(session) }
    );
    return Array.isArray(rows) && rows.length ? rows[0] : null;
  }
  function revisionConflictError() {
    var err = new Error(
      "O banco mudou durante a gravação; nada foi sobrescrito."
    );
    err.code = "revision-conflict";
    err.revisionConflict = true;
    return err;
  }
  /* Gravação com compare-and-swap por revision: se já existe linha,
     PATCH filtrando user_id E a revision lida. Se o banco avançou no
     meio (outro aparelho, outra aba ou escrita atrasada), o PATCH volta
     0 linhas e nada é sobrescrito — quem chama relê e decide de novo.
     Sem linha remota (expectedRevision null), insert normal; se outra
     gravação criou a linha no meio, o insert falha e vira o mesmo
     sinal de conflito de revision. */
  async function pushRemote(session, state, revision, expectedRevision) {
    var payload = JSON.stringify(state);
    if (payload.length > MAX_CLOUD_BYTES)
      throw new Error(
        "O estado está grande demais para o banco online (" +
          Math.round(payload.length / 1048576) +
          " MB). Use o backup JSON/Google Drive para as imagens e tente de novo."
      );
    var body = JSON.stringify({
      state: state,
      revision: revision,
      updated_at: new Date().toISOString(),
    });
    var rows;
    if (expectedRevision == null) {
      try {
        rows = await request(restUrl(""), {
          method: "POST",
          headers: headers(session, { Prefer: "return=representation" }),
          body: JSON.stringify(
            Object.assign({ user_id: session.user.id }, JSON.parse(body))
          ),
        });
      } catch (e) {
        if (e && (e.status === 409 || e.status === 400))
          throw revisionConflictError();
        throw e;
      }
    } else {
      rows = await request(
        restUrl(
          "?user_id=eq." +
            encodeURIComponent(session.user.id) +
            "&revision=eq." +
            encodeURIComponent(expectedRevision)
        ),
        {
          method: "PATCH",
          headers: headers(session, { Prefer: "return=representation" }),
          body: body,
        }
      );
      if (!Array.isArray(rows) || !rows.length)
        throw revisionConflictError();
    }
    return Array.isArray(rows) && rows.length ? rows[0] : null;
  }
  /* Registro separado do Ocupado/Fora (corrente_presence): só muda no
     clique. Erro aqui (ex.: tabela ainda não criada) é lançado para quem
     chama degradar com segurança, sem quebrar a sincronização principal. */
  function presenceUrl(query) {
    var c = config();
    return c.url + "/rest/v1/corrente_presence" + (query || "");
  }
  async function fetchPresence(session) {
    var rows = await request(
      presenceUrl("?select=user_id,aw_since,updated_at&limit=1"),
      { headers: headers(session) }
    );
    return Array.isArray(rows) && rows.length ? rows[0] : null;
  }
  async function pushPresence(session, awSinceMs) {
    var rows = await request(presenceUrl("?on_conflict=user_id"), {
      method: "POST",
      headers: headers(session, {
        Prefer: "resolution=merge-duplicates,return=representation",
      }),
      body: JSON.stringify({
        user_id: session.user.id,
        aw_since: awSinceMs ? new Date(awSinceMs).toISOString() : null,
        updated_at: new Date().toISOString(),
      }),
    });
    return Array.isArray(rows) && rows.length ? rows[0] : null;
  }
  /* Cópias de segurança automáticas e IMUTÁVEIS (app_backups,
     compartilhada com o Velora; aqui sempre app='corrente', sem policy
     de UPDATE no banco). Só insert e delete de retenção — nada de
     upsert: daily é único por dia (índice parcial) e cada
     pré-restauração é uma linha nova. Mesmo padrão da presença:
     REST puro, erro lançado para quem chama degradar em silêncio se a
     tabela ainda não existir — backup nunca pode quebrar a
     sincronização principal. Quem decide quando gravar/limpar/
     restaurar é js/v2-backup.js. */
  function backupsUrl(query) {
    var c = config();
    return c.url + "/rest/v1/app_backups" + (query || "");
  }
  function ownBackupsFilter(session) {
    return (
      "user_id=eq." +
      encodeURIComponent(session.user.id) +
      "&app=eq.corrente"
    );
  }
  /* Existe cópia deste dia/tipo? Consulta enxuta, sem baixar o estado. */
  async function fetchBackupForDay(session, day, kind) {
    var rows = await request(
      backupsUrl(
        "?select=id,day,kind,revision,hash,created_at&" +
          ownBackupsFilter(session) +
          "&day=eq." +
          encodeURIComponent(day) +
          "&kind=eq." +
          encodeURIComponent(kind) +
          "&limit=1"
      ),
      { headers: headers(session) }
    );
    return Array.isArray(rows) && rows.length ? rows[0] : null;
  }
  /* Lista para a tela de restaurar: só metadados, da mais nova para a
     mais antiga. O estado inteiro só é baixado ao restaurar. */
  async function fetchBackups(session) {
    var rows = await request(
      backupsUrl(
        "?select=id,day,kind,revision,hash,created_at&" +
          ownBackupsFilter(session) +
          "&order=created_at.desc&limit=200"
      ),
      { headers: headers(session) }
    );
    return Array.isArray(rows) ? rows : [];
  }
  async function fetchBackupById(session, id) {
    var rows = await request(
      backupsUrl(
        "?select=id,day,kind,revision,hash,created_at,state&" +
          ownBackupsFilter(session) +
          "&id=eq." +
          encodeURIComponent(id) +
          "&limit=1"
      ),
      { headers: headers(session) }
    );
    return Array.isArray(rows) && rows.length ? rows[0] : null;
  }
  /* Insert puro, sempre: daily colidindo com a de outro aparelho bate
     no índice parcial único (user_id,app,day) e volta 409 para quem
     chama tratar como sucesso idempotente; pré-restauração sempre
     entra como linha nova, sem sobrescrever nenhuma anterior. */
  async function insertBackup(session, row) {
    var rows = await request(backupsUrl(""), {
      method: "POST",
      headers: headers(session, { Prefer: "return=representation" }),
      body: JSON.stringify(row),
    });
    return Array.isArray(rows) && rows.length ? rows[0] : null;
  }
  /* Retenção: apaga exatamente os ids que js/v2-backup.js escolheu
     (daily e pré-restauração com mais de 14 dias, nunca a única cópia),
     sempre filtrando usuário + app='corrente' além da RLS. */
  async function deleteBackupsByIds(session, ids) {
    var list = (Array.isArray(ids) ? ids : []).filter(Boolean);
    if (!list.length) return true;
    await request(
      backupsUrl(
        "?" +
          ownBackupsFilter(session) +
          "&id=in.(" +
          list.map(function (id) { return encodeURIComponent(id); }).join(",") +
          ")"
      ),
      {
        method: "DELETE",
        headers: headers(session, { Prefer: "return=minimal" }),
      }
    );
    return true;
  }
  return {
    config: config,
    isConfigured: isConfigured,
    authorizeUrl: authorizeUrl,
    restUrl: restUrl,
    normalizeEmail: normalizeEmail,
    isValidEmail: isValidEmail,
    buildMagicLinkRequest: buildMagicLinkRequest,
    parseAuthCallback: parseAuthCallback,
    captureAuthCallback: captureAuthCallback,
    captureOAuthCallback: captureOAuthCallback,
    getLastAuthError: getLastAuthError,
    currentSession: currentSession,
    getSession: getSession,
    sendMagicLink: sendMagicLink,
    loginGoogle: loginGoogle,
    loginGitHub: loginGitHub,
    logout: logout,
    fetchRemote: fetchRemote,
    fetchRevision: fetchRevision,
    pushRemote: pushRemote,
    fetchPresence: fetchPresence,
    pushPresence: pushPresence,
    fetchBackupForDay: fetchBackupForDay,
    fetchBackups: fetchBackups,
    fetchBackupById: fetchBackupById,
    insertBackup: insertBackup,
    deleteBackupsByIds: deleteBackupsByIds,
    getMeta: getMeta,
    setMeta: setMeta,
    SESSION_KEY: SESSION_KEY,
    META_KEY: META_KEY,
  };
});
