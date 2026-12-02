# Finance dashboards (static site)

Two dashboards, **Watchlist performance** and **Fundamentals and risk**, exported as a plain static site. Each page loads saved CSV/JSON snapshots from its own `data/` folder. Nothing calls an API, connector or outside host at runtime, and there's no build step.

```
index.html                  landing page linking both dashboards
assets/                     dash-runtime.js (reads data/ and runs the page scripts), dash.css, d3 v7.9.0
watchlist/index.html        Watchlist performance
watchlist/data/             daily.csv, snap.csv, cpi.csv, fool_*.json, datasets.json
fundamentals/index.html     Fundamentals and risk (+ calcs.js, draw.js, now.js)
fundamentals/data/          prices.csv, quarters.csv, insiders.csv, co_*.json, now_*.json, datasets.json
scripts/refresh.py          refreshes price and CPI snapshots using API keys from the environment
.github/workflows/refresh.yml  manual "Refresh data" Action, with an optional schedule (off by default)
_headers, robots.txt        Cloudflare Pages headers (noindex, no-cache on data) and a crawler block
```

`data/datasets.json` in each folder lists every source the page reads: its file, a description, and when it was last saved. The "Where the numbers come from" section at the bottom of each page is built from this file.

## Before you publish: data licences

Most personal or free data plans (EODHD, Alpha Vantage and similar) **don't allow public redistribution** of their data. This site serves the raw CSV files as well as the charts. So either:

- **keep the site private**: put it behind **Cloudflare Access** (Zero Trust > Access > Applications > Add a self-hosted app for your `*.pages.dev` domain and any custom domain, with a policy that allows only your email). The free tier covers up to 50 users; or
- **check your plans' terms** before making it public.

Also keep the GitHub repository **private** for the same reason. The pages send `noindex` headers and `robots.txt` blocks crawlers, but that is no substitute for access control.

## Deploy on Cloudflare Pages

1. Cloudflare dashboard > **Workers & Pages** > **Create** > **Pages** > **Connect to Git**, and pick `fedwards00/Finance-Site`.
2. Build settings: **Framework preset** None, **Build command** blank, **Build output directory** `/`.
3. Save and deploy. Every push to `main` redeploys, including the commits the refresh Action makes.
4. Add Cloudflare Access as above if you're keeping it private.

To preview locally: `python3 -m http.server 8000` in the repo root, then open http://localhost:8000. Opening the files straight from disk won't work, because the browser blocks `fetch` on `file://`.

## Refreshing the data

### What the script refreshes

`scripts/refresh.py` (Python 3.9+, standard library only):

| File | Source | Key |
|---|---|---|
| `watchlist/data/daily.csv`: daily adjusted closes, last ~12 months (drives 1D to 1Y and the 1Y chart) | EODHD | `EODHD_API_KEY` |
| `watchlist/data/snap.csv` and `fundamentals/data/prices.csv`: month-end closes (5Y/10Y, risk table) | EODHD, appended to the saved history | `EODHD_API_KEY` |
| `watchlist/data/cpi.csv`: Canada CPI | Bank of Canada Valet, series V41690973 | none |
| `watchlist/data/cpi.csv`: US CPI | Alpha Vantage `CPI` | `ALPHAVANTAGE_API_KEY` (optional) |

Month-end rows are only added for **complete** months. Adjusted closes shift whenever a dividend is paid, so new points are chained onto the last saved month to keep the long history consistent. The script prints when it rescales. The EODHD free plan returns about one year of daily data, so run it at least once a year or the month-end chain breaks. It will tell you if that happens.

**First run:** `daily.csv` ships empty. Daily prices came from a live query in the original dashboard, not a saved file. Until you run the refresh once, the 1D to 1Y columns and the growth chart's short ranges show "No daily prices saved yet". The 5Y/10Y, after-inflation and Fundamentals sections work immediately.

### Run it on your computer

```bash
export EODHD_API_KEY=...            # never commit keys; a local .env is git-ignored
export ALPHAVANTAGE_API_KEY=...     # optional
python3 scripts/refresh.py --dry-run   # fetch and report only
python3 scripts/refresh.py
git add -A watchlist/data fundamentals/data && git commit -m "Refresh data" && git push
```

### Or run it on GitHub

1. Repo **Settings > Secrets and variables > Actions > New repository secret**: add `EODHD_API_KEY`, and `ALPHAVANTAGE_API_KEY` if you have one.
2. **Actions > Refresh data > Run workflow.** It runs the script, commits any changed data and pushes, and Cloudflare redeploys.
3. To run it automatically, uncomment the `schedule:` block in `.github/workflows/refresh.yml`. One suggestion runs monthly on the 2nd; the other runs every weekday after the close. Scheduled runs are off until you do this.

Keys only ever come from environment variables or GitHub secrets. The script never prints a request URL, because those carry the key.

### What the script doesn't refresh

The company assessments, growth paths, valuation inputs, peer tables, quarterly results, insider trades and Motley Fool summaries are written analyses or hand-checked snapshots. Refresh them in the original Claude dashboards, then replace the matching file in `fundamentals/data/` or `watchlist/data/` and update its `updated` time in `datasets.json`.

The original Watchlist dashboard also ran a live Motley Fool article search on each visit. That isn't on the static site, so the page shows the saved, rated article list only.

## How the pages work

The pages were written for a dashboard runtime with a small `dash` API (`dash.data`, `dash.calc`, `dash.draw`, `dash.params`, …). `assets/dash-runtime.js` reimplements that API on top of the static files. It reads `data/datasets.json`, fetches the CSV/JSON files, runs the page's calculations and redraws on filter changes. Filter choices go in the URL hash, so a link keeps the view you were on. To add a dataset, drop the file in `data/`, add an entry to `datasets.json` (`file`, `format`: `csv` or `json`, plus `title`/`description`/`updated`) and read it with `dash.data('<id>')`.
