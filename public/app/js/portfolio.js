// Rates are KES per unit of the quoted currency. GDR is marked as KES-priced in the directory.
function quoteUnit(t){return curOf(t)==='GDR'?'KES':curOf(t)}
function daysOld(date){
  if(!/^\d{4}-\d\d-\d\d$/.test(date||''))return Infinity;
  const time=Date.parse(date+'T00:00:00Z');
  if(!Number.isFinite(time)||new Date(time).toISOString().slice(0,10)!==date)return Infinity;
  return Math.floor((Date.now()+10800000)/86400000)-time/86400000;
}
function conversion(t){
  if(!meta(t))return null;
  if(quoteUnit(t)==='KES')return 1;
  const m=DB.macro||{};
  return quoteUnit(t)==='USD' && !m.u?.usd && Number.isFinite(m.usd) && m.usd>0 && daysOld(m.asOf)>=0 && daysOld(m.asOf)<=7 ? m.usd:null;
}
function book(){
  const rows=[],missing=[];
  for(const [t,h] of Object.entries(DB.hold||{})){
    const p=n(d(t).price), rate=conversion(t);
    if(!h||!(h.sh>0))continue;
    if(!rate||!(p>0)){missing.push(t+' ('+(!rate?'no valid FX rate':'no price')+')');continue}
    rows.push({t,nm:meta(t)[1],sec:sectorOf(t),sh:h.sh,px:h.px,when:h.when,
      val:h.sh*p*rate,cost:has(n(h.px))?h.sh*h.px*rate:null,fx:quoteUnit(t)!=='KES'});
  }
  const total=rows.reduce((v,x)=>v+x.val,0),bySec=Object.create(null);
  rows.forEach(x=>{x.w=x.val/total*100;bySec[x.sec]=(bySec[x.sec]||0)+x.val});
  rows.sort((a,b)=>b.val-a.val);
  const secs=Object.entries(bySec).map(([sec,val])=>({sec,val,w:val/total*100})).sort((a,b)=>b.val-a.val);
  const creditW=rows.filter(x=>isBank(x.t)).reduce((a,x)=>a+x.w,0);
  return {rows,secs,total,creditW,missing};
}
function portfolioNotice(b){
  return (b.missing.length?'Partial valuation. Excluded '+b.missing.join(', ')+'. Weights cover valued positions only. ':'')+
    (b.rows.some(x=>x.fx)?'USD converted at '+DB.macro.usd+' KES per USD on '+DB.macro.asOf+'. ':'')+
    (b.rows.some(x=>daysOld(d(x.t).asOf)>5||daysOld(d(x.t).asOf)<0)?'Some prices are old or undated.':'');
}
function refreshFX(){
  drawAll();
  if(window.refreshPaper)window.refreshPaper();
}
function referenceStatus(){
  const m=DB.macro||{},c=d(CUR),status=[];
  const check=(name,date,limit)=>{
    const age=daysOld(date);
    if(age<0||age>limit)status.push(name+' '+(age===Infinity?'undated':age<0?'future date':'stale ('+date+')'));
  };
  if(c.price!=null)check(CUR+' price',c.asOf,5);
  const dateInput=document.getElementById('auctionDay');
  if(dateInput&&dateInput!==document.activeElement)dateInput.value=DB.rfSet||'';
  if(has(n(DB.rf))&&!DB.rfSet)status.push('T-bill auction date missing');
  else if(!rfIsYours())status.push('Default T-bill '+RF_DEFAULT+'% dated '+RF_DEFAULT_ASOF);
  else check('T-bill',DB.rfSet,7);
  if(m.usd!=null)check('FX',m.asOf,7);
  if(m.u?.usd)status.push('Unchecked FX excluded');
  if(['cbr','tb91','infl'].some(k=>m[k]!=null))check('Macro data',m.asOf,30);
  const line=document.getElementById('referenceStatus');
  const summary=document.getElementById('refSummary');
  if(summary)summary.textContent=(status.length?status.join(' · ')+' · ':'')+'Dated directory & share counts';
  if(line)line.textContent='Reference data • '+status.concat(['Directory through '+BOARD_UPDATED,'Built-in share counts '+SHARES_ASOF,'Commission '+comm()+'%, estimated levies '+LEVIES+'%, dividend withholding '+wht()+'%']).join(' · ')+'. Verify share counts, fees and tax assumptions before use.';
  const q=quoteUnit(CUR);
  for(const k of ['price','eps','epsPrev','dps','bvps']){
    const label=document.querySelector('input.fin[data-k="'+k+'"]')?.closest('label');
    if(label){label.dataset.unit=q+' / share';const e=label.querySelector('em');if(e)e.textContent=q}
  }
  document.getElementById('holdUnit').textContent=q;
}
