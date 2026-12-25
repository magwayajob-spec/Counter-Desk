/* ============ IS THIS FILE ANY GOOD? ============
   The file IS the account, so opening one replaces everything. "That file isn't one of
   ours" was the entire diagnosis, which tells you nothing you can act on: was it the wrong
   file, a half-finished download, a newer version, or genuinely corrupt?

   So: inspect it properly, sort problems into three kinds, and act differently for each.
     fatal   — cannot be loaded without destroying your session. Refuse, say exactly why.
     repaired— wrong shape but salvageable. Fix it, load it, and say what was fixed.
     notes   — loadable and correct, but worth knowing (newer version, unknown counters).
   Salvage beats refusal: a file with one broken section still holds an afternoon of work,
   and throwing all of it away because a sub-object is the wrong type would be its own bug. */
const DB_VERSION=14;
const isPlain=x=>x!==null && typeof x==='object' && !Array.isArray(x);

function inspectFile(o){
  const fatal=[], repaired=[], notes=[];
  if(o===null||o===undefined) fatal.push('The file is empty.');
  else if(typeof o!=='object') fatal.push(`The file holds a single ${typeof o} value, not a saved desk.`);
  else if(Array.isArray(o)) fatal.push('The file holds a list, not a saved desk. This looks like data exported from something else.');
  if(fatal.length) return {fatal,repaired,notes,stats:null,db:null};

  if(o._enc) { fatal.push('This file is encrypted and the password was not accepted.'); return {fatal,repaired,notes,stats:null,db:null}; }

  if(!('counters' in o)){
    const looksLikeOurs = ['hold','log','evidence','hist','facts'].some(k=>k in o);
    fatal.push(looksLikeOurs
      ? 'The counters section is missing entirely. The file is one of ours but incomplete, which usually means the download was cut short. Try saving again from wherever this came from.'
      : 'No counters section. This is valid JSON, but it is not a Counter Desk file — check you picked the right one.');
    return {fatal,repaired,notes,stats:null,db:null};
  }
  // counters: must be an object keyed by ticker
  let counters=o.counters;
  if(Array.isArray(counters)){
    const rebuilt={};
    counters.forEach(x=>{ if(isPlain(x)&&x.t){ const {t,...rest}=x; rebuilt[t]=rest; } });
    if(Object.keys(rebuilt).length){ counters=rebuilt; repaired.push('The counters were stored as a list; rebuilt them into the right shape.'); }
    else { fatal.push('The counters section is a list the desk cannot read.'); return {fatal,repaired,notes,stats:null,db:null}; }
  } else if(!isPlain(counters)){
    fatal.push(`The counters section is a ${typeof counters}, which the desk cannot read.`);
    return {fatal,repaired,notes,stats:null,db:null};
  }
  const clean={...o, counters};

  // every sub-store must be a plain object; a wrong type would throw later, far from here
  [['evidence','{}'],['ai','{}'],['hist','{}'],['facts','{}'],['prof','{}'],['yrs','{}'],['thesis','{}'],['acts','{}'],['chk','{}'],['srcs','{}'],['macro','{}'],['expo','{}'],['hold','{}'],['log','{}']].forEach(([k])=>{
    if(k in clean && clean[k]!==undefined && !isPlain(clean[k])){
      repaired.push(`The ${k} section was the wrong shape and has been reset. Anything it held is gone.`);
      clean[k]={};
    }
  });
  if('extra' in clean && clean.extra!==undefined && !Array.isArray(clean.extra)){
    repaired.push('The extra-notes section was the wrong shape and has been reset.');
    clean.extra=[];
  }
  // counters whose entries are not objects
  let badRows=0;
  Object.keys(clean.counters).forEach(k=>{ if(!isPlain(clean.counters[k])){ delete clean.counters[k]; badRows++; } });
  if(badRows) repaired.push(`${badRows} counter${badRows===1?'':'s'} held unreadable data and ${badRows===1?'was':'were'} dropped.`);

  // codes that are not on this board
  const board=new Set(allCounters().map(c=>c[0]));
  const unknown=Object.keys(clean.counters).filter(k=>!board.has(k));
  if(unknown.length) notes.push(`${unknown.length} code${unknown.length===1?'':'s'} in this file ${unknown.length===1?'is':'are'} not on the current board (${unknown.slice(0,5).join(', ')}${unknown.length>5?'…':''}). They are kept but will not appear until they are listed again.`);

  // version drift
  const v=Number(clean.version)||1;
  if(v>DB_VERSION) notes.push(`This file was saved by a newer version of the desk (file ${v}, this page ${DB_VERSION}). It will open, but anything the newer version added that this one does not know about will be dropped if you save over it.`);
  else if(v<DB_VERSION) notes.push(`Saved by an older version (file ${v}, this page ${DB_VERSION}). It has been brought up to date.`);

  // numbers that arrived as strings
  let coerced=0;
  Object.values(clean.counters).forEach(c=>Object.keys(c).forEach(f=>{
    if(typeof c[f]==='string' && c[f].trim()!=='' && !['asOf','period'].includes(f) && isFinite(parseFloat(c[f]))){
      c[f]=parseFloat(c[f]); coerced++;
    }
  }));
  if(coerced) repaired.push(`${coerced} figure${coerced===1?'':'s'} were stored as text and have been read back as numbers.`);

  const filled=Object.keys(clean.counters).filter(k=>Object.keys(clean.counters[k]).length).length;
  const stats={
    counters:filled,
    held:isPlain(clean.hold)?Object.keys(clean.hold).length:0,
    log:isPlain(clean.log)?Object.values(clean.log).reduce((a,x)=>a+(Array.isArray(x)?x.length:0),0):0,
    evidence:isPlain(clean.evidence)?Object.values(clean.evidence).reduce((a,x)=>a+(Array.isArray(x)?x.length:0),0):0,
    snapshots:isPlain(clean.hist)?Object.values(clean.hist).reduce((a,x)=>a+(Array.isArray(x)?x.length:0),0):0,
    version:v
  };
  if(!filled && !stats.held && !stats.log) notes.push('This file opened cleanly but is empty. If you expected work in it, you may have picked the wrong file.');
  return {fatal,repaired,notes,stats,db:clean};
}
function reportLoad(r){
  const box=$('loadReport'); if(!box) return;
  if(r.fatal.length){
    box.innerHTML=`<div class="chk"><b style="color:var(--brick)">This file was not opened</b>
      <div>${r.fatal.map(esc).join(' ')}<br><br><b style="color:var(--ink-2)">Nothing on your desk was changed.</b> If you have a checkpoint above, your work is still there.</div></div>`;
    return;
  }
  const s=r.stats;
  const bits=[`${s.counters} counter${s.counters===1?'':'s'} with figures`];
  if(s.held) bits.push(`${s.held} holding${s.held===1?'':'s'}`);
  if(s.log) bits.push(`${s.log} decision${s.log===1?'':'s'} logged`);
  if(s.evidence) bits.push(`${s.evidence} piece${s.evidence===1?'':'s'} of evidence`);
  if(s.snapshots) bits.push(`${s.snapshots} price snapshot${s.snapshots===1?'':'s'}`);
  box.innerHTML=`<div class="chk soft" style="background:rgba(63,185,138,.08);border-left-color:var(--bottle)">
      <b style="color:var(--bottle-lite)">Opened</b><div>${bits.join(' · ')}.</div></div>
    ${r.repaired.length?`<div class="chk" style="margin-top:8px"><b style="color:var(--ochre-lite)">Repaired on the way in</b>
      <div>${r.repaired.map(x=>'&bull; '+esc(x)).join('<br>')}</div></div>`:''}
    ${r.notes.length?`<div class="chk soft" style="margin-top:8px"><b>Worth knowing</b>
      <div>${r.notes.map(x=>'&bull; '+esc(x)).join('<br>')}</div></div>`:''}`;
}

/* ============ SHARES ISSUED: built-in reference ============
   The cold-start fix. A price paste alone scored nothing and sized nothing, because market
   cap needs shares issued and no bulk source carries it. This table supplies it.

   Two confidence tiers, and the difference matters:
     'p' = share count PUBLISHED by the source (15 Jul 2026). Exact. Used like real data.
     'd' = DERIVED as market cap / price. Exact for liquid counters, but drifts on thin
           ones whose last price is days stale — spot checks came in 12% out on Limuru and
           Williamson. Good enough to size a treemap, NOT good enough to price a company.
           So derived values are marked approximate, and are kept out of the consistency
           check so they cannot fire false contradictions against your own figures.

   Source: Mansa Markets NSE board, 13-15 Jul 2026. Share counts move only on splits,
   rights and bonus issues, so this ages slowly — but it does age. Your own figure always
   wins: type one in and it overrides this permanently.
   Missing: ETFs, preference shares and suspended counters, which have no meaningful
   ordinary-share count or are not covered. The desk says so rather than guessing. */
const SHARES={
  SCOM:[40070,'p'], EQTY:[3770,'p'],  KCB:[3210,'p'],   EABL:[790.77,'p'], COOP:[5870,'p'],
  ABSA:[5430,'p'],  NCBA:[1650,'p'],  SCBK:[377.86,'p'],SBIC:[395.32,'p'], IMH:[1690,'p'],
  KEGN:[6590,'p'],  BAT:[100,'p'],    DTK:[279.6,'p'],  BKG:[896.76,'p'],  KPLC:[1950,'p'],
  BRIT:[1996.2,'d'],KQ:[5441.7,'d'],  JUB:[75.5,'d'],   UMME:[1854.9,'d'], CIC:[2888.9,'d'],
  CTUM:[681.4,'d'], CRWN:[140.6,'d'], KUKZ:[19.1,'d'],  CARB:[213.3,'d'],  TOTL:[170.7,'d'],
  SASN:[259.4,'d'], CGEN:[45.4,'d'],  NSE:[225.2,'d'],  LBTY:[588.9,'d'],  NMG:[237.5,'d'],
  WTK:[15.4,'d'],   UNGA:[78,'d'],    NBV:[1557.3,'d'], KAPC:[5.7,'d'],    AMAC:[13.6,'d'],
  SLAM:[176.2,'d'], LIMT:[2.2,'d'],   SCAN:[500,'d'],   EGAD:[32.6,'d'],   LKL:[309.4,'d'],
  HAFR:[567.4,'d'], SGL:[82,'d'],     SKL:[54.3,'d'],   FTGH:[259.3,'d'],  XPRS:[52.6,'d'],
  OCH:[44.4,'d'],   EVRD:[241.4,'d'], SMER:[323.6,'d']
};
const SHARES_ASOF='15 Jul 2026';
/* your figure > published > derived > nothing */
function sharesOf(t){
  const mine=n(d(t).shares);
  if(has(mine)) return mine;
  const b=SHARES[t];
  return b?b[0]:null;
}
function sharesSrc(t){
  if(has(n(d(t).shares))) return 'yours';
  const b=SHARES[t];
  return b?b[1]:null;          // 'p' published, 'd' derived, null none
}
function sharesApprox(t){ return sharesSrc(t)==='d'; }

