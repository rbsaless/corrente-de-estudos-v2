/* ===== Ligas v2: classificação (top 10 sobe, 10 do meio permanece, 10 últimos caem), com Elos e lazer de bônus/punição.
   Este arquivo guarda o estado, fecha as semanas e aplica as recompensas. A simulação (bots, rivais, fantasmas) fica em ligas-bots.js. ===== */
(()=>{
const LG=[['Ferro','#8b8aa8'],['Bronze','#cd7f32'],['Prata','#aab4c2'],['Ouro','#f5b301'],['Platina','#4fb8b2'],['Esmeralda','#10b981'],['Safira','#3b82f6'],['Rubi','#e5484d'],['Ametista','#9b5cff'],['Diamante','#38bdf8'],['Mestre','#f97316'],['Grão-Mestre','#dc2626'],['Desafiante','#14b8a6'],['Épica','#a855f7'],['Lendária','#eab308'],['Mítica','#ec4899'],['Celestial','#6366f1'],['Imortal','#f43f5e']];
const NL=LG.length,meta=L=>10+5*L,NP=30,ZU=10,ZD=10;
const DIF=[{id:'facil',n:'Fácil',m:.9},{id:'medio',n:'Médio',m:1},{id:'desafiador',n:'Desafiador',m:1.1},{id:'dificil',n:'Difícil',m:1.2}];   /* multiplicador das horas dos bots e rivais */   /* NP participantes; ZU primeiros sobem; ZD últimos descem */
const css=document.createElement('style');
css.textContent=`#lg .g4{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:12px 0}#lg .k{background:var(--bg);border-radius:16px;padding:12px 14px}#lg .k small{display:block;color:var(--muted);font-size:.78rem}#lg .k b{font:800 1.3rem "Bricolage Grotesque","DM Sans",sans-serif}
#lg table{width:100%;border-collapse:collapse;font-size:.88rem}#lg th{text-align:left;color:var(--muted);font-weight:600;padding:7px 10px;border-bottom:1px solid var(--line)}#lg td{padding:6px 10px;border-bottom:1px solid var(--line)}#lg td.r,#lg th.r{text-align:right;white-space:nowrap}#lg tr.me td{background:var(--bg);font-weight:700}
#lg tr.zu td:first-child{box-shadow:inset 4px 0 #00a878}#lg tr.zd td:first-child{box-shadow:inset 4px 0 #e5484d}#lg tr.cut td{border-top:2px dashed var(--muted)}#lg tr.cutd td{border-top:2px dashed #e5484d}#lg .lgd{color:var(--muted);font-size:.8rem}
#lg .dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px;vertical-align:middle}#lg .up{color:#00a878;font-weight:700}#lg .dn{color:#e5484d;font-weight:700}#lg .st{color:var(--muted);font-weight:700}#lg .sc{max-height:360px;overflow:auto;border:1px solid var(--line);border-radius:14px;margin-top:8px}#lg .nw{margin:4px 0;font-size:.88rem}`;
document.head.appendChild(css);
const addK=(k,n)=>fmt(addD(parse(k),n));
const wkOf=d=>fmt(monday(d));
const dayH=M=>[0,1,2,3,4,5].map(i=>stkTot(addK(M,i))/60);   /* horas de seg a sáb; domingo não conta */
const hrs=M=>dayH(M).reduce((a,b)=>a+b,0);
const lastDone=()=>{const M=wkOf(now());return fmt(now())>=addK(M,6)?M:addK(M,-7)};
const fmtH=h=>hh(Math.round(h*60));
const dm=k=>k.slice(8)+'/'+k.slice(5,7);
function cfg(){const g=S.leg=(S.leg&&typeof S.leg==='object')?S.leg:{};g.hist=Array.isArray(g.hist)?g.hist:[];g.lv=+g.lv||0;g.stk=+g.stk||0;if(!DIF.some(d=>d.id===g.dif))g.dif='medio';
 ['rv','gh','h2h'].forEach(k=>{g[k]=(g[k]&&typeof g[k]==='object')?g[k]:{}});g.news=Array.isArray(g.news)?g.news:[];return g}
function firstStudy(){let f='';S.subjects.forEach(x=>Object.keys(x.days||{}).forEach(d=>{if((x.days[d]||0)>0&&(!f||d<f))f=d}));return f}
function init(){const g=cfg(),ld=lastDone(),fs=firstStudy(),fm=fs?wkOf(parse(fs)):'',ws=[];
 for(let i=0;i<4;i++){const M=addK(ld,-7*i);if(fm&&M>=fm)ws.push(M)}
 const hs=ws.map(M=>({w:M,h:Math.round(hrs(M)*100)/100})),avg=hs.length?hs.reduce((a,x)=>a+x.h,0)/hs.length:0;
 let lv=1;for(let L=1;L<=NL;L++)if(meta(L)<=avg)lv=L;
 g.lv=lv;g.wk=ld;g.safe=1;g.ini={avg:Math.round(avg*100)/100,n:hs.length};
 g.hist=hs.reverse().map(x=>({w:x.w,h:x.h,ref:1}));save();
 setTimeout(()=>toast('🏅 Você entrou na liga '+LG[lv-1][0]+(hs.length?' (média de '+fmtH(avg)+' por semana nas últimas '+hs.length+' semanas).':'.')),400)}
/* Recompensas: promoção (e top 10 na Imortal) dá Elos + lazer, com bônus de Elos por sequência; rebaixamento tira Elos (pode ficar negativo) e lazer. */
const rwUp=(T,s,first)=>({el:Math.round((40+12*T)*Math.min(2,1+.25*(s-1)))+(first?50:0),lz:30+6*T});
const rwDn=L=>({el:20+6*L,lz:15+3*L});
function reward(r,from,to,pos,g){let el=0,lz=0,note='';
 if(r==='up'||r==='top'){g.stk=(g.stk||0)+1;const T=r==='up'?to:NL,v=rwUp(T,g.stk,pos===0);el=v.el;lz=v.lz;note=r==='up'?'Liga: promovido para '+LG[to-1][0]+' ('+(pos+1)+'º lugar)':'Liga: top 10 na '+LG[NL-1][0]+' ('+(pos+1)+'º lugar)'}
 else{g.stk=0;if(r==='down'){const v=rwDn(from);el=-v.el;lz=-v.lz;note='Liga: rebaixado de '+LG[from-1][0]+' para '+LG[to-1][0]}}
 if(el>0)elosAdd(el);else if(el<0)elCfg().s+=-el;   /* saldo de Elos pode ficar negativo (dívida) */
 const z=lzCfg();if(lz&&z.on)z.led.push({id:lzId(),t:Date.now(),type:'chal',min:lz,note});else lz=0;
 return{el,lz}}
function settle(){const g=cfg();if(!g.lv)init();const SIM=window.__ligaSim;if(!SIM)return;SIM.fresh();SIM.sync();const ld=lastDone();let n=0,last=null;
 while(n++<60){const nx=addK(g.wk,7);if(nx>ld)break;
  const L=g.lv,E=SIM.closeWeek(nx),m=SIM.mv(E.pos,L,E.h,g.safe),rw=reward(m.r,L,m.to,E.pos,g);
  const e={w:nx,h:Math.round(E.h*100)/100,from:L,to:m.to,r:m.r,pos:E.pos,n:E.n,el:rw.el,lz:rw.lz,st:g.stk};if(m.sp)e.sp=1;
  g.hist.push(e);g.lv=m.to;g.wk=nx;g.safe=0;last={e,c:n}}
 if(last){if(g.hist.length>80)g.hist.splice(0,g.hist.length-80);save();const e=last.e,nm=LG[e.to-1][0];
  const ex=(e.el?' '+(e.el>0?'+':'−')+Math.abs(e.el)+' Elos':'')+(e.lz?' · '+(e.lz>0?'+':'−')+Math.abs(e.lz)+' min de lazer':'');
  toast((last.c>1?last.c+' semanas fechadas. ':'')+'🏅 '+(e.pos+1)+'º de '+e.n+': '+(e.r==='up'?'subiu para '+nm+'!':e.r==='top'?'top 10 na '+nm+'!':e.r==='down'?'caiu para '+nm+'.':'permaneceu na '+nm+'.'+(e.sp?' Proteção da primeira semana.':''))+ex)}}
function ligaRender(){const g=cfg();if(!g.lv)return;const b=document.getElementById('lg-btn');if(b)b.textContent='🏅 Ligas · '+LG[g.lv-1][0];
 const el=document.getElementById('lg');if(!el||curPage!=='ligas')return;const SIM=window.__ligaSim;if(SIM)el.innerHTML=SIM.page()}
render=(f=>function(){try{settle()}catch(e){console.error('Ligas:',e)}const r=f.apply(this,arguments);try{ligaRender()}catch(e){console.error('Ligas:',e)}return r})(render);
window.__liga={DIF,cfg,settle,ligaRender,init,hrs,dayH,meta,LG,NP,ZU,ZD,rwUp,rwDn,fmtH,addK,wkOf,dm,firstStudy};
})();
