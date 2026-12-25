/* ============ THESIS AND REVIEW ============
   Your own words, per counter. Plain text only, cleaned on the way in (and escaped on the way out).
   "Mark as reviewed" freezes today's price, score and ratios, so next time you can see what moved. */
function thToday(){ const x=new Date(); return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'); }
function cleanThesisOne(o){
  const out={why:'',sell:'',buy:null,rev:'',saw:null};
  if(!o||typeof o!=='object'||Array.isArray(o)) return out;
  const tx=(v,m)=>String(v==null?'':v).replace(/<[^>]*>/g,'').replace(/\r/g,'').replace(/[\u0000-\u0009\u000b-\u001f<>`]/g,' ').trim().slice(0,m);
  out.why=tx(o.why,600); out.sell=tx(o.sell,600);
  const b=yNum(o.buy); out.buy=(b!==null&&b>0)?b:null;
  out.rev=/^\d{4}-\d{2}-\d{2}$/.test(String(o.rev||''))?String(o.rev):'';
  const w=o.saw;
  if(w&&typeof w==='object'&&!Array.isArray(w)&&/^\d{4}-\d{2}-\d{2}$/.test(String(w.d||''))){
    out.saw={d:String(w.d)}; ['price','score','pe','pb','yld','roe'].forEach(k=>{ out.saw[k]=yNum(w[k]); }); out.saw.p=cleanSig(w.p);
  }
  return out;
}
function thHas(t){ return !!t&&(t.why||t.sell||t.buy!==null||t.rev||t.saw); }
function cleanThesis(all){
  const out={}; if(!all||typeof all!=='object'||Array.isArray(all)) return out;
  Object.keys(all).slice(0,400).forEach(t=>{
    const k=String(t).toUpperCase().replace(/[^A-Z0-9.\-]/g,'').slice(0,14); if(!k) return;
    const c=cleanThesisOne(all[t]); if(thHas(c)) out[k]=c;
  });
  return out;
}
function thW(t){ if(!DB.thesis) DB.thesis={}; if(!DB.thesis[t]) DB.thesis[t]=cleanThesisOne({}); return DB.thesis[t]; }
document.querySelectorAll('.tin').forEach(el=>el.addEventListener('input',()=>{
  const k=el.dataset.t, w=thW(CUR), v=el.value;
  if(k==='buy'){ const b=yNum(v); w.buy=(b!==null&&b>0)?b:null; }
  else if(k==='rev') w.rev=/^\d{4}-\d{2}-\d{2}$/.test(v)?v:'';
  else w[k]=String(v).replace(/<[^>]*>/g,'').replace(/[<>`]/g,' ').slice(0,600);
  if(!thHas(w)) delete DB.thesis[CUR];
  markDirty(); drawThesisBits();
}));
function thSnap(t){
  const r=ratios(t), v=verdict(t);
  return {d:thToday(),price:n(d(t).price),score:v.score===null?null:Math.round(v.score),pe:has(r.pe)&&r.pe!==-1?r.pe:null,pb:has(r.pb)?r.pb:null,yld:has(r.yld)?r.yld:null,roe:has(r.roe)?r.roe:null,p:profSig(t)};
}
function thMark(){
  const w=thW(CUR); pushUndo('marking this counter reviewed');
  w.saw=thSnap(CUR); drawThesis(); markDirty();
  toast('Reviewed today. Next time you will see what has moved.');
}
function drawThesis(){
  const box=$('c-thesis'); if(!box) return;
  const w=(DB.thesis&&DB.thesis[CUR])||null;
  box.querySelectorAll('.tin').forEach(el=>{
    if(document.activeElement===el) return;
    const k=el.dataset.t; el.value = w ? (w[k]===null||w[k]===undefined?'':w[k]) : '';
  });
  drawThesisBits();
}
function drawThesisBits(){
  const out=$('thRead'); if(!out) return;
  const w=(DB.thesis&&DB.thesis[CUR])||null, today=thToday(), pill=$('fp-thesis');
  const due=w&&w.rev&&w.rev<=today;
  const chg=changesSince(CUR), nc=(chg&&!chg.old)?chg.list.length:0;
  pill.textContent = due?'review due':nc?nc+' changed':(w&&(w.why||w.sell)?'written':''); pill.className='fillpill '+((due||nc)?'part':(w&&(w.why||w.sell)?'done':''));
  let h='';
  const price=n(d(CUR).price);
  if(w&&w.buy!==null&&has(price)){
    const gap=(price-w.buy)/w.buy*100;
    h+=`<p class="cp" style="margin:8px 0 0">${gap<=0?`<span class="pill g">At or below your level</span> The price, ${esc(fmt(price,2))}, is ${esc(fmt(-gap,1))}% under the ${esc(fmt(w.buy,2))} you said you would buy below.`:`<span class="pill y">Above your level</span> The price, ${esc(fmt(price,2))}, is ${esc(fmt(gap,1))}% over the ${esc(fmt(w.buy,2))} you said you would buy below.`}</p>`;
  }
  if(chg){
    if(chg.old) h+='<p class="cp" style="margin:10px 0 0">Your last review did not keep the profile, so changes cannot be listed yet. Press <b>Mark as reviewed today</b> again to start tracking them.</p>';
    else if(chg.list.length) h+=`<div class="ch" style="margin:12px 0 2px">What changed since you last looked (${esc(w.saw.d)})</div><ul class="yrflags">${chg.list.slice(0,12).map(x=>`<li><span class="pill ${x.c}">${esc(x.tag)}</span><span>${esc(x.txt)}</span></li>`).join('')}</ul>${chg.list.length>12?`<p class="cp" style="margin:4px 0 0">and ${chg.list.length-12} more.</p>`:''}`;
    else h+=`<p class="cp" style="margin:10px 0 0"><span class="pill g">No change</span> Nothing in the profile, the dividend or the share count has changed since ${esc(w.saw.d)}.</p>`;
  }
  if(w&&w.saw){
    const now=thSnap(CUR), s0=w.saw, ch=(a,b,dp,suf,hi)=>{ if(a===null||b===null) return ['n/a','n/a','']; const df=b-a; return [fmt(a,dp)+suf,fmt(b,dp)+suf,(Math.abs(df)<Math.pow(10,-dp)/2?'':((df>0)===hi?'up':'dn'))+'|'+(df>0?'+':'')+fmt(df,dp)+suf]; };
    const rows=[['Price','price',2,'',true],['Desk score','score',0,'',true],['P/E','pe',2,'×',false],['P/B','pb',2,'×',false],['Yield','yld',1,'%',true],['ROE','roe',1,'%',true]];
    h+=`<div class="ch" style="margin:12px 0 2px">Since you last reviewed, on ${esc(s0.d)}</div><div class="thread"><span class="h">Measure</span><span class="h v">Then</span><span class="h v">Now</span><span class="h v">Change</span>`+
      rows.map(r=>{ const c=ch(s0[r[1]],now[r[1]],r[2],r[3],r[4]), p=c[2].split('|'); return `<span>${r[0]}</span><span class="v">${esc(c[0])}</span><span class="v">${esc(c[1])}</span><span class="v ${p[0]||''}">${esc(p[1]||'')}</span>`; }).join('')+'</div>'+
      '<p class="cp" style="margin:4px 0 0">Green means the change is in the direction usually read as better, red the other way. It says what moved, not whether to act.</p>';
  } else if(w&&(w.why||w.sell)) h+='<p class="cp" style="margin:8px 0 0">Press <b>Mark as reviewed today</b> when you have read this through. It keeps today&rsquo;s figures so you can see what changed next time.</p>';
  const ev=(DB.events||[]).map(e=>({e,k:daysTo(e.date)})).filter(x=>x.e.tk===CUR&&x.k>=0).sort((a,b)=>a.k-b.k).slice(0,4);
  h+=ev.length?`<div class="ch" style="margin:12px 0 2px">Coming up for ${esc(CUR)}</div><ul class="thlist">${ev.map(x=>`<li><b class="mono">${esc(x.e.date)}</b> &middot; ${esc(x.e.type)} &middot; ${esc(whenWords(x.k))}${x.e.note?' &middot; '+esc(x.e.note):''}</li>`).join('')}</ul>`
    :`<p class="cp" style="margin:12px 0 0">No dates added for ${esc(CUR)} yet. <a href="#s-dates" style="color:var(--bottle-lite)" onclick="openSection('s-dates',true);return false">Add results dates and book closures</a>.</p>`;
  const others=Object.keys(DB.thesis||{}).filter(k=>k!==CUR).map(k=>({k,c:changesSince(k)})).filter(x=>x.c&&!x.c.old&&x.c.list.length);
  if(others.length) h+=`<div class="ch" style="margin:12px 0 4px">Other counters with changes since you last looked</div><div class="chips">${others.slice(0,8).map(x=>`<button class="ghost" style="padding:3px 9px" onclick="jump('${esc(x.k)}')">${esc(x.k)} (${x.c.list.length})</button>`).join('')}</div>`;
  out.innerHTML=h;
}

/* ============ WHAT CHANGED SINCE I LAST LOOKED ============ */
function cleanSig(o){
  if(!o||typeof o!=='object'||Array.isArray(o)) return null;
  const arr=(v,m)=>Array.isArray(v)?v.slice(0,m):[];
  const dp=(o.dps&&typeof o.dps==='object')?{y:yYear(o.dps.y),v:yNum(o.dps.v)}:null;
  return {ceo:pTxt(o.ceo,90),chair:pTxt(o.chair,90),cfo:pTxt(o.cfo,90),auditor:pTxt(o.auditor,90),
    holders:arr(o.holders,15).map(h=>(h&&typeof h==='object')?{n:pTxt(h.n,100),p:yNum(h.p)}:null).filter(h=>h&&h.n),
    dirs:arr(o.dirs,25).map(x=>pTxt(x,90)).filter(Boolean), news:arr(o.news,12).map(x=>pTxt(x,200)).filter(Boolean),
    risks:arr(o.risks,8).map(x=>pTxt(x,200)).filter(Boolean), dps:(dp&&dp.v!==null)?dp:null, acts:arr(o.acts,12).map(x=>pTxt(x,40)).filter(Boolean)};
}
function profSig(t){
  const p=profGet(t)||{}, y=yrGet(t);
  const r=y?y.rows.filter(x=>x.dps!==null&&x.y!==null).sort((a,b)=>b.y-a.y)[0]:null;
  return {ceo:p.ceo||'',chair:p.chair||'',cfo:p.cfo||'',auditor:p.auditor||'',
    holders:(p.holders||[]).map(h=>({n:h.n,p:h.p})), dirs:(p.dirs||[]).map(x=>x.n),
    news:(p.news||[]).map(x=>x.u||x.h), risks:(p.risks||[]).slice(),
    dps:r?{y:r.y,v:r.dps}:null,
    acts:(DB.acts&&DB.acts[t])?DB.acts[t].list.map(a=>a.type+'|'+a.d):[]};
}
function changesSince(t){
  const th=DB.thesis&&DB.thesis[t]; if(!th||!th.saw) return null;
  const o=th.saw.p; if(!o) return {old:true,list:[]};
  const now=profSig(t), L=[], nm=x=>String(x).toLowerCase().trim();
  [['ceo','Chief executive'],['chair','Chairman'],['cfo','Finance director'],['auditor','Auditor']].forEach(([k,lab])=>{
    if(o[k]&&now[k]&&nm(o[k])!==nm(now[k])) L.push({c:'r',tag:'Changed',txt:`${lab} changed from ${o[k]} to ${now[k]}.`});
    else if(o[k]&&!now[k]) L.push({c:'y',tag:'Removed',txt:`${lab} (${o[k]}) is no longer in the profile. Check whether the entry was cleared or the person left.`});
  });
  const od=new Set(o.dirs.map(nm)), nd=new Set(now.dirs.map(nm));
  if(o.dirs.length){
    now.dirs.filter(x=>!od.has(nm(x))).forEach(x=>L.push({c:'y',tag:'Board',txt:`${x} is new on the board.`}));
    o.dirs.filter(x=>!nd.has(nm(x))).forEach(x=>L.push({c:'y',tag:'Board',txt:`${x} is no longer listed on the board.`}));
  }
  const oh={}, nh={}; o.holders.forEach(h=>{ oh[nm(h.n)]=h; }); now.holders.forEach(h=>{ nh[nm(h.n)]=h; });
  if(o.holders.length){
    now.holders.forEach(h=>{ const b=oh[nm(h.n)];
      if(!b) L.push({c:'y',tag:'Shareholder',txt:`${h.n} is a new major shareholder${h.p!==null?' with '+fmt(h.p,1)+'%':''}.`});
      else if(h.p!==null&&b.p!==null&&Math.abs(h.p-b.p)>=1) L.push({c:'y',tag:'Shareholder',txt:`${h.n}'s stake moved from ${fmt(b.p,1)}% to ${fmt(h.p,1)}%.`}); });
    o.holders.forEach(h=>{ if(!nh[nm(h.n)]) L.push({c:'y',tag:'Shareholder',txt:`${h.n} is no longer listed as a major shareholder.`}); });
  }
  const pr=profGet(t), on=new Set(o.news.map(nm)); let nn=0;
  ((pr&&pr.news)||[]).forEach(x=>{ if(!on.has(nm(x.u||x.h)) && nn<5){ nn++; L.push({c:'y',tag:'News',txt:(x.d?x.d+': ':'')+x.h}); } });
  const orr=new Set(o.risks.map(nm)); ((pr&&pr.risks)||[]).forEach(x=>{ if(!orr.has(nm(x))) L.push({c:'y',tag:'Risk',txt:'New risk noted: '+x}); });
  if(o.dps&&now.dps&&(o.dps.y!==now.dps.y||Math.abs(o.dps.v-now.dps.v)>Math.abs(o.dps.v)*0.005))
    L.push({c:now.dps.v<o.dps.v?'r':'g',tag:'Dividend',txt:`Latest dividend on record is ${fmt(now.dps.v,2)}${now.dps.y?' for '+now.dps.y:''}, against ${fmt(o.dps.v,2)}${o.dps.y?' for '+o.dps.y:''} when you last reviewed.`});
  const oa=new Set(o.acts);
  now.acts.filter(x=>!oa.has(x)).forEach(x=>{ const z=x.split('|'); L.push({c:'y',tag:'Share count',txt:`${actTypes()[z[0]]||'A corporate action'} on ${z[1]} was recorded. Per-share figures and prices from before it are not like for like.`}); });
  return {old:false,list:L};
}

/* ============ RESEARCH CHECKLIST ============ */
function chkKind(t){ const sc=sectorOf(t); return isBank(t)?'bank':isIns(t)?'ins':sc==='REITs'?'reit':sc==='Exchange Traded Funds'?'etf':'op'; }
function chkSteps(t){
  const S=[], kind=chkKind(t), add=(g,id,tx,why,o)=>S.push(Object.assign({g,id,tx,why},o||{}));
  const A='For every counter';
  add(A,'ar','Read the latest annual report: the chairman\'s statement and the chief executive\'s review','It is where management says what happened and what comes next. Read what they stress and what they leave out.',{q:'{n} annual report filetype:pdf'});
  add(A,'aud','Check the auditor\'s opinion: clean, qualified, or a going-concern warning','A qualified opinion or going-concern doubt outweighs every ratio on this page.',{q:'{n} auditor\'s report opinion going concern'});
  add(A,'half','Read the latest half-year results and set them against the same half last year','The annual figures are old by the time you read them. The half-year tells you the direction since.',{q:'{n} half year results'});
  add(A,'ann','Read the NSE announcements for the last 12 months: profit warnings, cautionary notices, suspensions','The company has to tell the market about these, so they are the cleanest early warning there is.',{nse:1});
  add(A,'board','Check changes to the board and senior management in the last 12 months','A new chief executive or finance director can change direction, and a sudden exit is a warning.',{j:'c-prof',q:'{n} CEO OR chairman OR director appointed OR resigns'});
  add(A,'aud2','Check whether the auditor has changed, and why','Auditors rarely walk away from fees for no reason.',{j:'c-prof'});
  add(A,'div','Check the dividend history: was it paid, covered by profit, and ever cut','A dividend that earnings do not cover is a payout from reserves.',{j:'c-div'});
  add(A,'trend','Look at five years of revenue, profit and margins, not just the latest year','One good year is a fact. Five is a trend.',{j:'c-yrs'});
  add(A,'own','Check who owns it: the largest holders, the free float, any state ownership','A holder with control decides what happens to everyone else\'s shares.',{j:'c-prof'});
  add(A,'act','Check for bonus, rights or split issues so old prices and EPS are not compared wrongly','A change in the share count makes earlier per-share figures look better or worse than they were.',{j:'c-acts'});
  add(A,'rel','Read the notes on related-party transactions and contingent liabilities','This is where dealings with insiders and unresolved claims are disclosed.',{q:'{n} related party transactions contingent liabilities'});
  add(A,'sell','Check whether you could sell: daily volume against the size you would hold','A good score does not help if there is nobody to sell to.',{j:'c-liq'});
  add(A,'peer','Compare it with two or three companies in the same sector','A P/E means little until you know what the sector trades on.',{j:'c-cmp'});
  add(A,'src','Record where each figure came from','So you, and anyone you show this to, can check it.',{j:'c-src'});
  add(A,'thesis','Write your reasons for owning it and what would make you sell','A rule written beforehand is far easier to keep than one made up under pressure.',{j:'c-thesis'});
  if(kind==='bank'){
    const B='For a bank';
    add(B,'b_npl','Check the bad-loan ratio over several years, and how much of it is covered by provisions','Rising bad loans are the first sign that lending has gone wrong.',{q:'{n} non-performing loans ratio coverage'});
    add(B,'b_car','Check capital adequacy against the central bank minimums, with the room to spare','A thin buffer limits dividends and can force a rights issue.',{q:'{n} capital adequacy ratio CBK minimum'});
    add(B,'b_cti','Check the cost-to-income trend','A bank spending more of each shilling earned is losing efficiency.',{});
    add(B,'b_gov','Check how much of its balance sheet is in government securities, and what that means if rates move','Many Kenyan banks earn a large share of their income from government paper.',{j:'c-macro'});
    add(B,'b_conc','Check large-loan and insider-lending concentration in the notes','A few big borrowers, or loans to insiders, can sink a bank quickly.',{});
    add(B,'b_cbk','Check for central bank penalties, directives or restrictions','These are published and are rarely trivial.',{q:'{n} CBK penalty OR directive OR sanction'});
  } else if(kind==='ins'){
    const I='For an insurer';
    add(I,'i_comb','Check the combined ratio over several years: is it making money on insurance itself?','Over 100% means it loses money on claims and costs and relies on investment income.',{});
    add(I,'i_solv','Check the solvency margin against the insurance regulator\'s requirement','Below the requirement, the regulator can restrict the business.',{q:'{n} solvency margin IRA'});
    add(I,'i_res','Check claims reserving and any comment from the auditor or actuary','Under-reserving flatters profit now and hurts later.',{});
    add(I,'i_rein','Check how much it relies on reinsurers, and who they are',' A reinsurer that cannot pay leaves the insurer to carry the claim.',{});
    add(I,'i_inv','Check the investment mix: bills and bonds, equities, property, unlisted holdings','Illiquid or overvalued assets can hide losses.',{j:'c-macro'});
  } else if(kind==='reit'){
    const R='For a property trust';
    add(R,'r_nav','Compare the price with net asset value per unit','A large discount may be a bargain or a warning. Find out why.',{});
    add(R,'r_dist','Check whether distributions are covered by rental income','A distribution paid from borrowing or from sales of property cannot continue.',{});
    add(R,'r_ltv','Check borrowings against property value, and when the loans fall due','Debt that has to be refinanced at higher rates squeezes distributions.',{j:'c-macro'});
    add(R,'r_occ','Check occupancy, rent collection and the length of leases','Empty buildings and late rent show up in income before they show up in the price.',{});
    add(R,'r_mgr','Check the manager\'s fees and the valuations','Fees paid on asset value reward growth in assets, not in returns to holders.',{});
  } else if(kind==='etf'){
    const E='For a fund';
    add(E,'e_track','Check what it tracks and how closely it has followed it','A fund that drifts from its benchmark is not delivering what it says.',{});
    add(E,'e_fee','Check the fees and the spread when you buy and sell','Costs come out of your return every year.',{});
    add(E,'e_liq','Check how often it trades','A fund you cannot sell at a fair price is a trap.',{j:'c-liq'});
  } else {
    const O='For an operating company';
    add(O,'o_debt','Check borrowings: how much, when they fall due, and any covenants','Debt that falls due in a bad year is how good businesses get into trouble.',{});
    add(O,'o_cash','Check that cash from operations follows profit','Profit that never turns into cash is a reason to ask questions.',{});
    add(O,'o_conc','Check dependence on a few customers, products or suppliers','Losing one of them can change the whole picture.',{});
    add(O,'o_fx','Check how much of its cost or revenue is in dollars, and what that means for the shilling','A weak shilling helps exporters and hurts importers.',{j:'c-macro'});
    add(O,'o_reg','Check for regulatory, tax or court risk in the notes','These can arrive as a single large bill.',{});
  }
  return S;
}
function chkKindLabel(k){ return ({bank:'for a bank',ins:'for an insurer',reit:'for a property trust',etf:'for a fund',op:'for an operating company'})[k]; }
function goCard(id){
  const el=$(id); if(!el) return;
  const sec=el.closest('section'); if(sec) openSection(sec.id,false);
  if(el.classList.contains('folded')) el.classList.remove('folded');
  setTimeout(()=>el.scrollIntoView({behavior:'smooth',block:'start'}),250);
}
function cleanChk(all){
  const out={}; if(!all||typeof all!=='object'||Array.isArray(all)) return out;
  Object.keys(all).slice(0,400).forEach(t=>{
    const k=String(t).toUpperCase().replace(/[^A-Z0-9.\-]/g,'').slice(0,14); if(!k) return;
    const m=all[t]; if(!m||typeof m!=='object'||Array.isArray(m)) return;
    const o={}; Object.keys(m).slice(0,60).forEach(id=>{ if(/^[a-z0-9_]{1,24}$/.test(id)&&/^\d{4}-\d{2}-\d{2}$/.test(String(m[id]||''))) o[id]=String(m[id]); });
    if(Object.keys(o).length) out[k]=o;
  });
  return out;
}
function chkToggle(id,on){
  if(!/^[a-z0-9_]{1,24}$/.test(id)) return;
  if(!DB.chk) DB.chk={}; const m=DB.chk[CUR]||(DB.chk[CUR]={});
  if(on) m[id]=thToday(); else delete m[id];
  if(!Object.keys(m).length) delete DB.chk[CUR];
  drawChecklist(); markDirty();
}
function chkReset(){
  if(!(DB.chk&&DB.chk[CUR])) return toast('Nothing ticked yet');
  if(!confirm('Clear every tick on the checklist for '+CUR+'?')) return;
  pushUndo('clearing the checklist'); delete DB.chk[CUR]; drawChecklist(); markDirty();
}
function chkProgress(t){
  const st=chkSteps(t), done=(DB.chk&&DB.chk[t])||{};
  return {total:st.length,done:st.filter(x=>done[x.id]).length,left:st.filter(x=>!done[x.id])};
}
function drawChecklist(){
  const box=$('chkList'); if(!box) return;
  const st=chkSteps(CUR), done=(DB.chk&&DB.chk[CUR])||{}, nm=(meta(CUR)||[CUR,CUR])[1], q=encodeURIComponent;
  $('chkKind').textContent=chkKindLabel(chkKind(CUR));
  let g='', h='', k=0;
  st.forEach(x=>{
    if(x.g!==g){ g=x.g; h+=`<div class="chkg">${esc(g)}</div>`; }
    const d=done[x.id]; if(d) k++;
    const L=[];
    if(x.j) L.push(`<button type="button" onclick="goCard('${x.j}')">Open it here</button>`);
    if(x.q) L.push(`<a href="https://www.google.com/search?q=${q(x.q.replace('{n}','"'+nm+'"'))}" target="_blank" rel="noopener">Search for it</a>`);
    if(x.nse) L.push('<a href="https://www.nse.co.ke/listed-company-announcements/" target="_blank" rel="noopener">NSE announcements</a>');
    h+=`<div class="chkrow ${d?'done':''}"><input type="checkbox" ${d?'checked':''} onchange="chkToggle('${x.id}',this.checked)" aria-label="${esc(x.tx)}"><div class="b"><b>${esc(x.tx)}</b><span class="w">${esc(x.why)}</span>${L.length?`<div class="l">${L.join('')}</div>`:''}</div><span class="dt">${d?esc(d):''}</span></div>`;
  });
  box.innerHTML=h;
  const p=$('fp-chk'); p.textContent=k+' of '+st.length; p.className='fillpill '+(k===st.length?'done':k?'part':'');
}

