/* ============ SOURCE LOG ============ */
function cleanSrcs(all){
  const out={}; if(!all||typeof all!=='object'||Array.isArray(all)) return out;
  Object.keys(all).slice(0,400).forEach(t=>{
    const k=String(t).toUpperCase().replace(/[^A-Z0-9.\-]/g,'').slice(0,14); if(!k||!Array.isArray(all[t])) return;
    const list=all[t].slice(0,60).map(e=>{
      if(!e||typeof e!=='object') return null;
      const fs=(Array.isArray(e.fs)?e.fs:[]).slice(0,30).map(x=>String(x)).filter(x=>/^[A-Za-z0-9_*]{1,16}$/.test(x));
      const u=pUrl(e.u), n=pTxt(e.n,120), d=/^\d{4}-\d{2}-\d{2}$/.test(String(e.d||''))?String(e.d):'';
      if(!fs.length||!(u||n)) return null;
      return {fs,u,n,d,by:e.by==='ai'?'ai':'you'};
    }).filter(Boolean);
    if(list.length) out[k]=list;
  });
  return out;
}
function srcLabel(k){ if(k==='*') return 'all figures'; if(k==='yrs') return 'the financial record'; if(k==='prof') return 'the company profile'; return FLD[k]||((typeof AIFIELDS!=='undefined'&&AIFIELDS[k])?AIFIELDS[k].split(',')[0]:k); }
function srcCover(t){
  const keys=Object.keys(aiFields(t)).filter(k=>k!=='asOf'&&k!=='period'&&has(d(t)[k]));
  const E=(DB.srcs&&DB.srcs[t])||[];
  const cov=(k,by)=>E.some(e=>(!by||e.by===by)&&(e.fs.includes(k)||e.fs.includes('*')));
  const you=keys.filter(k=>cov(k,'you')), aiOnly=keys.filter(k=>!cov(k,'you')&&cov(k,'ai')), none=keys.filter(k=>!cov(k));
  return {total:keys.length,you:you.length,aiOnly:aiOnly.length,none};
}
function srcAdd(){
  const f=$('srF').value, u=String($('srU').value||'').trim(), nn=pTxt($('srN').value,120);
  if(u&&!pUrl(u)) return toast('The link must start with http:// or https://');
  if(!u&&!nn) return toast('Add a link or say what the source is');
  if(!DB.srcs) DB.srcs={}; const w=DB.srcs[CUR]||(DB.srcs[CUR]=[]);
  w.unshift({fs:[f],u:pUrl(u),n:nn,d:thToday(),by:'you'}); DB.srcs[CUR]=w.slice(0,60);
  $('srU').value=''; $('srN').value=''; drawSources(); markDirty(); toast('Source recorded');
}
function srcDel(i){ const w=(DB.srcs&&DB.srcs[CUR])||[]; pushUndo('removing a source'); w.splice(i,1); if(!w.length) delete DB.srcs[CUR]; drawSources(); markDirty(); }
function srcRecordAI(t,got,urls){
  const fs=(got||[]).filter(k=>k!=='asOf'&&k!=='period'); if(!fs.length) return;
  const list=(Array.isArray(urls)?urls:[]).map(pUrl).filter(Boolean).slice(0,6);
  if(!DB.srcs) DB.srcs={}; const w=DB.srcs[t]||(DB.srcs[t]=[]);
  (list.length?list:['']).forEach(u=>w.unshift({fs:fs.slice(0,30),u,n:u?'Named by the AI search':'AI search that named no source',d:thToday(),by:'ai'}));
  DB.srcs[t]=w.slice(0,60); drawSources(); markDirty();
}
function drawSources(){
  const box=$('c-src'); if(!box) return;
  const sel=$('srF'), keep=sel.value;
  const opts=[['*','All the figures on this counter'],['yrs','The financial record'],['prof','The company profile']].concat(Object.keys(aiFields(CUR)).filter(k=>k!=='asOf'&&k!=='period').map(k=>[k,srcLabel(k)]));
  sel.innerHTML=opts.map(o=>`<option value="${esc(o[0])}">${esc(o[1])}</option>`).join(''); if(opts.some(o=>o[0]===keep)) sel.value=keep;
  const c=srcCover(CUR), E=(DB.srcs&&DB.srcs[CUR])||[];
  $('srcCover').innerHTML = !c.total ? '<p class="cp">Enter some figures first, then record where they came from.</p>'
    : `<p class="cp" style="margin:0 0 4px"><b>${c.you} of ${c.total}</b> figures have a source you recorded${c.aiOnly?`, and ${c.aiOnly} only have a source the AI named`:''}. ${c.none.length?`${c.none.length} have none.`:'Every figure has a source.'}</p>`+
      (c.none.length?`<div class="chips">${c.none.slice(0,16).map(k=>`<button class="ghost" style="padding:2px 8px;font-size:11.5px" onclick="$('srF').value='${esc(k)}';$('srN').focus()">${esc(srcLabel(k))}</button>`).join('')}${c.none.length>16?`<span class="cp">and ${c.none.length-16} more</span>`:''}</div>`:'');
  $('srcList').innerHTML=E.map((e,i)=>`<div class="srcrow"><span class="mono">${esc(e.d||'')}</span><span class="pill ${e.by==='ai'?'y':'g'}">${e.by==='ai'?'AI':'You'}</span><span>${e.fs.includes('*')?'All figures':esc(e.fs.slice(0,6).map(srcLabel).join(', '))+(e.fs.length>6?' and '+(e.fs.length-6)+' more':'')}</span><span>${e.u?`<a href="${esc(e.u)}" target="_blank" rel="noopener noreferrer" style="color:var(--bottle-lite)">${esc(e.n||e.u.replace(/^https?:\/\/(www\.)?/,'').slice(0,48))} &#8599;</a>`:esc(e.n)}</span><button class="ghost x" onclick="srcDel(${i})">Remove</button></div>`).join('');
  const p=$('fp-src'); p.textContent=c.total?(c.you+c.aiOnly)+' of '+c.total:''; p.className='fillpill '+(c.total&&c.none.length===0&&c.aiOnly===0?'done':c.total&&c.you+c.aiOnly>0?'part':'');
}

/* ============ OWNERSHIP AND GOVERNANCE READ ============
   Facts read off the profile you (or the AI, unchecked) entered. These are prompts to look closer,
   never a verdict, and every one says what it was worked out from. */
function profInsights(t){
  const p=profGet(t), f=[]; if(!p) return f;
  const hs=(p.holders||[]).filter(x=>x.p!==null).slice().sort((a,b)=>b.p-a.p);
  if(hs.length){
    const top=hs[0], sum=hs.reduce((a,x)=>a+x.p,0);
    if(top.p>=50) f.push({c:'y',tag:'Control',txt:`${top.n} holds ${fmt(top.p,1)}%, which is enough to carry any ordinary vote on its own. Other shareholders have little say in who runs the company.`});
    else if(top.p>=25) f.push({c:'y',tag:'Blocking stake',txt:`${top.n} holds ${fmt(top.p,1)}%. A special resolution needs 75% of the votes, so a holder with more than a quarter can block one.`});
    if(sum<=100) f.push({c:sum>=70?'y':'g',tag:'Free float',txt:`The holders listed add up to ${fmt(sum,1)}%, which leaves about ${fmt(100-sum,1)}% with smaller shareholders. That is the part most likely to trade. It is only as right as your list is complete.`});
    if(hs.some(x=>/government|treasury|national social security|nssf|state corporation|public service/i.test(x.n))) f.push({c:'y',tag:'State owner',txt:'A government body or state fund is a major owner. Policy and politics can affect dividends, pricing and appointments.'});
  }
  const ds=p.dirs||[];
  if(ds.length>=3 && !ds.some(x=>/independent/i.test(x.r))) f.push({c:'y',tag:'Independence',txt:`${ds.length} directors are listed and none is described as independent. Check the roles in the annual report.`});
  if(ds.length&&ds.length<5) f.push({c:'y',tag:'Small board',txt:`Only ${ds.length} director${ds.length===1?'':'s'} listed. Either the list is incomplete or the board is small.`});
  if(p.ceo&&p.chair&&p.ceo.toLowerCase()===p.chair.toLowerCase()) f.push({c:'r',tag:'One person',txt:'The chairman and the chief executive are the same person, so no one on the board is placed to challenge the executive.'});
  const nu=profUCount(t); if(f.length&&nu) f.push({c:'y',tag:'Unchecked',txt:'Some of what these points rest on came from the AI and has not been checked.'});
  return f;
}
function drawProfRead(){
  const el=$('profRead'); if(!el) return;
  const f=profInsights(CUR);
  el.innerHTML=f.length?`<div class="ch" style="margin:14px 0 2px">What the profile suggests looking at</div><ul class="yrflags">${f.map(x=>`<li><span class="pill ${x.c}">${esc(x.tag)}</span><span>${esc(x.txt)}</span></li>`).join('')}</ul>`:'';
}

/* ============ ONE-PAGE SUMMARY ============ */
function printOnePage(){
  const t=CUR, m=meta(t), v=verdict(t), b=band(v.score), r=ratios(t), c=d(t), L=liquidity(t), E=expectedReturn(t);
  const p=profGet(t), th=(DB.thesis||{})[t]||null, Y=yrCalc(t);
  const nUnch=aiCount(t)+profUCount(t)+yrUCount(t);
  const wide=v.score!==null&&v.spread>14;
  const sc=v.score===null?'No score yet':(wide?Math.round(v.lo)+'–'+Math.round(v.hi)+' (too little to call)':Math.round(v.score)+' / 100 – '+b.t);
  const F=(v,dp,suf)=>has(v)?fmt(v,dp)+(suf||''):'\u2014';
  const rowsR=[['Price, KES',F(n(c.price),2)],['Market cap, KES bn',F(r.mcap,1)],['P/E',r.pe===-1?'loss':F(r.pe,2,'\u00d7')],['P/B',F(r.pb,2,'\u00d7')],['Dividend yield',F(r.yld,1,'%')],['Payout',F(r.pay,0,'%')],['Return on equity',F(r.roe,1,'%')],['Profit margin',F(r.marg,1,'%')],['Revenue growth',F(r.rg,1,'%')],['Debt to equity',F(r.de,2,'\u00d7')]];
  if(isBank(t)) rowsR.push(['Bad loans (NPL)',F(r.npl,1,'%')],['Capital adequacy',F(r.car,1,'%')],['Cost to income',F(r.cti,1,'%')]);
  if(isIns(t)) rowsR.push(['Combined ratio',F(r.combined,1,'%')],['Solvency',F(r.solv,0,'%')]);
  const tbl=rowsR.map(a=>`<tr><td>${esc(a[0])}</td><td>${esc(a[1])}</td></tr>`).join('');
  let yr='';
  if(Y&&Y.list.length){
    yr=`<h2>Five-year record</h2><table><tr><th>Year</th><th>Revenue (KES m)</th><th>Profit (KES m)</th><th>EPS</th><th>Dividend</th><th>Payout</th></tr>`+
      Y.list.map(x=>`<tr><td>${x.y===null?'':x.y}</td><td>${x.rev===null?'—':esc(fmt(x.rev,0))}</td><td>${x.ni===null?'—':esc(fmt(x.ni,0))}</td><td>${x.eps===null?'—':esc(fmt(x.eps,2))}</td><td>${x.dps===null?'—':esc(fmt(x.dps,2))}</td><td>${x.pay===null?'—':esc(fmt(x.pay,0))+'%'}</td></tr>`).join('')+'</table>'+
      (Y.flags.length?'<ul>'+Y.flags.slice(0,6).map(f=>`<li>${esc(f.txt)}</li>`).join('')+'</ul>':'');
  }
  let pr='';
  if(p&&profHas(p)){
    const who=[['Chief executive',p.ceo],['Chairman',p.chair],['Finance director',p.cfo],['Auditor',p.auditor],['Year-end',p.yearEnd],['Head office',p.hq]].filter(a=>a[1]);
    pr=`<h2>The company</h2>${p.biz?`<p>${esc(p.biz)}</p>`:''}`+(who.length?`<p>${who.map(a=>`<b>${esc(a[0])}:</b> ${esc(a[1])}`).join(' &nbsp;&middot;&nbsp; ')}</p>`:'')+
      ((p.holders||[]).length?`<p><b>Major shareholders:</b> ${p.holders.map(h=>esc(h.n)+(h.p!==null?' '+esc(fmt(h.p,1))+'%':'')).join('; ')}</p>`:'')+
      ((p.dirs||[]).length?`<p><b>Board:</b> ${p.dirs.map(h=>esc(h.n)+(h.r?' ('+esc(h.r)+')':'')).join('; ')}</p>`:'')+
      ((p.news||[]).length?`<p><b>Recent news:</b></p><ul>${p.news.slice(0,5).map(x=>`<li>${x.d?esc(x.d)+' – ':''}${esc(x.h)}</li>`).join('')}</ul>`:'')+
      ((p.risks||[]).length?`<p><b>Disclosed risks:</b></p><ul>${p.risks.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'')+(p.asOf?`<p style="color:#555">Profile information as at ${esc(p.asOf)}.</p>`:'');
  }
  let tn='';
  if(th&&(th.why||th.sell||th.buy!==null||th.rev)){
    const nl=x=>esc(x).replace(/\n/g,'<br>');
    tn=`<h2>My thesis</h2>${th.why?`<p><b>Why I would own it:</b><br>${nl(th.why)}</p>`:''}${th.sell?`<p><b>What would make me sell:</b><br>${nl(th.sell)}</p>`:''}`+
      (th.buy!==null?`<p><b>I would buy below:</b> KES ${esc(fmt(th.buy,2))}</p>`:'')+(th.rev?`<p><b>Review on:</b> ${esc(th.rev)}</p>`:'');
  }
  const liq=L&&L.band?({thin:'thin: selling may be hard',light:'light',ok:'tradeable',deep:'deep'})[L.band]:'not known';
  const er=E?`${fmt(E.er,1)}% a year, against ${fmt(rf(),1)}% on a 364-day Treasury bill`:'not enough entered';
  const yc=yrCalc(t), ac=(DB.acts&&DB.acts[t])?DB.acts[t].list:[], ml=macroLines(t), mm=DB.macro||cleanMacro({}), cp=chkProgress(t), cg=changesSince(t), scv=srcCover(t);
  const divP=(yc&&yc.dn)?`<h2>Dividend record</h2><p>A dividend was paid in ${yc.paid} of the ${yc.dn} years entered${yc.g.dps!==null?'; it has grown '+esc(pctTxt(yc.g.dps))+' a year':''}.</p>${yc.flags.filter(f=>f.tag==='Cut'||f.tag==='Skipped'||f.tag==='Uncovered').length?'<ul>'+yc.flags.filter(f=>f.tag==='Cut'||f.tag==='Skipped'||f.tag==='Uncovered').slice(0,4).map(f=>'<li>'+esc(f.txt)+'</li>').join('')+'</ul>':''}`:'';
  const actP=ac.length?`<h2>Corporate actions</h2><ul>${ac.slice(0,5).map(x=>'<li>'+esc(x.d)+': '+esc(actDesc(x,t))+'</li>').join('')}</ul>`:'';
  const hasM=['cbr','tb91','infl','usd'].some(k=>mm[k]!==null);
  const macP=hasM?`<h2>Rates and the shilling</h2><p>${esc(ml.facts.charAt(0).toUpperCase()+ml.facts.slice(1))}${mm.asOf?' (as at '+esc(mm.asOf)+')':''}.</p><p>${esc(ml.text)}</p>`:'';
  const chkP=cp.done?`<h2>Research checklist</h2><p>${cp.done} of ${cp.total} steps done.${cp.left.length?' Still to do: '+esc(cp.left.slice(0,6).map(x=>x.tx.replace(/:.*$/,'')).join('; '))+(cp.left.length>6?' and '+(cp.left.length-6)+' more':'')+'.':''}</p>`:'';
  const chgP=(cg&&!cg.old&&cg.list.length)?`<h2>Changed since the last review (${esc(((DB.thesis||{})[t]||{saw:{}}).saw.d)})</h2><ul>${cg.list.slice(0,8).map(x=>'<li>'+esc(x.txt)+'</li>').join('')}</ul>`:'';
  const urls=[]; ((DB.srcs&&DB.srcs[t])||[]).forEach(e=>{ if(e.u) urls.push(e.u); }); ((p&&p.src)||[]).forEach(u=>urls.push(u)); ((yrGet(t)&&yrGet(t).src)||[]).forEach(u=>urls.push(u));
  const uq=urls.filter((u,i,a)=>a.indexOf(u)===i).slice(0,8);
  const srcP=(scv.total||uq.length)?`<h2>Sources</h2><p>${scv.total?scv.you+' of '+scv.total+' figures have a source recorded by the person who printed this'+(scv.aiOnly?'; '+scv.aiOnly+' more only have one named by an AI search':'')+'.':''}</p>${uq.length?'<ul>'+uq.map(u=>'<li>'+esc(u.replace(/^https?:\/\/(www\.)?/,'').slice(0,80))+'</li>').join('')+'</ul>':''}`:'';
  let op=document.getElementById('onepage'); if(!op){ op=document.createElement('div'); op.id='onepage'; document.body.appendChild(op); }
  op.innerHTML=`<h1>${esc(m?m[1]:t)} (${esc(t)})</h1><p class="sub">${esc(sectorOf(t))} &middot; Nairobi Securities Exchange &middot; printed ${esc(thToday())} from The Counter Desk</p>
    ${nUnch?`<div class="warn">${nUnch} figure${nUnch===1?'':'s'} on this page came from an AI and ${nUnch===1?'has':'have'} not been checked. Confirm against the sources before relying on ${nUnch===1?'it':'them'}.</div>`:''}
    <div class="two"><div><div class="big">${esc(sc)}</div><p>Can you sell it: ${esc(liq)}</p><p>Expected return: ${esc(er)}</p></div><div><table>${tbl}</table></div></div>
    ${yr}${divP}${actP}${pr}${macP}${tn}${chgP}${chkP}${srcP}
    <div class="foot">Research notes, not financial advice. The score is arithmetic on the figures entered by the person who printed this page and is only as good as those figures. The Counter Desk is independent and is not affiliated with the Nairobi Securities Exchange or any listed company.</div>`;
  document.body.classList.add('opp');
  const done=()=>{ document.body.classList.remove('opp'); window.removeEventListener('afterprint',done); };
  window.addEventListener('afterprint',done);
  setTimeout(()=>{ try{ window.print(); }catch(e){ done(); } },60);
}

