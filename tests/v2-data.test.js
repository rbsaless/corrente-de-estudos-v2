/* Testes da camada v2 — rode com: node tests/v2-data.test.js
   Sem dependências. Fixtures sintéticas, nenhum dado pessoal. */
"use strict";
const assert = require("node:assert");
const D = require("../js/v2-data.js");
const CLOUD = require("../js/v2-cloud.js");

let passed = 0;
const pending = [];
let asyncChain = Promise.resolve();
function test(name, fn) {
  // Testes assíncronos rodam em série: vários mockam global.fetch.
  const maybeAsync = fn.constructor.name === "AsyncFunction";
  if (maybeAsync) {
    asyncChain = asyncChain.then(fn).then(() => {
      passed++;
      console.log("ok - " + name);
    });
    pending.push(asyncChain);
    return;
  }
  const result = fn();
  passed++;
  console.log("ok - " + name);
}
function throwsCode(fn, code) {
  try {
    fn();
  } catch (e) {
    assert.strictEqual(e.code, code, "código de erro esperado: " + code);
    return;
  }
  assert.fail("deveria ter lançado erro " + code);
}

const direct = {
  subjects: [
    {
      id: "s1",
      name: "Cálculo <script>alert(1)</script>",
      color: "#6C5CE7",
      days: { "2026-12-01": 60, "2026-12-02": 30 },
      sessions: [["2026-12-01T10:00:00", "2026-12-01T11:00:00"]],
      topics: [
        { id: "t1", name: "Limites", done: true, date: "2026-12-01", doneAt: "2026-12-01" },
        { id: "t2", name: "Derivadas & integrais", done: false, date: "2026-12-10" },
      ],
      goals: [],
    },
    { id: "s2", name: "Inglês", color: "#00A878", days: {}, sessions: [], topics: [], goals: [] },
  ],
  elos: { g: 120, s: 20 },
  shop: { buy: [{ id: "x" }] },
  aw: { res: { 2025: {} } },
  notas: { items: [{ k: "p" }, { k: "p" }] },
  log: [],
};

test("backup direto é reconhecido e resumido", () => {
  const r = D.parseImport(JSON.stringify(direct));
  assert.strictEqual(r.format, "backup-direto");
  assert.strictEqual(r.summary.subjects, 2);
  assert.strictEqual(r.summary.topics, 2);
  assert.strictEqual(r.summary.doneTopics, 1);
  assert.strictEqual(r.summary.sessions, 1);
  assert.strictEqual(r.summary.studyDays, 2);
  assert.strictEqual(r.summary.studyMinutes, 90);
  assert.strictEqual(r.summary.elosBalance, 100);
  assert.strictEqual(r.summary.shopPurchases, 1);
  assert.strictEqual(r.summary.awardYears, 1);
  assert.strictEqual(r.summary.notes, 2);
  assert.strictEqual(r.summary.firstDate, "2026-12-01");
  assert.strictEqual(r.summary.lastDate, "2026-12-10");
});

test("envelope da nuvem (corrente-save.json) é reconhecido", () => {
  const envelope = {
    v: 1,
    savedAt: "2026-12-20T03:32:00.000Z",
    imgs: ["img1"],
    data: direct,
  };
  const r = D.parseImport(JSON.stringify(envelope));
  assert.strictEqual(r.format, "envelope-nuvem");
  assert.strictEqual(r.savedAt, "2026-12-20T03:32:00.000Z");
  assert.deepStrictEqual(r.imageIds, ["img1"]);
  assert.strictEqual(r.summary.subjects, 2);
});

test("variações de envelope são aceitas", () => {
  assert.strictEqual(D.parseImport({ state: direct }).format, "envelope-state");
  assert.strictEqual(
    D.parseImport({ data: { data: direct } }).format,
    "envelope-aninhado"
  );
});

test("JSON inválido, vazio e incompleto são rejeitados", () => {
  throwsCode(() => D.parseImport("{não é json"), "invalid-json");
  throwsCode(() => D.parseImport("{}"), "invalid-backup");
  throwsCode(() => D.parseImport('{"subjects":"não"}'), "invalid-backup");
  throwsCode(() => D.parseImport("[]"), "invalid-backup");
  throwsCode(() => D.parseImport('{"data":{"x":1}}'), "invalid-backup");
});

test("limite de tamanho é respeitado", () => {
  throwsCode(
    () => D.parseImport(JSON.stringify(direct), { maxBytes: 10 }),
    "too-large"
  );
});

test("prototype pollution é neutralizada", () => {
  const evil =
    '{"subjects":[],"__proto__":{"polluted":true},"a":{"constructor":{"prototype":{"polluted":true}}}}';
  const r = D.parseImport(evil);
  assert.strictEqual({}.polluted, undefined);
  assert.strictEqual(Object.prototype.polluted, undefined);
  assert.ok(!Object.prototype.hasOwnProperty.call(r.state, "__proto__"));
  assert.ok(!Object.prototype.hasOwnProperty.call(r.state.a, "constructor"));
});

test("cor e id perigosos são normalizados (anti-XSS)", () => {
  const r = D.parseImport({
    subjects: [
      {
        id: 'x"><script>alert(1)</script>',
        name: "Teste",
        color: "red;}</style><script>alert(1)</script>",
        days: { "2026-01-01": 30, "data-ruim": 999, "2026-01-02": -5 },
        sessions: [["lixo", "lixo"], ["2026-01-01T10:00:00", "2026-01-01T11:00:00"]],
        topics: [{ id: "a'b", name: "T", date: "10/12/2026" }],
      },
    ],
  });
  const s = r.state.subjects[0];
  assert.match(s.id, /^[A-Za-z0-9][A-Za-z0-9._-]*$/);
  assert.match(s.color, /^#[0-9a-fA-F]{6}$/);
  assert.deepStrictEqual(Object.keys(s.days), ["2026-01-01"]);
  assert.strictEqual(s.sessions.length, 1);
  assert.strictEqual(s.topics[0].date, undefined);
  assert.ok(r.warnings.length >= 1);
});

test("IDs repetidos ganham sufixo, sem duplicar na reimportação", () => {
  const dup = {
    subjects: [
      { id: "s1", name: "A", topics: [{ id: "t1", name: "x" }, { id: "t1", name: "y" }] },
      { id: "s1", name: "B", topics: [] },
    ],
  };
  const once = D.parseImport(JSON.stringify(dup));
  const ids = once.state.subjects.map((s) => s.id);
  assert.strictEqual(new Set(ids).size, 2);
  const topicIds = once.state.subjects[0].topics.map((t) => t.id);
  assert.strictEqual(new Set(topicIds).size, 2);
  // importar o resultado de novo não muda contagens nem ids
  const twice = D.parseImport(JSON.stringify(once.state));
  assert.deepStrictEqual(twice.summary, once.summary);
  assert.deepStrictEqual(
    twice.state.subjects.map((s) => s.id),
    ids
  );
});

test("importar duas vezes o mesmo arquivo não duplica nada", () => {
  const a = D.parseImport(JSON.stringify(direct));
  const b = D.parseImport(JSON.stringify(a.state));
  assert.deepStrictEqual(b.summary, a.summary);
  assert.strictEqual(D.hashState(b.state), D.hashState(a.state));
});

test("imagens embutidas válidas são extraídas; inválidas, ignoradas", () => {
  const withImgs = JSON.parse(JSON.stringify(direct));
  withImgs._imgs = {
    ok1: "data:image/png;base64,iVBORw0KGgo=",
    ruim: "javascript:alert(1)",
    "id ruim": "data:image/png;base64,AAAA",
  };
  const r = D.parseImport(JSON.stringify(withImgs));
  assert.deepStrictEqual(Object.keys(r.images), ["ok1"]);
  assert.ok(!("_imgs" in r.state));
  assert.ok(r.warnings.length >= 1);
});

test("hash é estável e sensível a mudança", () => {
  const a = D.hashState(direct);
  const reordered = JSON.parse(JSON.stringify(direct));
  assert.strictEqual(D.hashState(reordered), a);
  reordered.subjects[0].days["2026-12-03"] = 10;
  assert.notStrictEqual(D.hashState(reordered), a);
});

test("ida e volta completa ao banco preserva arch, tarefa, Faculdade e campo futuro", () => {
  // Simula js/faculdade.js: `arch` escondido (enumerable:false),
  // exposto só pelo toJSON quando o arquivamento é manual.
  function subjectWithHiddenArch(archived) {
    const s = {
      id: "s-arch",
      name: "Matéria sintética",
      color: "#6C5CE7",
      days: { "2026-12-01": 45 },
      sessions: [],
      goals: [],
      topics: [
        { id: "t-arch", name: "Organizar estudo", done: false, date: "2027-01-06", est: 30 },
      ],
      campoFuturoMateria: { nivel: { detalhe: [1, "dois", true] } },
    };
    let manual = false;
    let value = false;
    Object.defineProperty(s, "arch", {
      get() { return value; },
      set(v) { value = !!v; manual = true; },
      enumerable: false,
      configurable: true,
    });
    Object.defineProperty(s, "toJSON", {
      value() {
        const o = Object.assign({}, this);
        if (manual) o.arch = value;
        else delete o.arch;
        return o;
      },
      enumerable: false,
      configurable: true,
    });
    s.arch = archived;
    return s;
  }
  function stateWith(archived) {
    return {
      subjects: [subjectWithHiddenArch(archived)],
      faculdade: { fim: "2027/2", mats: [{ id: "m1", sid: "s-arch", cur: false, foco: false }] },
      campoFuturo: { aninhado: { lista: [{ x: 1 }, { y: [true, null, "z"] }] } },
      _imgs: { img1: "data:image/png;base64,AAAA" },
      _v2: { schema: 2 },
      idl: { last: 123456, aw: 999, outro: "fica" },
    };
  }

  const active = stateWith(false);
  const archived = stateWith(true);
  // Hash canônico enxerga arquivar/desarquivar (markDirty agenda sync).
  assert.notStrictEqual(D.canonicalHash(archived), D.canonicalHash(active));

  // Snapshot que vai ao banco contém tudo, exceto exclusões intencionais.
  const snapshot = D.canonicalState(archived);
  const snapshotJson = JSON.stringify(snapshot);
  assert.strictEqual(snapshot.subjects[0].arch, true);
  assert.match(snapshotJson, /"arch":true/);
  assert.strictEqual(snapshot.subjects[0].topics[0].name, "Organizar estudo");
  assert.deepStrictEqual(snapshot.faculdade.mats[0], { id: "m1", sid: "s-arch", cur: false, foco: false });
  assert.deepStrictEqual(snapshot.campoFuturo, archived.campoFuturo);
  assert.deepStrictEqual(snapshot.subjects[0].campoFuturoMateria, { nivel: { detalhe: [1, "dois", true] } });
  assert.ok(!("_imgs" in snapshot));
  assert.ok(!("_v2" in snapshot));
  assert.deepStrictEqual(snapshot.idl, { outro: "fica" });

  // Volta do banco: normalize do snapshot preserva o mesmo conteúdo.
  const back = D.normalizeState(JSON.parse(snapshotJson)).state;
  assert.strictEqual(back.subjects[0].arch, true);
  assert.deepStrictEqual(back, snapshot);
  assert.strictEqual(D.canonicalHash(back), D.canonicalHash(archived));
});

test("decisão de sincronização nunca sobrescreve em silêncio", () => {
  assert.strictEqual(
    D.decideSync({ localHash: "a", remoteHash: null, baseHash: null }).action,
    "push"
  );
  assert.strictEqual(
    D.decideSync({ localHash: "a", remoteHash: "a", baseHash: "x" }).action,
    "none"
  );
  assert.strictEqual(
    D.decideSync({ localHash: "b", remoteHash: "a", baseHash: "a" }).action,
    "push"
  );
  assert.strictEqual(
    D.decideSync({ localHash: "a", remoteHash: "b", baseHash: "a" }).action,
    "pull"
  );
  assert.strictEqual(
    D.decideSync({ localHash: "b", remoteHash: "c", baseHash: "a" }).action,
    "conflict"
  );
  assert.strictEqual(
    D.decideSync({ localHash: "b", remoteHash: "c", baseHash: null }).action,
    "conflict"
  );
});

test("exportação gera backup reimportável com conciliação igual", () => {
  const exported = D.makeExport(direct, { ok1: "data:image/png;base64,AAAA" });
  const r = D.parseImport(JSON.stringify(exported));
  const before = D.summarize(D.normalizeState(direct).state);
  assert.deepStrictEqual(r.summary, before);
  assert.deepStrictEqual(Object.keys(r.images), ["ok1"]);
});

test("datas/fuso: chaves de dia são preservadas como texto", () => {
  const r = D.parseImport({
    subjects: [
      {
        id: "s1",
        name: "Fuso",
        days: { "2026-12-31": 45 },
        sessions: [["2026-12-31T23:30:00-03:00", "2027-01-01T00:30:00-03:00"]],
        topics: [],
      },
    ],
  });
  assert.deepStrictEqual(Object.keys(r.state.subjects[0].days), ["2026-12-31"]);
  assert.strictEqual(r.state.subjects[0].sessions.length, 1);
  assert.strictEqual(r.summary.lastDate, "2026-12-31");
});

test("nuvem sem configuração fica desligada (local-first)", () => {
  assert.strictEqual(CLOUD.isConfigured(), false);
  assert.match(CLOUD.restUrl("?x=1"), /corrente_state/);
});

test("validação de e-mail do magic link", () => {
  assert.strictEqual(CLOUD.normalizeEmail("  Pessoa@Exemplo.COM "), "pessoa@exemplo.com");
  assert.strictEqual(CLOUD.isValidEmail("pessoa@exemplo.com"), true);
  assert.strictEqual(CLOUD.isValidEmail("pessoa+estudos@exemplo.com.br"), true);
  assert.strictEqual(CLOUD.isValidEmail(""), false);
  assert.strictEqual(CLOUD.isValidEmail("sem-arroba"), false);
  assert.strictEqual(CLOUD.isValidEmail("a@b"), false);
  assert.strictEqual(CLOUD.isValidEmail("a b@exemplo.com"), false);
  assert.strictEqual(CLOUD.isValidEmail("a..b@exemplo.com"), false);
});

test("pedido do magic link é montado sem rede real", () => {
  const req = CLOUD.buildMagicLinkRequest(
    " Pessoa@Exemplo.com ",
    "https://rbsaless.github.io/corrente-de-estudos-v2/",
    { url: "https://projeto.supabase.co/", anonKey: "chave-anon-de-teste" }
  );
  assert.strictEqual(req.url, "https://projeto.supabase.co/auth/v1/otp?redirect_to=https%3A%2F%2Frbsaless.github.io%2Fcorrente-de-estudos-v2%2F");
  assert.strictEqual(req.options.method, "POST");
  assert.strictEqual(req.options.headers.apikey, "chave-anon-de-teste");
  assert.strictEqual(
    req.options.headers.Authorization,
    "Bearer chave-anon-de-teste"
  );
  assert.deepStrictEqual(JSON.parse(req.options.body), {
    email: "pessoa@exemplo.com",
    create_user: true,
    options: {
      email_redirect_to: "https://rbsaless.github.io/corrente-de-estudos-v2/",
    },
  });
});

test("callback do magic link captura sessão e traduz erro", () => {
  const ok = CLOUD.parseAuthCallback(
    "#access_token=token-teste&refresh_token=refresh-teste&expires_in=3600&type=magiclink"
  );
  assert.strictEqual(ok.type, "magiclink");
  assert.strictEqual(ok.session.access_token, "token-teste");
  assert.strictEqual(ok.session.refresh_token, "refresh-teste");
  assert.strictEqual(ok.error, null);

  const expired = CLOUD.parseAuthCallback(
    "#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired"
  );
  assert.strictEqual(expired.session, null);
  assert.match(expired.error, /expirou ou já foi usado/);
  assert.strictEqual(CLOUD.parseAuthCallback(""), null);
  assert.strictEqual(CLOUD.parseAuthCallback("#outra-coisa=1"), null);
});

test("sendMagicLink rejeita e-mail inválido e falta de configuração", async () => {
  await assert.rejects(
    () => CLOUD.sendMagicLink("não-é-email"),
    /e-mail válido/
  );
  await assert.rejects(
    () => CLOUD.sendMagicLink("pessoa@exemplo.com"),
    /ainda não configurado/
  );
});

test("relógio do aparelho (idl.last) não conta como mudança", () => {
  const a = { subjects: [], idl: { on: true, last: 1000, aw: null } };
  const b = { subjects: [], idl: { on: true, last: 9999, aw: null } };
  assert.equal(D.canonicalHash(a), D.canonicalHash(b));
  // Ocupado/Fora vive na presença separada: fora do hash sincronizado.
  const c = { subjects: [], idl: { on: true, last: 9999, aw: { s: 5000 } } };
  assert.equal(D.canonicalHash(a), D.canonicalHash(c));
  assert.strictEqual(D.canonicalState(c).idl.aw, undefined);
});


test("base igual ao banco e só idl.last mudando: sem conflito", () => {
  // Depois de usar a versão do banco, baseHash = hash do banco. Se o
  // aparelho só salvou o relógio de ociosidade, o hash canônico é o
  // mesmo e a decisão é "nada a fazer", nunca conflito de novo no F5.
  const remote = { subjects: [], idl: { on: true, last: 1000, aw: null } };
  const local = { subjects: [], idl: { on: true, last: 9999, aw: { s: 5000 } } };
  const rh = D.canonicalHash(remote);
  assert.strictEqual(
    D.decideSync({ localHash: D.canonicalHash(local), remoteHash: rh, baseHash: rh }).action,
    "none"
  );
  // E se o local ganhou campos internos da migração, mas o banco não
  // mudou desde a base, é push (aparelho mais novo), não conflito.
  assert.strictEqual(
    D.decideSync({ localHash: "local-com-defaults", remoteHash: rh, baseHash: rh }).action,
    "push"
  );
});

test("migrate repetido não troca xb.since nem apaga campos de xb", () => {
  const fs = require("node:fs");
  const vm = require("node:vm");
  const code = fs.readFileSync(__dirname + "/../js/contratos-feed.js", "utf8");
  const sandbox = {
    console,
    window: {},
    document: { addEventListener() {} },
    S: { subjects: [{ topics: [] }], xb: { extra: 1 } },
    chCfg() {},
    cfCfg() {},
    lzCfg() { return {}; },
    monday: (d) => d,
    now: () => new Date(),
    fmt: (d) => d.toISOString().slice(0, 10),
    addD: (d) => d,
  };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  vm.runInContext("migrate()", sandbox);
  const since = sandbox.S.xb.since;
  assert.ok(since > 0);
  assert.strictEqual(sandbox.S.xb.extra, 1);
  vm.runInContext("migrate()", sandbox);
  assert.strictEqual(sandbox.S.xb.since, since);
  assert.strictEqual(sandbox.S.xb.extra, 1);
  // xb já com since: intocado.
  sandbox.S.xb = { since: 12345 };
  vm.runInContext("migrate()", sandbox);
  assert.strictEqual(sandbox.S.xb.since, 12345);
});

test("askConfirm com altLabel resolve 'alt' e sem altLabel continua boolean", async () => {
  const fs = require("node:fs");
  const vm = require("node:vm");
  const code = fs.readFileSync(__dirname + "/../js/nuvem.js", "utf8");
  let dialog = null;
  const sandbox = {
    console,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: {
      getElementById: () => null,
      createElement() {
        const listeners = {};
        dialog = {
          className: "",
          style: {},
          innerHTML: "",
          listeners,
          addEventListener(ev, fn) { listeners[ev] = fn; },
          querySelector() { return { focus() {} }; },
          showModal() {},
          close() { listeners.close && listeners.close(); },
          remove() {},
        };
        return dialog;
      },
      body: { appendChild() {} },
    },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  const click = (ce) =>
    dialog.listeners.click({
      target: { closest: () => ({ dataset: { ce } }) },
    });
  const p1 = sandbox.askConfirm({
    title: "Conflito",
    okLabel: "Usar a versão do banco",
    altLabel: "Manter este aparelho",
    cancelLabel: "Decidir depois",
  });
  assert.match(dialog.innerHTML, /data-ce="alt"/);
  click("alt");
  assert.strictEqual(await p1, "alt");
  const p2 = sandbox.askConfirm({ title: "Confirmar?", okLabel: "Sim" });
  assert.doesNotMatch(dialog.innerHTML, /data-ce="alt"/);
  click("yes");
  assert.strictEqual(await p2, true);
  const p3 = sandbox.askConfirm({ title: "Confirmar?" });
  click("no");
  assert.strictEqual(await p3, false);
});

test("config está na lista inicial de páginas (F5 em #config)", () => {
  const fs = require("node:fs");
  const src = fs.readFileSync(__dirname + "/../js/semana-historico.js", "utf8");
  const m = src.match(/const PAGES = \[([\s\S]*?)\];/);
  assert.ok(m, "lista PAGES encontrada");
  const semComentarios = m[1].replace(/\/\/[^\n]*/g, "");
  const pages = semComentarios.match(/"([^"]+)"/g).map((s) => s.replace(/"/g, ""));
  assert.ok(pages.includes("config"));
  assert.strictEqual(pages.filter((p) => p === "config").length, 1);
});

test("diferença só de cobrança automática, ignorando stk.bal", () => {
  const local = {
    subjects: [],
    idl: { on: true, last: 2000, aw: { s: 1500 }, rt: null, log: [] },
    lz: { bal: 10, led: [] },
    ch: { adj: {} },
    stk: { bal: { "2026-12-20": 30 }, since: "2026-01-01" },
  };
  const remote = {
    subjects: [],
    idl: { on: true, last: 1900, aw: null, rt: null, log: [{ a: 1, b: 2 }] },
    lz: { bal: 4, led: [{ t: "idle" }] },
    ch: { adj: { "2026-12-21": -5 } },
    stk: { bal: { "2026-12-20": 12 }, since: "2026-01-01" },
  };
  // Só cobrança (idl/lz/ch) + stk.bal derivado: pull seguro.
  assert.strictEqual(D.isIdleOnlyDiff(local, remote), true);
  // stk fora do bal diferente: não é só cobrança.
  const otherStk = JSON.parse(JSON.stringify(remote));
  otherStk.stk.since = "2026-02-01";
  assert.strictEqual(D.isIdleOnlyDiff(local, otherStk), false);
  // Diferença fora de idl/lz/ch: conflito de verdade.
  const other = Object.assign({}, remote, { subjects: [{ id: "s1" }] });
  assert.strictEqual(D.isIdleOnlyDiff(local, other), false);
  // Sem diferença: não é caso de pull de cobrança.
  assert.strictEqual(D.isIdleOnlyDiff(remote, remote), false);
});

test("presença separada: push/fetch e degradação sem tabela", async () => {
  const calls = [];
  const realFetch = global.fetch;
  const session = { access_token: "tok", user: { id: "user-1" } };
  try {
    global.fetch = async (url, options) => {
      calls.push({ url, options });
      return {
        ok: true, status: 200,
        text: async () => JSON.stringify([
          { user_id: "user-1", aw_since: "2026-12-21T19:00:00.000Z" },
        ]),
      };
    };
    const row = await CLOUD.pushPresence(session, Date.parse("2026-12-21T19:00:00.000Z"));
    assert.strictEqual(row.aw_since, "2026-12-21T19:00:00.000Z");
    assert.match(calls[0].url, /corrente_presence\?on_conflict=user_id/);
    assert.strictEqual(calls[0].options.method, "POST");
    assert.match(calls[0].options.headers.Prefer, /merge-duplicates/);
    assert.strictEqual(JSON.parse(calls[0].options.body).aw_since,
      "2026-12-21T19:00:00.000Z");
    // Desligar grava null.
    await CLOUD.pushPresence(session, null);
    assert.strictEqual(JSON.parse(calls[1].options.body).aw_since, null);
    const fetched = await CLOUD.fetchPresence(session);
    assert.strictEqual(fetched.user_id, "user-1");
    // Tabela ausente: erro lançado para quem chama degradar.
    global.fetch = async () => ({
      ok: false, status: 404,
      text: async () => JSON.stringify({ message: "relation does not exist" }),
    });
    await assert.rejects(() => CLOUD.fetchPresence(session), /does not exist/);
    await assert.rejects(() => CLOUD.pushPresence(session, 123), /does not exist/);
  } finally {
    global.fetch = realFetch;
  }
});

test("duas abas: aba desatualizada não sobrescreve o Ocupado/Fora", () => {
  const fs = require("node:fs");
  const vm = require("node:vm");
  const code = fs.readFileSync(__dirname + "/../js/core.js", "utf8");
  const store = new Map();
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
  store.set("corrente-estudos-v1",
    JSON.stringify({ subjects: [], idl: { on: true, aw: null } }));
  function makeTab() {
    const listeners = {};
    const sandbox = {
      localStorage, console,
      window: { addEventListener: (ev, fn) => { listeners[ev] = fn; } },
      toast: () => {},
    };
    sandbox.window.localStorage = localStorage;
    vm.createContext(sandbox);
    vm.runInContext(code, sandbox);
    return { sandbox, listeners };
  }
  const A = makeTab();
  const B = makeTab();
  // Aba A liga o ocupado e salva.
  vm.runInContext("S.idl.aw={s:1500}; save()", A.sandbox);
  assert.strictEqual(
    JSON.parse(store.get("corrente-estudos-v1")).idl.aw.s, 1500);
  // Aba B, desatualizada, tenta salvar o estado velho (tick de ociosidade).
  const saved = vm.runInContext("S.idl.last=9999; save()", B.sandbox);
  assert.strictEqual(saved, false);
  assert.strictEqual(
    JSON.parse(store.get("corrente-estudos-v1")).idl.aw.s, 1500);
  // Depois do fresh(), B enxerga o ocupado de A.
  assert.strictEqual(vm.runInContext("S.idl.aw.s", B.sandbox), 1500);
  // Save normal da aba atual continua gravando.
  const ok = vm.runInContext("S.idl.last=10000; save()", B.sandbox);
  assert.strictEqual(ok, true);
  assert.strictEqual(
    JSON.parse(store.get("corrente-estudos-v1")).idl.last, 10000);
});

test("pushRemote usa CAS por revision e recusa escrita atrasada", async () => {
  const calls = [];
  const realFetch = global.fetch;
  try {
    global.fetch = async (url, options) => {
      calls.push({ url, options });
      return { ok: true, status: 200, text: async () => "[]" };
    };
    const session = { access_token: "t", user: { id: "user-1" } };
    // Revision lida não é mais a do banco: PATCH volta 0 linhas.
    await assert.rejects(
      () => CLOUD.pushRemote(session, { subjects: [] }, 295, 291),
      (e) => e.code === "revision-conflict" && e.revisionConflict === true
    );
    assert.strictEqual(calls[0].options.method, "PATCH");
    assert.match(calls[0].url, /user_id=eq\.user-1&revision=eq\.291/);
    assert.strictEqual(calls[0].options.headers.Prefer, "return=representation");
    // Sem linha remota: insert normal, sem on_conflict.
    global.fetch = async (url, options) => {
      calls.push({ url, options });
      return {
        ok: true,
        status: 201,
        text: async () => JSON.stringify([{ revision: 1 }]),
      };
    };
    const saved = await CLOUD.pushRemote(session, { subjects: [] }, 1, null);
    assert.strictEqual(saved.revision, 1);
    assert.strictEqual(calls[1].options.method, "POST");
    assert.doesNotMatch(calls[1].url, /on_conflict/);
  } finally {
    global.fetch = realFetch;
  }
});

test("vigia entre aparelhos: só dispara com revisão nova e condições boas", () => {
  const base = {
    hasSession: true, online: true, visible: true,
    syncing: false, resolving: false, editing: false,
    knownRevision: 10, remoteRevision: 11, pendingRevision: 0,
  };
  // Outro aparelho gravou: dispara a sincronização normal.
  assert.strictEqual(D.watcherShouldSync(base), true);
  // Revisão igual ou menor: nada novo, não dispara (inclusive a
  // própria escrita, que já atualizou a revisão conhecida).
  assert.strictEqual(D.watcherShouldSync({ ...base, remoteRevision: 10 }), false);
  assert.strictEqual(D.watcherShouldSync({ ...base, remoteRevision: 9 }), false);
  // Sem sessão, offline ou aba oculta: não vigia.
  assert.strictEqual(D.watcherShouldSync({ ...base, hasSession: false }), false);
  assert.strictEqual(D.watcherShouldSync({ ...base, online: false }), false);
  assert.strictEqual(D.watcherShouldSync({ ...base, visible: false }), false);
  // Rodada em andamento, resolvendo conflito ou digitando: espera.
  assert.strictEqual(D.watcherShouldSync({ ...base, syncing: true }), false);
  assert.strictEqual(D.watcherShouldSync({ ...base, resolving: true }), false);
  assert.strictEqual(D.watcherShouldSync({ ...base, editing: true }), false);
  // Conflito pendente na mesma revisão não redispara a cada ciclo;
  // banco avançou além dele: sincroniza para mostrar o conflito atual.
  assert.strictEqual(D.watcherShouldSync({ ...base, pendingRevision: 11 }), false);
  assert.strictEqual(D.watcherShouldSync({ ...base, remoteRevision: 12, pendingRevision: 11 }), true);
});

test("vigia consulta só a revisão, sem baixar o estado inteiro", async () => {
  const calls = [];
  const realFetch = global.fetch;
  try {
    global.fetch = async (url, options) => {
      calls.push({ url, options });
      return {
        ok: true, status: 200,
        text: async () => JSON.stringify([
          { revision: 42, updated_at: "2026-12-28T12:00:00.000Z" },
        ]),
      };
    };
    const row = await CLOUD.fetchRevision(
      { access_token: "token", user: { id: "user-1" } });
    assert.strictEqual(row.revision, 42);
    assert.match(calls[0].url, /select=revision,updated_at/);
    assert.doesNotMatch(calls[0].url, /select=[^&]*\bstate\b/);
    // Falha de rede/banco: erro lançado para a vigia degradar em silêncio.
    global.fetch = async () => ({
      ok: false, status: 500,
      text: async () => JSON.stringify({ message: "boom" }),
    });
    await assert.rejects(
      () => CLOUD.fetchRevision({ access_token: "t", user: { id: "u" } }),
      /boom/);
  } finally {
    global.fetch = realFetch;
  }
});

Promise.all(pending)
  .then(() => {
    console.log("\n" + passed + " testes passaram.");
  })
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
