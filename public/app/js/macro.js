/* ============ RATES AND THE SHILLING ============ */
function cleanMacro(o){
  const out={cbr:null,tb91:null,infl:null,usd:null,usdYr:null,asOf:'',src:[],note:'',u:{}};
  if(!o||typeof o!=='object'||Array.isArray(o)) return out;
  ['cbr','tb91','infl','usd','usdYr'].forEach(k=>{ const v=yNum(o[k]); out[k]=(v!==null&&Math.abs(v)<1e5)?v:null; });
  out.asOf=/^\d{4}-\d{2}-\d{2}$/.test(String(o.asOf||''))?String(o.asOf):'';
  out.src=(Array.isArray(o.src)?o.src:[]).slice(0,10).map(pUrl).filter(Boolean);
  out.note=pTxt(o.note,400);
  if(o.u&&typeof o.u==='object') ['cbr','tb91','infl','usd','usdYr'].forEach(k=>{ if((o.u[k]===1||o.u[k]===true)&&out[k]!==null) out.u[k]=1; });
  return out;
}
function macW(){ if(!DB.macro||typeof DB.macro!=='object'||DB.macro.cbr===undefined) DB.macro=cleanMacro(DB.macro); if(!DB.macro.u) DB.macro.u={}; return DB.macro; }
function macUCount(){ return DB.macro&&DB.macro.u?Object.keys(DB.macro.u).length:0; }
function cleanExpo(o){
  const out={}; if(!o||typeof o!=='object'||Array.isArray(o)) return out;
  const ok=['bank','ins','exp','imp','both','dom','rate'];
  Object.keys(o).slice(0,400).forEach(t=>{ const k=String(t).toUpperCase().replace(/[^A-Z0-9.\-]/g,'').slice(0,14); if(k&&ok.includes(o[t])) out[k]=o[t]; });
  return out;
}
function expoDefault(t){
  if(isBank(t)) return 'bank'; if(isIns(t)) return 'ins';
  return ({'Agricultural':'exp','Automobiles & Accessories':'imp','Energy & Petroleum':'imp','Manufacturing & Allied':'both','Construction & Allied':'both','Telecommunication':'both','Commercial & Services':'dom','REITs':'rate','Investment':'rate','Investment Services':'rate','Exchange Traded Funds':'rate'})[sectorOf(t)]||'dom';
}
function expoOf(t){ return (DB.expo&&DB.expo[t])||expoDefault(t); }
function expoSet(v){ if(!DB.expo) DB.expo={}; if(v) DB.expo[CUR]=v; else delete DB.expo[CUR]; drawMacro(); markDirty(); refreshFX(); }
document.querySelectorAll('.min').forEach(el=>el.addEventListener('input',()=>{
  const k=el.dataset.m, w=macW();
  if(k==='asOf') w.asOf=/^\d{4}-\d{2}-\d{2}$/.test(el.value)?el.value:'';
  else { const v=yNum(el.value); w[k]=(v!==null&&Math.abs(v)<1e5)?v:null; if(w.u[k]){ delete w.u[k]; el.classList.remove('aival'); } }
  markDirty(); drawMacroRead(); refreshFX();
}));
function macroLines(t){
  const m=DB.macro||cleanMacro({}), ex=expoOf(t), rfv=rf(), facts=[];
  if(m.cbr!==null) facts.push('central bank rate '+fmt(m.cbr,2)+'%');
  if(m.tb91!==null) facts.push('91-day bill '+fmt(m.tb91,2)+'%');
  facts.push('364-day bill '+fmt(rfv,2)+'%');
  if(m.infl!==null) facts.push('inflation '+fmt(m.infl,1)+'%');
  let usdl='';
  if(m.usd!==null&&m.usdYr!==null&&m.usdYr>0){ const pc=(m.usd-m.usdYr)/m.usdYr*100; usdl=`The dollar went from ${fmt(m.usdYr,2)} to ${fmt(m.usd,2)} shillings over the year (${pc>=0?'+':''}${fmt(pc,1)}%, so the shilling is ${pc>0.05?'weaker':pc<-0.05?'stronger':'about unchanged'}).`; }
  else if(m.usd!==null) usdl=`The dollar is at ${fmt(m.usd,2)} shillings.`;
  if(m.usd!==null) facts.push('dollar '+fmt(m.usd,2));
  const real=(m.infl!==null)?rfv-m.infl:null;
  const T={
    bank:`Banks earn the gap between what they lend at and what they pay depositors, and many hold a large share of their assets in government paper. With the bill at ${fmt(rfv,1)}%, ask how much of its income is interest on government securities, and whether borrowers are coping at these rates. Rising bad loans (see the NPL ratio) are the usual price of high rates.`,
    ins:`Insurers earn on the investments behind their reserves, so a higher bill and bond yield lifts investment income over time. Rising yields also cut the market value of bonds already held. Ask what mix of bills, bonds, shares and property it holds.`,
    exp:`This company earns dollars. A weaker shilling raises its shilling revenue if its costs are in shillings, and a stronger one does the opposite. ${usdl} Check which currency it sells in, how much of its cost is in dollars, and whether it hedges.`,
    imp:`This company buys in dollars. A weaker shilling raises its costs, and the question is whether it can pass that on in its prices. ${usdl} Check how much of its cost of sales is imported and whether it has foreign-currency loans.`,
    both:`This company both imports inputs and exports products, so a move in the shilling hits cost and revenue at once. ${usdl} Check which side is bigger and whether it hedges.`,
    dom:`Mostly shillings in and shillings out, so the exchange rate matters less directly. Interest rates still matter through its borrowing costs and through what customers can afford to spend.`,
    rate:`The value of property and funds tends to move against interest rates: when the risk-free bill yield rises, income from a building or a fund looks less attractive beside it. Compare its distribution yield with the ${fmt(rfv,1)}% bill.`};
  let text=T[ex]||'';
  const r=ratios(t);
  if(!isBank(t)&&!isIns(t)&&has(r.de)&&r.de>1) text+=` Its debt is ${fmt(r.de,2)} times its equity, so changes in interest rates reach its profit more strongly.`;
  return {facts:facts.join(', '),text,real,ex,usdl};
}
function drawMacroRead(){
  const el=$('macRead'); if(!el) return;
  const m=DB.macro||cleanMacro({}), L=macroLines(CUR), nU=macUCount();
  const have=['cbr','tb91','infl','usd','usdYr'].filter(k=>m[k]!==null).length;
  el.innerHTML=
    `<ul class="yrflags">`+
    `<li><span class="pill y">Now</span><span>${esc(L.facts.charAt(0).toUpperCase()+L.facts.slice(1))}.${m.asOf?' As at '+esc(m.asOf)+'.':''}</span></li>`+
    (L.real!==null?`<li><span class="pill ${L.real>=0?'g':'r'}">Real return</span><span>The 364-day bill pays ${esc(fmt(L.real,1))} percentage points ${L.real>=0?'above':'below'} inflation. A share has to beat that, as well as the bill itself, to be worth the extra risk.</span></li>`:'')+
    `<li><span class="pill g">${esc(({bank:'A lender',ins:'An investor',exp:'An exporter',imp:'An importer',both:'Imports and exports',dom:'Mostly local',rate:'Rate-sensitive'})[L.ex])}</span><span>${esc(L.text)}</span></li>`+
    (nU?'<li><span class="pill y">Unchecked</span><span>Some of the figures above came from the AI and have not been checked.</span></li>':'')+
    `</ul><p class="cp" style="margin:6px 0 0">${have<5?'Enter the rest of the figures above for a fuller picture. ':''}These are general tendencies, not a forecast and not advice about this company.</p>`;
}
function drawMacro(){
  const box=$('c-macro'); if(!box) return;
  const m=DB.macro||cleanMacro({});
  box.querySelectorAll('.min').forEach(el=>{ const k=el.dataset.m; if(document.activeElement!==el) el.value=(m[k]===null||m[k]===undefined||m[k]==='')?'':m[k]; el.classList.toggle('aival',!!(m.u&&m.u[k])); });
  $('macRf').textContent=fmt(rf(),2)+'%';
  $('expoSel').value=(DB.expo&&DB.expo[CUR])||'';
  const nU=macUCount(), have=['cbr','tb91','infl','usd','usdYr'].filter(k=>m[k]!==null).length, pill=$('fp-macro');
  pill.textContent=nU?nU+' unchecked':have?have+' of 5':''; pill.className='fillpill '+(nU?'part':have===5?'done':'');
  const P=prov(), on=$('apiKey').value.trim().length>10;
  $('macStat').textContent=!on?'Link an account in section 10 first':!P.search?P.label+' cannot search, switch to Gemini or Claude':nU?nU+' waiting to be checked':'Ready. '+P.label+' will search';
  drawMacroRead();
}
function macVerify(){
  const nU=macUCount(); if(!nU) return toast('Nothing is waiting to be checked');
  if(!confirm(`Mark the ${nU} AI-supplied rate figures as checked?\n\nOnly do this once you have compared them with the Central Bank of Kenya and the statistics bureau.`)) return;
  pushUndo('marking the rates checked'); macW().u={}; drawMacro(); markDirty(); refreshFX(); toast('Marked as checked');
}
function macClear(){
  if(!macUCount()) return toast('No AI entries to clear');
  pushUndo("the AI's rate figures"); const w=macW(); Object.keys(w.u).forEach(k=>{ w[k]=null; }); w.u={}; w.src=[]; w.note=''; drawMacro(); markDirty(); refreshFX(); toast('AI entries removed');
}
async function aiMacro(){
  const key=$('apiKey').value.trim(), out=$('macOut');
  if(key.length<10){ toast('Link an AI account in section 10 first'); return openSection('s-ai',true); }
  const P=prov(), model=$('aiModel').value.trim()||P.model;
  out.classList.remove('hide');
  if(!P.search){ out.innerHTML='<b style="color:var(--brick)">'+esc(P.label)+' cannot search from here.</b><div style="margin-top:6px;color:var(--ink-2)">Rates change every few weeks, and a model answering from memory will give old ones. Switch to Gemini or Claude in section 10, or type the figures in from the Central Bank of Kenya.</div>'; return; }
  const b=parseFloat($('budget').value)||0; if(b&&spent>=b) return toast('Token budget used up. Raise it in section 10.');
  const prompt=`Find the current Kenyan interest-rate and exchange-rate figures below. Search the web and prefer the Central Bank of Kenya (centralbank.go.ke) for rates and the shilling, and the Kenya National Bureau of Statistics (knbs.or.ke) for inflation.

Return ONLY a JSON object. No prose, no markdown fences. Shape, with EXAMPLE numbers you must replace:
{"cbr":0.0,"tb91":0.0,"infl":0.0,"usd":0.0,"usdYr":0.0,"asOf":"2026-01-31","sources":["https://..."],"unsure":["usdYr"],"notes":""}

Meanings:
  cbr: the Central Bank Rate set by the Monetary Policy Committee at its latest meeting, in percent.
  tb91: the average yield on the 91-day Treasury bill at the most recent auction, in percent.
  infl: Kenya's overall consumer price inflation for the latest month published, year on year, in percent.
  usd: the Central Bank's indicative mean exchange rate, shillings per one US dollar, latest available.
  usdYr: the same rate about twelve months before that date.
  asOf: the date of the newest figure you used, YYYY-MM-DD.

Rules: use null for anything you cannot confirm in a source. Do NOT estimate or use memory. Give each number to the precision the source gives. List in "unsure" any key you are less than confident about. Today is ${new Date().toISOString().slice(0,10)}.`;
  $('macBtn').disabled=true; out.innerHTML='<span style="color:var(--ink-3)">'+esc(P.label)+' is searching…</span>';
  const note=t=>{ out.innerHTML='<span style="color:var(--ochre-lite)">'+esc(t)+'</span>'; };
  try{
    const body=P.researchBody(model,prompt);
    if(body.max_tokens) body.max_tokens=2500; if(body.generationConfig) body.generationConfig.maxOutputTokens=2500;
    const j=await callAPI(P,model,key,body,note);
    const raw=P.text(j); spent+=P.used(j)||0; searches+=(P.searches?P.searches(j):0); drawTokens();
    const o=profJson(raw); if(!o||typeof o!=='object'||Array.isArray(o)) throw new Error('The reply was not usable JSON. Raw start: '+String(raw).slice(0,140));
    const inc=cleanMacro(Object.assign({},o,{u:null,src:o.sources,note:o.notes}));
    const keys=['cbr','tb91','infl','usd','usdYr'], any=keys.some(k=>inc[k]!==null);
    if(!any) throw new Error('It found no figure it could confirm. Type them in from the Central Bank of Kenya instead.');
    pushUndo('the AI rate figures'); const w=macW(), got=[], kept=[];
    keys.forEach(k=>{ if(inc[k]===null) return; if(w[k]!==null&&!w.u[k]){ kept.push(k); return; } w[k]=inc[k]; w.u[k]=1; got.push(k); });
    if(inc.asOf&&got.length&&!kept.includes("usd")&&!(w.usd!==null&&!got.includes("usd"))) w.asOf=inc.asOf;
    w.src=(inc.src||[]).concat(w.src||[]).filter((u,i,a)=>a.indexOf(u)===i).slice(0,10); if(inc.note) w.note=inc.note;
    drawMacro(); markDirty(); refreshFX();
    const lab={cbr:'central bank rate',tb91:'91-day bill',infl:'inflation',usd:'dollar now',usdYr:'dollar a year ago'};
    const un=(Array.isArray(o.unsure)?o.unsure:[]).map(String).filter(k=>got.includes(k));
    out.innerHTML=`<b style="color:var(--bottle-lite)">${got.length} figure${got.length===1?'':'s'} filled, none checked yet</b><div style="margin-top:6px;color:var(--ink-2)">${got.map(k=>esc(lab[k])).join(', ')||'nothing new'}</div>`+
      (kept.length?`<div style="margin-top:8px;color:var(--ink-3)">Left alone because you had typed them: ${kept.map(k=>esc(lab[k])).join(', ')}.</div>`:'')+
      (un.length?`<div style="margin-top:8px;color:var(--brick)"><b>It flagged these as shaky:</b> ${un.map(k=>esc(lab[k])).join(', ')}.</div>`:'')+
      (inc.note?`<div style="margin-top:8px;color:var(--ink-3)">Its note: ${esc(inc.note)}</div>`:'')+
      (inc.src.length?`<div class="lnks" style="margin-top:8px">${inc.src.map(u=>`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u.replace(/^https?:\/\/(www\.)?/,'').slice(0,44))} &#8599;</a>`).join('')}</div>`:'<div style="margin-top:8px;color:var(--brick)">It gave no sources. Treat these as unproven.</div>');
  }catch(err){
    const why=explain429(err.info);
    out.innerHTML='<b style="color:var(--brick)">'+esc(String(err.message).slice(0,300))+'</b>'+(why?'<div style="margin-top:8px;color:var(--ink-2)">'+why+'</div>':'')+'<div style="margin-top:8px;color:var(--ink-3)">Nothing was changed.</div>';
  }
  $('macBtn').disabled=false; drawMacro();
}

