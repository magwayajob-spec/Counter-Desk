/* ============ RENDER ============ */
const $=id=>document.getElementById(id);
function fmt(v,dp=2,suf=''){ return has(v)?v.toLocaleString('en-KE',{minimumFractionDigits:dp,maximumFractionDigits:dp})+suf:'—'; }

function tileCls(sc){ if(sc===null) return 'na'; if(sc>=65) return ''; if(sc>=42) return 'mid'; return 'warn'; }
function drawTiles(){
  const t=CUR, r=ratios(t), c=d(t);
  const rows=[];
  const push=(k,v,sc,fmtf,m)=>rows.push({k,v,sc,s:has(v)?fmtf(v):'—',m});
  push('Market cap',r.mcap,null,v=>'KES '+v.toFixed(1)+'bn','price × shares');
  const vp=valueParts(t); vp.forEach(p=>push(p.l,p.v,p.sc,p.fmt,''));
  const hp=healthParts(t); hp.forEach(p=>push(p.l,p.v,p.sc,p.fmt,''));
  $('tiles').innerHTML = rows.map(x=>`
    <div class="tile ${tileCls(x.sc)}">
      <div class="k">${x.k}</div><div class="v">${x.s}</div>
      <div class="m">${x.sc!==null?Math.round(x.sc)+' / 100':(x.m||'need more inputs')}</div>
      ${x.sc!==null?`<i class="bar" style="width:${x.sc}%"></i>`:''}<u class="rtk" title="61 = worth a closer look"></u>
    </div>`).join('');
}

/* Price against quality, for the whole sector at once. The dashed diagonal is the
   justified P/B the residual-income model implies at YOUR cost of equity — move the T-bill
   rate in section 03 and the line swings, which is the point: when the government pays
   more, the price a business can justify falls. Below the line you are paying less than
   the returns support. The red corner is the value trap: cheap because it earns nothing.
   This argument was previously a sentence in a tooltip. */
function drawQuad(){
  const svg=$('quad'); if(!svg) return;
  const sec=sectorOf(CUR);
  const pts=allCounters().filter(c=>c[2]===sec && !isFX(c[0])).map(c=>{
    const r=ratios(c[0]);
    return {t:c[0], nm:c[1], roe:r.roe, pb:r.pb};
  }).filter(x=>has(x.roe)&&has(x.pb)&&x.pb>0);
  const pill=$('fp-quad');
  // One counter is enough. The dashed line is the anchor, not the peers — plotting yourself
  // against what your own returns justify already answers the question. Peers sharpen it.
  if(!pts.length){
    if(pill){ pill.textContent='nothing plotted'; pill.className='fillpill'; }
    svg.innerHTML=`<g opacity=".5"><path d="M48 290 L440 40" stroke="var(--ink-3)" stroke-width="1.2" stroke-dasharray="5 5" fill="none"/>
      ${[[90,250],[130,238],[170,200],[210,215],[250,150],[300,120],[340,96],[190,262],[285,190],[380,70]].map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="6" fill="var(--bottle)" opacity=".35"/>`).join('')}</g>
      <text x="230" y="124" text-anchor="middle" class="qax" style="font:600 13px var(--f-body);fill:var(--ink-2)">Price against quality, plotted for the sector</text>
      <g class="ghostbtn" tabindex="0" role="button" onclick="setView('desk');openSection('s-numbers',true)"><rect x="150" y="140" width="160" height="30" rx="15"/><text x="230" y="159" text-anchor="middle">+ Enter ${esc(CUR)} figures</text></g>`;
    $('quadDesc').textContent='';
    return;
  }
  if(pill){ pill.textContent=pts.length+' plotted'; pill.className='fillpill done'; }
  const W=460,H=330,L=48,R=14,T=14,B=40;
  const r=coe(), g=grow();
  const xmax=Math.max(32, Math.ceil(Math.max(...pts.map(p=>p.roe))/5)*5+5);
  const ymax=Math.max(2, Math.ceil(Math.max(...pts.map(p=>p.pb))*10)/10+0.3);
  const px=v=>L+(Math.max(0,v)/xmax)*(W-L-R), py=v=>H-B-(Math.max(0,v)/ymax)*(H-B-T);
  const just=roe=>(r>g)?Math.max(0.05,(roe-g)/(r-g)):null;
  let o='';
  // the trap corner: low returns AND a low price is not a bargain, it is a warning
  const trapX=Math.min(xmax,10), trapY=Math.min(ymax,0.8);
  o+=`<rect x="${px(0)}" y="${py(trapY)}" width="${px(trapX)-px(0)}" height="${py(0)-py(trapY)}" fill="var(--brick)" opacity="0.10"/>`;
  o+=`<text x="${px(0.6)}" y="${py(trapY)-6}" class="qlab" fill="var(--brick)" style="font-size:9.5px">cheap because it earns nothing</text>`;
  for(let i=0;i<=4;i++){ const v=i*ymax/4;
    o+=`<line class="qgrid" x1="${L}" y1="${py(v)}" x2="${W-R}" y2="${py(v)}"/>`;
    o+=`<text x="${L-7}" y="${py(v)+3}" class="qax" text-anchor="end">${v.toFixed(1)}</text>`; }
  for(let i=0;i<=4;i++){ const v=i*xmax/4;
    o+=`<text x="${px(v)}" y="${H-B+15}" class="qax" text-anchor="middle">${v.toFixed(0)}%</text>`; }
  if(r>g){
    const line=[]; for(let x=0;x<=xmax;x+=0.5){ const j=just(x); if(j<=ymax) line.push(`${px(x)},${py(j)}`); }
    if(line.length>1){
      o+=`<polyline points="${line.join(' ')}" fill="none" stroke="var(--ochre)" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      o+=`<text x="${W-R}" y="${py(Math.min(ymax*0.97,just(xmax)||ymax))-5}" class="qlab" fill="var(--ochre-lite)" text-anchor="end">justified at r=${fmt(r,1)}%</text>`;
    }
  }
  pts.forEach(p=>{
    const j=just(p.roe), cheap=j!==null&&j>=p.pb, me=p.t===CUR;
    const col = p.roe<8 ? 'var(--brick)' : cheap ? 'var(--bottle-lite)' : 'var(--ochre-lite)';
    const dlab=`${esc(p.nm)}, return on equity ${fmt(p.roe,1)} percent, price to book ${fmt(p.pb,2)}${j!==null?`, justified ${fmt(j,2)}, ${cheap?'cheaper than the returns justify':'dearer than the returns justify'}`:''}`;
    o+=`<circle class="qdot" cx="${px(p.roe)}" cy="${py(p.pb)}" r="${me?7:5}" fill="${col}" opacity="${me?1:.8}"
        role="button" tabindex="0" aria-label="${dlab}"
        ${me?'stroke="var(--ink)" stroke-width="1.5"':''} onclick="jump('${p.t}')"
        onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();jump('${p.t}')}">
        <title>${esc(p.nm)} — ROE ${fmt(p.roe,1)}%, P/B ${fmt(p.pb,2)}×${j!==null?`, justified ${fmt(j,2)}×`:''}</title></circle>`;
    o+=`<text x="${px(p.roe)}" y="${py(p.pb)-9}" class="qlab" text-anchor="middle" ${me?'style="fill:var(--ink)"':''}>${p.t}</text>`;
  });
  o+=`<text x="${L+(W-L-R)/2}" y="${H-5}" class="qax" text-anchor="middle">Return on equity →</text>`;
  o+=`<text x="13" y="${T+(H-B-T)/2}" class="qax" text-anchor="middle" transform="rotate(-90 13 ${T+(H-B-T)/2})">Price to book →</text>`;
  svg.innerHTML=o;
  svg.setAttribute('role','img');
  svg.setAttribute('aria-label',
    `Price against quality for ${esc(sec)}. ${pts.length} counter${pts.length===1?'':'s'} plotted against the justified price-to-book line at a cost of equity of ${fmt(r,1)} percent.`);
  const mine=pts.find(x=>x.t===CUR);
  const jm=mine?just(mine.roe):null;
  $('quadDesc').innerHTML = mine&&jm!==null
    ? `<b style="color:${jm>=mine.pb?'var(--bottle-lite)':'var(--brick)'}">${meta(CUR)[0]} pays ${fmt(mine.pb,2)}× book on ${fmt(mine.roe,0)}% returns, which justify ${fmt(jm,2)}×.</b> ${jm>=mine.pb?'You are paying less than the returns support.':'You are paying more than the returns support.'} The dashed line moves with the T-bill rate in section 02 — raise it and the line drops, because when the government pays more, every business is worth less. ${pts.length<4?`Only ${pts.length} peers plotted; fill more of ${esc(sec)} and the picture sharpens.`:''}`
    : `Fill return on equity and price-to-book for ${esc(meta(CUR)[0])} to place it on here.`;
}
function drawPeers(){
  const sec=sectorOf(CUR);
  const peers=allCounters().filter(c=>c[2]===sec);
  const kesPeers=peers.filter(c=>!isFX(c[0]));
  const bank=isBank(CUR), ins=isIns(CUR);
  const cols = bank
    ? [['P/E','pe',2,'×'],['P/B','pb',2,'×'],['Yield','yld',1,'%'],['ROE','roe',1,'%'],['NPL','npl',1,'%'],['CAR','car',1,'%'],['C/I','cti',1,'%']]
    : ins
    ? [['P/E','pe',2,'×'],['P/B','pb',2,'×'],['Yield','yld',1,'%'],['ROE','roe',1,'%'],['Combined','combined',1,'%'],['Solvency','solv',0,'%']]
    : [['P/E','pe',2,'×'],['P/B','pb',2,'×'],['Yield','yld',1,'%'],['ROE','roe',1,'%'],['D/E','de',2,'×'],['Margin','marg',1,'%'],['Rev gr','rg',1,'%']];
  const data=peers.map(p=>({t:p[0],nm:p[1],r:ratios(p[0]),sc:coreScore(p[0])}));
  const withData=data.filter(x=>x.sc!==null);
  const meds={}; cols.forEach(([,k])=>meds[k]=med(data.filter(x=>!isFX(x.t)).map(x=>x.r[k]).filter(v=>v!==-1)));
  const medScore=med(withData.map(x=>x.sc));
  const sorted=[...data].sort((a,b)=>(b.sc??-1)-(a.sc??-1));

  let h=`<thead><tr><th>Counter</th>${cols.map(c=>`<th>${c[0]}</th>`).join('')}<th>Score</th></tr></thead><tbody>`;
  sorted.forEach(x=>{
    const me=x.t===CUR?'me':'';
    h+=`<tr class="${me}" onclick="jump('${x.t}')" style="cursor:pointer"><td><b>${x.t}</b> <span style="color:var(--ink-3);font-weight:400">${x.nm}</span>${isFX(x.t)?` <span class="pill y" title="${curOf(x.t)==='GDR'?'A depositary receipt: priced in KES but backed by shares in another currency':'Priced in '+curOf(x.t)} — left out of the KES medians">${curOf(x.t)}</span>`:''}</td>`;
    cols.forEach(([,k,dp,suf])=>{
      const v=x.r[k];
      const mv=meds[k];
      let cls='';
      if(has(v)&&has(mv)&&mv!==0){ const better = (k==='pe'||k==='pb'||k==='de'||k==='npl'||k==='cti'||k==='combined')? v<mv : v>mv; cls=better?'g':'r'; }
      h+=`<td class="num">${v===-1?'<span class="pill r">loss</span>':(has(v)?`${fmt(v,dp)}${suf}${has(mv)?` <span class="pill ${cls}">${cls==='g'?'▲':'▼'}</span>`:''}`:'—')}</td>`;
    });
    h+=`<td class="num"><b>${x.sc!==null?Math.round(x.sc):'—'}</b></td></tr>`;
  });
  h+=`<tr style="background:var(--ink);color:var(--chalk)"><td style="background:var(--ink);color:var(--chalk);font-family:var(--f-mono);font-size:11px;letter-spacing:.08em;text-transform:uppercase">Sector median</td>`;
  cols.forEach(([,k,dp,suf])=>h+=`<td class="num" style="color:var(--ochre-lite)">${has(meds[k])?fmt(meds[k],dp)+suf:'—'}</td>`);
  h+=`<td class="num" style="color:var(--ochre-lite)"><b>${medScore!==null?Math.round(medScore):'—'}</b></td></tr></tbody>`;
  $('peerTbl').innerHTML=h;
  $('sectorR').textContent=`${sec} · ${peers.length} counters · ${withData.length} with figures`;
}

function showAllSectors(){
  const box=$('sectorMedians'); box.classList.toggle('hide');
  if(box.classList.contains('hide')) return;
  let h=`<thead><tr><th>Sector</th><th>Counters</th><th>With data</th><th>Med P/E</th><th>Med P/B</th><th>Med yield</th><th>Med ROE</th><th>Med score</th></tr></thead><tbody>`;
  SECTORS.forEach(s=>{
    const ps=allCounters().filter(c=>c[2]===s).map(c=>c[0]);
    const rs=ps.map(p=>ratios(p)), scs=ps.map(p=>coreScore(p)).filter(x=>x!==null);
    h+=`<tr onclick="$('selSector').value='${s}';onSector();" style="cursor:pointer"><td>${s}</td><td class="num">${ps.length}</td><td class="num">${scs.length}</td>
    <td class="num">${fmt(med(rs.map(r=>r.pe).filter(v=>v!==-1)),2)}</td><td class="num">${fmt(med(rs.map(r=>r.pb)),2)}</td>
    <td class="num">${fmt(med(rs.map(r=>r.yld)),1)}</td><td class="num">${fmt(med(rs.map(r=>r.roe)),1)}</td>
    <td class="num"><b>${scs.length?Math.round(med(scs)):'—'}</b></td></tr>`;
  });
  $('medTbl').innerHTML=h+'</tbody>';
}

/* The band, wired to the real verdict. The stamp says what the score is; this says how
   much the desk actually knows — and it is the more honest of the two. It narrows as you
   fill things in, which is the only reward the tool can offer for doing the work. */
const calX=v=>4+(Math.max(0,Math.min(100,v))/100)*92;
function drawCaliper(){
  const v=verdict(CUR);
  const cal=$('cal'); if(!cal) return;
  if(!cal.querySelector('.tick')){
    let h=''; [0,25,50,75,100].forEach(x=>h+=`<div class="tick" style="left:${calX(x)}%"><span>${x}</span></div>`);
    cal.insertAdjacentHTML('afterbegin',h);
    const z=cal.querySelector('.zone'); z.style.left=calX(0)+'%'; z.style.width=(calX(40)-calX(0))+'%';
  }
  const bar=$('bar'), ndl=$('ndl'), lo=$('labLo'), hi=$('labHi');
  if(v.score===null){
    bar.style.left=calX(0)+'%'; bar.style.width=(calX(100)-calX(0))+'%';
    bar.className='bandbar none'; ndl.style.opacity=0;
    lo.textContent=''; hi.textContent='';
    $('calNote').textContent='Nothing entered yet, so the answer is genuinely anywhere between 0 and 100. Fill something in and this starts closing.';
    return;
  }
  const tight=v.spread<=14;
  bar.style.left=calX(v.lo)+'%'; bar.style.width=(calX(v.hi)-calX(v.lo))+'%';
  bar.className='bandbar'+(tight?' tight':'');
  ndl.style.left=calX(v.score)+'%'; ndl.style.opacity=tight?1:.32;
  lo.style.left=calX(v.lo)+'%'; lo.textContent=Math.round(v.lo);
  hi.style.left=calX(v.hi)+'%'; hi.textContent=Math.round(v.hi);
  [lo,hi].forEach(e=>e.style.color=tight?'var(--bottle-lite)':'var(--ochre-lite)');
  const gaps=(v.hb.all-v.hb.known)+(v.vb.all-v.vb.known);
  const calw=$('calWrap');
  if(calw){
    calw.setAttribute('role','img');
    calw.setAttribute('aria-label', v.score===null
      ? 'Confidence band: nothing entered yet, so the answer is anywhere between 0 and 100.'
      : `Confidence band for ${esc(meta(CUR)[0])}: between ${Math.round(v.lo)} and ${Math.round(v.hi)} out of 100${tight?', a narrower input range':', too wide to call'}.`);
  }
  $('calNote').innerHTML = tight
    ? `The band has closed to <b style="color:var(--bottle-lite)">${Math.round(v.lo)}–${Math.round(v.hi)}</b>. That is a narrower input range.`
    : `The honest answer is anywhere in <b style="color:var(--ochre-lite)">${Math.round(v.lo)}–${Math.round(v.hi)}</b>. The needle is where it sits on what you have given it${gaps?`, but ${gaps} measure${gaps===1?'':'s'} ${gaps===1?'is':'are'} still missing`:''}. Every one you fill pulls the ends together.`;
}
function drawVerdict(){
  const t=CUR, v=verdict(t), b=band(v.score), m=meta(t);
  const st=$('stamp');
  const L=liquidity(t);
  st.className='stamp '+b.c;
  const wide = v.score!==null && v.spread>14;
  $('stampSc').innerHTML = v.score===null ? '—'
    : wide ? `<span style="font-size:34px">${Math.round(v.lo)}–${Math.round(v.hi)}</span>`
           : `${Math.round(v.score)}<s>/100</s>`;
  $('stampBd').textContent = v.score===null ? b.t
    : wide ? 'Too little to call' : b.t;
  st.style.opacity = v.score===null?.94 : wide? .62 : .94;
  st.style.borderStyle = wide?'dashed':'double';
  $('stampTk').textContent=t;
  const oldThin=st.querySelector('.thin'); if(oldThin) oldThin.remove();
  if(L.band==='thin'){
    const el=document.createElement('div'); el.className='thin'; el.textContent='Thin — can you exit?';
    st.appendChild(el);
  }
  void st.offsetWidth; st.classList.add('hit');
  setTimeout(()=>st.classList.remove('hit'),500);

  $('wrows').innerHTML = WEIGHTS.map(([k,l,rank,w])=>{
    const s=v.raw[k], na=s===null;
    const eff = na?0:Math.round(w/v.wsum*100);
    return `<div class="wrow ${na?'na':''}">
      <div class="lb">${l}<em>${rank} · ${na?'no data':eff+'% of score'}</em></div>
      <div class="track"><i style="width:${na?0:s}%"></i></div>
      <div class="vv">${na?'n/a':Math.round(s)}</div></div>`;
  }).join('');

  const sr=v.sr;
  let note='';
  if(v.score!==null && v.spread>14)
    note = `The honest answer is somewhere between ${Math.round(v.lo)} and ${Math.round(v.hi)}. That range is not caution, it is arithmetic: ${(v.hb.all-v.hb.known)+(v.vb.all-v.vb.known)} of the measures are missing and could land anywhere. Every one you fill narrows it. `;
  else if(v.score!==null)
    note = `Range ${Math.round(v.lo)}–${Math.round(v.hi)}: a narrower input range. `;
  note += sr.rank
    ? `Ranked ${sr.rank} of ${sr.of} in ${sectorOf(t)}${sr.conf<1?`, but on only ${sr.of} counters with figures — so that ranking is pulled toward neutral until you fill more. At ${sr.of} peers it carries ${Math.round(sr.conf*100)}% of its weight`:''}.`
    : v.sectorNA ? `${sectorOf(t)} has no other counter on the board, so there is nothing to rank it against — that weight has been redistributed rather than held open.`
    : `Not enough peers with figures to rank it in ${sectorOf(t)} — fill one or two more and this turns on.`;
  if(v.skipped.length) note += ` ${v.skipped.join(' and ')} ${v.skipped.length>1?'are':'is'} empty, so ${v.skipped.length>1?'their':'its'} weight is shared across the rest.`;
  $('reweightNote').textContent=note;

  const fl=flags(t);
  fl.unshift({ok:0,tag:'Model limits',txt:'Experimental thresholds. A small historical bank sample did not establish predictive accuracy. A narrow range measures input coverage only.'});
  const nContra=reconcile(t).filter(x=>x.hard).length;
  if(nContra) fl.unshift({ok:0,tag:'Contradiction',txt:`${nContra} of the figures entered contradict each other, so at least one is wrong and the score is built on it. Section 02 says which.`});
  FACTS.filter(x=>factsOf(t)[x[0]] && x[2]<0).forEach(x=>fl.unshift({ok:0,tag:'On record',txt:x[1]+'. '+x[3]}));
  const nAi=aiCount(t);
  if(nAi) fl.unshift({ok:0,tag:'Unchecked',txt:`${nAi} of these figures came from an AI and nobody has confirmed them. Until you do, this score is a guess dressed as arithmetic — an AI will produce a wrong number as confidently as a right one. Open the sources it gave and check them.`});
  $('flags').innerHTML = fl.length? fl.map(f=>`<div class="flag ${f.ok?'ok':''}"><b>${f.tag}</b><span>${f.txt}</span></div>`).join('')
    : `<div class="flag ok"><b>Clean</b><span>Nothing on the standard checks is waving at you. That isn't the same as safe.</span></div>`;
  $('verdR').textContent = m ? `${m[1]} · ${m[2]}` : '';
}

/* ---------- WHAT TO DO ----------
   Deliberately not a buy/sell call. It is a read on whether the score deserves
   any weight yet, the shortest route to making it deserve weight, and what has
   to be settled before money moves. Nobody here is licensed to tell you to buy. */
function completePct(){
  /* Measures what the score can actually see, not how many boxes you filled.
     A P/E typed straight off MyStocks counts exactly as much as one worked out
     from EPS — the score cannot tell the difference, so neither should this. */
  const t=CUR, r=ratios(t), c=d(t);
  let need=[['pe','P/E'],['pb','P/B'],['yld','yield'],['pay','payout'],['roe','ROE'],['rg','growth'],['eg','earnings growth'],['mcap','market cap']];
  if(isBank(t))      need=need.concat([['npl','bad loans'],['car','capital'],['cti','cost/income'],['nim','margin']]);
  else if(isIns(t))  need=need.concat([['combined','combined ratio'],['solv','solvency'],['marg','net margin']]);
  else               need=need.concat([['de','debt/equity'],['cr','current ratio'],['marg','net margin']]);
  const have=k=>{ const v=r[k]; return v!==null&&v!==undefined&&isFinite(v); };
  const done=need.filter(x=>have(x[0])).length;
  return {pc:Math.round(done/need.length*100), done, all:need.length,
          missing:need.filter(x=>!have(x[0])).map(x=>x[1]),
          dated:!!c.asOf};
}
function drawAdvice(){
  const t=CUR, m=meta(t); if(!m) return;
  const v=verdict(t), r=ratios(t), cp=completePct(), b=band(v.score);
  const sec=sectorOf(t);
  const peers=allCounters().filter(c=>c[2]===sec).map(c=>c[0]).filter(p=>p!==t&&coreScore(p)!==null).length;
  const evs=(DB.evidence[t]||[]).length;
  const bad=flags(t).filter(f=>!f.ok);
  const A=[];
  const add=(pri,ttl,txt,jump)=>A.push({pri,ttl,txt,jump});

  const E=expectedReturn(t), rfv=rf();
  if(E && E.er<rfv) add(1,`A Treasury bill pays more than this`,
    `${m[0]} looks like ${fmt(E.er,2)}% a year all in${E.assumedZeroGrowth?' (and that assumes no growth, because ROE or payout is missing)':''}. The 364-day T-bill pays ${fmt(rfv,2)}%, guaranteed, no company risk, no exit problem, bought off your phone. Unless you think the growth is much better than the accounts suggest, this is a worse deal than doing nothing. Check the T-bill rate is current in section 03.`,'#c-hurdle');
  const contra=reconcile(t).filter(x=>x.hard);
  if(contra.length) add(0,`${contra.length} figure${contra.length===1?'':'s'} contradict${contra.length===1?'s':''} the others`,
    `${contra.map(x=>x.tag).join(', ')}. At least one entry is wrong and the score is running on it. There is a one-click fix for most of them.`,'#c-check');
  const L=liquidity(t);
  if(L.band==='thin') add(0,'Before anything else: can you sell this?',
    `Only ${fmtKES(L.turn)} of ${m[1]} changed hands all day${has(L.days)?`, so leaving a ${fmtKES(n(DB.pos))} position would take about ${L.days<1?'under a day':Math.round(L.days)+' days'} at a fifth of normal volume`:''}. A score cannot help you here. On a counter this thin the quoted price is indicative — the price you actually get when you need out can be far below it, and in a falling market there may be no bid at all. This does not make it a bad company. It makes it a position you may not be able to leave.`,'#c-liq');
  else if(L.band==='light') add(2,'It is thinly traded',
    `${fmtKES(L.turn)} traded all day. A normal order will move the price against you both ways. Use limit orders, never market orders, and size accordingly.`,'#c-liq');
  const nAi=aiCount(t);
  if(nAi) add(1,`Check the ${nAi} figure${nAi===1?'':'s'} the AI supplied`,`They are marked in amber in section 02 and the score is built on them. An AI states a wrong figure in exactly the tone it states a right one, so an unchecked value is not evidence of anything. Open its sources, confirm each one, then press "I have checked these".`,'#c-ai');
  const nP=profUCount(t);
  if(nP) add(1,`Check the ${nP} company-profile entr${nP===1?'y':'ies'} the AI supplied`,'They are marked in amber in section 05. People change jobs and a web search can name last year\'s board, so open the sources and confirm the names and the dates before you rely on them.','#c-prof');
  const th=(DB.thesis||{})[t]||null, thToday0=thToday();
  if(th&&th.rev&&th.rev<=thToday0) add(1,'You asked to review this counter',`Your review date was ${th.rev}. Re-read your reasons for owning it and your sell rules in section 05, check what has happened since, then mark it reviewed.`,'#c-thesis');
  if(DB.hold&&DB.hold[t]&&!(th&&th.sell)) add(2,'You hold this, but have no written sell rule','Write down what facts would make you sell, in section 05, while you are calm. It is much harder to decide on a day the price is falling.','#c-thesis');
  const chg=changesSince(t);
  if(chg&&!chg.old&&chg.list.length) add(1,`${chg.list.length} thing${chg.list.length===1?'':'s'} changed since you last reviewed`,'The list is in section 05, under your thesis. A new chief executive, a different big shareholder or a changed dividend is exactly what a review is for.','#c-thesis');
  const yc0=yrCalc(t), nl=yc0?yc0.flags.filter(f=>f.tag==='Not like for like'):[];
  if(nl.length) add(1,'A change in the share count affects the figures you are comparing',nl[0].txt,'#c-acts');
  const sc0=srcCover(t);
  if(sc0.total>=3&&sc0.you===0) add(2,'No sources recorded for these figures','You have entered figures but recorded where none of them came from. Note each source in section 05, so you can check them later and so anyone you show this to can too.','#c-src');
  const nY=yrUCount(t);
  if(nY) add(1,`Check the ${nY} five-year figure${nY===1?'':'s'} the AI supplied`,'They are marked in amber in section 03. Older years are where an AI search is most often wrong or mixes up restated figures, so open the annual reports and confirm them.','#c-yrs');
  // 1. is the score worth anything yet?
  let trust, tclass;
  if(v.score===null && L.band==='thin'){ trust=`No score yet — but on this counter that is the least of it. Only ${fmtKES(L.turn)} changed hands all day. Liquidity beats the score, and there is barely a market here to have an opinion about.`; tclass='b5'; }
  else if(v.score===null){ trust='There is no score yet. Nothing has been entered for '+m[0]+'.'; tclass='b5'; }
  else if(L.band==='thin'){ trust=`The score says ${Math.round(v.score)}, but only ${fmtKES(L.turn)} of this counter traded all day. Liquidity beats the score: a ${Math.round(v.score)} you cannot sell is worth less than a 50 you can.`; tclass='b5'; }
  else if(nAi){ trust=`Do not trust this ${Math.round(v.score)} yet. ${nAi} of the figures under it came from an AI and none has been checked against a source.`; tclass='b5'; }
  else if(cp.pc<35 || v.spread>28){ trust=`Nothing here is worth quoting yet. On ${cp.done} of ${cp.all} measures the honest answer is "somewhere between ${Math.round(v.lo)} and ${Math.round(v.hi)}" — a range that wide is a shrug with a number on it. Fill ${cp.missing.slice(0,2).join(' and ')} and it tightens.`; tclass='b5'; }
  else if(cp.pc<60){ trust=`This ${Math.round(v.score)} is provisional — ${cp.done} of ${cp.all} measures. It will move as you fill the gaps: ${cp.missing.slice(0,3).join(', ')}.`; tclass='b4'; }
  else if(peers<2){ trust=`The ${Math.round(v.score)} is reasonable on this counter alone, but it has almost nothing to be compared against.`; tclass='b3'; }
  else if(cp.pc<85){ trust=`A ${Math.round(v.score)} worth taking seriously — ${cp.done} of ${cp.all} measures, ${peers} peers to measure against.${cp.missing.length?' Still blind on: '+cp.missing.slice(0,3).join(', ')+'.':''}`; tclass='b2'; }
  else { trust=`A ${Math.round(v.score)} on ${cp.done} of ${cp.all} measures and ${peers} peers. This is as good as this desk gets.`; tclass='b1'; }

  // 2. the shortest route to a score that means something
  if(!has(r.pe)&&r.pe!==-1)
    add(1,'Get a P/E, by either route','Nothing about value works without it. Either enter price and EPS in section 02, or skip both — read the P/E straight off the counter page and type it into the shortcut card. One number, thirty seconds.','#c-short');
  if(!has(r.pb))
    add(2,'Get a P/B','Book value per share is the single hardest figure to find on the NSE and almost nobody publishes it. Two ways round it: enter total equity and shares issued and press the derive button, or type the P/B straight off MyStocks.','#c-short');
  if(!has(r.roe))
    add(2,'Get a return on equity','It is profit after tax over equity. If you have both, it is already worked out. If not, MyStocks prints ROE directly.','#c-short');
  if(peers<3)
    add(1,`Fill ${3-peers>0?3-peers:0} more counters in ${sec}`,`A P/E of ${has(r.pe)&&r.pe>0?fmt(r.pe,1):'14'} means nothing on its own. Against a sector on 9 it means the market wants a premium and you need to know why. Use quick-fill in section 04 — four numbers per peer, and you are not deciding on them, only giving this one something to stand next to.`,'#quickBox');
  if(!evs)
    add(2,'File some evidence','You weighted your own judgement at 10% and left it empty, so the score is pure arithmetic. One profit warning outranks any ratio on this page.','#s-evidence');
  if(has(r.rg)===false && !has(n(d(t).revPrev)))
    add(3,'Enter last year','Growth is the one thing a single year cannot show. Last year\u2019s column is printed beside this year\u2019s in the same announcement — you already have the page open.','#c-accounts');
  if(!d(t).asOf)
    add(3,'Date the price','An undated price makes every valuation ratio on this page a story about an unknown day.','#c-market');
  bad.filter(f=>!['Stale?','Thin file'].includes(f.tag)).slice(0,3).forEach(f=>add(1,'Check this first: '+f.tag,f.txt,'#s-verdict'));

  A.sort((x,y)=>x.pri-y.pri);

  // 3. what would actually move the answer
  const lev=[];
  if(has(r.pe)&&r.pe>0){
    const pe=r.pe, peers2=allCounters().filter(c=>c[2]===sec).map(c=>ratios(c[0]).pe).filter(x=>has(x)&&x>0);
    const mp=med(peers2);
    if(has(mp)) lev.push(pe>mp*1.15
      ? `It trades at ${fmt(pe,1)}× against a sector median of ${fmt(mp,1)}×. The market is charging a premium. Your job is to find out what it is paying for — and whether you agree.`
      : pe<mp*0.85
      ? `It trades at ${fmt(pe,1)}× against a sector median of ${fmt(mp,1)}×. Cheap relative to its peers. Cheap is either an opportunity or a warning, and the difference is never in the ratio.`
      : `At ${fmt(pe,1)}× it sits roughly where its sector sits. The valuation is telling you nothing much either way — the decision lives elsewhere.`);
  }
  if(has(r.yld)&&has(r.pay)) lev.push(r.pay>85
    ? `The ${fmt(r.yld,1)}% yield is paying out ${fmt(r.pay,0)}% of earnings. That is not covered, and an uncovered dividend is a cut waiting for a date.`
    : `The ${fmt(r.yld,1)}% yield is covered ${fmt(100/r.pay,1)}× by earnings. Cover is what separates income from a countdown.`);
  if(has(r.roe)&&has(r.pb)) lev.push(r.roe>15&&r.pb<1.5
    ? `A ${fmt(r.roe,0)}% return on equity at ${fmt(r.pb,2)}× book is the combination worth understanding — good returns not yet fully priced.`
    : r.roe<8&&r.pb>1.5
    ? `An ${fmt(r.roe,0)}% return on equity at ${fmt(r.pb,2)}× book means you are paying above book for below-par returns. That needs a reason.`
    : `Return on equity of ${fmt(r.roe,0)}% at ${fmt(r.pb,2)}× book — the price roughly tracks the returns.`);

  let h='';
  h+=`<div class="card" style="border-left:3px solid ${{b1:'var(--bottle-lite)',b2:'#9ad884',b3:'var(--ochre-lite)',b4:'#e8a06c',b5:'var(--brick)'}[tclass]}">
    <div class="ch" style="margin-bottom:6px">First question: can you trust the number?</div>
    <div style="font-size:15px;line-height:1.5;color:var(--ink)">${trust}</div>
    <div class="meter ${cp.pc<40?'low':cp.pc<75?'mid':''}" style="margin-top:11px"><span>${cp.done} of ${cp.all} measures</span><span class="t"><i style="width:${cp.pc}%"></i></span></div>
    <div style="font-size:12px;color:var(--ink-3);margin-top:7px">${evs} evidence item${evs===1?'':'s'} · ${peers} peer${peers===1?'':'s'} with figures · ${bad.length} unresolved flag${bad.length===1?'':'s'}</div>
  </div>`;

  h+=`<div class="card"><div class="ch" style="margin-bottom:9px">Do these next, in this order</div>`;
  h+= A.length ? A.slice(0,6).map((x,i)=>`
    <div style="display:grid;grid-template-columns:26px 1fr;gap:10px;padding:9px 0;border-top:${i?'1px solid var(--paper-2)':'0'}">
      <div style="font-family:var(--f-mono);font-size:12px;color:${x.pri===1?'var(--brick)':x.pri===2?'var(--ochre-lite)':'var(--ink-3)'};padding-top:2px">${String(i+1).padStart(2,'0')}</div>
      <div><a href="${x.jump}" style="font-weight:700;font-size:13.5px;color:var(--ink);text-decoration:none;border-bottom:1px solid var(--rule)">${x.ttl} &#8599;</a>
      <div style="font-size:12.5px;color:var(--ink-2);margin-top:3px;line-height:1.5">${x.txt}</div></div>
    </div>`).join('')
    : `<div style="font-size:13px;color:var(--bottle-lite)">Nothing outstanding. The desk has what it asked for. What is left is judgement, and that part was never going to come from a form.</div>`;
  h+=`</div>`;

  if(lev.length) h+=`<div class="card"><div class="ch" style="margin-bottom:9px">What the numbers are actually telling you</div>`
    + lev.map(x=>`<div style="font-size:13px;color:var(--ink-2);padding:7px 0;border-top:1px solid var(--paper-2);line-height:1.55">${x}</div>`).join('') + `</div>`;

  h+=`<div class="card"><div class="ch" style="margin-bottom:9px">Before any money moves</div>
    <div style="font-size:13px;color:var(--ink-2);line-height:1.6">
      <p style="margin:0 0 8px">Answer these in your own words. If you cannot, you do not understand the counter well enough to own it yet.</p>
      <ul style="margin:0;padding-left:18px">
        <li>What does ${m[1]} actually sell, and who to?</li>
        <li>Why is it priced where it is? Someone sold at this price today. What do they know?</li>
        <li>What would have to go wrong for this to lose half its value — and how likely is that?</li>
        <li>What is your reason for holding it, written down, so you can check later whether you were right or lucky?</li>
        <li>Can you afford for this to go to zero? On the NSE, counters do get suspended.</li>
      </ul>
      <p style="margin:10px 0 0">On the last one: it is widely accepted that no single holding should be able to ruin you, and that thin counters can be far harder to sell than to buy. How that applies to your money depends on facts this page does not have.</p>
    </div></div>`;

  h+=`<div class="disc"><b>This is not advice</b>
    This page did arithmetic on figures you typed and weighted them the way you ranked them. It has no idea what you earn, what you owe, what else you hold, or what you are saving for — and those decide the answer far more than any P/E does. Nobody here is a licensed investment adviser. A high score is not permission to buy; it means the inputs you entered look strong on these particular tests. Before you act, check the figures against the audited accounts and talk to a CMA-licensed adviser or your broker.</div>`;

  $('advice').innerHTML=h;
  $('advR').textContent = v.score===null ? 'nothing entered yet' : `${cp.done}/${cp.all} measures · ${A.length} thing${A.length===1?'':'s'} outstanding`;
}
function completeness(){
  const cp=completePct();
  const m=$('compMeter');
  m.className='meter '+(cp.pc<40?'low':cp.pc<75?'mid':'');
  $('compTxt').textContent=`${cp.done} of ${cp.all} measures ready`;
  m.querySelector('i').style.width=cp.pc+'%';
}


function drawQuickStart(){ const q=$('qstart'); if(!q) return; q.style.display = Object.keys(DB.counters).some(k=>Object.keys(DB.counters[k]||{}).some(f=>!['price','asOf','vol','hi52','lo52'].includes(f)&&DB.counters[k][f]!==''&&DB.counters[k][f]!==undefined)) ? 'none' : ''; }
let trackStarted=false;
function drawAll(){ if(!trackStarted){ trackStarted=true; try{ trackInit(); }catch(e){} } try{ drawEvents(); drawQuickStart(); drawPosition(); }catch(e){} drawInstall(); drawSharesNote(); drawTornado(); drawScreen(); drawTiles(); drawPeers(); drawQuad(); drawCaliper(); drawCockpit(); drawDashHead(); drawRadar(); drawDashLiq(); drawDashHist(); drawBook(); syncDash(); drawMap(); drawHurdle(); drawHold(); drawConc(); drawLog(); drawOwnHead(); drawLiq(); drawHist(); drawCheckpoints(); drawFacts(); drawProfile(); drawYears(); drawCompare(); drawThesis(); drawDividends(); drawActs(); drawChecklist(); drawMacro(); drawSources(); drawAssume(); drawCheck(); drawVerdict(); drawAdvice(); drawEv(); completeness(); drawMeta(); drawHeads(); drawTape(); drawAiState(); if(!$('quickBox').classList.contains('hide')) drawQuick(); markDirty(); }
function drawHeads(){
  const t=CUR, r=ratios(t), v=verdict(t), b=band(v.score), cp=completePct();
  const bits=[];
  if(has(r.pe)&&r.pe>0) bits.push('P/E '+fmt(r.pe,1)+'×');
  else if(r.pe===-1) bits.push('loss-making');
  if(has(r.yld)) bits.push(fmt(r.yld,1)+'% yield');
  if(has(r.roe)) bits.push('ROE '+fmt(r.roe,0)+'%');
  const rr=$('ratR'); if(rr) rr.textContent = bits.length? bits.join(' · ') : cp.done+' of '+cp.all+' measures ready';
  const vr=$('verdR'); if(vr) vr.textContent = v.score===null? 'nothing entered yet'
    : v.spread>14 ? Math.round(v.lo)+'–'+Math.round(v.hi)+' — too little to call'
    : Math.round(v.score)+'/100 — '+b.t;
  const fr=$('fileR'); if(fr){
    const cs=Object.keys(DB.counters).filter(k=>Object.keys(DB.counters[k]).length).length;
    fr.textContent = (dirty?'unsaved · ':'')+cs+' counter'+(cs===1?'':'s')+' · local + account sync';
  }
  const ar=$('aiR'); if(ar){
    const on=$('apiKey').value.trim().length>10;
    ar.textContent = on? prov().label+' linked' : 'off — nothing above needs it';
  }
}
function drawMeta(){
  referenceStatus();
  const m=meta(CUR), c=d(CUR);
  $('metaRow').textContent = m ? `${m[0]} · ${m[1]}${c.period?' · '+c.period:''}${c.asOf?' · price as at '+c.asOf:''}` : '';
  $('curTag').textContent = m ? `Now on the desk: ${m[0]} — ${m[1]}` : '';
  $('bankBlock').classList.toggle('hide',!isBank(CUR));
  $('insBlock').classList.toggle('hide',!isIns(CUR));
  $('nonFinBlock').classList.toggle('hide',isBank(CUR)||isIns(CUR));
  $('lblRev').textContent = isBank(CUR)?'Total operating income':isIns(CUR)?'Gross written premium':'Revenue';
  $('lblRevP').textContent = isBank(CUR)?'Operating income last year':isIns(CUR)?'Premium last year':'Revenue last year';
  drawDeep();
}
/* No hunting. Most sites key their pages off the ticker, so links can just be built.
   Where they can't — the NSE publishes results as a browse list, not per-ticker URLs —
   a scoped search does the finding. Grouped by which blanks each source actually fills,
   so you can see what's still missing and go straight to where it lives. */
const FLD={o_pe:'P/E',o_pb:'P/B',o_yld:'yield',o_mcap:'market cap',o_roe:'ROE',o_de:'D/E',o_marg:'net margin',
 price:'price',shares:'shares issued',asOf:'price date',period:'period',
 eps:'EPS',bvps:'book value/share',dps:'dividend/share',epsPrev:'EPS last yr',
 rev:'revenue',revPrev:'revenue last yr',ni:'profit after tax',eq:'total equity',
 debt:'debt',ca:'current assets',cl:'current liabilities',ta:'total assets',
 npl:'bad loans',car:'capital adequacy',cti:'cost to income',nim:'interest margin',
 cr_:'combined ratio',solv:'solvency',invinc:'investment income'};

/* Each field block carries its own links and its own paste box, so the loop is
   click -> copy -> switch back -> paste, landing exactly where you left. No hunting
   up the page for a box. Links are built from the ticker where the site allows it,
   and a scoped search where it doesn't. */
function deepGroups(){
  const m=meta(CUR), tk=m[0], nm=m[1];
  const q=encodeURIComponent('"'+nm+'"'), nq=encodeURIComponent(nm);
  const bank=isBank(CUR), ins=isIns(CUR);
  const G={};
  G.bulk={f:[],
    l:[['NSE daily price list (PDF)','https://www.nse.co.ke/market-statistics/'],['NSE share prices','https://www.nse.co.ke/share-price/'],
       ['AFX — whole board','https://afx.kwayisi.org/nse/'],
       ['African Markets — whole board','https://www.african-markets.com/en/stock-markets/nse']]};
  G.short={f:['o_pe','o_pb','o_yld','o_mcap','o_roe','o_de','o_marg'],
    l:[[tk+' on MyStocks — prints P/E, P/B, yield','https://live.mystocks.co.ke/stock='+tk],
       [tk+' on African Markets','https://www.african-markets.com/en/stock-markets/nse/listed-companies/company?code='+tk],
       [tk+' on AFX','https://afx.kwayisi.org/nse/'+tk.toLowerCase()+'.html']]};
  G.quick={f:[],
    l:[['AFX — every counter, one table','https://afx.kwayisi.org/nse/'],
       ['MyStocks — sector view','https://live.mystocks.co.ke/'],
       ['African Markets — NSE board','https://www.african-markets.com/en/stock-markets/nse'],
       ['NSE daily price list (PDF)','https://www.nse.co.ke/market-statistics/'],['NSE share prices','https://www.nse.co.ke/share-price/']]};
  G.market={f:['price','shares','asOf','period'],
    hint:'Shares issued is on the counter pages, not the price list. It changes only on a split or a rights issue, so you enter it once and forget it.',
    l:[['NSE daily price list (PDF)','https://www.nse.co.ke/market-statistics/'],['NSE share prices','https://www.nse.co.ke/share-price/'],
       [tk+' on AFX','https://afx.kwayisi.org/nse/'+tk.toLowerCase()+'.html'],
       [tk+' on MyStocks','https://live.mystocks.co.ke/stock='+tk]]};
  G.pershare={f:['eps','bvps','dps','epsPrev'],
    hint:"EPS and the dividend are on the face of the results. Last year's EPS is printed right beside this year's in the same table, so don't go hunting for old announcements. Book value per share is rarely quoted anywhere — use the button below.",
    l:[[nm+' results on NSE','https://www.google.com/search?q=site:nse.co.ke+'+q+'+(results+OR+financial)'],
       ['NSE financial results index','https://www.nse.co.ke/financial-results/'],
       [nm+' on African Financials','https://africanfinancials.com/?s='+nq],
       ['NSE corporate actions','https://www.nse.co.ke/corporate-actions/']]};
  G.accounts={f:bank?['rev','revPrev','ni','eq']:ins?['rev','revPrev','ni','eq']:['rev','revPrev','ni','eq','debt','ca','cl','ta'],
    hint:bank?'Total operating income is the bank equivalent of revenue: net interest income plus fees.'
      :ins?'Gross written premium is the top line. Both years are in the same statement.'
      :'Half-year statements often skip the balance sheet. If yours does, the annual report has it, and the notes are where borrowings are itemised rather than summarised.',
    l:[[nm+' annual report','https://www.google.com/search?q='+q+'+annual+report+filetype:pdf'],
       [nm+' on African Financials','https://africanfinancials.com/?s='+nq],
       ['NSE annual reports','https://www.nse.co.ke/annual-reports/']]};
  G.bank={f:['npl','car','cti','nim'],
    hint:'The CBK supervision report carries these for every bank in one document — twelve counters in one visit rather than twelve. Banks also publish them with their own results under CBK rules.',
    l:[['CBK bank supervision reports','https://www.centralbank.go.ke/reports/bank-supervision-and-banking-sector-reports/'],
       [nm+' published accounts','https://www.google.com/search?q='+q+'+(%22capital+adequacy%22+OR+%22non-performing%22)+filetype:pdf'],
       ['Central Bank of Kenya','https://www.centralbank.go.ke/']]};
  G.ins={f:['cr_','solv','invinc'],
    hint:'The IRA publishes solvency for every licensed insurer. The combined ratio is usually only in the company\u2019s own results.',
    l:[['Insurance Regulatory Authority','https://www.ira.go.ke/'],
       [nm+' results','https://www.google.com/search?q='+q+'+(%22combined+ratio%22+OR+solvency)+filetype:pdf'],
       [nm+' on African Financials','https://africanfinancials.com/?s='+nq]]};
  G.fund={f:[],
    l:[['MyStocks — ratios by counter','https://live.mystocks.co.ke/'],
       ['African Markets — NSE listed companies','https://www.african-markets.com/en/stock-markets/nse/listed-companies'],
       ['AFX — NSE summary table','https://afx.kwayisi.org/nse/'],
       ['Business Daily markets','https://www.businessdailyafrica.com/bd/markets']]};
  G.shares={f:['shares'],
    hint:'The desk ships a built-in share count for 48 of the 71 counters so the board sizes itself from a single price paste. Published counts are exact; the rest are worked back from market cap and are approximate. The company\u2019s own annual report is the authority.',
    l:[['Mansa Markets \u2014 NSE board, share counts','https://www.mansamarkets.com/kenya'],
       [nm+' annual report','https://africanfinancials.com/?s='+nq],
       ['NSE listed companies','https://www.nse.co.ke/listed-companies/']]};
  G.hurdle={f:[],
    l:[['CBK — this week\'s T-bill rates','https://www.centralbank.go.ke/bills-bonds/treasury-bills/'],
       ['CBK weekly bulletin','https://www.centralbank.go.ke/weekly-bulletin/'],
       ['NSE — licensed brokers & their rates','https://www.nse.co.ke/member-firms/']]};
  G.facts={f:[],
    l:[['NSE announcements — warnings & notices','https://www.nse.co.ke/listed-company-announcements/'],
       [nm+' profit warning?','https://www.google.com/search?q='+q+'+%22profit+warning%22'],
       ['CMA enforcement register','https://www.cma.or.ke/'],
       [nm+' annual report — auditor opinion','https://africanfinancials.com/?s='+nq]]};
  G.evidence={f:[],
    hint:'Profit warnings and cautionary notices land on the NSE announcements page first, by law. Read there before you read the papers.',
    l:[['NSE company announcements','https://www.nse.co.ke/listed-company-announcements/'],
       [nm+' news, last 6 months','https://www.google.com/search?q='+q+'+(NSE+OR+Kenya)&tbm=nws&tbs=qdr:m6'],
       ['CMA enforcement register','https://www.cma.or.ke/'],
       ['NSE investor calendar','https://www.nse.co.ke/nse-investor-calendar/']]};
  return G;
}
function drawDeep(){
  const m=meta(CUR); if(!m) return;
  const c=d(CUR), G=deepGroups();
  const filled=k=>c[k]!==undefined&&c[k]!=='';
  Object.keys(G).forEach(key=>{
    const g=G[key];
    const lb=$('lnk-'+key);
    if(lb) lb.innerHTML=g.l.map(x=>`<a href="${x[1]}" target="_blank" rel="noopener">${x[0]} &#8599;</a>`).join('');
    const hb=$('hint-'+key); if(hb&&g.hint) hb.textContent=g.hint;
    const fb=$('ff-'+key);
    if(fb) fb.innerHTML=g.f.map(k=>`<span class="fchip ${filled(k)?'on':''}">${filled(k)?'&#10003;':'&#9675;'} ${FLD[k]}</span>`).join('');
    const pb=$('fp-'+key);
    if(pb&&g.f.length){
      const done=g.f.filter(filled).length;
      pb.textContent=`${done}/${g.f.length}`;
      pb.className='fillpill '+(done===g.f.length?'done':done?'part':'');
    } else if(pb) pb.textContent='';
  });
  // book value per share is almost never published; it is just equity over shares
  const br=$('bvpsRow');
  if(br){
    const eq=n(c.eq), sh=sharesOf(CUR), ap=sharesApprox(CUR);
    br.innerHTML = (has(eq)&&has(sh)&&sh>0&&!filled('bvps'))
      ? `<button class="ghost" onclick="deriveBvps()">Work out book value/share for me &mdash; ${fmt(eq/sh,2)}</button>
         <span style="font-size:12px;color:${ap?'var(--ochre-lite)':'var(--ink-3)'}">equity &divide; ${ap?`<b>an approximate</b> share count (${fmt(sh,1)}m, worked back from market cap). Book value drives P/B and the valuation score, so type the real figure from the accounts before you lean on this.`:'shares issued'}</span>`
      : '';
  }
}
function deriveBvps(){
  const c=d(CUR), eq=n(c.eq), sh=sharesOf(CUR);
  if(!has(eq)||!has(sh)||sh<=0) return toast('Fill total equity and shares issued first');
  c.bvps=Math.round(eq/sh*10000)/10000;
  fillForm(); drawAll(); toast('Book value/share worked out from equity ÷ shares');
}/* say where the number came from, every time it is used */
function drawSharesNote(){
  const box=$('sharesNote'); if(!box) return;
  const src=sharesSrc(CUR), v=sharesOf(CUR);
  if(src==='yours'){ box.innerHTML=`<span style="color:var(--bottle-lite)">&#10003; your own figure</span>`; return; }
  if(!src){ box.innerHTML=`<span style="color:var(--ink-3)">No built-in count for ${esc(CUR)} — ETFs, preference shares and suspended counters are not covered. Type it in and everything below starts working.</span>`; return; }
  box.innerHTML = src==='p'
    ? `<span style="color:var(--ink-3)">Using a built-in count of <b style="color:var(--ink-2)">${fmt(v,v<100?2:0)}m</b>, published ${SHARES_ASOF}. Type your own to override it.</span>`
    : `<span style="color:var(--ochre-lite)">Using an <b>approximate</b> count of ${fmt(v,v<100?2:0)}m, worked back from market cap &divide; price (${SHARES_ASOF}). Right for sizing the board, but it can be 10&ndash;15% out on thinly traded counters, so type the real figure before trusting book value or P/B.</span>`;
}
function drawTape(){
  const withData=allCounters().map(c=>({t:c[0],r:ratios(c[0]),s:coreScore(c[0])})).filter(x=>has(x.r.mcap)||x.s!==null);
  const src = withData.length?withData:allCounters().slice(0,26).map(c=>({t:c[0],r:{},s:null}));
  const cells = src.map(x=>{
    const p=d(x.t).price;
    return `<b>${x.t}</b> ${has(n(p))?fmt(n(p),2):'—'} <span>${x.s!==null?'· score '+Math.round(x.s):secTag(x.t)}</span>`;
  });
  $('tape').innerHTML = (cells.join('  ·  ')+'  ·  ').repeat(2);
}

/* ============ EVIDENCE ============ */
function setRate(v){ rateVal=v; [...$('evRate').children].forEach(b=>b.classList.toggle('sel',+b.dataset.v===v)); }
function pickImgs(fs){ [...fs].forEach(f=>{ const rd=new FileReader(); rd.onload=e=>{pending.push(e.target.result);drawPending();}; rd.readAsDataURL(f); }); }
function drawPending(){ $('evPrev').innerHTML = pending.map((s,i)=>`<div style="position:relative"><img src="${s}" style="height:62px;border:1px solid var(--rule);border-radius:2px"><button onclick="pending.splice(${i},1);drawPending()" style="position:absolute;top:-6px;right:-6px;width:19px;height:19px;padding:0;border-radius:50%;font-size:11px;line-height:1">×</button></div>`).join(''); }
const drop=$('drop');
['dragover','dragenter'].forEach(e=>drop.addEventListener(e,ev=>{ev.preventDefault();drop.classList.add('over')}));
['dragleave','drop'].forEach(e=>drop.addEventListener(e,ev=>{ev.preventDefault();drop.classList.remove('over')}));
drop.addEventListener('drop',ev=>{ if(ev.dataTransfer.files.length) pickImgs(ev.dataTransfer.files); });
document.addEventListener('paste',ev=>{
  const its=[...(ev.clipboardData?.items||[])].filter(i=>i.type.startsWith('image/'));
  const el=document.activeElement;
  const typing = el && (el.tagName==='TEXTAREA' || el.tagName==='INPUT' || el.isContentEditable);
  if(its.length && !typing){ its.forEach(i=>pickImgs([i.getAsFile()])); toast('Image pasted into the evidence file'); }
});
function addEv(){
  const txt=$('evText').value.trim();
  if(!txt && !pending.length) return toast('Add some text or a picture first');
  (DB.evidence[CUR] ||= []).unshift({
    kind:$('evKind').value, src:$('evSrc').value.trim(), text:txt,
    imgs:[...pending], rate:rateVal, when:new Date().toISOString().slice(0,10)
  });
  $('evText').value=''; $('evSrc').value=''; pending=[]; setRate(0); drawPending();
  toast('Filed'); drawAll();
}
function delEv(i){ DB.evidence[CUR].splice(i,1); drawAll(); }
function reEv(i,v){ DB.evidence[CUR][i].rate=v; drawAll(); }
function drawEv(){
  const list=DB.evidence[CUR]||[];
  $('evR').textContent = list.length? `${list.length} item${list.length>1?'s':''} on ${CUR}` : `nothing on ${CUR} yet`;
  $('evList').innerHTML = list.length? list.map((e,i)=>`
    <div class="ev">
      <div class="ev-top">
        <span class="tag">${e.kind}</span>
        ${e.src?`<span style="font-size:12px;color:var(--ink-3)">${esc(e.src)}</span>`:''}
        <div class="rate" style="margin-left:8px">
          ${[-2,-1,0,1,2].map(v=>`<button data-v="${v}" class="${e.rate===v?'sel':''}" onclick="reEv(${i},${v})">${v>0?'+'.repeat(v):v<0?'−'.repeat(-v):'0'}</button>`).join('')}
        </div>
        <span class="ev-date">${e.when}</span>
        <button class="danger" style="padding:3px 8px" onclick="delEv(${i})">Remove</button>
      </div>
      ${e.text?`<div class="ev-body">${esc(e.text)}</div>`:''}
      ${e.imgs.map(s=>`<img src="${s}" alt="filed evidence">`).join('')}
    </div>`).join('')
    : `<div class="card" style="text-align:center;color:var(--ink-3);font-size:13px">Nothing filed on ${CUR}. Until you add something, the 10% you gave qualitative evidence counts for nothing and the other three carry the score.</div>`;
}
function esc(s){ return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

