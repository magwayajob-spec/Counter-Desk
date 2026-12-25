# Historical scoring check

The app's own scoring functions were evaluated for seven Kenyan banks at 31 December 2024 against calendar 2025 share price changes. The seven banks are the matched subset with available inputs and reported subsequent performance. The data are a retrospective convenience sample with selection bias. They do not establish performance for all NSE stocks.

Run `node tests/backtest.mjs` with Node 24. The test uses the shipped calculation files. It checks threshold boundaries separately from investment outcomes and keeps the outcome column outside the scoring inputs.

| Ticker | Provisional score | Missing-data range | 2025 price change |
|---|---:|---:|---:|
| ABSA | 78.40 | 56.9–85.8 | 31.0% |
| SBIC | 74.40 | 53.4–82.3 | 41.5% |
| NCBA | 70.53 | 46.3–80.9 | 64.7% |
| EQTY | 65.14 | 45.5–74.5 | 39.1% |
| COOP | 61.23 | 42.1–71.0 | 37.2% |
| KCB | 55.87 | 37.6–66.5 | 55.1% |
| DTK | 50.30 | 33.2–62.1 | 71.5% |

All seven ranges exceeded the scorecard's 14-point cutoff. All seven were classified as “Too little to call.” The provisional rank correlation with subsequent price changes was −0.571. Higher provisional scores generally ranked worse in this sample. There were zero sufficiently complete calls to test the final score bands. Do not infer a trading edge or reverse the model. The thresholds remain experimental and unchanged.

## Reproduction and limitations

Each tests/history.json row gives ticker, December closing price, trailing P/E, reported yield %, average ROE %, gross NPL %, cost to income including loan-loss provisions %, net interest margin %, core EPS growth %, and subsequent share price change %. SBIC is Stanbic and DTK is Diamond Trust. To recover reported growth in the existing EPS formula, the harness normalizes prior EPS to 100 and current EPS to 100 plus growth. These are index levels, not reported shilling earnings. P/E and yield are supplied directly. The model derives payout from their product. Return on average equity and core EPS growth are proxies. Unknown inputs, including book multiples, capital adequacy, qualitative facts and NCBA cost to income, are omitted. The peer group is restricted to the seven observations. The benchmark was 11.4095%. Other model assumptions use app defaults. Returns exclude dividends, fees, taxes and slippage. A broad, point-in-time, multi-year sample including delisted companies, corporate actions and realized total returns is needed before calibration. No paid data was used.

## Sources
- [Sterling Capital, 31 December 2024 barometer](https://sterlingib.com/wp-content/uploads/2024/12/Kenya-Equities-Barometer-31-December-2024.pdf) for price, yield and trailing P/E.
- [Cytonn Q3 2024 listed banks report, weekly 50/2024](https://cytonnreport.com/research/kenyas-listed-banks-q3-2024-report-and-cytonn-weekly-50-2024) for bank performance and operating metrics.
- [Central Bank of Kenya auction dated 30 December 2024](https://www.centralbank.go.ke/uploads/182_day_historical_treasury_bill_results/1758063329_RESULTS%202610-091%202583-182%202538-364%20DATED%2030.12.2024.pdf) for the accepted 364-day weighted rate.
- [Cytonn 2025 annual review](https://cytonnreport.com/research/cytonn-annual-markets-review-2025) for subsequent large-cap share price performance.
