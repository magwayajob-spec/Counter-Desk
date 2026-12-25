/* ============ FIVE-YEAR RECORD ============
   Five slots, newest first. Each slot: a year and five figures. Anything the AI fills carries a flag
   inside its own row (row.u), so sorting the rows can never separate a figure from its flag. The
   record is read-only analysis: it never feeds the score. Cleaners are function declarations
   because hydrate() can call them before this part of the script has run. */
function yrFields(){ return ['rev','ni','eps','dps','eq']; }
function yNum(v){ if(v===null||v===undefined||v==='') return null; const x=typeof v==='number'?v:parseFloat(String(v).replace(/[,\s]/g,'')); return (isFinite(x)&&Math.abs(x)<1e12)?x:null; }
function yYear(v){ const x=parseInt(v,10); return (isFinite(x)&&x>=1990&&x<=2100)?x:null; }
function yBlank(){ return {y:null,rev:null,ni:null,eps:null,dps:null,eq:null,u:{}}; }
function yHas(r){ return !!r && (r.y!==null || yrFields().some(f=>r[f]!==null)); }
function cleanYrsOne(o){
  const out={rows:[],asOf:'',src:[],note:''};
  const src=(o&&Array.isArray(o.rows))?o.rows.slice(0,10):[];
  for(let i=0;i<10;i++){
    const r=src[i], c=yBlank();
    if(r&&typeof r==='object'&&!Array.isArray(r)){
      c.y=yYear(r.y); yrFields().forEach(f=>{ c[f]=yNum(r[f]); });
      if(r.u&&typeof r.u==='object') yrFields().forEach(f=>{ if((r.u[f]===1||r.u[f]===true)&&c[f]!==null) c.u[f]=1; });
    }
    out.rows.push(c);
  }
  if(o&&typeof o==='object'){
    out.asOf=/^\d{4}-\d{2}(-\d{2})?$/.test(String(o.asOf||''))?String(o.asOf):'';
    out.src=(Array.isArray(o.src)?o.src:[]).slice(0,10).map(u=>String(u||'').trim()).filter(u=>/^https?:\/\/[^\s<>"'`]{4,280}$/i.test(u));
    out.note=String(o.note==null?'':o.note).replace(/<[^>]*>/g,'').replace(/[\u0000-\u001f<>`]/g,' ').replace(/\s+/g,' ').trim().slice(0,400);
  }
  return out;
}
function cleanYrs(all){
  const out={}; if(!all||typeof all!=='object'||Array.isArray(all)) return out;
  Object.keys(all).slice(0,400).forEach(t=>{
    const k=String(t).toUpperCase().replace(/[^A-Z0-9.\-]/g,'').slice(0,14); if(!k) return;
    const c=cleanYrsOne(all[t]); if(c.rows.some(yHas)) out[k]=c;
  });
  return out;
}
function yrGet(t){ return (DB.yrs&&DB.yrs[t])||null; }
function yrW(t){ if(!DB.yrs) DB.yrs={}; if(!DB.yrs[t]) DB.yrs[t]=cleanYrsOne({}); return DB.yrs[t]; }
function yrUCount(t){ const y=yrGet(t); return y?y.rows.reduce((a,r)=>a+Object.keys(r.u||{}).length,0):0; }
function yrSortRows(w){ w.rows.sort((a,b)=>(b.y===null?-1:b.y)-(a.y===null?-1:a.y)); }
document.querySelectorAll('.yin').forEach(el=>el.addEventListener('input',()=>{
  const i=+el.dataset.i, f=el.dataset.f, w=yrW(CUR), r=w.rows[i];
  r[f]=(f==='y')?yYear(el.value):yNum(el.value);
  if(r.u[f]){ delete r.u[f]; el.classList.remove('aival'); }
  if(!w.rows.some(yHas)) delete DB.yrs[CUR];
  markDirty(); drawYearsCalc();
}));
function pctTxt(v,dp){ return has(v)?(v>0?'+':'')+fmt(v,dp===undefined?1:dp)+'%':'n/a'; }
function cagr(list,f){
  const a=list.filter(r=>r[f]!==null); if(a.length<2) return null;
  const nw=a[0], od=a[a.length-1];
  if(!(nw[f]>0&&od[f]>0)) return null;
  const yrs=(nw.y!==null&&od.y!==null&&nw.y>od.y)?(nw.y-od.y):(list.indexOf(od)-list.indexOf(nw));
  if(yrs<1) return null;
  return (Math.pow(nw[f]/od[f],1/yrs)-1)*100;
}
function yrCalc(t){
  const y=yrGet(t); if(!y) return null;
  const list=y.rows.filter(yHas).map(r=>Object.assign({},r)).sort((a,b)=>(b.y===null?-1:b.y)-(a.y===null?-1:a.y));
  if(!list.length) return null;
  const lab=r=>r.y!==null?String(r.y):'a year with no label';
  const adjOn=actAdjOn(t);
  list.forEach(r=>{
    r.marg=(r.ni!==null&&r.rev!==null&&r.rev>0)?r.ni/r.rev*100:null;
    const f=adjOn?actRowFactor(t,r):1; r._f=f;
    if(f!==1){ if(r.eps!==null) r.eps=r.eps*f; if(r.dps!==null) r.dps=r.dps*f; }
  });
  list.forEach((r,i)=>{
    r.pay=(r.dps!==null&&r.eps!==null&&r.eps>0)?r.dps/r.eps*100:null;
    r.cover=(r.dps!==null&&r.dps>0&&r.eps!==null)?r.eps/r.dps:null;
    r.roe=(r.ni!==null&&r.eq!==null&&r.eq>0)?r.ni/r.eq*100:null;
    const old=list.slice(i+1).find(x=>x.dps!==null);
    r.dchg=(r.dps!==null&&old&&old.dps>0)?(r.dps-old.dps)/old.dps*100:null;
    r._old=old||null;
  });
  const flags=[];
  list.forEach(r=>{
    if(r.dps!==null&&r._old&&r._old.dps>0){
      if(r.dps===0) flags.push({c:'r',tag:'Skipped',txt:`No dividend for ${lab(r)}, after ${fmt(r._old.dps,2)} the year before. A skipped dividend usually means the company could not afford it or needed the cash.`});
      else if(r.dps<r._old.dps*0.999) flags.push({c:'r',tag:'Cut',txt:`Dividend cut in ${lab(r)}, from ${fmt(r._old.dps,2)} to ${fmt(r.dps,2)} (${pctTxt(r.dchg,0)}).`});
    }
    if(r.dps!==null&&r.dps>0&&r.eps!==null&&r.eps<=0) flags.push({c:'r',tag:'Loss',txt:`Paid ${fmt(r.dps,2)} a share in ${lab(r)} while earning nothing. Dividends paid from reserves cannot go on for ever.`});
    else if(r.pay!==null&&r.pay>100) flags.push({c:'r',tag:'Uncovered',txt:`Paid out ${fmt(r.pay,0)}% of earnings in ${lab(r)}. More went out than came in.`});
    else if(r.pay!==null&&r.pay>85) flags.push({c:'y',tag:'Tight',txt:`Paid out ${fmt(r.pay,0)}% of earnings in ${lab(r)}, which leaves little room for a bad year.`});
    if((r.ni!==null&&r.ni<0)||(r.eps!==null&&r.eps<0)) flags.push({c:'r',tag:'Loss year',txt:`A loss in ${lab(r)}.`});
  });
  // how many years in a row the dividend was held or raised, counting back from the newest
  let streak=0; const dl=list.filter(r=>r.dps!==null);
  for(let i=0;i<dl.length-1;i++){ if(dl[i].dps>0 && dl[i].dps>=dl[i+1].dps*0.999) streak++; else break; }
  const paid=dl.filter(r=>r.dps>0).length;
  const g={rev:cagr(list,'rev'),ni:cagr(list,'ni'),eps:cagr(list,'eps'),dps:cagr(list,'dps')};
  if(g.ni!==null&&g.ni<0) flags.push({c:'y',tag:'Shrinking',txt:`Profit has fallen by about ${fmt(-g.ni,1)}% a year over the period.`});
  if(g.rev!==null&&g.ni!==null&&g.ni<g.rev-8) flags.push({c:'y',tag:'Margins',txt:`Revenue grew ${fmt(g.rev,1)}% a year but profit only ${fmt(g.ni,1)}%. Costs are growing faster than sales.`});
  if(streak>=3) flags.unshift({c:'g',tag:'Steady',txt:`The dividend was held or raised ${streak} years running, counting back from ${lab(dl[0])}.`});
  actWarn(t,list).forEach(w=>flags.push(w));
  const filled=list.length;
  if(filled<3) flags.push({c:'y',tag:'Thin',txt:`Only ${filled} year${filled===1?'':'s'} entered. Growth rates need at least three.`});
  const roes=list.map(r=>r.roe).filter(v=>has(v)), mg=list.filter(r=>r.marg!==null);
  return {list,flags,g,paid,dn:dl.length,streak,adjOn,
    roeAvg:roes.length?roes.reduce((a,b)=>a+b,0)/roes.length:null,
    margNew:mg.length?mg[0].marg:null, margOld:mg.length>1?mg[mg.length-1].marg:null};
}
function yrBars(list,f,title,dp){
  const chron=list.slice().reverse(), vals=chron.map(r=>r[f]);
  const mx=Math.max(1e-9,...vals.filter(v=>v!==null).map(Math.abs));
  const bars=chron.map(r=>{ const v=r[f]; if(v===null) return '<i class="nil" style="height:2px"></i>'; return `<i class="${v<0?'neg':''}" style="height:${Math.max(3,Math.round(Math.abs(v)/mx*44))}px" title="${esc(r.y!==null?r.y:'')}: ${esc(fmt(v,dp))}"></i>`; }).join('');
  const a=chron[0], b=chron[chron.length-1];
  return `<div class="yb"><div class="t">${title}</div><div class="bs">${bars}</div><div class="c"><span>${a.y!==null?a.y:''}</span><span>${b.y!==null?b.y:''}</span></div></div>`;
}
function drawYearsCalc(){
  const c=yrCalc(CUR), rd=$('yrRead'); if(!rd) return;
  for(let i=0;i<10;i++){ ['pay','cov','roe','mar','rg','eg'].forEach(k=>{ const e=$('yc-'+k+'-'+i); if(e) e.innerHTML='&mdash;'; }); }
  const w=yrGet(CUR);
  if(w){
    w.rows.forEach((r,i)=>{
      if(!yHas(r)) return;
      const pay=(r.dps!==null&&r.eps!==null&&r.eps>0)?r.dps/r.eps*100:null;
      const cov=(r.dps!==null&&r.dps>0&&r.eps!==null)?r.eps/r.dps:null;
      const roe=(r.ni!==null&&r.eq!==null&&r.eq>0)?r.ni/r.eq*100:null;
      if(has(pay)) $('yc-pay-'+i).textContent=fmt(pay,0)+'%';
      if(has(cov)) $('yc-cov-'+i).textContent=fmt(cov,1)+'×';
      if(has(roe)) $('yc-roe-'+i).textContent=fmt(roe,1)+'%';
      const mar=(r.ni!==null&&r.rev!==null&&r.rev>0)?r.ni/r.rev*100:null;
      if(has(mar)) $('yc-mar-'+i).textContent=fmt(mar,1)+'%';
      const oR=w.rows.slice(i+1).find(x=>x.rev!==null), oE=w.rows.slice(i+1).find(x=>x.eps!==null);
      if(r.rev!==null&&oR&&oR.rev>0) $('yc-rg-'+i).textContent=pctTxt((r.rev-oR.rev)/oR.rev*100);
      if(r.eps!==null&&oE&&oE.eps>0) $('yc-eg-'+i).textContent=pctTxt((r.eps-oE.eps)/oE.eps*100);
    });
  }
  const pill=$('fp-yrs'), n=w?w.rows.filter(yHas).length:0, nU=yrUCount(CUR);
  pill.textContent=nU?nU+' unchecked':n?n+(n===1?' year':' years'):''; pill.className='fillpill '+(nU?'part':n?'done':'');
  const P=prov(), on=$('apiKey').value.trim().length>10;
  $('yrStat').textContent=!on?'Link an account in section 10 first':!P.search?P.label+' cannot search, switch to Gemini or Claude':nU?nU+' figure'+(nU===1?'':'s')+' waiting to be checked':'Ready. '+P.label+' will search';
  const m=meta(CUR), nm=m?m[1]:CUR, q=encodeURIComponent;
  $('lnk-yrs').innerHTML=
    `<a href="https://www.google.com/search?q=${q('"'+nm+'" annual report financial highlights five year')}" target="_blank" rel="noopener">${esc(nm)} five-year summary &#8599;</a>`+
    `<a href="https://africanfinancials.com/?s=${q(nm)}" target="_blank" rel="noopener">African Financials &#8599;</a>`+
    `<a href="https://www.nse.co.ke/annual-reports/" target="_blank" rel="noopener">NSE annual reports &#8599;</a>`+
    `<a href="https://www.google.com/search?q=${q('"'+nm+'" dividend history')}" target="_blank" rel="noopener">${esc(nm)} dividend history &#8599;</a>`;
  if(!c||c.list.length<2){ rd.innerHTML=''; return; }
  const L=c.list;
  const stat=(v,l)=>`<div><b>${v}</b><span>${l}</span></div>`;
  rd.innerHTML=actBanner(CUR,c)+
    `<div class="yrstats">${stat(pctTxt(c.g.rev),'revenue growth a year')}${stat(pctTxt(c.g.ni),'profit growth a year')}${stat(pctTxt(c.g.eps),'EPS growth a year')}${stat(pctTxt(c.g.dps),'dividend growth a year')}${c.dn?stat(c.paid+' of '+c.dn,'years a dividend was paid'):''}${c.roeAvg!==null?stat(fmt(c.roeAvg,1)+'%','average return on equity'):''}${c.margNew!==null?stat(fmt(c.margNew,1)+'%'+(c.margOld!==null?' ('+(c.margNew-c.margOld>=0?'+':'')+fmt(c.margNew-c.margOld,1)+' pts)':''),'latest profit margin, and change'):''}</div>`+
    `<div class="yrbars">${yrBars(L,'rev','Revenue',0)}${yrBars(L,'ni','Profit',0)}${yrBars(L,'eps','EPS',2)}${yrBars(L,'dps','Dividend',2)}${yrBars(L,'roe','Return on equity %',1)}${yrBars(L,'marg','Profit margin %',1)}</div>`+
    (c.flags.length?`<ul class="yrflags">${c.flags.map(f=>`<li><span class="pill ${f.c}">${esc(f.tag)}</span><span>${esc(f.txt)}</span></li>`).join('')}</ul>`:'<p class="cp">Nothing in these years stands out as a warning.</p>')+
    `<p class="cp" style="margin:10px 0 0">Growth rates compare the oldest and newest year entered, so one unusual year at either end moves them a lot. Look at the bars as well as the percentages.</p>`;
}
function drawYears(){
  const box=$('c-yrs'); if(!box) return;
  const w=yrGet(CUR), top=new Date().getFullYear()-1;
  if(w&&w.rows.slice(5).some(yHas)) yrShow(true);
  box.querySelectorAll('.yin').forEach(el=>{
    const i=+el.dataset.i, f=el.dataset.f, r=w?w.rows[i]:yBlank();
    if(f==='y') el.placeholder=String(top-i);
    if(document.activeElement!==el) el.value=(r[f]===null||r[f]===undefined)?'':r[f];
    el.classList.toggle('aival', !!(r.u&&r.u[f]));
  });
  drawYearsCalc();
}
function yrFromMain(){
  const c=d(CUR), r0=ratios(CUR);
  const per=String(c.period||'').match(/(20\d\d)/);
  let year=per?+per[1]:null;
  if(!year){ const a=prompt('Which financial year do these figures belong to? For example 2025','' + (new Date().getFullYear()-1)); if(a===null) return; year=yYear(a); }
  if(!year) return toast('That is not a year');
  const w=yrW(CUR);
  let slot=w.rows.findIndex(r=>r.y===year);
  if(slot<0) slot=w.rows.findIndex(r=>!yHas(r));
  if(slot<0){ if(!w.rows.some(yHas)) delete DB.yrs[CUR]; return toast('All five rows are in use. Change a year or clear a row first.'); }
  pushUndo('copying this year into the five-year record');
  const row=w.rows[slot]; row.y=year;
  const src={rev:n(c.rev),ni:has(r0._ni)?r0._ni:null,eps:has(r0._eps)?r0._eps:null,dps:n(c.dps),eq:n(c.eq)};
  let k=0;
  yrFields().forEach(f=>{ if(has(src[f]) && (row[f]===null||row.u[f])){ row[f]=src[f]; delete row.u[f]; k++; } });
  yrSortRows(w); drawYears(); markDirty();
  toast(k?`Copied ${k} figure${k===1?'':'s'} into ${year}`:'Nothing to copy, or the row already had your figures');
}
function yrVerify(){
  const nU=yrUCount(CUR);
  if(!nU) return toast('Nothing is waiting to be checked');
  if(!confirm(`Mark all ${nU} AI-supplied figures in the five-year record for ${CUR} as checked?\n\nOnly do this once you have compared them with the annual reports.`)) return;
  pushUndo('marking the five-year record checked');
  yrGet(CUR).rows.forEach(r=>{ r.u={}; }); drawYears(); markDirty(); toast('Marked as checked');
}
function yrClearAi(){
  if(!yrUCount(CUR)) return toast('No AI entries to clear');
  pushUndo("the AI's five-year figures");
  const w=yrGet(CUR);
  w.rows.forEach(r=>{ Object.keys(r.u).forEach(f=>{ r[f]=null; }); r.u={}; if(!yrFields().some(f=>r[f]!==null)) r.y=null; });
  w.asOf=''; w.src=[]; w.note='';
  if(!w.rows.some(yHas)) delete DB.yrs[CUR];
  drawYears(); markDirty(); toast('AI entries removed');
}
async function aiYears(N){
  N=(N===10)?10:5;
  const key=$('apiKey').value.trim(), out=$('yrOut');
  if(key.length<10){ toast('Link an AI account in section 10 first'); return openSection('s-ai',true); }
  const P=prov(), model=$('aiModel').value.trim()||P.model;
  out.classList.remove('hide');
  if(!P.search){
    out.innerHTML='<b style="color:var(--brick)">'+esc(P.label)+' cannot search from here.</b><div style="margin-top:6px;color:var(--ink-2)">Without a search it would recall five years of figures from memory, and old figures are the ones memory gets wrong. Switch to Gemini or Claude in section 10, or fill the table from the annual reports.</div>';
    return;
  }
  const b=parseFloat($('budget').value)||0;
  if(b&&spent>=b) return toast('Token budget used up. Raise it in section 10.');
  const m=meta(CUR), bank=isBank(CUR), ins=isIns(CUR);
  const prompt=`Find the last ${N===10?'ten':'five'} completed financial years of results for ${m[1]} (ticker ${m[0]}), listed on the Nairobi Securities Exchange, Kenya, sector ${m[2]}.
Search the web. Prefer, in order: the company's own annual reports and results announcements, NSE filings (nse.co.ke), African Financials, then reputable Kenyan financial media.

Return ONLY a JSON object. No prose, no markdown fences. Here is the shape, shown with EXAMPLE values you must replace:
{"rows":[{"y":2025,"rev":1234.5,"ni":null,"eps":0,"dps":0,"eq":0}],
 "asOf":"2026-03-31","sources":["https://..."],"unsure":["2023.dps"],"notes":""}
Give up to ${N===10?'ten':'five'} rows, newest first. Replace every EXAMPLE number with a real figure, or use null when you could not confirm it.

What each field means, and the units, which matter:
  y: the calendar year in which that financial year ENDED, for example 2025.
  rev: ${bank?'total operating income (net interest income plus non-interest income)':ins?'gross written premium':'revenue'}, in KES MILLIONS.
  ni: profit after tax attributable to ordinary shareholders, in KES MILLIONS. A loss is a negative number.
  eps: basic earnings per share, in KES, to full precision. A loss is negative.
  dps: TOTAL dividend per share declared for that financial year (interim plus final), in KES, to full precision. Use 0 only if you confirmed that no dividend was declared. Use null if you do not know.
  eq: total equity attributable to ordinary shareholders at year-end, in KES MILLIONS.

Rules, because a wrong number here becomes somebody's money:
- NEVER guess, estimate or fill from memory. null is a good answer. If you can only find three years, return three rows.
- If a figure was restated in a later report, use the most recent restated figure and say so in "notes".
- If figures are printed in KES thousands or billions, convert to millions. Unit errors are the commonest way this goes wrong.
- NEVER round per-share figures. An EPS of 5.83 must be 5.83.
- WRONG COMPANY: only figures for the Nairobi-listed entity ${m[1]}, not a parent, subsidiary or namesake on another market.
- If the financial year does not end in December, say so in "notes".
- List in "unsure" any figure you are less than confident about, as year.field, for example "2023.dps".
Today is ${new Date().toISOString().slice(0,10)}.`;
  $('yrBtn').disabled=true; $('yrBtn10').disabled=true;
  out.innerHTML='<span style="color:var(--ink-3)">'+esc(P.label)+' is searching…</span>';
  const note=t=>{ out.innerHTML='<span style="color:var(--ochre-lite)">'+esc(t)+'</span>'; };
  try{
    const body=P.researchBody(model,prompt);
    if(body.max_tokens) body.max_tokens=N===10?6500:4000;
    if(body.generationConfig) body.generationConfig.maxOutputTokens=N===10?6500:4000;
    const j=await callAPI(P,model,key,body,note);
    const raw=P.text(j); spent+=P.used(j)||0; searches+=(P.searches?P.searches(j):0); drawTokens();
    const o=profJson(raw);
    if(!o||typeof o!=='object'||!Array.isArray(o.rows)) throw new Error('The reply was not usable JSON. Raw start: '+String(raw).slice(0,140));
    const inc=cleanYrsOne({rows:o.rows.map(r=>(r&&typeof r==='object')?Object.assign({},r,{u:null}):null),asOf:o.asOf,src:o.sources,note:o.notes});
    const usable=inc.rows.filter(r=>r.y!==null&&yrFields().some(f=>r[f]!==null));
    if(!usable.length) throw new Error('It found no year it could confirm. Fill the table by hand from the links above.');
    pushUndo('the AI five-year record');
    const w=yrW(CUR); let got=0, kept=0;
    usable.forEach(ir=>{
      let slot=w.rows.findIndex(r=>r.y===ir.y);
      if(slot<0) slot=w.rows.findIndex(r=>!yHas(r));
      if(slot<0) return;
      const row=w.rows[slot]; row.y=ir.y;
      yrFields().forEach(f=>{
        if(ir[f]===null) return;
        if(row[f]!==null && !row.u[f]){ kept++; return; }   // what you typed outranks an AI figure
        row[f]=ir[f]; row.u[f]=1; got++;
      });
    });
    yrSortRows(w);
    if(inc.asOf) w.asOf=inc.asOf;
    w.src=(inc.src||[]).concat(w.src||[]).filter((u,i,a)=>a.indexOf(u)===i).slice(0,10);
    if(inc.note) w.note=inc.note;
    drawYears(); markDirty();
    const unsure=(Array.isArray(o.unsure)?o.unsure:[]).map(x=>String(x).slice(0,20));
    out.innerHTML=
      `<b style="color:var(--bottle-lite)">${got} figure${got===1?'':'s'} filled across ${usable.length} year${usable.length===1?'':'s'}, none of them checked yet</b>
       ${kept?`<div style="margin-top:8px;color:var(--ink-3)">${kept} figure${kept===1?'':'s'} you had typed ${kept===1?'was':'were'} left alone.</div>`:''}
       ${unsure.length?`<div style="margin-top:8px;color:var(--brick)"><b>It flagged these as shaky:</b> ${unsure.map(esc).join(', ')}. Check those first.</div>`:''}
       ${inc.note?`<div style="margin-top:8px;color:var(--ink-3)">Its note: ${esc(inc.note)}</div>`:''}
       ${inc.src.length?`<div style="margin-top:9px;color:var(--ink-3);font-size:11.5px">Where it says it got them. Open these and check:</div><div class="lnks" style="margin-top:5px">${inc.src.map(u=>`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u.replace(/^https?:\/\/(www\.)?/,'').slice(0,44))} &#8599;</a>`).join('')}</div>`:'<div style="margin-top:9px;color:var(--brick)">It gave no sources. Treat every figure here as unproven.</div>'}`;
    toast(got+' figures filled by AI, all unchecked');
  }catch(err){
    const why=explain429(err.info);
    out.innerHTML='<b style="color:var(--brick)">'+esc(String(err.message).slice(0,300))+'</b>'
      +(why?'<div style="margin-top:8px;color:var(--ink-2)">'+why+'</div>':'')
      +'<div style="margin-top:8px;color:var(--ink-3)">Nothing was changed. You can fill the table by hand from the links above.</div>';
  }
  $('yrBtn').disabled=false; $('yrBtn10').disabled=false; drawYearsCalc();
}

/* ============ COMPARE SIDE BY SIDE ============
   Any counters, any sector, one table. Picks live in memory: a comparison is a question you are
   asking right now, not part of your research record. Until you choose, it offers the three best
   scoring peers in the sector. */
let CMP={picks:['','',''],auto:true,forCur:null};
function cmpFill(){
  const opts='<option value="">none</option>'+allCounters().slice().sort((a,b)=>a[0].localeCompare(b[0])).map(c=>`<option value="${esc(c[0])}">${esc(c[0])} - ${esc(c[1])}</option>`).join('');
  ['cmpA','cmpB','cmpC'].forEach(id=>{ const e=$(id); if(e && e.options.length!==allCounters().length+1) e.innerHTML=opts; });
}
function cmpPick(){
  CMP.picks=['cmpA','cmpB','cmpC'].map(id=>$(id).value);
  CMP.auto=false; drawCompare();
}
function cmpAuto(){
  if(window.CD_DEMO){CMP.picks=BOARD.map(c=>c[0]).filter(t=>t!==CUR).slice(0,3);return}
  const sec=sectorOf(CUR);
  const peers=allCounters().filter(c=>c[2]===sec&&c[0]!==CUR).map(c=>({t:c[0],sc:coreScore(c[0])}));
  peers.sort((a,b)=>(b.sc===null?-1:b.sc)-(a.sc===null?-1:a.sc));
  CMP.picks=[0,1,2].map(i=>peers[i]?peers[i].t:'');
}
function drawCompare(){
  const tb=$('cmpTbl'); if(!tb) return;
  cmpFill();
  if(CMP.auto && CMP.forCur!==CUR){ cmpAuto(); }
  CMP.forCur=CUR;
  ['cmpA','cmpB','cmpC'].forEach((id,i)=>{ const e=$(id); if(e && document.activeElement!==e) e.value=CMP.picks[i]||''; });
  const ts=[CUR].concat(CMP.picks.filter(x=>x&&x!==CUR)).filter((x,i,a)=>a.indexOf(x)===i);
  const R=ts.map(t=>({t,r:ratios(t),sc:coreScore(t),c:d(t),L:liquidity(t)}));
  const anyBank=ts.some(isBank), anyIns=ts.some(isIns);
  const rows=[
    ['Price, KES',x=>x.c.price,2,'','',x=>isFX(x.t)?' <span class="pill y">'+curOf(x.t)+'</span>':''],
    ['Market cap, KES bn',x=>x.r.mcap,1,'',''],
    ['P/E',x=>x.r.pe,2,'×','lo'],['P/B',x=>x.r.pb,2,'×','lo'],
    ['Dividend yield',x=>x.r.yld,1,'%','hi'],['Payout',x=>x.r.pay,0,'%',''],
    ['Return on equity',x=>x.r.roe,1,'%','hi'],['Profit margin',x=>x.r.marg,1,'%','hi'],
    ['Revenue growth',x=>x.r.rg,1,'%','hi'],['Earnings growth',x=>x.r.eg,1,'%','hi'],
    ['Debt to equity',x=>x.r.de,2,'×','lo']];
  if(anyBank) rows.push(['Bad loans (NPL)',x=>x.r.npl,1,'%','lo'],['Capital adequacy',x=>x.r.car,1,'%','hi'],['Cost to income',x=>x.r.cti,1,'%','lo'],['Net interest margin',x=>x.r.nim,1,'%','hi']);
  if(anyIns) rows.push(['Combined ratio',x=>x.r.combined,1,'%','lo'],['Solvency',x=>x.r.solv,0,'%','hi']);
  rows.push(['Desk score',x=>x.sc,0,'','hi']);
  let h='<thead><tr><th>Measure</th>'+R.map(x=>{ const m=meta(x.t); return `<th class="${x.t===CUR?'me':''}">${esc(x.t)}<small>${esc(m?m[1]:'')}</small></th>`; }).join('')+'</tr></thead><tbody>';
  rows.forEach(([lab,get,dp,suf,dir,extra])=>{
    const vals=R.map(x=>{ const v=get(x); return (has(v)&&!(lab==='P/E'&&v===-1))?Number(v):null; });
    const ok=vals.filter(v=>v!==null);
    let best=null; if(dir&&ok.length>=2) best=dir==='lo'?Math.min(...ok.filter(v=>v>0||lab!=='P/E'&&lab!=='P/B')):Math.max(...ok);
    if(best!==null&&!isFinite(best)) best=null;
    h+=`<tr><td>${esc(lab)}</td>`+R.map((x,i)=>{
      const raw=get(x), v=vals[i];
      const txt = (lab==='P/E'&&raw===-1)?'<span class="pill r">loss</span>':(v===null?'&mdash;':fmt(v,dp)+suf+(extra?extra(x):''));
      return `<td class="num ${best!==null&&v===best?'best':''}">${txt}</td>`;
    }).join('')+'</tr>';
  });
  h+='<tr><td>Can you sell it?</td>'+R.map(x=>{ const b=x.L&&x.L.band; return `<td class="num">${b?({thin:'<span class="pill r">THIN</span>',light:'<span class="pill y">light</span>',ok:'ok',deep:'deep'})[b]:'&mdash;'}</td>`; }).join('')+'</tr></tbody>';
  tb.innerHTML=h;
  const mixed=new Set(ts.map(sectorOf)).size>1;
  $('cmpNote').textContent=(ts.length<2?'Pick at least one other counter. ':'')+(mixed?'These counters are in different sectors. P/E, P/B and debt mean different things for a bank, a brewer and a telecom, so compare like with like where you can. ':'')+'A dash means the figure has not been entered for that counter.';
}
cmpFill();

/* ---------- ten-year toggle ---------- */
function yrShow(on){
  document.querySelectorAll('#yrTbl tr.yx').forEach(tr=>{ tr.hidden=!on; });
  const b=$('yrMoreBtn'); if(b) b.textContent=on?'Hide years 6 to 10':'Show years 6 to 10';
}
function yrMore(){ const hidden=document.querySelector('#yrTbl tr.yx')&&document.querySelector('#yrTbl tr.yx').hidden; yrShow(!!hidden); }

/* ============ CORPORATE ACTIONS ============
   Bonus, rights, splits and consolidations change the share count, so EPS, dividends and prices
   from before them are not comparable with later ones. The factor is what an older per-share
   figure is multiplied by to put it on today's share count. It is arithmetic on the terms you
   enter; check the company's circular for the exact terms. */
function actTypes(){ return {bonus:'Bonus issue',rights:'Rights issue',split:'Share split',cons:'Share consolidation',other:'Other'}; }
function cleanActs(all){
  const out={}; if(!all||typeof all!=='object'||Array.isArray(all)) return out;
  Object.keys(all).slice(0,400).forEach(t=>{
    const k=String(t).toUpperCase().replace(/[^A-Z0-9.\-]/g,'').slice(0,14); if(!k) return;
    const src=all[t]; if(!src||typeof src!=='object'||Array.isArray(src)) return;
    const list=(Array.isArray(src.list)?src.list:[]).slice(0,12).map(x=>{
      if(!x||typeof x!=='object') return null;
      const type=actTypes()[x.type]?x.type:null, d=/^\d{4}-\d{2}-\d{2}$/.test(String(x.d||''))?String(x.d):'';
      if(!type||!d) return null;
      const pos=v=>{ const z=yNum(v); return (z!==null&&z>0)?z:null; };
      return {type,d,a:pos(x.a),b:pos(x.b),r:pos(x.r),p:pos(x.p),note:String(x.note==null?'':x.note).replace(/<[^>]*>/g,'').replace(/[\u0000-\u001f<>`]/g,' ').trim().slice(0,120)};
    }).filter(Boolean).sort((a,b)=>a.d<b.d?1:-1);
    if(list.length) out[k]={adj:!!src.adj,list};
  });
  return out;
}
function actW(t){ if(!DB.acts) DB.acts={}; if(!DB.acts[t]) DB.acts[t]={adj:false,list:[]}; return DB.acts[t]; }
function actFactor(x,t){
  if(x.type==='bonus'&&x.a&&x.b) return x.b/(x.a+x.b);
  if(x.type==='split'&&x.a) return 1/x.a;
  if(x.type==='cons'&&x.a) return x.a;
  if(x.type==='rights'&&x.a&&x.b&&x.r){
    const P=x.p||n(d(t).price); if(!has(P)||P<=0) return null;
    const terp=(x.b*P+x.a*x.r)/(x.a+x.b); return terp/P;
  }
  return 1;
}
function actAdjOn(t){ const a=DB.acts&&DB.acts[t]; return !!(a&&a.adj&&a.list.length); }
function actRowFactor(t,row){
  const a=DB.acts[t]; let f=1;
  a.list.forEach(x=>{ const fx=actFactor(x,t), yd=parseInt(x.d.slice(0,4),10); if(fx&&row.y!==null&&row.y<yd) f*=fx; });
  return f;
}
function actDesc(x,t){
  const T=actTypes()[x.type];
  if(x.type==='bonus') return `${T}: ${x.a} new for every ${x.b} held`;
  if(x.type==='rights') return `${T}: ${x.a} new for every ${x.b} held at KES ${fmt(x.r,2)}`;
  if(x.type==='split') return `${T}: 1 share became ${x.a}`;
  if(x.type==='cons') return `${T}: ${x.a} shares became 1`;
  return T;
}
function actWarn(t,list){
  const a=DB.acts&&DB.acts[t], out=[]; if(!a||!a.list.length) return out;
  a.list.forEach(x=>{
    const fx=actFactor(x,t); if(fx===1&&x.type==='other') return;
    const yd=parseInt(x.d.slice(0,4),10);
    const aff=list.filter(r=>r.y!==null&&r.y<yd&&(r.eps!==null||r.dps!==null)).map(r=>r.y);
    if(!aff.length) return;
    if(a.adj) out.push({c:'g',tag:'Adjusted',txt:`${actDesc(x,t)} on ${x.d}. EPS and dividends for ${aff.join(', ')} are adjusted by ${fmt(fx,4)} so they compare with today's share count.`});
    else out.push({c:'y',tag:'Not like for like',txt:`${actDesc(x,t)} on ${x.d}. EPS and dividends for ${aff.join(', ')} were on a different share count${fx?` (multiply by about ${fmt(fx,4)} to compare)`:''}. Tick the adjustment box under Corporate actions to apply it.`});
  });
  return out;
}
function actBanner(t,c){
  const a=DB.acts&&DB.acts[t]; if(!a||!a.list.length||!c) return '';
  const w=c.flags.filter(f=>f.tag==='Not like for like');
  return w.length?`<div class="note" style="margin-top:12px"><b>Share count changed.</b> ${esc(w[0].txt)}${w.length>1?' (and '+(w.length-1)+' more below)':''}</div>`:'';
}
function actForm(){
  const ty=$('acType').value;
  $('acBw').hidden=(ty==='split'||ty==='cons'||ty==='other'); $('acAw').hidden=(ty==='other');
  $('acRights').hidden=(ty!=='rights');
  $('acAl').textContent = ty==='split'?'One share becomes':ty==='cons'?'Shares that become one':'New shares';
  $('acBl').textContent = 'for every ... held';
  $('acHint').textContent = ty==='bonus'?'Example: a 1-for-5 bonus is 1 new share for every 5 held.':ty==='rights'?'Example: 1 new share for every 4 held, at KES 20.':ty==='split'?'Example: each share becomes 10.':ty==='cons'?'Example: 10 shares become 1.':'Recorded as a note only. No figures are adjusted.';
}
function actAdd(){
  const ty=$('acType').value, dd=$('acDate').value, a=yNum($('acA').value), b=yNum($('acB').value), r=yNum($('acR').value), p=yNum($('acP').value);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(dd)) return toast('Pick the date it took effect');
  if(ty!=='other'&&!(a>0)) return toast('Enter the number of shares');
  if((ty==='bonus'||ty==='rights')&&!(b>0)) return toast('Enter how many shares it applies to');
  if(ty==='rights'&&!(r>0)) return toast('Enter the rights price');
  pushUndo('adding a corporate action');
  const w=actW(CUR);
  w.list.push({type:ty,d:dd,a:ty==='other'?null:a,b:(ty==='bonus'||ty==='rights')?b:null,r:ty==='rights'?r:null,p:ty==='rights'&&p>0?p:null,note:String($('acN').value||'').replace(/<[^>]*>/g,'').replace(/[<>`]/g,' ').trim().slice(0,120)});
  w.list.sort((x,y)=>x.d<y.d?1:-1); w.list=w.list.slice(0,12);
  ['acA','acB','acR','acP','acN'].forEach(i=>{ $(i).value=''; });
  drawAll(); markDirty(); toast('Corporate action recorded');
}
function actDel(i){ const w=actW(CUR); pushUndo('removing a corporate action'); w.list.splice(i,1); if(!w.list.length) delete DB.acts[CUR]; drawAll(); markDirty(); }
function actAdjToggle(on){ const w=actW(CUR); w.adj=!!on; drawAll(); markDirty(); }
function drawActs(){
  const box=$('c-acts'); if(!box) return;
  actForm();
  const a=DB.acts&&DB.acts[CUR], list=a?a.list:[];
  $('fp-acts').textContent=list.length?list.length+(list.length===1?' recorded':' recorded'):''; $('fp-acts').className='fillpill '+(list.length?'done':'');
  $('acList').innerHTML=list.map((x,i)=>{ const fx=actFactor(x,CUR);
    return `<li><b class="mono">${esc(x.d)}</b><span>${esc(actDesc(x,CUR))}${x.note?' &middot; '+esc(x.note):''}<br><span style="color:var(--ink-3)">${fx===null?'Needs the share price before the issue to work out the factor.':x.type==='other'?'No adjustment.':`Per-share figures from before this date &times; ${esc(fmt(fx,4))} to compare with today's.`}</span></span><button class="ghost x" onclick="actDel(${i})">Remove</button></li>`; }).join('');
  $('acAdjW').hidden=!list.length; $('acAdjW').style.display=list.length?'flex':'none'; $('acAdj').checked=!!(a&&a.adj);
  // the price history is not adjusted, so say so where it is shown
  const hb=$('histOut');
  if(hb&&list.length){
    const h=hist(CUR); if(h.length>1){
      const inside=list.filter(x=>x.d>=h[0].d&&x.d<=h[h.length-1].d);
      if(inside.length) hb.insertAdjacentHTML('beforeend',`<div class="liqrow bad"><span class="lbl">Share count changed</span><span style="color:var(--ink-2);font-size:12.5px">${esc(actDesc(inside[0],CUR))} on ${esc(inside[0].d)} falls inside these snapshots. Prices before it are not adjusted, so the price moves above are unreliable across that date.</span></div>`);
    }
  }
}

/* ============ DIVIDEND HISTORY ============ */
function divEvents(t){ return (DB.events||[]).filter(e=>e.tk===t&&/dividend|book/i.test(e.type)); }
function drawDividends(){
  const tb=$('divTbl'); if(!tb) return;
  const c=yrCalc(CUR), ev=divEvents(CUR), pill=$('fp-div');
  const up=ev.map(e=>({e,k:daysTo(e.date)})).filter(x=>x.k>=0).sort((a,b)=>a.k-b.k)[0];
  $('divNext').innerHTML = up
    ? `<p class="cp" style="margin:0 0 10px"><span class="pill g">Next</span> ${esc(up.e.type)} on <b class="mono">${esc(up.e.date)}</b>, ${esc(whenWords(up.k))}${up.e.note?' &middot; '+esc(up.e.note):''}.</p>`
    : `<p class="cp" style="margin:0 0 10px">No dividend date on the calendar for ${esc(CUR)}. Add one so the next payment does not catch you out.</p>`;
  const rows=c?c.list.filter(r=>r.y!==null&&(r.dps!==null||r.eps!==null)):[];
  if(!rows.length){ tb.innerHTML=''; $('divRead').innerHTML='<p class="cp">Enter dividends in the record above and the history builds here.</p>'; pill.textContent=''; pill.className='fillpill'; return; }
  const used=new Set();
  let h='<thead><tr><th>Year</th><th>Dividend, KES</th><th>Change</th><th>Payout</th><th>Cover</th><th>What happened</th><th style="text-align:left">Dates on your calendar</th></tr></thead><tbody>';
  rows.forEach(r=>{
    const old=r._old;
    let st=['n','No dividend figure'];
    if(r.dps!==null){
      if(r.dps===0) st=old&&old.dps>0?['r','Skipped']:['n','None paid'];
      else if(!old) st=['n','First on record'];
      else if(r.dps<old.dps*0.999) st=['r','Cut'];
      else if(r.dps>old.dps*1.001) st=['g','Raised'];
      else st=['y','Held'];
    }
    const evs=ev.filter(e=>parseInt(e.date.slice(0,4),10)===r.y+1); evs.forEach(e=>used.add(e));
    h+=`<tr><td>${r.y}</td><td class="num">${r.dps===null?'&mdash;':esc(fmt(r.dps,2))}</td><td class="num">${r.dchg===null||r.dchg===undefined?'&mdash;':esc(pctTxt(r.dchg,0))}</td><td class="num">${r.pay===null?'&mdash;':esc(fmt(r.pay,0))+'%'}</td><td class="num">${r.cover===null?'&mdash;':esc(fmt(r.cover,1))+'×'}</td><td><span class="divst ${st[0]}">${esc(st[1])}</span></td><td class="dts">${evs.length?evs.map(e=>esc(e.date)+' '+esc(e.type.split('/')[0].trim().toLowerCase())).join('<br>'):'&mdash;'}</td></tr>`;
  });
  tb.innerHTML=h+'</tbody>';
  const other=ev.filter(e=>!used.has(e));
  const paidN=c.paid, dn=c.dn;
  const pays=rows.map(r=>r.pay).filter(v=>has(v));
  $('divRead').innerHTML=
    `<ul class="yrflags">`+
    (dn?`<li><span class="pill g">Record</span><span>A dividend was paid in ${paidN} of the ${dn} years entered${c.streak>=2?`, and it was held or raised ${c.streak} years running up to the latest`:''}.</span></li>`:'')+
    (pays.length?`<li><span class="pill y">Payout</span><span>On average ${esc(fmt(pays.reduce((a,b)=>a+b,0)/pays.length,0))}% of earnings went out as dividend. Over 100% is paid from reserves; under about 60% leaves room to grow.</span></li>`:'')+
    (c.g.dps!==null?`<li><span class="pill ${c.g.dps>=0?'g':'r'}">Trend</span><span>The dividend has grown ${esc(pctTxt(c.g.dps))} a year over the period${c.adjOn?' (adjusted for share-count changes)':''}.</span></li>`:'')+
    c.flags.filter(f=>f.tag==='Cut'||f.tag==='Skipped'||f.tag==='Uncovered'||f.tag==='Loss').slice(0,5).map(f=>`<li><span class="pill ${f.c}">${esc(f.tag)}</span><span>${esc(f.txt)}</span></li>`).join('')+
    `</ul>`+
    (other.length?`<p class="cp" style="margin:10px 0 0">Other dividend dates on your calendar: ${other.map(e=>esc(e.date)+' ('+esc(e.type)+')').join('; ')}.</p>`:'');
  pill.textContent=dn?paidN+' of '+dn+' paid':''; pill.className='fillpill '+(dn&&c.flags.some(f=>f.tag==='Cut'||f.tag==='Skipped')?'part':dn?'done':'');
}
function divAddDate(){
  openSection('s-dates',true);
  setTimeout(()=>{ const t=$('dtTk'), ty=$('dtType'); if(t) t.value=CUR; if(ty){ const o=[...ty.options].find(x=>/dividend/i.test(x.text)); if(o) ty.value=o.value||o.text; } const d=$('dtDate'); if(d) d.focus(); },350);
}

