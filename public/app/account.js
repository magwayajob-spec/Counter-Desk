/* Counter Desk: the sign-in gate, first-run welcome, and account + sync.
   An account is required. Until someone is signed in the app screens stay hidden behind a locked screen.
   Signing in once online lets the app open and work offline for up to 24 hours; after that it asks the person
   to get online and sign in again. The desk still lives in this browser and in the files you save, and a copy is
   kept under the account so it follows you to other devices.
   Note: this is a gate in the page, not a lock on the files. The app's code is downloaded to the device, so a
   technical person can get round it in their own browser. It keeps ordinary use to account holders.

   Rules it follows:
   - Local always wins offline. Edits are saved here first, and pushed to the account when there is a connection.
   - Nothing is overwritten silently. If this device and the account disagree, you are asked which to keep,
     and a checkpoint is taken before anything local is replaced. */
(function () {
  'use strict';
  if (window.CD_DEMO) return;
  if (window.__acct) return; window.__acct = true;
  function ready(){
    window.cdAccountReady=true;
    document.documentElement.classList.add('account-ready');
    $('gateFail')?.classList.remove('show');
  }
  function activate(email){
    try{selectLocalDesk(email);window.cdEmail=email;return true}
    catch(err){ console.error(err);window.startupIssue?.();return false }
  }

  var SK = 'counterdesk.sync';
  window.addEventListener('storage',e=>{if(e.key===SK && user && JSON.parse(e.newValue||'{}').email!==user.email)location.reload()});
  var DAY = 24 * 3600 * 1000;      // how long a sign-in stays good with no connection
  /* The Terms and Privacy notice are versioned. Whoever opens the app sees the welcome screen until they have
     accepted the current version; the choice is remembered on this device and sent with a sign-up. */
  var TERMS_V = '2026-12-24', AK = 'counterdesk.accepted';
  function readAcc() { try { return JSON.parse(localStorage.getItem(AK)) || null; } catch (e) { return null; } }
  function accepted() { var a = readAcc(); return !!(a && a.v === TERMS_V); }
  function viaSite() { var a = readAcc(); return !!(a && a.v === TERMS_V && a.via === 'site'); }   // ticked on the website, account choice not yet made
  function markAccepted() { var a = readAcc(); try { localStorage.setItem(AK, JSON.stringify({ v: TERMS_V, at: (a && a.v === TERMS_V && a.at) || new Date().toISOString(), via: 'app' })); } catch (e) {} }
  function needWelcome() { return !accepted() || viaSite(); }
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };

  /* ---------- state kept between visits (this browser only) ---------- */
  var st = (function () { try { return JSON.parse(localStorage.getItem(SK)) || {}; } catch (e) { return {}; } })();
  function saveSt() { try { localStorage.setItem(SK, JSON.stringify(st)); } catch (e) {} }
  // st = { email, base (account version last seen), pending (local edits not yet sent), paused, lastSync }

  var available = false;        // does the server have accounts switched on?
  var user = null;              // { email } when signed in
  var status = 'idle';          // idle | syncing | synced | offline | paused | error | toolarge
  var busy = false, applying = false, pushTimer = null, retryTimer = null, lastFocus = null;
  var view = 'auth', mode = new URLSearchParams(location.search).get('signup')==='1' ? 'signup' : 'signin', conflict = null, notice = '', agree = false, gated = true;
  var MSG_EXPIRED = 'You are offline and your sign-in has run out (it lasts 24 hours). Connect to the internet and sign in again. Your desk on this device is safe.';

  /* ---------- talking to the server ---------- */
  function api(method, path, body) {
    var opt = { method: method, credentials: 'same-origin', cache: 'no-store', headers: {} };
    if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    if(user)opt.headers['X-Desk-Owner']=encodeURIComponent(user.email);
    const ctrl=new AbortController();opt.signal=ctrl.signal;
    const timer=setTimeout(()=>ctrl.abort(),12000);
    return fetch(path, opt).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (r.ok && /^\/api\/(me|desk|login|signup)\b/.test(path) && !(path === '/api/me' && !d.user)) { st.verifiedAt = Date.now(); st.seen = st.verifiedAt; saveSt(); }
        return { ok: r.ok, status: r.status, data: d };
      });
    }).catch(function () { return { ok: false, status: 0, data: {} }; }).finally(()=>clearTimeout(timer));
  }

  /* ---------- helpers on the desk ---------- */
  function filled(m) {            // a map with at least one value that is not empty
    return Object.keys(m || {}).some(function (k) {
      var v = m[k];
      return Array.isArray(v) ? v.length > 0 : (v && typeof v === 'object') ? Object.keys(v).length > 0 : !!v;
    });
  }
  function hasContent(o) {
    if (!o) return false;
    if(['yrs','prof','facts','thesis','srcs','chk','acts','ext','hist','expo'].some(k=>filled(o[k]))||o.rf||o.macro?.usd)return true;
    return filled(o.counters) || filled(o.hold) || filled(o.log) || filled(o.evidence) ||
      (o.events || []).length > 0 || (o.extra || []).length > 0;
  }
  function countersOf(o) {
    var c = (o && o.counters) || {};
    return Object.keys(c).filter(function (k) { return c[k] && Object.keys(c[k]).length; }).length;
  }
  function when(ms) { return ms ? new Date(ms).toLocaleString() : 'never'; }
  function say(m) { try { toast(m); } catch (e) {} }

  /* ---------- the gate ---------- */
  function offlineOk() {      // signed in here before, checked in online within 24 hours, and the clock has not been wound back
    var now = Date.now();
    return !!(st.email && st.verifiedAt && now - st.verifiedAt < DAY && now >= st.verifiedAt - 300000 && now >= (st.seen || 0) - 300000);
  }
  function lock(msg) {
    gated = true; notice = msg || '';
    document.documentElement.classList.add('cd-gate');
    ensureDialog();
    var d = $('acct'); d.classList.add('gate', 'open');
    if (view !== 'conflict') view = needWelcome() ? 'welcome' : 'auth';
    render(true);
    var el = $('acct'); if (el && el.classList.contains('gate')) el.setAttribute('aria-label', 'Sign in required');
  }
  function unlock() {
    if (!gated) return;
    gated = false; notice = '';
    document.documentElement.classList.remove('cd-gate');
    var d = $('acct'); if (d) { d.classList.remove('gate'); if (view !== 'conflict') d.classList.remove('open'); }
  }
  function enter() {          // a verified account is present: open the app
    unlock(); draw();
    window.scrollTo(0,0);if(new URLSearchParams(location.search).has('alerts')){setTimeout(()=>$('prefsBtn')?.click(),250)}
    if (!needWelcome()) { try { maybeInstall(); } catch (e) {} }
    else maybeWelcome();
  }
  function verify() {
    return api('GET', '/api/me').then(function (r) {
      if (location.protocol.indexOf('http') !== 0) { available = false; lock('Counter Desk needs an account, so it cannot be opened as a plain file. Open it from its web address.'); return false; }
      if (r.status === 0 || r.status >= 500) {               // offline, or the server cannot tell us right now
        if (offlineOk()) { if(!activate(st.email))return false;available = true; user = { email: st.email }; setStatus('offline'); enter(); return true; }
        lock(r.status === 0 ? (st.email ? MSG_EXPIRED : 'Counter Desk needs an account. Connect to the internet to sign in or create one.') : 'Sign-in is not available right now. Try again in a moment.');
        return false;
      }
      if (!r.ok) { lock('Sign-in is not available right now. Try again in a moment.'); return false; }
      available = true;
      if (r.data.user) {
        if(!activate(r.data.user.email))throw Error('Unable to open local desk');user = r.data.user;
        if (st.email !== user.email) st = { email: user.email, base: 0, pending: false };
        st.verifiedAt = Date.now(); st.seen = st.verifiedAt; saveSt();
        enter(); reconcile(false); return true;
      }
      var had = !!st.email; user = null; st = {}; saveSt();
      lock(had ? 'Your sign-in has ended. Sign in again to carry on. Your desk on this device is safe.' : '');
      return false;
    });
  }

  /* ---------- the chip in the header, and the card in section 09 ---------- */
  var LABEL = { idle: 'signed in', syncing: 'syncing…', synced: 'synced', offline: 'offline', paused: 'paused', error: 'retrying', toolarge: 'too large' };
  function draw() {
    var chip = $('acctChip'); if (!chip) return;
    chip.style.display = (available || st.email) ? '' : 'none';
    var dot = $('acctDot');
    dot.className = 'dot' + (user && status === 'synced' ? ' ok' : '') + (user && (status === 'syncing' || st.pending) && status !== 'synced' ? ' on' : '');
    $('acctTxt').textContent = user ? LABEL[status] || 'signed in' : 'sign in';
    chip.title = user ? 'Signed in as ' + user.email + '. Click for account options.' : 'Sign in to use Counter Desk.';
    var card = $('acctCard');
    if (card) {
      card.style.display = (available || st.email) ? '' : 'none';
      $('acctCardState').innerHTML = user
        ? 'Signed in as <b>' + esc(user.email) + '</b> &middot; ' + statusSentence()
        : 'Not signed in.';
      $('acctCardBtn').textContent = user ? 'Account options' : 'Sign in';
    }
    if ($('acct') && $('acct').classList.contains('open')) render();
  }
  function statusSentence() {
    if (!user) return '';
    if (status === 'syncing') return 'syncing now.';
    if (status === 'offline') return 'offline. Changes are kept here and will be sent when you are back online.';
    if (status === 'paused') return 'sync is paused until you choose which copy to keep.';
    if (status === 'toolarge') return 'this desk is too large to sync. Save it to a file instead.';
    if (status === 'error') return 'could not reach the server, will retry.';
    if (st.pending) return 'changes waiting to be sent.';
    return 'last synced ' + when(st.lastSync) + '.';
  }
  function setStatus(s) { status = s; draw(); }

  /* ---------- the dialog ---------- */
  function ensureDialog() {
    if ($('acct')) return;
    var d = document.createElement('div');
    d.id = 'acct'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'acctT');
    d.innerHTML = '<div class="box" id="acctBox"></div>';
    document.body.appendChild(d);
    d.addEventListener('mousedown', function (e) { if (e.target === d && view !== 'conflict' && view !== 'welcome' && !gated) closeDialog(); });
    document.addEventListener('keydown', function (e) {       // listens on the document so it works wherever focus is
      if (!d.classList.contains('open')) return;
      if (e.key === 'Escape' && view !== 'conflict' && view !== 'welcome' && !gated) { e.preventDefault(); closeDialog(); return; }
      if (e.key !== 'Tab') return;                                // keep Tab inside the dialog
      var f = [].filter.call(d.querySelectorAll('input,textarea,button,summary,a[href],[tabindex]'), function (n) { return !n.disabled && n.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (!d.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    d.addEventListener('click', onClick);
    d.addEventListener('submit', onSubmit);
    d.addEventListener('change', function (e) { if (e.target && e.target.id === 'wAgree') { agree = e.target.checked; if (agree) setErr(''); } });
  }
  function openDialog(v) {
    ensureDialog();
    lastFocus = document.activeElement;
    if (v) view = v; else view = user ? 'account' : 'auth';
    if (gated && !user && view === 'account') view = 'auth';
    $('acct').classList.add('open');
    render(true);
  }
  function closeDialog() {
    var d = $('acct'); if (!d) return;
    if (gated) return;                       // the locked screen cannot be closed without signing in
    d.classList.remove('open'); notice = '';
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
    if (wantInstall) setTimeout(maybeInstall, 200);
  }
  function render(focus) {
    var box = $('acctBox'); if (!box) return;
    var keep = {};
    ['acctEmail', 'acctPw', 'acctDelPw'].forEach(function (id) { var el = $(id); if (el) keep[id] = el.value; });
    if (view === 'checking') box.innerHTML = '<h2 id="acctT">Counter Desk</h2><p class="stat">Checking your sign-in\u2026</p>';
    else if (view === 'welcome') box.innerHTML = welcomeHtml();
    else if (view === 'install') box.innerHTML = installHtml();
    else if (view === 'conflict') box.innerHTML = conflictHtml();
    else if (user) box.innerHTML = accountHtml();
    else box.innerHTML = authHtml();
    Object.keys(keep).forEach(function (id) { if ($(id)) $(id).value = keep[id]; });
    if ($('wAgree')) $('wAgree').checked = agree;
    if (focus) {
      var f = view === 'welcome' ? ($('wAgree') || box.querySelector('button.pri')) : (view === 'auth' || !user && view !== 'conflict') ? box.querySelector('input') : box.querySelector('button.pri');
      if (!f) f = box.querySelector('button');
      if (f && !(gated&&view==='auth')) f.focus({preventScroll:true});
      $('acct').scrollTop=0;box.scrollTop=0;
    }
  }
  function authHtml() {
    var up = mode === 'signup';
    return '<h2 id="acctT">' + (up ? 'Create an account' : 'Sign in') + '</h2>' +
      '<p class="v">' + (gated ? 'Sign in to save your own research. <a href="/app/?demo=1">Explore the demo</a>' : 'Your account.') + '</p>' +
      '<div class="tabs" role="tablist">' +
        '<button type="button" role="tab" aria-selected="' + !up + '" data-act="mode-signin" class="' + (!up ? 'on' : '') + '">Sign in</button>' +
        '<button type="button" role="tab" aria-selected="' + up + '" data-act="mode-signup" class="' + (up ? 'on' : '') + '">Create account</button></div>' +
      '<form id="acctForm" novalidate>' +
        '<label class="af"><span>Email</span><input id="acctEmail" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" required></label>' +
        '<label class="af"><span>Password' + (up ? ' <em>at least 8 characters</em>' : '') + '</span>' +
          '<span class="pw"><input id="acctPw" type="password" autocomplete="' + (up ? 'new-password' : 'current-password') + '" required minlength="8">' +
          '<button type="button" class="ghost sm" data-act="showpw" aria-label="Show password">Show</button></span></label>' +
        (up && !accepted() ? '<label class="agree"><input type="checkbox" id="acctTerms"> <span>I accept the <a href="terms" target="_blank" rel="noopener">Terms of use</a> and <a href="privacy" target="_blank" rel="noopener">Privacy notice</a>.</span></label>' : '') +
        '<p class="err" id="acctErr" role="alert" aria-live="assertive">' + esc(notice) + '</p>' +
        '<div class="row">' + (gated ? '' : '<button type="button" data-act="close">Close</button>') + '<button type="submit" class="pri" id="acctGo">' + (up ? 'Create account' : 'Sign in') + '</button></div>' +
      '</form>' +
      '<p class="fine">Your desk is kept on this device and a copy is saved under your account, so it follows you to your phone and other computers. Any desk already on this device is kept and attached to your account. After you sign in, the app works offline for up to 24 hours; after that it asks you to get online and sign in again. ' +
        'It is stored on this site&rsquo;s server and is <b>not end-to-end encrypted</b>. ' +
        (up ? 'There is no password reset by email, so keep this password safe. Your desk on this device is not affected if you lose it.' : 'Forgot your password? There is no email reset yet. Your desk on this device is untouched, and you can save it to a file from section 09.') +
      '</p>';
  }
  function accountHtml() {
    return '<h2 id="acctT">Your account</h2>' +
      '<p class="v">' + esc(user.email) + '</p>' +
      '<p class="stat" id="acctStat">' + statusSentence() + '</p>' +
      '<p class="err" id="acctErr" role="alert" aria-live="assertive">' + esc(notice) + '</p>' +
      '<div class="row l"><button type="button" class="pri" data-act="syncnow">Sync now</button><button type="button" data-act="logout">Sign out</button></div>' +
      '<p class="fine">Your whole desk (figures, evidence, holdings, journal, alerts and settings) is kept under this account. AI keys are never sent. ' +
        'Signing out leaves the desk in this browser. To remove it from a shared computer, use &ldquo;Clear everything&rdquo; in section 09.</p>' +
      '<details class="danger-zone"><summary>Delete this account</summary>' +
        '<p class="fine" style="margin-top:8px">This permanently removes the copy stored on the server. This also clears your desk and checkpoints in this browser. Files and other devices are unaffected.</p>' +
        '<form id="acctDelForm"><label class="af"><span>Confirm with your password</span><input id="acctDelPw" type="password" autocomplete="current-password"></label>' +
        '<div class="row l"><button type="submit" class="dng">Delete my account</button></div></form></details>' +
      '<div class="row"><button type="button" data-act="close">Close</button></div>';
  }
  function conflictHtml() {
    var c = conflict || {}, n = countersOf(DB);
    return '<h2 id="acctT">Which copy do you want to keep?</h2>' +
      '<p class="v">' + (c.first ? 'This device and your account both already hold research.' : 'Your account was changed from another device while this one had its own changes.') + '</p>' +
      '<div class="cmp"><div><b>This device</b><span>' + n + ' counter' + (n === 1 ? '' : 's') + ' with figures</span></div>' +
      '<div><b>Your account</b><span>' + countersOf(c.data) + ' counter' + (countersOf(c.data) === 1 ? '' : 's') + ' with figures<br>saved ' + esc(when(c.updatedAt)) + '</span></div></div>' +
      '<p class="err" id="acctErr" role="alert">' + esc(notice) + '</p>' +
      '<div class="stack"><button type="button" class="pri" data-act="use-cloud">Use my account&rsquo;s copy</button>' +
      '<button type="button" data-act="use-local">Keep this device&rsquo;s copy (replaces the account copy)</button>' +
      '<button type="button" class="ghost" data-act="later">Decide later (pause sync)</button></div>' +
      '<p class="fine">Whichever you choose, a checkpoint of what is on this device is taken first (section 09 &rarr; Checkpoints), so a wrong click can be undone.</p>';
  }

  /* ---------- dialog actions ---------- */
  function onClick(e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var a = b.getAttribute('data-act');
    if (a === 'close') closeDialog();
    else if (a === 'mode-signin' || a === 'mode-signup') { mode = a === 'mode-signup' ? 'signup' : 'signin'; notice = ''; render(true); }
    else if (a === 'showpw') { var p = $('acctPw'); var show = p.type === 'password'; p.type = show ? 'text' : 'password'; b.textContent = show ? 'Hide' : 'Show'; b.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); }
    else if (a === 'syncnow') { st.paused = false; saveSt(); notice = ''; reconcile(true); }
    else if (a === 'logout') logout();
    else if (a === 'use-cloud') chooseCloud();
    else if (a === 'use-local') chooseLocal();
    else if (a === 'w-signup' || a === 'w-signin' || a === 'w-skip') welcomeChoice(a);
    else if (a === 'do-install') { closeDialog(); try { doInstall(); } catch (e) {} }
    else if (a === 'later') { st.paused = true; saveSt(); view = 'account'; setStatus('paused'); closeDialog(); }
  }
  function onSubmit(e) {
    e.preventDefault();
    if (e.target.id === 'acctForm') submitAuth();
    else if (e.target.id === 'acctDelForm') deleteAccount();
  }
  function setErr(m) { notice = m || ''; var el = $('acctErr'); if (el) el.textContent = notice; }

  function submitAuth() {
    var email = $('acctEmail').value.trim(), pw = $('acctPw').value;
    if (!email || !pw) return setErr('Enter your email and password.');
    if (mode === 'signup' && pw.length < 8) return setErr('Use at least 8 characters for the password.');
    var terms = accepted() ? TERMS_V : '';
    if (mode === 'signup' && !terms) {
      if ($('acctTerms') && $('acctTerms').checked) { markAccepted(); terms = TERMS_V; }
      else return setErr('Please accept the Terms of use and Privacy notice.');
    }
    var go = $('acctGo'); go.disabled = true; go.textContent = 'Working…'; setErr('');
    api('POST', mode === 'signup' ? '/api/signup' : '/api/login', { email: email, password: pw, terms: terms }).then(function (r) {
      go.disabled = false; go.textContent = mode === 'signup' ? 'Create account' : 'Sign in';
      if (!r.ok) return setErr(r.status === 0 ? 'You appear to be offline. Signing in needs a connection.' : (r.data.message || 'That did not work. Try again.'));
      var em = r.data.user.email;if(!activate(em))return;
      if (st.email !== em) st = { email: em, base: 0, pending: false };   // a different person: start their sync fresh
      st.email = em; st.paused = false; saveSt();
      st.verifiedAt = Date.now(); st.seen = st.verifiedAt; saveSt();
      user = { email: em }; notice = ''; view = 'account';
      unlock(); closeDialog(); say(mode === 'signup' ? 'Account created' : 'Signed in');
      draw(); enter(); reconcile(false);
    });
  }
  function logout() {
    var pend = st.pending ? '\n\nSome recent changes have not reached your account yet. They stay in this browser.' : '';
    if (!confirm('Sign out? Your desk stays in this browser.' + pend)) return;
    if(lsOK&&LS&&st.pending){try{localStorage.setItem(LS,JSON.stringify(DB))}catch{return setErr('Save a file before signing out. Local storage is full.')}}
    api('POST', '/api/logout', {}).then(function (response) {
      if(!response.ok)return setErr('Connect and retry. Sign-out was not confirmed.');
      window.cdEmail=null;
      clearTimeout(pushTimer); user = null; st = {}; saveSt(); status = 'idle'; notice = '';
      view = 'auth'; mode = 'signin'; draw(); lock('You are signed out.');location.reload();
    });
  }
  function deleteAccount() {
    var pw = $('acctDelPw').value;
    if (!pw) return setErr('Enter your password to confirm.');
    if (!confirm('Delete your account and its saved copy for good? This cannot be undone.')) return;
    api('POST', '/api/account/delete', { password: pw }).then(function (r) {
      if (!r.ok) return setErr(r.data.message || 'Could not delete the account.');
      clearTimeout(pushTimer); user = null;clearTimeout(saveTimer);st = {}; saveSt(); status = 'idle'; notice = '';
      view = 'auth'; mode = 'signup'; draw(); localStorage.removeItem(LS);localStorage.removeItem(LSH);location.reload();
    });
  }

  /* ---------- sync ---------- */
  function applyCloud(c) {
    var r = window.inspectFile ? window.inspectFile(c.data) : { fatal: [] };
    if (r.fatal && r.fatal.length) { say('The saved copy could not be read, so nothing was changed'); return false; }
    var before = JSON.stringify(DB);
    applying = true;
    try { window.snapshotSave('syncing from your account'); window.applyLoaded(c.data); }
    catch (e) {                                           // never leave the desk half-replaced
      try { window.applyLoaded(JSON.parse(before)); } catch (e2) {}
      applying = false; st.paused = true; saveSt(); setStatus('paused');
      say('The copy in your account could not be opened, so nothing was changed. Sync is paused.');
      return false;
    }
    finally { applying = false; }
    st.base = c.updatedAt; st.pending = false; st.lastSync = Date.now(); saveSt();
    return true;
  }
  function chooseCloud() {
    if (!conflict) return closeDialog();
    if (applyCloud(conflict)) { st.paused = false; saveSt(); conflict = null; closeDialog(); setStatus('synced'); say('Using your account’s copy'); }
  }
  function chooseLocal() {
    if (!conflict) return closeDialog();
    try { window.snapshotSave('keeping this device over the account copy'); } catch (e) {}
    st.base = conflict.updatedAt; st.paused = false; saveSt();
    var c = conflict; conflict = null;
    pushNow(true).then(function (ok) { if (ok) { closeDialog(); say('Account updated from this device'); } else { conflict = c; setErr('Could not send it just now. Try again.'); } });
  }
  function askConflict(c, first) {
    conflict = { data: c.data, updatedAt: c.updatedAt, first: !!first };
    setStatus('paused'); openDialog('conflict');
  }

  function pushNow(force) {
    if (!user) return Promise.resolve(false);
    clearTimeout(pushTimer);
    var snap = JSON.stringify(DB);
    if (snap.length > 1500000) { setStatus('toolarge'); return Promise.resolve(false); }
    setStatus('syncing');
    return api('PUT', '/api/desk', { data: JSON.parse(snap), base: st.base || 0, force: !!force }).then(function (r) {
      if (r.ok) {
        st.base = r.data.updatedAt; st.lastSync = Date.now();
        if (JSON.stringify(DB) === snap) st.pending = false; else { st.pending = true; schedule(); }
        saveSt(); setStatus(st.pending ? 'syncing' : 'synced'); return true;
      }
      if (r.status === 409) { api('GET', '/api/desk').then(function (g) { if (g.ok) askConflict(g.data, false); else setStatus('error'); }); return false; }
      if (r.status === 401) { sessionEnded(); return false; }
      if (r.status === 413) { setStatus('toolarge'); return false; }
      setStatus(r.status === 0 ? 'offline' : 'error'); retryLater(); return false;
    });
  }
  function schedule() { clearTimeout(pushTimer); pushTimer = setTimeout(function () { if (user && !st.paused && !busy) pushNow(false); }, 3000); }
  function retryLater() { clearTimeout(retryTimer); retryTimer = setTimeout(function () { if (user && st.pending && !st.paused) reconcile(false); }, 30000); }
  function sessionEnded() {
    window.cdEmail=null;user = null; st = { pending: !!st.pending }; saveSt(); status = 'idle'; draw();
    lock('Your sign-in has ended. Sign in again to carry on. Nothing on this device was lost.');
  }
  function localChanged() {
    if (!user || applying) return;
    st.pending = true; saveSt();
    if (st.paused) return;
    if (!navigator.onLine) { setStatus('offline'); return; }
    draw(); schedule();
  }

  /* Bring this device and the account into agreement, asking only when they truly disagree. */
  function reconcile(manual) {
    if (!user || busy) return Promise.resolve();
    if (st.paused && !manual) return Promise.resolve();
    if (!navigator.onLine) { setStatus('offline'); return Promise.resolve(); }
    busy = true; setStatus('syncing');
    return api('GET', '/api/desk').then(function (r) {
      if (r.status === 401) { sessionEnded(); return; }
      if (!r.ok) { setStatus(r.status === 0 ? 'offline' : 'error'); if (st.pending) retryLater(); return; }
      var cloud = r.data, base = st.base || 0, local = DB, localHas = hasContent(local), cloudHas = cloud.data && hasContent(cloud.data);
      if (!cloud.data) {                                   // nothing in the account yet
        if (localHas) return pushNow(false); setStatus('synced'); return;
      }
      if (cloud.updatedAt === base) {                      // account unchanged since we last looked
        if (st.pending) return pushNow(false);
        st.lastSync = st.lastSync || Date.now(); saveSt(); setStatus('synced'); return;
      }
      if (!base) {                                         // first time on this device with this account
        if (!localHas) { if (applyCloud(cloud)) { setStatus('synced'); say('Loaded your desk from your account'); } return; }
        if (!cloudHas) return pushNow(true);
        if (JSON.stringify(window.hydrate(cloud.data)) === JSON.stringify(window.hydrate(local))) { st.base = cloud.updatedAt; st.pending = false; st.lastSync = Date.now(); saveSt(); setStatus('synced'); return; }
        return askConflict(cloud, true);
      }
      if (!st.pending) { if (applyCloud(cloud)) { setStatus('synced'); say('Updated from your account'); } return; }
      return askConflict(cloud, false);                    // both sides changed
    }).then(function () { busy = false; }, function (e) { busy = false; setStatus('error'); try { console.error('sync', e); } catch (x) {} });
  }

  /* ---------- first-run welcome ---------- */
  function welcomeHtml() {
    var can = !user;
    return '<div class="langsw" translate="no" role="group" aria-label="Language / Lugha"><button type="button" data-lang-set="en">English</button><button type="button" data-lang-set="sw">Kiswahili</button></div>' +
      '<h2 id="acctT">Welcome to Counter Desk</h2>' +
      '<p class="v" style="word-break:normal">A research tool for companies listed on the Nairobi Securities Exchange</p>' +
      '<p class="stat"><b>This is a research tool, not financial advice.</b> It organises the figures you give it and shows what they imply. ' +
        'It does not tell you what to buy or sell, and it is not connected to the NSE. Check every figure against the company&rsquo;s filings, and speak to a licensed adviser before you invest.</p>' +
      (accepted()
        ? '<p class="stat">You already accepted the <a href="terms" target="_blank" rel="noopener">Terms of use</a> and <a href="privacy" target="_blank" rel="noopener">Privacy notice</a> on our website.</p>'
        : '<label class="agree"><input type="checkbox" id="wAgree"> <span>I understand this is a research tool and not financial advice, and I accept the ' +
          '<a href="terms" target="_blank" rel="noopener">Terms of use</a> and <a href="privacy" target="_blank" rel="noopener">Privacy notice</a>.</span></label>') +
      '<p class="err" id="acctErr" role="alert" aria-live="assertive">' + esc(notice) + '</p>' +
      (can
        ? '<p class="stat" style="margin-bottom:6px"><a href="/app/?demo=1"><b>Explore five companies without signing up</b></a><br>Create a free account to save your own research.</p>' +
          '<div class="stack"><button type="button" class="pri" data-act="w-signup">Create an account</button>' +
          '<button type="button" data-act="w-signin">I already have an account</button></div>' +
          '<p class="fine">Your desk stays on this device, and a copy of your whole desk, including figures and holdings, is also kept on our server under your account so it follows you to other devices. That copy is <b>not end-to-end encrypted</b>. ' +
          'If you already have figures saved on this device, they are kept and attached to your account. After you sign in, the app works offline for up to 24 hours; then it asks you to get online and sign in again.</p>'
        : '<div class="stack"><button type="button" class="pri" data-act="w-skip">Continue</button></div>' +
          '<p class="fine">' + (user ? 'You are signed in.' : 'Connect to the internet to sign in.') + '</p>');
  }
  function welcomeChoice(a) {
    var cb = $('wAgree');
    if (!accepted() && (!cb || !cb.checked)) { setErr('Please tick the box to continue.'); if (cb) cb.focus(); return; }
    markAccepted(); notice = '';
    if (a === 'w-skip') { if (user) { closeDialog(); try { maybeInstall(); } catch (e) {} } return; }
    mode = a === 'w-signup' ? 'signup' : 'signin'; view = 'auth'; render(true);
  }
  function quiet(cb) {                // wait until the "What is new" box, if open, has been closed
    var wn = $('wn');
    if (!wn || !wn.classList.contains('open')) return cb();
    var mo = new MutationObserver(function () { if (!wn.classList.contains('open')) { mo.disconnect(); cb(); } });
    mo.observe(wn, { attributes: true, attributeFilter: ['class'] });
  }
  function maybeWelcome() {
    if (gated || !needWelcome()) return;
    quiet(function () { if (needWelcome()) openDialog('welcome'); });
  }

  /* ---------- install helper: the website sends people here with ?install=1 ---------- */
  var wantInstall = /[?&]install=1(&|$)/.test(location.search);
  function isIOS() { var ua = navigator.userAgent || ''; return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function isStandalone() { try { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; } catch (e) { return false; } }
  function canPrompt() { try { return typeof INSTALL !== 'undefined' && !!INSTALL; } catch (e) { return false; } }
  function maybeInstall() {
    if (!wantInstall || needWelcome() || gated) return;
    var d = $('acct'); if (d && d.classList.contains('open')) return;
    wantInstall = false;
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
    if (isStandalone()) return;
    openDialog('install');
    setTimeout(function () { if (view === 'install' && $('acct').classList.contains('open')) render(); }, 1200);   // the browser's install offer can arrive a moment late
  }
  function installHtml() {
    var body;
    if (canPrompt()) body = '<p class="stat">One tap puts Counter Desk on your home screen or desktop. It then opens like any app and works offline.</p>' +
      '<div class="stack"><button type="button" class="pri" data-act="do-install">Install Counter Desk</button><button type="button" data-act="close">Not now</button></div>';
    else if (isIOS()) body = '<p class="stat">On iPhone and iPad, install from Safari:</p>' +
      '<ol class="steps"><li>Tap the <b>Share</b> button (the square with an arrow).</li><li>Scroll down and tap <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>. Counter Desk now opens from your home screen.</li></ol>' +
      '<p class="fine">Not in Safari? Open this page in Safari first.</p><div class="row"><button type="button" class="pri" data-act="close">Got it</button></div>';
    else body = '<p class="stat">Your browser did not offer a one-tap install here. In Chrome or Edge, open the browser menu and choose <b>Install Counter Desk</b> (on Android: <b>Add to Home screen</b>). Safari on a Mac: <b>File &rarr; Add to Dock</b>. Firefox on a computer cannot install web apps, but Counter Desk works fine in the browser.</p>' +
      '<div class="row"><button type="button" class="pri" data-act="close">Got it</button></div>';
    return '<h2 id="acctT">Install Counter Desk</h2><p class="v" style="word-break:normal">It also works in the browser without installing. You still sign in either way.</p>' + body;
  }

  /* ---------- start up ---------- */
  function build() {
    var bar = document.querySelector('.board-in'), ai = $('aiChip');
    if (bar && !$('acctChip')) {
      var c = document.createElement('div');
      c.className = 'chip click'; c.id = 'acctChip'; c.style.display = 'none';
      c.setAttribute('role', 'button'); c.setAttribute('tabindex', '0');
      c.innerHTML = '<span class="dot" id="acctDot"></span>Account <b id="acctTxt">sign in</b>';
      c.addEventListener('click', function () { openDialog(); });
      c.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDialog(); } });
      bar.insertBefore(c, ai || null);
    }
    var card = $('acctCard');
    if (card) {
      card.innerHTML = '<div class="chead"><h3 class="ch">Your account &amp; sync</h3></div>' +
        '<p style="margin:0 0 12px;font-size:13px;line-height:1.55;color:var(--ink-2)">Sign in to save your own research. <a href="/app/?demo=1">Explore the demo</a> A copy of your desk is kept under it, so it is there on your phone and other computers. ' +
        'You stay signed in for offline use for up to 24 hours at a time; after that the app needs the internet to sign you in again. The stored copy is not end-to-end encrypted; use &ldquo;Save &amp; lock&rdquo; for a file only you can open.</p>' +
        '<div class="btnrow"><button class="ghost" id="acctCardBtn" type="button">Sign in</button></div>' +
        '<div style="margin-top:10px;font-size:12.5px;color:var(--ink-3)" id="acctCardState"></div>';
      $('acctCardBtn').addEventListener('click', function () { openDialog(); });
    }
  }
  function css() {
    var s = document.createElement('style'); s.id = 'acctCss';
    s.textContent =
      '#acctDot.ok{background:#4fbf8a;box-shadow:0 0 0 3px rgba(79,191,138,.18)}' +
      '#acct{position:fixed;inset:0;z-index:130;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.6);padding:16px}' +
      '#acct.open{display:flex}' +
      '#acct.gate{background:var(--paper,#0a130f)}' +
      'html.cd-gate body>*:not(#acct):not(#gateFail){visibility:hidden!important}' +
      '#acct .box{max-width:420px;width:100%;max-height:90vh;overflow:auto;background:var(--card);color:var(--ink);border:1px solid var(--rule);border-radius:14px;padding:22px 24px;box-shadow:0 20px 60px rgba(0,0,0,.5)}' +
      '#acct h2{margin:0 0 2px;font-size:20px}' +
      '#acct .v{color:var(--ink-3);font-size:12.5px;margin:0 0 14px;word-break:break-all}' +
      '#acct .stat{font-size:13.5px;color:var(--ink-2);margin:0 0 10px;line-height:1.5}' +
      '#acct .tabs{display:flex;gap:6px;margin:0 0 14px}' +
      '#acct .tabs button{flex:1;padding:8px 10px;background:transparent;color:var(--ink-2)}' +
      '#acct .tabs button.on{background:var(--paper-2);color:var(--ink);border-color:var(--bottle)}' +
      '#acct label.af{display:block;margin-bottom:12px}' +
      '#acct label.af>span:first-child{display:block;font-size:11.5px;font-weight:600;color:var(--ink-2);margin-bottom:4px}' +
      '#acct label.af em{font-style:normal;color:var(--ink-3);font-weight:400}' +
      '#acct input[type=email],#acct input[type=password],#acct input[type=text]{width:100%;padding:9px 10px;border:1px solid var(--rule);border-radius:var(--r,6px);background:var(--chalk);color:var(--ink);font-family:var(--f-mono);font-size:14px;box-sizing:border-box}' +
      '#acct input:focus{outline:2px solid var(--bottle-lite);outline-offset:1px}' +
      '#acct .pw{display:flex;gap:6px}#acct .pw input{flex:1;min-width:0}#acct .sm{padding:6px 10px;font-size:12px}' +
      '#acct .err{min-height:18px;margin:2px 0 8px;font-size:12.5px;color:var(--brick,#e8705e)}' +
      '#acct .row{display:flex;gap:8px;justify-content:flex-end;margin-top:6px}#acct .row.l{justify-content:flex-start;flex-wrap:wrap}' +
      '#acct .stack{display:flex;flex-direction:column;gap:8px;margin:10px 0}' +
      '#acct .row button,#acct .stack button{padding:9px 16px;border-radius:8px}' +
      '#acct button.pri{background:var(--bottle);border-color:var(--bottle);color:#04120c;font-weight:700}' +
      ':root[data-theme="light"] #acct button.pri{color:#fff}' +
      '#acct button.dng{background:transparent;color:var(--brick,#e8705e);border-color:rgba(232,112,94,.5)}' +
      '#acct .fine{font-size:12px;line-height:1.55;color:var(--ink-3);margin:12px 0 0}' +
      '#acct .cmp{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 10px}' +
      '#acct .cmp div{border:1px solid var(--rule);border-radius:10px;padding:10px 12px;font-size:12.5px;color:var(--ink-2);line-height:1.5}' +
      '#acct .cmp b{display:block;color:var(--ink);font-size:13px;margin-bottom:2px}' +
      '#acct .danger-zone{margin-top:16px;border-top:1px solid var(--rule);padding-top:12px;font-size:13px;color:var(--ink-2)}' +
      '#acct .danger-zone summary{cursor:pointer;color:var(--ink-3)}' +
      '#acct label.agree{display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.5;color:var(--ink-2);margin:6px 0;cursor:pointer}#acct label.agree input{margin-top:3px;flex:none;width:18px;height:18px}' +
      '#acct a{color:var(--bottle-lite)}#acct .stat b{color:var(--ink)}' +
      '#acct ol.steps{margin:0 0 10px;padding-left:20px;font-size:13.5px;line-height:1.7;color:var(--ink-2)}' +
      '@media print{#acct,#acctChip{display:none!important}}';
    document.head.appendChild(s);
  }

  function hook() {                       // learn about every local save without touching the app's own code
    ['markDirty', 'flush'].forEach(function (n) {
      var f = window[n]; if (typeof f !== 'function') return;
      window[n] = function () { var r = f.apply(this, arguments); try { localChanged(); } catch (e) {} return r; };
    });
  }

  function start() {
    css(); build(); hook();
    lock('');                                   // locked until the sign-in has been checked
    view = 'checking'; render(false);
    if(typeof selectLocalDesk!=='function'||typeof drawAll!=='function'||!window.cdMainReady){window.startupIssue?.();return}
    ready();verify().catch(()=>window.startupIssue?.());
    addEventListener('beforeinstallprompt', function () { var d = $('acct'); if (view === 'install' && d && d.classList.contains('open')) render(); });

    window.addEventListener('online', function () { if (gated) verify(); else if (user) reconcile(false); });
    setInterval(function () {                          // the 24 hours can run out while the app is open
      if (user && !gated && !navigator.onLine && !offlineOk()) { lock(MSG_EXPIRED); return; }
      if (user && !gated && navigator.onLine && document.visibilityState === 'visible') {
        api('GET', '/api/me').then(function (r) { if (r.ok && r.data.user?.email!==user?.email) sessionEnded(); });
      }
    }, 5 * 60 * 1000);
    window.addEventListener('offline', function () { if (user) setStatus('offline'); });
    setInterval(function () { if (user && !gated && !navigator.onLine && !offlineOk()) lock(MSG_EXPIRED); }, 30000);
    document.addEventListener('visibilitychange', function () {
      if (gated && document.visibilityState === 'visible') { verify(); return; }
      if (!user) return;
      if (document.visibilityState === 'hidden') { if (st.pending && !st.paused && !busy) pushNow(false); }
      else reconcile(false);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
