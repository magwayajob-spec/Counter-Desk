/* ============ FORM ============ */
function fillForm(){
  const c=d(CUR);
  document.querySelectorAll('.fin').forEach(el=>{
    let k=el.dataset.k;
    if(k==='cr' && isIns(CUR)) k='cr_';
    el.value = (c[k]!==undefined && c[k]!==null)?c[k]:'';
    // built-in shares appear as a placeholder, so they can never be mistaken for your own
    if(k==='shares'){
      const b=SHARES[CUR];
      el.placeholder = b ? fmt(b[0],b[0]<100?2:0)+(b[1]==='d'?' (approx)':'') : '';
    }
  });
  drawSharesNote();
  const insCR=document.querySelector('[data-k="cr"]');
  if(insCR) insCR.value = d(CUR).cr_ ?? '';
}
document.querySelectorAll('.fin').forEach(el=>{
  el.addEventListener('input',()=>{
    let k=el.dataset.k;
    const c=d(CUR);
    const v=el.value;
    if(k==='cr') k='cr_';
    c[k] = (el.type==='number') ? (v===''?'':parseFloat(v)) : v;
    if(DB.ai && DB.ai[CUR] && DB.ai[CUR][k]){ delete DB.ai[CUR][k]; }   // you touched it, so you own it
    drawAll();
  });
});

/* ============ SELECTORS ============ */
function fillSectors(){
  const opts=SECTORS.map(s=>`<option>${s}</option>`).join('');
  $('selSector').innerHTML=opts; $('nSector').innerHTML=opts;
}
function onSector(){
  const s=$('selSector').value;
  const list=allCounters().filter(c=>c[2]===s);
  $('selCounter').innerHTML=list.map(c=>`<option value="${c[0]}">${c[0]} — ${c[1]}${c[3]?'  ('+c[3]+')':''}</option>`).join('');
  CUR=list[0]?.[0]||CUR; $('selCounter').value=CUR;
  fillForm(); drawAll();
}

/* ---- price the whole board ---- */
let bulkRows=[];
/* A pasted price table can arrive in three shapes:
   1. columns intact (a browser copy)     -> unambiguous, take the last money column
   2. name-first with spaces (NSE PDF)    -> same
   3. every cell welded together          -> volume and price have fused. "48130.00" is either
                                             481 @ 30.00 or 48 @ 130.00. We enumerate the legal
                                             splits, throw out any implying a move past the NSE's
                                             10% daily cap, and flag whatever survives in twos. */
function splitGlued(t,chg){
  const out=[], m=t.match(/^([\d,]+)\.(\d{1,2})$/); if(!m) return out;
  const digits=m[1], dp=m[2];
  for(let i=0;i<digits.length;i++){
    const vol=digits.slice(0,i), pr=digits.slice(i);
    if(!pr||pr.includes(',')||/^0\d/.test(pr)) continue;
    if(vol&&!/^\d{1,3}(,\d{3})*$/.test(vol)) continue;
    const price=parseFloat(pr+'.'+dp);
    if(!(price>0.02&&price<200000)) continue;
    if(chg){ const prev=price-chg; if(prev<=0||Math.abs(chg/prev)>0.105) continue; }
    out.push(price);
  }
  return out;
}
/* The NSE's own daily price list has its own shape:
     52WK HIGH | 52WK LOW | Company | ISIN | CODE | STATUS | HIGH | LOW | VWAP | PREVIOUS | VOLUME
   It begins with two 52-week figures, not the name, and the last decimal on the row is
   YESTERDAY's price. The one you want is VWAP, second from the end. Get this wrong and
   every counter is quietly a day stale. */
function fixCommas(x){ return x.replace(/(\d),(\d{2})(?!\d)/g,'$1.$2'); }   // OCR reads '.' as ',' often enough to matter
function normName(x){ return x.toLowerCase().replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim(); }
function parseNSEList(line){
  if(!/(?<![\d.,])\d{7,12}(?![\d.,])/.test(line)) return null;      // the bare ISIN digit-run
  const L=normName(line); let best=null;
  for(const c of allCounters()){
    const nm=normName(c[1]);
    if(nm.length>=4 && L.includes(nm) && (!best||nm.length>best.len)) best={c,len:nm.length};
  }
  if(!best) return null;
  const fixed=fixCommas(line);
  const dec=(fixed.match(/\d[\d,]*\.\d{1,2}/g)||[]).map(x=>parseFloat(x.replace(/,/g,'')));
  if(dec.length<4) return null;
  const vwap=dec[dec.length-2];
  if(!(vwap>0.02&&vwap<200000)) return null;
  // the last column is the day's volume, and it is the most important number on the row.
  // it has commas but no decimal point, which is what separates it from every price.
  const vm=fixed.match(/(?:^|\s)([\d,]{1,15})\s*$/);
  const vol = vm && !vm[1].includes('.') ? parseFloat(vm[1].replace(/,/g,'')) : null;
  return {t:best.c[0], nm:best.c[1], p:vwap, cands:[vwap], sure:true,
          vol:isFinite(vol)?vol:null, hi52:dec[0], lo52:dec[1]};
}
function parseLine(line){
  const L=line.trim(); if(!L) return null;
  const nse=parseNSEList(L); if(nse) return nse;
  const CS=allCounters();
  let best=null;
  for(const c of CS){
    const tk=c[0];
    if(L.toUpperCase().startsWith(tk.toUpperCase())){
      const nx=L.charAt(tk.length);
      if(!/[a-z0-9]/.test(nx)&&(!best||tk.length>best.kl)) best={c,rest:L.slice(tk.length),kl:tk.length};
    }
  }
  if(!best) for(const c of CS){
    const key=c[1].slice(0,Math.min(c[1].length,26));
    if(L.toLowerCase().startsWith(key.toLowerCase())&&(!best||key.length>best.kl))
      best={c,rest:L.slice(key.length),kl:key.length};
  }
  if(!best) return null;
  let rest=best.rest.replace(/[|]/g,'\t').replace(/[+-]?\d[\d,]*(?:\.\d+)?\s*%/g,' '), chg=null;   // a % change column is never the price
  const cm=rest.match(/([+-]\d[\d,]*(?:\.\d{1,2})?)\s*$/);
  if(cm){ chg=parseFloat(cm[1].replace(/,/g,'')); rest=rest.slice(0,cm.index); }
  const runs=[...rest.matchAll(/(?:^|[^\w.])([\d,]+(?:\.\d{1,2})?)(?![\w.])/g)].map(x=>x[1]);
  const dec=runs.filter(x=>/^\d[\d,]*\.\d{1,2}$/.test(x));
  const welded=/[A-Za-z]([\d,]+\.\d{1,2})(?![\w.])/.exec(rest);
  let cands=[], sure=true;
  if(!welded){
    if(!dec.length) return null;
    // an unchanged counter prints an unsigned 0.00 change AFTER the price; it is not the price
    const pk=dec.slice();
    while(pk.length>=2 && parseFloat(pk[pk.length-1].replace(/,/g,''))===0) pk.pop();
    cands=[parseFloat(pk[pk.length-1].replace(/,/g,''))];
  } else {
    const t=welded[1];
    if(chg===null) cands=[parseFloat(t.replace(/,/g,''))];
    else {
      cands=splitGlued(t,chg);
      if(!cands.length) return null;
      sure=cands.length===1;
      const rank=v=>chg?-Math.abs(chg/(v-chg)):v;
      cands.sort((a,b)=>rank(a)-rank(b));
    }
  }
  cands=cands.filter(v=>isFinite(v)&&v>0);          // a price of zero is a parsing slip, never a quote
  if(!cands.length) return null;
  return {t:best.c[0],nm:best.c[1],p:cands[0],cands,sure};
}
function parseBulk(){
  const txt=$('bulk').value;
  if(!txt.trim()) return toast('Paste a price table first');
  const seen={}; bulkRows=[];
  txt.split(/\r?\n/).forEach(l=>{
    const r=parseLine(l);
    if(r && !seen[r.t]){ seen[r.t]=1;
      const old=n(d(r.t).price), jump=has(old)&&old>0&&Math.abs(r.p-old)/old>0.25;   // likely a misread column
      bulkRows.push({...r,old,use:!jump,jump}); }
  });
  if(!bulkRows.length){ $('bulkRev').classList.add('hide'); return toast('No counters recognised. Is each counter on its own line?'); }
  drawBulk(); $('bulkRev').classList.remove('hide');
}
/* ---- fill a whole sector fast ----
   A peer only has to be good enough to sit in a median. You are not deciding on it. */
const QCOLS=[['price','Price','KES'],['eps','EPS','KES'],['dps','DPS','KES'],['bvps','Book/share','KES'],
             ['o_pe','P/E','typed'],['o_pb','P/B','typed']];
function toggleQuick(){ const b=$('quickBox'); b.classList.toggle('hide'); if(!b.classList.contains('hide')) drawQuick(); }
function drawQuick(){
  const sec=sectorOf(CUR);
  const peers=allCounters().filter(c=>c[2]===sec);
  let h=`<thead><tr><th>Counter</th>${QCOLS.map(c=>`<th>${c[1]}<br><span style="opacity:.5;font-weight:400">${c[2]}</span></th>`).join('')}<th>P/E</th><th>Yield</th><th>Score</th></tr></thead><tbody>`;
  peers.forEach(p=>{
    const t=p[0], c=d(t), r=ratios(t), sc=coreScore(t), me=t===CUR?'me':'';
    h+=`<tr class="${me}"><td><b>${t}</b> <span style="color:var(--ink-3);font-weight:400">${p[1]}</span></td>`;
    QCOLS.forEach(([k])=>{
      const v=(c[k]!==undefined&&c[k]!=='')?c[k]:'';
      h+=`<td style="padding:3px 5px"><input type="number" step="any" value="${v}" data-qt="${t}" data-qk="${k}"
           style="width:82px;padding:4px 6px;font-size:12px;text-align:right;background:${v!==''?'rgba(63,185,138,.10)':'var(--chalk)'}"></td>`;
    });
    h+=`<td class="num" style="color:var(--ink-3)">${r.pe===-1?'loss':(has(r.pe)?fmt(r.pe,1)+'×':'—')}</td>
        <td class="num" style="color:var(--ink-3)">${has(r.yld)?fmt(r.yld,1)+'%':'—'}</td>
        <td class="num"><b>${sc!==null?Math.round(sc):'—'}</b></td></tr>`;
  });
  $('quickTbl').innerHTML=h+'</tbody>';
  $('quickTbl').querySelectorAll('input[data-qt]').forEach(el=>{
    el.addEventListener('input',()=>{
      const c=d(el.dataset.qt);
      c[el.dataset.qk] = el.value===''?'':parseFloat(el.value);
      el.style.background = el.value!==''?'rgba(63,185,138,.10)':'var(--chalk)';
      drawTiles(); drawPeers(); drawVerdict(); drawAdvice(); completeness(); drawDeep(); markDirty();
    });
  });
}
function drawBulk(){
  const on=bulkRows.filter(r=>r.use).length, uns=bulkRows.filter(r=>!r.sure).length;
  $('bulkCount').innerHTML=`${bulkRows.length} counters matched · ${on} ticked`
    + (uns?` · <span style="color:var(--brick)">${uns} need${uns===1?'s':''} your eye</span>`:'');
  let h=`<thead><tr><th style="width:34px"></th><th>Counter</th><th>Price now</th><th>New price</th><th>Move</th><th>Traded that day</th></tr></thead><tbody>`;
  bulkRows.forEach((r,i)=>{
    const mv = has(r.old)&&r.old>0 ? (r.p-r.old)/r.old*100 : null;
    const cell = r.sure
      ? `<b>${fmt(r.p,2)}</b>`
      : `<select onchange="bulkRows[${i}].p=parseFloat(this.value);bulkRows[${i}].sure=true;drawBulk()" style="width:auto;padding:3px 6px;font-size:12px;border-color:var(--brick)">
           ${r.cands.map(v=>`<option value="${v}" ${v===r.p?'selected':''}>${fmt(v,2)}</option>`).join('')}
         </select>`;
    h+=`<tr${r.sure?'':' style="background:rgba(232,112,94,.10)"'}><td><input type="checkbox" ${r.use?'checked':''} onchange="bulkRows[${i}].use=this.checked;drawBulk()" style="width:auto"></td>
    <td><b>${r.t}</b> <span style="color:var(--ink-3);font-weight:400">${r.nm}</span>${r.sure?'':' <span class="pill r">ambiguous</span>'}${r.jump?' <span class="pill r" title="Moved more than 25% against the saved price. Check it before ticking.">check: big move</span>':''}</td>
    <td class="num" style="color:var(--ink-3)">${has(r.old)?fmt(r.old,2):'—'}</td>
    <td class="num">${cell}</td>
    <td class="num">${mv===null?'<span class="pill y">new</span>':`<span class="pill ${mv>=0?'g':'r'}">${mv>=0?'+':''}${mv.toFixed(1)}%</span>`}</td>
    <td class="num">${r.vol==null?'—':(()=>{const tn=r.vol*r.p; return `${fmtKES(tn)} <span class="pill ${tn<100000?'r':tn<1e6?'y':'g'}">${tn<100000?'thin':tn<1e6?'light':'ok'}</span>`;})()}</td></tr>`;
  });
  $('bulkTbl').innerHTML=h+'</tbody>';
}
function bulkAll(v){ bulkRows.forEach(r=>r.use=v); drawBulk(); }
$('priceDate').value=new Date(Date.now()+10800000).toISOString().slice(0,10);
function exportClosingPrices(){
 const asOf=$('priceDate').value;
 if(!Number.isFinite(daysOld(asOf))||daysOld(asOf)<0||daysOld(asOf)>3)return toast('Choose a trading date within the last four days.');
 const prices={};
 BOARD.forEach(([t])=>{
   const c=d(t);
   if(c.asOf===asOf&&Number.isFinite(n(c.price))&&n(c.price)>0&&!DB.ai?.[t]?.price&&!DB.ai?.[t]?.asOf)prices[t]=n(c.price);
 });
 if(!Object.keys(prices).length)return toast('No checked prices for this date.');
 const a=document.createElement('a');a.download='closing-prices.json';
 a.href=URL.createObjectURL(new Blob([JSON.stringify({asOf,prices},null,2)],{type:'application/json'}));
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
}
function bulkApply(){
  const day=$('priceDate').value;
  if(!Number.isFinite(daysOld(day))||daysOld(day)<0)return toast('Enter a valid trading date first.');
  snapshotSave('a bulk price paste');
  pushUndo('the price update');
  let k=0;
  bulkRows.forEach(r=>{ if(r.use){
    const c=d(r.t); c.price=r.p; c.asOf=day; if(DB.ai?.[r.t]){delete DB.ai[r.t].price;delete DB.ai[r.t].asOf} k++;
    if(r.vol!==null&&r.vol!==undefined) c.vol=r.vol;      // shares traded that day
    if(has(r.hi52)) c.hi52=r.hi52;
    if(has(r.lo52)) c.lo52=r.lo52;
    snapshot(r.t,day);                                     // the record builds itself
  } });
  $('bulkRev').classList.add('hide'); $('bulk').value='';
  fillForm(); drawAll();
  toast(`${k} price${k===1?'':'s'} updated, all dated ${day}`);
}
function onCounter(){ CUR=$('selCounter').value; fillForm(); drawAll(); }
function jump(t){ const s=sectorOf(t); $('selSector').value=s; onSector(); $('selCounter').value=t; CUR=t; fillForm(); drawAll(); document.getElementById('s-numbers').scrollIntoView({behavior:'smooth'}); }
function toggleAdd(){ $('addBox').classList.toggle('hide'); }
/* Counter names are interpolated into markup in a dozen places, and they also arrive from
   files other people may have made. Clean them once, at the door, so nothing downstream
   can be handed markup. Tuple: [ticker, name, sector, note, currency]. */
function cleanExtra(a){
  if(!Array.isArray(a)) return [];
  const seen={}, own=new Set(BOARD.map(c=>c[0])), out=[];
  const txt=(v,n)=>String(v==null?'':v).replace(/[<>"'`\u0000-\u001f]/g,'').trim().slice(0,n);
  a.forEach(x=>{
    if(!Array.isArray(x)) return;
    const t=String(x[0]==null?'':x[0]).toUpperCase().replace(/[^A-Z0-9.\-]/g,'').slice(0,14);
    const nm=txt(x[1],80);
    if(!t||!nm||own.has(t)||seen[t]) return;
    seen[t]=1;
    const s=SECTORS.includes(x[2])?x[2]:'Investment';
    const row=[t,nm,s,txt(x[3],90)];
    const cur=String(x[4]==null?'':x[4]).replace(/[^A-Za-z]/g,'').toUpperCase().slice(0,5);
    if(cur && cur!=='KES') row.push(cur);
    out.push(row);
  });
  return out;
}

