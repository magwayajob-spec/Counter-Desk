/* ============ AI (optional) ============
   Three providers, your key, your bill, your choice. Each one wants a different shape
   of request and hands back a different shape of answer, so each gets its own adapter.
   Nothing here is required: sections 01-09 never call any of this. */
let spent=0, searches=0;   // tokens, and web searches (searches are the real cost)
const PROV={
  anthropic:{
    label:'Claude', model:'claude-sonnet-5-5', hint:'sk-ant-…',
    note:'Keys are made at console.anthropic.com and need credit on the account — there is no free tier. Anthropic may refuse calls made straight from a browser.',
    keyUrl:'https://console.anthropic.com/settings/keys',
    url:()=>'https://api.anthropic.com/v1/messages',
    listUrl:()=>'https://api.anthropic.com/v1/models',
    listParse:j=>(j.data||[]).map(x=>x.id),
    headers:k=>({'content-type':'application/json','x-api-key':k,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'}),
    body:(m,p)=>({model:m,max_tokens:1000,temperature:0,messages:[{role:'user',content:p}]}),
    search:true,
    researchBody:(m,p)=>({model:m,max_tokens:3000,temperature:0,
      messages:[{role:'user',content:p}],
      tools:[{type:'web_search_20250305',name:'web_search',max_uses:8}]}),
    text:j=>(j.content||[]).filter(x=>x.type==='text').map(x=>x.text).join('\n'),
    used:j=>((j.usage||{}).input_tokens||0)+((j.usage||{}).output_tokens||0),
    searches:j=>(j.usage&&j.usage.server_tool_use&&j.usage.server_tool_use.web_search_requests)||0
  },
  google:{
    label:'Gemini', model:'gemini-flash-lite-latest', hint:'AIza…',
    note:'Keys are free at aistudio.google.com — no card. The default is an alias, not a version number, because pinned model names keep being retired underneath this tool. Free tier now covers the Flash and Flash-Lite models, and Search grounding is free for a few thousand prompts a month, which is far more than researching 71 counters will ever need. The older 2.5 family moved to paid in April 2026, so do not pin to it.',
    keyUrl:'https://aistudio.google.com/apikey',
    url:m=>`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`,
    listUrl:()=>'https://generativelanguage.googleapis.com/v1beta/models?pageSize=200',
    listParse:j=>(j.models||[]).filter(x=>(x.supportedGenerationMethods||[]).includes('generateContent')).map(x=>String(x.name).replace(/^models\//,'')),
    headers:k=>({'content-type':'application/json','x-goog-api-key':k}),   // header, never the URL
    body:(m,p)=>({contents:[{parts:[{text:p}]}],generationConfig:{maxOutputTokens:1000,temperature:0}}),
    search:true,
    researchBody:(m,p)=>({contents:[{parts:[{text:p}]}],
      generationConfig:{maxOutputTokens:3000,temperature:0,responseMimeType:'application/json'},
      tools:[{google_search:{}},{url_context:{}}]}),
    text:j=>((j.candidates||[])[0]?.content?.parts||[]).map(x=>x.text||'').join('\n'),
    used:j=>(j.usageMetadata||{}).totalTokenCount||0,
    // Gemini reports grounding via metadata; count a grounded turn as its search chunks
    searches:j=>{ const md=(j.candidates&&j.candidates[0]&&j.candidates[0].groundingMetadata)||{}; 
                  return (md.webSearchQueries||md.searchEntryPoint?( (md.webSearchQueries||[]).length||1):0); }
  },
  openai:{
    label:'ChatGPT', model:'gpt-4.1-mini', hint:'sk-…',
    note:'Keys are made at platform.openai.com and need credit — a ChatGPT Plus subscription is NOT the same thing and will not work here. OpenAI usually refuses calls made straight from a browser.',
    keyUrl:'https://platform.openai.com/api-keys',
    url:()=>'https://api.openai.com/v1/chat/completions',
    listUrl:()=>'https://api.openai.com/v1/models',
    listParse:j=>(j.data||[]).map(x=>x.id).filter(x=>/^(gpt|o[0-9])/.test(x)),
    headers:k=>({'content-type':'application/json','authorization':'Bearer '+k}),
    body:(m,p)=>({model:m,max_tokens:1000,temperature:0,messages:[{role:'user',content:p}]}),
    search:false,   // chat/completions gives this model no way to search; it would answer from memory
    text:j=>((j.choices||[])[0]?.message?.content)||'',
    used:j=>(j.usage||{}).total_tokens||0,
    searches:()=>0
  }
};
function prov(){ return PROV[$('aiProv').value] || PROV.anthropic; }

/* ---------- backoff, and knowing when not to bother ----------
   A 429 has two very different meanings and they must not be treated alike:
     per-minute cap  -> waiting fixes it. Back off and try again.
     per-day cap     -> waiting fixes nothing until tomorrow. Retrying just burns time.
   Google says which in the error body, so read it rather than guessing. Where the server
   names its own delay (RetryInfo, or a Retry-After header) honour that over our own maths. */
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function diagnose(status, body){
  const b=String(body||'');
  let j=null; try{ j=JSON.parse(b); }catch(e){}
  const err=j&&(j.error||j);
  const msg=(err&&err.message)||b.slice(0,200);
  const details=(err&&err.details)||[];
  let retryAfter=null, daily=false, perMin=false;
  details.forEach(d=>{
    const ty=String(d['@type']||'');
    if(ty.includes('RetryInfo') && d.retryDelay){
      const m=String(d.retryDelay).match(/([\d.]+)s/); if(m) retryAfter=parseFloat(m[1])*1000;
    }
    if(ty.includes('QuotaFailure')) (d.violations||[]).forEach(v=>{
      const q=String(v.quotaId||'')+' '+String(v.quotaMetric||'');
      if(/PerDay|per_day/i.test(q)) daily=true;
      if(/PerMinute|per_minute/i.test(q)) perMin=true;
    });
  });
  if(/per day|daily limit|requests per day/i.test(b)) daily=true;

  /* A tier restriction wears a 429's clothes. Google refuses Search grounding on the free
     tier for every Gemini 3 model, and the refusal is indistinguishable from an exhausted
     quota unless you read the body or know the model. Retrying it five times burns requests
     and teaches the user nothing, so name it and stop. */
  let grounding=false;
  if(status===429){
    const mdl = ($('aiModel') && $('aiModel').value) || '';
    const searchOn = !!(prov() && prov().search);
    if(searchOn && (/grounding|google.?search/i.test(b) || /gemini-(3|flash-latest|pro-latest)/i.test(mdl))) grounding=true;
  }
  return {status,msg,retryAfter,daily,perMin,grounding,
          transient: (status===429||status===408||status===500||status===502||status===503||status===504) && !grounding};
}
/* Some models reject parameters others require — `temperature` is the current example,
   deprecated on certain new models and fine on the rest. We cannot know which in advance,
   any more than we could predict which model names would be retired. So rather than guess
   the right setting, strip the offending parameter and retry once. Self-healing beats a
   hardcoded assumption that goes stale. */
function stripParam(body,param){
  const b=JSON.parse(JSON.stringify(body));
  if(param in b) delete b[param];
  if(b.generationConfig && param in b.generationConfig) delete b.generationConfig[param];
  return b;
}
function isParamRejection(status,txt){
  if(status!==400 && status!==422) return false;
  return /deprecated|not supported|unsupported|unexpected|unrecognized|invalid|unknown (parameter|field)|does not support/i.test(txt||'')
      && /temperature|top_p|top_k|parameter|field/i.test(txt||'');
}
async function callAPI(P,model,key,body,note){if(window.CD_DEMO)throw Error('AI is unavailable in the demo.');
  const MAX=5;
  let last=null;
  for(let a=0;a<MAX;a++){
    let res;
    const sendBody=Object.assign({},body); delete sendBody.__stripped;
    try{ res=await fetch(P.url(model,key),{method:'POST',headers:P.headers(key),body:JSON.stringify(sendBody)}); }
    catch(netErr){                                   // offline, DNS, or the browser blocked it
      last={status:0,msg:netErr.message,transient:true,daily:false};
      if(a===MAX-1) break;
      await sleep(Math.min(16000,1000*Math.pow(2,a))+Math.random()*400); continue;
    }
    if(res.ok) return res.json();
    const txt=await res.text();
    // a rejected parameter (e.g. temperature deprecated on this model) is fixable: drop it
    // and retry immediately, once per parameter, instead of failing the whole request
    if(isParamRejection(res.status,txt)){
      const which=(txt.match(/temperature|top_p|top_k/i)||['temperature'])[0].toLowerCase();
      if(!body.__stripped) body.__stripped={};
      if(!body.__stripped[which]){
        body.__stripped[which]=1;
        body=stripParam(body,which); delete body.__stripped;   // don't send our own marker
        body.__stripped={[which]:1};                            // remember across iterations
        note&&note(`This model does not accept "${which}". Dropping it and retrying…`);
        continue;
      }
    }
    const d=diagnose(res.status,txt);
    const hdr=res.headers.get('retry-after');
    if(hdr && !d.retryAfter){ const v=parseFloat(hdr); if(isFinite(v)) d.retryAfter=v*1000; }
    last=d;
    if(d.daily || !d.transient) break;               // retrying will not help. Stop.
    if(a===MAX-1) break;
    const wait = d.retryAfter!=null ? d.retryAfter
               : Math.min(32000, 1000*Math.pow(2,a)) + Math.random()*500;   // jitter: don't sync up with yourself
    const secs=Math.ceil(wait/1000);
    note(`Rate-limited. ${d.retryAfter!=null?'The server asked for':'Backing off'} ${secs}s, then attempt ${a+2} of ${MAX}…`);
    await sleep(wait);
  }
  const e=new Error(last?last.msg:'failed'); e.info=last; throw e;
}
function explain429(d){
  if(!d) return '';
  if(d.grounding) return `<b>Search was refused for this model, which is not the same as running out of credit.</b>
    Google changes which models may search on the free tier, and it has changed more than once while this page has existed.
    The fix is almost always the model box: put <a href="#s-ai" onclick="useModel('gemini-flash-lite-latest');return false;"><code>gemini-flash-lite-latest</code></a> in it, which is an alias that follows whatever the current free Flash-Lite is.
    If that also refuses, the free allowance for grounded search on your project is genuinely used up for now, and it resets.
    <br><br><b>You do not need the AI to keep working.</b> The bulk figures paste in section 02 fills EPS, dividend, book value and ROE across many counters from one broker table, free, with no key and no quota at all. It is faster than researching counters one at a time anyway.
    <br><br><i>(Superseded note kept for honesty: this message used to say Gemini 3 models could not search on the free tier. That was true when written and is no longer.)</i>`;
  if(false) return `<b>unused</b>
    Google gives Search grounding free only on <code>gemini-2.5-flash</code> and <code>gemini-2.5-flash-lite</code>, capped at 500 a day.
    On every Gemini 3 model — including whatever <code>gemini-flash-latest</code> currently points at — it is <b>not available at all</b> without billing, and it refuses with a 429 that reads exactly like an exhausted quota. It is not one, and retrying cannot help.
    <br><br><b>The fix:</b> <a href="#s-ai" onclick="useModel('gemini-2.5-flash-lite');return false;">put <code>gemini-2.5-flash-lite</code> in the Model box</a> and press Research again. It is the older model, and that is exactly why it works.
    <br><br>Or enable billing on the Google project: grounding rises to 1,500 a day, still free, and at your volume almost certainly nothing gets charged. Or switch to Claude, where search costs about KES 8 a counter.
    <br><br><b>Either way, "Summarise my evidence file" needs no search and works free on any model.</b>`;
  if(d.daily) return `<b>That is the daily cap, not a speed bump.</b> Retrying will not help until it resets — Google's free tier counts requests per day per project, and it rolls over at midnight Pacific time. Options: wait it out, switch to a lighter model like <code>gemini-2.5-flash-lite</code>, or attach billing in AI Studio to lift the cap. Nothing else on this page is affected.`;
  if(d.perMin) return `<b>That is the per-minute cap.</b> It was retried with backoff and still would not go through. Wait a minute and press it again.`;
  if(d.status===429) return `<b>Quota refused, and it did not say which one.</b> On a brand-new key this usually means the project has no quota allocated yet, or Gemini is not enabled in your region. Two things worth trying: open AI Studio and check the key shows a live rate limit, and try <code>gemini-2.5-flash-lite</code>, which sits on a more generous allowance. If it says zero everywhere, the key's project is the problem, not this page.`;
  if(d.status===401||d.status===403) return `<b>The key was refused.</b> Check it was pasted whole, that it belongs to the provider you have selected, and that the account has credit.`;
  if(d.status===404 || /no longer available|not found|not supported/i.test(d.msg||''))
    return `<b>That model is gone, or was never open to your account.</b> Providers retire model names constantly, and a listed model is not the same as a usable one — the list endpoint will happily show you models you cannot call. The fix: put <a href="#s-ai" onclick="useModel('gemini-flash-lite-latest');return false;"><code>gemini-flash-lite-latest</code></a> in the Model box. It is an alias that follows whatever the current free Flash-Lite model is, so it cannot go stale the way a version number does. Note that Google moved the whole 2.5 family to paid in April 2026, so anything starting <code>gemini-2.5</code> will refuse a free key. For Claude use <code>claude-sonnet-5</code>, for ChatGPT <code>gpt-4.1-mini</code>.`;
  if(d.status===0) return `<b>The request never left the browser.</b> Either you are offline, or this provider refuses calls made straight from a page. Gemini is the one that reliably permits it.`;
  return '';
}
function onProv(){
  const P=prov();
  $('aiModel').value=P.model;
  $('keyHint').textContent=P.hint;
  $('provNote').innerHTML=`<b>${P.label}.</b> ${P.note} Your key never leaves this page except to ${P.label}, and it is never written into your saved file.`
    + `<div style="margin-top:8px"><a href="${P.keyUrl}" target="_blank" rel="noopener"
         style="text-decoration:none;font-size:12.5px;font-weight:700;border:1px solid var(--ochre);background:rgba(224,168,63,.14);
         color:var(--ochre-lite);padding:5px 11px;border-radius:100px">Get a ${P.label} key &#8599;</a></div>`;
  $('aiBtn').textContent='Summarise my evidence file with '+P.label;
  onKey();
}
function onKey(){
  const on=$('apiKey').value.trim().length>10;
  try{ drawAiState(); drawHeads(); }catch(e){}
  $('aiDot').classList.toggle('on',on);
  $('aiTxt').textContent=on?prov().label:'off';
  $('aiBtn').disabled=!on;
  $('aiStat').textContent=on?'Your key, your tokens, your bill':'Add a key to enable';
  drawTokens();
}
/* Rough per-provider costs, USD. Gemini tokens are free; its only real cost is grounded
   search once billing is enabled. Claude bills tokens + search. These are estimates for a
   running feel, not an invoice — the provider console is the source of truth. */
const COST={
  google:   {in:0, out:0, search:0.035},            // tokens free; grounded search ~$35/1k IF billing on
  anthropic:{in:3/1e6, out:15/1e6, search:0.01},    // Sonnet-ish + $10/1k searches
  openai:   {in:0.4/1e6, out:1.6/1e6, search:0}
};
const KES=129;   // rough USD->KES, for a feel only
function estSpend(){
  const prov=$('aiProv').value, c=COST[prov]||COST.anthropic;
  // we track a combined token count; split isn't exact, so price it at the output rate to avoid understating
  const tokCost=spent*(c.out||0);
  const searchCost=searches*(c.search||0);
  return {usd:tokCost+searchCost, tokCost, searchCost, free: prov==='google'};
}
function drawTokens(){
  const on=$('apiKey').value.trim().length>10;
  const prov=$('aiProv').value;
  const b=parseFloat($('budget').value)||0;
  const m=$('tokMeter'), pc=on&&b?Math.min(100,spent/b*100):0;
  m.querySelector('i').style.width=pc+'%';
  m.className='meter '+(pc>85?'low':pc>60?'mid':'');
  $('spent').value=spent.toLocaleString()+(searches?`  ·  ${searches} search${searches===1?'':'es'}`:'');
  const e=estSpend();
  let money;
  if(!on){ money=''; }
  else if(prov==='google'){
    money = searches
      ? ` · Gemini tokens are free; ${searches} grounded search${searches===1?'':'es'} cost nothing on the free tier, and about ${'KES '+Math.round(e.searchCost*KES)} only if you enabled billing.`
      : ` · costs you nothing on Gemini's free tier`;
  } else {
    money = ` · about $${e.usd.toFixed(3)} (~KES ${Math.round(e.usd*KES)}) so far this session — ${searches} search${searches===1?'':'es'} at $${(COST[prov].search).toFixed(3)} each is the bulk of it`;
  }
  $('tokTxt').textContent = !on ? 'AI off — nothing to spend'
    : pc>=100 ? `Session budget used up — ${spent.toLocaleString()} of ${b.toLocaleString()} tokens.${money} Everything else still works.`
    : `${spent.toLocaleString()} of ${b.toLocaleString()} tokens · ${Math.round(100-pc)}% left${money}`;
}
/* ---------- does this key actually work? ----------
   Rather than trusting a model name I hardcoded months ago — names get retired, and a
   retired name looks exactly like a broken key — ask the provider what THIS key is
   allowed to use, and put the answer in the box. It doubles as the diagnosis: if the
   list comes back, the key and the network are fine and any later failure is quota. */
async function checkKey(){if(window.CD_DEMO)return;
  const key=$('apiKey').value.trim();
  if(key.length<10) return toast('Paste a key first');
  const P=prov();
  if(!P.listUrl) return toast('Cannot list models for '+P.label);
  $('checkBtn').disabled=true;
  $('aiOut').classList.remove('hide');
  $('aiOut').innerHTML='<span style="color:var(--ink-3)">Asking '+P.label+' what this key can use…</span>';
  try{
    const res=await fetch(P.listUrl(),{headers:P.headers(key)});
    const txt=await res.text();
    if(!res.ok){
      const d=diagnose(res.status,txt);
      const why=explain429(d);
      $('aiOut').innerHTML='<b style="color:var(--brick)">The key was refused ('+res.status+')</b>'
        +(why?'<div style="margin-top:8px;color:var(--ink-2)">'+why+'</div>':'')
        +'<div style="margin-top:8px;color:var(--ink-3);font-size:12.5px">'+esc(d.msg.slice(0,220))+'</div>';
      $('checkBtn').disabled=false; return;
    }
    const j=JSON.parse(txt);
    const models=(P.listParse?P.listParse(j):[]).filter(Boolean);
    $('modelList').innerHTML=models.map(m=>`<option value="${esc(m)}">`).join('');
    // an alias never rots; a pinned version always eventually does
    const alias=models.filter(m=>/-latest$/.test(m));
    const cheap=models.filter(m=>/flash-lite|nano|haiku|mini/i.test(m) && !/preview|image|tts|robotics|computer/i.test(m)).slice(0,6);
    const flash=models.filter(m=>/flash|mini|haiku/i.test(m) && !/image|tts|robotics|computer|preview/i.test(m)).slice(0,10);
    $('aiOut').innerHTML =
      `<b style="color:var(--bottle-lite)">The key works.</b>
       <div style="margin-top:6px;color:var(--ink-2)">${P.label} accepted it and offered ${models.length} model${models.length===1?'':'s'}. That means the key, the network and this page are all fine — so if a request still fails from here, it is quota, not setup.</div>
       ${alias.length?`<div style="margin-top:9px;color:var(--ink-3);font-size:11.5px">Aliases — these follow the current model and cannot go stale. Pick one of these unless you have a reason not to:</div>
        <div class="lnks" style="margin-top:5px">${alias.map(m=>`<a href="#s-ai" onclick="useModel('${esc(m)}');return false;" style="border-color:var(--bottle);color:var(--bottle-lite)">${esc(m)} &#9733;</a>`).join('')}</div>`:''}
       ${flash.length?`<div style="margin-top:9px;color:var(--ink-3);font-size:11.5px">Pinned versions. These work until the provider retires them, which it will without telling you:</div>
        <div class="lnks" style="margin-top:5px">${flash.map(m=>`<a href="#s-ai" onclick="useModel('${esc(m)}');return false;">${esc(m)}</a>`).join('')}</div>`:''}
       ${cheap.length?`<div style="margin-top:8px;color:var(--ink-3);font-size:12px">If you keep hitting quota, <b style="color:var(--ochre-lite)">${esc(cheap[0])}</b> is the one to try — the lighter the model, the higher the allowance.</div>`:''}
       <div style="margin-top:8px;color:var(--ink-3);font-size:11.5px">The Model box now suggests all ${models.length} as you type. Note the list shows what your key can <em>see</em>, which is not always what it can <em>call</em> — some are closed to new accounts.</div>`;
    toast(models.length+' models available to this key');
  }catch(e){
    $('aiOut').innerHTML='<b style="color:var(--brick)">Could not reach '+P.label+'</b>'
      +'<div style="margin-top:8px;color:var(--ink-2)">'+esc(e.message)+'. Either you are offline, or this provider blocks calls made straight from a browser. Gemini is the one that reliably permits it.</div>';
  }
  $('checkBtn').disabled=false;
}
/* one automatic step down to a lighter model on a per-minute refusal */
function liteAlt(P,model){
  const alts={anthropic:'claude-haiku-4-5-20251001', google:'gemini-flash-latest', openai:'gpt-4.1-nano'};
  const a=alts[$('aiProv').value];
  return (a && a!==model) ? a : null;
}
function useModel(m){ $('aiModel').value=m; toast('Model set to '+m); drawAiState(); }

async function runAi(){
  const key=$('apiKey').value.trim();
  const b=parseFloat($('budget').value)||0;
  if(spent>=b&&b>0) return toast('Budget used up. Raise it or carry on without AI.');
  const list=DB.evidence[CUR]||[];
  if(!list.length) return toast('File some evidence first');
  const P=prov(), model=$('aiModel').value.trim()||P.model;
  const v=verdict(CUR), m=meta(CUR), r=ratios(CUR);
  const brief = `Counter: ${m[0]} — ${m[1]} (${m[2]}, NSE Kenya).
Computed: P/E ${r.pe===-1?'loss-making':fmt(r.pe,2)}, P/B ${fmt(r.pb,2)}, yield ${fmt(r.yld,2)}%, ROE ${fmt(r.roe,1)}%, D/E ${fmt(r.de,2)}, margin ${fmt(r.marg,1)}%, revenue growth ${fmt(r.rg,1)}%.
Composite ${v.score===null?'n/a':Math.round(v.score)}/100.
Evidence the investor filed, with their own read (-2 bad to +2 strong):
${list.map((e,i)=>`[${i+1}] ${e.kind}${e.src?' · '+e.src:''} · their read ${e.rate>0?'+'+e.rate:e.rate}\n${e.text||'(image only)'}`).join('\n\n')}`;
  const prompt=`You are helping a Kenyan retail investor think, not telling them what to do. Read the file below. In under 300 words: name the two or three things that most affect whether this is worth researching further, say plainly where the investor's own read of the evidence looks like it might be running ahead of what the evidence actually supports, and list what they still need to find out. No recommendation. No hedging filler.

Work ONLY from what is in the file below. Do not add facts about this company from memory — not its history, not its management, not recent news — even if you are confident. Anything you recall may be out of date or about a similarly-named company on another exchange, and the investor cannot tell your recollection from their own notes. Where a fact is missing, name the gap instead of filling it.

${brief}`;
  $('aiBtn').disabled=true; $('aiStat').textContent='Asking '+P.label+'…';
  $('aiOut').classList.remove('hide');
  $('aiOut').innerHTML='<span style="color:var(--ink-3)">Asking '+P.label+'…</span>';
  const note=t=>{ $('aiStat').textContent=t; $('aiOut').innerHTML='<span style="color:var(--ochre-lite)">'+esc(t)+'</span>'; };
  try{
    let j;
    try{ j=await callAPI(P,model,key,P.body(model,prompt),note); }
    catch(e1){
      const lite=liteAlt(P,model);
      if(!lite || !e1.info || e1.info.daily || e1.info.status!==429) throw e1;
      note('Quota refused on '+model+'. Trying '+lite+', which has a higher allowance…');
      $('aiModel').value=lite;
      j=await callAPI(P,lite,key,P.body(lite,prompt),note);
    }
    const out=P.text(j);
    if(!out) throw new Error('empty reply');
    const u=P.used(j); spent+=u; searches+=(P.searches?P.searches(j):0);
    $('aiOut').textContent=out;
    $('aiStat').textContent=`Done · ${u?u.toLocaleString()+' tokens':'tokens not reported'} this run`;
  }catch(err){
    const why=explain429(err.info);
    $('aiOut').innerHTML='<b style="color:var(--brick)">'+esc(String(err.message).slice(0,300))+'</b>'
      + (why?'<div style="margin-top:9px;color:var(--ink-2)">'+why+'</div>':'')
      + '<div style="margin-top:9px;color:var(--ink-3);font-size:12.5px">Sections 01 to 09 never touch this. Your research is unaffected.</div>';
    $('aiStat').textContent='Failed';
  }
  $('aiBtn').disabled=false; drawTokens();
}

