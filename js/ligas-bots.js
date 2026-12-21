/* ===== Ligas: motor de simulação. Carregar logo depois de ligas.js.
   - Bots anônimos: gerados por semente (liga + posição + semana), sem estado.
   - Rivais nomeados: têm carreira própria (liga guardada em S.leg.rv), perfis fixos e reagem à sua aproximação.
   - Fantasmas: Rômulo_ANO (suas horas reais daquele ano) e Rômulo_Recorde (sua melhor semana até então), cada um com carreira própria. ===== */
(() => {
  const X = window.__liga;
  if (!X) return;
  const NP = X.NP, UP = X.ZU, DN = X.ZD, NL = X.LG.length, meta = X.meta;
  const { addK, wkOf, fmtH, dm } = X;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const hash = (s) => {
    let h = 1779033703 ^ s.length;
    for (let i = 0; i < s.length; i++) {
      h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return h >>> 0;
  };
  const rng = (s) => {
    let a = hash(s);
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  /* ---------- memória temporária (zerada a cada render/atualização) ---------- */
  let memo = {}, dirty = false;
  const fresh = () => { memo = {}; };
  const dayArr = (M) => memo["d" + M] || (memo["d" + M] = X.dayH(M));
  const wkH = (M) => sum(dayArr(M));
  const fmW = () => { const f = X.firstStudy(); return f ? wkOf(parse(f)) : ""; };
  function weekList() {
    if (memo.wl) return memo.wl;
    const fm = fmW(), end = addK(wkOf(now()), -7), out = [];
    if (fm) for (let w = fm; w <= end; w = addK(w, 7)) out.push({ w, h: wkH(w) });
    return (memo.wl = out);
  }
  function recBefore(M) {
    let b = null;
    weekList().forEach((x) => { if (x.w < M && x.h > 0 && (!b || x.h > b.h)) b = x; });
    return b;
  }
  const recDays = (M) => { const b = recBefore(M); return b ? dayArr(b.w) : null; };
  function yearsData() {
    if (memo.yrs) return memo.yrs;
    const ks = new Set(), ys = new Set();
    S.subjects.forEach((x) => Object.keys(x.days || {}).forEach((d) => ks.add(d)));
    ks.forEach((d) => { if (stkTot(d) > 0) ys.add(+d.slice(0, 4)); });
    return (memo.yrs = [...ys].sort());
  }
  /* ---------- nomes ---------- */
  const FN = ["Lucas","Marina","Pedro","Ana","João","Beatriz","Rafael","Camila","Gabriel","Julia","Mateus","Larissa","Felipe","Isabela","Bruno","Letícia","Gustavo","Fernanda","Thiago","Carol","Diego","Amanda","Vitor","Bianca","Caio","Renata","André","Paula","Davi","Clara","Henrique","Yasmin","Leonardo","Nicole","Otávio","Sabrina","Murilo","Elisa","Samuel","Valentina","Igor","Lorena","Enzo","Alice","Rodrigo","Manuela","Arthur","Helô"];
  const LN = ["Silva","Souza","Lima","Costa","Rocha","Alves","Dias","Melo","Nunes","Reis","Pinto","Moura"];
  const SUF = ["focus","study","24h","br","dev","med","law","ita"];
  const plain = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  function mkName(p) {
    const fn = FN[Math.floor(p() * FN.length)], f = p();
    if (f < 0.3) return fn + "_" + (100 + Math.floor(p() * 900));
    if (f < 0.5) return fn + " " + String.fromCharCode(65 + Math.floor(p() * 26)) + ".";
    if (f < 0.65) return plain(fn) + "_" + SUF[Math.floor(p() * SUF.length)];
    if (f < 0.8) return fn + " " + LN[Math.floor(p() * LN.length)];
    if (f < 0.92) return "Estudante " + (10 + Math.floor(p() * 90));
    return plain(fn) + "." + (10 + Math.floor(p() * 90));
  }
  /* ---------- rivais nomeados (perfil fixo, carreira própria) ----------
     off: nível inicial relativo ao seu; str: força; cons: consistência (1 = nunca falha); pf: perfil da semana;
     rc: reatividade à sua aproximação; g: evolução por semana (em ligas); A/pr/ph: oscilação de fase. */
  const RIV = [
    { id: "r1", n: "Helena_Foco", off: 0, str: 1.16, cons: 0.97, pf: "reg", rc: 0.1, g: 0.02, A: 0.2, pr: 9, ph: 1.1, t: "a mais constante" },
    { id: "r2", n: "Rafa_Sprint", off: 1, str: 1.14, cons: 0.8, pf: "spr", rc: 0.18, g: 0.01, A: 0.3, pr: 11, ph: 2.3, t: "acelera no fim da semana" },
    { id: "r3", n: "Bia_Espelho", off: 0, str: 1.1, cons: 0.85, pf: "reg", rc: 0.28, g: 0.03, A: 0.3, pr: 13, ph: 0.4, t: "sempre colada em você" },
    { id: "r4", n: "Marcos_Lenda", off: 4, str: 1.24, cons: 0.95, pf: "reg", rc: 0.05, g: 0.02, A: 0.2, pr: 17, ph: 3.0, t: "muito acima de você" },
    { id: "r5", n: "Théo_Onda", off: 1, str: 1.12, cons: 0.35, pf: "lazy", rc: 0.12, g: 0, A: 0.9, pr: 7, ph: 5.0, t: "semanas de sobe e desce" },
    { id: "r6", n: "Clara_Madrugada", off: -1, str: 1.12, cons: 0.9, pf: "lazy", rc: 0.08, g: 0.015, A: 0.25, pr: 15, ph: 0.7, t: "forte no começo da semana" },
    { id: "r7", n: "Caio_Maratona", off: -2, str: 1.15, cons: 0.88, pf: "reg", rc: 0.12, g: 0.07, A: 0.2, pr: 12, ph: 2.0, t: "em evolução constante" },
    { id: "r8", n: "Lia_Veterana", off: 2, str: 1.2, cons: 0.9, pf: "reg", rc: 0.06, g: -0.03, A: 0.3, pr: 19, ph: 4.0, t: "veterana em queda lenta" },
    { id: "r9", n: "Gui_Turbo", off: 0, str: 1.12, cons: 0.7, pf: "spr", rc: 0.22, g: 0.02, A: 0.4, pr: 10, ph: 3.5, t: "reage rápido" },
    { id: "r10", n: "Sofia_Zen", off: -1, str: 1.14, cons: 0.93, pf: "reg", rc: 0.03, g: 0.02, A: 0.15, pr: 14, ph: 5.5, t: "ritmo tranquilo" },
  ];
  /* ---------- bots anônimos ---------- */
  const AN = {};
  function anons(L) {
    if (AN[L]) return AN[L];
    const seen = new Set(RIV.map((r) => r.n)), a = [];
    for (let i = 0; i < NP - 1; i++) {
      const p = rng("p2|" + L + "|" + i), sk = p(), c = 0.35 + 0.6 * p(), q = p(), ace = p() < 0.12, r1 = p(), r2 = p();
      let n = mkName(p);
      if (seen.has(n)) n += "_" + i;
      seen.add(n);
      a.push({ id: "a" + L + "_" + i, n, sk, ace, cons: ace ? Math.max(c, 0.92) : c, pf: q < 0.55 ? "reg" : q < 0.8 ? "spr" : "lazy", rc: r1 < 0.3 ? 0.03 + 0.07 * r2 : 0 });
    }
    return (AN[L] = a);
  }
  const difM = () => { const g = X.cfg(), d = X.DIF.find((x) => x.id === g.dif); return d ? d.m : 1; };
  const wts = (pf, w) => [0, 1, 2, 3, 4, 5].map((d) => pf === "spr" ? 0.25 + d * 0.3 + w() * 0.5 : pf === "lazy" ? Math.max(0.12, 1.5 - d * 0.24 + w() * 0.4) : 0.5 + w());
  function planAnon(b, L, key) {
    const w = rng("w2|" + b.id + "|" + key), f = b.ace ? 1.2 + 0.16 * b.sk : 0.86 + 0.48 * Math.pow(b.sk, 0.9), nz = (w() - 0.5) * 2 * (1 - b.cons) * 0.3;
    return { P: Math.max(meta(L) * 0.4, meta(L) * f * (1 + nz) * difM()), dw: wts(b.pf, w) };
  }
  function planR(r, M) {
    const g = X.cfg(), k = Math.max(0, Math.round((parse(M) - parse(g.rv0.wk)) / 6048e5));
    const tl = clamp(g.rv0.base + r.off + r.g * k + r.A * Math.sin((k * 2 * Math.PI) / r.pr + r.ph), 1, NL + 0.5);
    const w = rng("rw|" + r.id + "|" + M), nz = (w() - 0.5) * 2 * (1 - r.cons) * 0.35, m = meta(tl);
    return { P: Math.max(m * 0.4, m * r.str * (1 + nz) * difM()), dw: wts(r.pf, w) };
  }
  /* horas de cada dia (seg a sáb). Reação: a cada dia, olha o quanto você chegou perto até o fim do dia anterior
     e gasta uma parte do "teto de reação" sorteado para a semana (progressivo, com atraso de um dia e cansaço depois). */
  function dayVals(P, dw, rc, key, id, ud) {
    const sw = sum(dw), base = dw.map((x) => (P * x) / sw), out = base.slice(), ex = [0, 0, 0, 0, 0, 0];
    if (ud && rc > 0) {
      const w = rng("r|" + id + "|" + key), R = Math.min(P * 0.35, P * rc * (0.4 + 1.2 * w()));
      let cu = 0, cb = 0, pe = 0;
      for (let d = 0; d < 6; d++) {
        let e = 0;
        if (d >= 1) {
          cu += ud[d - 1]; cb += base[d - 1];
          e = (R * clamp(((cu - cb) / Math.max(cb, 1) + 0.1) / 0.25, 0, 1)) / 5;
        }
        out[d] = Math.max(0, base[d] + e - 0.35 * pe); ex[d] = e; pe = e;
      }
    }
    return { out, ex };
  }
  const acc = (out, f) => out.reduce((a, v, d) => a + v * clamp(f - d, 0, 1), 0);
  /* regra de movimento por posição (0 = 1º) */
  function mv(pos, L, h, safe) {
    const ok = h >= meta(L) * 0.5;   /* piso: precisa ter estudado ao menos metade da referência da liga */
    if (pos < UP && ok) return L < NL ? { to: L + 1, r: "up" } : { to: L, r: "top" };
    if (pos >= NP - DN && L > 1) return safe ? { to: L, r: "stay", sp: 1 } : { to: L - 1, r: "down" };
    return { to: L, r: "stay" };
  }
  function frac(M) {
    const t = fmt(now());
    if (wkOf(now()) !== M || t >= addK(M, 6)) return 6;
    const d = Math.round((parse(t) - parse(M)) / 864e5), w = new Date();
    return d + Math.min(1, Math.max(0, (w.getHours() + w.getMinutes() / 60 - 6) / 17));
  }
  /* ---------- fantasmas ---------- */
  const seasonY = (M) => parse(addK(M, 3)).getFullYear();
  const mapW = (Y, M) => { const d = parse(addK(M, 3)); return wkOf(new Date(Y, d.getMonth(), d.getDate(), 12)); };
  const seasonStart = (sy) => { let w = wkOf(new Date(sy, 0, 1, 12)); if (parse(addK(w, 3)).getFullYear() < sy) w = addK(w, 7); return w; };
  const tgt = (def, M) => (def.k === "y" ? mapW(def.Y, M) : M);
  const ghDays = (def, key) => (def.k === "y" ? dayArr(key) : recDays(key));
  function defs(M) {
    const sy = seasonY(M), o = [];
    yearsData().forEach((Y) => { if (Y < sy) o.push({ id: "y" + Y, n: "Rômulo_" + Y, k: "y", Y }); });
    if (recBefore(M)) o.push({ id: "rec", n: "Rômulo_Recorde", k: "r" });
    return o;
  }
  function lvAt(W0) {
    const fm = fmW(), hs = [];
    for (let i = 1; i <= 4; i++) { const w = addK(W0, -7 * i); if (fm && w >= fm) hs.push(wkH(w)); }
    const avg = hs.length ? sum(hs) / hs.length : 0;
    let lv = 1;
    for (let L = 1; L <= NL; L++) if (meta(L) <= avg) lv = L;
    return lv;
  }
  function ensureGh(def, M) {
    const g = X.cfg();
    let s = g.gh[def.id];
    if (def.k === "y") {
      const sy = seasonY(M);
      if (!s || s.sy !== sy) {
        const W0 = mapW(def.Y, seasonStart(sy));
        s = g.gh[def.id] = { sy, lv: lvAt(W0), wk: addK(W0, -7), safe: 1 }; dirty = true;
      }
    } else if (!s) {
      const rb = recBefore(M);
      if (!rb) return null;
      let lv = 1;
      for (let L = 1; L <= NL; L++) if (meta(L) <= rb.h) lv = L;
      s = g.gh[def.id] = { lv, wk: addK(M, -7), safe: 1 }; dirty = true;
    }
    return s;
  }
  /* posição de uma entidade numa tabela neutra: ela + 29 bots anônimos da liga */
  function neutralPos(lv, key, h) {
    let rk = 0;
    anons(lv).forEach((b) => {
      const pl = planAnon(b, lv, key);
      if (acc(dayVals(pl.P, pl.dw, 0, key, b.id, null).out, 6) > h) rk++;
    });
    return rk;
  }
  function advGh(def, s, upKey) {
    while (addK(s.wk, 7) <= upKey) {
      const nx = addK(s.wk, 7), dy = ghDays(def, nx);
      if (!dy) break;
      const h = sum(dy), pos = neutralPos(s.lv, nx, h), m = mv(pos, s.lv, h, s.safe);
      s.last = { w: nx, pos, h: Math.round(h * 100) / 100, from: s.lv, to: m.to, r: m.r };
      s.lv = m.to; s.wk = nx; s.safe = 0; dirty = true;
    }
  }
  /* ---------- tabelas ---------- */
  function entsIn(L, M, f, ud) {
    const g = X.cfg(), out = [];
    RIV.forEach((r) => {
      const s = g.rv[r.id];
      if (s && s.lv === L) { const pl = planR(r, M), d = dayVals(pl.P, pl.dw, r.rc, M, r.id, ud); out.push({ id: r.id, n: r.n, k: "r", h: acc(d.out, f), ex: d.ex }); }
    });
    defs(M).forEach((def) => {
      const s = g.gh[def.id];
      if (s && s.lv === L && (def.k === "r" || s.sy === seasonY(M))) {
        const dy = ghDays(def, tgt(def, M));
        if (dy) out.push({ id: def.id, n: def.n, k: "g", h: acc(dy, f), ex: null });
      }
    });
    return out;
  }
  function realTable(L, M, f, ud, h) {
    const ents = entsIn(L, M, f, ud), a = anons(L), cnt = Math.max(0, NP - 1 - ents.length), out = ents.map((e) => ({ ...e, me: 0 }));
    for (let i = 0; i < cnt; i++) {
      const b = a[i], pl = planAnon(b, L, M), d = dayVals(pl.P, pl.dw, b.rc, M, b.id, ud);
      out.push({ id: b.id, n: b.n, k: "a", h: acc(d.out, f), ex: d.ex, me: 0 });
    }
    out.push({ id: "me", n: "Você", k: "me", h, me: 1 });
    out.sort((x, y) => y.h - x.h || y.me - x.me);
    return out;
  }
  const news = (g, w, t) => { g.news.unshift({ w, t }); if (g.news.length > 14) g.news.length = 14; };
  /* prepara rivais e fantasmas (idempotente) */
  function sync() {
    const g = X.cfg();
    if (!g.lv) return;
    if (!g.v2) { g.v2 = 1; g.rv0 = { base: g.lv, wk: g.wk || wkOf(now()) }; dirty = true; }
    RIV.forEach((r) => { if (!g.rv[r.id]) { g.rv[r.id] = { lv: clamp(Math.round(g.rv0.base + r.off), 1, NL), wk: g.wk || "" }; dirty = true; } });
    const M = wkOf(now());
    defs(M).forEach((def) => { const s = ensureGh(def, M); if (s) advGh(def, s, addK(tgt(def, M), -7)); });
    if (dirty) { dirty = false; save(); }
  }
  /* fecha a semana nx: devolve a posição do usuário e move rivais e fantasmas */
  function closeWeek(nx) {
    fresh();
    const g = X.cfg(), L = g.lv, ud = dayArr(nx), h = sum(ud), ds = defs(nx);
    ds.forEach((def) => { const s = ensureGh(def, nx); if (s) advGh(def, s, addK(tgt(def, nx), -7)); });
    const R = realTable(L, nx, 6, ud, h), pos = R.findIndex((x) => x.me);
    RIV.forEach((r) => {
      const s = g.rv[r.id];
      if (!s) return;
      let p, rh;
      if (s.lv === L) { p = R.findIndex((x) => x.id === r.id); rh = R[p].h; }
      else { const pl = planR(r, nx); rh = acc(dayVals(pl.P, pl.dw, 0, nx, r.id, null).out, 6); p = neutralPos(s.lv, nx, rh); }
      if (s.lv === L) { const t = (g.h2h[r.id] = g.h2h[r.id] || { w: 0, l: 0 }); if (h > rh) t.w++; else if (h < rh) t.l++; }
      const m = mv(p, s.lv, rh, 0);
      s.last = { w: nx, pos: p, h: Math.round(rh * 100) / 100, from: s.lv, to: m.to, r: m.r };
      if (m.to !== s.lv) news(g, nx, r.n + (m.to > s.lv ? " subiu para " : " caiu para ") + X.LG[m.to - 1][0]);
      s.lv = m.to; s.wk = nx; dirty = true;
    });
    ds.forEach((def) => {
      const s = g.gh[def.id];
      if (!s) return;
      const before = s.lv;
      advGh(def, s, tgt(def, nx));
      if (s.lv !== before) news(g, nx, def.n + (s.lv > before ? " subiu para " : " caiu para ") + X.LG[s.lv - 1][0]);
    });
    dirty = false;
    return { pos, n: R.length, h, R };
  }
  /* ---------- tela ---------- */
  const ord = (n) => n + "º", medal = (i) => ["🥇", "🥈", "🥉"][i] || ord(i + 1);
  const sg = (v) => (v >= 0 ? "+" : "−") + fmtH(Math.abs(v));
  function snap() {
    const g = X.cfg(), L = g.lv, M = wkOf(now()), f = frac(M), ud = X.dayH(M), h = sum(ud), R = realTable(L, M, f, ud, h);
    return { g, L, M, f, ud, h, R, pos: R.findIndex((x) => x.me), sun: fmt(now()) >= addK(M, 6) };
  }
  function zoneOf(s) {
    const { pos, L, R } = s;
    if (pos < UP) return L < NL ? "up" : "top";
    if (pos >= R.length - DN) return L > 1 ? "down" : "low";
    return "mid";
  }
  function info() { fresh(); sync(); const s = snap(); return { pos: s.pos, n: s.R.length, zone: zoneOf(s) }; }
  function live() {
    fresh();
    const s = snap(), { g, L, M, f, h, R, pos, sun } = s, [nm, col] = X.LG[L - 1], z = zoneOf(s), nR = R.length;
    const zt = { up: "🟢 Zona de subida (top " + UP + ")", top: "🟢 Top " + UP + ": você mantém o topo e ganha o bônus", mid: "🟡 Zona de permanência", down: "🔴 Zona de rebaixamento (últimos " + DN + ")", low: "🟡 Últimos " + DN + ", mas a Ferro não tem liga abaixo" }[z];
    let k1, k2;
    if (pos < UP) k1 = ["Folga sobre o " + ord(UP + 1), sg(h - R[UP].h)]; else k1 = ["Para entrar no top " + UP, R[UP - 1] ? "+" + fmtH(Math.max(0, R[UP - 1].h - h)) : "—"];
    if (L > 1 && R[nR - DN]) { if (pos >= nR - DN) k2 = ["Para sair da zona de queda", "+" + fmtH(Math.max(0, R[nR - DN - 1].h - h))]; else k2 = ["Folga sobre a zona de queda", sg(h - R[nR - DN].h)]; }
    else k2 = ["Zona de queda", "—"];
    let proj = "";
    if (!sun) { const d = Math.floor((parse(fmt(now())) - parse(M)) / 864e5), w0 = new Date(), n = Math.min(6, d + Math.max(0.25, (w0.getHours() + w0.getMinutes() / 60) / 24)); proj = `<div class="k"><small>Projeção no ritmo atual</small><b>${fmtH((h / n) * 6)}</b><small>estimativa até sábado</small></div>`; }
    const up = X.rwUp(Math.min(NL, L + 1), g.stk + 1, false), dn = X.rwDn(L), lzOn = lzCfg().on, mult = Math.min(2, 1 + 0.25 * g.stk);
    const lastE = g.hist.filter((x) => !x.ref).slice(-1)[0], res = sun && lastE && lastE.w === M ? lastE : null;
    const hot = f < 6 ? R.filter((x) => x.ex && x.ex[Math.min(5, Math.floor(f))] > 0.02).sort((a, b) => b.ex[Math.min(5, Math.floor(f))] - a.ex[Math.min(5, Math.floor(f))]).slice(0, 3) : [];
    const tag = (x) => (x.k === "r" ? "🎯 " : x.k === "g" ? "👻 " : "");
    return `<div id="lg-live"><div class="mgs"><h2 style="display:flex;align-items:center;gap:10px"><span class="dot" style="background:${col};width:16px;height:16px"></span>Liga ${nm} <small style="color:var(--muted);font-weight:400">nível ${L} de ${NL}</small></h2>
 <p class="sub" style="margin:0">${sun ? "Domingo: as ligas descansam. A semana de segunda a sábado já fechou." : "Semana de " + dm(M) + " a " + dm(addK(M, 5)) + " (fecha no sábado às 23:59)."} Os ${UP} primeiros sobem, os ${DN} últimos caem, o meio permanece.</p>
 <div class="g4"><div class="k"><small>Sua posição</small><b>${ord(pos + 1)} de ${nR}</b></div><div class="k"><small>Horas na semana</small><b>${fmtH(h)}</b></div><div class="k"><small>${k1[0]}</small><b>${k1[1]}</b></div><div class="k"><small>${k2[0]}</small><b>${k2[1]}</b></div>${proj}
 <div class="k"><small>Sequência de promoções</small><b>${g.stk}</b><small>bônus de Elos atual ×${mult.toString().replace(".", ",")}</small></div>
 <div class="k"><small>Se subir${L < NL ? "" : " (top " + UP + ")"}</small><b>+${up.el} 🪙</b><small>${lzOn ? "+" + up.lz + " min de lazer" : "ative o banco de lazer p/ ganhar lazer"}</small></div>
 <div class="k"><small>Se cair</small><b>−${dn.el} 🪙</b><small>${lzOn ? "−" + dn.lz + " min de lazer" : "sem lazer (banco desativado)"}</small></div></div>
 <p class="sub" style="margin:2px 0 6px">${zt}.${res ? ` <b>Resultado: ${res.r === "up" ? "subiu" : res.r === "top" ? "top " + UP : res.r === "down" ? "caiu" : "permaneceu"}.</b>` : ""} ${typeof elBal === "function" ? "Saldo de Elos: <b>" + elBal() + " 🪙</b>" + (elBal() < 0 ? " (dívida: seus próximos Elos pagam isso primeiro)" : "") : ""}</p>
 ${hot.length ? hot.map((x) => `<p class="nw">⚡ <b>${esc(x.n)}</b> acelerou hoje (+${fmtH(x.ex[Math.min(5, Math.floor(f))])}) de olho na tabela.</p>`).join("") : ""}
 <div class="sc" style="max-height:none;overflow:visible"><table><thead><tr><th>#</th><th>Participante</th><th class="r">Horas</th><th class="r">vs você</th></tr></thead><tbody>${R.map((x, i) => `<tr class="${x.me ? "me " : ""}${i < UP ? "zu " : ""}${L > 1 && i >= nR - DN ? "zd " : ""}${i === UP ? "cut" : L > 1 && i === nR - DN ? "cutd" : ""}"><td>${medal(i)}</td><td>${tag(x)}${x.me ? "Rômulo (você)" : esc(x.n)}</td><td class="r">${fmtH(x.h)}</td><td class="r lgd">${x.me ? "" : sg(x.h - h)}</td></tr>`).join("")}</tbody></table></div>
 <p class="sub" style="margin:6px 0 0">🎯 rival nomeado · 👻 fantasma (seu histórico) · linha verde: sobe · linha vermelha: cai.</p></div></div>`;
  }
  function page() {
    fresh(); sync();
    const s = snap(), { g, L, M, f, h, R } = s, ds = defs(M);
    const nm = (l) => X.LG[l - 1][0];
    const hrow = ds.map((def) => { const st = g.gh[def.id]; if (!st) return ""; const dy = ghDays(def, tgt(def, M)), gh = dy ? acc(dy, f) : 0, l = st.last;
      return `<tr class="${st.lv === L ? "me" : ""}"><td>👻 ${esc(def.n)}</td><td>${nm(st.lv)}${st.lv === L ? " (sua liga)" : ""}</td><td class="r">${fmtH(gh)}</td><td class="r lgd">${sg(h - gh)} você</td><td class="r">${l ? ord(l.pos + 1) + " · " + (l.to > l.from ? "⬆" : l.to < l.from ? "⬇" : "➡") : "—"}</td></tr>`; }).join("");
    const rrow = RIV.map((r) => { const st = g.rv[r.id]; if (!st) return ""; const pl = planR(r, M), d = dayVals(pl.P, pl.dw, r.rc, M, r.id, st.lv === L ? s.ud : null), rh = acc(d.out, f), l = st.last, t = g.h2h[r.id] || { w: 0, l: 0 };
      return `<tr class="${st.lv === L ? "me" : ""}"><td>🎯 ${esc(r.n)}<br><small class="lgd">${r.t}</small></td><td>${nm(st.lv)}${st.lv === L ? " (sua liga)" : ""}</td><td class="r">${fmtH(rh)}</td><td class="r">${t.w} × ${t.l}</td><td class="r">${l ? ord(l.pos + 1) + " · " + (l.to > l.from ? "⬆" : l.to < l.from ? "⬇" : "➡") : "—"}</td></tr>`; }).join("");
    const hist = g.hist.slice().reverse().slice(0, 24).map((x) => {
      const rs = x.ref ? '<span class="sub">referência da liga inicial</span>' : x.r === "up" ? `<span class="up">⬆ Subiu: ${nm(x.from)} → ${nm(x.to)}</span>` : x.r === "top" ? `<span class="up">⬆ Top ${UP} na ${nm(x.to)}</span>` : x.r === "down" ? `<span class="dn">⬇ Caiu: ${nm(x.from)} → ${nm(x.to)}</span>` : `<span class="st">➡ Permaneceu na ${nm(x.to)}</span>${x.sp ? " <small>(proteção da 1ª semana)</small>" : ""}`;
      const rw = (x.el ? `<span class="${x.el > 0 ? "up" : "dn"}">${x.el > 0 ? "+" : "−"}${Math.abs(x.el)} 🪙</span>` : "") + (x.lz ? ` <small>${x.lz > 0 ? "+" : "−"}${Math.abs(x.lz)} min</small>` : "");
      return `<tr><td>${dm(x.w)} a ${dm(addK(x.w, 5))}</td><td class="r">${fmtH(x.h)}</td><td class="r">${x.pos != null ? ord(x.pos + 1) + " de " + x.n : "—"}</td><td>${rs}</td><td class="r">${rw}</td></tr>`; }).join("");
    const cfgBox = `<div class="mgs"><h2>⚙️ Dificuldade dos bots</h2><div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0">${X.DIF.map((d) => `<button class="btn${d.id === g.dif ? " main" : ""}" data-lgdif="${d.id}">${d.n}</button>`).join("")}</div><p class="sub" style="margin:0">Muda quanto os bots anônimos e os rivais estudam (Fácil −10%, Médio padrão, Desafiador +10%, Difícil +20%). Não altera semanas já fechadas nem os fantasmas do seu histórico.</p></div>`;
    return live() + cfgBox + `<div class="mgs"><h2>👻 Seus fantasmas</h2><p class="sub" style="margin:0 0 6px">Rômulo_ANO joga as horas reais que você estudou naquele ano; o Recorde joga a sua melhor semana até aqui. Eles seguem as mesmas regras de subir e cair, mas a carreira deles é decidida contra os bots (tabela neutra), sem Elos nem lazer.</p>${hrow ? `<div class="sc" style="max-height:none;overflow:visible"><table><thead><tr><th>Fantasma</th><th>Liga</th><th class="r">Horas</th><th class="r">Diferença</th><th class="r">Semana passada</th></tr></thead><tbody>${hrow}</tbody></table></div>` : '<p class="sub">Ainda sem fantasmas: eles aparecem quando houver ao menos uma semana fechada com estudo registrado.</p>'}</div>
 <div class="mgs"><h2>🎯 Rivais</h2><p class="sub" style="margin:0 0 6px">Têm carreira própria e perfis fixos. O placar conta as semanas em que vocês estiveram na mesma liga (você × rival).</p><div class="sc" style="max-height:none;overflow:visible"><table><thead><tr><th>Rival</th><th>Liga</th><th class="r">Horas</th><th class="r">Placar</th><th class="r">Semana passada</th></tr></thead><tbody>${rrow}</tbody></table></div>${g.news.length ? "<h3>Movimentos recentes</h3>" + g.news.slice(0, 8).map((n) => `<p class="nw">${dm(n.w)} · ${esc(n.t)}</p>`).join("") : ""}</div>
 <div class="mgs"><h2>📜 Semanas</h2>${hist ? `<div class="sc"><table><thead><tr><th>Semana</th><th class="r">Horas</th><th class="r">Posição</th><th>Resultado</th><th class="r">Prêmio</th></tr></thead><tbody>${hist}</tbody></table></div>` : '<p class="sub">Ainda não há semanas fechadas.</p>'}</div>
 <div class="mgs"><h2>🏅 Tabela das ligas</h2><div class="sc"><table><thead><tr><th>Nível</th><th>Liga</th><th class="r">Horas de referência (seg a sáb)</th></tr></thead><tbody>${X.LG.map(([n, c], i) => `<tr class="${i + 1 === L ? "me" : ""}"><td>${i + 1}</td><td><span class="dot" style="background:${c}"></span>${n}${i + 1 === L ? " ← você" : ""}</td><td class="r">${meta(i + 1)}h</td></tr>`).join("")}</tbody></table></div>
 <p class="sub" style="margin:10px 0 0"><b>Como funciona:</b> cada liga tem ${NP} participantes. No fechamento de sábado, os <b>${UP} primeiros sobem</b> (com bônus de Elos e lazer, maior quanto mais promoções seguidas), os <b>${NP - UP - DN} do meio permanecem</b> e os <b>${DN} últimos caem</b> (você perde Elos e lazer; o saldo de Elos pode ficar negativo). A Ferro não rebaixa e na Imortal o top ${UP} só ganha o bônus. A primeira semana não rebaixa. As horas de referência são o centro de cada liga: os bots giram em torno delas. Só conta o estudo planejado de segunda a sábado.</p></div>`;
  }
  window.__ligaSim = { fresh, sync, closeWeek, mv, page, live, info };
  X.info = info;
  if (typeof document.addEventListener === "function")
    document.addEventListener("click", (e) => {
      const b = e.target && e.target.closest && e.target.closest("[data-lgdif]");
      if (!b) return;
      const g = X.cfg();
      g.dif = b.getAttribute("data-lgdif");
      save();
      X.ligaRender();
    });
  setInterval(() => {
    if (document.hidden || curPage !== "ligas") return;
    const e = document.getElementById("lg-live");
    if (e && X.cfg().lv) { try { sync(); e.outerHTML = live(); } catch (x) { console.error("Ligas:", x); } }
  }, 60000);
  try { if (decodeURIComponent(location.hash.slice(1)) === "ligas") route(); } catch (e) {}
})();
