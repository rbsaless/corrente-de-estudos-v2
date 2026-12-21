/* Bônus: foco profundo, combo diário, semana perfeita, chefe semanal, retrospectiva mensal. Estado: S.bx */
(function () {
  const bx = () => {
    const b = (S.bx = S.bx && typeof S.bx === "object" ? S.bx : {});
    b.since = b.since || fmt(new Date());
    b.paid = b.paid || {};
    b.bt = b.bt || {};
    b.min = b.min || 30;
    b.boss = b.boss || 20;
    return b;
  };
  const D = (k) => new Date(k + "T12:00:00");
  const wk = (k) => fmt(monday(D(k)));
  const MN = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
  const H = (m) => Math.floor(m / 60) + "h" + String(Math.round(m % 60)).padStart(2, "0");
  function data() {
    const dm = {}, sm = {}, ss = [];
    (S.subjects || []).forEach((s) => {
      Object.keys(s.days || {}).forEach((k) => {
        const m = Math.max(0, (s.days[k] || 0) - ((s.du && s.du[k]) || 0));
        dm[k] = (dm[k] || 0) + m;
        (sm[k] = sm[k] || {})[s.id] = { n: s.name, m };
      });
      (s.sessions || []).forEach((x) => {
        if (x[2]) return;
        const m = (new Date(x[1]) - new Date(x[0])) / 6e4;
        if (m > 0) ss.push({ d: x[0].slice(0, 10), sid: s.id, h: sesRa(x).getHours(), m, k: x[0] });
      });
    });
    return { dm, sm, ss };
  }
  function bossTarget(w) {
    const b = bx();
    if (!b.bt[w]) b.bt[w] = b.boss;
    return b.bt[w];
  }
  function weekMin(dm, w) {
    let t = 0;
    for (let i = 0; i < 7; i++) t += dm[fmt(addD(D(w), i))] || 0;
    return t;
  }
  function award(key, n, msg) {
    const b = bx();
    if (b.paid[key]) return;
    b.paid[key] = n;
    try { elosAdd(n); } catch (e) {}
    toast(msg + " +" + n + " Elos");
  }
  function check() {
    const b = bx(), { dm, ss } = data(), today = fmt(new Date());
    let ch = 0;
    const before = JSON.stringify(b.paid);
    ss.filter((x) => x.d >= b.since && x.m >= 50).forEach((x) =>
      award("f" + x.k, Math.floor(x.m / 25), "🎯 Foco profundo (" + Math.round(x.m) + " min seguidos)"));
    const byD = {};
    ss.filter((x) => x.d >= b.since).forEach((x) => {
      const o = (byD[x.d] = byD[x.d] || { s: new Set(), p: new Set() });
      o.s.add(x.sid);
      o.p.add(x.h < 12 ? "m" : x.h < 18 ? "t" : "n");
    });
    Object.keys(byD).forEach((d) => {
      if (byD[d].s.size >= 3 || byD[d].p.size >= 3) award("c" + d, 3, "🎲 Combo diário");
    });
    const w0 = wk(b.since), w1 = wk(today);
    for (let w = w0; w <= w1; w = fmt(addD(D(w), 7))) {
      let ok = true;
      for (let i = 0; i < 7; i++) {
        const k = fmt(addD(D(w), i));
        if (k < b.since || k > today || (dm[k] || 0) < b.min) { ok = false; break; }
      }
      if (ok) award("w" + w, 30, "🌟 Semana perfeita");
      if (w === w1 || w >= b.since) {
        const t = bossTarget(w);
        if (weekMin(dm, w) >= t * 60 && w >= wk(b.since) && (w > w0 || true)) award("b" + w, 40, "🐉 Chefe da semana derrotado");
      }
    }
    if (JSON.stringify(b.paid) !== before) save();
  }
  function bossHtml() {
    const b = bx(), { dm } = data(), w = wk(fmt(new Date())), t = bossTarget(w), m = weekMin(dm, w);
    const hp = Math.max(0, Math.round(100 - (m / (t * 60)) * 100));
    return `<h3>🐉 Chefe da semana</h3><div style="background:#0003;border-radius:8px;height:18px;overflow:hidden"><div style="width:${hp}%;height:100%;background:linear-gradient(90deg,#e33,#f80)"></div></div>
<p class="sub">${hp ? "Vida: " + hp + "% · faltam " + H(Math.max(0, t * 60 - m)) : "💀 Derrotado!"} (${H(m)} de ${t}h)</p>
<button class="btn" data-bx="boss">Alterar meta (h)</button>`;
  }
  function retro(key) {
    const { dm, sm, ss } = data(), ks = Object.keys(dm).filter((k) => k.startsWith(key) && dm[k] > 0);
    if (!ks.length) return { t: 0 };
    const tot = ks.reduce((a, k) => a + dm[k], 0), best = ks.sort((a, b) => dm[b] - dm[a])[0], sub = {};
    Object.keys(sm).filter((k) => k.startsWith(key)).forEach((k) => Object.values(sm[k]).forEach((v) => (sub[v.n] = (sub[v.n] || 0) + v.m)));
    const top = Object.entries(sub).sort((a, b) => b[1] - a[1])[0], ms = ss.filter((x) => x.d.startsWith(key));
    return { t: tot, days: ks.length, best, bm: dm[best], top, deep: ms.filter((x) => x.m >= 50).length, long: Math.round(Math.max(0, ...ms.map((x) => x.m))) };
  }
  function retroHtml(key) {
    const { dm } = data(), months = [...new Set(Object.keys(dm).map((k) => k.slice(0, 7)))].sort().reverse();
    const cur = fmt(new Date()).slice(0, 7);
    if (!months.includes(cur)) months.unshift(cur);
    key = key || cur;
    const r = retro(key), [y, m] = key.split("-");
    const opts = months.map((k) => `<option value="${k}"${k === key ? " selected" : ""}>${MN[+k.slice(5) - 1]} ${k.slice(0, 4)}</option>`).join("");
    const body = r.t
      ? `<div id="bx-card" style="padding:18px;border-radius:14px;background:linear-gradient(135deg,#5b3df5,#e0408f);color:#fff;text-align:center"><div style="opacity:.8">Retrospectiva</div><h2 style="margin:4px 0">${MN[+m - 1]} ${y}</h2><div style="font-size:2.2rem;font-weight:800">${H(r.t)}</div><div>estudadas em ${r.days} dia${r.days > 1 ? "s" : ""}</div><hr style="opacity:.3"><div>📅 Melhor dia: ${r.best.split("-").reverse().slice(0, 2).join("/")} (${H(r.bm)})</div><div>📚 Matéria mais estudada: ${esc(r.top[0])} (${H(r.top[1])})</div><div>🎯 Sessões de foco profundo: ${r.deep}</div><div>⏱ Maior sessão: ${r.long} min</div></div><button class="btn main" data-bx="share" style="margin-top:8px;width:100%">📤 Compartilhar</button>`
      : '<p class="sub">Sem estudo registrado neste mês.</p>';
    return `<h3>📅 Retrospectiva mensal</h3><select id="bx-m" style="width:100%;margin:6px 0">${opts}</select>${body}`;
  }
  function open(key) {
    check();
    const b = bx(), { dm } = data(), today = fmt(new Date()), w = wk(today);
    let dots = "";
    for (let i = 0; i < 7; i++) {
      const k = fmt(addD(D(w), i));
      dots += `<span title="${k}" style="display:inline-block;width:28px;height:28px;line-height:28px;border-radius:50%;margin:2px;text-align:center;background:${(dm[k] || 0) >= b.min ? "#2a9d4a" : "#0004"};color:#fff">${"SDTQQSS"[0] && "STQQSSD"[i]}</span>`;
    }
    let dlg = document.getElementById("bxdlg");
    if (!dlg) {
      dlg = document.createElement("dialog");
      dlg.id = "bxdlg";
      dlg.style.cssText = "position:fixed;inset:0;margin:auto;width:min(440px,94vw);max-height:88vh;overflow-y:auto;padding:0;border:1px solid #fff3;border-radius:16px;background:var(--bg2,var(--card,#2a1f5c));color:inherit;";
      dlg.innerHTML = '<div id="bxBody" style="width:100%;max-width:none;box-sizing:border-box;padding:16px;margin:0;display:block"></div>';
      document.body.appendChild(dlg);
      dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
      dlg.addEventListener("change", (e) => { if (e.target.id === "bx-m") open(e.target.value); });
      dlg.addEventListener("click", (e) => {
        const a = e.target.closest("[data-bx]");
        if (!a) return;
        if (a.dataset.bx === "boss") {
          const v = parseFloat(prompt("Meta de horas da semana:", bx().boss));
          if (v > 0) { const bb = bx(); bb.boss = v; bb.bt[wk(fmt(new Date()))] = v; save(); open(); }
        } else if (a.dataset.bx === "share") {
          const c = document.getElementById("bx-card"), t = c ? c.innerText.replace(/\n+/g, "\n") : "";
          if (navigator.share) navigator.share({ text: t }).catch(() => {});
          else if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => toast("Copiado!"));
        }
      });
    }
    document.getElementById("bxBody").innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h2 style="margin:0">🏆 Bônus</h2><button class="btn" onclick="document.getElementById('bxdlg').close()">Fechar</button></div>
${bossHtml()}<h3>🌟 Semana perfeita</h3><div>${dots}</div><p class="sub">Mínimo de ${b.min} min por dia nos 7 dias da semana (seg–dom): +30 Elos.</p>
<p class="sub">🎯 Foco profundo: sessão contínua de 50+ min dá 1 Elo a cada 25 min. 🎲 Combo: 3 matérias ou 3 períodos (manhã/tarde/noite) no dia: +3 Elos. Chefe derrotado: +40 Elos.</p>${retroHtml(key)}`;
    if (!dlg.open) dlg.showModal();
  }
  function btn() {
    if (document.getElementById("bxbtn")) return;
    const e = document.createElement("button");
    e.id = "bxbtn";
    e.textContent = "🏆";
    e.title = "Bônus e retrospectiva";
    e.style.cssText = "position:fixed;left:12px;bottom:12px;z-index:50;width:44px;height:44px;border-radius:50%;border:0;font-size:1.3rem;cursor:pointer;box-shadow:0 2px 8px #0006";
    e.onclick = () => open();
    document.body.appendChild(e);
  }
  document.addEventListener("DOMContentLoaded", () => { btn(); setTimeout(() => { try { check(); } catch (e) {} }, 800); });
  setInterval(() => { try { check(); } catch (e) {} }, 30000);
})();
