COUNTER DESK v1.8.1 - website + app deploy folder
=================================================
public/                the whole site, served by your Cloudflare Worker
  index.html           the WEBSITE (home page, demo, install steps, FAQ)
  404.html             "page not found" page
  og.png, favicon.ico  picture shown when the site is shared; browser tab icon
  robots.txt, sitemap.xml   for search engines
  sw.js                clean-up for people who installed the app before it moved (do not delete)
  site-i18n.js         Kiswahili text for the website
  app/                 the APP (index.html, account.js, i18n-core.js, i18n-app.js, sw.js, manifest, icons, terms.html, privacy.html)
src/index.js           the Worker: serves the site and app, forwards counting, routes /api/*
src/auth.js            accounts (email + password), 24-hour sessions and saved desks, in a D1 database
wrangler.jsonc         Worker settings (name must match your Worker: my-nse-research-app)

WHAT CHANGED IN 1.8.1  (files changed: public/app/index.html, public/app/sw.js, README.txt)
  - "Research everything": one button (section 02, the green AI card) runs the figures lookup and then the
    people-and-news lookup for the chosen counter, and shows one summary. If one part fails the other still runs
    and the summary says which failed. Everything it fills is still marked "AI · unchecked". The old button is now
    called "Figures only". One click costs about two lookups (plus the once-a-day T-bill lookup if it is ticked).
  - The AI button in the top bar is now an on/off switch. Off stops every AI feature at once without clearing
    your key. With no key, clicking it takes you to section 10. The choice is remembered in the browser.
  - Settings opens when the pointer is on the Settings icon and closes when the pointer leaves it and the panel
    (mouse and trackpad). On touch screens it still opens with a tap and closes with the x. From the keyboard it
    opens with Enter and closes with Escape or the x. It will not close while you are using a drop-down in it.
  - New wording is English only; the Kiswahili files (i18n-*.js) were not changed.
  - Deploy: upload public/app/index.html and public/app/sw.js (the version in sw.js was bumped to 1.8.1-r1 so
    phones drop the old copy).

WHAT CHANGED IN 1.8.0
  - An account is now REQUIRED to use the app. Until someone signs in, the app shows a locked sign-in screen
    (the website and its demo stay public). Existing figures saved on a device are kept and attached to the
    account when the person signs in.
  - Offline: after signing in, the app works with no internet for up to 24 hours. After that it asks the person
    to get online and sign in again. A session on the server also lasts 24 hours from the last online check-in.
  - The Terms and Privacy notice are version 2026-12-24, so everyone is asked to accept them again.
  - This is a gate in the page, not a lock on the files: a technical person can get round it in their own browser.
  - IMPORTANT: the D1 database (AUTH_DB) must exist. If it does not, the app shows "Sign-in is not available".

WHAT CHANGED IN 1.7.0
  - Kiswahili. A language switch (English / Kiswahili) on the website (EN / SW button at the top), on the app's
    welcome screen, in the app's top bar and in Settings. The choice is remembered in the browser and is shared
    by the website and the app. A phone or computer whose language is set to Swahili starts in Kiswahili.
    Translated: menus, section titles, card headings, buttons, labels, the research checklist, the welcome and
    account windows, the demo on the website and the install steps. Not translated yet: long help paragraphs
    (section 12), the Terms of use and Privacy notice, and sentences that mix a company name or a number into
    long text. Anything not translated simply stays in English.
    HOW IT WORKS: public/app/i18n-core.js is the switch. public/app/i18n-app.js and public/site-i18n.js hold the
    Kiswahili text (English phrase -> Kiswahili). To fix or add a phrase, edit those two files.
    They were written by an AI and have NOT been read by a Swahili speaker: have one proofread them before you
    rely on them. Saved desk files never contain translated text, so they open the same in either language.

WHAT CHANGED IN 1.6.0
  - App: "Research checklist" card (section 05). A list of steps per counter - read the annual report, check the
    auditor's opinion, board changes, dividend history, who owns it, can you sell it - with extra steps for
    banks, insurers, property trusts, funds and ordinary companies. Tick steps off; each shows the date. Many
    steps open the right card or run a search.
  - App: "Dividend history" card (section 03), joined to the dates calendar in section 13. Each year shows the
    dividend, change, payout, cover and whether it was raised, held, cut or skipped, plus the next book closure.
  - App: the financial record now takes up to ten years, adds margin, revenue growth and EPS growth columns, and
    small ROE and margin charts. "Look up ten years" uses the optional AI search (everything it fills is unchecked).
  - App: "Corporate actions" card (section 03). Record bonus issues, rights issues, splits and consolidations.
    Older EPS and dividends can be adjusted to today's share count, and the desk warns when they are not.
  - App: "What changed since you last looked" (inside the thesis card). After "Mark as reviewed today" it lists a
    new chief executive, chairman, finance director or auditor, board and shareholder changes, new news items and
    risks, a changed dividend and new corporate actions, and shows other counters that have changed.
  - App: "Rates and the shilling" card (section 04). Central bank rate, 91-day bill, inflation and the dollar rate
    (typed, or from the optional AI search, unchecked until you confirm), with a plain note for each counter on
    how rates and the shilling tend to affect a bank, an insurer, an importer, an exporter or a property trust.
  - App: "Where the figures came from" source log (section 05). Record a link or note for each figure; it counts
    how many figures have a source, and AI lookups record the sources they name automatically.
  - App: the one-page brief now also carries the dividend record, corporate actions, rates context, checklist
    progress, what changed and sources. Desk files are format version 14.

WHAT CHANGED IN 1.5.4
  - App: "My thesis and review" card (section 05). Per counter, in your own words: why you would own it, what
    would make you sell, a price you would buy below, and a date to review again. "Mark as reviewed today" keeps
    that day's price, score, P/E, P/B, yield and ROE, and next time shows what has moved since. It also lists
    the dates you added for that counter. The to-do list reminds you when a review is due, and when you hold a
    counter but have written no sell rule. Nothing in it is scored.
  - App: the company profile now reads off what is entered and points out things worth a closer look: a holder
    with control or a blocking stake, a rough free-float figure, a state owner, no independent director named,
    a very small board, and chairman and CEO being the same person. These are prompts, not verdicts.
  - App: "Print a one-page summary" (section 09). Verdict, ratios, five-year record, company profile and your
    thesis on a single printed page, with a warning if any figure came from an AI and is unchecked, and the
    research-tool notice. The existing "Print the whole desk" button is still there.
  - Desk file format is now version 13 (adds the thesis notes).

WHAT CHANGED IN 1.5.3
  - App: Five-year record (section 03). Five financial years of revenue, profit, EPS, dividend per share and
    equity, newest first. The desk works out growth a year, payout, dividend cover and ROE for each year, draws
    small bar charts, and flags a dividend that was cut or skipped, paid from a loss or more than earned, a loss
    year, and shrinking profit. "Look up five years" lets Claude or Gemini fill it from the web; every AI figure
    is amber and unchecked until you confirm it, and figures you typed are never overwritten. It is for reading
    and does not change the score.
  - App: Compare side by side (section 04). Set up to three other counters, from any sector, beside this one:
    price, market cap, P/E, P/B, yield, payout, ROE, margin, growth, debt, bank and insurer measures, desk score
    and how easy it is to sell. The best figure in each row is shaded. By default it offers the three best
    scoring peers in the sector.
  - Desk file format is now version 12 (adds the five-year record).

WHAT CHANGED IN 1.5.2
  - App: unit converter in the Accounts card (section 02). Type a figure as the report prints it
    (38,600,000 or 38.6bn), say whether it is in thousands, millions, billions or plain shillings, and it is
    converted and put in the box you pick. It warns when the result looks like a unit slip.
  - App: Company profile card in section 05 - what the company does, CEO, chairman, finance director, company
    secretary, auditor, year-end, head office, website, board of directors, major shareholders, latest news
    with links, and disclosed risks. Fill it by hand, or press "Look up leadership and news" (Claude or Gemini
    with your own key; they search the web). Everything the AI fills is marked amber and counted as unchecked
    until you confirm it; what you typed yourself is never overwritten.
  - The profile is saved in your desk file and synced with your account like everything else (desk file
    format version 11; older copies of the app will ask before opening a version 11 file).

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

5. ACCOUNTS (REQUIRED)
   Needs a Cloudflare D1 database bound as AUTH_DB. wrangler.jsonc declares it ("counter-desk-accounts")
   without an id, so a normal deploy creates it. If your deploy complains:
     - Cloudflare dashboard > Storage & Databases > D1 > Create database "counter-desk-accounts".
     - Copy its Database ID into the d1_databases entry in wrangler.jsonc:
         { "binding": "AUTH_DB", "database_name": "counter-desk-accounts", "database_id": "PASTE-ID-HERE" }
     - Commit. Keep the binding name AUTH_DB.
   Until the database exists nobody can sign in, so the app stays locked. The website itself is unaffected.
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

ANALYTICS (added 22 Dec 2026)
  Two counters run on the website and the app: GoatCounter (through /gc/) and Cloudflare Web Analytics
  (beacon from static.cloudflareinsights.com, token set in public/index.html and public/app/index.html).
  Both are skipped for Do Not Track, Global Privacy Control and localhost. See visits under
  Cloudflare dashboard > Analytics & Logs > Web Analytics.
