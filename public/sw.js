/* Clean-up for people who installed Counter Desk before it moved to /app/.
   Their phone still has an old service worker registered at this address. When it checks for an update
   it finds this file, which removes the old saved copy and unregisters itself, then reloads the page.
   (The site opened from the home screen then sends them on to /app/.) New visitors never register this. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil((async function () {
    var keys = await caches.keys();
    await Promise.all(keys.filter(function (k) { return k.indexOf('counterdesk-') === 0; }).map(function (k) { return caches.delete(k); }));
    await self.registration.unregister();
    var cs = await self.clients.matchAll({ type: 'window' });
    cs.forEach(function (c) { try { c.navigate(c.url); } catch (x) {} });
  })());
});
