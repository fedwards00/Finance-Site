#!/usr/bin/env python3
"""Refresh the price and CPI snapshots the dashboards read.

Reads API keys from the environment only. Never put keys in this file or commit them.

  EODHD_API_KEY         daily prices (1 year on the free plan) and month-end closes
  ALPHAVANTAGE_API_KEY  US CPI (optional; Canada's CPI comes from the Bank of Canada, no key)

What it updates:
  watchlist/data/daily.csv      daily adjusted closes, last ~12 months (replaced)
  watchlist/data/snap.csv       month-end adjusted closes (new complete months appended)
  fundamentals/data/prices.csv  same month-end closes for the Fundamentals page
  watchlist/data/cpi.csv        monthly CPI, Canada and US (new months appended)
  */data/datasets.json          the "updated" time of each file it changed

What it does not touch: company assessments, growth paths, peer tables, insider trades,
quarterly results and the Motley Fool summaries. Those are written analyses or hand-checked
snapshots; refresh them by asking Claude, then copy the new files into data/.

Usage:
  python3 scripts/refresh.py            # refresh everything it can with the keys it finds
  python3 scripts/refresh.py --dry-run  # fetch and report, write nothing
Standard library only (Python 3.9+).
"""
import argparse
import csv
import datetime as dt
import io
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WL = ROOT / 'watchlist' / 'data'
FR = ROOT / 'fundamentals' / 'data'

# EODHD symbol -> symbol used in the month-end CSVs
SYMBOLS = {
    'GOOGL.US': 'GOOGL', 'AMZN.US': 'AMZN', 'NVDA.US': 'NVDA', 'TSM.US': 'TSM', 'NOW.US': 'NOW',
    'BTE.TO': 'BTE.TRT', 'PHYS.TO': 'PHYS.TRT', 'WCP.TO': 'WCP.TRT', 'XEQT.TO': 'XEQT.TRT',
    'BTC-USD.CC': 'BTC', 'ETH-USD.CC': 'ETH', 'USDCAD.FOREX': 'USDCAD',
}

UA = {'User-Agent': 'finance-site-refresh/1.0'}


def log(*a):
    print(*a, file=sys.stderr)


def get(url, params=None, retries=3):
    if params:
        url = url + ('&' if '?' in url else '?') + urllib.parse.urlencode(params)
    last = None
    for i in range(retries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return r.read().decode('utf-8')
        except Exception as e:  # network hiccup or rate limit: back off and retry
            last = e
            time.sleep(2 * (i + 1))
    # never echo the URL: it carries the API key
    raise RuntimeError(f'request failed after {retries} tries: {type(last).__name__}')


# ---------------------------------------------------------------- prices (EODHD)

def eodhd_daily(sym, key, start):
    txt = get(f'https://eodhd.com/api/eod/{urllib.parse.quote(sym)}',
              {'api_token': key, 'fmt': 'json', 'period': 'd', 'order': 'a', 'from': start})
    rows = json.loads(txt)
    if not isinstance(rows, list):
        raise RuntimeError(f'unexpected answer for {sym}: {str(rows)[:120]}')
    out = []
    for r in rows:
        try:
            v = float(r.get('adjusted_close'))
        except (TypeError, ValueError):
            continue
        if v > 0 and r.get('date'):
            out.append((str(r['date'])[:10], v))
    return out


def read_csv(path):
    with open(path, newline='') as f:
        rd = csv.DictReader(f)
        return rd.fieldnames, list(rd)


def write_csv(path, fields, rows):
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=fields, lineterminator='\n')
    w.writeheader()
    w.writerows(rows)
    path.write_text(buf.getvalue())


def fmt_price(v):
    return f'{v:.4f}'.rstrip('0').rstrip('.') if v < 1000 else f'{v:.2f}'


def month_ends(daily):
    """Last close in each calendar month, keyed YYYY-MM -> (date, value)."""
    m = {}
    for d, v in daily:
        m[d[:7]] = (d, v)
    return m


def extend_month_end(path, daily_by_sym, today):
    """Append complete months that are missing, chained onto the existing series.

    Adjusted closes get rescaled whenever a dividend is paid, so a fresh pull and the saved file
    can differ by a constant factor. New points are multiplied by saved/fresh at the last saved
    month, which keeps every return in the file consistent.
    """
    fields, rows = read_csv(path)
    this_month = today.strftime('%Y-%m')
    by_sym = {}
    for r in rows:
        by_sym.setdefault(r['symbol'], []).append(r)
    added = 0
    for eod_sym, sym in SYMBOLS.items():
        daily = daily_by_sym.get(eod_sym)
        if not daily or sym not in by_sym:
            continue
        saved = sorted(by_sym[sym], key=lambda r: r['date'])
        last = saved[-1]
        fresh = month_ends(daily)
        anchor = fresh.get(last['date'][:7])
        if not anchor:
            log(f'  {sym}: last saved month {last["date"][:7]} is older than the daily data; skipped (run at least yearly)')
            continue
        ratio = float(last['adj_close']) / anchor[1]
        if abs(ratio - 1) > 0.001:
            log(f'  {sym}: rescaling new points by {ratio:.5f} (dividend adjustment since last save)')
        for mo in sorted(k for k in fresh if last['date'][:7] < k < this_month):
            d, v = fresh[mo]
            rows.append({'symbol': sym, 'date': d, 'adj_close': fmt_price(v * ratio)})
            added += 1
    order = {s: i for i, s in enumerate(dict.fromkeys(r['symbol'] for r in rows))}
    rows.sort(key=lambda r: (order[r['symbol']], r['date']))
    return fields, rows, added


def refresh_prices(key, today, dry):
    start = (today - dt.timedelta(days=400)).isoformat()
    daily_by_sym, missing = {}, []
    for sym in SYMBOLS:
        try:
            daily_by_sym[sym] = eodhd_daily(sym, key, start)
            log(f'  {sym}: {len(daily_by_sym[sym])} daily closes')
        except Exception as e:
            missing.append(sym)
            log(f'  {sym}: FAILED ({e})')
        time.sleep(0.3)
    changed = []
    if daily_by_sym:
        one_year = (today - dt.timedelta(days=372)).isoformat()
        out = [{'symbol': s, 'date': d, 'adj_close': fmt_price(v)}
               for s in SYMBOLS for d, v in daily_by_sym.get(s, []) if d >= one_year]
        if not dry:
            write_csv(WL / 'daily.csv', ['symbol', 'date', 'adj_close'], out)
        changed.append(('watchlist', 'daily'))
        log(f'daily.csv: {len(out)} rows')
    for page, path, ds in (('watchlist', WL / 'snap.csv', 'snap'), ('fundamentals', FR / 'prices.csv', 'prices')):
        fields, rows, added = extend_month_end(path, daily_by_sym, today)
        log(f'{path.relative_to(ROOT)}: {added} new month-end rows')
        if added:
            if not dry:
                write_csv(path, fields, rows)
            changed.append((page, ds))
    if missing:
        log('Not refreshed: ' + ', '.join(missing))
    return changed


# ---------------------------------------------------------------- CPI

def cpi_canada():
    txt = get('https://www.bankofcanada.ca/valet/observations/V41690973/json', {'start_date': '2016-01-01'})
    obs = json.loads(txt).get('observations', [])
    return {o['d'][:7]: o['V41690973']['v'] for o in obs if o.get('V41690973', {}).get('v')}


def cpi_us(key):
    txt = get('https://www.alphavantage.co/query', {'function': 'CPI', 'interval': 'monthly', 'apikey': key})
    data = json.loads(txt).get('data')
    if not isinstance(data, list):
        raise RuntimeError('Alpha Vantage returned no CPI data (rate limit or bad key?)')
    return {r['date'][:7]: r['value'] for r in data if r.get('value') not in (None, '', '.')}


def refresh_cpi(av_key, dry):
    path = WL / 'cpi.csv'
    fields, rows = read_csv(path)
    have = {(r['country'], r['month']) for r in rows}
    added = 0
    sources = [('CA', cpi_canada)]
    if av_key:
        sources.append(('US', lambda: cpi_us(av_key)))
    else:
        log('cpi: ALPHAVANTAGE_API_KEY not set, US CPI skipped')
    for country, fn in sources:
        try:
            series = fn()
        except Exception as e:
            log(f'cpi {country}: FAILED ({e})')
            continue
        last = max(r['month'] for r in rows if r['country'] == country)
        for mo in sorted(series):
            if mo > last and (country, mo) not in have:
                rows.append({'country': country, 'month': mo, 'cpi': series[mo], 'estimated': 'false'})
                added += 1
    rows.sort(key=lambda r: (r['country'], r['month']))
    log(f'cpi.csv: {added} new rows')
    if added and not dry:
        write_csv(path, fields, rows)
    return [('watchlist', 'cpi')] if added else []


# ---------------------------------------------------------------- main

def stamp(changed, now, dry):
    for page in {p for p, _ in changed}:
        path = ROOT / page / 'data' / 'datasets.json'
        m = json.loads(path.read_text())
        for p, ds in changed:
            if p == page and ds in m['datasets']:
                m['datasets'][ds]['updated'] = now
        if not dry:
            path.write_text(json.dumps(m, indent=2) + '\n')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--dry-run', action='store_true', help='fetch and report, write nothing')
    ap.add_argument('--skip-prices', action='store_true')
    ap.add_argument('--skip-cpi', action='store_true')
    a = ap.parse_args()
    today = dt.date.today()
    now = dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    eod = os.environ.get('EODHD_API_KEY', '').strip()
    av = os.environ.get('ALPHAVANTAGE_API_KEY', '').strip()
    changed = []
    if not a.skip_prices:
        if eod:
            log('Prices (EODHD):')
            changed += refresh_prices(eod, today, a.dry_run)
        else:
            log('prices: EODHD_API_KEY not set, skipped')
    if not a.skip_cpi:
        changed += refresh_cpi(av, a.dry_run)
    stamp(changed, now, a.dry_run)
    log('Changed: ' + (', '.join(f'{p}/{d}' for p, d in changed) or 'nothing') + (' (dry run)' if a.dry_run else ''))


if __name__ == '__main__':
    main()
