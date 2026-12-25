/* ============ FILE ============ */
/* ---------- file encryption ----------
   Real, not a curtain: AES-GCM with a key stretched from your password by PBKDF2
   (210k rounds). The password never leaves this page and is never stored. The unbreakable
   consequence, stated plainly because it is the whole point: lose the password and the
   file is gone. A recoverable lock is not a lock. Encryption is OPTIONAL — a plain save
   still works, so your existing files keep opening and a forgotten password can never lock
   you out of the tool itself, only out of one encrypted file you chose to make. */
const ENC_MAGIC='NSECRYPT1';   // marks an encrypted file so load knows to ask for a password
const b64={
  enc:buf=>btoa(String.fromCharCode(...new Uint8Array(buf))),
  dec:str=>Uint8Array.from(atob(str),c=>c.charCodeAt(0))
};
async function deriveKey(pw,salt){
  const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey(
    {name:'PBKDF2',salt,iterations:210000,hash:'SHA-256'},
    base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function encryptDB(pw){
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await deriveKey(pw,salt);
  const data=new TextEncoder().encode(JSON.stringify(DB));
  const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,data);
  return JSON.stringify({_enc:ENC_MAGIC,salt:b64.enc(salt),iv:b64.enc(iv),ct:b64.enc(ct)});
}
async function decryptFile(obj,pw){
  const salt=b64.dec(obj.salt), iv=b64.dec(obj.iv), ct=b64.dec(obj.ct);
  const key=await deriveKey(pw,salt);
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv},key,ct);   // throws if pw wrong
  return JSON.parse(new TextDecoder().decode(plain));
}
function download(text,mime){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([text],{type:mime}));
  a.download=`nse-research-${new Date().toISOString().slice(0,10)}.json`;
  a.click(); URL.revokeObjectURL(a.href);
}
async function saveFile(encrypt){
  if(encrypt){
    const C=(typeof window!=='undefined'&&window.crypto)||crypto;
    if(!(C&&C.subtle)) return toast('This browser cannot encrypt — save without a password, or use a newer browser');
    const pw=prompt('Password to lock this file.\n\nWrite it somewhere safe first. If you forget it, this file cannot be opened by anyone, including me — there is no reset. That is what makes it real protection.');
    if(pw===null) return;                       // cancelled
    if(pw.length<6) return toast('Use at least 6 characters, or save without a password');
    const again=prompt('Type the same password again, to be sure of it:');
    if(again!==pw) return toast('Those did not match — nothing saved. Try again.');
    try{
      const text=await encryptDB(pw);
      download(text,'application/octet-stream');
      dirty=false; updSaveChip();
      toast('Saved and locked. Keep the password safe — there is no way back without it.');
    }catch(e){ toast('Encryption failed: '+String(e.message||e).slice(0,60)); }
    return;
  }
  download(JSON.stringify(DB,null,1),'application/json');
  dirty=false; updSaveChip(); toast('Saved to your downloads');
}
/* One place that knows the shape of a saved file. Both load paths use it, so adding a
   field to DB can never again mean older loaders quietly drop it. */
function hydrate(o){
  return {
    counters: o.counters||{}, evidence: o.evidence||{}, extra: cleanExtra(o.extra), events: cleanEvents(o.events),
    ai: o.ai||{}, hist: o.hist||{}, facts: o.facts||{}, prof: cleanProf(o.prof), yrs: cleanYrs(o.yrs), thesis: cleanThesis(o.thesis), acts: cleanActs(o.acts), chk: cleanChk(o.chk), srcs: cleanSrcs(o.srcs), macro: cleanMacro(o.macro), expo: cleanExpo(o.expo),
    pos: o.pos||'', coe: o.coe||'', grow: o.grow||'',
    rf: o.rf||'', rfSet: o.rfSet||'', erp: o.erp||'', comm: o.comm||'', wht: o.wht||'',
    hold: o.hold||{}, log: o.log||{},
    version: o.version||1,
    ext: (o.ext&&typeof o.ext==='object'&&!Array.isArray(o.ext))?o.ext:{}
  };
}
function applyLoaded(o){if(window.CD_DEMO)return;
  const r=inspectFile(o);
  if(r.fatal.length){ reportLoad(r); toast(r.fatal[0].slice(0,90)); openSection('s-file',true); return; }
  o=r.db;
      // Rebuild every part of the file, not just the parts that existed when this loader
      // was first written. Anything missed here is silently destroyed on open, and since
      // the file IS the account, that is the most expensive bug available.
      DB=hydrate(o);
      // Land on work, not on Eaagads. Opening your file and seeing a blank counter looks
      // exactly like the load failed, and the first thing you would do is load it again.
      // "Has data" is useless as a signal: one price-list paste fills all 71. What matters
      // is where you did WORK — anything beyond the fields a bulk paste writes.
      const BULKF=['price','asOf','vol','hi52','lo52'];
      const worked=Object.keys(DB.counters).filter(k=>
        Object.keys(DB.counters[k]).some(f=>!BULKF.includes(f) && DB.counters[k][f]!=='' && DB.counters[k][f]!==undefined));
      const land = Object.keys(DB.hold||{})[0]                    // something you own
                || (CUR && worked.includes(CUR) ? CUR : null)     // where you left off
                || worked[0]                                      // anything you researched
                || CUR || 'SCOM';
      fillSectors();
      $('selSector').value=sectorOf(land)||SECTORS[0]; onSector();
      $('selCounter').value=land; onCounter();
      $('posSize').value=DB.pos||''; $('coeIn').value=DB.coe||''; $('growIn').value=DB.grow||'';
      $('rfIn').value=DB.rf||''; $('erpIn').value=DB.erp||''; $('commIn').value=DB.comm||'';
  drawAll();
  reportLoad(r);
  const extra=r.repaired.length?`, ${r.repaired.length} thing${r.repaired.length===1?'':'s'} repaired`:'';
  toast(`Opened: ${r.stats.counters} counters${r.stats.held?', '+r.stats.held+' held':''}${extra}`);
  flush(true); stats();
}
async function loadFileIn(f){
  if(!f) return;
  snapshotSave('opening a saved file');   // the classic way to lose an afternoon
  const text=await f.text();
  let o;
  try{ o=JSON.parse(text); }
  catch(e){
    const looksHtml=/^\s*<!?[a-z]/i.test(text), empty=!text.trim();
    const why = empty ? 'That file is empty — the download may not have finished.'
      : looksHtml ? 'That is a web page, not a saved desk. If you saved from a browser dialog, pick "Save link as" rather than "Save page as".'
      : 'That file is not readable as JSON, so it is either not one of ours or it was damaged in transit. Nothing on your desk was changed.';
    reportLoad({fatal:[why],repaired:[],notes:[],stats:null});
    openSection('s-file',true);
    return toast(why.slice(0,90));
  }
  // encrypted? ask for the password and decrypt before hydrating
  if(o && o._enc===ENC_MAGIC){
    const C=(typeof window!=='undefined'&&window.crypto)||crypto;
    if(!(C&&C.subtle)) return toast('This file is encrypted, but this browser cannot decrypt it. Try a newer browser.');
    for(let tries=0;tries<3;tries++){
      const pw=prompt(tries===0?'This file is locked. Enter its password:':'Wrong password. Try again ('+(3-tries)+' left):');
      if(pw===null) return toast('Cancelled — nothing opened');
      try{ const dec=await decryptFile(o,pw); applyLoaded(dec); return; }
      catch(e){ /* wrong password throws; loop */ }
    }
    return toast('Could not open it — wrong password three times. Nothing was changed.');
  }
  try{ applyLoaded(o); }
  catch(err){
    reportLoad({fatal:['The file passed its checks but failed while loading: '+String(err&&err.message||err).slice(0,120)+'. Nothing was changed.'],repaired:[],notes:[],stats:null});
    toast('That file could not be opened');
  }
}
function exportCsv(){
  const sec=sectorOf(CUR);
  const peers=allCounters().filter(c=>c[2]===sec);
  const head=['Ticker','Name','Price','P/E','P/B','Yield %','ROE %','D/E','Margin %','Rev growth %','Score'];
  const rows=peers.map(p=>{ const r=ratios(p[0]);
    return [p[0],`"${p[1]}"`,d(p[0]).price??'',r.pe===-1?'loss':(r.pe?.toFixed(2)??''),r.pb?.toFixed(2)??'',r.yld?.toFixed(2)??'',r.roe?.toFixed(1)??'',r.de?.toFixed(2)??'',r.marg?.toFixed(1)??'',r.rg?.toFixed(1)??'',coreScore(p[0])?Math.round(coreScore(p[0])):''].join(',');
  });
  const blob=new Blob([head.join(',')+'\n'+rows.join('\n')],{type:'text/csv'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`nse-${sec.replace(/\W+/g,'-').toLowerCase()}.csv`; a.click();
  toast('Sector table exported');
}
function wipe(){
  if(!confirm('This clears every figure and every piece of evidence you have entered.\n\nA checkpoint is taken first, so this is recoverable from section 09. Continue?')) return;
  snapshotSave('wiping the desk');
  pushUndo('clearing the desk');
  DB={counters:{},evidence:{},extra:[],events:[],ai:{},hist:{},facts:{},prof:{},yrs:{},thesis:{},acts:{},chk:{},srcs:{},macro:cleanMacro({}),expo:{},hold:{},log:{},pos:'',coe:'',grow:'',rf:'',rfSet:'',erp:'',comm:'',wht:'',version:14};
  try{ if(lsOK) localStorage.removeItem(LS); }catch(e){}   // history deliberately survives a wipe
  fillSectors(); onSector(); flush(true); toast('Desk cleared'); stats();
}
function stats(){
  const cs=Object.keys(DB.counters).filter(k=>Object.keys(DB.counters[k]).length).length;
  const ev=Object.values(DB.evidence).reduce((p,c)=>p+c.length,0);
  const bytes=new Blob([JSON.stringify(DB)]).size;
  $('fileStat').textContent=`${cs} counter${cs===1?'':'s'} with figures · ${ev} evidence item${ev===1?'':'s'} · ${(bytes/1024).toFixed(1)} KB if saved now`;
}
/* ---------- AUTOSAVE: three tiers, and it tells you which one you're on ----------
   1. disk    — File System Access API. Real autosave into a real file you chose.
   2. browser — localStorage. Survives a refresh on this browser only.
   3. none    — sandboxed preview. Manual save only, and it says so.               */
let saveMode='none', fh=null, saveTimer=null, lastSaved=null;
let LS='',LSH='';
function selectLocalDesk(email){if(window.CD_DEMO)return;
  const key='counterdesk.v2:'+email;
  if(LS===key)return;
  if(LS){location.reload();throw Error('Reloading after account change')}
  clearTimeout(saveTimer);LS=key;LSH='counterdesk.hist.v1:'+email;
  if(lsOK){
    let prev={};try{prev=JSON.parse(localStorage.getItem('counterdesk.sync')||'{}')||{}}catch{}
    const old=localStorage.getItem('counterdesk.v2');
    if(old&&!localStorage.getItem(LS)&&(prev.email===email||(!prev.email&&confirm('Import the earlier, unassigned research on this device into '+email+'? Only continue if it belongs to you.')))){
      localStorage.setItem(LS,old);
      const hist=localStorage.getItem('counterdesk.hist.v1');if(hist)localStorage.setItem(LSH,hist);
      localStorage.removeItem('counterdesk.v2');localStorage.removeItem('counterdesk.hist.v1');
    }
  }
  restore();fillSectors();$('selSector').value='Telecommunication';onSector();drawCheckpoints();
}
/* ---------- the last three, not just the last ----------
   One autosave slot means one bad moment loses everything: opening an old file over new
   work, a wipe you meant to cancel, a bulk paste onto the wrong board. Undo covers one
   step and dies on refresh. So keep a short rolling history of whole-DB snapshots, taken
   before anything destructive, and let you put one back. Three is deliberate: enough to
   escape a mistake, small enough not to fill the browser's storage. */
const HIST_KEEP=3;
function histRead(){
  if(!lsOK||!LSH) return [];
  try{ const r=localStorage.getItem(LSH); return r?JSON.parse(r):[]; }catch(e){ return []; }
}
function histWrite(a){
  if(!lsOK) return false;
  try{ localStorage.setItem(LSH,JSON.stringify(a)); return true; }
  catch(e){
    // out of space: drop the oldest and try once more rather than failing silently
    try{ localStorage.setItem(LSH,JSON.stringify(a.slice(0,Math.max(1,a.length-1)))); return true; }
    catch(e2){ return false; }
  }
}
function dbSize(){ return Object.keys(DB.counters).filter(k=>Object.keys(DB.counters[k]).length).length; }
function snapshotSave(why){if(window.CD_DEMO)return;
  if(!lsOK) return;
  const counters=dbSize();
  const held=Object.keys(DB.hold||{}).length;
  if(!counters && !held && !Object.keys(DB.evidence||{}).length) return;   // nothing worth keeping
  const a=histRead();
  const last=a[0];
  // don't stack near-identical snapshots from rapid edits
  if(last && Date.now()-new Date(last.at).getTime() < 60000 && last.why===why) return;
  a.unshift({at:new Date().toISOString(), why:why||'checkpoint', counters, held, data:DB});
  histWrite(a.slice(0,HIST_KEEP));
  drawCheckpoints();
}
function restoreSnap(i){
  const a=histRead(), snap=a[i];
  if(!snap) return toast('That checkpoint has gone');
  const now=dbSize();
  if(!confirm(`Put back the checkpoint from ${new Date(snap.at).toLocaleString()}?\n\nIt holds ${snap.counters} counter${snap.counters===1?'':'s'}. What is open now (${now}) will be saved as a checkpoint first, so this is reversible.`)) return;
  snapshotSave('before restoring a checkpoint');
  pushUndo('restoring a checkpoint');
  DB=hydrate(snap.data);
  $('coeIn').value=DB.coe||''; $('growIn').value=DB.grow||''; $('posSize').value=DB.pos||'';
  $('rfIn').value=DB.rf||''; $('erpIn').value=DB.erp||''; $('commIn').value=DB.comm||'';
  fillSectors(); onSector(); fillForm(); drawAll(); markDirty();
  toast(`Restored ${snap.counters} counters from ${new Date(snap.at).toLocaleDateString()}`);
}
function drawCheckpoints(){
  const box=$('ckptOut'); if(!box) return;
  const a=histRead();
  if(!lsOK){ box.innerHTML=`<p class="calnote" style="text-align:left">This browser will not let the page store anything, so there are no checkpoints. Save to a file by hand and keep your own copies.</p>`; return; }
  if(!a.length){ box.innerHTML=`<p class="calnote" style="text-align:left">No checkpoints yet. One is taken automatically before anything that could lose work &mdash; opening a file, wiping, or a bulk paste &mdash; and the last ${HIST_KEEP} are kept here.</p>`; return; }
  box.innerHTML=`<table class="tbl"><thead><tr><th>Taken</th><th>Before</th><th class="num">Counters</th><th></th></tr></thead><tbody>
    ${a.map((x,i)=>{
      const d0=new Date(x.at), mins=Math.round((Date.now()-d0.getTime())/60000);
      const ago = mins<1?'just now' : mins<60?`${mins} min ago` : mins<1440?`${Math.round(mins/60)} h ago` : `${Math.round(mins/1440)} d ago`;
      return `<tr><td><b>${ago}</b><br><span style="color:var(--ink-3);font-size:11px">${d0.toLocaleString()}</span></td>
        <td style="color:var(--ink-2)">${esc(x.why)}</td>
        <td class="num">${x.counters}${x.held?`<br><span style="color:var(--ink-3);font-size:11px">${x.held} held</span>`:''}</td>
        <td><button class="ghost" style="padding:3px 10px;font-size:12px" onclick="restoreSnap(${i})">Put this back</button></td></tr>`;
    }).join('')}</tbody></table>
    <p class="calnote" style="text-align:left;margin-top:8px">Checkpoints live in this browser only, and a browser clean-out removes them. They are a safety net for a bad moment, not a backup &mdash; the file you save to disk is still the thing that lasts.</p>`;
}
let lsOK=false;
try{ localStorage.setItem('__probe','1'); localStorage.removeItem('__probe'); lsOK=true; }catch(e){ lsOK=false; }
if(lsOK) saveMode='browser';

async function pickLiveFile(){
  if(!window.showSaveFilePicker) return toast('This browser can\'t autosave to disk. Save to a file by hand instead.');
  try{
    fh=await window.showSaveFilePicker({suggestedName:'nse-research.json',
      types:[{description:'Counter Desk research',accept:{'application/json':['.json']}}]});
    saveMode='disk'; await flush(true); toast('Autosaving to that file from now on');
  }catch(e){ /* user cancelled */ }
  updSaveChip();
}
async function writeDisk(){
  if(!fh) return false;
  try{ const w=await fh.createWritable(); await w.write(JSON.stringify(DB,null,1)); await w.close(); return true; }
  catch(e){ saveMode=lsOK?'browser':'none'; fh=null; toast('Lost the file handle. Falling back.'); return false; }
}
async function flush(now){if(!LS)return;
  clearTimeout(saveTimer);
  const go=async()=>{
    let ok=false;
    if(saveMode==='disk') ok=await writeDisk();
    else if(saveMode==='browser'){ try{ localStorage.setItem(LS,JSON.stringify(DB)); ok=true; }catch(e){ saveMode='none'; } }
    if(ok){ dirty=false; lastSaved=new Date(); }
    updSaveChip();
  };
  if(now) return go();
  saveTimer=setTimeout(go,900);
}
function updSaveChip(){
  const chip=$('saveChip'), dot=chip.querySelector('.dot');
  const t={disk:'Autosaved to disk',browser:'Autosaved in browser',none:'Manual save only'}[saveMode];
  if(saveMode==='none'){ $('saveTxt').textContent=dirty?'Unsaved':'Manual save only'; dot.classList.toggle('on',dirty); }
  else { $('saveTxt').textContent=dirty?'Saving…':t; dot.classList.toggle('on',dirty); }
  chip.title = {
    disk:'Every change is written straight into the file you picked.',
    browser:'Changes are kept in this browser. Save to a file to move them anywhere else.',
    none:'This preview blocks browser storage. Download the file and open it locally for autosave, or save by hand.'
  }[saveMode];
  const b=$('saveBanner');
  if(b){
    b.innerHTML = saveMode==='disk'
      ? `<b>Autosave is on.</b> Every change goes straight into the file you picked${lastSaved?` — last written ${lastSaved.toLocaleTimeString()}`:''}. Close the tab whenever you like.`
      : saveMode==='browser'
      ? `<b>Autosave is on, in this browser only.</b> Your work survives a refresh or a crash on this machine. Account sync keeps a separate copy. Check its status above. <button class="ghost" style="padding:4px 9px;margin-left:6px" onclick="pickLiveFile()">Autosave into a real file instead</button>`
      : `<b>No autosave here.</b> This preview blocks browser storage, so nothing persists if you close the tab. Download this page and open the file from your own machine and autosave switches itself on. Until then, use Save to a file. <button class="ghost" style="padding:4px 9px;margin-left:6px" onclick="pickLiveFile()">Try autosaving into a file</button>`;
  }
}
/* Bulk apply rewrites 55 prices in one click and Clear everything is exactly what it says.
   Both deserve a way back. One level is enough to cover the honest mistake. */
let UNDO=null;
function pushUndo(label){ UNDO={label, snap:JSON.stringify(DB), when:Date.now()}; drawUndo(); }
function undo(){
  if(!UNDO) return toast('Nothing to undo');
  const cur=JSON.stringify(DB);
  try{ DB=JSON.parse(UNDO.snap); }catch(e){ return toast('Could not undo'); }
  UNDO={label:'Redo', snap:cur, when:Date.now()};
  fillSectors(); $('selSector').value=sectorOf(CUR)||SECTORS[0]; onSector();
  $('posSize').value=DB.pos||''; $('coeIn').value=DB.coe||''; $('growIn').value=DB.grow||'';
  drawAll(); drawUndo(); toast('Undone');
}
function drawUndo(){
  const b=$('undoBtn'); if(!b) return;
  b.classList.toggle('hide',!UNDO);
  if(UNDO) b.textContent='Undo: '+UNDO.label;
}
function markDirty(){if(window.CD_DEMO)return; dirty=true; updSaveChip(); flush(false); stats(); }
function restore(){if(window.CD_DEMO)return;
  if(!lsOK||!LS) return;
  let raw; try{ raw=localStorage.getItem(LS); }catch(e){ return; }
  if(!raw) return;
  try{
    const o=JSON.parse(raw);
    const cs=Object.keys(o.counters||{}).filter(k=>Object.keys(o.counters[k]).length).length;
    if(!o.counters)return;
    DB=hydrate(o);
      $('coeIn').value=DB.coe||''; $('growIn').value=DB.grow||'';
      $('posSize').value=DB.pos||''; $('rfIn').value=DB.rf||'';$('erpIn').value=DB.erp||'';$('commIn').value=DB.comm||'';
    toast(`Picked up where you left off — ${cs} counter${cs===1?'':'s'} restored`);
  }catch(e){}
}
window.addEventListener('beforeunload',e=>{
  const anything=Object.keys(DB.counters).some(k=>Object.keys(DB.counters[k]).length);
  if(dirty && anything && saveMode==='none'){ e.preventDefault(); e.returnValue=''; }
});

