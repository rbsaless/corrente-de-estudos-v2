/* ===== Corrente de Estudos v2 — banco online opcional (Supabase) =====
   Local-first: sem configuração em js/v2-config.js, nada aqui roda e o
   aplicativo continua local, sem login.

   Com configuração:
   - login com Google pelo Supabase Auth (redirecionamento);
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
  function authorizeUrl(redirectTo) {
    var c = config();
    return (
      c.url +
      "/auth/v1/authorize?provider=google&redirect_to=" +
      encodeURIComponent(redirectTo)
    );
  }
  function restUrl(query) {
    var c = config();
    return c.url + "/rest/v1/" + c.table + (query || "");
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
    return s && s.access_token && s.user && s.user.id ? s : null;
  }
  function getMeta() {
    return readJson(META_KEY) || {};
  }
  function setMeta(patch) {
    var meta = Object.assign({}, getMeta(), patch || {});
    writeJson(META_KEY, meta);
    return meta;
  }

  /* Volta do login Google: o Supabase entrega os tokens no fragmento
     (#access_token=...). Guardamos a sessão e limpamos a URL para o
     token não ficar no histórico/compartilhamento. */
  function captureOAuthCallback() {
    if (!root || !root.location) return null;
    var hash = String(root.location.hash || "");
    if (hash.indexOf("access_token=") < 0) return null;
    var params = new URLSearchParams(hash.slice(1));
    var access = params.get("access_token");
    if (!access) return null;
    var session = {
      access_token: access,
      refresh_token: params.get("refresh_token") || "",
      expires_at:
        Math.floor(Date.now() / 1000) +
        (parseInt(params.get("expires_in") || "3600", 10) || 3600),
      user: null,
    };
    writeJson(SESSION_KEY, session);
    try {
      root.history.replaceState(
        null,
        "",
        root.location.pathname + root.location.search
      );
    } catch (e) {}
    return session;
  }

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
    var s = getSession() || captureOAuthCallback();
    if (!s) return null;
    try {
      return await ensureUser(s);
    } catch (e) {
      if (e.status === 401 || e.status === 403) writeJson(SESSION_KEY, null);
      throw e;
    }
  }
  function loginGoogle() {
    if (!isConfigured())
      throw new Error("Banco online ainda não configurado (js/v2-config.js).");
    var redirect =
      root.location.origin + root.location.pathname;
    root.location.assign(authorizeUrl(redirect));
  }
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
  async function pushRemote(session, state, revision) {
    var payload = JSON.stringify(state);
    if (payload.length > MAX_CLOUD_BYTES)
      throw new Error(
        "O estado está grande demais para o banco online (" +
          Math.round(payload.length / 1048576) +
          " MB). Use o backup JSON/Google Drive para as imagens e tente de novo."
      );
    var rows = await request(restUrl("?on_conflict=user_id"), {
      method: "POST",
      headers: headers(session, {
        Prefer: "resolution=merge-duplicates,return=representation",
      }),
      body: JSON.stringify({
        user_id: session.user.id,
        state: state,
        revision: revision,
        updated_at: new Date().toISOString(),
      }),
    });
    return Array.isArray(rows) && rows.length ? rows[0] : null;
  }

  return {
    config: config,
    isConfigured: isConfigured,
    authorizeUrl: authorizeUrl,
    restUrl: restUrl,
    captureOAuthCallback: captureOAuthCallback,
    currentSession: currentSession,
    getSession: getSession,
    loginGoogle: loginGoogle,
    logout: logout,
    fetchRemote: fetchRemote,
    pushRemote: pushRemote,
    getMeta: getMeta,
    setMeta: setMeta,
    SESSION_KEY: SESSION_KEY,
    META_KEY: META_KEY,
  };
});
