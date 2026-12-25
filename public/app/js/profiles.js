/* ============ UNIT CONVERTER ============
   Annual reports print KES '000, KES millions or KES billions, and the desk stores millions.
   Typing 38,600,000 into a millions box is a thousand-fold error that looks like a real number.
   This takes the figure as printed, says what it comes to, and writes it into the box you pick. */
function convFields(){ return [
  ['rev','Revenue','m'],['revPrev','Revenue last year','m'],['ni','Profit after tax','m'],['eq','Total equity','m'],
  ['debt','Debt','m'],['ca','Current assets','m'],['cl','Current liabilities','m'],['ta','Total assets','m'],
  ['invinc','Investment income','m'],['shares','Shares issued','s'],['o_mcap','Market cap','b']]; }
function convFill(){
  const sel=$('cvTo'); if(!sel||sel.options.length) return;
  sel.innerHTML=convFields().map(f=>`<option value="${f[0]}">${f[1]} (${f[2]==='b'?'KES billions':f[2]==='s'?'millions of shares':'KES millions'})</option>`).join('');
}
function convParse(t){
  t=String(t||'').trim(); if(!t) return null;
  let neg=false;
  if(/^\(.*\)$/.test(t)){ neg=true; t=t.slice(1,-1).trim(); }
  const m=t.match(/^(-|−|–)?\s*(?:kes|ksh|kshs|shs?)?\.?\s*(-|−)?\s*([0-9][0-9,\s]*(?:\.[0-9]+)?|\.[0-9]+)\s*(bn|billion|b|mn|million|m|k|thousand|['’]000)?\s*$/i);
  if(!m) return {bad:true};
  const num=parseFloat(m[3].replace(/[,\s]/g,''));
  if(!isFinite(num)) return {bad:true};
  const sfx=(m[4]||'').toLowerCase();
  const unit=!sfx?null:/^(bn|billion|b)$/.test(sfx)?'b':/^(mn|million|m)$/.test(sfx)?'m':'k';
  return {num:(neg||m[1]||m[2])?-num:num, unit};
}
function convNum(x){ return Number(x).toLocaleString('en-US',{maximumFractionDigits:6}); }
function convCalc(){
  const p=convParse($('cvIn').value);
  if(!p) return {empty:true};
  if(p.bad) return {bad:true};
  const F={k:1e3,m:1e6,b:1e9,o:1}, names={k:"thousands",m:"millions",b:"billions",o:"plain shillings"};
  const from=p.unit||$('cvUnit').value, key=$('cvTo').value;
  const f=convFields().find(x=>x[0]===key)||convFields()[0];
  const to=f[2]==='b'?'b':'m', toName=f[2]==='b'?'KES billions':f[2]==='s'?'millions of shares':'KES millions';
  const val=Math.round((p.num*F[from]/F[to])*1e6)/1e6;
  const warn=[];
  if(p.unit && p.unit!==$('cvUnit').value) warn.push(`Read as ${names[from]} because of the "${(($('cvIn').value.match(/(bn|billion|mn|million|thousand|[bmk]|['’]000)\s*\)?\s*$/i)||[])[1]||'')}" you typed, not the menu.`);
  if(val!==0 && to==='m' && f[2]!=='s' && Math.abs(val)<1) warn.push('That is under KES 1 million. If the report is in billions or thousands, change the menu.');
  if(val!==0 && to==='m' && Math.abs(val)>5e7) warn.push('That is larger than any company on the board. Plain shillings entered as millions?');
  const cur=d(CUR)[key];
  if(has(cur) && Number(cur)!==0 && val!==0){
    const r=Math.abs(val/Number(cur));
    if(r>=50||r<=0.02) warn.push(`The box holds ${convNum(cur)} now. This is about ${r>=1?convNum(Math.round(r))+' times bigger':convNum(Math.round(1/r))+' times smaller'}. If that surprises you, check the unit.`);
  }
  return {ok:true,val,key,label:f[1],toName,from,fromName:names[from],typed:p.num,warn};
}
function convDraw(){
  const o=$('cvOut'); if(!o) return;
  const r=convCalc();
  $('cvGo').disabled=!r.ok;
  o.className='convout';
  if(r.empty){ o.textContent='Type a figure to see it converted.'; return; }
  if(r.bad){ o.className='convout bad'; o.textContent='That does not read as a number. Use digits, with commas if you like, for example 38,600,000 or 38.6bn.'; return; }
  o.className='convout'+(r.warn.length?' warn':'');
  o.innerHTML=`${esc(convNum(r.typed))} ${esc(r.fromName)} comes to <b class="big">${esc(convNum(r.val))}</b> ${esc(r.toName)}, for <b>${esc(r.label)}</b>.`+r.warn.map(w=>`<span class="w">${esc(w)}</span>`).join('');
}
function convApply(){
  const r=convCalc();
  if(!r.ok) return toast('Type a figure first');
  pushUndo('a converted figure');
  d(CUR)[r.key]=r.val;
  if(DB.ai&&DB.ai[CUR]) delete DB.ai[CUR][r.key];
  fillForm(); drawAll();
  toast(r.label+' set to '+convNum(r.val));
  const el=document.querySelector('.fin[data-k="'+r.key+'"]');
  if(el){ el.classList.remove('cvflash'); void el.offsetWidth; el.classList.add('cvflash'); }
  $('cvIn').value=''; convDraw();
}
function convClear(){ $('cvIn').value=''; convDraw(); $('cvIn').focus(); }
convFill(); convDraw();
document.querySelectorAll('.fin').forEach(el=>el.addEventListener('focus',()=>{
  const k=el.dataset.k; if(convFields().some(f=>f[0]===k)){ $('cvTo').value=k; convDraw(); }
}));

/* ============ COMPANY PROFILE ============
   People and events, not numbers: who runs it, who owns it, who sits on the board, what was
   announced lately. Same rule as the figures: whatever the AI supplies is held as unchecked
   (DB.prof[t].u) until a person confirms it, and typing over a field takes ownership of it.
   Everything is cleaned on the way in AND escaped on the way out, because this text comes from
   a web search or from a file somebody else made. The cleaners are function declarations on
   purpose: hydrate() can run before this part of the script has finished. */
function profSpec(){ return {
  str:[['biz','what it does',400],['ceo','CEO',90],['cfo','finance director',90],['chair','chairman',90],['sec','company secretary',90],['auditor','auditor',90],['yearEnd','year-end',40],['hq','head office',120],['web','website',120]],
  lists:[['dirs','directors'],['holders','major shareholders'],['news','news'],['risks','risks']] }; }
function pPlain(x){ return x!==null && typeof x==='object' && !Array.isArray(x); }
function pTxt(v,max){ return String(v==null?'':v).replace(/<[^>]*>/g,'').replace(/[\u0000-\u001f<>`]/g,' ').replace(/\s+/g,' ').trim().slice(0,max); }
function pUrl(v){ v=String(v==null?'':v).trim(); return /^https?:\/\/[^\s<>"'`]{4,280}$/i.test(v)?v:''; }
function pDate(v){ v=String(v==null?'':v).trim(); return /^\d{4}-\d{2}(-\d{2})?$/.test(v)?v:''; }
function pEx(x){ return /EXAMPLE|example\.com/i.test(x); }
function cleanProfOne(o){
  const out={u:{}}; if(!pPlain(o)) return out;
  const sp=profSpec();
  sp.str.forEach(x=>{ const t=pTxt(o[x[0]],x[2]); if(t&&!pEx(t)) out[x[0]]=t; });
  const arr=(v,max)=>Array.isArray(v)?v.slice(0,max):[];
  out.dirs=arr(o.dirs,25).map(x=>pPlain(x)?{n:pTxt(x.n,90),r:pTxt(x.r,80)}:{n:pTxt(x,90),r:''}).filter(x=>x.n&&!pEx(x.n+x.r));
  out.holders=arr(o.holders,15).map(x=>{ if(!pPlain(x)) return null; const p=parseFloat(x.p); return {n:pTxt(x.n,100),p:(isFinite(p)&&p>=0&&p<=100)?Math.round(p*100)/100:null}; }).filter(x=>x&&x.n&&!pEx(x.n));
  out.news=arr(o.news,12).map(x=>pPlain(x)?{d:pDate(x.d),h:pTxt(x.h,200),u:pUrl(x.u)}:null).filter(x=>x&&x.h&&!pEx(x.h+x.u));
  out.risks=arr(o.risks,8).map(x=>pTxt(x,200)).filter(x=>x&&!pEx(x));
  out.asOf=pDate(o.asOf);
  out.src=arr(o.src,10).map(pUrl).filter(Boolean);
  out.note=pTxt(o.note,400);
  if(pPlain(o.u)){
    const ok=sp.str.map(x=>x[0]).concat(sp.lists.map(x=>x[0]));
    ok.forEach(k=>{ const v=out[k]; if((o.u[k]===1||o.u[k]===true) && v && (!Array.isArray(v)||v.length)) out.u[k]=1; });
  }
  return out;
}
function profHas(p){ return !!p && (profSpec().str.some(x=>p[x[0]]) || profSpec().lists.some(x=>p[x[0]]&&p[x[0]].length)); }
function cleanProf(all){
  const out={}; if(!pPlain(all)) return out;
  Object.keys(all).slice(0,400).forEach(t=>{
    const k=String(t).toUpperCase().replace(/[^A-Z0-9.\-]/g,'').slice(0,14); if(!k) return;
    const p=cleanProfOne(all[t]); if(profHas(p)) out[k]=p;
  });
  return out;
}
function profGet(t){ return (DB.prof&&DB.prof[t])||null; }
function profW(t){ if(!DB.prof) DB.prof={}; if(!DB.prof[t]) DB.prof[t]={u:{}}; if(!DB.prof[t].u) DB.prof[t].u={}; return DB.prof[t]; }
function profUCount(t){ const p=profGet(t); return p&&p.u?Object.keys(p.u).length:0; }
function profFilled(p){ if(!p) return 0; const sp=profSpec(); return sp.str.filter(x=>p[x[0]]).length+sp.lists.filter(x=>p[x[0]]&&p[x[0]].length).length; }
function profLabel(k){ const sp=profSpec(); const a=sp.str.concat(sp.lists).find(x=>x[0]===k); return a?a[1]:k; }
function parseProfList(k,txt){
  const lines=String(txt||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if(k==='dirs') return lines.slice(0,25).map(l=>{ const a=l.split(/\s+[—–\-]\s+/); return {n:pTxt(a[0],90),r:pTxt(a.slice(1).join(' - '),80)}; }).filter(x=>x.n);
  if(k==='holders') return lines.slice(0,15).map(l=>{ const m=l.match(/^(.*?)\s*[—–\-|:]\s*([0-9]+(?:\.[0-9]+)?)\s*%?\s*$/); return m?{n:pTxt(m[1],100),p:Math.min(100,parseFloat(m[2]))}:{n:pTxt(l,100),p:null}; }).filter(x=>x.n);
  if(k==='news') return lines.slice(0,12).map(l=>{ let d='',h='',u=''; l.split('|').map(x=>x.trim()).forEach(x=>{ if(!d&&pDate(x)) d=pDate(x); else if(!u&&pUrl(x)) u=pUrl(x); else if(!h) h=pTxt(x,200); }); return {d,h,u}; }).filter(x=>x.h);
  return lines.slice(0,8).map(l=>pTxt(l,200)).filter(Boolean);
}
function fmtProfList(k,a){
  if(!Array.isArray(a)) return '';
  if(k==='dirs') return a.map(x=>x.n+(x.r?' - '+x.r:'')).join('\n');
  if(k==='holders') return a.map(x=>x.n+(x.p!=null?' - '+x.p+'%':'')).join('\n');
  if(k==='news') return a.map(x=>[x.d,x.h,x.u].filter(Boolean).join(' | ')).join('\n');
  return a.join('\n');
}
function profInput(el){
  const k=el.dataset.p, v=el.value, sp=profSpec(), p=profW(CUR);
  const st=sp.str.find(x=>x[0]===k);
  p[k]=st?pTxt(v,st[2]):parseProfList(k,v);
  if(p.u[k]){ delete p.u[k]; el.classList.remove('aival'); }
  if(!profHas(p)) delete DB.prof[CUR];
  markDirty(); drawProfileBits();
}
document.querySelectorAll('.pin').forEach(el=>el.addEventListener('input',()=>profInput(el)));
function drawProfile(){
  const box=$('c-prof'); if(!box) return;
  const p=profGet(CUR)||{u:{}}, sp=profSpec();
  box.querySelectorAll('.pin').forEach(el=>{
    const k=el.dataset.p;
    if(document.activeElement!==el) el.value = sp.str.some(x=>x[0]===k) ? (p[k]||'') : fmtProfList(k,p[k]);
    el.classList.toggle('aival', !!(p.u&&p.u[k]));
  });
  drawProfileBits();
}
function drawProfileBits(){
  const box=$('c-prof'); if(!box) return;
  const p=profGet(CUR)||{u:{}}, m=meta(CUR), nU=profUCount(CUR), fl=profFilled(p);
  const pill=$('fp-prof');
  pill.textContent = nU ? nU+' unchecked' : fl ? fl+' of 13 filled' : '';
  pill.className = 'fillpill '+(nU?'part':fl?'done':'');
  const P=prov(), on=$('apiKey').value.trim().length>10;
  $('profStat').textContent = !on ? 'Link an account in section 10 first'
    : !P.search ? P.label+' cannot search, switch to Gemini or Claude'
    : nU ? nU+' entr'+(nU===1?'y':'ies')+' waiting to be checked' : 'Ready. '+P.label+' will search';
  const nw=(p.news||[]);
  $('profNews').innerHTML = nw.map(x=>`<li><span class="d">${esc(x.d||'no date')}</span><span>${x.u?`<a href="${esc(x.u)}" target="_blank" rel="noopener noreferrer">${esc(x.h)} &#8599;</a>`:esc(x.h)}</span></li>`).join('');
  const nm=m?m[1]:CUR, q=encodeURIComponent;
  $('lnk-prof').innerHTML =
    `<a href="https://www.google.com/search?q=${q('"'+nm+'" board of directors CEO chairman')}" target="_blank" rel="noopener">${esc(nm)} leadership &#8599;</a>`+
    `<a href="https://www.google.com/search?q=${q('"'+nm+'" Kenya news')}" target="_blank" rel="noopener">${esc(nm)} latest news &#8599;</a>`+
    `<a href="https://www.google.com/search?q=${q('"'+nm+'" annual report filetype:pdf')}" target="_blank" rel="noopener">Annual report (directors, shareholders) &#8599;</a>`+
    `<a href="https://www.nse.co.ke/listed-company-announcements/" target="_blank" rel="noopener">NSE announcements &#8599;</a>`;
  const src=(p.src||[]).map(u=>`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u.replace(/^https?:\/\/(www\.)?/,'').slice(0,46))} &#8599;</a>`).join(' ');
  drawProfRead();
  $('profMeta').innerHTML = (p.asOf?`Information as at ${esc(p.asOf)}. `:'')+(p.note?`The AI's note: ${esc(p.note)} `:'')+(src?`<br>Sources it gave: ${src}`:'');
}
function profVerify(){
  const nU=profUCount(CUR);
  if(!nU) return toast('Nothing is waiting to be checked');
  if(!confirm(`Mark all ${nU} AI-supplied profile entries for ${CUR} as checked?\n\nOnly do this once you have opened the sources and confirmed the names and the dates.`)) return;
  pushUndo('marking the profile checked');
  profW(CUR).u={}; drawProfile(); markDirty(); toast('Marked as checked');
}
function profClearAi(){
  const p=profGet(CUR), ks=p&&p.u?Object.keys(p.u):[];
  if(!ks.length) return toast('No AI entries to clear');
  pushUndo("the AI's profile entries");
  const w=profW(CUR), lists=profSpec().lists.map(x=>x[0]);
  ks.forEach(k=>{ if(lists.includes(k)) w[k]=[]; else delete w[k]; });
  w.u={}; w.asOf=''; w.src=[]; w.note='';
  if(!profHas(w)) delete DB.prof[CUR];
  drawProfile(); markDirty(); toast('AI entries removed');
}
function profJson(x){
  let t=String(x||''); if(t.includes('```')) t=stripFence(t);
  const a=t.indexOf('{'); if(a<0) return null;
  const tryP=str=>{ try{ return JSON.parse(str); }catch(e){ try{ return JSON.parse(str.replace(/,\s*([}\]])/g,'$1')); }catch(e2){ return undefined; } } };
  const b=t.lastIndexOf('}');
  if(b>a){ const g=tryP(t.slice(a,b+1)); if(g!==undefined) return g; }
  // cut off mid-reply: close the string, then every bracket still open
  const body=t.slice(a), st=[]; let inS=false, bs=false;
  for(const ch of body){
    if(inS){ if(bs) bs=false; else if(ch==='\\') bs=true; else if(ch==='"') inS=false; }
    else if(ch==='"') inS=true;
    else if(ch==='{'||ch==='[') st.push(ch);
    else if(ch==='}'||ch===']') st.pop();
  }
  let fix=body+(inS?'"':''); fix=fix.replace(/,\s*$/,'').replace(/,?\s*"[^"]*"\s*:\s*$/,'');
  fix+=st.reverse().map(c=>c==='{'?'}':']').join('');
  const g=tryP(fix); return g===undefined?null:g;
}
async function aiProfile(){
  const key=$('apiKey').value.trim(), out=$('profOut');
  if(key.length<10){ toast('Link an AI account in section 10 first'); return openSection('s-ai',true); }
  const P=prov(), model=$('aiModel').value.trim()||P.model;
  out.classList.remove('hide');
  if(!P.search){
    out.innerHTML='<b style="color:var(--brick)">'+esc(P.label)+' cannot search from here.</b><div style="margin-top:6px;color:var(--ink-2)">Without a search it would name people from memory, and memory is where stale boards come from. Switch to Gemini or Claude in section 10, or fill this by hand from the links above.</div>';
    return;
  }
  const b=parseFloat($('budget').value)||0;
  if(b&&spent>=b) return toast('Token budget used up. Raise it in section 10.');
  const m=meta(CUR);
  const prompt=`Find current, sourced company information for ${m[1]} (ticker ${m[0]}), listed on the Nairobi Securities Exchange, Kenya, sector ${m[2]}.
Search the web. Prefer, in order: the company's own website (investor relations, board of directors, annual report), NSE announcements (nse.co.ke), the Capital Markets Authority, then reputable Kenyan financial media (Business Daily, The Star, Nation, Capital FM, The Standard) and African Financials.

Return ONLY a JSON object. No prose, no markdown fences, nothing else. Here is the shape, shown with EXAMPLE values you must replace:
{"biz":"EXAMPLE one or two plain sentences on what the company does and how it earns",
 "ceo":"EXAMPLE full name","cfo":null,"chair":null,"sec":null,"auditor":null,"yearEnd":"31 December","hq":null,"web":null,
 "dirs":[{"n":"EXAMPLE full name","r":"Chairman"}],
 "holders":[{"n":"EXAMPLE holder","p":12.5}],
 "news":[{"d":"2026-01-31","h":"EXAMPLE headline","u":"https://example.com/story"}],
 "risks":["EXAMPLE risk"],
 "asOf":"2026-01-31","sources":["https://..."],"unsure":["ceo"],"notes":""}
Replace every EXAMPLE with real findings, or use null or an empty list when you could not confirm it. Keep every key exactly as shown.

What each field means:
  biz: what the business does, neutral and factual, no marketing language.
  ceo, cfo, chair, sec: the CURRENT holders of those posts, full name only. auditor: the audit firm. yearEnd: financial year-end date. hq: town or city of the head office. web: the company website.
  dirs: every current board member you can confirm, each with his or her role (Chairman, Chief Executive, Executive Director, Independent Non-Executive Director, Non-Executive Director). Up to 20.
  holders: shareholders of 5% or more from the latest annual report or shareholder list, with p as a percentage number. Up to 10.
  news: up to 6 items from the last 12 months, newest first. Results, dividends, profit warnings, board or CEO changes, rights issues, acquisitions, regulatory actions, court cases. Each needs d (the article's date, YYYY-MM-DD), h (a short neutral headline in your own words) and u (the real address of a page you opened).
  risks: up to 5 risks that the company's own filings or credible reporting disclose, such as litigation, regulatory action, debt covenants or customer concentration. Short and factual.
  asOf: the date of the newest source you relied on for the people. sources: every page you used.

Rules, because a wrong name attached to a company is worse than a blank:
- NEVER guess, infer or fill from memory. If you cannot find a name in a source, use null. There is no reward for filling every field.
- WRONG COMPANY: tickers and names collide across markets and groups. Only report people and events you have confirmed belong to the Nairobi-listed entity ${m[1]}, not a parent, a subsidiary or a namesake.
- DATES: people change jobs. If the newest board information you can find is more than 12 months old, say so in "notes". Today is ${new Date().toISOString().slice(0,10)}.
- NEWS: report what happened, not what anyone expects. No buy or sell opinions, no price targets, no forecasts, and no stock-tip articles. Every item needs a page you opened.
- CONFLICT: if two sources disagree about a name, use null and say so in "notes".
- List in "unsure" the keys you are less than confident about.`;
  $('profBtn').disabled=true;
  out.innerHTML='<span style="color:var(--ink-3)">'+esc(P.label)+' is searching…</span>';
  const note=t=>{ out.innerHTML='<span style="color:var(--ochre-lite)">'+esc(t)+'</span>'; };
  try{
    const body=P.researchBody(model,prompt);
    if(body.max_tokens) body.max_tokens=4500;
    if(body.generationConfig) body.generationConfig.maxOutputTokens=4500;
    const j=await callAPI(P,model,key,body,note);
    const raw=P.text(j); spent+=P.used(j)||0; searches+=(P.searches?P.searches(j):0); drawTokens();
    const o=profJson(raw);
    if(!pPlain(o)) throw new Error('The reply was not usable JSON. Raw start: '+String(raw).slice(0,140));
    const inc=cleanProfOne(Object.assign({},o,{u:null,src:o.sources,note:o.notes}));
    if(!profHas(inc)) throw new Error('It found nothing it could confirm. That is a fair answer for a small or thinly covered company. Fill this by hand from the links above.');
    pushUndo('the AI company profile');
    const w=profW(CUR), got=[], kept=[], keys=profSpec().str.map(x=>x[0]).concat(profSpec().lists.map(x=>x[0]));
    keys.forEach(k=>{
      const v=inc[k]; if(!v||(Array.isArray(v)&&!v.length)) return;
      const cur=w[k], has_=cur&&(!Array.isArray(cur)||cur.length);
      if(has_ && !w.u[k]){ kept.push(k); return; }    // what you typed outranks an AI guess
      w[k]=v; w.u[k]=1; got.push(k);
    });
    if(inc.asOf) w.asOf=inc.asOf;
    w.src=(inc.src||[]).concat(w.src||[]).filter((u,i,a)=>a.indexOf(u)===i).slice(0,10);
    if(inc.note) w.note=inc.note;
    drawProfile(); markDirty();
    const unsure=(Array.isArray(o.unsure)?o.unsure:[]).map(String).filter(k=>got.includes(k));
    out.innerHTML=
      `<b style="color:var(--bottle-lite)">${got.length} item${got.length===1?'':'s'} filled, none of them checked yet</b>
       <div style="margin-top:6px;color:var(--ink-2)">${got.map(k=>esc(profLabel(k))).join(', ')||'nothing new'}</div>
       ${kept.length?`<div style="margin-top:8px;color:var(--ink-3)">Left alone because you had already typed them: ${kept.map(k=>esc(profLabel(k))).join(', ')}.</div>`:''}
       ${unsure.length?`<div style="margin-top:8px;color:var(--brick)"><b>It flagged these as shaky:</b> ${unsure.map(k=>esc(profLabel(k))).join(', ')}. Check those first.</div>`:''}
       ${inc.note?`<div style="margin-top:8px;color:var(--ink-3)">Its note: ${esc(inc.note)}</div>`:''}
       ${inc.src.length?'':'<div style="margin-top:9px;color:var(--brick)">It gave no sources. Treat every name here as unproven.</div>'}`;
    toast(got.length+' profile items filled by AI, all unchecked');
  }catch(err){
    const why=explain429(err.info);
    out.innerHTML='<b style="color:var(--brick)">'+esc(String(err.message).slice(0,300))+'</b>'
      +(why?'<div style="margin-top:8px;color:var(--ink-2)">'+why+'</div>':'')
      +'<div style="margin-top:8px;color:var(--ink-3)">Nothing was changed. You can fill the profile by hand from the links above.</div>';
  }
  $('profBtn').disabled=false; drawProfileBits();
}

