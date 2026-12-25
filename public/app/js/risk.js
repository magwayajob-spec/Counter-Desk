/* ============ THE FACTS BLOCK ============
   The old design asked you to rate each item -2 to +2, then scored your rating. That is
   circular: you read a profit warning, you mark it bad, the score drops, and the desk
   tells you the outlook is poor. It handed your own opinion back to you with a decimal
   point on it and called it analysis.

   These are different. Each one is a fact with a public paper trail — it happened or it
   did not, and it is bad regardless of how you feel about it. A profit warning is not bad
   because you think so, it is bad because Kenyan law requires one when earnings will fall
   at least 25%. So the score can respond to these honestly. Your written notes stay, as a
   journal — they just stop driving the number. */
const FACTS=[
  ['pw',   'Profit warning issued in the last 12 months', -34,
   'Required by the CMA when earnings will fall 25% or more. The company is telling you itself.'],
  ['qual', 'Auditor qualified the accounts, or raised going-concern doubt', -40,
   'The people paid to check the numbers are saying they cannot vouch for them. Nothing else on this page survives that.'],
  ['susp', 'Suspended, under administration, or in receivership', -50,
   'You may not be able to sell at all.'],
  ['cfo',  'CEO or CFO left in the last 12 months', -12,
   'One departure is noise. A finance chief leaving abruptly, right before results, rarely is.'],
  ['reg',  'Under regulatory or legal action (CMA, CBK, IRA, courts)', -20,
   'Fines and forced restatements land on shareholders.'],
  ['cut',  'Dividend cut, skipped or passed at the last declaration', -16,
   'Boards defend dividends hard. Cutting one is a statement about cash, not policy.'],
  ['rights','Rights issue or capital raise announced', -10,
   'Your stake gets diluted unless you follow your money in.'],
  ['restate','Prior results restated', -18,
   'The numbers you were making decisions on were wrong once already.'],
  ['audch','Auditor resigned or was changed unexpectedly', -14,
   'Auditors rarely walk away from fees for no reason.'],
  ['insider','Directors buying with their own money', +14,
   'The only reason to buy is that you think it goes up. Weigh it more than anything a chairman says.']
];
function factsOf(t){ return (DB.facts||(DB.facts={}))[t] || ((DB.facts[t]={}), DB.facts[t]); }
function toggleFact(k){
  const f=factsOf(CUR); f[k]=!f[k];
  drawAll(); markDirty();
}
/* 50 is "nothing known either way". Facts push it from there. Your prose does not. */
function qualScore(t){
  const f=factsOf(t);
  const on=FACTS.filter(x=>f[x[0]]);
  const anyEvidence=(DB.evidence[t]||[]).length>0;
  if(!on.length && !anyEvidence) return null;        // you have not looked yet
  let sc=50;
  on.forEach(x=>{ sc += x[2]; });
  return Math.max(0,Math.min(100,sc));
}
function drawFacts(){
  const f=factsOf(CUR), box=$('factsOut'); if(!box) return;
  const on=FACTS.filter(x=>f[x[0]]);
  box.innerHTML=FACTS.map(([k,label,pts,why])=>`
    <label class="factrow ${f[k]?'on':''} ${pts>0?'good':''}">
      <input type="checkbox" ${f[k]?'checked':''} onchange="toggleFact('${k}')">
      <span class="fbody"><b>${label}</b><span class="fwhy">${why}</span></span>
      <span class="fpts ${pts>0?'g':'r'}">${pts>0?'+':''}${pts}</span>
    </label>`).join('');
  const pill=$('fp-facts');
  if(pill){ pill.textContent = on.length? on.length+' flagged' : 'none flagged';
            pill.className='fillpill '+(on.filter(x=>x[2]<0).length?'part':on.length?'done':''); }
}

/* ============ HISTORY ============
   One day's volume is noise — a single block trade makes a dead counter look alive, and a
   quiet Tuesday makes a liquid one look dead. The median of several days is the honest
   number, so every bulk price update quietly keeps a dated snapshot. It also means growth
   stops being a line drawn between two dots.

   Honest limit: it only accrues from the day you start. There is no backfill. */
function hist(t){ return (DB.hist||(DB.hist={}))[t] || ((DB.hist[t]=[]), DB.hist[t]); }
function snapshot(t,day){
  const c=d(t);
  if(!has(n(c.price))) return;
  const h=hist(t);
  const row={d:day||new Date().toISOString().slice(0,10), p:n(c.price), v:has(n(c.vol))?n(c.vol):null};
  const i=h.findIndex(x=>x.d===row.d);
  if(i>=0) h[i]=row; else h.push(row);
  h.sort((a,b)=>a.d<b.d?-1:1);
  if(h.length>400) h.splice(0,h.length-400);
}
function medVol(t){
  const h=hist(t).filter(x=>x.v!==null&&x.v!==undefined);
  if(h.length<3) return null;
  return med(h.slice(-20).map(x=>x.v));
}
function priceMove(t,days){
  const h=hist(t); if(h.length<2) return null;
  const last=h[h.length-1], want=h.length-1-days;
  const ref=h[Math.max(0,want)];
  if(!ref||!ref.p||ref===last) return null;
  return {pct:(last.p-ref.p)/ref.p*100, from:ref.d, n:h.length};
}
function spark(t,w,hgt){
  const h=hist(t).slice(-40);
  if(h.length<3) return '';
  const ps=h.map(x=>x.p), lo=Math.min(...ps), hi=Math.max(...ps), rng=(hi-lo)||1;
  const pts=h.map((x,i)=>`${(i/(h.length-1)*w).toFixed(1)},${(hgt-((x.p-lo)/rng)*hgt).toFixed(1)}`).join(' ');
  const up=ps[ps.length-1]>=ps[0];
  return `<svg viewBox="0 0 ${w} ${hgt}" width="${w}" height="${hgt}" style="display:block">
    <polyline points="${pts}" fill="none" stroke="${up?'var(--bottle-lite)':'var(--brick)'}" stroke-width="1.5"/></svg>`;
}
function drawHist(){
  const t=CUR, h=hist(t), box=$('histOut'); if(!box) return;
  const mv=medVol(t), L=liquidity(t);
  if(h.length<2){
    box.innerHTML=`<div class="liqrow"><span class="lbl">History</span><b>${h.length}</b>
      <span style="color:var(--ink-3);font-size:12px">Snapshots build up each time you paste a price list. From three days on, liquidity switches to the median rather than one noisy day, and you get a trend instead of a line between two dots. There is no backfill — it starts from today.</span></div>`;
    return;
  }
  const m30=priceMove(t,30), m7=priceMove(t,7);
  box.innerHTML=`<div class="liqbar">
    <div class="liqrow"><span class="lbl">${h.length} days kept</span>
      <span style="flex:1">${spark(t,180,26)}</span>
      <span style="color:var(--ink-2);font-size:12.5px">${h[0].d} to ${h[h.length-1].d}</span></div>
    ${m7?`<div class="liqrow ${m7.pct>=0?'good':'bad'}"><span class="lbl">Last 7 snapshots</span><b>${m7.pct>=0?'+':''}${m7.pct.toFixed(1)}%</b><span style="color:var(--ink-3);font-size:12px">from ${m7.from}</span></div>`:''}
    ${m30?`<div class="liqrow ${m30.pct>=0?'good':'bad'}"><span class="lbl">Since ${m30.from}</span><b>${m30.pct>=0?'+':''}${m30.pct.toFixed(1)}%</b><span style="color:var(--ink-3);font-size:12px">where it has been, not where it is going</span></div>`:''}
    ${has(mv)?`<div class="liqrow"><span class="lbl">Median volume</span><b>${mv.toLocaleString()}</b>
      <span style="color:var(--ink-2);font-size:12.5px">shares, typical day — this now drives the liquidity read instead of the latest day, which could be a fluke either way</span></div>`:''}
  </div>`;
}

/* ============ DOES THIS ADD UP? ============
   Every figure here can be derived from others, so they can be checked against each
   other. If EPS x shares does not reconcile to profit, one of the three is wrong and the
   desk was quietly computing two different realities without mentioning it.

   This matters most exactly where errors are likeliest: OCR misreads a digit, an AI
   invents a plausible number, someone types billions into a millions box. A tool that
   accepts contradictory inputs in silence is not neutral — it is lending them its
   authority. The tolerance is loose on purpose: rounding in published accounts, mid-year
   share issues and averaged equity all cause honest small gaps. Only shout at real ones. */
function reconcile(t){
  const c=d(t), out=[];
  const g=k=>n(c[k]);
  const rel=(a,b)=>Math.abs(a-b)/Math.max(Math.abs(b),1e-9);
  const say=(hard,tag,txt,fix)=>out.push({hard,tag,txt,fix});

  const eps=g('eps'), sh=g('shares'), ni=g('ni'), bvps=g('bvps'), eq=g('eq'),
        dps=g('dps'), price=g('price'), ta=g('ta'), debt=g('debt'), ca=g('ca'), cl=g('cl');

  if(has(eps)&&has(sh)&&has(ni)&&sh>0&&Math.abs(ni)>1){
    const implied=ni/sh, r=rel(eps,implied);
    if(r>0.12) say(true,'EPS',
      `EPS is entered as ${fmt(eps,2)}, but profit after tax ${fmt(ni,0)}m over ${fmt(sh,0)}m shares gives ${fmt(implied,2)}. Those cannot both be right. Usually it is the share count, or a figure entered in billions that belongs in millions.`,
      {label:'Use '+fmt(implied,2)+' as EPS',k:'eps',v:Math.round(implied*10000)/10000});
  }
  if(has(bvps)&&has(sh)&&has(eq)&&sh>0&&Math.abs(eq)>1){
    const implied=eq/sh, r=rel(bvps,implied);
    if(r>0.12) say(true,'Book value',
      `Book value per share says ${fmt(bvps,2)}, but equity ${fmt(eq,0)}m over ${fmt(sh,0)}m shares gives ${fmt(implied,2)}.`,
      {label:'Use '+fmt(implied,2),k:'bvps',v:Math.round(implied*10000)/10000});
  }
  if(has(dps)&&has(eps)&&eps>0&&dps>eps*1.02)
    say(false,'Dividend',`The dividend of ${fmt(dps,2)} is larger than EPS of ${fmt(eps,2)} — a payout above 100%. It happens, out of reserves, but it cannot last. Check you have not mixed an interim with the full year.`);
  if(has(ta)&&has(debt)&&debt>ta)
    say(true,'Debt',`Borrowings of ${fmt(debt,0)}m exceed total assets of ${fmt(ta,0)}m. One of those is in the wrong unit.`);
  if(has(ta)&&has(eq)&&eq>ta*1.02)
    say(true,'Equity',`Equity of ${fmt(eq,0)}m exceeds total assets of ${fmt(ta,0)}m. Equity is assets minus liabilities, so it cannot.`);
  if(has(ta)&&has(ca)&&ca>ta*1.02)
    say(true,'Assets',`Current assets ${fmt(ca,0)}m exceed total assets ${fmt(ta,0)}m.`);
  if(has(ni)&&has(g('rev'))&&g('rev')>0&&ni>g('rev')*1.05)
    say(false,'Margin',`Profit after tax ${fmt(ni,0)}m is above revenue ${fmt(g('rev'),0)}m. Possible with one-offs or associate income, but check the units first.`);

  // a typed ratio versus the one the figures imply
  const chk=(ok,label,typed,calc,dp,suf)=>{
    if(!has(typed)||!has(calc)||calc<=0) return;
    if(rel(typed,calc)>0.15) say(false,label,
      `You typed ${label} as ${fmt(typed,dp)}${suf}, but the figures on this page give ${fmt(calc,dp)}${suf}. The typed one wins, so the score is using ${fmt(typed,dp)}${suf}. Worth knowing which is stale.`);
  };
  const cEps = has(eps)?eps:(has(ni)&&has(sh)&&sh>0?ni/sh:null);
  const cBv  = has(bvps)?bvps:(has(eq)&&has(sh)&&sh>0?eq/sh:null);
  chk(1,'P/E', g('o_pe'), (has(price)&&has(cEps)&&cEps>0)?price/cEps:null, 2,'×');
  chk(1,'P/B', g('o_pb'), (has(price)&&has(cBv)&&cBv>0)?price/cBv:null, 2,'×');
  chk(1,'yield', g('o_yld'), (has(price)&&has(dps)&&price>0)?dps/price*100:null, 2,'%');
  chk(1,'ROE', g('o_roe'), (has(ni)&&has(eq)&&eq>0)?ni/eq*100:null, 1,'%');
  if(quoteUnit(t)==='KES'&&has(g('o_mcap'))&&has(price)&&has(sh)){
    const calc=price*sh/1000;
    if(rel(g('o_mcap'),calc)>0.15) say(false,'Market cap',
      `Market cap typed as ${fmt(g('o_mcap'),1)}bn, but price ${fmt(price,2)} × ${fmt(sh,0)}m shares gives ${fmt(calc,1)}bn.`);
  }
  return out;
}
function applyFix(k,v){ d(CUR)[k]=v; if(DB.ai&&DB.ai[CUR]) delete DB.ai[CUR][k]; fillForm(); drawAll(); toast(FLD[k]+' set to '+v); }
function drawCheck(){
  const list=reconcile(CUR), card=$('c-check');
  if(!card) return;
  card.classList.toggle('hide',!list.length);
  if(!list.length) return;
  const hard=list.filter(x=>x.hard).length;
  const pill=$('fp-check');
  if(pill){ pill.textContent=list.length+(hard?' · '+hard+' serious':''); pill.className='fillpill part'; }
  $('checkOut').innerHTML=list.map(x=>`
    <div class="chk ${x.hard?'':'soft'}"><b>${x.tag}</b><div>${x.txt}
      ${x.fix?`<div class="fix"><button class="ghost" onclick="applyFix('${x.fix.k}',${x.fix.v})">${esc(x.fix.label)}</button></div>`:''}
    </div></div>`).join('');
}

/* ============ LIQUIDITY ============
   Deliberately NOT part of the 40/30/20/10. A thin counter is not a worse business, it is
   a worse position — the same company, harder to leave. Folding it into a quality score
   would blur two different questions. So it gates the verdict instead: a 90 you cannot
   exit is worth less than a 50 you can. On the NSE this is not academic. On one ordinary
   day KCB traded KES 197m and Limuru Tea traded KES 1,076. The desk used to score those
   two on identical tests. */
/* Rounding to the nearest thousand was overstating a KES 3,545 holding as "KES 4k" — 13%
   of someone's money, invented by a display function. Abbreviate only where the digits
   genuinely stop mattering, which is nowhere near a retail position size. */
function fmtKES(v){
  if(!has(v)) return '—';
  const a=Math.abs(v);
  if(a>=1e9) return 'KES '+(v/1e9).toFixed(2)+'bn';
  if(a>=1e6) return 'KES '+(v/1e6).toFixed(2)+'m';
  return 'KES '+Math.round(v).toLocaleString();
}
const EXIT_SHARE=0.20;   // taking more than a fifth of a day's volume moves the price against you
function liquidity(t){
  const c=d(t), price=n(c.price);
  const mv=(typeof medVol==='function')?medVol(t):null;
  const vol = has(mv)?mv:n(c.vol);          // a median of several days beats one noisy one
  const fxRate=conversion(t);const turn = (has(price)&&has(vol)&&fxRate) ? price*vol*fxRate : null;
  const pos = n(DB.pos);
  const days = (has(turn)&&turn>0&&has(pos)&&pos>0) ? pos/(turn*EXIT_SHARE) : null;
  const hi=n(c.hi52), lo=n(c.lo52);
  const at52raw = (has(price)&&has(hi)&&has(lo)&&hi>lo) ? (price-lo)/(hi-lo)*100 : null;
  // the position in a range is 0..100 by definition; anything outside means the price
  // sits beyond the stated high/low, i.e. the 52-week figures are stale or mistyped
  const at52 = at52raw===null ? null : Math.max(0,Math.min(100,at52raw));
  const at52out = at52raw!==null && (at52raw>100.5 || at52raw<-0.5);
  let band=null;
  if(has(turn)){
    band = turn<100000 ? 'thin' : turn<1e6 ? 'light' : turn<1e7 ? 'ok' : 'deep';
  }
  return {turn,vol,days,at52,at52raw,at52out,hi,lo,band};
}
function setRates(){
  const before=DB.rf;
  DB.rf=parseFloat($('rfIn').value)||''; DB.erp=parseFloat($('erpIn').value)||'';
  if(DB.rf!==before) DB.rfSet = '';
  DB.comm=parseFloat($('commIn').value)||'';
  drawAll(); markDirty();
}
/* Say plainly how old this number is, every single time it is used. A silently stale
   risk-free rate mis-prices every counter on the board and looks exactly like a fresh one. */
function rfAgeBanner(){
  if(has(n(DB.rf))&&!DB.rfSet)return '<p class="valueNote">Add the auction date for your rate.</p>';
  const a=rfAgeDays(), st=rfStale(), mine=rfIsYours();
  const wk = a===null?null:Math.floor(a/7);
  const when = a===0?'today' : a===1?'yesterday' : a<14?`${a} days ago` : wk<9?`${wk} weeks ago` : `${Math.round(a/30)} months ago`;
  const lookup = `<button class="ghost" style="padding:3px 9px;font-size:11.5px;margin-left:6px" onclick="aiRate()">Ask the AI to look it up</button>`;
  const cbk = `<a href="https://www.centralbank.go.ke/bills-bonds/treasury-bills/" target="_blank" rel="noopener" style="color:var(--bottle-lite)">CBK auction results &#8599;</a>`;
  if(!mine) return `<div class="liqrow warn"><span class="lbl">Careful</span><b style="color:var(--ochre-lite)">not your number</b>
    <span style="color:var(--ink-2);font-size:12.5px">The ${fmt(RF_DEFAULT,2)}% above is a figure shipped with this page, dated ${RF_DEFAULT_ASOF} &mdash; ${when}. It is not something you checked, and T-bills are auctioned <b>every week</b>. Everything below is priced off it, so set it before you lean on any score. ${cbk}${lookup}</span></div>`;
  if(st==='fresh') return '';
  const tone = st==='ageing' ? ['var(--ink-2)','You set this '+when+'.'] :
               st==='old'    ? ['var(--ochre-lite)','You set this '+when+' and it has drifted since.'] :
                               ['var(--brick)','You set this '+when+'. That is not a risk-free rate any more, it is a memory.'];
  return `<div class="liqrow ${st==='stale'?'bad':'warn'}"><span class="lbl">Age</span><b style="color:${tone[0]}">${when}</b>
    <span style="color:var(--ink-2);font-size:12.5px">${tone[1]} The 364-day bill is auctioned weekly, and the whole page &mdash; cost of equity, justified P/B, every valuation score &mdash; moves with it. ${cbk}${lookup}</span></div>`;
}
/* The page cannot reach CBK itself: no cross-origin access, which is the same constraint
   that makes the whole desk paste-driven. But if a key is set, the AI can search for it. */
let rateAsked='';   // the day we last put a T-bill figure in front of the user, so an automatic run never nags twice
async function aiRate(auto){
  const P=prov(), key=$('apiKey').value.trim(), today0=new Date().toISOString().slice(0,10);
  if(auto){   // quiet mode: only when it is worth a search, and never twice in a day
    if(key.length<10 || !P.search || rateAsked===today0 || (rfIsYours() && DB.rfSet===today0)) return;
    const b0=parseFloat($('budget').value)||0; if(b0&&spent>=b0) return;
  }
  if(!key) { openSection('s-ai',true); return toast('Needs an AI key — section 10. Or read it off the CBK link and type it in.'); }
  if(!P.search) return toast('This provider cannot search the web. Read it off the CBK link instead.');
  const box=$('hurdleOut');
  const note=m=>{ const el=$('rfBusy'); if(el) el.textContent=m; };
  box.insertAdjacentHTML('afterbegin',`<div class="liqrow" id="rfBusyRow"><span class="lbl">Looking</span><b id="rfBusy">searching…</b></div>`);
  const today=new Date().toISOString().slice(0,10);
  const prompt=`Today is ${today}. Find the most recent Central Bank of Kenya Treasury bill auction result for the 364-day bill.
Search the CBK website (centralbank.go.ke) and Kenyan financial press. Return ONLY this JSON, no prose:
{"rate": 8.93, "tenor": "364-day", "auctionDate": "2026-07-16", "source": "https://..."}
Rules: rate is the weighted average / market rate in percent, a number not a string. If you cannot find a dated auction result you are confident in, return {"rate": null, "why": "..."}. Do NOT guess or use a remembered figure — this number is used to price investments and a stale one does real harm. Never round: give it exactly as published.`;
  try{
    const body=P.researchBody?P.researchBody($('aiModel').value.trim()||P.model,prompt):P.body($('aiModel').value.trim()||P.model,prompt);
    const j=await callAPI(P,$('aiModel').value.trim()||P.model,key,body,note);
    spent+=P.used(j)||0; searches+=(P.searches?P.searches(j):0); drawTokens();
    const o=firstJson(P.text(j));
    const el=$('rfBusyRow'); if(el) el.remove();
    if(!o||!has(n(o.rate))) return toast(o&&o.why?('No rate found: '+String(o.why).slice(0,90)):'No dated auction result found. Read it off the CBK link instead.');
    const r=n(o.rate);
    if(r<=0||r>40) return toast(`Got ${r}% back, which cannot be right. Ignored.`);
    rateAsked=today0;
    const ok=confirm(`The AI reports the 364-day T-bill at ${r}%`+(o.auctionDate?`, auction dated ${o.auctionDate}`:'')+`.\n\nSource: ${o.source||'not given'}\n\nThis is an AI result and may be wrong or out of date. Use it?`);
    if(!ok) return;
    $('rfIn').value=r; setRates(); DB.rfSet=Number.isFinite(daysOld(o.auctionDate))&&daysOld(o.auctionDate)>=0?o.auctionDate:'';drawAll();
    toast(`T-bill set to ${r}% — verify it against CBK before you trust the scores`);
  }catch(e){
    const el=$('rfBusyRow'); if(el) el.remove();
    toast('Lookup failed: '+String(e.message||e).slice(0,80));
  }
}
function drawHurdle(){
  const box=$('hurdleOut'); if(!box) return;
  const t=CUR, rfv=rf(), E=expectedReturn(t), r=ratios(t), be=breakEvenYears(t), rt=roundTrip();
  const pill=$('fp-hurdle');
  if(pill){
    const ok = E ? E.er>=rfv : null;
    pill.textContent = E ? (ok?'beats it':'loses to it') : '';
    pill.className='fillpill '+(E?(ok?'done':'part'):'');
    pill.style.color = E&&!ok ? 'var(--brick)' : '';
  }
  let h='<div class="liqbar">';
  h+=rfAgeBanner();
  h+=`<div class="liqrow"><span class="lbl">To beat</span><b>${fmt(rfv,2)}%</b>
      <span style="color:var(--ink-2);font-size:12.5px">risk-free, from the government. Cost of equity works out at <b style="color:var(--ink)">${fmt(coe(),1)}%</b> (${fmt(rfv,1)}% + ${fmt(erp(),1)}%), and that is what prices the book value above.</span></div>`;
  if(E){
    const vs=E.er-rfv, win=vs>=0;
    h+=`<div class="liqrow ${win?'good':'bad'}"><span class="lbl">This counter</span><b>${fmt(E.er,2)}%</b>
      <span style="color:var(--ink-2);font-size:12.5px">
      ${has(E.ny)?`${fmt(E.ny,2)}% dividend after the ${fmt(wht(),0)}% withholding`:'no dividend'}${E.capped?` (capped: it pays out ${fmt(E.payout,0)}% of earnings, so only the earnings-covered part is counted — the headline yield is ${fmt(E.rawNy,1)}%)`:''}${has(E.g)?` + ${fmt(E.g,2)}% growth it can fund from retained earnings`:''}${E.assumedZeroGrowth?' · growth unknown, so this assumes none — fill ROE and payout to fix that':''}.
      ${win?`Beats the T-bill by <b style="color:var(--bottle-lite)">${fmt(vs,2)} points</b>. That gap is your entire reward for taking equity risk, illiquidity and the chance of being wrong.`
           :`<b style="color:var(--brick)">Falls ${fmt(-vs,2)} points short of a T-bill.</b> You would take company risk, market risk and exit risk to earn less than the government pays you for none of them.`}</span></div>`;
  } else {
    h+=`<div class="liqrow"><span class="lbl">This counter</span><b>—</b>
      <span style="color:var(--ink-3);font-size:12.5px">${r.pe===-1?'The company is loss-making, so there is no earnings-backed return to estimate. Any dividend it pays comes out of reserves.':'Needs a dividend per share and a price at minimum. Add ROE and payout and it will work out the growth too.'}</span></div>`;
  }
  h+=`<div class="liqrow ${rt>4?'bad':'warn'}"><span class="lbl">Costs, round trip</span><b>${fmt(rt,2)}%</b>
      <span style="color:var(--ink-2);font-size:12.5px">${fmt(comm(),2)}% commission each way plus ~${LEVIES}% levies, in and out. Gone before you are right about anything${has(be)?`, and it takes <b style="color:var(--ink)">${be<1?'under a year':fmt(be,1)+' years'}</b> of dividends just to earn it back`:''}. Plus roughly KES 1,200 a year to the CDSC — on a KES 50,000 account that alone is 2.4% a year.</span></div>`;
  if(has(r.yld)) h+=`<div class="liqrow"><span class="lbl">Yield, gross vs real</span><b>${fmt(r.yld,2)}% → ${fmt(netYield(t),2)}%</b>
      <span style="color:var(--ink-2);font-size:12.5px">The headline yield is not what lands in your account. ${fmt(wht(),0)}% is withheld at source.</span></div>`;
  box.innerHTML=h+'</div>';
}
function setAssume(){
  DB.coe=parseFloat($('coeIn').value)||''; DB.grow=parseFloat($('growIn').value)||'';
  drawAll(); markDirty();
}
function drawAssume(){
  const box=$('assumeOut'); if(!box) return;
  const r=coe(), g=grow();
  const rows=[8,12,15,20,25,30].map(roe=>({roe,pb:justifiedPB(roe)}));
  const mine=ratios(CUR);
  box.innerHTML=`<div style="font-size:12px;color:var(--ink-3);margin-bottom:6px">At r=${r}% and g=${g}%, this is the price-to-book each level of return justifies:</div>
   <div style="display:flex;gap:5px;flex-wrap:wrap">${rows.map(x=>`<span class="fchip ${has(mine.roe)&&Math.abs(mine.roe-x.roe)<3?'on':''}">ROE ${x.roe}% → ${x.pb?x.pb.toFixed(2):'—'}× book</span>`).join('')}</div>
   ${has(mine.roe)&&has(mine.pb)?`<div class="liqrow ${justifiedPB(mine.roe)>=mine.pb?'good':'bad'}" style="margin-top:9px">
     <span class="lbl">${meta(CUR)[0]}</span><b>${mine.pb.toFixed(2)}× book</b>
     <span style="color:var(--ink-2);font-size:12.5px">on ${fmt(mine.roe,0)}% returns, which justifies ${justifiedPB(mine.roe)?justifiedPB(mine.roe).toFixed(2):'—'}× — you are paying ${justifiedPB(mine.roe)>=mine.pb?'less':'more'} than the returns support</span></div>`:''}
   ${r<=g?'<div class="chk" style="margin-top:9px"><b>Impossible</b><div>Growth cannot equal or exceed the discount rate forever — that says the company is worth infinity. Lower g.</div></div>':''}`;
}
function setPos(){ DB.pos = parseFloat($('posSize').value)||''; drawLiq(); drawVerdict(); drawAdvice(); markDirty(); }
function drawLiq(){
  const L=liquidity(CUR), out=$('liqOut'); if(!out) return;
  const pill=$('fp-liq');
  if(pill){
    pill.textContent = L.band ? {thin:'THIN',light:'light',ok:'tradeable',deep:'deep'}[L.band] : '';
    pill.className='fillpill '+(L.band==='thin'?'part':L.band?'done':'');
    if(L.band==='thin') pill.style.color='var(--brick)'; else pill.style.color='';
  }
  const ff=$('ff-liq');
  if(ff) ff.innerHTML=['vol','hi52','lo52'].map(k=>{
    const on=d(CUR)[k]!==undefined&&d(CUR)[k]!=='';
    return `<span class="fchip ${on?'on':''}">${on?'&#10003;':'&#9675;'} ${({vol:'shares traded',hi52:'52wk high',lo52:'52wk low'})[k]}</span>`;
  }).join('');
  if(!has(L.turn)){
    out.innerHTML=`<div class="liqrow"><span class="lbl">Traded value</span><b>—</b>
      <span style="color:var(--ink-3);font-size:12px">Paste the NSE daily price list in section 01 and this fills itself — the volume is in the last column.</span></div>`;
    return;
  }
  const words={
    thin:'Almost nothing changes hands. You may not be able to sell this at any sensible price when you want to. Treat the quoted price as indicative, not real.',
    light:'Thinly traded. A normal-sized order will move the price against you, going in and coming out.',
    ok:'Tradeable. A retail position goes in and out without drama.',
    deep:'Deep. You can move size without touching the price.'
  };
  let h=`<div class="liqbar">
    <div class="liqrow ${L.band==='thin'?'bad':L.band==='light'?'warn':'good'}">
      <span class="lbl">Traded all day</span><b>${fmtKES(L.turn)}</b>
      <span style="color:var(--ink-2);font-size:12.5px">${(L.vol||0).toLocaleString()} shares · ${words[L.band]}</span>
    </div>`;
  if(has(L.days)){
    const cls=L.days>10?'bad':L.days>2?'warn':'good';
    h+=`<div class="liqrow ${cls}">
      <span class="lbl">Days to get out</span><b>${L.days<0.1?'<1':L.days.toFixed(L.days<10?1:0)}</b>
      <span style="color:var(--ink-2);font-size:12.5px">selling ${fmtKES(n(DB.pos))} at ${EXIT_SHARE*100}% of a normal day's volume${L.days>10?' — that is a long time to be trapped in a falling market':L.days>2?', so plan the exit before the entry':''}</span>
    </div>`;
  } else if(has(L.turn)){
    h+=`<div class="liqrow"><span class="lbl">Days to get out</span><b>—</b>
      <span style="color:var(--ink-3);font-size:12.5px">Enter what you would put in, above, and this tells you how long it takes to leave.</span></div>`;
  }
  if(has(L.at52)){
    if(L.at52out){
      // price is outside the 52-week band the user gave, so the band is wrong, not the price
      const above=L.at52raw>100;
      h+=`<div class="liqrow bad"><span class="lbl">52-week range</span><b style="color:var(--brick)">does not fit</b>
        <span style="color:var(--ink-2);font-size:12.5px">You entered a range of ${fmt(L.lo,2)} to ${fmt(L.hi,2)}, but the price is ${fmt(n(d(CUR).price),2)} — ${above?'above the high':'below the low'} you gave. So one of them is stale or mistyped, most likely the 52-week figures. Re-paste the price list, or correct the high and low above. Until they agree, this counter's position in its range cannot be read.</span></div>`;
    } else {
      const where=L.at52>85?'near its 52-week high':L.at52<15?'near its 52-week low':'mid-range';
      h+=`<div class="liqrow"><span class="lbl">52-week range</span><b>${Math.round(L.at52)}%</b>
        <span style="color:var(--ink-2);font-size:12.5px">${fmt(L.lo,2)} to ${fmt(L.hi,2)} — trading ${where}. This says where it has been, not where it is going.</span>
        <div class="range" style="flex:1;min-width:90px"><i style="left:calc(${L.at52}% - 1px)"></i></div></div>`;
    }
  }
  out.innerHTML=h+'</div>';
}

/* ============ FLAGS ============ */
function flags(t){
  const c=d(t), r=ratios(t), out=[];
  const bad=(tag,txt)=>out.push({ok:0,tag,txt});
  const good=(tag,txt)=>out.push({ok:1,tag,txt});
  if(has(n(c.eps))&&n(c.eps)<=0) bad('Loss','The company is not making money per share. Every valuation ratio below is meaningless until that turns.');
  if(has(r.de)&&r.de>3&&!isBank(t)&&!isIns(t)) bad('Debt',`Borrowings are ${r.de.toFixed(1)}× equity. Lenders are ahead of you in the queue and a bad year could wipe out shareholders.`);
  if(has(r.cr)&&r.cr<1&&!isBank(t)&&!isIns(t)) bad('Cash',`Current ratio of ${r.cr.toFixed(2)} — short-term bills exceed short-term assets. Watch for a rights issue.`);
  if(has(r.pay)&&r.pay>100) bad('Dividend',`Paying out ${r.pay.toFixed(0)}% of earnings. That's coming out of reserves, and it can't hold.`);
  if(has(r.rg)&&r.rg<-5) bad('Shrinking',`Revenue down ${Math.abs(r.rg).toFixed(1)}% on last year. Find out whether it's the company or the whole sector.`);
  if(has(r.roe)&&r.roe<0) bad('Returns','Negative return on equity — the business is destroying capital, not building it.');
  if(has(r.yld)&&r.yld>14) bad('Yield trap',`A ${r.yld.toFixed(1)}% yield usually means the market expects the dividend to be cut, not that it's a bargain.`);
  if(has(r.npl)&&r.npl>15) bad('Bad loans',`${r.npl.toFixed(1)}% of the loan book is non-performing. Provisions will eat the profit.`);
  if(has(r.car)&&r.car<10.5) bad('Capital',`Capital adequacy at ${r.car.toFixed(1)}% is at or below the CBK minimum. Expect a capital raise.`);
  if(has(r.combined)&&r.combined>105) bad('Underwriting',`Combined ratio of ${r.combined.toFixed(0)}% — it loses money on the insurance itself and depends on investment returns.`);
  if(has(r.pe)&&r.pe>0&&r.pe<6&&has(r.roe)&&r.roe>12) good('Cheap',`P/E of ${r.pe.toFixed(1)} on a ${r.roe.toFixed(0)}% return on equity. Either the market has missed something or it knows something. Find out which.`);
  if(has(r.yld)&&r.yld>=5&&r.yld<=11&&has(r.pay)&&r.pay<75) good('Income',`${r.yld.toFixed(1)}% yield covered ${(100/r.pay).toFixed(1)}× by earnings. Looks payable.`);
  if(has(r.rg)&&r.rg>12&&has(r.marg)&&r.marg>10) good('Growing',`Revenue up ${r.rg.toFixed(1)}% and still holding a ${r.marg.toFixed(1)}% net margin. Growth that isn't being bought.`);
  if(!c.asOf) bad('Stale?','No price date entered. A P/E built on last year\'s price is a story about last year.');
  const evs=(DB.evidence[t]||[]).length;
  if(!evs) bad('Thin file','No evidence filed. The score is running on arithmetic alone, and the 10% you gave qualitative work is sitting empty.');
  return out;
}

