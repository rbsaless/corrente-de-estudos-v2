/* ===== Visão semanal ===== */
let HH = 52,
  TOFF = 0,
  TEND = 1440,
  wkFull = false,
  wkHH = 0,
  wkFit = false,
  wkRt = 0;
const SNAP = 15,
  TMIN = 0,
  TMAX = 1440;
const hmin = (t) => {
  const [a, b] = (t || "0:0").split(":").map(Number);
  return a * 60 + b;
};
const mhm = (m) => p2(Math.floor(m / 60)) + ":" + p2(m % 60);
const durOf = (x) => Math.max(SNAP, +x.dur || +x.est || 60);
const allTasks = () => {
  const r = [];
  S.subjects.forEach((s) => (s.topics || []).forEach((x) => r.push({ s, x })));
  return r;
};
/* tarefas + subtarefas com dia (visão: tarefas, calendário, semana). Subtarefa vira linha "↳ nome · Tarefa pai" */
const allTasksV = (from, to) => {
  const r = [];
  const t0 = fmt(now());
  from = from || fmt(addD(now(), -92));
  to = to || fmt(addD(now(), 366));
  allTasks().forEach((o) => {
    if (window.CE_REC && CE_REC.isRec(o.x)) {
      CE_REC.expand(o.x, from, to).forEach((occ) =>
        r.push({ s: o.s, x: CE_REC.occTask(o.x, occ) }),
      );
    } else r.push(o);
  });
  S.subjects.forEach((s) =>
    (s.topics || []).forEach((x) =>
      (x.subs || []).forEach((y) => {
        if (y.date)
          r.push({
            s,
            x: {
              id: y.id,
              name: "↳ " + y.name + " · " + x.name,
              date: y.date,
              done: !!y.done,
              prio: x.prio,
              est: 0,
              time: y.time || "",
              part: y.part || "",
              note: "",
              sub: true,
              pid: x.id,
            },
          });
      }),
    ),
  );
  return r;
};
const subFind = (s, id) => {
  for (const x of s.topics || []) {
    const y = (x.subs || []).find((v) => v.id === id);
    if (y) return { x, y };
  }
  return null;
};
const findTask = (sid, tid) => {
  const s = S.subjects.find((a) => a.id === sid);
  if (!s) return null;
  const x = (s.topics || []).find((y) => y.id === tid);
  if (x) return { s, x };
  const f = subFind(s, tid);
  return f ? { s, x: f.y, parent: f.x, sub: true } : null;
};

function viewSeg() {
  return `<div class='seg' role='group' aria-label='Tipo de visão'><button class='${calV === "month" ? "on" : ""}' data-a='cview' data-v='month'>Mensal</button><button class='${calV === "week" ? "on" : ""}' data-a='cview' data-v='week'>Semanal</button></div>`;
}
function layoutBlocks(arr) {
  /* só lado a lado com sobreposição real (js/semana-layout.js) */
  return window.CE_LAYOUT.layoutBlocks(arr);
}
function layoutDay(L) {
  return layoutBlocks(
    L.map((o) => ({
      o,
      a: hmin(o.x.time),
      b: Math.min(1440, hmin(o.x.time) + durOf(o.x)),
    })),
  );
}
function renderWeek() {
  const el = $("#cal");
  if (!el) return;
  const t = fmt(now());
  if (!calSel) calSel = t;
  if (!calW) calW = fmt(monday(parse(calSel)));
  const mon = parse(calW),
    days = Array.from({ length: 7 }, (_, i) => fmt(addD(mon, i)));
  const by = {};
  allTasksV().forEach((o) => {
    if (o.x.date) (by[o.x.date] = by[o.x.date] || []).push(o);
  });
  const W = (wkInfo = wkStudy(days));
  let ra = 1440,
    rb = 0;
  days.forEach((k) => {
    (by[k] || [])
      .filter((o) => o.x.time)
      .forEach((o) => {
        const s0 = hmin(o.x.time);
        ra = Math.min(ra, s0);
        rb = Math.max(rb, Math.min(1440, s0 + durOf(o.x)));
      });
    (W.ss[k] || []).forEach((z) => {
      ra = Math.min(ra, z.a);
      rb = Math.max(rb, z.b);
    });
  });
  if (wkFull) {
    TOFF = 0;
    TEND = 1440;
  } else {
    if (ra >= rb) {
      ra = 8 * 60;
      rb = 20 * 60;
    }
    let a0 = Math.max(0, Math.floor(ra / 60) * 60 - 60),
      b0 = Math.min(1440, Math.ceil(rb / 60) * 60 + 60);
    if (b0 - a0 < 600) {
      b0 = Math.min(1440, a0 + 600);
      a0 = Math.max(0, b0 - 600);
    }
    TOFF = a0;
    TEND = b0;
  }
  const span = TEND - TOFF;
  HH = wkHH || Math.max(28, Math.min(64, Math.floor(560 / (span / 60))));
  const a = addD(mon, 0),
    b = addD(mon, 6);
  const title =
    a.getMonth() === b.getMonth()
      ? `${a.getDate()} – ${b.getDate()} de ${MESES[b.getMonth()]} de ${b.getFullYear()}`
      : `${a.getDate()} de ${MESES[a.getMonth()].slice(0, 3)} – ${b.getDate()} de ${MESES[b.getMonth()].slice(0, 3)} de ${b.getFullYear()}`;
  const head = days
    .map(
      (k, i) =>
        `<div class='wk-hd${k === t ? " today" : ""}${k === calSel ? " sel" : ""}' data-a='wsel' data-k='${k}'>${DIAS[i]}<br><b>${+k.slice(8)}</b></div>`,
    )
    .join("");
  const adr = days
    .map((k) => {
      const L = (by[k] || []).filter((o) => !o.x.time);
      const tk = L.map(
        ({ s, x }) =>
          `<span class='wk-chip${x.done ? " dn" : ""}' data-sid='${s.id}' data-tid='${x.id}' style='--c:${s.color}' title='${esc(s.name)}: ${xn(x)}'>${x.done ? "✓ " : ""}${xn(x)}</span>`,
      ).join("");
      const sd = (W.un[k] || [])
        .map(
          (u) =>
            `<span class='wk-sd' data-a='wss' data-sid='${u.s.id}' data-k='${k}' data-i='u' style='--c:${u.s.color}' title='${esc(u.s.name)}: ${u.m ? hh(u.m) + " estudadas (sem hora)" : "estudo registrado (sem hora)"}'>⏱ ${u.m ? hh(u.m) + " · " : ""}${esc(u.s.name)}</span>`,
        )
        .join("");
      return `<div class='wk-ad' data-day='${k}'>${tk}${sd}</div>`;
    })
    .join("");
  const axis = Array.from({ length: Math.round(span / 60) }, (_, i) =>
    i ? `<span style='top:${i * HH}px'>${p2(TOFF / 60 + i)}:00</span>` : "",
  ).join("");
  const cols = days
    .map((k) => {
      const L = (by[k] || []).filter((o) => o.x.time),
        SL = W.ss[k] || [];
      const MV = Math.ceil((18 / HH) * 60),
        ovl = L.some((o) => {
          const a1 = hmin(o.x.time),
            b1 = a1 + Math.max(durOf(o.x), MV);
          return SL.some((z) => z.a < b1 && a1 < Math.max(z.b, z.a + MV));
        });
      const ln = ovl
        ? { pl: [0, 56], rl: [56, 44] }
        : { pl: [0, 100], rl: [0, 100] };
      const evs = layoutDay(L)
        .map(({ o, a, b, c, n }) => {
          const { s, x } = o,
            top = ((a - TOFF) / 60) * HH,
            hgt = Math.max(((b - a) / 60) * HH, 16),
            w = ln.pl[1] / n;
          return `<div class='wk-ev${x.done ? " dn" : ""}' data-sid='${s.id}' data-tid='${x.id}' style='--c:${s.color};top:${top}px;height:${hgt - 1}px;left:calc(${ln.pl[0] + c * w}% + 1px);width:calc(${w}% - 3px)' title='${esc(s.name)}: ${xn(x)}${x.done ? " (concluída)" : ""} · ${mhm(a)}–${mhm(Math.min(b, 1440))}'><button class='wk-chk' data-a='ctog' data-id='${s.id}' data-tid='${x.id}' aria-label='${x.done ? "Reabrir tarefa" : "Concluir tarefa"}'>${x.done ? "✓" : ""}</button><div class='wk-t'>${xn(x)}</div>${hgt >= 34 && n < 3 ? `<small>${mhm(a)}–${mhm(Math.min(b, 1440))} · ${esc(s.name)}</small>` : ""}<div class='wk-rs' aria-hidden='true'></div></div>`;
        })
        .join("");
      const ssh = layoutBlocks(
        SL.map((z, i) => ({ z, i, a: z.a, b: Math.min(z.b, 1440) })),
      )
        .map(({ z, i, a, b, c, n }) => {
          const top = ((a - TOFF) / 60) * HH,
            hgt = Math.max(((b - a) / 60) * HH, 16),
            w = ln.rl[1] / n;
          return `<div class='wk-ss' data-a='wss' data-sid='${z.s.id}' data-k='${k}' data-i='${i}' style='--c:${z.s.color};top:${top}px;height:${hgt - 1}px;left:calc(${ln.rl[0] + c * w}% + 1px);width:calc(${w}% - 3px)' title='⏱ ${esc(z.s.name)} · ${mhm(a)}–${mhm(Math.min(b, 1440))}'><b>${esc(z.s.name)}</b>${hgt >= 34 && n < 3 ? `<small>${mhm(a)}–${mhm(Math.min(b, 1440))}</small>` : ""}</div>`;
        })
        .join("");
      const nowLine = k === t ? `<div class='wk-now' id='wkNow'></div>` : "";
      return `<div class='wk-col${k === t ? " today" : ""}' data-a='wslot' data-day='${k}' style='--hh:${HH}px;height:${(span / 60) * HH}px'>${evs}${ssh}${nowLine}</div>`;
    })
    .join("");
  const un = allTasks().filter((o) => !o.x.done && !o.x.date);
  const tray = un.length
    ? `<div class='wk-tray'><h4>📥 Tarefas sem data · arraste para a agenda</h4><div class='wk-tl'>${un.map(({ s, x }) => `<span class='wk-tc' data-sid='${s.id}' data-tid='${x.id}' style='--c:${s.color}' title='${esc(s.name)}'>${xn(x)}</span>`).join("")}</div></div>`
    : "";
  el.innerHTML = `<div class='ch'><h2 style='text-transform:none'>${title}</h2><div class='vt'>${viewSeg()}<button class='btn' data-a='wfull' title='Alternar entre o dia compacto e as 24 horas'>${wkFull ? "Compactar" : "24h"}</button><span style='display:flex;gap:6px'><button class='btn' data-a='wnav' data-v='-1' aria-label='Semana anterior'>‹</button><button class='btn' data-a='wnav' data-v='0'>Hoje</button><button class='btn' data-a='wnav' data-v='1' aria-label='Próxima semana'>›</button></span></div></div>
 <div class='wk-box'><div class='wk-x'><div class='wk-in'>
  <div class='wk-head'><div></div>${head}</div>
  <div class='wk-adr'><div class='wk-adl'>sem hora</div>${adr}</div>
  <div class='wk-sc' id='wkSc' style='max-height:none;overflow-y:visible'><div class='wk-body'><div class='wk-ax' style='height:${(span / 60) * HH}px'>${axis}</div>${cols}</div></div>
 </div></div></div>
 <div class='wk-lg'><span><i></i>planejado (tarefas, concluídas ficam riscadas)</span><span><i class='r'></i>realizado (cronômetro e registros)</span></div>
 <p class='sub' style='margin:8px 0 0;font-size:.85rem'>Clique num horário vazio para criar uma tarefa · arraste para mover · puxe a borda de baixo para mudar a duração · clique na tarefa para editar · clique num bloco preenchido para ver o que estudou · o botão 24h mostra o dia inteiro.</p>${tray}<div class='wk-day'>${dayTop()}${dayStudy()}</div>`;
  if (!wkFit) {
    const sc = $("#wkSc");
    if (sc) {
      const ovh =
          sc.getBoundingClientRect().top - el.getBoundingClientRect().top,
        avail = window.innerHeight - ovh - 60,
        h = Math.max(28, Math.min(64, Math.floor(avail / (span / 60))));
      if (Math.abs(h - HH) > 1) {
        wkHH = h;
        wkFit = true;
        try {
          renderWeek();
        } finally {
          wkFit = false;
        }
        return;
      }
    }
  }
  updNow();
}
window.addEventListener("resize", () => {
  if (calV === "week" && $("#wkSc")) {
    clearTimeout(wkRt);
    wkRt = setTimeout(() => {
      wkHH = 0;
      renderWeek();
    }, 200);
  }
});
function updNow() {
  const n = $("#wkNow");
  if (!n) return;
  const d = new Date(),
    m = d.getHours() * 60 + d.getMinutes();
  n.style.display = m < TOFF || m > TEND ? "none" : "";
  n.style.top = ((m - TOFF) / 60) * HH + "px";
}
setInterval(updNow, 60000);

document.head.insertAdjacentHTML(
  "beforeend",
  "<style id='mc-css'>.cc i.mc{cursor:grab;touch-action:pan-y;user-select:none;-webkit-user-select:none}.cc i.mc.src{opacity:.3}.cd.drop{border-color:var(--flame);background:color-mix(in srgb,var(--flame) 18%,var(--bg))}body.dragging .cd{cursor:grabbing}</style>",
);
/* arrastar / redimensionar */
let DR = null;
function setPv(pv, top, hgt, txt) {
  pv.style.top = top + "px";
  pv.style.left = "1px";
  pv.style.right = "1px";
  pv.style.height = hgt + "px";
  pv.textContent = txt;
  pv.hidden = false;
}
const snap = (m) => Math.round(m / SNAP) * SNAP;
function colAt(x, y) {
  for (const c of document.querySelectorAll(".gc-block")) {
    const r = c.getBoundingClientRect();
    if (x >= r.left && x < r.right && y >= r.top && y <= r.bottom)
      return { el: c, day: c.dataset.day, part: c.dataset.part, block: true };
  }
  if (calV === "month") {
    for (const c of document.querySelectorAll(".cd[data-k]")) {
      const r = c.getBoundingClientRect();
      if (x >= r.left && x < r.right && y >= r.top && y <= r.bottom)
        return { el: c, day: c.dataset.k, allday: true, month: true };
    }
    return null;
  }
  const ad = [...document.querySelectorAll(".wk-ad")],
    cs = [...document.querySelectorAll(".wk-col")];
  for (const c of ad) {
    const r = c.getBoundingClientRect();
    if (x >= r.left && x < r.right && y >= r.top && y <= r.bottom)
      return { el: c, day: c.dataset.day, allday: true };
  }
  for (const c of cs) {
    const r = c.getBoundingClientRect(),
      sc = $("#wkSc").getBoundingClientRect();
    if (x >= r.left && x < r.right && y >= sc.top && y <= sc.bottom)
      return { el: c, day: c.dataset.day, allday: false, top: r.top };
  }
  return null;
}
function dragStart(e) {
  if (window.CE_TASKS_ONLY) return; /* Corrente Tasks: toque abre a edição */
  if ((calV !== "week" && calV !== "month") || e.button > 0) return;
  if (e.target.closest(".wk-chk") || e.target.closest('[data-a="gcpick"]')) return;
  const src = e.target.closest(".wk-ev,.wk-chip,.wk-tc,.mc,.gc-chip");
  if (!src) return;
  const o = findTask(src.dataset.sid, src.dataset.tid);
  if (!o) return;
  const rs = !!e.target.closest(".wk-rs"),
    r = src.getBoundingClientRect();
  DR = {
    src,
    o,
    rec: src.dataset.rec || "",
    rs,
    pid: e.pointerId,
    sx: e.clientX,
    sy: e.clientY,
    go: e.clientY - r.top,
    w: r.width,
    h: r.height,
    active: false,
    touch: e.pointerType === "touch",
    tgt: null,
    ok: false,
    cx: e.clientX,
    cy: e.clientY,
  };
  if (DR.touch) {
    DR.lp = setTimeout(() => {
      if (DR && !DR.active) {
        DR.ready = true;
        beginDrag();
        if (navigator.vibrate) navigator.vibrate(15);
      }
    }, 320);
  } else {
    e.preventDefault();
  }
}
function beginDrag() {
  const d = DR;
  if (!d || d.active) return;
  d.active = true;
  document.body.classList.add("dragging");
  if (!d.rs) d.src.classList.add("src");
  try {
    d.src.setPointerCapture(d.pid);
  } catch (e) {}
  if (!d.rs) {
    const g = document.createElement("div");
    g.className = "wk-gh";
    g.style.cssText = `--c:${d.o.s.color};width:${Math.min(d.w, 180)}px`;
    g.textContent = d.o.sub
      ? `↳ ${d.o.x.name} · ${d.o.parent.name}`
      : d.o.x.name;
    document.body.appendChild(g);
    d.gh = g;
  }
  d.pv = document.createElement("div");
  d.pv.className = "wk-pv";
  d.pv.style.setProperty("--c", d.o.s.color);
  d.pv.hidden = true;
  d.loop = setInterval(autoScroll, 30);
}
function autoScroll() {
  const d = DR;
  if (!d || !d.active) return;
  const sc = $("#wkSc");
  if (!sc) return;
  const r = sc.getBoundingClientRect();
  let v = 0;
  if (d.cy < r.top + 40 && d.cy > r.top - 60) v = -12;
  else if (d.cy > r.bottom - 40 && d.cy < r.bottom + 60) v = 12;
  if (v) {
    sc.scrollTop += v;
    dragUpdate();
  }
}
function dragMove(e) {
  const d = DR;
  if (!d || e.pointerId !== d.pid) return;
  d.cx = e.clientX;
  d.cy = e.clientY;
  if (!d.active) {
    if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return;
    if (d.touch) {
      clearTimeout(d.lp);
      DR = null;
      return;
    }
    beginDrag();
  }
  if (e.cancelable) e.preventDefault();
  dragUpdate();
}
function dragUpdate() {
  const d = DR;
  if (!d || !d.active) return;
  document.querySelectorAll(".drop").forEach((x) => x.classList.remove("drop"));
  if (d.pv.parentNode) d.pv.remove();
  const t = colAt(d.cx, d.cy);
  d.tgt = null;
  d.ok = false;
  if (d.gh) {
    d.gh.style.left = d.cx + 12 + "px";
    d.gh.style.top = d.cy - 12 + "px";
  }
  if (!t) return;
  if (d.rs) {
    if (t.allday || t.day !== (d.rec || d.o.x.date)) return;
    const start = hmin(d.o.x.time),
      m = snap(((d.cy - t.top) / HH) * 60 + TOFF);
    let end = Math.min(TEND, Math.max(start + SNAP, m));
    d.tgt = { dur: end - start };
    d.ok = true;
    setPv(
      d.pv,
      ((start - TOFF) / 60) * HH,
      ((end - start) / 60) * HH - 1,
      `${mhm(start)}–${mhm(end)} · ${hh(end - start)}`,
    );
    t.el.appendChild(d.pv);
    return;
  }
  if (t.block) {
    t.el.classList.add("drop");
    d.tgt = { day: t.day, part: t.part };
    d.ok = true;
    return;
  }
  if (t.month && t.day === (d.rec || d.o.x.date)) return;
  if (t.allday) {
    t.el.classList.add("drop");
    d.tgt = { day: t.day, time: t.month ? (d.o.x.time || "") : "" };
    d.ok = true;
    return;
  }
  const dur = durOf(d.o.x);
  let st = snap(((d.cy - d.go - t.top) / HH) * 60 + TOFF);
  st = Math.max(TOFF, Math.min(TEND - SNAP, st));
  if (st + dur > TEND && dur <= TEND - TOFF) st = Math.max(TOFF, TEND - dur);
  d.tgt = { day: t.day, time: mhm(st) };
  d.ok = true;
  setPv(
    d.pv,
    ((st - TOFF) / 60) * HH,
    Math.max((dur / 60) * HH - 1, 16),
    `${mhm(st)}–${mhm(Math.min(1440, st + dur))}`,
  );
  t.el.appendChild(d.pv);
}
function dragEnd(e) {
  const d = DR;
  if (!d || (e && e.pointerId !== d.pid)) return;
  clearTimeout(d.lp);
  clearInterval(d.loop);
  DR = null;
  document.body.classList.remove("dragging");
  document.querySelectorAll(".drop").forEach((x) => x.classList.remove("drop"));
  if (d.gh) d.gh.remove();
  if (d.pv) d.pv.remove();
  d.src.classList.remove("src");
  try {
    d.src.releasePointerCapture(d.pid);
  } catch (x) {}
  if (!d.active) {
    if (e && e.type === "pointerup") openTask(d.o.s.id, d.o.x.id, null, null, d.rec || null);
    return;
  }
  if (e && e.type === "pointercancel") {
    return;
  }
  dragEnd.skipClick = Date.now();
  if (!d.ok || !d.tgt) return;
  const x = d.o.x;
  if (d.rec && window.CE_REC && CE_REC.isRec(x)) {
    /* arrastar ocorrência = editar só esta vez, sem perguntar */
    const ov = {};
    if (d.rs) ov.dur = d.tgt.dur;
    else if (d.tgt.part) { ov.date = d.tgt.day; ov.part = d.tgt.part; }
    else {
      ov.date = d.tgt.day;
      ov.time = d.tgt.time;
      ov.part = "";
      if (!ov.time) ov.dur = 0;
    }
    CE_REC.editOcc(x, d.rec, ov);
    save();
    calSel = ov.date || d.rec;
    render();
    toast("🔁 Só esta vez foi movida; a repetição continua igual.");
    return;
  }
  if (d.rs) {
    x.dur = d.tgt.dur;
  } else if (d.tgt.part) {
    /* bloco do dia: muda dia+período, preserva horário */
    if (window.CE_BLOCOS) CE_BLOCOS.moveToPart(x, d.tgt.day, d.tgt.part);
    else { x.date = d.tgt.day; x.part = d.tgt.part; }
  } else {
    x.date = d.tgt.day;
    x.time = d.tgt.time;
    if (!x.time && x.dur) delete x.dur;
    /* arrastar p/ dia/horário na grade manda no horário: limpa o
       período explícito p/ o bloco acompanhar o novo horário */
    if (x.part) delete x.part;
  }
  save();
  calSel = x.date || calSel;
  render();
  toast(
    d.rs
      ? "Duração: " + hh(x.dur)
      : d.tgt.part
        ? `Movida para ${br(x.date)} · ${window.CE_BLOCOS ? CE_BLOCOS.labelOf(x.part) : x.part}`
        : x.time
          ? `Movida para ${br(x.date)} às ${x.time}`
          : `Movida para ${br(x.date)} (sem horário)`,
  );
}
document.addEventListener("pointerdown", dragStart);
document.addEventListener("pointermove", dragMove, { passive: false });
document.addEventListener("pointerup", dragEnd);
document.addEventListener("pointercancel", dragEnd);
document.addEventListener(
  "touchmove",
  (e) => {
    if (DR && DR.active && e.cancelable) e.preventDefault();
  },
  { passive: false },
);
document.addEventListener("contextmenu", (e) => {
  if (DR && DR.touch) e.preventDefault();
});

/* diálogo criar/editar */
async function openTask(sid, tid, day, time, recDate) {
  {
    const _s = S.subjects.find((v) => v.id === sid),
      _f = _s && tid && subFind(_s, tid);
    if (_f) tid = _f.x.id;
  }
  const o = tid ? findTask(sid, tid) : null;
  /* ocorrência recorrente: pergunta o alcance antes de editar */
  let scope = "";
  if (o && recDate && window.CE_REC && CE_REC.isRec(o.x)) {
    const ch = await askConfirm({
      title: "🔁 Tarefa recorrente",
      text: `"${o.x.name}" se repete. O que você quer editar?`,
      okLabel: "Todas as próximas",
      altLabel: "Só esta vez",
      cancelLabel: "Cancelar",
    });
    if (!ch) return;
    scope = ch === "alt" ? "one" : "future";
  }
  const occ =
      o && scope === "one"
        ? CE_REC.expand(o.x, recDate, recDate)[0] ||
          CE_REC.expand(o.x, "0000-01-01", "9999-12-31").find(
            (z) => z.orig === recDate,
          )
        : null,
    x = o
      ? occ
        ? CE_REC.occTask(o.x, occ)
        : o.x
      : {
          name: "",
          date: day || calSel || fmt(now()),
          time: time || "",
          dur: 60,
          prio: "media",
        };
  const act = S.subjects.filter((s) => !s.arch),
    subj = o
      ? o.s
      : act.find((s) => s.id === sid) ||
        act.find((s) => s.id === calSub) ||
        act[0];
  if (!subj) {
    toast("Adicione uma matéria antes de criar tarefas.");
    return;
  }
  const opts = S.subjects
    .filter((s) => !s.arch || s === subj)
    .map(
      (s) =>
        `<option value='${s.id}'${s.id === subj.id ? " selected" : ""}>${esc(s.name)}${s.arch ? " (arquivada)" : ""}</option>`,
    )
    .join("");
  $("#tdBody").dataset.sid = o ? o.s.id : "";
  $("#tdBody").dataset.tid = tid || "";
  $("#tdBody").dataset.rec = scope ? recDate : "";
  $("#tdBody").dataset.scope = scope;
  $("#tdBody").style.setProperty("--c", subj.color);
  const dur0 = +(o ? x.dur || x.est || 60 : x.dur || 60),
    qd = (l, v) =>
      `<button type='button' class='tq' data-tq='d' data-v='${v}'>${l}</button>`,
    qu = (v) =>
      `<button type='button' class='tq${dur0 === v ? " on" : ""}' data-tq='u' data-v='${v}'>${v < 60 ? v + " min" : v / 60 + " h"}</button>`;
  const rec = (o && o.x.rec) || null,
    freq = scope === "one" ? "" : rec ? rec.freq : "",
    rDays = rec && rec.days ? rec.days : [((parse(x.date || fmt(now())).getDay() + 6) % 7)],
    rStart = scope === "future" ? recDate : rec ? rec.start : x.date || fmt(now()),
    rEnd = rec ? rec.end : "";
  const recHtml =
    scope === "one"
      ? `<p class='sub' style='margin:0'>🔁 Editando só esta vez (${br(recDate)}). A repetição continua igual nos outros dias.</p>`
      : `<div class='tq-g'><span class='tq-l'>🔁 Repetir</span>
 <label>Como se repete<select id='td-rf'>
  <option value=''${!freq ? " selected" : ""}>Não repete</option>
  <option value='weekly'${freq === "weekly" ? " selected" : ""}>Semanal (escolher os dias)</option>
  <option value='monthly'${freq === "monthly" ? " selected" : ""}>Mensal (mesmo dia do mês)</option>
  <option value='annual'${freq === "annual" ? " selected" : ""}>Anual (mesma data)</option>
 </select></label>
 <div id='td-rdays'${freq === "weekly" ? "" : " hidden"}><span class='tq-l'>Dias da semana</span><div class='tq-r td-days'>${["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((l, i) => `<button type='button' class='tq${rDays.includes(i) ? " on" : ""}' data-rday='${i}' aria-pressed='${rDays.includes(i)}'>${l}</button>`).join("")}</div></div>
 <div class='r2' id='td-rdates'${freq ? "" : " hidden"}><label>Início da repetição<input type='date' id='td-rs' value='${rStart}'></label><label>Término (obrigatório)<input type='date' id='td-re' value='${rEnd}'></label></div>
 <p class='sub' id='td-rhint' style='margin:0;font-size:.8rem'${freq ? "" : " hidden"}>Ela aparece marcada em todos os dias de repetição, do início até o término. Não repete para sempre.</p></div>`;
  $("#tdBody").innerHTML =
    `<div class='row'><h2 style='margin:0;font-size:1.3rem'>${o ? "Editar tarefa" : "Nova tarefa"}</h2><button class='ghost' data-w='close'>Fechar</button></div>
 <input type='text' id='td-n' class='td-big' maxlength='80' value='${esc(x.name)}' placeholder='O que você vai estudar ou fazer?' aria-label='Tarefa'>
 <label>Matéria<select id='td-s'>${opts}</select></label>
 <div class='tq-g'><span class='tq-l'>Quando</span><div class='tq-r'>${qd("Hoje", "0")}${qd("Amanhã", "1")}${qd("Em 1 semana", "7")}${qd("Sem data", "")}</div><div class='r2'><label>Dia<input type='date' id='td-d' value='${scope === "future" ? recDate : x.date || ""}'></label><label>Início (opcional)<input type='time' id='td-t' value='${x.time || ""}'></label></div></div>
 ${recHtml}
 <div class='tq-g'><span class='tq-l'>Duração</span><div class='tq-r'>${[15, 30, 45, 60, 90, 120].map(qu).join("")}</div><label>Outro valor (min)<input type='number' id='td-u' min='15' max='1440' step='5' value='${dur0}'></label></div>
 <label>Prioridade<select id='td-p'>${Object.entries(PR)
   .map(
     ([k, l]) =>
       `<option value='${k}'${x.prio === k ? " selected" : ""}>${l}</option>`,
   )
   .join("")}</select></label>
 <details class='td-more'${x.est || x.note || x.exam || x.rv ? " open" : ""}><summary>Mais opções</summary>
  <label>⏱ Tempo da tarefa (min)<input type='number' id='td-e' min='0' max='1440' step='5' placeholder='0' value='${x.est || ""}'></label>
  <label>Anotações<textarea id='td-o' rows='2' maxlength='400' placeholder='Resumo, dúvidas, links...'>${esc(x.note || "")}</textarea></label>
  <label class='ck'><input type='checkbox' id='td-x'${x.exam ? " checked" : ""}> 📝 Prova (gera contagem regressiva)</label><label class='ck'><input type='checkbox' id='td-rv'${x.rv ? " checked" : ""}> Revisão espaçada (1, 3, 7 e 21 dias após concluir)</label></details>
 ${o ? `<label class='ck'><input type='checkbox' id='td-c'${x.done ? " checked" : ""}> Concluída${scope ? " (só esta vez)" : ""}</label>` : ""}
 <div class='row'>${o ? `<button class='btn danger' data-w='del'>Excluir${scope === "one" ? " só esta vez" : scope === "future" ? " as próximas" : ""}</button>` : "<span></span>"}<span><button class='btn' data-w='close'>Cancelar</button> <button class='btn main' data-w='save'>Salvar</button></span></div>`;
  const rf = $("#td-rf");
  if (rf)
    rf.addEventListener("change", () => {
      $("#td-rdays").hidden = rf.value !== "weekly";
      $("#td-rdates").hidden = !rf.value;
      $("#td-rhint").hidden = !rf.value;
      if (rf.value && !$("#td-rs").value)
        $("#td-rs").value = $("#td-d").value || fmt(now());
    });
  $("#tdBody").querySelectorAll("[data-rday]").forEach((b) =>
    b.addEventListener("click", () => {
      b.classList.toggle("on");
      b.setAttribute("aria-pressed", String(b.classList.contains("on")));
    }),
  );
  if (!$("#tdlg").open) $("#tdlg").showModal();
  setTimeout(() => {
    const n = $("#td-n");
    if (n && !o) n.focus();
  }, 30);
}
$("#tdlg").addEventListener("click", (e) => {
  if (e.target === e.currentTarget) {
    e.currentTarget.close();
    return;
  }
  const b = e.target.closest("[data-w]");
  if (!b) return;
  const w = b.dataset.w,
    B = $("#tdBody");
  if (w === "close") $("#tdlg").close();
  else if (w === "del") {
    const o = findTask(B.dataset.sid, B.dataset.tid);
    if (!o) return;
    const scope = B.dataset.scope,
      recDate = B.dataset.rec;
    if (scope === "one") {
      if (!confirm(`Excluir só esta vez (${br(recDate)})? As outras repetições continuam.`)) return;
      CE_REC.skipOcc(o.x, recDate);
      toast("🔁 Só esta vez foi excluída.");
    } else if (scope === "future") {
      if (!confirm(`Excluir "${o.x.name}" desta vez em diante? O passado fica.`)) return;
      if (CE_REC.deleteFuture(o.x, recDate) === "remove")
        o.s.topics = o.s.topics.filter((y) => y !== o.x);
      toast("🔁 Repetições futuras excluídas.");
    } else {
      if (!confirm(`Excluir a tarefa "${o.x.name}"?`)) return;
      o.s.topics = o.s.topics.filter((y) => y !== o.x);
      toast("Tarefa excluída.");
    }
    save();
    $("#tdlg").close();
    render();
  } else if (w === "save") {
    const n = $("#td-n").value.trim();
    if (!n) {
      toast("Digite o nome da tarefa.");
      $("#td-n").focus();
      return;
    }
    const date = $("#td-d").value,
      time = $("#td-t").value,
      dur = Math.max(SNAP, parseInt($("#td-u").value) || 60),
      sid = $("#td-s").value,
      ns = S.subjects.find((s) => s.id === sid),
      scope = B.dataset.scope,
      recDate = B.dataset.rec;
    if (time && !date) {
      toast("Escolha um dia para usar o horário.");
      return;
    }
    if ($("#td-x").checked && !date) {
      toast("Escolha o dia da prova.");
      return;
    }
    /* recorrência (fora do escopo "só esta vez") */
    let rec = null;
    const rf = $("#td-rf");
    if (rf && rf.value) {
      rec = {
        freq: rf.value,
        days: [...B.querySelectorAll("[data-rday].on")].map(
          (z) => +z.dataset.rday,
        ),
        start: $("#td-rs").value || date,
        end: $("#td-re").value,
        ex: {},
      };
      const err = CE_REC.validate(rec);
      if (err) {
        toast(err);
        if (!rec.end) $("#td-re").focus();
        return;
      }
    }
    const fields = {
      name: n,
      date: rec ? rec.start : date,
      time,
      dur,
      prio: $("#td-p").value,
      est: Math.max(0, Math.min(1440, parseInt($("#td-e").value) || 0)),
      note: $("#td-o").value.trim(),
    };
    if ($("#td-x").checked) fields.exam = true;
    if ($("#td-rv").checked && !fields.exam) fields.rv = true;
    let o = B.dataset.tid ? findTask(B.dataset.sid, B.dataset.tid) : null;
    const c = $("#td-c");
    if (o && scope === "one") {
      /* só esta vez: exceção; trocar de matéria vira tarefa avulsa */
      if (ns && ns !== o.s) {
        CE_REC.skipOcc(o.x, recDate);
        const nt = Object.assign({}, fields, {
          id: "t" + Date.now().toString(36),
          done: false,
          doneAt: "",
        });
        if (!fields.exam) delete nt.exam;
        (ns.topics = ns.topics || []).push(nt);
        if (c && c.checked) setDone(ns, nt, true);
      } else {
        const ov = Object.assign({}, fields, {
          exam: fields.exam || false,
          rv: fields.rv || false,
        });
        CE_REC.editOcc(o.x, recDate, ov);
        if (c) {
          const cur = !!(o.x.rec.ex[recDate] && o.x.rec.ex[recDate].done);
          if (c.checked !== cur)
            CE_REC.setOccDone(o.x, recDate, c.checked, fmt(now()));
        }
      }
      save();
      calSel = date || recDate;
      $("#tdlg").close();
      render();
      toast("🔁 Só esta vez foi atualizada.");
      return;
    }
    if (o && scope === "future") {
      if (rec) rec.ex = {};
      const nt = CE_REC.splitFuture(
        o.x,
        recDate,
        fields,
        rec || { freq: "weekly", days: [], start: date, end: date, ex: {} },
      );
      if (!rec) {
        /* desligou a repetição daqui em diante: vira tarefa única */
        if (nt) {
          delete nt.rec;
          nt.id = "t" + Date.now().toString(36);
          ((ns || o.s).topics = (ns || o.s).topics || []).push(nt);
        } else delete o.x.rec;
      } else if (nt) {
        nt.id = "t" + Date.now().toString(36);
        ((ns || o.s).topics = (ns || o.s).topics || []).push(nt);
      } else if (ns && ns !== o.s) {
        o.s.topics = o.s.topics.filter((y) => y !== o.x);
        (ns.topics = ns.topics || []).push(o.x);
      }
      save();
      calSel = date || recDate;
      $("#tdlg").close();
      render();
      toast("🔁 Repetições futuras atualizadas.");
      return;
    }
    let x;
    if (o) {
      x = o.x;
      if (ns && ns !== o.s) {
        o.s.topics = o.s.topics.filter((y) => y !== x);
        (ns.topics = ns.topics || []).push(x);
      }
    } else {
      x = {
        id: "t" + Date.now().toString(36),
        name: n,
        date,
        prio: "media",
        est: 0,
        done: false,
        doneAt: "",
        note: "",
      };
      (ns.topics = ns.topics || []).push(x);
      calSub = ns.id;
    }
    Object.assign(x, fields);
    if (fields.exam) x.exam = true;
    else delete x.exam;
    if (fields.rv) x.rv = true;
    else {
      delete x.rv;
      unsched(x);
    }
    if (rec) {
      rec.ex = (x.rec && x.rec.ex) || {};
      x.rec = rec;
      x.date = rec.start;
      x.done = false;
      x.doneAt = "";
    } else delete x.rec;
    if (!time && !o) delete x.time;
    if (c && c.checked !== !!x.done && !rec)
      setDone(findTask(ns.id, x.id).s, x, c.checked);
    save();
    if (x.date) calSel = x.date;
    $("#tdlg").close();
    render();
    toast(
      rec
        ? `🔁 Tarefa recorrente ${o ? "atualizada" : "criada"}: aparece até ${br(rec.end)}.`
        : o
          ? "Tarefa atualizada."
          : "Tarefa criada.",
    );
  }
});
document.addEventListener("click", (e) => {
  const b = e.target.closest('[data-a="tedit"]');
  if (b) openTask(b.dataset.id, b.dataset.tid, null, null, b.dataset.rec || null);
});
$("#tdlg").addEventListener("close", () => {
  const d = $("#dlg");
  if (d && d.open && detId && S.subjects.some((x) => x.id === detId))
    detail(detId);
});
$("#tdlg").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.id === "td-n")
    $("#tdlg").querySelector("[data-w=save]").click();
});

/* ações do calendário */
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-a]");
  if (!b) return;
  const a = b.dataset.a;
  if (a === "cview") {
    calV = b.dataset.v;
    try {
      localStorage.setItem("corrente-cal-view", calV);
    } catch (x) {}
    if (calV === "week") {
      calW = fmt(monday(parse(calSel || fmt(now()))));
      wkScroll = null;
    } else {
      calM = (calSel || fmt(now())).slice(0, 7);
    }
    renderCal();
  } else if (a === "wnav") {
    const v = +b.dataset.v;
    if (v === 0) {
      calW = fmt(monday(now()));
      calSel = fmt(now());
      wkScroll = null;
    } else {
      calW = fmt(addD(parse(calW), 7 * v));
      const k = fmt(addD(parse(calSel), 7 * v));
      calSel = k;
    }
    renderCal();
  } else if (a === "wfull") {
    wkFull = !wkFull;
    wkHH = 0;
    renderCal();
  } else if (a === "wsel") {
    calSel = b.dataset.k;
    renderCal();
  } else if (a === "dnav") {
    const v = +b.dataset.v;
    calSel = v === 0 ? fmt(now()) : fmt(addD(parse(calSel || fmt(now())), v));
    calM = calSel.slice(0, 7);
    calW = fmt(monday(parse(calSel)));
    renderCal();
  } else if (a === "wss") {
    studyDetail(b.dataset.sid, b.dataset.k, b.dataset.i);
  } else if (a === "tall") {
    calSel = fmt(now());
    calM = calSel.slice(0, 7);
    calW = fmt(monday(now()));
    fromHome = true;
    location.hash = "calendario";
  } else if (a === "wslot") {
    if (e.target.closest(".wk-ev,.wk-chip,.wk-pv")) return;
    if (Date.now() - (dragEnd.skipClick || 0) < 60) return;
    const r = b.getBoundingClientRect(),
      m = Math.max(
        TOFF,
        Math.min(
          TEND - 30,
          Math.floor((((e.clientY - r.top) / HH) * 60 + TOFF) / 30) * 30,
        ),
      );
    calSel = b.dataset.day;
    openTask("", null, b.dataset.day, mhm(m));
  }
});

/* ===== Histórico ===== */
let hV = (() => {
    try {
      const v = localStorage.getItem("corrente-hist-view");
      return ["day", "week", "month", "year"].includes(v) ? v : "week";
    } catch (e) {
      return "week";
    }
  })(),
  hOff = 0;
function hPeriod(v, off) {
  const t = now();
  if (v === "day") {
    const d = addD(t, off);
    return {
      keys: [fmt(d)],
      label: d.toLocaleDateString("pt-BR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
    };
  }
  if (v === "week") {
    const m = addD(monday(t), 7 * off),
      keys = Array.from({ length: 7 }, (_, i) => fmt(addD(m, i))),
      a = parse(keys[0]),
      b = parse(keys[6]);
    return {
      keys,
      label:
        a.getMonth() === b.getMonth()
          ? `${a.getDate()} – ${b.getDate()} de ${MESES[b.getMonth()]} de ${b.getFullYear()}`
          : `${a.getDate()} de ${MESES[a.getMonth()].slice(0, 3)} – ${b.getDate()} de ${MESES[b.getMonth()].slice(0, 3)} de ${b.getFullYear()}`,
    };
  }
  if (v === "year") {
    const y = t.getFullYear() + off,
      n = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 366 : 365;
    return {
      keys: Array.from({ length: n }, (_, i) => fmt(new Date(y, 0, i + 1, 12))),
      label: String(y),
    };
  }
  const f = new Date(t.getFullYear(), t.getMonth() + off, 1, 12),
    n = new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate();
  return {
    keys: Array.from({ length: n }, (_, i) =>
      fmt(new Date(f.getFullYear(), f.getMonth(), i + 1, 12)),
    ),
    label:
      MESES[f.getMonth()][0].toUpperCase() +
      MESES[f.getMonth()].slice(1) +
      " de " +
      f.getFullYear(),
  };
}
const hMin = (s, keys) => keys.reduce((a, k) => a + (s.days[k] || 0), 0);
function hDelta(cur, prev, unit, pr) {
  if (!prev && !cur) return `<span class='eq'>—</span>`;
  if (!prev)
    return `<span class='up'>▲ novo</span> <span>(sem estudo ${pr} ${unit} anterior)</span>`;
  const p = Math.round(((cur - prev) / prev) * 100);
  if (p === 0)
    return `<span class='eq'>= igual ${pr === "na" ? "à" : "ao"} ${unit} anterior</span> <span>(${hh(prev)})</span>`;
  return `<span class='${p > 0 ? "up" : "dw"}'>${p > 0 ? "▲ +" : "▼ −"}${Math.abs(p)}%</span> <span>vs ${unit} anterior (${hh(prev)})</span>`;
}
function renderHist() {
  const el = $("#hist");
  if (!el) return;
  const P = hPeriod(hV, hOff),
    Q = hPeriod(hV, hOff - 1),
    unit = { day: "dia", week: "semana", month: "mês", year: "ano" }[hV],
    pr = hV === "week" ? "na" : "no",
    ths = hV === "week" ? "nesta" : "neste";
  const rows = S.subjects
    .map((s) => ({
      s,
      c: hMin(s, P.keys),
      q: hMin(s, Q.keys),
      d: P.keys.filter((k) => k in s.days).length,
      done: (s.topics || []).filter(
        (x) => x.done && P.keys.includes(x.doneAt || x.date || ""),
      ),
      lg: (S.log || [])
        .filter((x) => x.sid === s.id && P.keys.includes(x.d))
        .sort((a, b) =>
          a.d < b.d ? -1 : a.d > b.d ? 1 : (a.h || 0) - (b.h || 0),
        ),
    }))
    .filter(
      (r) => r.c > 0 || r.q > 0 || r.d > 0 || r.done.length || r.lg.length,
    );
  rows.sort((a, b) => b.c - a.c || b.q - a.q);
  const tot = rows.reduce((a, r) => a + r.c, 0),
    totQ = rows.reduce((a, r) => a + r.q, 0),
    allDays = new Set();
  S.subjects.forEach((s) =>
    P.keys.forEach((k) => {
      if (k in s.days) allDays.add(k);
    }),
  );
  const nDone = rows.reduce((a, r) => a + r.done.length, 0),
    t = fmt(now());
  const seg = `<div class='seg' role='group' aria-label='Período do histórico'>${[
    ["day", "Diário"],
    ["week", "Semanal"],
    ["month", "Mensal"],
    ["year", "Anual"],
  ]
    .map(
      ([k, l]) =>
        `<button class='${hV === k ? "on" : ""}' data-a='hview' data-v='${k}'>${l}</button>`,
    )
    .join("")}</div>`;
  const nav = `<span style='display:flex;gap:6px'><button class='btn' data-a='hnav' data-v='-1' aria-label='Período anterior'>‹</button><button class='btn' data-a='hnav' data-v='0'>Hoje</button><button class='btn' data-a='hnav' data-v='1' aria-label='Próximo período'${hOff >= 0 ? " disabled" : ""}>›</button></span>`;
  let body;
  if (!rows.length)
    body = `<p class='sub'>Nenhum estudo registrado ${ths} ${unit}.</p>`;
  else {
    const sum = `<div class='hsum'><div><b>${tot ? hh(tot) : "0 min"}</b><span>estudado ${pr} ${unit}</span></div><div><b>${hDelta(tot, totQ, unit, pr).replace(/<span>.*?<\/span>/g, "")}</b><span>${totQ ? "vs " + unit + " anterior (" + hh(totQ) + ")" : "sem " + unit + " anterior para comparar"}</span></div><div><b>${allDays.size}${hV === "day" ? "" : " de " + P.keys.length}</b><span>${hV === "day" ? "dia com estudo" : "dias com estudo"}</span></div><div><b>${nDone}</b><span>tarefa${pl(nDone)} concluída${pl(nDone)}</span></div></div>`;
    const stack = tot
      ? `<div class='hstack' role='img' aria-label='Divisão do tempo entre matérias'>${rows
          .filter((r) => r.c > 0)
          .map(
            (r) =>
              `<i style='--c:${r.s.color};width:${(r.c / tot) * 100}%' title='${esc(r.s.name)}: ${Math.round((r.c / tot) * 100)}%'></i>`,
          )
          .join("")}</div>`
      : "";
    const list = rows
      .map((r) => {
        const share = tot ? Math.round((r.c / tot) * 100) : 0;
        const tasks = r.done.length
          ? `<details><summary>${r.done.length} tarefa${pl(r.done.length)} concluída${pl(r.done.length)}</summary><ul>${r.done
              .slice()
              .sort((a, b) => ((a.doneAt || "") < (b.doneAt || "") ? -1 : 1))
              .map(
                (x) =>
                  `<li>${esc(x.name)}${hV === "day" ? "" : " · " + br(x.doneAt || x.date)}${x.est ? " · " + hh(x.est) : ""}</li>`,
              )
              .join("")}</ul></details>`
          : "";
        return `<div class='hrow' style='--c:${r.s.color}'><div class='hh2'><b>${esc(r.s.name)}${r.s.arch ? " (arquivada)" : ""}</b><span class='hv'>${r.c ? hh(r.c) : r.d ? "sem tempo registrado" : "0 min"}</span></div>
   <div class='hbar' aria-hidden='true'><div style='width:${share}%'></div></div>
   <div class='hmeta'><span>${tot && r.c ? `<b style='color:var(--ink)'>${share}%</b> do tempo estudado${tot === r.c ? " (só ela)" : ""}` : "sem tempo " + ths + " " + unit}</span><span>${hDelta(r.c, r.q, unit, pr)}</span>${hV !== "day" ? `<span>${r.d} dia${pl(r.d)} estudado${pl(r.d)}</span>` : ""}</div>${tasks}${r.lg.length ? `<details class='hlog' open><summary>${r.lg.length} registro${pl(r.lg.length)} do que estudei</summary><ul>${r.lg.map((x) => `<li>${lgLine(x)}</li>`).join("")}</ul></details>` : ""}</div>`;
      })
      .join("");
    body = sum + stack + `<div class='hs'>${list}</div>`;
  }
  el.innerHTML = `<div class='ch'><h2 style='text-transform:none'>📊 Histórico <span style='font-weight:500;font-size:1rem;color:var(--muted)'>· ${esc(P.label)}${hOff === 0 ? " (atual)" : ""}</span></h2><div class='vt'>${seg}${nav}</div></div>${body}${reflHtml(hV, P)}`;
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-a]");
  if (!b) return;
  const a = b.dataset.a;
  if (a === "hview") {
    hV = b.dataset.v;
    hOff = 0;
    try {
      localStorage.setItem("corrente-hist-view", hV);
    } catch (x) {}
    renderHist();
  } else if (a === "hnav") {
    const v = +b.dataset.v;
    hOff = v === 0 ? 0 : Math.min(0, hOff + v);
    renderHist();
  }
});

/* ===== V27: Feitas do dia (Histórico) ===== */
let ddK = null;
const sessParts = (a, b) => {
  const p = [];
  let c = a;
  while (fmt(c) < fmt(b)) {
    const n = new Date(c.getFullYear(), c.getMonth(), c.getDate() + 1);
    p.push([fmt(c), (n - c) / 6e4]);
    c = n;
  }
  p.push([fmt(c), (b - c) / 6e4]);
  return p;
};
function ddSessDay(s, k) {
  let tot = 0,
    unp = 0;
  (s.sessions || []).forEach((q) => {
    sessParts(new Date(q[0]), new Date(q[1])).forEach(([d, m]) => {
      if (d === k) {
        tot += Math.round(m);
        if (q[2]) unp += Math.round(m);
      }
    });
  });
  return { tot, unp };
}
/* ===== Editar / apagar bloco de estudo (usado pela tela "Feitas do dia" e pelo modal do calendário) ===== */
function sessDelete(s, q) {
  const a0 = new Date(q[0]),
    b0 = new Date(q[1]),
    dur = Math.round((b0 - a0) / 6e4),
    r = lzRefundSess(s, q),
    unp = !!q[2];
  s.du = s.du || {};
  sessParts(a0, b0).forEach(([d, m]) => {
    s.days[d] = Math.max(0, (s.days[d] || 0) - Math.round(m));
    if (unp) s.du[d] = Math.max(0, (s.du[d] || 0) - Math.round(m));
  });
  Object.keys(s.days).forEach((d) => {
    if (!(s.days[d] > 0)) delete s.days[d];
  });
  Object.keys(s.du).forEach((d) => {
    if (!(d in s.days) || s.du[d] > s.days[d]) s.du[d] = s.days[d] || 0;
    if (!s.du[d]) delete s.du[d];
  });
  s.sessions = s.sessions.filter((x) => x !== q);
  const L = (S.log || []).filter(
    (x) => x.sid === s.id && x.d === fmt(a0) && x.h === a0.getHours(),
  );
  if (L.length) {
    const g = L.reduce((p, x) =>
      Math.abs(x.m - dur) < Math.abs(p.m - dur) ? x : p,
    );
    S.log = S.log.filter((x) => x !== g);
  }
  return r;
}
/* Início/duração/término ligados (edição de estudo):
   término menor que o início = dia seguinte (sessão que passa da meia-noite);
   término igual ao início = duração zero, inválida. */
const seMins = (t) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t || "");
  if (!m) return null;
  const v = +m[1] * 60 + +m[2];
  return v >= 0 && v < 1440 ? v : null;
};
const seEndTime = (start, dur) => {
  const a = seMins(start);
  if (a == null || !(Math.round(+dur) >= 1)) return "";
  const v = (a + Math.round(+dur)) % 1440;
  return p2(Math.floor(v / 60)) + ":" + p2(v % 60);
};
const seDurEnd = (start, end) => {
  const a = seMins(start),
    b = seMins(end);
  if (a == null || b == null) return 0;
  let d = b - a;
  if (d < 0) d += 1440;
  return d;
};
/* o = { date:'AAAA-MM-DD', time:'HH:MM', dur:min, sid?:id da matéria nova,
   log?:{w,f,comp,cans,dif,rev} }. Retorna { err } ou { na, nb, subject, revNew }.
   Se o.log vier, também atualiza (ou cria) a anotação do bloco: texto,
   concentração e captura (compreensão/cansaço/dificuldade/revisão).
   Campo de captura presente mas vazio/inválido limpa o campo do registro;
   campo ausente em o.log não é tocado. rev virando Sim agenda as revisões
   espaçadas; rev Sim->Não NÃO apaga revisões já agendadas. */
function sessEdit(s, q, o) {
  const ma = +new Date(q[0]),
    mb = +new Date(q[1]),
    a0 = new Date(ma),
    b0 = new Date(mb),
    dur = Math.round(+o.dur),
    ns = o.sid ? S.subjects.find((x) => x.id === o.sid) : s;
  if (!o.time || !o.date || !(dur >= 1 && dur <= 1440))
    return { err: "Informe data, início e duração válidos (1 a 1440 min)." };
  if (!ns) return { err: "Matéria não encontrada." };
  const na = new Date(o.date + "T" + o.time + ":00"),
    nb = new Date(+na + dur * 6e4);
  if (isNaN(na) || nb > new Date())
    return {
      err: "Esse bloco terminaria no futuro. Ajuste o início, a duração ou o término.",
    };
  const oldDur = Math.round((mb - ma) / 6e4),
    moved = ns !== s,
    oldP = sessParts(a0, b0),
    newP = sessParts(na, nb),
    q2Old = !!q[2],
    unpOld = q2Old || impAt(s, fmt(a0)) === 0,
    /* o.unp manda (linha do tempo: no plano / fora do plano, dos dois
       lados); sem ele, trocar para matéria fora do plano marca fora */
    unp =
      o.unp !== undefined
        ? !!o.unp
        : !!q[2] || (moved && impAt(ns, fmt(na)) === 0),
    changed =
      dur !== oldDur || fmt(na) !== fmt(a0) || moved || unp !== unpOld,
    rf = changed ? lzRefundSess(s, q) : null;
  q[2] = unp ? 1 : 0;
  const clean = (x) => {
    x.du = x.du || {};
    Object.keys(x.days).forEach((d) => {
      if (!(x.days[d] > 0)) {
        delete x.days[d];
        delete x.du[d];
      }
    });
    Object.keys(x.du).forEach((d) => {
      if (!(d in x.days) || x.du[d] > x.days[d]) x.du[d] = x.days[d] || 0;
      if (!x.du[d]) delete x.du[d];
    });
  };
  s.du = s.du || {};
  ns.du = ns.du || {};
  s.dp = s.dp || {};
  ns.dp = ns.dp || {};
  oldP.forEach(([d, m]) => {
    s.days[d] = Math.max(0, (s.days[d] || 0) - Math.round(m));
    if (unpOld) s.du[d] = Math.max(0, (s.du[d] || 0) - Math.round(m));
    if (!q2Old && impAt(s, d) === 0)
      s.dp[d] = Math.max(0, (s.dp[d] || 0) - Math.round(m));
  });
  newP.forEach(([d, m]) => {
    ns.days[d] = (ns.days[d] || 0) + Math.round(m);
    if (unp) ns.du[d] = (ns.du[d] || 0) + Math.round(m);
    /* no plano mesmo com importância zero: dp guarda os minutos que contam */
    if (!unp && impAt(ns, d) === 0) ns.dp[d] = (ns.dp[d] || 0) + Math.round(m);
  });
  [s, ns].forEach((x) =>
    Object.keys(x.dp).forEach((d) => {
      if (!x.dp[d] || !(x.days[d] > 0)) delete x.dp[d];
      else if (x.dp[d] > x.days[d]) x.dp[d] = x.days[d];
    }),
  );
  clean(s);
  if (moved) {
    clean(ns);
    s.sessions = (s.sessions || []).filter((x) => x !== q);
    (ns.sessions = ns.sessions || []).push(q);
  }
  const L = (S.log || []).filter(
      (x) => x.sid === s.id && x.d === fmt(a0) && x.h === a0.getHours(),
    ),
    g0 = L.length
      ? L.reduce((p, x) =>
          Math.abs(x.m - oldDur) < Math.abs(p.m - oldDur) ? x : p,
        )
      : null;
  let g = g0;
  const oldRev = g0 ? g0.rev : undefined;
  if (g && (L.length === 1 || o.log || moved)) {
    g.sid = ns.id;
    g.d = fmt(na);
    g.h = na.getHours();
    g.m = dur;
    if (unp) {
      g.u = 1;
      delete g.xb;
    } else {
      delete g.u;
      g.xb = xbCalc(dur);
    }
  }
  let revNew = false;
  if (o.log) {
    const w = (o.log.w || "").trim().slice(0, 120),
      fv = Math.round(+o.log.f),
      f = fv >= 1 && fv <= 5 ? fv : 0,
      ex = typeof sessExtra === "function" ? sessExtra(o.log) : {};
    if (g) {
      g.w = w;
      g.f = f;
      ["comp", "cans", "dif", "rev"].forEach((campo) => {
        if (!(campo in o.log)) return;
        if (ex[campo] !== undefined) g[campo] = ex[campo];
        else delete g[campo];
      });
    } else if (w || f || Object.keys(ex).length) {
      g = addLog(ns, fmt(na), dur, String(na.getHours()), w, f, ex);
      if (g) {
        if (unp) g.u = 1;
        else g.xb = xbCalc(dur);
      }
    }
    revNew = ex.rev === 1 && oldRev !== 1;
    if (revNew && typeof schedRev === "function")
      schedRev(
        ns,
        {
          id: g ? g.id : "l" + Date.now().toString(36),
          name: w.slice(0, 80) || "Revisar " + ns.name,
          rv: true,
        },
        fmt(na),
      );
  }
  if (q.length > 4 && (+na !== ma || +nb !== mb)) q.length = 4; /* editou horário/duração: as pausas gravadas deixam de valer */
  q[0] = iso(na);
  q[1] = iso(nb);
  if (rf && !unp) {
    const nid = q[3]
        ? lzGain(ns, dur, "timer")
        : lzGainD(ns, dur, "manual", fmt(na), true),
      ne = nid && lzCfg().led.find((x) => x.id === nid);
    if (ne && q[3]) q[3] = ne.t;
    if (nid && rf.bonus) lzBonus(nid);
  }
  return { na, nb, subject: ns, revNew };
}
function renderDD() {
  const el = $("#dd");
  if (!el || curPage !== "relatorio" || rTab !== "hist") return;
  const t = fmt(now());
  if (!ddK || ddK > t) ddK = t;
  const k = ddK,
    title = parse(k).toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  const rows = [];
  S.subjects.forEach((s) => {
    const sd = ddSessDay(s, k);
    (s.sessions || []).forEach((q) => {
      const a = new Date(q[0]),
        b = new Date(q[1]);
      if (fmt(a) !== k) return;
      rows.push({ t: "s", s, q, a, b, o: a.getHours() * 60 + a.getMinutes() });
    });
    if (k in s.days) {
      const res = Math.max(0, (s.days[k] || 0) - sd.tot);
      if (res >= 1 || sd.tot === 0)
        rows.push({
          t: "m",
          s,
          res,
          ru: Math.max(0, Math.min(res, ((s.du && s.du[k]) || 0) - sd.unp)),
          o: 2000,
        });
    }
  });
  rows.sort((x, y) => x.o - y.o);
  const T = [];
  S.subjects.forEach((s) =>
    (s.topics || []).forEach((x) => {
      if (x.done && (x.doneAt || x.date) === k) T.push({ s, x });
    }),
  );
  const lgs = (s, h) =>
    (S.log || []).filter(
      (x) =>
        x.sid === s.id && x.d === k && (h == null ? x.h == null : x.h === h),
    );
  const lgH = (L) =>
    L.length
      ? `<div class="sub" style="margin:2px 0 0;font-size:.85rem">${L.map((x) => "📝 " + (x.w ? esc(x.w) : "sem descrição") + (x.f ? " · " + x.f + "/5 ★" : "")).join(" · ")}</div>`
      : "";
  const R = rows
    .map((r) => {
      const s = r.s,
        off = impAt(s, k) === 0;
      if (r.t === "s") {
        const m = Math.round((r.b - r.a) / 6e4),
          unp = !!r.q[2] || (off && !((s.dp && s.dp[k]) >= m)),
          span = fmt(r.b) !== k ? ` · termina em ${br(fmt(r.b))}` : "",
          at = `data-sid="${s.id}" data-ma="${+r.a}" data-mb="${+r.b}"`;
        return `<div class="hrow ddr" style="--c:${s.color}"><div class="hh2"><b>${esc(s.name)}${s.arch ? " (arquivada)" : ""}</b><span class="est">${r.q[3] ? "⏱ Cronômetro" : "🕒 Registro com horário"}${span}</span></div>
   <div class="ddf"><label>Início<input type="time" data-dd="st" ${at} value="${hm(r.a)}"></label><label>Duração (min)<input type="number" min="1" max="1440" data-dd="du" ${at} value="${m}"></label><label>Término<input type="time" data-dd="en" ${at} value="${hm(r.b)}"></label><label>Tipo<select data-dd="pl" ${at}><option value="1"${unp ? "" : " selected"}>Planejada</option><option value="0"${unp ? " selected" : ""}>Não planejada</option></select></label><button class="ghost danger" data-dd="delsess" ${at} aria-label="Excluir bloco">🗑 Excluir</button></div>
   ${pausaTxt(r.q) ? `<div class="sub" style="margin:2px 0 0;font-size:.85rem">🕖 Começou às <b>${hm(sesRa(r.q))}</b> · ☕ ${pausaTxt(r.q)}: ${pausaHrs(r.q)}. O campo Início acima é o horário contado, já descontadas as pausas.</div>` : ""}${off ? '<div class="sub" style="margin:2px 0 0;font-size:.8rem">Matéria fora do plano neste dia: só conta como planejada se você marcar Planejada.</div>' : ""}${lgH(lgs(s, r.a.getHours()))}</div>`;
      }
      const unp = off || (r.res > 0 && r.ru >= r.res - 0.5),
        mix = !off && r.ru > 0.5 && r.ru < r.res - 0.5,
        at = `data-sid="${s.id}"`;
      return `<div class="hrow ddr" style="--c:${s.color}"><div class="hh2"><b>${esc(s.name)}${s.arch ? " (arquivada)" : ""}</b><span class="est">✍️ Registro manual (sem horário)</span></div>
  <div class="ddf"><label>Tempo (min)<input type="number" min="0" max="1440" data-dd="rm" ${at} value="${Math.round(r.res)}"></label><label>Tipo<select data-dd="rp" ${at}${off ? " disabled" : ""}><option value="1"${unp || mix ? "" : " selected"}>Planejada</option><option value="0"${unp && !mix ? " selected" : ""}>Não planejada</option>${mix ? `<option value="" selected disabled>Misto (${Math.round(r.ru)} min fora do plano)</option>` : ""}</select></label><button class="ghost danger" data-dd="delman" ${at} aria-label="Excluir registro">🗑 Excluir</button></div>
  ${lgH(lgs(s, null))}</div>`;
    })
    .join("");
  const TR = T.map(({ s, x }) => {
    const at = `data-sid="${s.id}" data-tid="${x.id}"`,
      pb = x.exam
        ? "📝 Prova"
        : x.date
          ? "📅 Planejada" +
            (x.date !== k ? " para " + br(x.date) : "") +
            (x.time ? " às " + x.time : "")
          : "Avulsa (sem data planejada)";
    return `<div class="hrow ddr" style="--c:${s.color}"><div class="hh2"><b>✓ ${xn(x)}</b><span class="est">${esc(s.name)}</span></div>
  <div class="ddf"><label>Tempo (min)<input type="number" min="0" max="1440" data-dd="tm" ${at} value="${x.est || 0}"></label><span class="est">${pb}${x.spent ? " · ⏱ cronometrado " + hh(x.spent) : ""}</span><button class="ghost" data-dd="reopen" ${at}>Reabrir</button></div></div>`;
  }).join("");
  const tot = allTot(k),
    pn = plTot(k);
  el.innerHTML = `<div class='ch'><h2 style='text-transform:none'>✅ Feitas do dia <span style='font-weight:500;font-size:1rem;color:var(--muted)'>· ${esc(title)}${k === t ? " (hoje)" : ""}</span></h2><div class='vt'><span style='display:flex;gap:6px;align-items:center;flex-wrap:wrap'><button class='btn' data-dd='nav' data-v='-1' aria-label='Dia anterior'>‹</button><input type='date' data-dd='date' value='${k}' max='${t}' aria-label='Escolher dia' style='background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 10px;color:var(--ink)'><button class='btn' data-dd='nav' data-v='0'>Hoje</button><button class='btn' data-dd='nav' data-v='1' aria-label='Próximo dia'${k >= t ? " disabled" : ""}>›</button></span></div></div>
 <div class='hsum'><div><b>${hh(Math.round(tot))}</b><span>total do dia</span></div><div><b>${hh(Math.round(pn))}</b><span>planejado</span></div><div><b>${hh(Math.round(tot - pn))}</b><span>fora do plano</span></div><div><b>${T.length}</b><span>tarefa${pl(T.length)} concluída${pl(T.length)}</span></div></div>
 <p class='sub' style='margin:8px 0 0;font-size:.8rem'>Edite início, duração, término e tipo direto aqui (término menor que o início conta como dia seguinte). Tempo, streak e XP se recalculam. Lazer e Elos já creditados não são refeitos, exceto ao marcar uma sessão como não planejada.</p>
 <div class='hs' style='margin-top:10px'>${R || ""}${TR || ""}${!R && !TR ? '<p class="sub">Nada registrado neste dia.</p>' : ""}</div>`;
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-dd]");
  if (!b || b.disabled) return;
  const a = b.dataset.dd;
  if (a === "nav") {
    const v = +b.dataset.v,
      t = fmt(now());
    ddK = v === 0 ? t : fmt(addD(parse(ddK || t), v));
    if (ddK > t) ddK = t;
    renderDD();
  } else if (a === "reopen") {
    const s = S.subjects.find((x) => x.id === b.dataset.sid),
      x = s && (s.topics || []).find((y) => y.id === b.dataset.tid);
    if (!x) return;
    setDone(s, x, false);
    save();
    render();
    toast("Tarefa reaberta.");
  } else if (a === "delsess") {
    const s = S.subjects.find((x) => x.id === b.dataset.sid);
    if (!s) return;
    const ma = +b.dataset.ma,
      mb = +b.dataset.mb,
      q = (s.sessions || []).find(
        (x) => +new Date(x[0]) === ma && +new Date(x[1]) === mb,
      );
    if (!q) {
      toast("Sessão não encontrada.");
      render();
      return;
    }
    const a0 = new Date(ma),
      b0 = new Date(mb),
      dur = Math.round((mb - ma) / 6e4);
    if (
      !confirm(
        "Excluir este bloco de " +
          s.name +
          " (" +
          hh(dur) +
          ")?\n\nO tempo sai do dia e lazer, Elos, XP e streak são recalculados.",
      )
    )
      return;
    const r = sessDelete(s, q);
    save();
    render();
    toast(
      "Bloco excluído." +
        (r
          ? " Lazer e Elos estornados (" + lzS(-r.lz).replace("+", "−") + ")."
          : ""),
    );
  } else if (a === "delman") {
    const s = S.subjects.find((x) => x.id === b.dataset.sid);
    if (!s) return;
    const k = ddK,
      sd = ddSessDay(s, k),
      cur = Math.max(0, (s.days[k] || 0) - sd.tot);
    if (
      !confirm(
        "Excluir o registro manual de " +
          s.name +
          " (" +
          hh(cur) +
          ") neste dia?\n\nO tempo sai do dia e lazer, Elos, XP e streak são recalculados.",
      )
    )
      return;
    const r = lzRefundManual(s, k);
    s.days[k] = sd.tot;
    s.du = s.du || {};
    const du = Math.min(s.days[k], sd.unp);
    if (du > 0) s.du[k] = du;
    else delete s.du[k];
    if (!(s.days[k] > 0)) {
      delete s.days[k];
      delete s.du[k];
    }
    S.log = (S.log || []).filter(
      (x) => !(x.sid === s.id && x.d === k && x.h == null),
    );
    save();
    render();
    toast("Registro excluído." + (r ? " Lazer e Elos estornados." : ""));
  }
});
document.addEventListener("change", (e) => {
  const el = e.target,
    a = el.dataset && el.dataset.dd;
  if (!a || a === "nav" || a === "reopen" || a === "delsess" || a === "delman")
    return;
  if (a === "date") {
    const t = fmt(now());
    ddK = el.value && el.value <= t ? el.value : t;
    renderDD();
    return;
  }
  const s = S.subjects.find((x) => x.id === el.dataset.sid);
  if (!s) return;
  const k = ddK,
    row = el.closest(".ddr");
  if (a === "st" || a === "du" || a === "en" || a === "pl") {
    const ma = +el.dataset.ma,
      mb = +el.dataset.mb,
      q = (s.sessions || []).find(
        (x) => +new Date(x[0]) === ma && +new Date(x[1]) === mb,
      );
    if (!q) {
      toast("Sessão não encontrada.");
      render();
      return;
    }
    const a0 = new Date(ma),
      b0 = new Date(mb);
    if (a === "pl") {
      const toPl = el.value === "1";
      if (!toPl) {
        if (q[2]) {
          render();
          return;
        }
        mkUnp(s.id, ma, mb);
        return;
      }
      if (!q[2]) {
        render();
        return;
      }
      if (
        !confirm(
          "Voltar esta sessão para planejada? O tempo volta a valer para streak e XP, mas o lazer e os Elos que foram removidos não são devolvidos.",
        )
      ) {
        render();
        return;
      }
      s.du = s.du || {};
      s.dp = s.dp || {};
      sessParts(a0, b0).forEach(([d, m]) => {
        s.du[d] = Math.max(0, (s.du[d] || 0) - Math.round(m));
        if (impAt(s, d) === 0) s.dp[d] = (s.dp[d] || 0) + Math.round(m);
      });
      q[2] = 0;
      (S.log || []).forEach((x) => {
        if (x.sid === s.id && x.d === fmt(a0) && x.h === a0.getHours() && x.u) {
          delete x.u;
          x.xb = xbCalc(x.m);
        }
      });
      save();
      render();
      toast("Sessão marcada como planejada.");
      return;
    }
    const hhmm = row.querySelector('[data-dd="st"]').value,
      dur =
        a === "en"
          ? seDurEnd(hhmm, row.querySelector('[data-dd="en"]').value)
          : Math.round(+row.querySelector('[data-dd="du"]').value);
    if (!hhmm || !(dur >= 1 && dur <= 1440)) {
      toast("Informe início, duração e término válidos (1 a 1440 min; término igual ao início é duração zero).");
      render();
      return;
    }
    const res = sessEdit(s, q, { date: fmt(a0), time: hhmm, dur });
    if (res.err) {
      toast(res.err);
      render();
      return;
    }
    const na = res.na;
    save();
    render();
    toast(
      fmt(na) !== k
        ? "Sessão movida para " + br(fmt(na)) + "."
        : "Sessão atualizada.",
    );
    return;
  }
  if (a === "rm" || a === "rp") {
    const sd = ddSessDay(s, k),
      cur = Math.max(0, (s.days[k] || 0) - sd.tot),
      curU = Math.max(0, Math.min(cur, ((s.du && s.du[k]) || 0) - sd.unp));
    let nr = cur,
      nu = curU;
    if (a === "rm") {
      nr = Math.max(0, Math.round(+el.value || 0));
      nu =
        cur > 0 ? (curU >= cur - 0.5 ? nr : Math.min(nr, Math.round(curU))) : 0;
    } else {
      if (el.value === "") return;
      nu = el.value === "1" ? 0 : cur;
    }
    const rm = a === "rm" && nr !== cur ? lzRefundManual(s, k) : null;
    s.days[k] = sd.tot + nr;
    s.du = s.du || {};
    const du = Math.min(s.days[k], sd.unp + nu);
    if (du > 0) s.du[k] = du;
    else delete s.du[k];
    if (!(s.days[k] > 0)) {
      delete s.days[k];
      delete s.du[k];
      S.log = (S.log || []).filter(
        (x) => !(x.sid === s.id && x.d === k && x.h == null),
      );
    }
    if (rm) {
      const pm = Math.max(0, nr - nu);
      if (pm > 0 && impAt(s, k) !== 0) lzGainD(s, pm, "manual", k, false);
    }
    save();
    render();
    toast("Registro atualizado." + (rm ? " Lazer e Elos recalculados." : ""));
    return;
  }
  if (a === "tm") {
    const x = (s.topics || []).find((y) => y.id === el.dataset.tid);
    if (!x) return;
    const old = x.est || 0,
      nv = Math.max(0, Math.min(1440, Math.round(+el.value || 0))),
      sd = ddSessDay(s, k);
    x.est = nv;
    if (x.dur && nv > 0) x.dur = Math.max(SNAP, nv);
    if (
      !x.exam &&
      old > 0 &&
      (s.days[k] || 0) === old &&
      sd.tot === 0 &&
      !(s.topics || []).some((y) => y !== x && y.done && y.doneAt === k)
    ) {
      s.days[k] = nv;
      if (s.du && s.du[k] > nv) s.du[k] = nv;
    }
    save();
    render();
    toast("Tempo da tarefa atualizado.");
  }
});

/* ===== Navegação entre páginas ===== */
const OBJ = ["metas", "desafio", "contratos"];
let objTab = "metas";
function objShow() {
  OBJ.forEach((n) => {
    const e = $("#obj-" + n);
    if (e) e.hidden = n !== rTab;
  });
}
document.addEventListener("click", (e) => {
  const b = e.target.closest('[data-a="objtab"]');
  if (!b) return;
  objTab = b.dataset.v;
  objShow();
});
const PAGES = [
  "relatorio",
  "lazer",
  "lost",
  "lumi",
  "feed",
  "loja",
  "lumiia",
  "ligas",
  // "config" precisa estar aqui desde o início: a rota inicial roda
  // antes de configuracoes.js carregar, e sem isto o F5 em #config
  // caía na tela inicial. configuracoes.js só adiciona se faltar,
  // então não duplica.
  "config",
];
/* ALTERADO v20 */ let curPage = "",
  fromHome = false;
function route() {
  let h = decodeURIComponent(location.hash.slice(1));
  if (OBJ.includes(h)) {
    rTab = h;
    h = "relatorio";
  }
  if (h === "planejamento") {
    rTab = "planej";
    h = "relatorio";
  }
  if (h === "objetivos") {
    rTab = "metas";
    h = "relatorio";
  }
  if (h === "calendario") {
    rTab = "cal";
    h = "relatorio";
  }
  if (h === "tarefas") {
    rTab = "tarefas";
    h = "relatorio";
  }
  if (h === "historico") {
    rTab = "hist";
    h = "relatorio";
  }
  const p = PAGES.includes(h) ? h : "",
    ch = p !== curPage;
  curPage = p;
  $("#home").hidden = !!p;
  PAGES.forEach((n) => {
    const e = $("#pg-" + n);
    if (e) e.hidden = n !== p;
  });
  if (ch) window.scrollTo(0, 0);
  objShow();
  render();
}
window.addEventListener("hashchange", route);
document.addEventListener("click", (e) => {
  const b = e.target.closest('[data-a="nav"],[data-a="back"]');
  if (!b) return;
  if (b.dataset.a === "nav") {
    fromHome = true;
    let pg = b.dataset.p;
    if (OBJ.includes(pg)) {
      rTab = pg;
      pg = "relatorio";
    } else if (pg === "planejamento") {
      rTab = "planej";
      pg = "relatorio";
    } else if (pg === "objetivos") {
      rTab = "metas";
      pg = "relatorio";
    } else if (pg === "calendario") {
      rTab = "cal";
      pg = "relatorio";
    } else if (pg === "historico") {
      rTab = "hist";
      pg = "relatorio";
    } else if (pg === "relatorio") rTab = "rel";
    if (location.hash === "#" + pg) route();
    else location.hash = pg;
  } else if (fromHome) history.back();
  else {
    history.replaceState(null, "", location.pathname + location.search);
    route();
  }
});
