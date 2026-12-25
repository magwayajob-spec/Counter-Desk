/* ============ BULK FUNDAMENTALS ============
   The price paste works because the NSE list has one fixed layout. A broker's summary
   table has none: every house orders its columns differently and names them differently.
   So this reads the HEADER to decide what each column is, and where it cannot tell, it
   says so and asks rather than guessing. A column mapped wrong would write a P/E into
   the EPS field on forty counters at once, and you would never spot it.

   Three rules this follows:
     1. Never write without showing you first. The preview is not optional.
     2. A blank, a dash or a zero means "not reported", not zero. Zero EPS is not a fact,
        it is a missing value that would make the P/E infinite.
     3. Flag anything implausible (EPS above the price, a 40% yield) rather than trusting
        the table. Broker tables have typos too. */
let fundRows=[], fundCols=[], fundHead=[], fundUnmapped=false;

const FUNDPAT=[
  ['epsPrev',[/eps.*(prev|prior|last|py|f?y?\s*20\d\d)/i,/(prev|prior|last).*eps/i]],
  ['revPrev',[/(rev|turnover|sales).*(prev|prior|last|py)/i,/(prev|prior|last).*(rev|turnover)/i]],
  ['eps',    [/\beps\b/i,/earnings?\s*\/?\s*share/i,/earnings?\s*per\s*share/i]],
  ['dps',    [/\bdps\b/i,/dividend\s*\/?\s*share/i,/dividend\s*per\s*share/i,/^\s*div(idend)?s?\s*$/i]],
  ['bvps',   [/\bbvps\b/i,/book\s*value/i,/nav\s*\/?\s*share/i,/net\s*asset\s*value/i]],
  ['o_pe',   [/\bp\s*[\/.]?\s*e\b/i,/price\s*\/?\s*earnings/i,/\bpe\s*ratio\b/i]],
  ['o_pb',   [/\bp\s*[\/.]?\s*b\b/i,/price\s*\/?\s*book/i,/\bpb\s*ratio\b/i]],
  ['o_yld',  [/yield/i,/\bd\.?y\.?\b/i]],
  ['o_roe',  [/\broe\b/i,/return\s*on\s*equity/i]],
  ['o_de',   [/\bd\s*\/\s*e\b/i,/debt.*equity/i,/gearing/i]],
  ['o_marg', [/net\s*margin/i,/profit\s*margin/i]],
  ['o_mcap', [/market\s*cap/i,/\bmcap\b/i]],
  ['shares', [/shares?\s*(issued|outstanding|o\s*\/?\s*s)/i,/issued\s*shares?/i,/\bshares?\s*\(m\)/i]],
  ['ni',     [/profit\s*after\s*tax/i,/\bpat\b/i,/net\s*(profit|income|earnings)/i,/^\s*profit\s*$/i]],
  ['eq',     [/total\s*equity/i,/shareholders?[''`]?\s*(funds|equity)/i,/net\s*assets\b/i]],
  ['rev',    [/revenue/i,/turnover/i,/total\s*income/i,/\bsales\b/i]],
  ['price',  [/\bprice\b/i,/\bclose\b/i,/\bvwap\b/i,/\blast\b/i]]
];
/* plausible bounds; outside these a value is far more likely a mis-mapped column */
const FUNDSANE={
  eps:[-500,1000], epsPrev:[-500,1000], dps:[0,500], bvps:[-500,5000],
  o_pe:[-200,300], o_pb:[0,50], o_yld:[0,40], o_roe:[-200,200], o_de:[0,50],
  o_marg:[-200,100], o_mcap:[0,5000], shares:[0.01,100000], price:[0.01,100000],
  ni:[-1e7,1e7], eq:[-1e7,1e8], rev:[-1e7,1e8]
};
/* Choosing a delimiter line by line is a trap: a header written with single spaces and
   data rows padded to align in columns split into DIFFERENT numbers of cells, so column 4
   of the header lands on column 2 of the data and a book value gets written into last
   year's EPS. Decide once for the whole table, by picking the rule that gives the most
   consistent column count across every line. */
let SPLITTER=null;
function splitBy(l,mode){
  if(mode==='tab') return l.split('\t').map(x=>x.trim());
  if(mode==='multi') return l.split(/\s{2,}/).map(x=>x.trim());
  if(mode==='comma') return l.split(',').map(x=>x.trim());
  return l.split(/\s+/).map(x=>x.trim());
}
function chooseSplitter(lines){
  const modes=[];
  if(lines.some(l=>l.includes('\t'))) modes.push('tab');
  if(lines.some(l=>/\s{2,}/.test(l))) modes.push('multi');
  if(lines.some(l=>l.includes(',')) && !lines.some(l=>/\d,\d{3}\b/.test(l))) modes.push('comma');
  modes.push('space');
  let best='space', bestScore=-1;
  modes.forEach(m=>{
    const counts=lines.map(l=>splitBy(l,m).filter(x=>x!=='').length);
    const tally={}; counts.forEach(c=>tally[c]=(tally[c]||0)+1);
    const mode=Object.keys(tally).map(Number).sort((a,b)=>tally[b]-tally[a]||b-a)[0]||1;
    if(mode<2) return;                          // a single column is not a table
    const agree=tally[mode]/counts.length;      // how much of the table agrees
    const score=agree*100 + mode;               // consistency first, then more columns
    if(score>bestScore){ bestScore=score; best=m; }
  });
  return best;
}
function splitRow(l){ return splitBy(l, SPLITTER||'space'); }
function fundNum(raw){
  if(raw===undefined||raw===null) return undefined;
  let x=String(raw).trim().replace(/^["']+|["']+$/g,'').trim();   // CSV exports quote fields
  if(!x || /^[-–—.n\/a]*$/i.test(x) || /^(n\.?a\.?|nil|none|na)$/i.test(x)) return undefined;
  const neg=/^\(.*\)$/.test(x);                    // (1,234) is negative in accounts
  x=x.replace(/[()]/g,'').replace(/,/g,'').replace(/%/g,'').replace(/[^\d.\-]/g,'');
  if(!x||x==='-'||x==='.') return undefined;
  const v=parseFloat(x);
  if(!isFinite(v)) return undefined;
  return neg?-v:v;
}
function detectCols(cells){
  return cells.map(h=>{
    const t=String(h||'').trim();
    if(!t) return '';
    for(const [field,pats] of FUNDPAT) if(pats.some(re=>re.test(t))) return field;
    return '';
  });
}
function parseFund(){
  const txt=$('fund').value;
  if(!txt.trim()) return toast('Paste a table first');
  const lines=txt.split(/\r?\n/).filter(l=>l.trim());
  if(lines.length<2) return toast('Needs a header row and at least one counter');
  SPLITTER=chooseSplitter(lines);   // one rule for the whole table, not one per line
  // find the header: the row that names the most fields we recognise
  let hi=-1, best=[], bestN=0;
  lines.slice(0,6).forEach((l,i)=>{
    const cols=detectCols(splitRow(l));
    const n=cols.filter(Boolean).length;
    if(n>bestN){ bestN=n; best=cols; hi=i; }
  });
  // If no header word is recognised but the rows clearly name counters, do NOT give up:
  // open the preview with every column unmapped and let the user say what each one is.
  // Refusing outright would make the manual mapping unreachable for any table whose
  // headers are abbreviated, non-English, or just unusual.
  let unmapped=false;
  if(bestN<1){
    const probe=lines.slice(1).some(l=>{ const c=splitRow(l); return !!((parseLine(l)||{}).t || matchTicker(c[0])); });
    if(!probe){
      $('fundRev').classList.add('hide');
      return toast('Nothing recognised. Each row needs a ticker or company name, and a header row naming the columns.');
    }
    unmapped=true; hi=0; best=splitRow(lines[0]).map(()=>'');
  }
  fundCols=best; fundHead=splitRow(lines[hi]); fundUnmapped=unmapped;
  const seen={}; fundRows=[];
  lines.slice(hi+1).forEach(l=>{
    const cells=splitRow(l);
    const t=(parseLine(l)||{}).t || matchTicker(cells[0]);
    if(!t || seen[t]) return;
    const vals={}, warn=[];
    fundCols.forEach((f,i)=>{
      if(!f) return;
      const v=fundNum(cells[i]);
      if(v===undefined) return;
      if(v===0 && f!=='dps'){ return; }      // 0 nearly always means "not reported"
      const b=FUNDSANE[f];
      if(b && (v<b[0]||v>b[1])){ warn.push(`${FLD[f]} of ${fmt(v,2)} is outside anything plausible — column probably mis-read`); return; }
      vals[f]=v;
    });
    if(!Object.keys(vals).length && !warn.length) return;
    // cross-check against the price we already trust
    const px=n(d(t).price);
    if(has(px)&&has(vals.eps)&&vals.eps>0&&vals.eps>=px)
      warn.push(`EPS ${fmt(vals.eps,2)} is at or above the price ${fmt(px,2)}, which is a P/E of ${fmt(px/vals.eps,2)} — almost unheard of here, so this column is probably not EPS`);
    if(has(vals.dps)&&has(vals.eps)&&vals.eps>0&&vals.dps>vals.eps*1.6)
      warn.push(`dividend ${fmt(vals.dps,2)} exceeds EPS ${fmt(vals.eps,2)} — possible, but verify`);
    seen[t]=1;
    fundRows.push({t, vals, warn, use:!warn.length});
  });
  if(!fundRows.length && !fundUnmapped){
    $('fundRev').classList.add('hide');
    return toast('Header read, but no counters recognised in the rows. Is the ticker or company name the first column?');
  }
  drawFund(); $('fundRev').classList.remove('hide');
}
function matchTicker(cell){
  const x=String(cell||'').trim(); if(!x) return null;
  const up=x.toUpperCase();
  for(const c of allCounters()) if(c[0]===up) return c[0];
  const lo=x.toLowerCase();
  let best=null;
  for(const c of allCounters()){
    const nm=c[1].toLowerCase();
    if(nm.startsWith(lo)||lo.startsWith(nm.slice(0,Math.min(nm.length,14))))
      if(!best||c[1].length>best.l) best={t:c[0],l:c[1].length};
  }
  return best?best.t:null;
}
function setFundCol(i,f){ fundCols[i]=f; parseFundAgain(); }
function parseFundAgain(){
  // re-run the row parse with the corrected mapping, keeping the header we found
  const txt=$('fund').value, lines=txt.split(/\r?\n/).filter(l=>l.trim());
  const hi=lines.findIndex(l=>splitRow(l).join('|')===fundHead.join('|'));
  const keep=fundCols.slice();
  const saveHead=fundHead.slice();
  parseFund();
  fundCols=keep; fundHead=saveHead;
  // rebuild rows under the manual mapping
  const seen={}; fundRows=[];
  lines.slice(hi+1).forEach(l=>{
    const cells=splitRow(l);
    const t=(parseLine(l)||{}).t || matchTicker(cells[0]);
    if(!t||seen[t]) return;
    const vals={}, warn=[];
    fundCols.forEach((f,i)=>{
      if(!f) return;
      const v=fundNum(cells[i]); if(v===undefined) return;
      if(v===0 && f!=='dps') return;
      const b=FUNDSANE[f];
      if(b&&(v<b[0]||v>b[1])){ warn.push(`${FLD[f]} of ${fmt(v,2)} is outside anything plausible`); return; }
      vals[f]=v;
    });
    const px2=n(d(t).price);
    if(has(px2)&&has(vals.eps)&&vals.eps>0&&vals.eps>=px2)
      warn.push(`EPS ${fmt(vals.eps,2)} is at or above the price ${fmt(px2,2)} — that column is probably not EPS`);
    if(has(vals.dps)&&has(vals.eps)&&vals.eps>0&&vals.dps>vals.eps*1.6)
      warn.push(`dividend ${fmt(vals.dps,2)} exceeds EPS ${fmt(vals.eps,2)} — possible, but verify`);
    if(!Object.keys(vals).length&&!warn.length) return;
    seen[t]=1; fundRows.push({t,vals,warn,use:!warn.length});
  });
  drawFund();
}
function toggleFundRow(i){ fundRows[i].use=!fundRows[i].use; drawFund(); }
function drawFund(){
  const FIELDS=['','eps','epsPrev','dps','bvps','price','shares','o_pe','o_pb','o_yld','o_roe','o_de','o_marg','o_mcap','ni','eq','rev','revPrev'];
  $('fundMap').innerHTML =
    `<div class="ch" style="margin:10px 0 6px">${fundUnmapped?'Which column is which?':'What the desk thinks each column is'}</div>
     <p style="font-size:12.5px;color:${fundUnmapped?'var(--ochre-lite)':'var(--ink-3)'};margin:0 0 8px">${fundUnmapped
       ?'The counters were recognised but the column headings were not, so nothing is mapped yet and nothing will be written. Tell it what each column holds and the preview fills in underneath.'
       :'Change any of these if it guessed wrong. Set a column to &quot;ignore&quot; to leave that field alone.'}</p>
     <div style="display:flex;gap:6px;flex-wrap:wrap">${fundHead.map((h,i)=>
       `<label style="font-size:11.5px;color:var(--ink-3)">
          <span style="display:block;font-family:var(--f-mono);color:${fundCols[i]?'var(--bottle-lite)':'var(--ink-3)'}">${esc(String(h).slice(0,16))||'(blank)'}</span>
          <select onchange="setFundCol(${i},this.value)" style="font-size:11.5px;padding:3px 5px">
            ${FIELDS.map(f=>`<option value="${f}" ${fundCols[i]===f?'selected':''}>${f?esc(FLD[f]||f):'— ignore —'}</option>`).join('')}
          </select></label>`).join('')}</div>`;
  const use=fundRows.filter(r=>r.use).length;
  const nWarn=fundRows.filter(r=>r.warn.length).length;
  $('fundGo').textContent = use?`Write these in — ${use} counter${use===1?'':'s'}`:'Nothing ticked';
  $('fundGo').disabled = !use;
  $('fundOut').innerHTML =
    `<div class="ch" style="margin:14px 0 6px">What it will write${nWarn?` · <span style="color:var(--brick)">${nWarn} needs a look</span>`:''}</div>
     <table class="tbl"><thead><tr><th style="width:26px"></th><th>Counter</th><th>Changes</th></tr></thead><tbody>
     ${fundRows.map((r,i)=>{
       const chg=Object.entries(r.vals).map(([f,v])=>{
         const old=n(d(r.t)[f]);
         const changed=has(old)&&Math.abs(old-v)>1e-9;
         return `<span class="fchip ${changed?'':'on'}" style="${changed?'border-color:var(--ochre);color:var(--ochre-lite)':''}">${esc(FLD[f]||f)} ${changed?`${fmt(old,2)}&rarr;`:''}<b>${fmt(v,2)}</b></span>`;
       }).join(' ');
       return `<tr style="${r.warn.length?'background:rgba(232,112,94,.07)':''}">
         <td><input type="checkbox" ${r.use?'checked':''} onchange="toggleFundRow(${i})"></td>
         <td><b>${r.t}</b></td>
         <td>${chg||'<span style="color:var(--ink-3)">nothing usable</span>'}
           ${r.warn.map(x=>`<div style="font-size:12px;color:var(--brick);margin-top:4px">&#9888; ${esc(x)}</div>`).join('')}</td></tr>`;
     }).join('')}</tbody></table>
     <p style="font-size:12px;color:var(--ink-3);margin-top:8px">Rows with a warning start unticked on purpose. Amber means it overwrites a figure you already had. Blanks, dashes and zeros in the table are treated as "not reported" and skipped, because a zero EPS is a missing number, not a fact.</p>`;
}
function fundApply(){
  const use=fundRows.filter(r=>r.use);
  if(!use.length) return toast('Nothing ticked');
  snapshotSave('a bulk figures paste');
  pushUndo('the bulk figures paste');
  let cells=0;
  use.forEach(r=>{
    const c=d(r.t);
    Object.entries(r.vals).forEach(([f,v])=>{
      c[f]=v; cells++;
      if(DB.ai&&DB.ai[r.t]&&DB.ai[r.t][f]) delete DB.ai[r.t][f];   // your paste outranks an AI guess
    });
  });
  $('fundRev').classList.add('hide'); $('fund').value='';
  fillForm(); drawAll(); markDirty();
  toast(`${cells} figure${cells===1?'':'s'} written across ${use.length} counter${use.length===1?'':'s'}`);
}

