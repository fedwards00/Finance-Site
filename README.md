# Finance dashboards (static site)

Two dashboards, **Watchlist performance** and **Fundamentals and risk**, as a plain static site. Every number comes from the CSV/JSON files in this repo. There are no API calls, no server and no build step.

## Go live on Cloudflare (about 5 minutes)

1. Go to **dash.cloudflare.com**, sign in, then open **Workers & Pages** in the left menu.
2. Click **Create**, then the **Pages** tab, then **Connect to Git**.
3. Connect your GitHub account if asked, then pick **Finance-Site** and click **Begin setup**.
4. Leave everything at the defaults except these:
   - **Framework preset:** None
   - **Build command:** leave empty
   - **Build output directory:** `/`
5. Click **Save and Deploy**. After about a minute you get a link like `finance-site.pages.dev`. That's your site.

If Cloudflare instead shows a **Deploy command** field (the newer Workers screen), leave the build command empty and set the deploy command to `npx wrangler deploy`. The repo's `wrangler.jsonc` tells it to serve the files as a static site.

From then on, every change pushed to this repo goes live automatically.

**Optional: make it private.** Most personal data plans (EODHD, Alpha Vantage) don't allow republishing their data publicly. To lock the site to just you: in Cloudflare open **Zero Trust > Access > Applications > Add an application > Self-hosted**, enter your `*.pages.dev` address, and add a policy that allows only your email. You can also make the GitHub repo private (Settings > General > Danger Zone); Cloudflare keeps deploying it.

## Updating the numbers

Ask Claude to refresh the data. It pulls new prices through your connectors and pushes the updated files here, and Cloudflare redeploys. You don't need to set anything up.

`scripts/refresh.py` and the **Refresh data** GitHub Action are an optional do-it-yourself route that needs your own API keys (details at the end). They're off unless you use them.

## Do-it-yourself refresh (optional, needs API keys)

### What the script refreshes

`scripts/refresh.py` (Python 3.9+, standard library only):

| File | Source | Key |
|---|---|---|
| `watchlist/data/daily.csv`: daily adjusted closes, last ~12 months (drives 1D to 1Y and the 1Y chart) | EODHD | `EODHD_API_KEY` |
| `watchlist/data/snap.csv` and `fundamentals/data/prices.csv`: month-end closes (5Y/10Y, risk table) | EODHD, appended to the saved history | `EODHD_API_KEY` |
| `watchlist/data/cpi.csv`: Canada CPI | Bank of Canada Valet, series V41690973 | none |
| `watchlist/data/cpi.csv`: US CPI | Alpha Vantage `CPI` | `ALPHAVANTAGE_API_KEY` (optional) |

Month-end rows are only added for **complete** months. Adjusted closes shift whenever a dividend is paid, so new points are chained onto the last saved month to keep the long history consistent. The script prints when it rescales. The EODHD free plan returns about one year of daily data, so run it at least once a year or the month-end chain breaks. It will tell you if that happens.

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
