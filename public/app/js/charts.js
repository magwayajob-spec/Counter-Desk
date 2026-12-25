/* ============ THE DASHBOARD ============
   Two views over one set of data. The dashboard is what you look at; the desk is where you
   type. Both are always in the DOM and both always redraw, so nothing goes stale behind the
   switch — that is the trap with tabbed UIs and it is worth the few wasted cycles to avoid.
   Every panel here is drawn from figures you entered. Where there are none, it says so
   plainly rather than showing a pretty shape built out of nothing. */
let VIEW='dash';
function setView(v){
  VIEW=v;
  $('viewDash').classList.toggle('on',v==='dash');
  $('viewDesk').classList.toggle('on',v==='desk');
  $('rail').classList.toggle('on',v==='desk');
  $('vbDash').classList.toggle('on',v==='dash'); $('vbDash').setAttribute('aria-selected',v==='dash');
  $('vbDesk').classList.toggle('on',v==='desk'); $('vbDesk').setAttribute('aria-selected',v==='desk');
  window.scrollTo({top:0,behavior:'instant'});
  if(v==='dash') drawMap();
}
function drawCockpit(){
  const t=CUR, v=verdict(t), L=liquidity(t), E=expectedReturn(t), b=book();
  const g=[];
  g.push({l:meta(t)?meta(t)[0]:t, v: v.score===null?'—':(v.spread>14?Math.round(v.lo)+'–'+Math.round(v.hi):String(Math.round(v.score))),
          c: v.score===null?'':(v.spread>14?'y':'g')});
  g.push({l:'Exit', v: !L.band?'—':({thin:'THIN',light:'light',ok:'ok',deep:'deep'})[L.band], c: L.band==='thin'?'r':L.band?'g':''});
  g.push({l:'vs T-bill', v: E?((E.er-rf()>=0?'+':'')+fmt(E.er-rf(),1)):'—', c: E?(E.er>=rf()?'g':'r'):''});
  g.push({l:'Book', v: b.rows.length? (b.creditW>40?Math.round(b.creditW)+'% banks':b.rows.length+' held') : '—',
          c: b.creditW>40?'r':b.rows.length?'g':''});
  $('cockpit').innerHTML=g.map(x=>`<span class="cgate"><span class="l">${esc(x.l)}</span><span class="v ${x.c}">${esc(x.v)}</span></span>`).join('');
  const done=Object.keys(DB.counters).filter(k=>Object.keys(DB.counters[k]).length).length;
  $('vbCount').textContent = done?done+' filled':'';
}
function drawDashHead(){
  const m=meta(CUR), v=verdict(CUR), cp=completePct();
  $('dashTitle').textContent = m ? m[1] : CUR;
  $('dashSub').innerHTML = v.score===null
    ? `Nothing entered for ${esc(m[0])} yet. Every panel below is drawn from your own figures — none of it is illustrative, which is why most of it is empty. Press <b style="color:var(--bottle-lite)">Fill this one in</b> and watch them populate.`
    : `${cp.done} of ${cp.all} measures in. ${v.spread>14?`The desk's honest answer is <b style="color:var(--ochre-lite)">${Math.round(v.lo)}–${Math.round(v.hi)}</b>, and it will not pretend otherwise until you close the gap.`:`Tight enough to act on at <b style="color:var(--bottle-lite)">${Math.round(v.score)}</b>.`}`;
  if(window.CD_DEMO){
    if($('demoCompany'))$('demoCompany').value=CUR;
    const sample=ratios(CUR);
    if($('demoRatios'))$('demoRatios').textContent='Sample P/E '+fmt(sample.pe,2)+'× · Dividend yield '+fmt(sample.yld,2)+'%. Edit the price below to recalculate.';
    $('dashSub').textContent='Fictional figures for December 2025. Try changing the price to see how the ratios respond. Edits disappear on reload.';
  }
  $('dBandR').textContent = v.score===null?'nothing yet':cp.done+'/'+cp.all+' measures';
  $('dQuadR').textContent = sectorOf(CUR);
  const L=liquidity(CUR);
  $('dLiqR').textContent = L.band?({thin:'thin',light:'light',ok:'tradeable',deep:'deep'})[L.band]:'no volume yet';
  $('dHistR').textContent = hist(CUR).length? hist(CUR).length+' snapshots':'none yet';
  const b=book(); $('dBookR').textContent = b.rows.length? (b.missing.length?'Partial · ':'')+fmtKES(b.total):b.missing.length?'Missing rates or prices':'nothing entered';
}
/* radar: the four blocks the score is actually made of, against the sector */
function drawRadar(){
  const svg=$('radar'); if(!svg) return;
  const v=verdict(CUR), me=[v.raw.health,v.raw.value,v.raw.sector,v.raw.qual];
  if(me.every(x=>x===null)){
    svg.innerHTML=ghostRadar();
    $('radNote').textContent=''; $('dRadR').textContent='empty'; return;
  }
  const sec=sectorOf(CUR);
  const peers=allCounters().filter(c=>c[2]===sec && c[0]!==CUR).map(c=>verdict(c[0]));
  const medOf=k=>{ const a=peers.map(x=>x.raw[k]).filter(x=>x!==null); return a.length?med(a):null; };
  const mid=[medOf('health'),medOf('value'),medOf('sector'),medOf('qual')];
  const W=420,H=320,cx=W/2,cy=H/2-4,R=104;
  const AX=['Financial health','Valuation','Sector standing','Known facts'];
  const ang=i=>-Math.PI/2+i*Math.PI/2;
  const pt=(i,x)=>[cx+Math.cos(ang(i))*R*(x/100), cy+Math.sin(ang(i))*R*(x/100)];
  let o='';
  [25,50,75,100].forEach(x=>o+=`<polygon points="${[0,1,2,3].map(i=>pt(i,x).join(',')).join(' ')}" fill="none" stroke="var(--rule)" stroke-width=".5"/>`);
  [0,1,2,3].forEach(i=>{const[x,y]=pt(i,100);o+=`<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="var(--rule)" stroke-width=".5"/>`});
  if(mid.some(x=>x!==null))
    o+=`<polygon points="${mid.map((x,i)=>pt(i,x===null?0:x).join(',')).join(' ')}" fill="none" stroke="var(--ink-3)" stroke-width="1.3" stroke-dasharray="4 3"/>`;
  o+=`<polygon points="${me.map((x,i)=>pt(i,x===null?0:x).join(',')).join(' ')}" fill="var(--bottle)" fill-opacity=".24" stroke="var(--bottle-lite)" stroke-width="2"/>`;
  me.forEach((x,i)=>{ if(x===null) return; const[a,b]=pt(i,x); o+=`<circle cx="${a}" cy="${b}" r="3.5" fill="var(--bottle-lite)"/>`; });
  AX.forEach((l,i)=>{
    const[x,y]=pt(i,100), dx=Math.cos(ang(i))*30, dy=Math.sin(ang(i))*19;
    o+=`<text x="${x+dx}" y="${y+dy}" class="qax" text-anchor="middle" style="font-size:9.5px;fill:var(--ink-2)">${l}</text>`;
    o+=`<text x="${x+dx}" y="${y+dy+13}" class="qax" text-anchor="middle" style="font-size:11px;font-weight:600;fill:${me[i]===null?'var(--ink-3)':'var(--bottle-lite)'}">${me[i]===null?'—':Math.round(me[i])}</text>`;
  });
  svg.innerHTML=o;
  svg.setAttribute('role','img');
  svg.setAttribute('aria-label',
    `Four score blocks for ${esc(meta(CUR)[0])} against the ${esc(sec)} median. `
    + AX.map((l,i)=>`${l}: ${me[i]===null?'not known':Math.round(me[i])}`).join(', ')+'.');
  const missing=AX.filter((_,i)=>me[i]===null);
  $('dRadR').textContent=(4-missing.length)+'/4 blocks';
  $('radNote').innerHTML = `Solid is ${esc(meta(CUR)[0])}, dashed is the ${esc(sec)} median. `
    + (missing.length?`<b style="color:var(--ochre-lite)">${missing.join(' and ')} ${missing.length>1?'are':'is'} empty</b>, so ${missing.length>1?'those arms':'that arm'} sits at zero — that is a hole, not a bad result.`
       :`A lopsided shape says more than four numbers: it shows you at a glance where the case is strong and where it is only assumed.`);
}
/* liquidity as a bar you can read across the board's own scale */
function drawDashLiq(){
  const box=$('dLiq'); if(!box) return;
  const L=liquidity(CUR);
  if(!has(L.turn)){ box.innerHTML=`<p class="calnote" style="text-align:left">No volume yet. Paste the NSE daily price list in the desk and this fills itself — the volume is the last column, and it is the number that decides whether you can ever leave.</p>`; return; }
  const marks=[['1k',1e3],['100k',1e5],['1m',1e6],['10m',1e7],['200m',2e8]];
  const lg=v=>Math.max(0,Math.min(100,(Math.log10(Math.max(v,100))-2)/(Math.log10(2e8)-2)*100));
  box.innerHTML=`
    <div style="display:flex;align-items:baseline;gap:10px;margin-bottom:10px">
      <span style="font-family:var(--f-mono);font-size:26px;font-weight:600;color:${L.band==='thin'?'var(--brick)':L.band==='light'?'var(--ochre-lite)':'var(--bottle-lite)'}">${fmtKES(L.turn)}</span>
      <span style="font-size:12.5px;color:var(--ink-2)">traded all day · ${(L.vol||0).toLocaleString()} shares</span>
    </div>
    <div style="position:relative;height:18px;background:var(--chalk);border-radius:2px;overflow:hidden">
      <div style="position:absolute;left:0;top:0;height:100%;width:${lg(1e5)}%;background:rgba(232,112,94,.22)"></div>
      <div style="position:absolute;left:0;top:0;height:100%;width:${lg(L.turn)}%;background:${L.band==='thin'?'var(--brick)':L.band==='light'?'var(--ochre)':'var(--bottle)'};transition:width .5s cubic-bezier(.22,1,.36,1)"></div>
    </div>
    <div style="display:flex;justify-content:space-between;margin-top:4px;font-family:var(--f-mono);font-size:9px;color:var(--ink-3)">${marks.map(m=>`<span>${m[0]}</span>`).join('')}</div>
    <p class="calnote" style="text-align:left;margin-top:10px">${L.band==='thin'?'<b style="color:var(--brick)">Below KES 100k a day.</b> The quoted price is an anecdote. You may not be able to sell this at all when you want to.':L.band==='light'?'Thinly traded — a normal order moves the price against you both ways.':'Deep enough that a retail position goes in and out without drama.'}
    ${has(L.days)?` Leaving ${fmtKES(n(DB.pos))} would take about <b style="color:${L.days>10?'var(--brick)':'var(--ink)'}">${L.days<1?'under a day':Math.round(L.days)+' days'}</b>.`:''}</p>`;
}
function drawDashHist(){
  const box=$('dHist'); if(!box) return;
  const h=hist(CUR);
  if(h.length<2){ box.innerHTML=`<p class="calnote" style="text-align:left">${h.length?'One snapshot.':'No snapshots.'} Each price-list paste keeps a dated one. From three days on you get a trend, and liquidity switches to the median rather than one possibly-fluke day. There is no backfill — it starts the day you start.</p>`; return; }
  const m7=priceMove(CUR,7), m30=priceMove(CUR,30), mv=medVol(CUR);
  box.innerHTML=`<div style="margin-bottom:8px">${spark(CUR,380,58)}</div>
    <div style="display:flex;gap:18px;flex-wrap:wrap;font-size:12.5px">
      ${m7?`<span><span style="font-family:var(--f-mono);font-size:16px;font-weight:600;color:${m7.pct>=0?'var(--bottle-lite)':'var(--brick)'}">${m7.pct>=0?'+':''}${m7.pct.toFixed(1)}%</span> <span style="color:var(--ink-3)">last 7</span></span>`:''}
      ${m30?`<span><span style="font-family:var(--f-mono);font-size:16px;font-weight:600;color:${m30.pct>=0?'var(--bottle-lite)':'var(--brick)'}">${m30.pct>=0?'+':''}${m30.pct.toFixed(1)}%</span> <span style="color:var(--ink-3)">since ${m30.from}</span></span>`:''}
      ${has(mv)?`<span><span style="font-family:var(--f-mono);font-size:16px;font-weight:600">${mv.toLocaleString()}</span> <span style="color:var(--ink-3)">median volume</span></span>`:''}
    </div>
    <p class="calnote" style="text-align:left;margin-top:8px">${h.length} snapshots, ${h[0].d} to ${h[h.length-1].d}. This is where it has been, not where it is going.</p>`;
}
/* the board, sized by market cap you have actually supplied */
function mcapOf(t){
  const c=d(t), typed=n(c.o_mcap);
  if(has(typed)) return typed;
  const p=n(c.price), sh=sharesOf(t);
  return (has(p)&&has(sh)&&conversion(t)) ? p*sh*conversion(t)/1000 : null;   // KES bn
}
function drawMap(){
  const el=$('map'); if(!el) return;
  const items=allCounters().map(c=>({t:c[0],nm:c[1],sec:c[2],v:mcapOf(c[0]),sc:verdict(c[0]).score,
      thin:liquidity(c[0]).band==='thin', fx:isFX(c[0])}))
    .filter(x=>has(x.v)&&x.v>0).sort((a,b)=>b.v-a.v);
  $('dMapR').textContent=items.length+' of '+allCounters().length+' sized';
  if(!items.length){
    el.innerHTML=ghostMap();
    $('mapLeg').innerHTML=''; $('mapNote').textContent=''; return;
  }
  const W=el.clientWidth||900, H=340, out=[];
  (function lay(list,x,y,w,h){
    if(!list.length) return;
    if(list.length===1){ out.push({...list[0],x,y,w,h}); return; }
    const sum=list.reduce((a,c)=>a+c.v,0), half=sum/2;
    let acc=0,k=0;
    while(k<list.length-1 && acc+list[k].v<half){ acc+=list[k].v; k++; }
    const A=list.slice(0,k||1), B=list.slice(k||1), f=A.reduce((a,c)=>a+c.v,0)/sum;
    if(w>h){ lay(A,x,y,w*f,h); lay(B,x+w*f,y,w*(1-f),h); }
    else   { lay(A,x,y,w,h*f); lay(B,x,y+h*f,w,h*(1-f)); }
  })(items,0,0,W,H);
  const col=s=>s===null?'#2b3b34':s<40?'#8f2f22':s<60?'#a9741a':s<80?'#2f7a58':'#3fb98a';
  el.innerHTML=out.map(o=>{
    const big=o.w>48&&o.h>24;
    const hatch=o.thin?'background-image:repeating-linear-gradient(45deg,transparent,transparent 3px,rgba(232,112,94,.5) 3px,rgba(232,112,94,.5) 4.5px);':'';
    const me=o.t===CUR?'outline:2px solid var(--ink);outline-offset:-2px;z-index:3;':'';
    const label=`${esc(o.nm)}, ${fmt(o.v,1)} billion shillings${o.sc===null?', not scored yet':', score '+Math.round(o.sc)+' out of 100'}${o.thin?', too thin to exit':''}`;
    return `<div class="tile" role="button" tabindex="0" aria-label="${label}"
      style="left:${o.x}px;top:${o.y}px;width:${o.w}px;height:${o.h}px;background:${col(o.sc)};${hatch}${me}"
      onclick="jump('${o.t}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();jump('${o.t}')}"
      title="${esc(o.nm)} — ${fmt(o.v,1)}bn${o.sc===null?', not scored':', score '+Math.round(o.sc)}${o.thin?' — TOO THIN TO EXIT':''}">
      ${big?`<b>${o.t}</b>${o.h>40?`<i>${o.v>=100?Math.round(o.v):fmt(o.v,1)}bn${o.thin?' · thin':''}</i>`:''}`:''}</div>`;
  }).join('');
  const top=out[0], tot=items.reduce((a,x)=>a+x.v,0);
  el.setAttribute('role','group');
  el.setAttribute('aria-label',
    `The board: ${items.length} counters sized by market value. Largest is ${esc(top.nm)} at ${Math.round(top.v/tot*100)} percent. Each tile is a button that opens that counter.`);
  $('mapLeg').innerHTML=`<span><i class="sw" style="background:#8f2f22"></i>0–40</span>
    <span><i class="sw" style="background:#a9741a"></i>40–60</span>
    <span><i class="sw" style="background:#2f7a58"></i>60–80</span>
    <span><i class="sw" style="background:#3fb98a"></i>80+</span>
    <span><i class="sw" style="background:#2b3b34"></i>not scored</span>
    <span><i class="sw" style="background:repeating-linear-gradient(45deg,#2b3b34,#2b3b34 2px,rgba(232,112,94,.6) 2px,rgba(232,112,94,.6) 3px)"></i>too thin to exit</span>`;
  const thin=items.filter(x=>x.thin).length;
  $('mapNote').innerHTML=`Sized by market cap, coloured by score. <b style="color:var(--ink-2)">${top.t} alone is ${Math.round(top.v/tot*100)}% of what you have sized.</b>${thin?` ${thin} counter${thin===1?' is':'s are'} hatched: too thin to exit at any sensible price.`:''} ${items.length<allCounters().length?`${allCounters().length-items.length} counters are missing a market cap and are not shown — add shares issued to bring them in.`:''} Click any tile to open it.`;
}
function drawBook(){
  const b=book(), box=$('dBook'); if(!box) return;
  if(!b.rows.length&&b.missing.length){box.textContent=portfolioNotice(b);return} if(!b.rows.length){ box.innerHTML=`<p class="calnote" style="text-align:left">Nothing entered. Add what you hold in the desk and this shows where your money actually is — which on the NSE is usually more concentrated than it feels, because the banks all move together.</p>`; return; }
  box.innerHTML='<div class="valueNote">'+esc(portfolioNotice(b))+'</div>'+b.rows.map(x=>`<div class="bookbar">
      <span class="tk" style="color:${x.t===CUR?'var(--bottle-lite)':'var(--ink)'}">${x.t}</span>
      <span class="tr"><i style="width:${Math.min(100,x.w)}%;background:${x.w>25?'var(--brick)':'var(--bottle)'}"></i></span>
      <span class="pc" style="color:${x.w>25?'var(--brick)':'var(--ink-2)'}">${x.w.toFixed(1)}%</span>
      <span style="font-family:var(--f-mono);font-size:11px;color:var(--ink-3);min-width:82px;text-align:right">${fmtKES(x.val)}</span>
    </div>`).join('')
    + `<div style="margin-top:12px;display:flex;gap:5px;flex-wrap:wrap">${b.secs.map(x=>`<span class="fchip ${x.w>40?'':'on'}" ${x.w>40?'style="border-color:var(--brick);color:var(--brick)"':''}>${esc(x.sec)} ${x.w.toFixed(0)}%</span>`).join('')}</div>`
    + (b.creditW>40?`<p class="calnote" style="text-align:left;margin-top:10px;color:var(--brick)"><b>${Math.round(b.creditW)}% of your money is in banks.</b> They lend to the same economy and answer to the same rate cycle. That is one bet held several times, not diversification.</p>`:'');
}
function dSecChange(){ const v=$('dSector').value; $('selSector').value=v; onSector(); }
function dCntChange(){ const v=$('dCounter').value; $('selCounter').value=v; onCounter(); }
function syncDash(){
  if($('dSector').innerHTML!==$('selSector').innerHTML) $('dSector').innerHTML=$('selSector').innerHTML;
  if($('dCounter').innerHTML!==$('selCounter').innerHTML) $('dCounter').innerHTML=$('selCounter').innerHTML;
  $('dSector').value=$('selSector').value; $('dCounter').value=$('selCounter').value;
}

