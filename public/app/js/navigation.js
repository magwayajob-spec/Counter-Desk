/* ============ MISC ============ *//* ============ MISC ============ */
let tid;
function toast(m){ const t=$('toast'); t.textContent=m; t.classList.add('up'); clearTimeout(tid); tid=setTimeout(()=>t.classList.remove('up'),2200); }
/* ---- the one-click grabber ----
   Runs on the source page, where same-origin rules don't apply. Reads the biggest
   table, writes it to the clipboard as tab-separated text, which is exactly the
   shape the bulk price reader handles best. Sends nothing anywhere. */
const BMK_SRC = `(function(){
 var ts=[].slice.call(document.querySelectorAll('table'));
 if(!ts.length){alert('No table found on this page.');return;}
 ts.sort(function(a,b){return b.rows.length-a.rows.length});
 var t=ts[0];
 var out=[].slice.call(t.rows).map(function(r){
   return [].slice.call(r.cells).map(function(c){
     return (c.innerText||c.textContent||'').trim().replace(/\\s+/g,' ');
   }).join('\\t');
 }).join('\\n');
 function done(){alert('Copied '+t.rows.length+' rows.\\n\\nPaste it into the Counter Desk.');}
 if(navigator.clipboard&&navigator.clipboard.writeText){
   navigator.clipboard.writeText(out).then(done,fallback);
 } else fallback();
 function fallback(){
   var a=document.createElement('textarea');a.value=out;a.style.position='fixed';a.style.opacity=0;
   document.body.appendChild(a);a.select();try{document.execCommand('copy');done();}
   catch(e){alert('Could not copy automatically. Select the table by hand.');}
   a.remove();
 }
})();`;
const BMK = 'javascript:' + encodeURIComponent(BMK_SRC.replace(/\n\s*/g,''));
(function(){
  const a=$('bmk');
  if(a){ a.setAttribute('href',BMK); a.addEventListener('click',e=>{ e.preventDefault(); toast('Drag this onto your bookmarks bar — it works on the source page, not here'); }); }
})();
function copyBmk(){
  navigator.clipboard.writeText(BMK).then(
    ()=>toast('Copied. Make a new bookmark and paste that as the address.'),
    ()=>toast('Copy blocked. Right-click the green button and copy the link address.'));
}

$('srcs').innerHTML=SOURCES.map(s=>`<a class="src" href="${s[2]}" target="_blank" rel="noopener">
  <b>${s[0]}${s[3]==='key'?' <span class="pill y" style="vertical-align:middle">start here</span>':''}</b><span>${s[1]}</span></a>`).join('');
$('countN').textContent=BOARD.length+' counters on the board';
/* ---------- accordion ----------
   Ten open sections is a wall. Closed, the page is a contents list you can read in one
   look — and each heading carries its own summary, so you can see what is inside without
   opening it. Collapsed content stays in the DOM and keeps updating; only its display is
   off. Anything that jumps to a block opens the section around it first, otherwise the
   link lands on something invisible. */
function sectionOf(el){ while(el && el.tagName!=='SECTION') el=el.parentElement; return el; }
function openSection(id,scroll){
  const el=typeof id==='string'?$(id):id; if(!el) return;
  el.classList.remove('closed');
  markRail();
  if(scroll) setTimeout(()=>el.scrollIntoView({behavior:'smooth',block:'start'}),60);
}
function toggleSection(el){
  el.classList.toggle('closed');
  markRail();
  if(!el.classList.contains('closed')) setTimeout(()=>{
    const r=el.getBoundingClientRect();
    if(r.top<0||r.top>window.innerHeight*0.6) el.scrollIntoView({behavior:'smooth',block:'start'});
  },60);
}
function openOnly(id){
  document.querySelectorAll('main section').forEach(x=>x.classList.toggle('closed',x.id!==id));
  markRail();
}
function openAll(open){
  document.querySelectorAll('main section').forEach(x=>x.classList.toggle('closed',!open));
  markRail();
  if(!open) window.scrollTo({top:0,behavior:'smooth'});
}
function markRail(){
  try{ syncAria(); }catch(e){}
  document.querySelectorAll('.rail a').forEach(a=>{
    const el=$(a.getAttribute('href').slice(1));
    a.classList.toggle('on', !!el && !el.classList.contains('closed'));
  });
}
/* A div with a click handler is invisible to a keyboard and to a screen reader. These are
   controls, so they have to say so: role, tab stop, Enter/Space, and an aria-expanded that
   actually tracks state. */
function wireDisclosure(head, getHost, isOpen){
  head.setAttribute('role','button');
  head.setAttribute('tabindex','0');
  const sync=()=>head.setAttribute('aria-expanded', isOpen()?'true':'false');
  const hit=e=>{ if(e.target.closest('a,button,select,input,textarea')) return; toggle(); };
  const toggle=()=>{ getHost().classList.toggle(getHost().tagName==='SECTION'?'closed':'folded'); sync(); markRail(); };
  head.addEventListener('click',hit);
  head.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '){ if(e.target.closest('a,button,select,input,textarea')) return;
      e.preventDefault(); toggle(); }
  });
  sync();
  return sync;
}
const _syncs=[];
document.querySelectorAll('main section > .head').forEach(h=>{
  const sec=sectionOf(h);
  h.setAttribute('aria-controls',sec.id);
  _syncs.push(wireDisclosure(h,()=>sec,()=>!sec.classList.contains('closed')));
});
document.querySelectorAll('.card.foldable > .chead').forEach(h=>{
  const card=h.parentElement;
  _syncs.push(wireDisclosure(h,()=>card,()=>!card.classList.contains('folded')));
});
function syncAria(){ _syncs.forEach(f=>{ try{f();}catch(e){} }); }
/* every in-page link must open what it points at */
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="#"]'); if(!a) return;
  const id=a.getAttribute('href').slice(1); if(!id) return;
  const target=$(id); if(!target) return;
  e.preventDefault();
  const sec=sectionOf(target);
  if(a.closest('.rail')){ openOnly(sec?sec.id:id); }
  else if(sec) openSection(sec,false);
  const card=target.closest('.card.foldable'); if(card) card.classList.remove('folded');
  setTimeout(()=>target.scrollIntoView({behavior:'smooth',block:'start'}),70);
});

(function(){
  const v=$('vintage'); if(!v) return;
  v.innerHTML='<b>Board checked '+VINTAGE+'; known changes noted to '+BOARD_UPDATED+'.</b> Not a fresh line-by-line check. Since July: <b>Quickmart</b> (retailer) listed in October at KES 7.50, about 4bn shares, but its ticker is not confirmed here, so use <i>Add a counter that isn\'t listed</i> once you have it from the NSE price list. <b>NCBA</b> shares were suspended 21 Oct for the Nedbank takeover and are due to resume after a block trade. <b>Bamburi</b> stays suspended with delisting pending (Amsons holds 96.5%). Verify against the <a href="https://www.nse.co.ke/listed-companies/" target="_blank" rel="noopener" style="color:var(--bottle-lite)">NSE list of issuers</a>.';
})();

function applyTheme(t){
  if(t==='light') document.documentElement.setAttribute('data-theme','light'); else document.documentElement.removeAttribute('data-theme');
  const x=$('themeTxt'); if(x) x.textContent=t==='light'?'Light':'Dark';
  const m=document.querySelector('meta[name="theme-color"]'); if(m) m.setAttribute('content',t==='light'?'#e8f0eb':'#050b09');
}
function toggleTheme(){
  const t=document.documentElement.getAttribute('data-theme')==='light'?'dark':'light';
  applyTheme(t);
  try{ localStorage.setItem('counterdesk.theme',t); }catch(e){}
  try{ drawAll(); }catch(e){}
}
applyTheme(document.documentElement.getAttribute('data-theme')==='light'?'light':'dark');
fillSectors();
restore();
$('selSector').value='Telecommunication';
onSector();
setRate(0); onProv(); stats();
document.querySelectorAll('main section').forEach(x=>{ if(x.id!=='s-counter') x.classList.add('closed'); });
setView('dash');
['c-short','c-market','c-pershare','c-accounts','bankBlock','insBlock'].forEach(k=>{ const e=$(k); if(e) e.classList.add('folded'); });
markRail();
dirty=false; updSaveChip();

window.cdMainReady=true;
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&window.cdEmail){drawBook();drawHold();drawConc();drawOwnHead();drawDashHead();drawCockpit();referenceStatus()}});
