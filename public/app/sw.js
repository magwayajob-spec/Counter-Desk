/* Counter Desk service worker (the app, served from /app/): makes it installable and lets it open offline.
   Bump VERSION when you publish a new app/index.html so phones drop the old copy.
   The page itself is fetched from the network first, so anyone online always gets the latest published
   version; the saved copy is only used when there is no connection. */
const VERSION='1.5.0-r1', CACHE='cdapp-'+VERSION;
const CORE=['./','index.html','manifest.webmanifest','account.js','handoff.js','terms','privacy','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png'];
self.addEventListener('install',e=>{ e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('cdapp-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch',e=>{
  const r=e.request, u=new URL(r.url);
  // never cache the counting script or its hits, the account API, AI calls, other sites or the update check
  if(r.method!=='GET'||u.origin!==location.origin||u.pathname.indexOf('/gc/')===0||u.pathname.indexOf('/api/')===0||r.cache==='no-store'||u.search.indexOf('check=')>-1) return;
  if(r.mode==='navigate'){
    const isApp=u.pathname==='/app/'||u.pathname==='/app/index.html';
    if(isApp){      // the app itself: newest copy when online, saved copy when not
      e.respondWith(fetch(r).then(res=>{ if(res.ok&&!res.redirected){ const k=res.clone(); caches.open(CACHE).then(c=>c.put('index.html',k)); } return res; })
        .catch(()=>caches.match('index.html').then(m=>m||caches.match('./'))));
    } else {        // other pages (Terms, Privacy): never overwrite the saved app with them
      e.respondWith(fetch(r).then(res=>{ if(res.ok){ const k=res.clone(); caches.open(CACHE).then(c=>c.put(r,k)); } return res; })
        .catch(()=>caches.match(r).then(m=>m||caches.match('index.html'))));
    }
    return; }
  e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{ if(res.ok){ const k=res.clone(); caches.open(CACHE).then(c=>c.put(r,k)); } return res; })));
});
