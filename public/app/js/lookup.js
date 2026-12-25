/* ============ AI RESEARCH ============
   The AI does the fetching and reading. It does not get to be believed. Every value it
   returns is held as "unchecked" until a human confirms it, the fields are marked, and
   the verdict carries a warning while any remain. An LLM will hand you a confidently
   wrong P/E, and a confidently wrong P/E is worse than a blank one — a blank you notice. */
const AIFIELDS={
  price:'share price, KES', asOf:'the date that price is from, YYYY-MM-DD', shares:'shares issued, MILLIONS',
  period:'the results period, e.g. FY2025 or H1 2026',
  eps:'basic earnings per share, KES', bvps:'book value per share, KES', dps:'dividend per share for the year, KES',
  epsPrev:'prior year EPS, KES',
  rev:'revenue (banks: total operating income; insurers: gross written premium), KES MILLIONS',
  revPrev:'prior year of the same, KES MILLIONS', ni:'profit after tax, KES MILLIONS', eq:'total equity, KES MILLIONS',
  debt:'total borrowings, KES MILLIONS', ca:'current assets, KES MILLIONS', cl:'current liabilities, KES MILLIONS',
  ta:'total assets, KES MILLIONS',
  npl:'non-performing loans, % of gross (banks only)', car:'total capital adequacy ratio, % (banks only)',
  cti:'cost to income, % (banks only)', nim:'net interest margin, % (banks only)',
  cr_:'combined ratio, % (insurers only)', solv:'solvency ratio, % (insurers only)',
  invinc:'investment income, KES MILLIONS (insurers only)',
  o_pe:'P/E as published', o_pb:'P/B as published', o_yld:'dividend yield, % as published', o_mcap:'market cap, KES BILLIONS'
};
function aiFields(t){
  const drop = isBank(t) ? ['cr_','solv','invinc','debt','ca','cl']
             : isIns(t)  ? ['npl','car','cti','nim','debt','ca','cl']
             :             ['npl','car','cti','nim','cr_','solv','invinc'];
  const o={}; Object.keys(AIFIELDS).forEach(k=>{ if(!drop.includes(k)) o[k]=AIFIELDS[k]; });
  return o;
}
function aiMap(t){ return (DB.ai||(DB.ai={}))[t] || ((DB.ai[t]={}), DB.ai[t]); }
function aiCount(t){ return Object.keys(aiMap(t)).length; }
function stripFence(x){ return String(x).replace(/^[\s\S]*?```(?:json)?/,'').replace(/```[\s\S]*$/,'').trim() || String(x).trim(); }
function firstJson(x){
  let cand=String(x);
  if(cand.includes('```')) cand=stripFence(cand);
  // Some models echo the schema template instead of filling it. Turn any leftover
  // placeholder — <number or null>, the bare word null-or-number, angle-bracket stubs —
  // into a real null so the rest parses, rather than throwing the whole reply away.
  cand=cand.replace(/<[^>]*>/g,'null')
           .replace(/:\s*"?(number or null|null or number|number|string or null)"?/gi,':null');
  // a Claude prefill of '{' means the reply may be missing its opening brace
  if(cand.trim().startsWith('"') || /^\s*[a-z_]+"\s*:/i.test(cand)) cand='{'+cand;
  const a=cand.indexOf('{');
  if(a<0) return null;
  let body=cand.slice(a);
  const tryParse=str=>{ try{return JSON.parse(str);}catch(e){
    try{return JSON.parse(str.replace(/,\s*([}\]])/g,'$1').replace(/'/g,'"'));}catch(e2){return undefined;} } };
  // try the longest balanced prefix first, then repair truncation by adding missing braces
  let b=cand.lastIndexOf('}');
  if(b>a){ const got=tryParse(cand.slice(a,b+1)); if(got!==undefined) return got; }
  // truncated: count unbalanced braces and close them
  let depth=0;
  for(const ch of body){ if(ch==='{')depth++; else if(ch==='}')depth--; }
  if(depth>0){ const got=tryParse(body+'}'.repeat(depth)); if(got!==undefined) return got; }
  return null;
}
/* if a JSON object came back but every value is null/placeholder, that is not a win —
   it usually means the model echoed the template. Tell the difference. */
function looksLikeEcho(o){
  if(!o||!o.values) return false;
  const vals=Object.values(o.values);
  const real=vals.filter(v=>typeof v==='number'&&isFinite(v));
  return real.length===0 && vals.length>3;
}
let lastAiOk=false, batchRunning=false, batchStop=false;
async function aiResearch(){
  lastAiOk=false;
  const key=$('apiKey').value.trim();
  if(key.length<10){ toast('Link an AI account in section 10 first'); return document.getElementById('s-ai').scrollIntoView({behavior:'smooth'}); }
  const P=prov(), model=$('aiModel').value.trim()||P.model;
  if(!P.search){
    $('aiFillOut').classList.remove('hide');
    $('aiFillOut').innerHTML='<b style="color:var(--brick)">'+P.label+' cannot search from here.</b><div style="margin-top:6px;color:var(--ink-2)">This provider\'s endpoint gives the model no way to look anything up, so it would answer from memory — and a share price from memory is worse than no share price at all. Switch to Gemini or Claude in section 10, which can both search.</div>';
    return;
  }
  const b=parseFloat($('budget').value)||0;
  if(b&&spent>=b) return toast('Token budget used up. Raise it in section 10.');
  const m=meta(CUR), F=aiFields(CUR);
  const prompt=`Find current, sourced financial figures for ${m[1]} (ticker ${m[0]}), listed on the Nairobi Securities Exchange, Kenya, sector ${m[2]}.
Search the web. Prefer, in order: the NSE (nse.co.ke), the company's own published results, the Central Bank of Kenya for bank measures, African Financials, then reputable Kenyan financial media.

Return ONLY a JSON object. No prose, no markdown fences, nothing else.
Every value below must be either a real number you found, or the literal null. Do NOT return the words "number", "null or number", angle brackets, or any placeholder text — only real numbers or null. Here is the exact shape, shown with example values to replace:
{"values":{${Object.keys(F).map((k,i)=>`"${k}":${i===0?'1234.5':(i===1?'null':'0')}`).join(',')}},
 "asOf":"2025-12-31","period":"FY2025",
 "sources":["https://www.nse.co.ke/..."],
 "unsure":["eps"],
 "notes":""}
Replace every example value above with a real number, or null if you could not find and verify it in a source. Keep every key exactly as shown.

Field meanings and units — these matter, get them wrong and the whole thing is wrong:
${Object.entries(F).map(([k,v])=>`  ${k}: ${v}`).join('\n')}

Rules — a wrong number here becomes somebody's money, so read these:
- Money in KES MILLIONS unless the field says otherwise. Market cap in KES BILLIONS. Per-share values in KES.
- If a figure is quoted in billions, convert it to millions. Unit errors are the most common way this goes wrong.
- NEVER round. Return every number to the full precision the source gives — an EPS of 5.83 must be 5.83, not 6; a book value of 105.75 must be 105.75, not 106. Per-share figures and ratios are the ones people wrongly round, and a rounded EPS quietly corrupts every ratio built on it. Give the exact figure with all its decimals, or null. Do not tidy, do not approximate, do not truncate.
- Use null for anything you cannot find in a real source. Do NOT estimate, infer or guess. A null is useful; a wrong number is not. There is no penalty for returning nulls and no reward for filling every field.
- WRONG COMPANY: ticker symbols collide across exchanges. "NSE" also means the National Stock Exchange of India. Tickers like KCB, ABSA and BAT exist on other markets. Only return figures you have confirmed belong to the Nairobi-listed entity ${m[1]}. If you are not certain the source is about the Kenyan company, return null.
- DATE: every figure must come from a period you can name, and put that period in "period". A figure whose date you cannot establish is unusable — return null. Today is ${new Date().toISOString().slice(0,10)}. If the newest results you can find are more than 18 months old, say so in "notes" rather than presenting them as current.
- CONFLICT: if two sources disagree on a figure, return null and say so in "notes". Do not pick one and present it as settled.
- Put every field you are less than confident about in "unsure". Being candid there is more useful than looking thorough.`;
  $('aiFillBtn').disabled=true;
  $('aiFillOut').classList.remove('hide');
  $('aiFillOut').innerHTML='<span style="color:var(--ink-3)">'+P.label+' is searching…</span>';
  const note=t=>{ $('aiFillOut').innerHTML='<span style="color:var(--ochre-lite)">'+esc(t)+'</span>'; };
  try{
    const j=await callAPI(P,model,key,P.researchBody(model,prompt),note);
    const raw=P.text(j); spent+=P.used(j)||0; searches+=(P.searches?P.searches(j):0); drawTokens();
    const o=firstJson(raw);
    if(!o||!o.values) throw new Error('The reply was not usable JSON. Raw start: '+String(raw).slice(0,140));
    if(looksLikeEcho(o)) throw new Error('The model returned the empty template instead of filling it — usually a sign the search found nothing, or the model is too light. Try gemini-2.5-flash (not lite) or Claude, or fill this counter by hand.');
    if(CUR!==m[0])throw new Error('Counter changed. Retry on the original counter.');const c=d(CUR), map=aiMap(CUR); let got=[];
    Object.entries(o.values).forEach(([k,v])=>{
      if(!Object.hasOwn(F,k)||(!map[k] && has(c[k]))) return;
      if(v===null||v===undefined||v==='') return;
      const num=parseFloat(v);
      if(!isFinite(num)) return;
      c[k]=num; map[k]=1; got.push(k);
    });
    if((!c.asOf||map.asOf)&&got.includes("price")&&o.asOf && /^\d{4}-\d{2}-\d{2}$/.test(o.asOf)){ c.asOf=o.asOf; map.asOf=1; got.push('asOf'); }
    if(o.period&&(!c.period||map.period)){ c.period=String(o.period).slice(0,12); map.period=1; got.push('period'); }
    fillForm(); drawAll();
    try{ srcRecordAI(CUR,got,o.sources); }catch(e){}
    const srcs=(o.sources||[]).filter(u=>/^https?:\/\//.test(u)).slice(0,8);
    const unsure=(o.unsure||[]).filter(x=>got.includes(x));
    $('aiFillOut').innerHTML =
      `<b style="color:var(--bottle-lite)">${got.length} field${got.length===1?'':'s'} filled — none of them checked yet</b>
       <div style="margin-top:6px;color:var(--ink-2)">${got.map(k=>esc(FLD[k]||k)).join(', ')||'nothing usable found'}</div>
       ${unsure.length?`<div style="margin-top:8px;color:var(--brick)"><b>It flagged these as shaky:</b> ${unsure.map(k=>esc(FLD[k]||k)).join(', ')}. Check those first.</div>`:''}
       ${o.notes?`<div style="margin-top:8px;color:var(--ink-3)">Its note: ${esc(String(o.notes).slice(0,300))}</div>`:''}
       ${srcs.length?`<div style="margin-top:9px;color:var(--ink-3);font-size:11.5px">Where it says it got them — open these and check:</div>
         <div class="lnks" style="margin-top:5px">${srcs.map(u=>`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\/(www\.)?/,'').slice(0,44))} &#8599;</a>`).join('')}</div>`
         :`<div style="margin-top:9px;color:var(--brick)">It gave no sources. Treat every one of these figures as unproven.</div>`}`;
    toast(got.length+' fields filled by AI — all unchecked'); lastAiOk=got.length>0; if(lastAiOk) track('ai-research');
  }catch(err){
    const why=explain429(err.info);
    $('aiFillOut').innerHTML='<b style="color:var(--brick)">'+esc(String(err.message).slice(0,300))+'</b>'
      +(why?'<div style="margin-top:8px;color:var(--ink-2)">'+why+'</div>':'')
      +'<div style="margin-top:8px;color:var(--ink-3)">Nothing was changed. You can still fill this counter by hand, by paste, or by screenshot.</div>';
  }
  $('aiFillBtn').disabled=false; drawAiState();
  if(lastAiOk && !batchRunning && $('autoRate') && $('autoRate').checked){ try{ await aiRate(true); }catch(e){} }
}
function verifyAll(){
  const n=aiCount(CUR);
  if(!n) return toast('Nothing is waiting to be checked');
  if(!confirm(`Mark all ${n} AI-supplied figures for ${CUR} as checked?\n\nOnly do this if you have actually opened the sources and confirmed them. This is the step that stops a made-up number becoming a decision.`)) return;
  pushUndo('marking them checked');
  DB.ai[CUR]={}; fillForm(); drawAll(); toast('Marked as checked');
}
function clearAi(){
  const map=aiMap(CUR), ks=Object.keys(map);
  if(!ks.length) return toast('No AI values to clear');
  pushUndo("the AI's values");
  const c=d(CUR); ks.forEach(k=>{ delete c[k]; });
  DB.ai[CUR]={}; fillForm(); drawAll(); toast('AI values removed');
}
function drawAiState(){
  const P=prov(), on=$('apiKey').value.trim().length>10, n=aiCount(CUR);
  $('aiFillStat').textContent = !on ? 'Link an account in section 10 first'
    : !P.search ? P.label+' cannot search — switch to Gemini or Claude'
    : n ? n+' figure'+(n===1?'':'s')+' waiting to be checked'
    : 'Ready — '+P.label+' will search and fill';
  const pill=$('fp-ai');
  if(pill){ pill.textContent = n? n+' unchecked' : ''; pill.className='fillpill '+(n?'part':''); }
  document.querySelectorAll('.fin').forEach(el=>{
    let k=el.dataset.k; if(k==='cr') k='cr_';
    el.classList.toggle('aival', !!aiMap(CUR)[k]);
  });
}

