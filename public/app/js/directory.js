/* ============ THE BOARD ============ */
const VINTAGE = "15 July 2026";
const BOARD_UPDATED = "28 November 2026";
const SECTORS = ["Agricultural","Automobiles & Accessories","Banking","Commercial & Services","Construction & Allied","Energy & Petroleum","Insurance","Investment","Investment Services","Manufacturing & Allied","Telecommunication","REITs","Exchange Traded Funds"];
/* [ticker, name, sector, note] — checked against the NSE daily price list and CMA filings on 15 Jul 2026 */
const BOARD = [
 ["EGAD","Eaagads","Agricultural",""],["KUKZ","Kakuzi","Agricultural",""],["KAPC","Kapchorua Tea Kenya","Agricultural",""],
 ["LIMT","Limuru Tea","Agricultural",""],["SASN","Sasini","Agricultural",""],["WTK","Williamson Tea Kenya","Agricultural",""],
 ["CGEN","Car & General (K)","Automobiles & Accessories",""],
 ["ABSA","Absa Bank Kenya","Banking",""],["BKG","BK Group","Banking","cross-listed, Rwanda"],
 ["DTK","Diamond Trust Bank Kenya","Banking",""],["EQTY","Equity Group Holdings","Banking",""],
 ["FMLY","Family Bank","Banking","listed 23 Jun 2026"],
 ["HFCK","HF Group","Banking",""],["IMH","I&M Group","Banking",""],
 ["KCB","KCB Group","Banking",""],["NCBA","NCBA Group","Banking","Nedbank taking ~66%; trading paused Oct–Nov 2026"],["SBIC","Stanbic Holdings","Banking",""],
 ["SCBK","Standard Chartered Bank Kenya","Banking",""],["COOP","Co-operative Bank of Kenya","Banking",""],
 ["DCON","Deacons East Africa","Commercial & Services","thin trade"],
 ["EVRD","Eveready East Africa","Commercial & Services",""],["XPRS","Express Kenya","Commercial & Services",""],
 ["HBE","Homeboyz Entertainment","Commercial & Services","GEMS board"],["KQ","Kenya Airways","Commercial & Services",""],
 ["LKL","Longhorn Publishers","Commercial & Services",""],["NMG","Nation Media Group","Commercial & Services",""],
 ["SMER","Sameer Africa","Commercial & Services",""],["SGL","Standard Group","Commercial & Services",""],
 ["TPSE","TPS Eastern Africa (Serena)","Commercial & Services",""],["UCHM","Uchumi Supermarkets","Commercial & Services","thin trade"],
 ["SCAN","WPP Scangroup","Commercial & Services",""],["NBV","Nairobi Business Ventures","Commercial & Services","GEMS board"],
 ["ARM","ARM Cement","Construction & Allied","in administration"],
 ["BAMB","Bamburi Cement","Construction & Allied","suspended since May 2025; delisting pending"],["CRWN","Crown Paints Kenya","Construction & Allied",""],
 ["CABL","East African Cables","Construction & Allied",""],["PORT","East African Portland Cement","Construction & Allied",""],
 ["KEGN","KenGen","Energy & Petroleum",""],
 ["KPC","Kenya Pipeline Company","Energy & Petroleum","listed 10 Mar 2026"],
 ["KPLC","Kenya Power & Lighting","Energy & Petroleum",""],
 ["KPLC-P4","Kenya Power 4% Preference","Energy & Petroleum","preference share"],
 ["KPLC-P7","Kenya Power 7% Preference","Energy & Petroleum","preference share"],
 ["TOTL","TotalEnergies Marketing Kenya","Energy & Petroleum",""],
 ["UMME","Umeme","Energy & Petroleum","cross-listed, Uganda"],
 ["BRIT","Britam Holdings","Insurance",""],["CIC","CIC Insurance Group","Insurance",""],["JUB","Jubilee Holdings","Insurance",""],
 ["KNRE","Kenya Reinsurance Corp","Insurance",""],["LBTY","Liberty Kenya Holdings","Insurance",""],
 ["SLAM","Sanlam Allianz Holdings (Kenya)","Insurance","renamed from Sanlam Kenya"],
 ["CTUM","Centum Investment","Investment",""],["HAFR","Home Afrika","Investment",""],["KURV","Kurwitu Ventures","Investment","thin trade"],
 ["OCH","Olympia Capital Holdings","Investment",""],["TCL","Trans-Century","Investment",""],
 ["NSE","Nairobi Securities Exchange","Investment Services",""],
 ["AMAC","Africa Mega Agricorp","Manufacturing & Allied","SME board"],
 ["BOC","BOC Kenya","Manufacturing & Allied",""],["BAT","British American Tobacco Kenya","Manufacturing & Allied",""],
 ["CARB","Carbacid Investments","Manufacturing & Allied",""],["EABL","East African Breweries","Manufacturing & Allied",""],
 ["FTGH","Flame Tree Group","Manufacturing & Allied","GEMS board"],
 ["MSC","Mumias Sugar","Manufacturing & Allied","suspended"],
 ["SKL","Shri Krishana Overseas","Manufacturing & Allied","SME board"],
 ["UNGA","Unga Group","Manufacturing & Allied",""],
 ["SCOM","Safaricom","Telecommunication",""],
 ["ALP","ALP Industrial REIT","REITs","listed 11 Mar 2026 · quoted in USD","USD"],
 ["LAPR","LAPTrust Imara Income-REIT","REITs",""],
 ["TRIF","Two Rivers Int'l Finance & Innovation Centre","REITs",""],
 ["GLD","Absa NewGold ETF","Exchange Traded Funds","tracks gold in USD","USD"],
 ["SMWF","Satrix MSCI World Feeder ETF","Exchange Traded Funds","global feeder, USD-linked","USD"]
];
const BANKY = ["Banking"], INSY = ["Insurance"];
const SOURCES = [
 ["NSE — financial results","Audited and unaudited results, straight from the companies. This is the one you want for EPS, revenue and profit. Start here.","https://www.nse.co.ke/financial-results/","key"],
 ["NSE — listed company announcements","Profit warnings, cautionary notices, board changes, dividend declarations. Where bad news legally has to appear first.","https://www.nse.co.ke/listed-company-announcements/","key"],
 ["NSE — investor calendar","Who reports when. Check it so you're reading results the week they land, not three months late.","https://www.nse.co.ke/nse-investor-calendar/","key"],
 ["NSE — daily price list","The official close for every counter, published each trading day. Note it is a scanned PDF — no text to select, so use the screenshot reader on it.","https://www.nse.co.ke/market-statistics/","key"],
 ["NSE — share prices","Live equity prices on the NSE's own site, as a real table you can copy.","https://www.nse.co.ke/share-price/","key"],
 ["NSE — annual reports","Full annual reports and financial statements. The notes are where the debt is buried.","https://www.nse.co.ke/annual-reports/",""],
 ["NSE — issuer disclosures","Everything an issuer is required to tell the market.","https://www.nse.co.ke/issuer-disclosures/",""],
 ["NSE — corporate actions","Dividends, book closures, splits, rights issues.","https://www.nse.co.ke/corporate-actions/",""],
 ["NSE — list of issuers","The official board. Check this against the list built into this page.","https://www.nse.co.ke/listed-companies/",""],
 ["Capital Markets Authority","Statistical bulletins and the enforcement register. Check whether a counter is in trouble with the regulator.","https://www.cma.or.ke/",""],
 ["Central Bank of Kenya — bank supervision","Bank supervision reports: NPLs, capital adequacy, sector totals. The source for the bank-only fields.","https://www.centralbank.go.ke/reports/bank-supervision-and-banking-sector-reports/",""],
 ["African Financials","Annual reports for most NSE counters in one place, free PDFs, easier to search than the NSE site.","https://africanfinancials.com/",""],
 ["AFX live prices","A clean price table for all counters. The easiest thing to copy into the bulk price box.","https://afx.kwayisi.org/nse/",""],
 ["Business Daily — Markets","Kenyan market reporting and results coverage.","https://www.businessdailyafrica.com/bd/markets",""],
 ["The Kenyan Wall Street","Local commentary and results roundups. Good for the story behind a number.","https://kenyanwallstreet.com/",""]
];

/* ============ STATE ============ */
let DB = { counters:{}, evidence:{}, extra:[], events:[], ai:{}, hist:{}, facts:{}, prof:{}, yrs:{}, thesis:{}, acts:{}, chk:{}, srcs:{}, macro:{cbr:null,tb91:null,infl:null,usd:null,usdYr:null,asOf:"",src:[],note:"",u:{}}, expo:{}, hold:{}, log:{}, pos:'', coe:'', grow:'', rf:'', rfSet:'', erp:'', comm:'', wht:'', version:14 };
let CUR = "SCOM";
let pending = [];   // staged images
let rateVal = 0;
let dirty = false;

function allCounters(){ return BOARD.concat(DB.extra); }
function meta(t){ return allCounters().find(c=>c[0]===t); }
function sectorOf(t){ const m=meta(t); return m?m[2]:""; }
/* Some counters are not priced in shillings. Averaging dollars into a KES median produces
   a number that means nothing, quietly, and prints it with two decimal places. Better to
   exclude and say so. */
function curOf(t){ const m=meta(t); return (m&&m[4])||'KES'; }
function isFX(t){ return curOf(t)!=='KES'; }
function isBank(t){ return BANKY.includes(sectorOf(t)); }
function isIns(t){ return INSY.includes(sectorOf(t)); }
function d(t){ return DB.counters[t] || (DB.counters[t]={}); }
function n(v){ const x=parseFloat(v); return isFinite(x)?x:null; }
function has(v){ return v!==null && v!==undefined && v!=='' && isFinite(v); }


// Narrow the public directory before any view builds or caches its selections.
if(globalThis.CD_DEMO){
  const examples=['SCOM','EQTY','KCB','COOP','EABL'].map(t=>meta(t));
  BOARD.splice(0,BOARD.length,...examples);
  SECTORS.splice(0,SECTORS.length,...new Set(examples.map(c=>c[2])));
}
