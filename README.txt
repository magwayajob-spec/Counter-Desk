COUNTER DESK v1.6.0 - website + app deploy folder
=================================================
public/                the whole site, served by your Cloudflare Worker
  index.html           the WEBSITE (home page, demo, install steps, FAQ)
  404.html             "page not found" page
  og.png, favicon.ico  picture shown when the site is shared; browser tab icon
  robots.txt, sitemap.xml   for search engines
  sw.js                clean-up for people who installed the app before it moved (do not delete)
  app/                 the APP (index.html, account.js, sw.js, manifest, icons, terms.html, privacy.html)
src/index.js           the Worker: serves the site and app, forwards counting, routes /api/*
src/auth.js            optional accounts (email + password) and saved desks, in a D1 database
wrangler.jsonc         Worker settings (name must match your Worker: my-nse-research-app)

WHAT CHANGED IN 1.6.0
  - App: new "About this company" card under the counter picker (section 01). It holds what the company does,
    chief executive, chair, finance director, directors, largest shareholders, auditor, listing year, website,
    recent news and "worth a closer look" items, plus your own notes. "Fill with AI" searches the web for it
    (needs a Gemini or Claude key in section 10, like the number fill) and uses tokens from your budget.
    Rules built in: every AI-filled part is marked "AI - unchecked" until you press "Mark as checked"; a person
    comes with a source link and only a name, role and start year; a field you typed is never overwritten by
    the AI; nothing is invented from memory (blanks stay blank); links are only kept if they are http(s).
    News can be filed into the evidence log. The profile is saved in the desk file and syncs with accounts.
    (File format version is now 11; older files open fine.)
  - Website and Terms mention the new card and say AI names and percentages must be checked.

WHAT CHANGED IN 1.5.1
  - Website: the heading and the status chip on the four result cards no longer overlap on narrow screens.
  - Contact email is now counterdesk.support@gmail.com (Terms, Privacy notice, website, this file).
  - App: every money box shows its unit beside it (KES millions, KES / share, KES billions, %), with a note on
    converting from thousands or billions.

WHAT CHANGED IN 1.5.0
  - The website is now at the main address:  https://my-nse-research-app.magwayajob.workers.dev/
  - The app moved to /app/:                  https://my-nse-research-app.magwayajob.workers.dev/app/
    Saved desks and settings are kept (they live in the browser, not in the address).
    Anyone who installed the old version is moved across automatically.
  - Install journey on the website: try the demo (change price, earnings, dividend) -> tick the
    "research tool, not advice" box -> press Install. The button opens /app/?install=1, where the app
    offers the install (Android and computers: one tap; iPhone: Share > Add to Home Screen steps).
    The tick on the site is the same acceptance the app asks for, so people are not asked twice, but they
    still get the account choice once.
    NOTE: this is a friendly step, not a lock. The app address is public and works without it.

1. PUBLISH (GitHub: magwayajob-spec/My-NSE-Research-app)
   - Delete the old top-level copies of the app files (index.html, account.js, sw.js, manifest, icons,
     terms.html, privacy.html) if they are at the top of the repo, and any old src/ files.
   - Upload this folder's contents with the folders kept: public/, src/, wrangler.jsonc.
   - If the repo already has a wrangler.toml or wrangler.jsonc, replace it with this one.
   - Commit. Cloudflare rebuilds the Worker from the repo by itself.
   - Then open the main address (the website) and /app/ (the app) in a private window and check both.

2. WHEN YOU GET YOUR OWN DOMAIN (for example counterdesk.co.ke)
   - Add it to the Worker in Cloudflare (Workers > my-nse-research-app > Settings > Domains).
   - Then replace "https://my-nse-research-app.magwayajob.workers.dev" with your domain in:
     public/index.html (canonical, og:url, og:image, twitter:image, JSON-LD), public/robots.txt,
     public/sitemap.xml, and the ANALYTICS block near the top of the script in public/app/index.html.
     (Search for "magwayajob" to find every place.)

3. EDITING THE WEBSITE
   Everything is in public/index.html: plain HTML with the styling at the top and the interactive code
   at the bottom. Texts, the FAQ and "What's new" are ordinary HTML you can edit in a text editor.
   The demo's example numbers are at "var BASE=" in the script. Keep TERMS_V in the site script the
   same as TERMS_V in public/app/account.js. If you change the Terms in a way that matters, change both.

4. THE GOATCOUNTER NAME
   Open src/index.js and look at GC_SITE. It must be exactly your GoatCounter address
   (https://CODE.goatcounter.com). It is set to maigwajob; confirm that is how your dashboard spells it.
   What you will see in GoatCounter: visits to the website (page "/") and the app ("/app/"), plus events
   ev-site-demo-done, ev-site-accepted, ev-site-install-android / -ios / -desktop (install button
   pressed), ev-installed, ev-opened-installed, ev-ai-research, ev-sector-fill.
   Visitors whose browser sends Do Not Track or Global Privacy Control are not counted. Nothing typed
   into the demo or the app is ever sent.

5. OPTIONAL ACCOUNTS
   Needs a Cloudflare D1 database bound as AUTH_DB. wrangler.jsonc declares it ("counter-desk-accounts")
   without an id, so a normal deploy creates it. If your deploy complains:
     - Cloudflare dashboard > Storage & Databases > D1 > Create database "counter-desk-accounts".
     - Copy its Database ID into the d1_databases entry in wrangler.jsonc:
         { "binding": "AUTH_DB", "database_name": "counter-desk-accounts", "database_id": "PASTE-ID-HERE" }
     - Commit. Keep the binding name AUTH_DB.
   Until the database exists, the sign-in button stays hidden and the rest of the site is unaffected.
   Reading who joined (D1 > counter-desk-accounts > Console):
     SELECT email, datetime(created_at/1000,'unixepoch') AS joined FROM users ORDER BY created_at DESC;
     SELECT user_id, version, datetime(at/1000,'unixepoch') AS accepted FROM consents;
   The "desks" table holds each person's whole desk (figures, holdings, notes) as readable text.
   Anyone with access to your Cloudflare account can read it. Do not open it without a reason.

6. BEFORE YOU GO PUBLIC
   - Have a Kenyan advocate read public/app/terms.html and public/app/privacy.html. They carry your name
     and contact details (Job Karanja Maigwa, counterdesk.support@gmail.com, +254 143 652 064) and are public.
   - Feedback links on the site and app open your Google Form: https://forms.gle/ZDHZuTKcsfHvHHMR7
     (search for "forms.gle" to change it). Answers arrive in the Google account that owns the form.
   - The site says "free to try". Change the wording in public/index.html if you plan to charge.

7. LATER UPDATES TO THE APP
   Change the version in public/app/sw.js (VERSION) and in public/app/index.html (app-version) every time
   you change the app, so installed phones pick up the new copy.
