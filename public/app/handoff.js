/* Counter Desk: the install hand-off from the website.
   The website's Install button opens /app/?install=1. A browser only lets a page show its install
   prompt in answer to a tap on that same page, so this puts one clear button in front of the person
   and runs the app's own install code when it is tapped. The app always comes from the live site, so
   what gets installed is the newest published version.
   Without ?install=1 this file does nothing at all. */
(function () {
  'use strict';
  var q = new URLSearchParams(location.search);
  if (q.get('install') !== '1') return;
  try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}   // keep the address tidy

  function standalone() { try { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; } catch (e) { return false; } }
  if (standalone()) return;

  var ua = navigator.userAgent || '';
  var iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var $ = function (id) { return document.getElementById(id); };

  var css = document.createElement('style');
  css.textContent =
    '#hoSheet{position:fixed;inset:0;z-index:140;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.55);padding:16px}' +
    '@media(min-width:640px){#hoSheet{align-items:center}}' +
    '#hoSheet .hb{max-width:440px;width:100%;background:var(--card,#111c17);color:var(--ink,#e9f1ec);border:1px solid var(--rule,#26382f);border-radius:16px;padding:22px 22px 18px;box-shadow:0 20px 60px rgba(0,0,0,.5)}' +
    '#hoSheet h2{margin:0 0 4px;font-size:21px}' +
    '#hoSheet p{margin:8px 0;font-size:14px;line-height:1.55;color:var(--ink-2,#a9c2b4)}' +
    '#hoSheet ol{margin:10px 0 4px;padding-left:20px;font-size:14px;line-height:1.6;color:var(--ink-2,#a9c2b4)}' +
    '#hoSheet .hr{display:flex;gap:8px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap}' +
    '#hoSheet button{padding:10px 18px;border-radius:9px;font:inherit;font-size:14px;cursor:pointer;background:transparent;color:var(--ink,#e9f1ec);border:1px solid var(--rule,#26382f)}' +
    '#hoSheet button.pri{background:var(--bottle,#3fb98a);border-color:var(--bottle,#3fb98a);color:#04120c;font-weight:700}' +
    '#hoSheet button:focus-visible{outline:2px solid var(--bottle-lite,#5fd9a8);outline-offset:2px}';
  document.head.appendChild(css);

  var sheet = document.createElement('div');
  sheet.id = 'hoSheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-labelledby', 'hoT');
  document.body.appendChild(sheet);

  function close() { if (sheet.parentNode) sheet.parentNode.removeChild(sheet); document.removeEventListener('keydown', onKey); }
  function onKey(e) { if (e.key === 'Escape') close(); }
  document.addEventListener('keydown', onKey);
  sheet.addEventListener('mousedown', function (e) { if (e.target === sheet) close(); });

  function paint(kind) {
    var body;
    if (kind === 'ready') {
      body = '<h2 id="hoT">Install Counter Desk</h2><p>This is the live, current version. It will open from your apps like any other, and keep working offline.</p>' +
        '<div class="hr"><button type="button" id="hoLater">Not now</button><button type="button" class="pri" id="hoGo">Install</button></div>';
    } else if (kind === 'ios') {
      body = '<h2 id="hoT">Add Counter Desk to your Home Screen</h2><p>Apple does not allow a button for this, so it takes three taps in Safari:</p>' +
        '<ol><li>Tap the <b>Share</b> button (the square with an arrow) at the bottom of the screen.</li><li>Scroll and tap <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>. Open it from your Home Screen.</li></ol>' +
        '<p>If you do not see Add to Home Screen, open this page in Safari rather than inside another app.</p><div class="hr"><button type="button" class="pri" id="hoLater">Got it</button></div>';
    } else if (kind === 'wait') {
      body = '<h2 id="hoT">Getting ready…</h2><p>Checking whether your browser can install this app.</p>';
    } else {
      body = '<h2 id="hoT">Install from your browser menu</h2><p>Your browser did not offer a one-tap install here. You can still add it:</p>' +
        '<ol><li><b>Chrome, Edge or Brave:</b> open the menu (three dots) and choose <b>Install Counter Desk</b> or <b>Add to Home screen</b>.</li>' +
        '<li><b>Safari on a Mac:</b> File &rarr; <b>Add to Dock</b>.</li><li><b>Firefox:</b> does not install web apps on desktop. Use the app in a tab, or open this page in Chrome or Edge.</li></ol>' +
        '<p>It works in a tab too, with nothing to install. If it is already installed, open it from your apps.</p><div class="hr"><button type="button" class="pri" id="hoLater">Got it</button></div>';
    }
    sheet.innerHTML = '<div class="hb">' + body + '</div>';
    var later = $('hoLater'); if (later) later.onclick = close;
    var go = $('hoGo');
    if (go) {
      go.onclick = function () { close(); try { if (typeof doInstall === 'function') doInstall(); } catch (e) {} };
      go.focus();
    } else if (later) later.focus();
  }

  if (iOS) { paint('ios'); return; }
  paint('wait');
  /* On a first visit the browser may take several seconds to decide the app is installable (it waits for the
     app's own worker). So after about five seconds show the manual steps, but keep listening for another
     twenty-five and switch to the one-tap button if it turns up. */
  var tries = 0, shownManual = false, t = setInterval(function () {
    var ready = false; try { ready = typeof INSTALL !== 'undefined' && !!INSTALL; } catch (e) {}
    if (!sheet.parentNode) { clearInterval(t); return; }               // the person closed it
    if (ready) { clearInterval(t); paint('ready'); return; }
    tries++;
    if (tries === 20 && !shownManual) { shownManual = true; paint('manual'); }
    if (tries > 120) clearInterval(t);
  }, 250);
})();
