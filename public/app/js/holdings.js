/* ============ WHAT YOU OWN ============
   The desk has been analysing counters in isolation, which is the wrong unit. Nobody owns
   a counter; they own a book. And on the NSE the trap is specific and common: Equity, KCB,
   Absa, Co-op, Stanbic feel like five decisions and are one — a leveraged bet on Kenyan
   credit that will move together in the only week it matters. A tool that never looks at
   the combination cannot see the biggest risk you are carrying. */
function holdOf(t){ return (DB.hold||(DB.hold={}))[t] || null; }
function setHold(){
  const sh=parseFloat($('holdSh').value), px=parseFloat($('holdPx').value), wn=$('holdWhen').value;
  DB.hold=DB.hold||{};
  if(!isFinite(sh)||sh<=0){ delete DB.hold[CUR]; } else { DB.hold[CUR]={sh, px:isFinite(px)?px:null, when:wn||null}; }
  drawAll(); markDirty();
}
function drawHold(){
  const t=CUR, h=holdOf(t), p=n(d(t).price), out=$('holdOut');
  if(!out) return;
  $('holdTk').textContent=meta(t)?meta(t)[0]:t;
  if($('holdSh')!==document.activeElement) $('holdSh').value=h?h.sh:'';
  if($('holdPx')!==document.activeElement) $('holdPx').value=h&&h.px?h.px:'';
  if($('holdWhen')!==document.activeElement) $('holdWhen').value=h&&h.when?h.when:'';
  const pill=$('fp-hold'); if(pill){ pill.textContent=h?'held':'not held'; pill.className='fillpill '+(h?'done':''); }
  if(!h||!has(p)){ out.innerHTML=`<div class="liqrow"><span class="lbl">Position</span><b>—</b><span style="color:var(--ink-3);font-size:12px">Enter what you hold and the desk can start telling you about your risk rather than the company's.</span></div>`; return; }
  const rate=conversion(t);
  if(!rate){out.textContent='Excluded from KES total. '+quoteUnit(t)+' '+fmt(h.sh*p,2)+' in local currency. Check the rate and date in section 04.';return}
  const val=h.sh*p*rate, cost=has(n(h.px))?h.sh*h.px*rate:null;
  const pl=cost!==null?val-cost:null, plpc=cost>0?(val-cost)/cost*100:null;
  const rt=roundTrip(), exitCost=val*(comm()+LEVIES)/100;
  out.innerHTML=`<div class="liqbar">
    <div class="liqrow"><span class="lbl">Worth today</span><b>${fmtKES(val)}</b>
      <span style="color:var(--ink-2);font-size:12.5px">${h.sh.toLocaleString()} shares at ${fmt(p,2)}${d(t).asOf?' as of '+d(t).asOf:''}</span></div>
    ${pl!==null?`<div class="liqrow ${pl>=0?'good':'bad'}"><span class="lbl">On paper</span><b>${pl>=0?'+':''}${fmtKES(Math.abs(pl)).replace('KES ','')}${''}</b>
      <span style="color:var(--ink-2);font-size:12.5px">${plpc>=0?'+':''}${fmt(plpc,1)}% against the ${fmt(h.px,2)} you paid — <b style="color:var(--ink)">before</b> the ${fmtKES(exitCost)} it costs to sell. On paper is not in your pocket.</span></div>`:''}
    ${has(netYield(t))?`<div class="liqrow"><span class="lbl">Income a year</span><b>${fmtKES(val*netYield(t)/100)}</b>
      <span style="color:var(--ink-2);font-size:12.5px">after the ${fmt(wht(),0)}% withholding${cost>0?` — that is ${fmt(val*netYield(t)/100/cost*100,2)}% on what you actually paid, which is the only yield that is yours`:''}</span></div>`:''}
  </div>`;
}
function drawConc(){
  const b=book(), out=$('concOut'); if(!out) return;
  const pill=$('fp-conc');
  if(!b.rows.length && b.missing.length){out.textContent=portfolioNotice(b);pill.textContent='No valuation';return}
  if(!b.rows.length){
    if(pill){ pill.textContent=''; pill.className='fillpill'; }
    out.innerHTML=`<div class="liqrow"><span class="lbl">Your book</span><b>—</b><span style="color:var(--ink-3);font-size:12px">Nothing entered. Add what you hold on each counter and this shows where your money actually is — which is usually more concentrated than it feels.</span></div>`;
    return;
  }
  const top=b.rows[0], topSec=b.secs[0];
  const warns=[];
  if(b.rows.length===1) warns.push(`<b>${top.t} is the only position you have entered.</b> The desk cannot tell whether that is genuinely everything you own, or just everything you have typed in so far. If it is the whole book, then one company failing takes all of it, and that is worth sitting with. If there is more, add it — this card only becomes useful once it can see the combination.`);
  else if(top.w>25) warns.push(`<b>${top.t} alone is ${Math.round(top.w)}% of your money.</b> One company failing should not be able to do that much damage. Concentration is a choice, not a mistake — but it should be a choice you made on purpose.`);
  if(topSec && topSec.w>40) warns.push(`<b>${Math.round(topSec.w)}% of your book is ${topSec.sec}.</b> These do not move independently — a bad year for the sector is a bad year for that whole ${Math.round(topSec.w)}%, all at once.`);
  if(b.creditW>40) warns.push(`<b>${Math.round(b.creditW)}% of your money is in banks.</b> This is the classic NSE trap: Equity, KCB, Absa, Co-op and Stanbic feel like separate decisions and are not. They lend to the same economy, hold the same government paper, and answer to the same rate cycle. When Kenyan credit turns, they turn together — and the week you need them to be uncorrelated is exactly the week they won't be.`);
  if(b.rows.length>1 && b.rows.length<4) warns.push(`Only ${b.rows.length} counters. Concentration cuts both ways — it is how fortunes are made as well as lost — but it does mean one mistake is expensive.`);
  if(pill){ pill.textContent=warns.length?warns.length+' to look at':'spread out'; pill.className='fillpill '+(warns.length?'part':'done'); }
  out.innerHTML=`
    <div class="liqrow" style="margin-bottom:9px"><span class="lbl">Book value</span><b>${b.missing.length?'Partial · ':''}${fmtKES(b.total)}</b>
      <span style="color:var(--ink-2);font-size:12.5px">${b.rows.length} counter${b.rows.length===1?'':'s'}${esc(' · '+portfolioNotice(b))}</span></div>
    <table class="tbl"><thead><tr><th>Counter</th><th>Sector</th><th class="num">Value</th><th class="num">Weight</th><th></th></tr></thead><tbody>
    ${b.rows.map(x=>`<tr onclick="jump('${x.t}')" style="cursor:pointer"><td><b>${x.t}</b> <span style="color:var(--ink-3);font-weight:400">${esc(x.nm)}</span></td>
      <td style="color:var(--ink-3)">${esc(x.sec)}</td><td class="num">${fmtKES(x.val)}</td>
      <td class="num"><b>${x.w.toFixed(1)}%</b></td>
      <td style="width:90px"><div class="range" style="margin:0"><i style="left:0;width:${Math.min(100,x.w)}%;background:${x.w>25?'var(--brick)':'var(--bottle)'};height:6px;top:0;border-radius:100px"></i></div></td></tr>`).join('')}
    </tbody></table>
    <div style="margin-top:11px"><div class="ch" style="margin-bottom:6px">By sector</div>
    <div style="display:flex;gap:5px;flex-wrap:wrap">${b.secs.map(x=>`<span class="fchip ${x.w>40?'':'on'}" ${x.w>40?'style="border-color:var(--brick);color:var(--brick)"':''}>${esc(x.sec)} ${x.w.toFixed(0)}%</span>`).join('')}</div></div>
    ${warns.length?`<div style="margin-top:12px">${warns.map(w=>`<div class="chk"><b>Risk</b><div>${w}</div></div>`).join('')}</div>`
      :`<div class="chk soft" style="margin-top:12px;background:rgba(63,185,138,.08);border-left-color:var(--bottle)"><b style="color:var(--bottle-lite)">Spread</b><div>No single counter or sector dominates. That is the cheapest risk control there is.</div></div>`}`;
}
function logOf(t){ return (DB.log||(DB.log={}))[t] || ((DB.log[t]=[]), DB.log[t]); }
function addLog(){
  const why=$('logWhy').value.trim(), wrong=$('logWrong').value.trim();
  if(!why) return toast('Write why first — that is the whole point');
  if(!wrong) return toast("Write what would prove you wrong. A thesis you can't disprove isn't one.");
  logOf(CUR).unshift({when:new Date().toISOString().slice(0,10), px:n(d(CUR).price)||null, why, wrong});
  $('logWhy').value=''; $('logWrong').value='';
  drawAll(); markDirty(); toast('Recorded. Read it back before you sell.');
}
function delLog(i){ logOf(CUR).splice(i,1); drawAll(); markDirty(); }
function drawLog(){
  const list=logOf(CUR), box=$('logList'); if(!box) return;
  const p=n(d(CUR).price);
  if(!list.length){ box.innerHTML=`<div style="font-size:12.5px;color:var(--ink-3);margin-top:8px">Nothing recorded for ${CUR} yet.</div>`; return; }
  box.innerHTML=list.map((e,i)=>{
    const mv=(has(p)&&has(n(e.px))&&e.px>0)?(p-e.px)/e.px*100:null;
    return `<div class="evitem" style="margin-top:9px">
      <div class="evhead"><span class="pill ${mv===null?'y':mv>=0?'g':'r'}">${e.when}${has(n(e.px))?' at '+fmt(e.px,2):''}${mv!==null?` · now ${mv>=0?'+':''}${mv.toFixed(1)}%`:''}</span>
        <button class="ghost" style="padding:2px 8px;font-size:11px" onclick="delLog(${i})">Remove</button></div>
      <div style="font-size:13px;color:var(--ink-2);margin-top:6px"><b style="color:var(--ink)">Why:</b> ${esc(e.why)}</div>
      <div style="font-size:13px;color:var(--ochre-lite);margin-top:4px"><b>Wrong if:</b> ${esc(e.wrong)}</div>
      ${mv!==null?`<div style="font-size:12px;color:var(--ink-3);margin-top:6px">Before you act on this counter again, read that back. Has any of it actually happened, or has the price just moved?</div>`:''}
    </div>`;
  }).join('');
}
function drawOwnHead(){
  const b=book(), r=$('ownR'); if(!r) return;
  r.textContent = b.rows.length ? `${b.rows.length} counters · ${b.missing.length?'Partial · ':''}${fmtKES(b.total)}${b.creditW>40?` · ${Math.round(b.creditW)}% banks`:''}` : 'nothing entered';
}

