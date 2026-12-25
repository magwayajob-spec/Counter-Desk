/* Registration needs the hosted app and a secure context. */
(function pwa(){
  try{
    var secure=location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1';
    if(!secure||!('serviceWorker' in navigator)) return;          // opened from a file: nothing to do
    /* Android only offers "Install" when it can fetch a real manifest, icons and a service worker
       from the same address. manifest.webmanifest, sw.js and the icon-*.png files must sit next to this page. */
    addEventListener('load',function(){ navigator.serviceWorker.register('sw.js').catch(function(){}); });
  }catch(e){}
})();
/* Chrome fires this instead of showing its own prompt; catch it so we can offer the
   install at a moment that makes sense rather than the moment the page loads. */
let INSTALL=null;
addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); INSTALL=e; drawInstall(); });
addEventListener('appinstalled',()=>{ track('installed'); try{ localStorage.setItem('cd-inst','1'); }catch(e){} INSTALL=null; drawInstall(); toast('Installed. It opens from your apps now, and works offline.'); });
function drawInstall(){
  const b=$('installBtn'); if(!b) return;
  const standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone || false;
  if(standalone){ b.textContent='Already running as an app'; b.disabled=true; b.style.opacity=.6; return; }
  b.style.display = INSTALL ? '' : 'none';
}
async function doInstall(){
  if(!INSTALL) return;
  INSTALL.prompt();
  try{ await INSTALL.userChoice; }catch(e){}
  INSTALL=null; drawInstall();
}

