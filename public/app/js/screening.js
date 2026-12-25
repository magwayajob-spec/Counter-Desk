/* ============ THE SHORTLIST ============
   "Show me the fast growing ones" is the most dangerous question in investing, because
   growth is the thing people pay most eagerly and most carelessly for. A counter growing
   earnings 40% a year on a P/E of 60 is not an opportunity, it is a bet that the growth
   continues long enough to justify a price that already assumes it will.

   So this never shows growth on its own. Every row carries what you PAY for that growth
   and whether you could GET OUT, side by side, and the default lens is not "fastest" but
   "growing and not yet priced for it".

   It also ranks only counters YOU have filled in. It cannot see the board, it can only
   see your work — which means the ranking is as incomplete as your data, and it says so.
   There is no built-in list of good companies here on purpose: a hardcoded shortlist would
   go stale, and picking your shares for you is the one job this desk refuses. */
let SCREEN='gap', SHOWTHIN=false;
const SCREENS=[
  {k:'gap',   l:'Growing, and not yet priced for it',
   note:'Earnings growing, and still trading below what the returns justify. The rare and useful combination: the growth is real and the market has not fully charged you for it. This is the lens worth starting from.'},
  {k:'growth',l:'Growing fastest',
   note:'Sorted purely by earnings growth, with what you pay for it in the next column. Read the two together. One year of growth is also noise: a single good year after a bad one looks spectacular and means little.'},
  {k:'beat',  l:'Beats a T-bill by most',
   note:'Net dividend plus the growth the business can fund from its own retained earnings, measured against the risk-free rate. This is the only comparison that decides whether owning shares beat doing nothing.'},
  {k:'income',l:'Pays the best dividend it can keep paying',
   note:'Not sorted by headline yield, deliberately. The biggest yields on any exchange are usually the most dangerous, because a yield goes up when the price collapses and the highest payers are often the companies about to stop paying. This ranks the dividend you actually receive, after the withholding tax, against the T-bill, and then discounts it by how much room the company has left. A 12% yield paid out of 110% of earnings scores below a 7% yield paid out of half.'},
  {k:'roe',   l:'Earns most on its capital',
   note:'Return on equity: how much profit the business makes from each shilling of book value. High and durable ROE is the engine behind growth that does not need new money to happen.'}
];
function screenRows(){
  const out=[];
  allCounters().forEach(c=>{
    const t=c[0]; if(isFX(t)) return;
    const r=ratios(t), L=liquidity(t), E=expectedReturn(t);
    const j=(coe()>grow()&&has(r.roe))?justifiedPB(r.roe):null;
    const gap=(has(r.pb)&&has(j)&&j>0)?(j-r.pb)/j*100:null;   // % below what returns justify
    const dps=n(d(t).dps);
    const row={t, nm:c[1], sec:c[2], eg:r.eg, rg:r.rg, roe:r.roe, pe:r.pe, pb:r.pb,
               j, gap, beat:(E&&has(rf()))?E.er-rf():null,
               ny:netYield(t), gross:r.yld, pay:r.pay, at52:L.at52,
               cov:(has(r.eps)&&has(dps)&&dps>0)?r.eps/dps:null,
               thin:L.band==='thin', turn:L.turn, score:verdict(t).score};
    // only counters with something to rank on
    if([row.eg,row.roe,row.beat,row.gap,row.ny].some(x=>has(x))) out.push(row);
  });
  return out;
}
/* Income quality, not headline yield. Three things decide whether a dividend is worth
   anything: how much reaches you after tax, whether it beats the risk-free rate, and
   whether the company can keep paying it. The third is the one a naive screen ignores. */
function incomeScore(x){
  if(!has(x.ny)||x.ny<=0) return null;
  const beats=x.ny-rf();
  const base=scale(beats,[[-6,3],[-3,12],[0,32],[1,46],[2.5,63],[4,77],[6,89],[9,96]]);
  // headroom: what is left after the dividend. Unknown payout sits mid, not optimistic.
  const room = has(x.pay) ? Math.max(0,Math.min(1,(100-x.pay)/45)) : 0.5;
  let sc = base*(0.55+0.45*room);
  if(has(x.pay)&&x.pay>100) sc*=0.4;                      // paying out of capital
  if(has(x.at52)&&x.at52<20&&beats>1) sc*=0.75;           // yield flattered by a fallen price
  return sc;
}
function incomeWarn(x){
  const w=[];
  if(has(x.pay)&&x.pay>100) w.push('paying out more than it earns, which cannot continue');
  else if(has(x.pay)&&x.pay>85) w.push('paying out almost everything, so nothing is left for a bad year');
  if(has(x.at52)&&x.at52<20&&has(x.ny)&&x.ny-rf()>1) w.push('the yield looks big mainly because the price has fallen to the bottom of its year');
  if(has(x.cov)&&x.cov<1.1) w.push('earnings barely cover the dividend');
  if(has(x.ny)&&x.ny<rf()) w.push('a Treasury bill pays more than this, with no company risk');
  return w;
}
function screenSort(rows,k){
  const by={
    growth:x=>has(x.eg)?x.eg:-1e9,
    roe:   x=>has(x.roe)?x.roe:-1e9,
    beat:  x=>has(x.beat)?x.beat:-1e9,
    income:x=>{const v=incomeScore(x); return v===null?-1e9:v;},
    gap:   x=>(has(x.gap)&&has(x.eg)&&x.eg>0)?x.gap:-1e9
  }[k];
  return rows.filter(x=>by(x)>-1e8).sort((a,b)=>by(b)-by(a)).slice(0,12);
}
function setScreen(k){ SCREEN=k; drawScreen(); }
function drawScreen(){
  const box=$('screenOut'); if(!box) return;
  const all=screenRows();
  let rows=screenSort(all,SCREEN);
  if(!SHOWTHIN){
    const okay=rows.filter(x=>!x.thin), thin=rows.filter(x=>x.thin);
    rows=okay.concat(thin);           // demoted, not hidden: you can still see them
  }
  const cfg=SCREENS.find(x=>x.k===SCREEN)||SCREENS[0];
  const filled=allCounters().filter(c=>Object.keys(d(c[0])).some(f=>!['price','asOf','vol','hi52','lo52'].includes(f))).length;
  const head=$('dScreenR'); if(head) head.textContent=`${filled} of ${allCounters().length} counters have figures`;
  $('screenTabs').innerHTML=SCREENS.map(x=>
    `<button class="fchip ${x.k===SCREEN?'on':''}" onclick="setScreen('${x.k}')" aria-pressed="${x.k===SCREEN}"
       style="cursor:pointer;border:1px solid ${x.k===SCREEN?'var(--bottle)':'var(--rule)'};background:none;font-family:inherit">${esc(x.l)}</button>`).join('');
  if(!rows.length){
    box.innerHTML=`<p class="calnote" style="text-align:left">${filled<2
      ? 'Nothing to rank yet. This sorts counters <b>you</b> have filled in, so it stays empty until there are a few. The quickest route is the bulk figures paste in section 02: one broker table fills EPS, dividend and book value across the whole board at once.'
      : 'None of your counters have what this particular lens needs. Earnings growth needs EPS for two years running; the value gap needs return on equity and book value.'}</p>`;
    return;
  }
  const fmtpc=(v,d0)=>has(v)?`${v>=0?'+':''}${fmt(v,d0===undefined?1:d0)}%`:'—';
  box.innerHTML=`
    <p class="calnote" style="text-align:left;margin:0 0 10px">${esc(cfg.note)}</p>
    <table class="tbl"><thead><tr>
      <th>Counter</th>
      <th class="num">Earnings growth</th>
      <th class="num">What you pay</th>
      <th class="num">vs justified</th>
      <th class="num">Beats T-bill</th>
      <th>Exit</th></tr></thead><tbody>
    ${rows.map(x=>`<tr onclick="jump('${x.t}')" style="cursor:pointer${x.thin?';background:rgba(232,112,94,.07)':''}" tabindex="0"
        onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();jump('${x.t}')}"
        aria-label="${esc(x.nm)}, earnings growth ${has(x.eg)?fmt(x.eg,0)+' percent':'unknown'}${has(x.pe)?', price to earnings '+fmt(x.pe,1):''}${x.thin?', too thin to exit':''}">
      <td><b>${x.t}</b> <span style="color:var(--ink-3);font-weight:400">${esc(x.nm.slice(0,22))}</span></td>
      <td class="num" style="color:${has(x.eg)?(x.eg>0?'var(--bottle-lite)':'var(--brick)'):'var(--ink-3)'}">${fmtpc(x.eg,0)}</td>
      <td class="num">${has(x.pe)?fmt(x.pe,1)+'&times; earnings':has(x.pb)?fmt(x.pb,2)+'&times; book':'—'}</td>
      <td class="num" style="color:${has(x.gap)?(x.gap>0?'var(--bottle-lite)':'var(--ochre-lite)'):'var(--ink-3)'}">${has(x.gap)?(x.gap>0?fmt(x.gap,0)+'% below':fmt(-x.gap,0)+'% above'):'—'}</td>
      <td class="num" style="color:${has(x.beat)?(x.beat>=0?'var(--bottle-lite)':'var(--brick)'):'var(--ink-3)'}">${has(x.beat)?fmtpc(x.beat):'—'}</td>
      <td>${x.thin?`<span style="color:var(--brick);font-size:11.5px">thin</span>`:has(x.turn)?`<span style="color:var(--ink-3);font-size:11.5px">${fmtKES(x.turn)}</span>`:'<span style="color:var(--ink-3)">—</span>'}</td>
    </tr>`).join('')}
    </tbody></table>
    ${all.some(x=>x.thin)?`<div class="btnrow" style="margin-top:9px">
      <button class="ghost" onclick="SHOWTHIN=!SHOWTHIN;drawScreen()" style="font-size:12px;padding:4px 10px">
        ${SHOWTHIN?'Put untradeable counters back at the bottom':'Rank purely by the number, ignoring whether you could sell'}</button>
      <span style="font-size:12px;color:var(--ink-3)">${SHOWTHIN?'Ranking ignores the exit right now.':'Counters you could not sell are shaded and pushed below the rest.'}</span></div>`:''}
    ${rows.some(x=>x.thin)?`<div class="chk" style="margin-top:10px"><b style="color:var(--brick)">Some of these you cannot leave</b>
      <div>The rows marked thin trade so little that the quoted price is close to fiction. A counter growing fast that you cannot sell is not an opportunity, it is a trap with good headlines.</div></div>`:''}
    <div class="chk soft" style="margin-top:10px"><b>Before you act on any of this</b>
      <div>This ranks <b>${filled} counters you have filled in</b>, not the market. Anything you have not entered cannot appear, so the top of this list may simply be the part of the board you happened to research first.
      Past growth is also not future growth: last year's number tells you what happened, not what happens next, and a single strong year after a weak one flatters the arithmetic.
      Treat this as a list of things to <b>go and read about</b>, never as a list of things to buy.</div></div>`;
}

/* ============ WHAT IS THE SCORE ACTUALLY RESTING ON? ============
   The score is computed to a decimal from three numbers you made up: the T-bill you typed,
   the premium you demand, and the growth you assume forever. The desk already refuses to
   hide uncertainty about MISSING data. This does the same for uncertainty about SUPPLIED
   data, which is the bigger risk, because a guess looks exactly like a fact once it is in
   a field.

   Method: hold everything else still, swing one assumption across a plausible band, and
   record how far the score moves. Sorted longest bar first. If the score crosses a
   decision line inside the band, you do not have a decision, you have a bet on that guess.

   The ranges are deliberately wide and are stated on screen, because a sensitivity chart
   with hidden bounds is just another number to trust. */
const FLEX=[
  {k:'rf',   l:'The T-bill rate',      lo:7,  hi:16, unit:'%',
   why:'What the government pays you for taking no risk at all. It moves with every weekly auction, and everything here is priced against it.'},
  {k:'erp',  l:'Your risk premium',    lo:4,  hi:12, unit:'%',
   why:'The extra you demand for owning a business instead of a bill. This is a preference, not a fact, and reasonable people sit anywhere in this band.'},
  {k:'grow', l:'Growth, forever',      lo:2,  hi:8,  unit:'%',
   why:'The rate you assume the business compounds at at for ever. Small changes here move the justified price a long way, which is exactly why it deserves suspicion.'}
];
function flexScore(t,over,which){
  const save={rf:DB.rf,erp:DB.erp,grow:DB.grow};
  try{
    Object.assign(DB,over);
    // the residual-income model needs g below the cost of equity or it divides by ~zero
    const r=coe();
    if(n(DB.grow)!==''&&has(n(DB.grow))&&n(DB.grow)>=r-0.5) DB.grow=Math.max(0,r-1);
    if(which==='value'){ const b=blockBand(valueParts(t)); return b.pt; }
    return verdict(t).score;
  } catch(e){ return null; }
  finally{ Object.assign(DB,save); }
}
function tornado(t){
  const base=verdict(t).score;
  if(base===null) return null;
  const coePinned=has(n(DB.coe));
  const rows=FLEX.map(f=>{
    const a=flexScore(t,{[f.k]:f.lo}), b=flexScore(t,{[f.k]:f.hi});
    if(a===null||b===null) return null;
    const lo=Math.min(a,b), hi=Math.max(a,b);
    // and the same swing measured on the valuation block alone, which is the only place
    // these assumptions actually operate
    const va=flexScore(t,{[f.k]:f.lo},'value'), vb=flexScore(t,{[f.k]:f.hi},'value');
    const vSwing=(va===null||vb===null)?null:Math.abs(vb-va);
    return {...f, atLo:a, atHi:b, lo, hi, swing:hi-lo, vSwing,
            muted: coePinned && (f.k==='rf'||f.k==='erp')};
  }).filter(Boolean).sort((x,y)=>y.swing-x.swing);
  const widest=rows.length?rows[0].swing:0;
  const total={lo:Math.min(...rows.map(r=>r.lo),base), hi:Math.max(...rows.map(r=>r.hi),base)};
  const vWidest=Math.max(0,...rows.map(r=>r.vSwing||0));
  return {base,rows,widest,total,coePinned,vWidest};
}
function drawTornado(){
  const box=$('tornOut'); if(!box) return;
  const T=tornado(CUR);
  const head=$('dTornR');
  if(!T){
    if(head) head.textContent='nothing to test';
    box.innerHTML=`<p class="calnote" style="text-align:left">Nothing scored yet, so there is nothing to stress. Fill a counter in and this shows how much of the answer rests on numbers you chose rather than numbers you found.</p>`;
    return;
  }
  const X=v=>4+(Math.max(0,Math.min(100,v))/100)*92;
  if(head) head.textContent=`score swings ${Math.round(T.total.hi-T.total.lo)} points`;
  const crosses=T.rows.filter(r=>r.lo<50&&r.hi>=50);
  box.innerHTML=`
    <div style="display:flex;align-items:baseline;gap:12px;margin-bottom:12px">
      <span style="font-family:var(--f-mono);font-size:30px;font-weight:600">${Math.round(T.base)}</span>
      <span style="font-size:12.5px;color:var(--ink-2);line-height:1.5">is the score on the assumptions you have set. Swing them across the bands below and it lands anywhere from
        <b style="color:var(--ochre-lite)">${Math.round(T.total.lo)}</b> to <b style="color:var(--ochre-lite)">${Math.round(T.total.hi)}</b>.</span>
    </div>
    <div class="tornwrap" role="img" aria-label="How far the score moves when each assumption is swung across its range. ${T.rows.map(r=>`${r.l}: ${Math.round(r.lo)} to ${Math.round(r.hi)}`).join('. ')}.">
      ${T.rows.map(r=>{
        const w=Math.max(0.8,X(r.hi)-X(r.lo));
        const col=r.muted?'var(--ink-3)':r.swing>=15?'var(--brick)':r.swing>=6?'var(--ochre)':'var(--bottle)';
        return `<div class="tornrow">
          <div class="tornlab">${esc(r.l)}<em>${r.lo}${r.unit} &rarr; ${r.hi}${r.unit}</em></div>
          <div class="torntrack">
            <i style="left:${X(r.lo)}%;width:${w}%;background:${col};opacity:${r.muted?.35:.85}"></i>
            <b style="left:${X(T.base)}%"></b>
          </div>
          <div class="tornnum" style="color:${col}">${r.swing<0.5?'&mdash;':'&plusmn;'+Math.round(r.swing/2)}</div>
        </div>`;
      }).join('')}
      <div class="tornaxis"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div>
    </div>
    ${T.coePinned?`<div class="chk" style="margin-top:10px"><b style="color:var(--ochre-lite)">Two of these are switched off</b>
      <div>You have typed a cost of equity by hand, so the T-bill and your premium no longer feed it and the desk cannot show their effect. That is a legitimate choice, but it means the single most important input on the page is now a fixed number rather than one that tracks the market. Clear the cost of equity field in section 02 to let it follow the T-bill again.</div></div>`:''}
    ${(T.vWidest>=12 && T.total.hi-T.total.lo<10)?`<div class="chk" style="margin-top:10px"><b style="color:var(--ochre-lite)">The total is steadier than it looks</b>
      <div>Your assumptions barely move the overall score, but that is dilution, not safety: they only touch valuation, which is 30% of the total, while financial health, sector standing and the facts do not depend on them at all. Measured on the valuation block alone, these assumptions swing it by about <b>${Math.round(T.vWidest)} points</b>. If you are buying this because it looks cheap, that is the number that matters.</div></div>`:''}
    ${crosses.length?`<div class="chk" style="margin-top:10px"><b style="color:var(--brick)">This is a bet on ${esc(crosses[0].l.toLowerCase())}, not a decision</b>
      <div>Swinging ${esc(crosses[0].l.toLowerCase())} alone takes this counter from ${Math.round(crosses[0].lo)} to ${Math.round(crosses[0].hi)}, across the line between a poor case and a decent one. The answer is not really about the company. It is about a number you chose, and you should be honest with yourself about how confident you are in it.</div></div>`
      :`<div class="chk soft" style="margin-top:10px;background:rgba(63,185,138,.08);border-left-color:var(--bottle)">
        <b style="color:var(--bottle-lite)">Holds up</b><div>No single assumption changes the result across its plausible range. The answer is coming from the company's own figures rather than from what you assumed, which is what you want.</div></div>`}
    <p class="calnote" style="text-align:left;margin-top:10px">${esc(T.rows[0].l)} matters most here: ${esc(T.rows[0].why)}</p>`;
}

