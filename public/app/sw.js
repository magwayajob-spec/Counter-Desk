/* Counter Desk service worker: makes the app installable and lets it open offline.
   Bump VERSION when you publish a new index.html so phones drop the old copy. */
const VERSION='1.10.0-r1', CACHE='counterdesk-'+VERSION;
const CORE=["./", "demo.css?v=1100", "js/demo.js?v=1100", "manifest.webmanifest", "terms", "privacy", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png", "mobile.css?v=1100", "js/startup.js?v=1100", "js/portfolio.js?v=1100", "js/directory.js?v=1100", "js/scoring.js?v=1100", "js/imports.js?v=1100", "js/screening.js?v=1100", "js/installation.js?v=1100", "js/validation.js?v=1100", "js/holdings.js?v=1100", "js/risk.js?v=1100", "js/dashboard-ui.js?v=1100", "js/capture.js?v=1100", "js/market-data.js?v=1100", "js/calendar.js?v=1100", "js/storage.js?v=1100", "js/ai.js?v=1100", "js/profiles.js?v=1100", "js/history.js?v=1100", "js/research.js?v=1100", "js/macro.js?v=1100", "js/reports.js?v=1100", "js/lookup.js?v=1100", "js/charts.js?v=1100", "js/navigation.js?v=1100", "i18n-core.js?v=1100", "i18n-app.js?v=1100", "js/push.js?v=1100", "account.js?v=1100"];
self.addEventListener('install',e=>{ e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('counterdesk-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch',e=>{
  const r=e.request, u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin||u.pathname.indexOf('/gc/')===0||u.pathname.indexOf('/api/')===0||r.cache==='no-store'||u.search.indexOf('check=')>-1) return;   // never cache the counting script or its hits   // AI calls, other sites and the update check go straight to the network
  if(r.mode==='navigate'){
    const isApp=u.pathname.endsWith('/')||u.pathname.endsWith('/index.html');
    if(isApp){      // the app itself: newest copy when online, saved copy when not
      e.respondWith(fetch(r).then(res=>{ if(res.ok&&!res.redirected){ const k=res.clone(); caches.open(CACHE).then(c=>c.put('./',k)); } return res; })
        .catch(()=>caches.match('./')));
    } else {        // other pages (Terms, Privacy): never overwrite the saved app with them
      e.respondWith(fetch(r).then(res=>{ if(res.ok){ const k=res.clone(); caches.open(CACHE).then(c=>c.put(r,k)); } return res; })
        .catch(()=>caches.match(r).then(m=>m||caches.match('./'))));
    }
    return; }
  e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{ if(res.ok){ const k=res.clone(); caches.open(CACHE).then(c=>c.put(r,k)); } return res; })));
});

self.addEventListener('push',event=>{
 let p={};try{p=event.data.json()}catch{}
 event.waitUntil(self.registration.showNotification(p.title||'Counter Desk',{body:p.body||'Check your alerts.',icon:'./icon-192.png'}));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil(self.clients.openWindow('/app/?alerts=1'));
});
