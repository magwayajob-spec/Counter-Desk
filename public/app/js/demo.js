/* A disposable, in-memory desk. All figures are invented for teaching. */
(function(){
  if(!window.CD_DEMO)return;
  // ticker, price, shares (millions), EPS, book/share, dividend, revenue, trend, sector metrics
  const samples=[
    ['SCOM',24,40000,2,5,1.2,370000,.08,{debt:90000,ca:85000,cl:76000}],
    ['EQTY',60,3800,12,65,4,185000,.12,{npl:9,car:18,cti:47,nim:7}],
    ['KCB',48,3200,10,72,3,165000,.04,{npl:16,car:17,cti:51,nim:6}],
    ['COOP',18,5800,3,19,1,82000,.06,{npl:12,car:19,cti:48,nim:5}],
    ['EABL',180,800,15,45,7,130000,-.03,{debt:42000,ca:39000,cl:44000}]
  ];
  const asOf='2025-12-31', round=x=>Math.round(x*100)/100;
  function seed(){
    const desk=hydrate({version:14,rf:9,rfSet:asOf});
    samples.forEach(([t,price,shares,eps,bvps,dps,rev,growth,metrics],i)=>{
      const rows=Array.from({length:5},(_,j)=>{
        const f=(1+growth)**-j, earnings=round(eps*f);
        return {y:2025-j,rev:Math.round(rev*f),ni:round(earnings*shares),eps:earnings,
          eq:Math.round(bvps*shares*f),dps:round(dps*f)};
      });
      desk.yrs[t]=cleanYrsOne({rows,asOf,note:'Fictional practice data'});
      const hist=[];
      for(let j=0;j<365;j++){
        const date=new Date(Date.UTC(2025,0,1+j));
        if([0,6].includes(date.getUTCDay()))continue;
        const p=round(price*(1+growth*(j-364)/365+.05*Math.sin((j-364)/(11+i))));
        hist.push({d:date.toISOString().slice(0,10),p,v:100000*(6-i)+(j%13)*5000});
      }
      desk.hist[t]=hist;
      const prices=hist.map(r=>r.p);
      desk.counters[t]={...metrics,price,shares,eps,bvps,dps,rev,ni:rows[0].ni,eq:rows[0].eq,
        epsPrev:rows[1].eps,revPrev:rows[1].rev,vol:hist.at(-1).v,asOf,period:'FY 2025',
        hi52:Math.max(...prices),lo52:Math.min(...prices)};
      desk.hold[t]={sh:[500,150,200,400,50][i],px:round(price*(.9+.04*i)),when:asOf};
    });
    return desk;
  }
  function select(t){
    $('selSector').value=sectorOf(t);onSector();
    $('selCounter').value=t;onCounter();
  }
  try{
    if(!window.cdMainReady)throw Error('Desk unavailable');
    const five=BOARD;
    DB=seed();fillSectors();
    $('rfIn').value=DB.rf;
    $('auctionDay').value=DB.rfSet;
    const bar=document.createElement('header');
    bar.id='demoBar';
    bar.innerHTML=`
      <div class="demoLine"><strong>Demo · Fictional data</strong>
        <a href="/app/?signup=1">Create free account</a></div>
      <div class="demoLine"><select id="demoCompany" aria-label="Demo company"></select>
        <button id="demoReset">Reset</button><a href="/app/">Sign in</a></div>
      <nav aria-label="Explore the demo">
        <button data-go="dash">Dashboard</button><button data-go="c-market">Edit price</button>
        <button data-go="c-cmp">Compare</button><button data-go="c-yrs">Financials</button>
        <button data-go="c-div">Dividends</button><button data-go="s-verdict">Scorecard</button>
        <button data-go="s-own">Portfolio</button>
      </nav>`;
    document.body.prepend(bar);
    document.getElementById("hint-market").insertAdjacentHTML('afterend','<p id="demoRatios" aria-live="polite"></p>');
    for(const [t,name] of five)$('demoCompany').add(new Option(t+' · '+name,t));
    const requested=new URLSearchParams(location.search).get('t');
    const start=five.some(c=>c[0]===requested)?requested:'SCOM';
    $('demoReset').onclick=()=>location.reload();
    $('demoCompany').onchange=e=>select(e.target.value);
    bar.onclick=e=>{
      const id=e.target.dataset.go;if(!id)return;
      if(id==='dash'){setView('dash');return}
      setView('desk');
      if(id.startsWith('s-'))openSection(id,true);else goCard(id);
    };
    for(const id of ['s-file','s-ai']){
      $(id).insertAdjacentHTML('beforeend','<p class="demoPrompt">Demo changes are temporary. <a href="/app/?signup=1">Create a free account</a> to start your own desk or <a href="/app/">sign in</a>.</p>');
    }
    document.querySelector('.dhead .eyebrow').textContent='Counter Desk · Sample research';
    document.querySelectorAll('input[type=file]').forEach(el=>el.disabled=true);
    const size=()=>document.documentElement.style.setProperty('--demo-height',bar.offsetHeight+'px');
    new ResizeObserver(size).observe(bar);size();
    select(start);setView('dash');
    window.cdAccountReady=true;
    document.documentElement.classList.add('account-ready');
    document.documentElement.classList.remove('cd-gate');
    $('gateFail')?.classList.remove('show');
  }catch(e){console.error(e);window.startupIssue?.()}
})();
