/* Testes do backup automático de segurança — rode com:
     node tests/v2-backup.test.js
   Sem dependências, sem rede e sem Supabase real: cloud falso em
   memória (honrando o unique user/app/day/kind) e fetch mockado para
   conferir o formato REST. Fixtures sintéticas, nenhum dado pessoal. */
"use strict";
const assert = require("node:assert");
const D = require("../js/v2-data.js");
const CLOUD = require("../js/v2-cloud.js");
const BACKUP = require("../js/v2-backup.js");

let passed = 0;
const pending = [];
let asyncChain = Promise.resolve();
function test(name, fn) {
  const maybeAsync = fn.constructor.name === "AsyncFunction";
  if (maybeAsync) {
    asyncChain = asyncChain.then(fn).then(() => {
      passed++;
      console.log("ok - " + name);
    });
    pending.push(asyncChain);
    return;
  }
  fn();
  passed++;
  console.log("ok - " + name);
}

const session = { access_token: "token-de-teste", user: { id: "user-1" } };
const TODAY = new Date(2026, 11, 28, 10, 30, 0); // 2026-12-28 local

function stateWith(name, extra) {
  return Object.assign(
    {
      subjects: [
        {
          id: "s1",
          name: name || "Cálculo",
          color: "#6C5CE7",
          days: { "2026-12-20": 60 },
          sessions: [["2026-12-20T10:00:00", "2026-12-20T11:00:00"]],
          topics: [
            { id: "t1", name: "Limites", done: true },
            { id: "t2", name: "Derivadas", done: false },
          ],
          goals: [],
        },
      ],
      elos: { g: 100, s: 10 },
      idl: { on: true, last: 123456, aw: { s: 999 } },
    },
    extra || {}
  );
}
function row(day, kind, extra) {
  const r = Object.assign(
    {
      id: "row-" + day + "-" + kind,
      user_id: "user-1",
      app: "corrente",
      day,
      kind,
      state: stateWith("Cópia " + day),
      revision: 7,
      created_at: day + "T12:00:00.000Z",
    },
    extra || {}
  );
  // Cópia gravada de verdade guarda o estado canônico (sem presença).
  if (r.state && Array.isArray(r.state.subjects) && r.state.subjects.length)
    r.state = D.canonicalState(r.state);
  if (!r.hash) {
    try { r.hash = D.canonicalHash(r.state); } catch (e) { r.hash = "invalido"; }
  }
  return r;
}
/* Cloud falso com a mesma semântica da tabela imutável: índice parcial
   único só para daily (user_id, app, day), insert puro sempre,
   pré-restauração entra como linha nova, delete por ids só do próprio
   usuário/app. Nada de upsert. */
function makeFakeCloud(seedRows, events) {
  const fake = {
    rows: (seedRows || []).map((r) => JSON.parse(JSON.stringify(r))),
    calls: [],
    fail: {},
    seq: 0,
  };
  function maybeFail(op) {
    if (fake.fail[op]) throw fake.fail[op];
  }
  function record(op, args) {
    fake.calls.push({ op, args });
    if (events) events.push(op);
  }
  fake.fetchBackupForDay = async (s, day, kind) => {
    record("fetchBackupForDay", [day, kind]);
    maybeFail("fetchBackupForDay");
    return (
      fake.rows.find(
        (r) =>
          r.user_id === s.user.id &&
          r.app === "corrente" &&
          r.day === day &&
          r.kind === kind
      ) || null
    );
  };
  fake.insertBackup = async (s, r) => {
    record("insertBackup", [r]);
    maybeFail("insertBackup");
    const dup =
      r.kind === "daily" &&
      fake.rows.some(
        (x) =>
          x.user_id === r.user_id &&
          x.app === r.app &&
          x.day === r.day &&
          x.kind === "daily"
      );
    if (dup) {
      const e = new Error("duplicate key value violates unique constraint");
      e.status = 409;
      throw e;
    }
    const saved = Object.assign({}, r, {
      id: "novo-" + ++fake.seq,
      created_at: "2026-12-28T13:00:00.000Z",
    });
    fake.rows.push(saved);
    return saved;
  };
  fake.fetchBackups = async (s) => {
    record("fetchBackups", []);
    maybeFail("fetchBackups");
    return fake.rows
      .filter((r) => r.user_id === s.user.id && r.app === "corrente")
      .map((r) => {
        const meta = Object.assign({}, r);
        delete meta.state;
        return meta;
      });
  };
  fake.fetchBackupById = async (s, id) => {
    record("fetchBackupById", [id]);
    maybeFail("fetchBackupById");
    return (
      fake.rows.find(
        (r) => r.id === id && r.user_id === s.user.id && r.app === "corrente"
      ) || null
    );
  };
  fake.deleteBackupsByIds = async (s, ids) => {
    record("deleteBackupsByIds", [ids.slice()]);
    maybeFail("deleteBackupsByIds");
    fake.rows = fake.rows.filter(
      (r) =>
        !(
          r.user_id === s.user.id &&
          r.app === "corrente" &&
          ids.includes(r.id)
        )
    );
    return true;
  };
  return fake;
}
function makeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    map,
  };
}
function makeClient(opts) {
  opts = opts || {};
  return BACKUP.create({
    cloud: opts.cloud,
    data: D,
    storage: opts.storage || makeStorage(),
    now: opts.now || (() => TODAY),
    getState: opts.getState || (() => stateWith()),
    getRevision: opts.getRevision || (() => 42),
    canBackup: opts.canBackup,
    canRestore: opts.canRestore,
  });
}
function ops(cloud) {
  return cloud.calls.map((c) => c.op);
}

test("dia local, retenção e estado utilizável", () => {
  assert.strictEqual(BACKUP.localDay(new Date(2026, 11, 28, 23, 59)), "2026-12-28");
  assert.strictEqual(BACKUP.localDay(new Date(2026, 0, 1, 0, 1)), "2026-01-01");
  assert.strictEqual(BACKUP.addDays("2026-12-28", -14), "2026-12-14");
  assert.strictEqual(BACKUP.addDays("2027-01-05", -14), "2026-12-22");
  assert.strictEqual(BACKUP.isUsableState(stateWith()), true);
  assert.strictEqual(BACKUP.isUsableState({ subjects: [] }), false);
  assert.strictEqual(BACKUP.isUsableState({}), false);
  assert.strictEqual(BACKUP.isUsableState(null), false);
  assert.strictEqual(
    BACKUP.isUsableState(stateWith("Exemplo", { _example: true })),
    false
  );
});

test("hash canônico: mesma normalização do sync, ordem dos arrays conta", () => {
  const a = stateWith();
  const b = stateWith();
  b.idl = { on: true, last: 999999, aw: null }; // relógio/presença fora
  assert.strictEqual(D.canonicalHash(a), D.canonicalHash(b));
  const swapped = stateWith();
  swapped.subjects[0].topics.reverse();
  assert.notStrictEqual(D.canonicalHash(a), D.canonicalHash(swapped));
  const rekeyed = { idl: a.idl, elos: a.elos, subjects: a.subjects };
  assert.strictEqual(D.canonicalHash(a), D.canonicalHash(rekeyed));
});

test("grava a cópia diária uma vez por dia, com estado canônico/revision/hash", async () => {
  const cloud = makeFakeCloud();
  const storage = makeStorage();
  let current = stateWith("Primeira versão do dia");
  const client = makeClient({ cloud, storage, getState: () => current });
  const r1 = await client.ensureDaily(session);
  assert.strictEqual(r1.action, "created");
  assert.strictEqual(cloud.rows.length, 1);
  const saved = cloud.rows[0];
  assert.strictEqual(saved.app, "corrente");
  assert.strictEqual(saved.kind, "daily");
  assert.strictEqual(saved.day, "2026-12-28");
  assert.strictEqual(saved.user_id, "user-1");
  assert.strictEqual(saved.revision, 42);
  assert.strictEqual(saved.hash, D.canonicalHash(current));
  assert.strictEqual(saved.state.subjects[0].name, "Primeira versão do dia");
  assert.strictEqual(saved.state.idl.aw, undefined);
  assert.strictEqual(saved.state.idl.last, undefined);
  // Mudou depois no mesmo dia: não grava de novo nem sobrescreve.
  current = stateWith("Estrago depois da cópia");
  const r2 = await client.ensureDaily(session);
  assert.strictEqual(r2.action, "exists");
  assert.strictEqual(cloud.rows.length, 1);
  assert.strictEqual(cloud.rows[0].state.subjects[0].name, "Primeira versão do dia");
  assert.strictEqual(
    cloud.calls.filter((c) => c.op === "insertBackup").length,
    1
  );
});

test("outro aparelho no mesmo dia não sobrescreve a primeira cópia", async () => {
  const first = row("2026-12-28", "daily", {
    state: stateWith("Primeira cópia (aparelho A)"),
  });
  const cloud = makeFakeCloud([first]);
  const client = makeClient({
    cloud,
    getState: () => stateWith("Aparelho B depois"),
  });
  const r = await client.ensureDaily(session);
  assert.strictEqual(r.action, "exists");
  assert.strictEqual(cloud.rows.length, 1);
  assert.strictEqual(
    cloud.rows[0].state.subjects[0].name,
    "Primeira cópia (aparelho A)"
  );
  assert.ok(!ops(cloud).includes("insertBackup"));
});

test("colisão simultânea de daily é idempotente (409 vira sucesso silencioso)", async () => {
  // Conferência não viu cópia, mas outro aparelho gravou no meio:
  // o insert bate no unique e a primeira cópia fica intacta.
  const cloud = makeFakeCloud([
    row("2026-12-28", "daily", { state: stateWith("Gravada no meio") }),
  ]);
  const realFetch = cloud.fetchBackupForDay;
  cloud.fetchBackupForDay = async () => null; // corrida: ainda não via
  const client = makeClient({ cloud, getState: () => stateWith("Perdedor") });
  const r = await client.ensureDaily(session); // não lança
  assert.strictEqual(r.action, "exists");
  assert.strictEqual(r.reason, "outro-aparelho");
  assert.strictEqual(cloud.rows.length, 1);
  assert.strictEqual(cloud.rows[0].state.subjects[0].name, "Gravada no meio");
  cloud.fetchBackupForDay = realFetch;
});

test("não grava sem sessão, com conflito/pendente, vazio ou exemplo", async () => {
  const cases = [
    { session: null, opts: {} },
    { session: { access_token: "x" }, opts: {} }, // sem user.id
    { session, opts: { canBackup: () => false } }, // conflito/dirty
    { session, opts: { getState: () => ({ subjects: [] }) } },
    { session, opts: { getState: () => stateWith("Demo", { demo: true }) } },
    { session, opts: { getState: () => null } },
  ];
  for (const c of cases) {
    const cloud = makeFakeCloud();
    const client = makeClient(Object.assign({ cloud }, c.opts));
    const r = await client.ensureDaily(c.session);
    assert.strictEqual(r.action, "skipped");
    assert.strictEqual(cloud.calls.length, 0);
    assert.strictEqual(cloud.rows.length, 0);
  }
});

test("limpeza só depois do daily confirmado; falha não apaga nada", async () => {
  const old = row("2026-12-01", "daily");
  // Insert falha: sem limpeza, sem marca, erro silencioso.
  let cloud = makeFakeCloud([old]);
  cloud.fail.insertBackup = new Error("rede caiu");
  let storage = makeStorage();
  let client = makeClient({ cloud, storage });
  let r = await client.ensureDaily(session);
  assert.strictEqual(r.action, "error");
  assert.ok(!ops(cloud).includes("deleteBackupsByIds"));
  assert.strictEqual(cloud.rows.length, 1);
  assert.strictEqual(storage.getItem(BACKUP.CLEANUP_KEY), null);
  // Conferência falha (tabela inexistente): idem.
  cloud = makeFakeCloud([old]);
  const notFound = new Error("relation app_backups does not exist");
  notFound.status = 404;
  cloud.fail.fetchBackupForDay = notFound;
  storage = makeStorage();
  client = makeClient({ cloud, storage });
  r = await client.ensureDaily(session);
  assert.strictEqual(r.action, "error");
  assert.ok(!ops(cloud).includes("deleteBackupsByIds"));
  assert.strictEqual(storage.getItem(BACKUP.CLEANUP_KEY), null);
  // Sucesso: insert vem antes do delete, nessa ordem.
  cloud = makeFakeCloud([old]);
  client = makeClient({ cloud, storage: makeStorage() });
  r = await client.ensureDaily(session);
  assert.strictEqual(r.action, "created");
  const seq = ops(cloud);
  assert.ok(seq.indexOf("insertBackup") < seq.indexOf("deleteBackupsByIds"));
  assert.strictEqual(cloud.rows.length, 1); // velha apagada, nova fica
  assert.strictEqual(cloud.rows[0].day, "2026-12-28");
});

test("retenção 14 dias: daily e pré-restauração velhos, só do Corrente, 1x/dia", async () => {
  const seed = [
    row("2026-12-28", "daily"), // hoje: fica
    row("2026-12-14", "daily"), // exatamente 14 dias atrás: fica
    row("2026-12-13", "daily"), // anterior a 14 dias atrás: apaga
    row("2026-12-01", "daily"), // apaga
    row("2026-12-01", "pre-restore"), // pré-restauração velha: também apaga
    row("2026-12-01", "daily", { id: "velora-1", app: "velora" }),
    row("2026-12-01", "daily", { id: "outro-1", user_id: "user-2" }),
  ];
  const cloud = makeFakeCloud(seed);
  const storage = makeStorage();
  const client = makeClient({ cloud, storage });
  const r = await client.ensureDaily(session);
  assert.strictEqual(r.action, "exists");
  const deletes = cloud.calls.filter((c) => c.op === "deleteBackupsByIds");
  assert.strictEqual(deletes.length, 1);
  // Corte = hoje - 14 (2026-12-14): apaga só quem é anterior a isso.
  assert.deepStrictEqual(deletes[0].args[0].slice().sort(), [
    "row-2026-12-01-daily",
    "row-2026-12-01-pre-restore",
    "row-2026-12-13-daily",
  ]);
  const remaining = cloud.rows.map((x) => x.id).sort();
  assert.deepStrictEqual(remaining, [
    "outro-1",
    "row-2026-12-14-daily",
    "row-2026-12-28-daily",
    "velora-1",
  ]);
  assert.strictEqual(storage.getItem(BACKUP.CLEANUP_KEY), "2026-12-28");
  // Mesmo dia, outro cliente (mesmo aparelho/storage): não limpa de novo.
  const client2 = makeClient({ cloud, storage });
  await client2.ensureDaily(session);
  assert.strictEqual(
    cloud.calls.filter((c) => c.op === "deleteBackupsByIds").length,
    1
  );
  // Dia seguinte: grava o daily novo e limpa de novo.
  const client3 = makeClient({
    cloud,
    storage,
    now: () => new Date(2026, 11, 29, 9, 0, 0),
  });
  const r3 = await client3.ensureDaily(session);
  assert.strictEqual(r3.action, "created");
  const deletes3 = cloud.calls.filter((c) => c.op === "deleteBackupsByIds");
  assert.strictEqual(deletes3.length, 2);
  assert.deepStrictEqual(deletes3[1].args[0], ["row-2026-12-14-daily"]);
});

test("falha na limpeza não invalida o backup nem marca o dia", async () => {
  const cloud = makeFakeCloud([row("2026-12-01", "daily")]);
  cloud.fail.deleteBackupsByIds = new Error("rede caiu no delete");
  const storage = makeStorage();
  const client = makeClient({ cloud, storage });
  const r = await client.ensureDaily(session); // não lança
  assert.strictEqual(r.action, "created");
  assert.strictEqual(storage.getItem(BACKUP.CLEANUP_KEY), null);
  // Próximo sync tenta a limpeza de novo e consegue.
  delete cloud.fail.deleteBackupsByIds;
  const client2 = makeClient({ cloud, storage });
  await client2.ensureDaily(session);
  assert.strictEqual(storage.getItem(BACKUP.CLEANUP_KEY), "2026-12-28");
  assert.ok(!cloud.rows.some((x) => x.day === "2026-12-01"));
});

test("lista ordenada da mais nova para a mais antiga, só do Corrente", async () => {
  const cloud = makeFakeCloud([
    row("2026-12-20", "daily"),
    row("2026-12-28", "daily", { created_at: "2026-12-28T10:00:00.000Z" }),
    row("2026-12-28", "pre-restore", { created_at: "2026-12-28T15:00:00.000Z" }),
    row("2026-12-25", "daily"),
    row("2026-12-27", "daily", { id: "velora-2", app: "velora" }),
    row("2026-12-27", "daily", { id: "outro-2", user_id: "user-2" }),
  ]);
  const client = makeClient({ cloud });
  const list = await client.listBackups(session);
  assert.deepStrictEqual(
    list.map((x) => x.day + "/" + x.kind),
    [
      "2026-12-28/pre-restore",
      "2026-12-28/daily",
      "2026-12-25/daily",
      "2026-12-20/daily",
    ]
  );
  assert.ok(list.every((x) => x.state === undefined)); // lista sem estado
});

test("restaurar: revalida, grava pre-restore, aplica e publica nova revisão", async () => {
  const events = [];
  const cloud = makeFakeCloud(
    [
      row("2026-12-28", "pre-restore", {
        state: stateWith("Pré-restauração anterior"),
      }),
    ],
    events
  );
  const current = stateWith("Estado atual antes de restaurar");
  const client = makeClient({ cloud, getState: () => current });
  const backup = row("2026-12-20", "daily", {
    state: stateWith("Cópia de 20/12"),
  });
  let applied = null;
  let publishExpected = null;
  const result = await client.restore(session, backup, {
    revalidate: async (expected) => {
      events.push("revalidate:" + expected);
    },
    apply: async (state) => {
      events.push("apply");
      applied = state;
    },
    publish: async (expected) => {
      events.push("publish");
      publishExpected = expected;
      return { revision: expected + 1 };
    },
    rollback: async () => events.push("rollback"),
  });
  assert.deepStrictEqual(events, [
    "revalidate:42",
    "insertBackup",
    "apply",
    "publish",
  ]);
  assert.strictEqual(publishExpected, 42);
  assert.strictEqual(result.revision, 43);
  assert.strictEqual(applied.subjects[0].name, "Cópia de 20/12");
  // Pre-restore entrou como linha NOVA: a anterior continua intacta
  // (backup imutável, nada de sobrescrever).
  const pre = cloud.rows.filter((x) => x.kind === "pre-restore");
  assert.strictEqual(pre.length, 2);
  const anterior = pre.find(
    (x) => x.state.subjects[0].name === "Pré-restauração anterior"
  );
  const nova = pre.find(
    (x) => x.state.subjects[0].name === "Estado atual antes de restaurar"
  );
  assert.ok(anterior && nova && anterior.id !== nova.id);
  assert.strictEqual(nova.day, "2026-12-28");
  assert.strictEqual(nova.app, "corrente");
  assert.strictEqual(nova.hash, D.canonicalHash(current));
  assert.strictEqual(nova.revision, 42);
  // Presença/ociosidade fora da cópia: sem Ocupado/Fora, sem relógio.
  assert.strictEqual(nova.state.idl.aw, undefined);
  assert.strictEqual(nova.state.idl.last, undefined);
  assert.strictEqual(applied.idl.aw, undefined);
});

test("restaurar bloqueado com conflito pendente ou alteração não sincronizada", async () => {
  const blockers = [
    "Há um conflito de sincronização pendente. Resolva o conflito antes de restaurar uma cópia. Nada foi alterado.",
    "Há alteração neste aparelho ainda não sincronizada. Sincronize antes de restaurar uma cópia. Nada foi alterado.",
  ];
  for (const blocker of blockers) {
    const cloud = makeFakeCloud();
    const client = makeClient({ cloud, canRestore: () => blocker });
    let applied = false;
    await assert.rejects(
      () =>
        client.restore(session, row("2026-12-20", "daily"), {
          apply: async () => { applied = true; },
          publish: async () => ({ revision: 43 }),
        }),
      (e) => e.message === blocker
    );
    assert.strictEqual(applied, false);
    assert.strictEqual(cloud.calls.length, 0); // nem pre-restore gravou
  }
});

test("concorrência na revalidação interrompe antes de qualquer troca", async () => {
  const cloud = makeFakeCloud();
  const client = makeClient({ cloud });
  let applied = false;
  const changed = new Error("O banco mudou desde a última sincronização.");
  changed.code = "revision-changed";
  await assert.rejects(
    () =>
      client.restore(session, row("2026-12-20", "daily"), {
        revalidate: async () => { throw changed; },
        apply: async () => { applied = true; },
        publish: async () => ({ revision: 43 }),
      }),
    /banco mudou/
  );
  assert.strictEqual(applied, false);
  assert.strictEqual(cloud.calls.length, 0);
});

test("concorrência no CAS: rollback ao estado anterior, sem sobrescrever", async () => {
  const events = [];
  const cloud = makeFakeCloud([], events);
  const current = stateWith("Estado anterior");
  const client = makeClient({ cloud, getState: () => current });
  let rolledBackTo = null;
  const changed = new Error(
    "Outro aparelho gravou no banco durante a restauração. Nada foi sobrescrito no banco."
  );
  changed.code = "revision-changed";
  await assert.rejects(
    () =>
      client.restore(session, row("2026-12-20", "daily"), {
        revalidate: async () => events.push("revalidate"),
        apply: async () => events.push("apply"),
        publish: async () => {
          events.push("publish");
          throw changed;
        },
        rollback: async (previous) => {
          events.push("rollback");
          rolledBackTo = previous;
        },
      }),
    (e) =>
      e.code === "revision-changed" &&
      e.rolledBack === true &&
      /dados anteriores foram mantidos/.test(e.message)
  );
  assert.deepStrictEqual(events, [
    "revalidate",
    "insertBackup",
    "apply",
    "publish",
    "rollback",
  ]);
  assert.strictEqual(rolledBackTo.subjects[0].name, "Estado anterior");
  // A pré-restauração ficou guardada mesmo com a falha.
  assert.strictEqual(cloud.rows.filter((x) => x.kind === "pre-restore").length, 1);
});

test("falha no pre-restore ou cópia inválida: nada é aplicado", async () => {
  let cloud = makeFakeCloud();
  cloud.fail.insertBackup = new Error("rede caiu");
  let client = makeClient({ cloud });
  let applied = false;
  await assert.rejects(
    () =>
      client.restore(session, row("2026-12-20", "daily"), {
        apply: async () => { applied = true; },
        publish: async () => ({ revision: 43 }),
      }),
    /rede caiu/
  );
  assert.strictEqual(applied, false);

  cloud = makeFakeCloud();
  client = makeClient({ cloud });
  await assert.rejects(
    () =>
      client.restore(
        session,
        row("2026-12-20", "daily", { state: { subjects: [] } }),
        {
          apply: async () => { applied = true; },
          publish: async () => ({ revision: 43 }),
        }
      ),
    /vazia/
  );
  await assert.rejects(
    () =>
      client.restore(session, row("2026-12-20", "daily", { state: { x: 1 } }), {
        apply: async () => { applied = true; },
        publish: async () => ({ revision: 43 }),
      }),
    /vazia/
  );
  assert.strictEqual(applied, false);
  assert.strictEqual(cloud.calls.length, 0);
});

test("backup automático não grava nem apaga durante a restauração", async () => {
  const cloud = makeFakeCloud([row("2026-12-01", "daily")]);
  const client = makeClient({ cloud });
  let during = null;
  await client.restore(session, row("2026-12-20", "daily"), {
    apply: async () => {
      during = await client.ensureDaily(session);
    },
    publish: async () => ({ revision: 43 }),
  });
  assert.strictEqual(during.action, "skipped");
  assert.strictEqual(during.reason, "restaurando");
  // Só o insert da pré-restauração; nenhum daily nem delete no meio.
  const inserts = cloud.calls.filter((c) => c.op === "insertBackup");
  assert.strictEqual(inserts.length, 1);
  assert.strictEqual(inserts[0].args[0].kind, "pre-restore");
  assert.ok(!ops(cloud).includes("deleteBackupsByIds"));
  assert.ok(cloud.rows.some((x) => x.day === "2026-12-01"));
});


test("pre-restore múltiplo: cada restauração grava linha nova, sem sobrescrever", async () => {
  const cloud = makeFakeCloud();
  let current = stateWith("Antes da primeira restauração");
  const client = makeClient({ cloud, getState: () => current });
  const hooks = {
    apply: async (state) => { current = state; },
    publish: async (expected) => ({ revision: expected + 1 }),
  };
  await client.restore(session, row("2026-12-20", "daily"), hooks);
  current = stateWith("Antes da segunda restauração");
  await client.restore(session, row("2026-12-21", "daily"), hooks);
  const pre = cloud.rows.filter((x) => x.kind === "pre-restore");
  assert.strictEqual(pre.length, 2);
  assert.notStrictEqual(pre[0].id, pre[1].id);
  assert.deepStrictEqual(
    pre.map((x) => x.state.subjects[0].name).sort(),
    ["Antes da primeira restauração", "Antes da segunda restauração"]
  );
});

test("retenção nunca apaga a única cópia nem a mais recente se tudo está velho", async () => {
  // Lista só tem uma cópia velha (pré-restauração): ela fica.
  let cloud = makeFakeCloud([row("2026-12-28", "daily")]);
  cloud.fetchBackups = async () => [
    { id: "unica", day: "2026-12-01", kind: "pre-restore",
      created_at: "2026-12-01T12:00:00.000Z" },
  ];
  let client = makeClient({ cloud, storage: makeStorage() });
  await client.ensureDaily(session);
  assert.ok(!ops(cloud).includes("deleteBackupsByIds"));
  // Tudo velho: apaga as antigas, preserva a mais recente.
  cloud = makeFakeCloud([row("2026-12-28", "daily")]);
  cloud.fetchBackups = async () => [
    { id: "velha-3", day: "2026-12-10", kind: "pre-restore",
      created_at: "2026-12-10T12:00:00.000Z" },
    { id: "velha-2", day: "2026-12-05", kind: "daily",
      created_at: "2026-12-05T12:00:00.000Z" },
    { id: "velha-1", day: "2026-12-01", kind: "daily",
      created_at: "2026-12-01T12:00:00.000Z" },
  ];
  client = makeClient({ cloud, storage: makeStorage() });
  await client.ensureDaily(session);
  const deletes = cloud.calls.filter((c) => c.op === "deleteBackupsByIds");
  assert.strictEqual(deletes.length, 1);
  assert.deepStrictEqual(deletes[0].args[0].slice().sort(), ["velha-1", "velha-2"]);
});

test("cópia de outro app ou com hash divergente é recusada antes de tudo", async () => {
  const cloud = makeFakeCloud();
  const client = makeClient({ cloud });
  let applied = false;
  const hooks = {
    apply: async () => { applied = true; },
    publish: async () => ({ revision: 43 }),
  };
  await assert.rejects(
    () => client.restore(session, row("2026-12-20", "daily", { app: "velora" }), hooks),
    /não é do Corrente/
  );
  const adulterada = row("2026-12-20", "daily");
  adulterada.state = stateWith("Estado trocado depois da gravação");
  await assert.rejects(
    () => client.restore(session, adulterada, hooks),
    /hash não confere/
  );
  const semHash = row("2026-12-20", "daily");
  delete semHash.hash;
  await assert.rejects(() => client.restore(session, semHash, hooks), /hash/);
  assert.strictEqual(applied, false);
  assert.strictEqual(cloud.calls.length, 0);
});

test("sem revisão conhecida não grava snapshot; restaurar espera backup terminar", async () => {
  let cloud = makeFakeCloud();
  let client = makeClient({ cloud, getRevision: () => 0 });
  const r = await client.ensureDaily(session);
  assert.strictEqual(r.action, "skipped");
  assert.strictEqual(r.reason, "sem-revisao-conhecida");
  assert.strictEqual(cloud.calls.length, 0);

  cloud = makeFakeCloud();
  client = makeClient({ cloud });
  let release;
  const realInsert = cloud.insertBackup;
  cloud.insertBackup = (s, rowArg) =>
    new Promise((resolve) => {
      release = () => resolve(realInsert(s, rowArg));
    });
  const dailyPromise = client.ensureDaily(session);
  await new Promise((res) => setTimeout(res, 10));
  await assert.rejects(
    () =>
      client.restore(session, row("2026-12-20", "daily"), {
        apply: async () => {},
        publish: async () => ({ revision: 43 }),
      }),
    /backup automático está sendo gravado/
  );
  release();
  assert.strictEqual((await dailyPromise).action, "created");
});

test("REST app_backups: isolamento app='corrente' em toda consulta", async () => {
  const calls = [];
  const realFetch = global.fetch;
  try {
    global.fetch = async (url, options) => {
      calls.push({ url, options: options || {} });
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify([{ id: "b1", day: "2026-12-28", kind: "daily" }]),
      };
    };
    await CLOUD.fetchBackupForDay(session, "2026-12-28", "daily");
    await CLOUD.fetchBackups(session);
    await CLOUD.fetchBackupById(session, "b1");
    await CLOUD.insertBackup(session, {
      user_id: "user-1", app: "corrente", day: "2026-12-28",
      kind: "daily", state: { subjects: [] }, revision: 42, hash: "h",
    });
    await CLOUD.insertBackup(session, {
      user_id: "user-1", app: "corrente", day: "2026-12-28",
      kind: "pre-restore", state: { subjects: [] }, revision: 42, hash: "h",
    });
    await CLOUD.deleteBackupsByIds(session, ["b1", "b2"]);

    for (const c of calls) assert.match(c.url, /\/rest\/v1\/app_backups/);
    // Leitura/lista/exclusão sempre filtradas por usuário + app.
    for (const i of [0, 1, 2, 5]) {
      assert.match(calls[i].url, /user_id=eq\.user-1/);
      assert.match(calls[i].url, /app=eq\.corrente/);
    }
    assert.match(calls[0].url, /day=eq\.2026-12-28&kind=eq\.daily/);
    assert.doesNotMatch(calls[0].url, /select=[^&]*\bstate\b/);
    assert.match(calls[1].url, /order=created_at\.desc/);
    assert.match(calls[2].url, /select=[^&]*\bstate\b/);
    assert.match(calls[2].url, /id=eq\.b1/);
    // Daily e pré-restauração: insert puro, sem on_conflict/upsert.
    for (const i of [3, 4]) {
      assert.strictEqual(calls[i].options.method, "POST");
      assert.doesNotMatch(calls[i].url, /on_conflict/);
      assert.doesNotMatch(calls[i].options.headers.Prefer, /merge-duplicates/);
      assert.strictEqual(JSON.parse(calls[i].options.body).app, "corrente");
    }
    assert.strictEqual(CLOUD.upsertBackup, undefined);
    // Retenção: DELETE exatamente dos ids escolhidos.
    assert.strictEqual(calls[5].options.method, "DELETE");
    assert.match(calls[5].url, /id=in\.\(b1,b2\)/);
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
