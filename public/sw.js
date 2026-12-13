/* Retired. Until version 1.5 the app lived at the top of this site and registered this file as its
   service worker. The app now lives at /app/ with its own worker (/app/sw.js), and the top of the site
   is the website, which needs no worker. Browsers that still have the old worker fetch this file when
   they next visit; it clears the old saved copy of the app, steps aside and lets the site load normally.
   Nothing the person typed is touched: their desk is in localStorage, not in these caches. */
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>{
  e.waitUntil((async()=>{
    try{ const ks=await caches.keys(); await Promise.all(ks.filter(k=>k.startsWith('counterdesk-')).map(k=>caches.delete(k))); }catch(x){}
    try{ await self.registration.unregister(); }catch(x){}
    try{ const cs=await self.clients.matchAll({type:'window'}); cs.forEach(c=>{ try{ c.navigate(c.url); }catch(x){} }); }catch(x){}
  })());
});
