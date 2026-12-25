/* ============ RATIOS ============ */
/* Two ways in. Either you have the raw figures and we work the ratio out, or the site
   already printed the ratio and you just type it. MyStocks and African Markets publish
   P/E, P/B, yield and market cap outright — if you can read the ratio off the page you
   never needed EPS. A typed ratio always wins over a computed one. */
function ratios(t){
  const c = d(t), r = {};
  const price=n(c.price), dps=n(c.dps), epsPrev=n(c.epsPrev);
  const rev=n(c.rev), revPrev=n(c.revPrev), eq=n(c.eq), debt=n(c.debt);
  // sharesOf(CUR) here was a real bug: ratios(t) for any counter other than the selected
  // one borrowed the SELECTED counter's share count, so the same company returned a
  // different P/B depending on what you happened to be looking at. It corrupted every
  // cross-counter view — peer plots, sector medians, and now the screens below.
  const ca=n(c.ca), cl=n(c.cl), shares=sharesOf(t);
  // fill gaps from whatever else is present, before any ratio is taken
  let eps=n(c.eps), bvps=n(c.bvps), ni=n(c.ni);
  if(!has(eps)  && has(ni)   && has(shares) && shares>0) eps  = ni/shares;
  if(!has(ni)   && has(eps)  && has(shares))             ni   = eps*shares;
  if(!has(bvps) && has(eq)   && has(shares) && shares>0) bvps = eq/shares;
  r.derived = {eps:!has(n(c.eps))&&has(eps), bvps:!has(n(c.bvps))&&has(bvps), ni:!has(n(c.ni))&&has(ni)};
  const O=k=>{ const v=n(c['o_'+k]); return has(v)?v:null; };
  const pick=(k,calc)=>{ const o=O(k); if(o!==null){ r['typed_'+k]=true; return o; } return calc; };

  r.pe   = pick('pe',  (has(price)&&has(eps)&&eps>0) ? price/eps : (has(price)&&has(eps)&&eps<=0 ? -1 : null));
  r.pb   = pick('pb',  (has(price)&&has(bvps)&&bvps>0) ? price/bvps : null);
  r.yld  = pick('yld', (has(price)&&has(dps)&&price>0) ? dps/price*100 : null);
  r.roe  = pick('roe', (has(ni)&&has(eq)&&eq>0) ? ni/eq*100 : null);
  r.de   = pick('de',  (has(debt)&&has(eq)&&eq>0) ? debt/eq : null);
  r.marg = pick('marg',(has(ni)&&has(rev)&&rev>0) ? ni/rev*100 : null);
  r.rg   = pick('rg',  (has(rev)&&has(revPrev)&&revPrev>0) ? (rev-revPrev)/revPrev*100 : null);
  r.mcap = pick('mcap',(has(price)&&has(shares)&&conversion(t)) ? price*shares*conversion(t)/1000 : null); // KES bn
  // payout falls out of yield and P/E even with no EPS at all
  r.pay  = (has(dps)&&has(eps)&&eps>0) ? dps/eps*100
         : (has(r.yld)&&has(r.pe)&&r.pe>0) ? r.yld*r.pe : null;
  r.cr   = (has(ca)&&has(cl)&&cl>0) ? ca/cl : null;
  r.eg   = (has(eps)&&has(epsPrev)&&epsPrev>0) ? (eps-epsPrev)/epsPrev*100 : null;
  r.npl=n(c.npl); r.car=n(c.car); r.cti=n(c.cti); r.nim=n(c.nim);
  r.combined=n(c.cr_); r.solv=n(c.solv);
  r._eps=eps; r._bvps=bvps; r._ni=ni;
  return r;
}

/* piecewise-linear scoring, 0..100 */
function scale(v, pts){
  if(!has(v)) return null;
  if(v<=pts[0][0]) return pts[0][1];
  if(v>=pts[pts.length-1][0]) return pts[pts.length-1][1];
  for(let i=0;i<pts.length-1;i++){
    const [x1,y1]=pts[i],[x2,y2]=pts[i+1];
    if(v>=x1&&v<=x2) return y1+(v-x1)/(x2-x1)*(y2-y1);
  }
  return null;
}
const S = {
  de:  [[0,100],[.3,94],[.6,84],[1,68],[1.5,52],[2,40],[3,22],[5,4],[8,0]],
  cur: [[.4,0],[.8,28],[1,45],[1.3,70],[1.8,93],[2.5,95],[4,78],[7,58]],
  marg:[[-25,0],[-5,15],[0,28],[4,48],[8,64],[13,79],[20,91],[32,100]],
  roe: [[-15,0],[-2,15],[0,25],[6,42],[12,64],[18,82],[25,94],[35,100]],
  rg:  [[-25,0],[-10,18],[-2,35],[0,44],[4,58],[9,73],[16,86],[28,97],[45,100]],
  eg:  [[-40,0],[-15,18],[-3,38],[0,47],[8,64],[18,80],[32,92],[55,100]],
  pe:  [[.5,52],[2,84],[4,94],[7,88],[10,77],[14,63],[19,47],[26,30],[38,13],[60,2]],
  pb:  [[.15,72],[.4,90],[.7,88],[1,79],[1.4,67],[2,52],[3,34],[5,15],[9,2]],
  yld: [[0,12],[1,28],[2.5,46],[4,64],[5.5,78],[7,89],[9,94],[12,84],[16,60],[22,32]],
  pay: [[0,32],[15,58],[30,79],[45,92],[60,88],[75,70],[90,46],[110,20],[160,2]],
  npl: [[1,100],[3,92],[5,82],[8,66],[12,47],[18,27],[28,8],[45,0]],
  car: [[7,0],[10.5,32],[12.5,58],[14.5,76],[17,88],[21,95],[28,97]],
  cti: [[28,100],[35,93],[45,79],[52,66],[60,50],[70,32],[82,12],[95,1]],
  nim: [[1,15],[2.5,34],[4,54],[5.5,70],[7,83],[9,92],[12,88],[16,68]],
  comb:[[70,98],[85,92],[95,78],[100,60],[105,40],[112,22],[125,6],[145,0]],
  solv:[[80,0],[100,35],[130,62],[160,80],[200,92],[280,96]]
};

/* health block — sector aware */
function healthParts(t){
  const r = ratios(t), p = [];
  const add=(k,l,v,sc,fmt)=>p.push({k,l,v,sc,fmt});
  if(isBank(t)){
    add('roe','Return on equity',r.roe,scale(r.roe,S.roe),v=>v.toFixed(1)+'%');
    add('npl','Bad loans',r.npl,scale(r.npl,S.npl),v=>v.toFixed(1)+'%');
    add('car','Capital adequacy',r.car,scale(r.car,S.car),v=>v.toFixed(1)+'%');
    add('cti','Cost to income',r.cti,scale(r.cti,S.cti),v=>v.toFixed(1)+'%');
    add('nim','Interest margin',r.nim,scale(r.nim,S.nim),v=>v.toFixed(1)+'%');
    add('eg','Earnings growth',r.eg,scale(r.eg,S.eg),v=>v.toFixed(1)+'%');
    add('rg','Income growth',r.rg,scale(r.rg,S.rg),v=>v.toFixed(1)+'%');
  } else if(isIns(t)){
    add('roe','Return on equity',r.roe,scale(r.roe,S.roe),v=>v.toFixed(1)+'%');
    add('comb','Combined ratio',r.combined,scale(r.combined,S.comb),v=>v.toFixed(1)+'%');
    add('solv','Solvency',r.solv,scale(r.solv,S.solv),v=>v.toFixed(0)+'%');
    add('marg','Net margin',r.marg,scale(r.marg,S.marg),v=>v.toFixed(1)+'%');
    add('rg','Premium growth',r.rg,scale(r.rg,S.rg),v=>v.toFixed(1)+'%');
    add('eg','Earnings growth',r.eg,scale(r.eg,S.eg),v=>v.toFixed(1)+'%');
  } else {
    add('de','Debt to equity',r.de,scale(r.de,S.de),v=>v.toFixed(2)+'×');
    add('cur','Current ratio',r.cr,scale(r.cr,S.cur),v=>v.toFixed(2)+'×');
    add('marg','Net margin',r.marg,scale(r.marg,S.marg),v=>v.toFixed(1)+'%');
    add('roe','Return on equity',r.roe,scale(r.roe,S.roe),v=>v.toFixed(1)+'%');
    add('rg','Revenue growth',r.rg,scale(r.rg,S.rg),v=>v.toFixed(1)+'%');
    add('eg','Earnings growth',r.eg,scale(r.eg,S.eg),v=>v.toFixed(1)+'%');
  }
  return p;
}
/* ---------- valuation ----------
   The old version scored P/E on a fixed curve where 4x = 94/100. That rewarded cheapness
   for its own sake, which is exactly how you build a machine that buys value traps — and
   then it printed a value-trap warning underneath a score it had just generated by
   rewarding one. The contradiction was in the design, not the wording.

   The fix is to stop asking "is it cheap" and start asking "is it cheap for what it is".
   Residual income / Gordon gives the anchor: a company earning ROE on its book, growing at
   g, discounted at r, is worth  P/B = (ROE - g) / (r - g).  So 25% ROE justifies a very
   different multiple from 8% ROE, and paying 1.5x book is a bargain in one case and a
   mistake in the other. Score the gap between what you pay and what the returns justify.

   r and g are yours to set — they are judgements, not facts, and the defaults are just a
   starting point for Kenya (a ~9% risk-free rate plus an equity premium). Change them
   and watch the scores move; that movement is the honest part. */
/* ---------- the hurdle ----------
   The number that was missing from this whole desk. You are never choosing between a
   counter and nothing — you are choosing between a counter and a 364-day Treasury bill
   paying about 9%, guaranteed, off your phone, with no research and no exit risk. A 5%
   dividend yield does not beat that. It loses to it, slowly, while feeling like investing.

   So: every valuation here is measured against the risk-free rate, and the cost of equity
   is DERIVED from it rather than being a number I typed months ago. Move the T-bill rate
   and watch every score move. That is correct — when the government pays more, shares are
   worth less, and a tool that hides that is lying by omission. */
/* The T-bill is the number everything else is priced against, and it is auctioned every
   week. A rate you typed in March is not a risk-free rate in July, it is a memory. The
   desk cannot fetch CBK itself (no cross-origin access), so the next best thing is to
   never let the number sit there looking authoritative without saying how old it is. */
const RF_DEFAULT=8.99, RF_DEFAULT_ASOF='2026-11-23';
function rf(){ const v=n(DB.rf); return has(v)?v:RF_DEFAULT; }   // 364-day T-bill, %
function rfAgeDays(){
  const set=DB.rfSet||null;
  const from=set||RF_DEFAULT_ASOF;
  const d0=new Date(from+'T00:00:00'), now=new Date();
  if(isNaN(d0)) return null;
  return Math.max(0, Math.floor((now-d0)/86400000));
}
function rfIsYours(){ return !!DB.rfSet && has(n(DB.rf)); }
function rfStale(){
  const a=rfAgeDays();
  if(a===null) return 'unknown';
  if(a<=7) return 'fresh';
  if(a<=30) return 'ageing';
  if(a<=90) return 'old';
  return 'stale';
}
function erp(){ const v=n(DB.erp); return has(v)?v:8; }       // equity risk premium, %
function coe(){ const v=n(DB.coe); return has(v)?v:(rf()+erp()); }
function grow(){ const v=n(DB.grow); return has(v)?v:5; }

/* ---------- what it actually costs you ----------
   Round-trip on the NSE is 2.5-4% for a retail-sized trade, dividends are docked 5% before
   they reach you, and the CDSC bills about KES 1,200 a year to hold the account. A desk
   that quotes gross yields is quoting a number you will never receive. */
const LEVIES=0.16;                                            // CMA 0.14 + NSE + CDSC, roughly
function comm(){ const v=n(DB.comm); return has(v)?v:1.8; }   // broker commission each way, %
function wht(){ const v=n(DB.wht); return has(v)?v:5; }       // dividend withholding, resident
function roundTrip(){ return 2*(comm()+LEVIES); }
function netYield(t){ const r=ratios(t); return has(r.yld)? r.yld*(1-wht()/100) : null; }
/* growth you can fund out of retained earnings, rather than growth you hope for */
function sustGrowth(t){
  const r=ratios(t);
  if(!has(r.roe)) return null;
  const pay = has(r.pay) ? Math.min(100,Math.max(0,r.pay)) : null;
  if(pay===null) return null;
  return r.roe*(1-pay/100);
}
/* A 200% payout is paid out of reserves and cannot repeat, so it must not be counted as
   return. Cap the dividend at what earnings cover; a loss-maker has no earnings-backed
   return to estimate at all. */
function sustNetYield(t){
  const r=ratios(t), ny=netYield(t);
  if(ny===null) return null;
  if(r.pe===-1) return 0;
  if(has(r.pay) && r.pay>100) return ny*100/r.pay;
  return ny;
}
function expectedReturn(t){
  const r=ratios(t);
  if(r.pe===-1) return null;                       // loss-making: nothing to estimate, not "0%"
  const ny=sustNetYield(t), g=sustGrowth(t), raw=netYield(t);
  if(ny===null && g===null) return null;
  const capped=has(raw)&&has(ny)&&raw-ny>0.005;
  return {er:(ny||0)+(g||0), ny, g, assumedZeroGrowth:g===null, capped, payout:r.pay, rawNy:raw};
}
function breakEvenYears(t){
  const ny=sustNetYield(t);
  if(!has(ny)||ny<=0) return null;
  return roundTrip()/ny;
}
function justifiedPB(roe){
  const r=coe(), g=grow();
  if(!has(roe) || r<=g) return null;
  return Math.max(0.05, (roe-g)/(r-g));
}
function valueParts(t){
  const r=ratios(t);
  const jpb=justifiedPB(r.roe);
  const out=[];
  // P/B against what the returns justify, not against a number I picked
  let pbScore=null, pbNote='';
  if(has(r.pb)&&has(jpb)&&r.pb>0){
    const ratio=jpb/r.pb;   // >1 = paying less than the returns justify
    pbScore=scale(ratio,[[0.3,2],[0.5,14],[0.75,38],[0.9,50],[1,62],[1.25,78],[1.6,90],[2.5,97],[4,99]]);
    pbNote = ratio>=1.25?'cheap for these returns':ratio<=0.8?'dear for these returns':'about right for these returns';
  } else if(has(r.pb)){
    pbScore=scale(r.pb,S.pb);   // no ROE yet: fall back to the blunt curve
    pbNote='no ROE yet, so this is the crude read';
  }
  out.push({k:'pb',l:'Price to book',v:r.pb,sc:pbScore,fmt:v=>v.toFixed(2)+'×',note:pbNote,jpb});
  // P/E against the sector, when there is a sector to speak of; otherwise the old curve
  const sec=sectorOf(t);
  const peers=allCounters().filter(c=>c[2]===sec).map(c=>ratios(c[0]).pe).filter(x=>has(x)&&x>0);
  let peScore=null, peNote='';
  if(r.pe===-1){ peScore=0; peNote='loss-making, so there is no multiple to speak of'; }
  else if(has(r.pe)&&peers.length>=3){
    const better=peers.filter(x=>x>r.pe).length;
    const pct=better/peers.length*100;   // cheaper than this % of the sector
    peScore=30+pct*0.55;                // percentile, damped: cheapest is not automatically best
    peNote=`cheaper than ${Math.round(pct)}% of ${sec}`;
    if(has(r.roe)&&r.roe<8&&pct>60){ peScore=Math.min(peScore,45); peNote+=' — but on weak returns, which is what a trap looks like'; }
  }
  else if(has(r.pe)){ peScore=scale(r.pe,S.pe); peNote=peers.length?'too few peers to rank against':'no peers with figures yet'; }
  out.push({k:'pe',l:'Price to earnings',v:r.pe,sc:peScore,fmt:v=>v===-1?'loss':v.toFixed(1)+'×',note:peNote});
  // Total return against the risk-free rate. Not "is the yield nice" but "does this beat
  // a Treasury bill", which is the only comparison that was ever real. 1.0x = ties a T-bill.
  const E=expectedReturn(t), rfv=rf();
  let retScore=null, retNote='', retVal=null;
  if(E && rfv>0){
    retVal=E.er;
    retScore=scale(E.er/rfv,[[0,3],[0.4,16],[0.7,32],[0.9,44],[1,54],[1.25,70],[1.6,84],[2.2,94],[3.5,99]]);
    const vs=E.er-rfv;
    retNote = (vs>=0?`beats the ${fmt(rfv,1)}% T-bill by ${fmt(vs,1)} points`:`LOSES to a ${fmt(rfv,1)}% T-bill by ${fmt(-vs,1)} points`)
      + (E.assumedZeroGrowth?' — growth unknown, so this assumes none':'');
  }
  out.push({k:'ret',l:'Return vs a T-bill',v:retVal,sc:retScore,fmt:v=>v.toFixed(1)+'%',note:retNote});
  out.push({k:'pay',l:'Payout ratio',v:r.pay,sc:scale(r.pay,S.pay),fmt:v=>v.toFixed(0)+'%',note:''});
  return out;
}
function avg(a){ const x=a.filter(v=>v!==null&&isFinite(v)); return x.length?x.reduce((p,c)=>p+c,0)/x.length:null; }
function med(a){ const x=a.filter(v=>v!==null&&isFinite(v)).sort((p,q)=>p-q); if(!x.length)return null;
  const m=Math.floor(x.length/2); return x.length%2?x[m]:(x[m-1]+x[m])/2; }

/* A block's score is the mean of the metrics we actually have. The ones we don't have
   could be anything, so bound them: every missing metric at 0 gives the floor, at 100
   gives the ceiling. Fill them all and floor meets ceiling. That gap IS the honesty —
   printing 90/100 off six of twelve measures was never a measurement, it was a guess
   wearing a decimal point. */
function blockBand(parts){
  const sc=parts.map(x=>x.sc), known=sc.filter(x=>x!==null&&isFinite(x));
  const n=sc.length; if(!n) return {pt:null,lo:0,hi:100,known:0,all:0};
  const sum=known.reduce((a,b)=>a+b,0), miss=n-known.length;
  return {pt: known.length?sum/known.length:null, lo:sum/n, hi:(sum+100*miss)/n, known:known.length, all:n};
}
/* A percentile against two peers is not the same measurement as one against ten, but it
   looks identical on screen. So shrink it toward neutral by how much company it has. */
function peerConfidence(n){ return Math.max(0, Math.min(1, (n-1)/5)); }
function coreScore(t){
  const h=avg(healthParts(t).map(x=>x.sc)), v=avg(valueParts(t).map(x=>x.sc));
  if(h===null&&v===null) return null;
  if(h===null) return v; if(v===null) return h;
  return h*0.57+v*0.43;
}
function sectorRankScore(t){
  const sec=sectorOf(t);
  const peers=allCounters().filter(c=>c[2]===sec).map(c=>c[0]);
  const scored=peers.map(p=>({t:p,s:coreScore(p)})).filter(x=>x.s!==null);
  if(scored.length<2) return {sc:null,rank:null,of:scored.length,conf:0,raw:null};
  scored.sort((a,b)=>b.s-a.s);
  const i=scored.findIndex(x=>x.t===t);
  if(i<0) return {sc:null,rank:null,of:scored.length,conf:0,raw:null};
  const pct = scored.length===1?50:(1-i/(scored.length-1))*100;
  const conf = peerConfidence(scored.length);
  return {sc: 50+(pct-50)*conf, raw:pct, rank:i+1, of:scored.length, conf};
}
const WEIGHTS=[["health","Financial health","your #1",.40],["value","Valuation","#2",.30],["sector","Sector standing","#3",.20],["qual","Known facts","#4",.10]];

function verdict(t){
  const hb=blockBand(healthParts(t)), vb=blockBand(valueParts(t));
  const sr=sectorRankScore(t);
  const q=qualScore(t);
  const raw={health:hb.pt,value:vb.pt,sector:sr.sc,qual:q};
  let tot=0,wsum=0,skipped=[];
  WEIGHTS.forEach(([k,l,_,w])=>{ if(raw[k]===null){skipped.push(l);} else {tot+=raw[k]*w;wsum+=w;} });
  const score = wsum>0 ? tot/wsum : null;
  // floor and ceiling use FULL weights on purpose: this is what the score could turn out
  // to be once the gaps are filled, not what it looks like if we pretend they aren't there.
  // Missing-but-fillable and never-knowable are different, and conflating them makes the
  // range dishonest in the other direction. Safaricom is the only telecom on the board, so
  // its sector standing is not a gap you can close by working harder — it does not exist.
  // Widening the range forever for that would be noise. So: N/A blocks drop out and the
  // remaining weights renormalise. Blocks you could still fill keep their 0–100 of doubt.
  const sectorNA = allCounters().filter(c=>c[2]===sectorOf(t)).length < 2;
  const parts=[
    {w:.40, lo:hb.lo,               hi:hb.hi,                na:false},
    {w:.30, lo:vb.lo,               hi:vb.hi,                na:false},
    {w:.20, lo:sr.sc===null?0:sr.sc, hi:sr.sc===null?100:sr.sc, na:sectorNA},
    {w:.10, lo:q===null?0:q,        hi:q===null?100:q,       na:false}
  ].filter(x=>!x.na);
  const wR=parts.reduce((a,x)=>a+x.w,0)||1;
  const lo=parts.reduce((a,x)=>a+x.lo*x.w,0)/wR;
  const hi=parts.reduce((a,x)=>a+x.hi*x.w,0)/wR;
  return {score, raw, sr, skipped, wsum, lo, hi, spread:hi-lo, hb, vb, sectorNA};
}
function band(s){
  if(s===null) return {c:'off',t:'No data yet',i:0};
  if(s>=75) return {c:'b1',t:'Strong on these tests',i:1};
  if(s>=61) return {c:'b2',t:'Worth a closer look',i:2};
  if(s>=46) return {c:'b3',t:'Mixed picture',i:3};
  if(s>=31) return {c:'b4',t:'Stretched',i:4};
  return {c:'b5',t:'Weak on these tests',i:5};
}

