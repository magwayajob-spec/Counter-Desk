/* ============ DATES TO WATCH ============ */
const EVT_TYPES=['Results due','Dividend / book closure','AGM','IPO / offer closes','GDR allotment or listing','Rights issue','Other'];
function cleanEvents(a){
  if(!Array.isArray(a)) return [];
  const txt=(v,n)=>String(v==null?'':v).replace(/[<>"'`\u0000-\u001f]/g,'').trim().slice(0,n);
  return a.filter(x=>x&&typeof x==='object'&&/^\d{4}-\d{2}-\d{2}$/.test(String(x.date))&&!isNaN(new Date(x.date+'T00:00:00')))
    .slice(0,300)
    .map(x=>({date:String(x.date), tk:String(x.tk==null?'':x.tk).toUpperCase().replace(/[^A-Z0-9.\-]/g,'').slice(0,14),
              type:EVT_TYPES.includes(x.type)?x.type:'Other', note:txt(x.note,120)}));
}
function daysTo(ds){
  const a=new Date(ds+'T00:00:00'), b=new Date(); b.setHours(0,0,0,0);
  return Math.round((a-b)/86400000);
}
function whenWords(k){
  if(k===0) return 'today'; if(k===1) return 'tomorrow'; if(k===-1) return 'yesterday';
  return k>1 ? 'in '+k+' days' : Math.abs(k)+' days ago';
}
function addDatesBulk(){
  const lines=$('bulkDates').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if(!lines.length) return toast('Paste some lines first');
  const tks=new Set(allCounters().map(c=>c[0]));
  const typeOf=t=>/result/i.test(t)?'Results due':/dividend|book\s*clos|books?\s*clos/i.test(t)?'Dividend / book closure':/\bagm\b|annual general/i.test(t)?'AGM':/\bipo\b|offer/i.test(t)?'IPO / offer closes':/gdr|allot|listing/i.test(t)?'GDR allotment or listing':/rights/i.test(t)?'Rights issue':'Other';
  const good=[], bad=[];
  lines.forEach(l=>{
    let date=null, rest=l, m=l.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    const pad=x=>String(x).padStart(2,'0');
    if(m){ date=m[1]+'-'+pad(m[2])+'-'+pad(m[3]); rest=l.replace(m[0],' '); }
    else if((m=l.match(/(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/))){ date=m[3]+'-'+pad(m[2])+'-'+pad(m[1]); rest=l.replace(m[0],' '); }
    if(!date||isNaN(new Date(date+'T00:00:00'))){ bad.push(l); return; }
    let tk=''; const words=rest.split(/[\s,;|]+/);
    for(const w of words){ const u=w.toUpperCase(); if(tks.has(u)){ tk=u; break; } }
    if(tk) rest=rest.replace(new RegExp('\\b'+tk.replace(/[-.]/g,'\\$&')+'\\b','i'),' ');
    const note=rest.replace(/^[\s,;|\-:]+|[\s,;|\-:]+$/g,'').replace(/\s{2,}/g,' ');
    const e=cleanEvents([{date,tk,type:typeOf(l),note}])[0];
    if(e) good.push(e); else bad.push(l);
  });
  DB.events=DB.events||[];
  let added=0, dup=0;
  good.forEach(e=>{ if(DB.events.some(x=>x.date===e.date&&x.tk===e.tk&&x.type===e.type&&x.note===e.note)) dup++; else { DB.events.push(e); added++; } });
  drawEvents(); markDirty();
  $('bulkDatesOut').innerHTML=`<b>${added} added</b>${dup?`, ${dup} already there`:''}${bad.length?`, <span style="color:var(--brick)">${bad.length} not read</span>:<br>${bad.map(esc).join('<br>')}`:''}`;
  if(!bad.length) $('bulkDates').value='';
  toast(added+' date'+(added===1?'':'s')+' added');
}
function addCountersBulk(){
  const lines=$('bulkAdd').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if(!lines.length) return toast('Paste some lines first');
  const defSec=$('nSector').value||SECTORS[0];
  const CUR_OK=['KES','GDR','USD','NGN','UGX','TZS','RWF'];
  const secOf=f=>{ const x=f.toLowerCase().replace(/&/g,'and').replace(/\s+/g,' ').trim(); if(x.length<3) return null;
    return SECTORS.find(S=>{ const y=S.toLowerCase().replace(/&/g,'and'); return y===x||y.startsWith(x)||(x.length>=5&&y.includes(x)); })||null; };
  const out=[], skipped=[], bad=[];
  const seen=new Set();
  lines.forEach(l=>{
    let parts=l.split(/\t|\||;|,/).map(x=>x.trim()).filter(x=>x!=='');
    if(parts.length===1){ const m=l.match(/^(\S+)\s+(.+)$/); if(m) parts=[m[1],m[2]]; }
    if(parts.length<2){ bad.push(l); return; }
    const t=parts[0].toUpperCase().replace(/[^A-Z0-9.\-]/g,'');
    if(!t){ bad.push(l); return; }
    if(meta(t)||seen.has(t)){ skipped.push(t); return; }
    let sec=defSec, cur='KES', note=[];
    parts.slice(2).forEach(f=>{
      const s1=secOf(f);
      if(s1) sec=s1; else if(CUR_OK.includes(f.toUpperCase())) cur=f.toUpperCase(); else note.push(f);
    });
    let nt=note.join(', ');
    if(!nt && cur==='GDR') nt='depositary receipt, underlying priced in another currency';
    const row=cleanExtra([[t,parts[1],sec,nt,cur]])[0];
    if(!row){ bad.push(l); return; }
    seen.add(t); out.push(row);
  });
  out.forEach(r=>DB.extra.push(r));
  if(out.length){ $('countN').textContent=allCounters().length+' counters on the board'; onSector(); }
  drawAll(); markDirty();
  $('bulkAddOut').innerHTML=`<b>${out.length} added</b>${out.length?' ('+out.map(r=>r[0]).join(', ')+')':''}${skipped.length?`, ${skipped.length} skipped as already on the board (${skipped.join(', ')})`:''}${bad.length?`<br><span style="color:var(--brick)">${bad.length} not read — each line needs a ticker and a name:</span><br>${bad.map(esc).join('<br>')}`:''}`;
  if(out.length&&!bad.length) $('bulkAdd').value='';
  toast(out.length+' counter'+(out.length===1?'':'s')+' added');
}
function seedDangote(){
  DB.events=DB.events||[];
  const rows=[{date:'2026-11-12',tk:'',type:'GDR allotment or listing',note:'Dangote refinery GDR allotment, reported 11-12 Nov. Unconfirmed.'},
              {date:'2026-12-08',tk:'',type:'GDR allotment or listing',note:'Dangote refinery GDR NSE listing, reported 3-8 Dec. Unconfirmed, check notice.'}];
  cleanEvents(rows).forEach(e=>{ if(!DB.events.some(x=>x.date===e.date&&x.type===e.type&&x.note===e.note)) DB.events.push(e); });
  drawEvents(); markDirty(); toast('Added as placeholders — edit once confirmed');
}
function addDate(){
  const date=$('dtDate').value, tk=$('dtTk').value, type=$('dtType').value, note=$('dtNote').value;
  if(!date) return toast('Pick a date first');
  const e=cleanEvents([{date,tk,type,note}])[0];
  if(!e) return toast('That date could not be read');
  DB.events=DB.events||[]; DB.events.push(e);
  $('dtNote').value=''; drawEvents(); markDirty(); toast('Added to the calendar');
}
function delDate(i){ DB.events.splice(i,1); drawEvents(); markDirty(); }
function drawEvents(){
  const box=$('dtList'), sel=$('dtTk'); if(!box||!sel) return;
  const all=allCounters();
  if(sel.options.length!==all.length+1){
    const keep=sel.value||CUR;
    sel.innerHTML='<option value="">Whole market / no counter</option>'+all.map(c=>`<option value="${esc(c[0])}">${esc(c[0])} — ${esc(c[1])}</option>`).join('');
    sel.value=all.some(c=>c[0]===keep)?keep:'';
  }
  const ev=(DB.events||[]).map((e,i)=>({...e,i,k:daysTo(e.date)}));
  const up=ev.filter(e=>e.k>=0).sort((a,b)=>a.k-b.k), past=ev.filter(e=>e.k<0).sort((a,b)=>b.k-a.k).slice(0,8);
  const row=e=>`<div class="evitem" style="margin-top:9px;${e.k<0?'opacity:.6':''}">
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
        <b class="mono">${esc(e.date)}</b>
        <span class="pill ${e.k<0?'y':e.k<=7?'r':'g'}">${esc(whenWords(e.k))}</span>
        <span>${e.tk?`<b>${esc(e.tk)}</b> · `:''}${esc(e.type)}</span>
        <button class="ghost" style="margin-left:auto;padding:3px 9px" onclick="delDate(${e.i})">Remove</button>
      </div>${e.note?`<div style="font-size:12.5px;color:var(--ink-2);margin-top:4px">${esc(e.note)}</div>`:''}</div>`;
  box.innerHTML = ev.length
    ? (up.length?`<h3 class="ch" style="margin-top:16px">Coming up</h3>${up.map(row).join('')}`:'<div style="font-size:12.5px;color:var(--ink-3);margin-top:14px">Nothing coming up.</div>')
      + (past.length?`<h3 class="ch" style="margin-top:18px">Recently passed</h3>${past.map(row).join('')}`:'')
    : '<div style="font-size:12.5px;color:var(--ink-3);margin-top:14px">Nothing scheduled yet. The NSE investor calendar (section 08) lists results dates; company notices give book closures, allotments and listings.</div>';
  const r=$('datesR'); if(r) r.textContent = up.length ? 'next: '+(up[0].tk?up[0].tk+' ':'')+up[0].type.toLowerCase()+' '+whenWords(up[0].k) : (ev.length?'nothing coming up':'nothing scheduled');
}

/* ---- fill a whole sector with the AI, one counter at a time ----
   It reuses aiResearch() for every counter, so every guard in there still applies: nulls for
   anything unsourced, values left UNCHECKED, token budget respected. It stops at the first failure
   instead of burning tokens on a dead key or a rate limit. */
function sectorNeeds(){
  const s=meta(CUR)[2];
  return allCounters().filter(c=>c[2]===s && !isFX(c[0]) && !(has(n(d(c[0]).eps)) && has(n(d(c[0]).bvps))));
}
async function aiFillSector(){
  if(batchRunning){ batchStop=true; $('sectorAiStat').textContent='Stopping after this counter…'; return; }
  const key=$('apiKey').value.trim(), P=prov(), stat=$('sectorAiStat'), btn=$('sectorAiBtn');
  if(key.length<10){ openSection('s-ai',true); return toast('Link an AI account in section 10 first'); }
  if(!P.search) return toast(P.label+' cannot search the web. Switch to Gemini or Claude for this.');
  const todo=sectorNeeds().slice(0,15), sector=meta(CUR)[2];
  if(!todo.length) return toast('Every counter in this sector already has earnings and book value');
  if(!confirm(`Look up ${todo.length} counter${todo.length===1?'':'s'} in ${sector}, one after another?\\n\\nEach is a web search of roughly 3,000 tokens or more, so about ${todo.length*3}k tokens in all. Everything it fills stays marked UNCHECKED until you confirm it yourself. It stops at your token budget, or at the first error. Press the button again to stop sooner.`)) return;
  batchRunning=true; batchStop=false; track('sector-fill');
  const home=CUR; let done=0, why='';
  btn.textContent='Stop';
  for(let i=0;i<todo.length;i++){
    if(batchStop){ why='stopped by you'; break; }
    const b=parseFloat($('budget').value)||0; if(b&&spent>=b){ why='token budget used up'; break; }
    CUR=todo[i][0]; $('selCounter').value=CUR; fillForm();
    stat.textContent=`Looking up ${todo[i][1]} (${i+1} of ${todo.length})…`;
    await aiResearch();
    if(!lastAiOk){ why=`could not fill ${todo[i][0]} — see the message in section 03 or 10`; break; }
    done++; drawAll();
    await new Promise(r=>setTimeout(r,1500));
  }
  batchRunning=false; batchStop=false; btn.textContent='Fill this sector with AI';
  CUR=home; $('selCounter').value=home; fillForm(); drawAll();
  stat.innerHTML=`<b>${done} of ${todo.length} filled</b>${why?' — '+esc(why):''}. All of it is unchecked: open the sources before trusting it. Counters it could not complete are still blank, so the medians below use fewer peers.`;
  if(done && $('autoRate') && $('autoRate').checked){ try{ await aiRate(true); }catch(e){} }
}

/* ---- where does this counter stand among its own sector? ---- */
function ordinal(k){ const s=['th','st','nd','rd'], v=k%100; return k+(s[(v-20)%10]||s[v]||s[0]); }
function drawPosition(){
  const box=$('posLine'); if(!box) return;
  const s=meta(CUR)[2], peers=allCounters().filter(c=>c[2]===s && !isFX(c[0]));
  const rows=peers.map(c=>({t:c[0], r:ratios(c[0])}));
  const tests=[['P/E','pe',true,v=>v>0],['P/B','pb',true,v=>v>0],['Dividend yield','yld',false,v=>v>=0],['ROE','roe',false,v=>true]];
  const me=rows.find(x=>x.t===CUR);
  const chips=tests.map(([lab,k,asc,ok])=>{
    const pool=rows.filter(x=>has(x.r[k])&&ok(x.r[k])); const mine=me&&has(me.r[k])&&ok(me.r[k]);
    if(!mine||pool.length<3) return '';
    pool.sort((a,b)=>asc?a.r[k]-b.r[k]:b.r[k]-a.r[k]);
    const pos=pool.findIndex(x=>x.t===CUR)+1;
    return `<span class="pill ${pos<=Math.ceil(pool.length/3)?'g':pos>pool.length-Math.floor(pool.length/3)?'r':'y'}" title="${asc?'lowest is cheapest':'highest is best'}">${lab}: ${ordinal(pos)} of ${pool.length}</span>`;
  }).filter(Boolean).join(' ');
  box.innerHTML = chips
    ? `<div style="font-size:12.5px;color:var(--ink-2);line-height:2"><b style="color:var(--ink)">${esc(CUR)} within ${esc(s)}:</b> ${chips}<span style="color:var(--ink-3)"> &nbsp;1st is the cheapest on P/E and P/B, the highest on yield and ROE. Only counters with that figure filled are counted.</span></div>`
    : `<div style="font-size:12.5px;color:var(--ink-3)">Its position in ${esc(s)} appears here once ${esc(CUR)} and at least two peers have figures. “Fill this sector with AI” can do that for you.</div>`;
}

/* ---- optional visit counting for whoever HOSTS this page ----
   Counting is sent through this site's own Cloudflare Worker (/gc/count.js and /gc/count), which
   forwards to GoatCounter, so blockers that list goatcounter.com or gc.zgo.at do not drop it.
   Leave an address empty and this page makes no extra network call at all. It counts page visits,
   installs and which big features were used, with no cookies and no personal identifiers, and it
   never sends anything you type: no figures, notes, tickers or keys. It stays off for browsers that
   send Do Not Track or Global Privacy Control, for the local copy opened from a file, and on localhost. */
const ANALYTICS={
  endpoint:'https://my-nse-research-app.magwayajob.workers.dev/gc/count',
  script:'https://my-nse-research-app.magwayajob.workers.dev/gc/count.js'
};
function trackOn(){if(window.CD_DEMO)return false;
  const ok=u=>/^https:\/\/[a-z0-9.-]+(?::\d+)?\/[a-z0-9\/_.-]*$/i.test(u||'');
  return ok(ANALYTICS.endpoint) && ok(ANALYTICS.script)
    && /^https?:$/.test(location.protocol) && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)
    && navigator.doNotTrack!=='1' && window.doNotTrack!=='1' && navigator.globalPrivacyControl!==true;
}
function trackInit(){
  const pn=$('privNote');
  if(pn) pn.textContent = trackOn()
    ? 'Counting is on for this copy of the page: the person who runs it can see how many visits it gets, how many people install it and which big features are opened. Visits are counted through this site\u2019s own address and by Cloudflare\u2019s web analytics. Apart from the sign-in cookie, there are no cookies, and nothing you type is sent: no figures, tickers, notes or keys. Browsers that send Do Not Track or Global Privacy Control are not counted.'
    : 'What you enter stays in this browser except the AI lookups you start yourself and the copy kept under your account on our server. Apart from the sign-in cookie, no cookies and no tracking.';
  if(!trackOn()) return;
  const s=document.createElement('script');
  s.async=true; s.src=ANALYTICS.script; s.setAttribute('data-goatcounter',ANALYTICS.endpoint);
  document.head.appendChild(s);
  const cf=document.createElement('script');
  cf.type='module'; cf.src='https://static.cloudflareinsights.com/beacon.min.js';
  cf.setAttribute('data-cf-beacon','{"token": "043374f76a2b4b18b7db3ce5948e1517"}');
  document.head.appendChild(cf);   // Cloudflare Web Analytics, under the same on/off rules as the counter above
  countInstalledOpen();
}
function track(name){ try{ if(trackOn() && window.goatcounter && window.goatcounter.count) window.goatcounter.count({path:'ev-'+name,title:name,event:true}); }catch(e){} }
/* iPhones and iPads never fire the "installed" event, so an install there would go uncounted. What
   they do have is a way to tell the app was opened from the Home Screen. So: the first time this
   device opens the app that way, count one install; every such open also counts as "opened-installed".
   (This is the first launch from the Home Screen, not the moment it was added.) The counting script
   loads a moment after the page, so wait for it instead of firing too early. */
function isStandalone(){ try{ return (window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true; }catch(e){ return false; } }
function countInstalledOpen(){
  if(!trackOn()||!isStandalone()) return;
  let tries=0; const wait=setInterval(()=>{
    if(window.goatcounter&&window.goatcounter.count){
      clearInterval(wait); track('opened-installed');
      try{ if(!localStorage.getItem('cd-inst')){ localStorage.setItem('cd-inst','1'); track('installed'); } }catch(e){}
    } else if(++tries>40) clearInterval(wait);   // about 12 seconds, then give up quietly
  },300);
}
function addCounter(){
  const t=$('nTicker').value.trim().toUpperCase(), nm=$('nName').value.trim(), s=$('nSector').value;
  if(!t||!nm) return toast('Ticker and name, both needed');
  if(meta(t)) return toast(t+' is already on the board');
  const cur=($('nCur')&&$('nCur').value)||'KES', note=(($('nNote')&&$('nNote').value)||'').trim()
            || (cur==='GDR'?'depositary receipt, underlying priced in another currency':'');
  const added=cleanExtra([[t,nm,s,note,cur]])[0];
  if(!added) return toast('That ticker or name could not be used');
  DB.extra.push(added);
  $('nTicker').value=''; $('nName').value=''; if($('nNote')) $('nNote').value='';
  $('selSector').value=s; onSector(); $('selCounter').value=t; CUR=t; fillForm(); drawAll();
  toast(t+' added');
  $('countN').textContent=allCounters().length+' counters on the board';
}

