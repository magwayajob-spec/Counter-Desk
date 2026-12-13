COUNTER DESK v1.5.1 - deploy folder
===================================
public/index.html        the WEBSITE (the front page: hero, live scorecard demo, features, install, FAQ)
public/404.html, robots.txt, sitemap.xml, og.png, sw.js   website extras (sw.js only retires the old app worker)
public/app/      the APP, now served at /app/ (index.html, account.js, handoff.js, sw.js, manifest,
                 icons, terms.html, privacy.html)
src/index.js     the Cloudflare Worker: serves the files, forwards counting to GoatCounter, routes /api/*
src/auth.js      optional accounts: sign-up, sign-in, and the saved copy of each person's desk
wrangler.jsonc   Worker settings (name must match your Worker: my-nse-research-app)

WHAT CHANGED IN 1.5.0 (1.5.1 only corrects some privacy wording)
   The website is at the top of the site (https://my-nse-research-app.magwayajob.workers.dev/).
   The app moved from the top of the site to /app/. People who open the app from the website get the live copy:
   the Install button goes to /app/?install=1, and the app always loads its newest published page when online.
   Installed copies that still point at the old address open the website, which sends them straight into /app/.
   Their desk is untouched (it lives in the browser, not in the address). Old bookmarks to "/" show the website;
   a banner on it offers "Open it" for anyone who already has a desk on that device.
   To publish a new app version: change VERSION in public/app/sw.js and app-version in public/app/index.html.
   The website reads the live app version and shows it in the Install section, so it never goes stale.
   If you later get a custom domain, search the website (public/index.html, robots.txt, sitemap.xml) for
   "my-nse-research-app.magwayajob.workers.dev" and replace it.

0. BEFORE YOU PUBLISH THIS VERSION
   a) public/app/terms.html and public/app/privacy.html already carry your name and contact details
      (Job Karanja Maigwa, jobkaranjamaigwa@gmail.com, +254 143 652 064). To change them, edit
      both pages. They are public once the app is live.
   b) Have a Kenyan advocate read both pages. They are plain-language drafts, not legal advice.
   c) If you change either page in a way that matters, change TERMS_V near the top of
      public/app/account.js (and the "Version" line on the page). Everyone is then asked to accept again.
   d) What people see: on first launch, a welcome screen says this is a research tool and not
      financial advice, asks them to accept the Terms, and lets them choose to create an account,
      sign in, or continue without one. It cannot be skipped by clicking outside it.
   e) A permanent strip at the top of every screen repeats "Research tool, not financial advice".
   f) The Feedback link (top strip and footer) opens your Google Form:
      https://forms.gle/ZDHZuTKcsfHvHHMR7  Answers arrive in the Google account that owns the form.
      To change the link, search for "forms.gle" in public/app/index.html and public/index.html.

1. IN GITHUB (magwayajob-spec/My-NSE-Research-app)
   - The layout changed in 1.5.0, so replace the old files rather than adding to them.
     Delete these from the top of the repo if they are there: manifest.webmanifest, account.js, terms.html,
     privacy.html, apple-touch-icon.png, icon-192.png, icon-512.png, icon-maskable-512.png. They now live in public/app/.
     (index.html and sw.js are replaced by the new website's files of the same name.)
   - Upload this folder's contents with the folders kept: public/, src/, wrangler.jsonc, README.txt.
     Drag the four items in together, not the outer folder.
   - If the repo already has a wrangler.toml, delete it (two config files for one Worker will conflict).
   - Commit. Cloudflare rebuilds the Worker from the repo by itself.

2. CHECK THE GOATCOUNTER NAME
   Open src/index.js and look at GC_SITE. It must be exactly your GoatCounter address:
   https://CODE.goatcounter.com   (set to maigwajob; your Cloudflare name is spelled magwayajob,
   so confirm which spelling your GoatCounter dashboard uses).

3. TEST
   a) Visit https://my-nse-research-app.magwayajob.workers.dev/gc/count.js
      You should see JavaScript text, not an error page.
   b) Open https://my-nse-research-app.magwayajob.workers.dev/ in a private window.
   c) After 10-30 seconds, refresh GoatCounter. One visit should appear.
   d) Look at Locations. If it shows Kenya, visitor addresses are being passed through. If it
      shows nothing useful, tell me; some setups need a different arrangement.

3b. OPTIONAL ACCOUNTS (new in 1.3.0)
   People can sign in with an email and password and the desk is kept in step across their devices.
   It is optional: with no account everything works exactly as before, and offline too.
   The accounts live in a Cloudflare D1 database that the Worker reaches as AUTH_DB.
   wrangler.jsonc already declares it ("counter-desk-accounts") without an id, so a normal deploy
   creates the database for you (needs wrangler 4.45 or newer, which Cloudflare's build uses).
   The tables are created automatically on first use. Nothing to run by hand.
   If your deploy complains about the database instead:
     - Cloudflare dashboard > Storage & Databases > D1 > Create database "counter-desk-accounts".
     - Copy its Database ID and add it to the d1_databases entry in wrangler.jsonc:
         { "binding": "AUTH_DB", "database_name": "counter-desk-accounts", "database_id": "PASTE-ID-HERE" }
     - Commit. Keep the binding name AUTH_DB.
   Until the database exists, the sign-in button simply stays hidden and the site is unaffected.
   Test: open the site, press "Account sign in" in the top bar, create an account, change a figure,
   then sign in from another browser. The same desk should appear.
   Notes: passwords are stored only as salted PBKDF2 hashes. The saved desk is NOT end-to-end
   encrypted (the "Save & lock" file still is). There is no password-reset email yet, because that
   needs an email service. To remove someone, delete their row in the D1 console (tables: users,
   desks, sessions) or let them use "Delete this account" in the account dialog.

4. WHAT IS COUNTED
   Visits, installs and big feature use, with no cookies and nothing the visitor types.
   (Signing in uses one cookie, cd_session, only for people who choose to sign in. Sign-ins are
   not counted.)
   Visitors whose browser sends Do Not Track or Global Privacy Control are not counted.
   Counting goes through your own address, so ad blockers that list goatcounter.com will not
   block it. The note at the bottom of "How to use this" tells visitors the same.

5. LATER UPDATES
   Change the version in public/app/sw.js (VERSION) and in public/app/index.html (app-version) every
   time you change the app, so installed phones pick up the new copy.

6. READING WHAT PEOPLE SEND YOU
   Feedback: open your Google Form > Responses.
   Accounts (Cloudflare dashboard > Storage & Databases > D1 > counter-desk-accounts > Console):
   Who joined: SELECT email, datetime(created_at/1000,'unixepoch') AS joined FROM users ORDER BY created_at DESC;
   Terms:      SELECT user_id, version, datetime(at/1000,'unixepoch') AS accepted FROM consents;
   Be aware: the "desks" table holds each person's whole desk (figures, holdings, notes) as readable
   text. Anyone with access to your Cloudflare account can read it. Do not open it without a reason,
   and say so truthfully in the Privacy notice (it already does).
