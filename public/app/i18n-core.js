/* Counter Desk: language switch (English / Kiswahili).
   How it works: pages are written in English. This script holds a dictionary of exact English phrases and their
   Kiswahili versions, and swaps the text on the page when Kiswahili is chosen. It keeps the English original of
   everything it changes, so switching back restores the page exactly. Anything not in the dictionary stays in
   English. The choice is kept in this browser and is shared by the website and the app (same address). */
(function () {
  'use strict';
  var KEY = 'counterdesk.lang';
  var dict = Object.create(null), pats = [], lang = 'en';
  var origText = new WeakMap(), shownText = new WeakMap();
  var ATTRS = ['placeholder', 'title', 'aria-label'];
  var SKIP = /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|CODE|PRE|SVG|TITLE)$/;
  var mo = null, pending = [], timer = 0, working = false;

  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }
  function lookup(en) {
    var d = dict[en]; if (d !== undefined) return d;
    if (pats.length && en.length < 260) {
      for (var i = 0; i < pats.length; i++) {
        var m = pats[i][0].exec(en);
        if (m) { var r = pats[i][1].apply(null, m.slice(1)); if (r) return r; }
      }
    }
    return null;
  }
  function skipEl(el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentNode) {
      if (SKIP.test(e.tagName)) return true;
      if (e.getAttribute && e.getAttribute('translate') === 'no') return true;
    }
    return false;
  }

  function doText(n) {
    var v = n.nodeValue;
    if (shownText.get(n) === v) return;               // already ours
    if (!v || !/[A-Za-z]/.test(v)) return;
    if (!n.parentNode || skipEl(n.parentNode)) return;
    var key = norm(v); if (key.length < 2) return;
    var sw = lookup(key); if (sw === null) return;
    var lead = v.match(/^\s*/)[0], trail = v.match(/\s*$/)[0], nv = lead + sw + trail;
    origText.set(n, v); shownText.set(n, nv); n.nodeValue = nv;
  }
  function doAttrs(el) {
    if (skipEl(el)) return;
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i], v = el.getAttribute(a); if (!v) continue;
      var k = 'data-en-' + a, shown = el.getAttribute('data-sw-' + a);
      if (shown !== null && shown === v) continue;     // already ours
      var sw = lookup(norm(v)); if (sw === null) continue;
      el.setAttribute(k, v); el.setAttribute('data-sw-' + a, sw); el.setAttribute(a, sw);
    }
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 11) return;
    if (root.nodeType === 1) { if (skipEl(root)) return; doAttrs(root); }
    var tw = document.createTreeWalker(root, 1 | 4, null), n;
    while ((n = tw.nextNode())) {
      if (n.nodeType === 3) { if (n.parentNode && !skipEl(n.parentNode)) doText(n); }
      else if (n.getAttribute && (n.hasAttribute('placeholder') || n.hasAttribute('title') || n.hasAttribute('aria-label'))) doAttrs(n);
    }
  }
  function restore() {
    var tw = document.createTreeWalker(document.documentElement, 4, null), n, list = [];
    while ((n = tw.nextNode())) list.push(n);
    list.forEach(function (t) { if (shownText.has(t)) { if (t.nodeValue === shownText.get(t)) t.nodeValue = origText.get(t); shownText.delete(t); origText.delete(t); } });
    Array.prototype.forEach.call(document.querySelectorAll('[data-sw-placeholder],[data-sw-title],[data-sw-aria-label]'), function (el) {
      ATTRS.forEach(function (a) {
        var sh = el.getAttribute('data-sw-' + a); if (sh === null) return;
        if (el.getAttribute(a) === sh) el.setAttribute(a, el.getAttribute('data-en-' + a));
        el.removeAttribute('data-sw-' + a); el.removeAttribute('data-en-' + a);
      });
    });
  }

  function guard(fn) {
    working = true;
    try { fn(); } finally { if (mo) mo.takeRecords(); working = false; }
  }
  function flush() {
    timer = 0; if (lang !== 'sw') { pending = []; return; }
    var list = pending; pending = [];
    guard(function () { list.forEach(function (n) { if (n.isConnected !== false) walk(n); }); });
  }
  function queue(n) {
    pending.push(n);
    if (!timer) timer = setTimeout(flush, 25);
  }
  function startObserver() {
    if (mo || !window.MutationObserver) return;
    mo = new MutationObserver(function (recs) {
      if (working || lang !== 'sw') return;
      recs.forEach(function (r) {
        if (r.type === 'childList') { for (var i = 0; i < r.addedNodes.length; i++) queue(r.addedNodes[i]); }
        else if (r.type === 'characterData') queue(r.target);
        else if (r.type === 'attributes') queue(r.target);
      });
    });
    mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  function mark() {
    document.documentElement.setAttribute('lang', lang === 'sw' ? 'sw' : 'en');
    Array.prototype.forEach.call(document.querySelectorAll('[data-lang-set]'), function (b) {
      var on = b.getAttribute('data-lang-set') === lang; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.classList.toggle('on', on);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-lang-short]'), function (b) { b.textContent = lang === 'sw' ? 'SW' : 'EN'; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-lang-label]'), function (b) { b.textContent = lang === 'sw' ? 'Kiswahili' : 'English'; });
  }
  function set(l, save) {
    l = l === 'sw' ? 'sw' : 'en';
    if (l === lang && save !== 'init') { mark(); return; }
    var was = lang; lang = l;
    guard(function () { if (l === 'sw') walk(document.documentElement); else if (was === 'sw') restore(); });
    mark();
    if (save !== 'init') { try { localStorage.setItem(KEY, l); } catch (e) {} }
    try { document.dispatchEvent(new CustomEvent('cdlang', { detail: l })); } catch (e) {}
  }
  function stored() { try { var v = localStorage.getItem(KEY); return v === 'sw' || v === 'en' ? v : null; } catch (e) { return null; } }
  function guess() {
    var l = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < l.length; i++) { if (/^sw(\b|-)/i.test(l[i])) return 'sw'; if (/^en(\b|-)/i.test(l[i])) return 'en'; }
    return 'en';
  }

  window.CDI18N = {
    add: function (d, p) {
      if (d) for (var k in d) if (Object.prototype.hasOwnProperty.call(d, k)) dict[k] = d[k];
      if (p) p.forEach(function (x) { pats.push(x); });
      if (lang === 'sw' && document.body) guard(function () { walk(document.documentElement); });
    },
    set: function (l) { set(l, 'user'); },
    get: function () { return lang; },
    t: function (en) { if (lang !== 'sw') return en; var r = lookup(norm(String(en))); return r === null ? en : r; },
    has: function (en) { return lookup(norm(String(en))) !== null; },
    size: function () { return Object.keys(dict).length; },
    keys: function () { return Object.keys(dict); },
    /* one click on a chip or a link with data-lang-toggle switches the other way */
    toggle: function () { set(lang === 'sw' ? 'en' : 'sw', 'user'); }
  };

  function boot() {
    startObserver();
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-lang-set],[data-lang-toggle]'); if (!b) return;
      e.preventDefault();
      if (b.hasAttribute('data-lang-toggle')) window.CDI18N.toggle(); else window.CDI18N.set(b.getAttribute('data-lang-set'));
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var b = e.target.closest && e.target.closest('[data-lang-toggle][role=button]'); if (!b) return;
      e.preventDefault(); window.CDI18N.toggle();
    });
    set(stored() || guess(), 'init');
    window.addEventListener('storage', function (e) { if (e.key === KEY && (e.newValue === 'sw' || e.newValue === 'en') && e.newValue !== lang) set(e.newValue, 'init'); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
