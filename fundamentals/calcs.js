window.frCos = [
  { id: 'googl', name: 'Alphabet', tk: 'GOOGL', sym: 'GOOGL' },
  { id: 'amzn', name: 'Amazon', tk: 'AMZN', sym: 'AMZN' },
  { id: 'nvda', name: 'NVIDIA', tk: 'NVDA', sym: 'NVDA' },
  { id: 'tsm', name: 'TSMC', tk: 'TSM', sym: 'TSM' },
  { id: 'now', name: 'ServiceNow', tk: 'NOW', sym: 'NOW' },
  { id: 'bte', name: 'Baytex Energy', tk: 'BTE', sym: 'BTE.TRT' },
  { id: 'wcp', name: 'Whitecap Resources', tk: 'WCP', sym: 'WCP.TRT' },
];
window.frHold = [
  { id: 'googl', name: 'Alphabet', tk: 'GOOGL', sym: 'GOOGL', usd: true, grp: 'Tech stocks' },
  { id: 'amzn', name: 'Amazon', tk: 'AMZN', sym: 'AMZN', usd: true, grp: 'Tech stocks' },
  { id: 'nvda', name: 'NVIDIA', tk: 'NVDA', sym: 'NVDA', usd: true, grp: 'Tech stocks' },
  { id: 'tsm', name: 'TSMC', tk: 'TSM', sym: 'TSM', usd: true, grp: 'Tech stocks' },
  { id: 'now', name: 'ServiceNow', tk: 'NOW', sym: 'NOW', usd: true, grp: 'Tech stocks' },
  { id: 'bte', name: 'Baytex Energy', tk: 'BTE', sym: 'BTE.TRT', usd: false, grp: 'Oil producers' },
  { id: 'wcp', name: 'Whitecap Resources', tk: 'WCP', sym: 'WCP.TRT', usd: false, grp: 'Oil producers' },
  { id: 'phys', name: 'Sprott Physical Gold', tk: 'PHYS', sym: 'PHYS.TRT', usd: false, grp: 'Gold' },
  { id: 'btc', name: 'Bitcoin', tk: 'BTC', sym: 'BTC', usd: true, grp: 'Crypto' },
  { id: 'eth', name: 'Ethereum', tk: 'ETH', sym: 'ETH', usd: true, grp: 'Crypto' },
  { id: 'xeqt', name: 'XEQT', tk: 'XEQT', sym: 'XEQT.TRT', usd: false, grp: 'XEQT (core)' },
];
window.frNum = (v) => { if (v === '' || v == null) return null; const n = Number(v); return isFinite(n) ? n : null; };

dash.calc('co_quarters', {
  title: 'Quarterly business trends',
  description: 'For each company and quarter: revenue growth on the same quarter a year earlier, and trailing-12-month (last four quarters) revenue, revenue growth, operating margin, net income, free cash flow (operating cash flow minus capital spending), free cash flow after stock-based pay, capital spending as a share of revenue, and revenue per share.',
  inputs: ['quarters'],
  fn: (quarters) => {
    const out = [];
    frCos.forEach(({ id }) => {
      const q = (quarters || []).filter((r) => r.id === id).map((r) => ({
        end: String(r.end).slice(0, 10), ccy: String(r.ccy), rev: frNum(r.revenue), op: frNum(r.op_income), net: frNum(r.net_income),
        ocf: frNum(r.ocf), capex: frNum(r.capex), sbc: frNum(r.sbc), shares: frNum(r.shares),
      })).sort((a, b) => (a.end < b.end ? -1 : a.end > b.end ? 1 : 0));
      const sum = (i, f) => { let s = 0; for (let k = i - 3; k <= i; k++) { if (q[k][f] == null) return null; s += q[k][f]; } return s; };
      q.forEach((x, i) => {
        const row = { key: id + '|' + x.end, id, end: x.end, ccy: x.ccy, revenue: x.rev, yoy: null, ttm_rev: null, ttm_growth: null, ttm_op_margin: null, ttm_net: null, ttm_fcf: null, ttm_fcf_sbc: null, ttm_capex_pct: null, shares: x.shares, sps: null };
        if (i >= 4 && x.rev != null && q[i - 4].rev) row.yoy = Math.round((x.rev / q[i - 4].rev - 1) * 1000) / 10;
        if (i >= 3) {
          const rev = sum(i, 'rev'), op = sum(i, 'op'), net = sum(i, 'net'), ocf = sum(i, 'ocf'), capex = sum(i, 'capex'), sbc = sum(i, 'sbc');
          row.ttm_rev = rev;
          row.ttm_net = net;
          if (rev) row.ttm_op_margin = op == null ? null : Math.round((op / rev) * 1000) / 10;
          if (ocf != null && capex != null) row.ttm_fcf = ocf - capex;
          if (row.ttm_fcf != null && sbc != null) row.ttm_fcf_sbc = row.ttm_fcf - sbc;
          if (rev && capex != null) row.ttm_capex_pct = Math.round((capex / rev) * 1000) / 10;
          if (rev && x.shares) row.sps = rev / x.shares;
          if (i >= 7) { const prev = sum(i - 4, 'rev'); if (rev && prev) row.ttm_growth = Math.round((rev / prev - 1) * 1000) / 10; }
        }
        out.push(row);
      });
    });
    return out;
  },
});

dash.calc('co_valuation', {
  title: 'Price-to-sales by month',
  description: 'Each month-end: share price (US$, split-adjusted), revenue per share over the last 12 months using only quarters that ended at least 28 days earlier (roughly when results are out), and price-to-sales (price divided by revenue per share). TSMC is left out until its US$-to-NT$ exchange rates are added.',
  inputs: ['co_quarters', 'prices'],
  fn: (cq, prices) => {
    const out = [];
    frCos.filter((c) => c.id !== 'tsm').forEach(({ id, sym }) => {
      const q = (cq || []).filter((r) => r.id === id && r.sps != null).sort((a, b) => (a.end < b.end ? -1 : 1));
      const px = (prices || []).filter((r) => r.symbol === sym).map((r) => ({ date: String(r.date).slice(0, 10), p: frNum(r.adj_close) })).filter((r) => r.p > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
      px.forEach(({ date, p }) => {
        const cut = new Date(Date.parse(date) - 28 * 864e5).toISOString().slice(0, 10);
        let qq = null;
        for (const r of q) { if (r.end <= cut) qq = r; else break; }
        if (!qq) return;
        out.push({ key: id + '|' + date, id, date, price: p, sps: qq.sps, ttm_rev: qq.ttm_rev, ttm_growth: qq.ttm_growth, ttm_op_margin: qq.ttm_op_margin, ps: Math.round((p / qq.sps) * 100) / 100, q_end: qq.end });
      });
    });
    return out;
  },
});

dash.calc('co_check', {
  title: 'Overreaction check by company',
  description: 'One row per company: price against its 5-year high; 1-year and 5-year price change split into the change in revenue per share and the change in price-to-sales (price change = (1 + sales-per-share change) × (1 + price-to-sales change) − 1); revenue growth and its trend (latest two quarters against the four before, a change of more than 3 points counts as speeding up or slowing); operating margin now and a year earlier; free cash flow after stock-based pay against net income; price-to-sales against its own last 61 month-ends (percentile and median); and the saved Motley Fool sentiment.',
  inputs: ['co_quarters', 'co_valuation', 'sentiment'],
  fn: (cq, val, sentiment) => frCos.map(({ id, name }) => {
    const r = { id, fund: name };
    const q = (cq || []).filter((x) => x.id === id).sort((a, b) => (a.end < b.end ? -1 : 1));
    const L = q[q.length - 1];
    r.ccy = L ? L.ccy : null;
    r.q_end = L ? L.end : null;
    if (L) {
      const yoys = q.map((x) => x.yoy).filter((v) => v != null);
      const n = yoys.length;
      r.yoy_latest = n ? yoys[n - 1] : null;
      r.yoy_recent = n >= 2 ? Math.round(((yoys[n - 1] + yoys[n - 2]) / 2) * 10) / 10 : null;
      r.yoy_before = n >= 6 ? Math.round(((yoys[n - 3] + yoys[n - 4] + yoys[n - 5] + yoys[n - 6]) / 4) * 10) / 10 : null;
      const d = r.yoy_recent != null && r.yoy_before != null ? r.yoy_recent - r.yoy_before : null;
      r.growth_trend = d == null ? null : d > 3 ? 'speeding up' : d < -3 ? 'slowing' : 'holding steady';
      r.ttm_rev = L.ttm_rev;
      r.ttm_growth = L.ttm_growth;
      const g2 = q.length >= 9 ? q[q.length - 9].ttm_growth : null;
      r.ttm_growth_2y_ago = g2;
      r.opm_now = L.ttm_op_margin;
      r.opm_year_ago = q.length >= 5 ? q[q.length - 5].ttm_op_margin : null;
      r.opm_change = r.opm_now != null && r.opm_year_ago != null ? Math.round((r.opm_now - r.opm_year_ago) * 10) / 10 : null;
      r.opm_trend = r.opm_change == null ? null : r.opm_change > 1.5 ? 'improving' : r.opm_change < -1.5 ? 'falling' : 'about flat';
      let lowSince = null;
      const hist = q.filter((x) => x.ttm_op_margin != null);
      let gap = 0;
      for (let k = hist.length - 2; k >= 0; k--) { if (hist[k].ttm_op_margin <= r.opm_now) { lowSince = hist[k].end; gap = hist.length - 1 - k; break; } }
      r.opm_lowest_since = lowSince && gap >= 4 ? lowSince : null;
      r.opm_lowest_in_data = hist.length > 4 && lowSince == null && hist.slice(0, -1).every((x) => x.ttm_op_margin > r.opm_now);
      r.opm_data_start = hist.length ? hist[0].end : null;
      r.fcf_sbc = L.ttm_fcf_sbc;
      r.fcf = L.ttm_fcf;
      r.net = L.ttm_net;
      r.capex_pct = L.ttm_capex_pct;
      r.capex_pct_2y_ago = q.length >= 9 ? q[q.length - 9].ttm_capex_pct : null;
      r.cash_vs_profit = L.ttm_fcf_sbc != null && L.ttm_net > 0 ? Math.round((L.ttm_fcf_sbc / L.ttm_net) * 100) / 100 : null;
      const b = (v) => (v == null ? null : Math.round(v / 1e8) / 10);
      r.fcf_sbc_b = b(L.ttm_fcf_sbc);
      r.fcf_b = b(L.ttm_fcf);
      r.net_b = b(L.ttm_net);
      r.ttm_rev_b = b(L.ttm_rev);
      const opInc = L.ttm_rev != null && L.ttm_op_margin != null ? (L.ttm_rev * L.ttm_op_margin) / 100 : null;
      r.op_income_b = b(opInc);
      r.net_above_op = opInc != null && L.ttm_net != null && L.ttm_net > opInc * 1.1;
    }
    const v = (val || []).filter((x) => x.id === id).sort((a, b) => (a.date < b.date ? -1 : 1));
    r.has_valuation = v.length > 0;
    if (v.length) {
      const E = v[v.length - 1];
      const win = v.slice(-61);
      r.price_date = E.date;
      r.price = E.price;
      const hi = win.reduce((a, x) => (x.price > a.price ? x : a), win[0]);
      r.high_5y = hi.price;
      r.high_5y_date = hi.date;
      r.below_high = Math.round((E.price / hi.price - 1) * 1000) / 10;
      const at = (months) => (v.length > months ? v[v.length - 1 - months] : null);
      [['1y', 12], ['5y', 60]].forEach(([k, m]) => {
        const S = at(m);
        if (!S) return;
        r['start_' + k] = S.date;
        r['price_chg_' + k] = Math.round((E.price / S.price - 1) * 1000) / 10;
        r['sps_chg_' + k] = Math.round((E.sps / S.sps - 1) * 1000) / 10;
        r['ps_chg_' + k] = Math.round((E.ps / S.ps - 1) * 1000) / 10;
        r['ps_then_' + k] = S.ps;
        r['opm_then_' + k] = S.ttm_op_margin;
        const lp = Math.log(E.price / S.price), ls = Math.log(E.sps / S.sps);
        r['biz_share_' + k] = lp < 0 && ls < 0 ? Math.round((ls / lp) * 100) : null;
      });
      const ps = win.map((x) => x.ps).sort((a, b) => a - b);
      r.ps_now = E.ps;
      r.ps_median = ps.length % 2 ? ps[(ps.length - 1) / 2] : Math.round(((ps[ps.length / 2 - 1] + ps[ps.length / 2]) / 2) * 100) / 100;
      r.ps_low = ps[0];
      r.ps_high = ps[ps.length - 1];
      r.ps_months = ps.length;
      r.ps_pct_below = Math.round((ps.filter((x) => x < E.ps).length / ps.length) * 100);
      r.ps_vs_median = Math.round((E.ps / r.ps_median - 1) * 1000) / 10;
      const p = r.ps_pct_below;
      r.val_label = p < 20 ? 'cheaper than in most of the last 5 years' : p < 40 ? 'on the cheap side of its 5-year range' : p <= 60 ? 'around the middle of its 5-year range' : p <= 80 ? 'on the expensive side of its 5-year range' : 'more expensive than in most of the last 5 years';
      const gs = win.map((x) => x.ttm_growth).filter((x) => x != null);
      r.growth_avg_5y = gs.length ? Math.round((gs.reduce((a, b) => a + b, 0) / gs.length) * 10) / 10 : null;
    }
    const s = (sentiment || []).find((x) => x.id === id);
    r.fool_lean = s ? s.lean : null;
    r.fool_shift = s ? s.shift : null;
    r.fool_as_of = s ? s.as_of : null;
    return r;
  }),
});

const frMonthly = (prices) => {
  const by = {};
  (prices || []).forEach((r) => { const v = frNum(r.adj_close); if (!r.symbol || !r.date || !(v > 0)) return; (by[String(r.symbol)] = by[String(r.symbol)] || {})[String(r.date).slice(0, 7)] = { date: String(r.date).slice(0, 10), v }; });
  const fx = by.USDCAD || {};
  const series = {};
  frHold.forEach((h) => {
    const m = by[h.sym] || {};
    series[h.id] = Object.keys(m).sort().map((ym) => ({ ym, date: m[ym].date, v: h.usd ? (fx[ym] ? m[ym].v * fx[ym].v : null) : m[ym].v })).filter((x) => x.v != null);
  });
  return series;
};

dash.calc('risk', {
  title: 'Risk by holding',
  description: 'From month-end prices in CAD, dividends reinvested. Current fall from the highest month-end close so far; deepest fall; earlier falls at least as deep as today\'s (a fall runs from a high until the price gets back above it) and how many months they took to get back; volatility (yearly swing, from the last 60 monthly returns) against XEQT\'s; and beta and correlation to XEQT over the same 60 months.',
  inputs: ['prices'],
  fn: (prices) => {
    const S = frMonthly(prices);
    const rets = (s) => { const o = {}; for (let i = 1; i < s.length; i++) o[s[i].ym] = s[i].v / s[i - 1].v - 1; return o; };
    const X = S.xeqt || [];
    const endYm = Object.values(S).filter((s) => s.length).map((s) => s[s.length - 1].ym).sort()[0];
    const months = [];
    if (endYm) { const [y, m] = endYm.split('-').map(Number); for (let k = 59; k >= 0; k--) { const t = y * 12 + (m - 1) - k; months.push(Math.floor(t / 12) + '-' + String((t % 12) + 1).padStart(2, '0')); } }
    const xr = rets(X);
    const sd = (a) => { const mu = a.reduce((p, c) => p + c, 0) / a.length; return Math.sqrt(a.reduce((p, c) => p + (c - mu) * (c - mu), 0) / (a.length - 1)); };
    const xVals = months.map((ym) => xr[ym]).filter((v) => v != null);
    const xVol = xVals.length > 12 ? sd(xVals) * Math.sqrt(12) : null;
    return frHold.map((h) => {
      const s = (S[h.id] || []).filter((x) => x.ym <= endYm);
      const row = { id: h.id, fund: h.name, grp: h.grp, data_start: s.length ? s[0].date : null, as_of: s.length ? s[s.length - 1].date : null };
      if (s.length < 13) return row;
      let peak = s[0].v, peakDate = s[0].date, start = null, trough = 0, troughDate = null;
      const episodes = [];
      s.forEach((x, i) => {
        if (x.v >= peak) {
          if (start != null) episodes.push({ peak_date: peakDate, depth: trough, trough_date: troughDate, months: i - start, recovered: true });
          peak = x.v; peakDate = x.date; start = null; trough = 0; troughDate = null;
        } else {
          if (start == null) start = i - 1;
          const d = x.v / peak - 1;
          if (d < trough) { trough = d; troughDate = x.date; }
        }
      });
      const cur = s[s.length - 1].v / peak - 1;
      row.current_drop = Math.round(cur * 1000) / 10;
      row.current_peak_date = peakDate;
      row.current_months_down = start == null ? 0 : s.length - 1 - start;
      const all = episodes.concat(start != null ? [{ depth: trough, trough_date: troughDate, peak_date: peakDate, recovered: false }] : []);
      const worst = all.reduce((a, e) => (a == null || e.depth < a.depth ? e : a), null);
      row.deepest_drop = worst ? Math.round(worst.depth * 1000) / 10 : 0;
      row.deepest_date = worst ? worst.trough_date : null;
      row.deepest_recovered = worst ? worst.recovered : null;
      const asDeep = episodes.filter((e) => cur < -0.05 && e.depth <= cur);
      row.prior_as_deep = asDeep.length;
      row.prior_recovery_months = asDeep.length ? asDeep.map((e) => e.months).join(', ') : null;
      row.prior_recovery_median = asDeep.length ? asDeep.map((e) => e.months).sort((a, b) => a - b)[Math.floor((asDeep.length - 1) / 2)] : null;
      const r = rets(s);
      const pairs = months.filter((ym) => r[ym] != null && xr[ym] != null).map((ym) => [r[ym], xr[ym]]);
      const own = months.map((ym) => r[ym]).filter((v) => v != null);
      if (own.length > 12) row.vol = Math.round(sd(own) * Math.sqrt(12) * 1000) / 10;
      if (xVol && row.vol != null) row.vol_vs_xeqt = Math.round((row.vol / (xVol * 100)) * 10) / 10;
      if (pairs.length > 12 && h.id !== 'xeqt') {
        const ma = pairs.reduce((p, c) => p + c[0], 0) / pairs.length, mb = pairs.reduce((p, c) => p + c[1], 0) / pairs.length;
        let cov = 0, va = 0, vb = 0;
        pairs.forEach(([a, b]) => { cov += (a - ma) * (b - mb); va += (a - ma) ** 2; vb += (b - mb) ** 2; });
        row.beta = Math.round((cov / vb) * 100) / 100;
        row.corr = Math.round((cov / Math.sqrt(va * vb)) * 100) / 100;
      }
      row.vol_label = row.vol_vs_xeqt == null ? null : h.id === 'xeqt' ? 'the reference point' : row.vol_vs_xeqt < 1.5 ? 'about as bumpy as XEQT' : row.vol_vs_xeqt < 2.5 ? 'noticeably bumpier than XEQT' : row.vol_vs_xeqt < 4 ? 'typical single-stock swings' : 'crypto-like swings';
      return row;
    });
  },
});

dash.calc('risk_share', {
  title: 'Share of portfolio swings by holding',
  description: 'Uses the target weights entered on the page (anything not entered counts as cash, which doesn\'t move) and how the holdings moved together over the last 60 months (monthly returns in CAD). Each holding\'s share of the portfolio\'s ups and downs is its weight times its covariance with the whole portfolio, divided by the portfolio\'s variance. Shares can be negative for a holding that tends to move against the rest.',
  inputs: ['prices'],
  fn: (prices) => {
    const w0 = dash.params().w;
    const w = {};
    frHold.forEach((h) => { const v = w0 && typeof w0 === 'object' ? Number(w0[h.id]) : 0; w[h.id] = isFinite(v) && v > 0 ? v / 100 : 0; });
    const total = Object.values(w).reduce((a, b) => a + b, 0);
    if (!total) return [];
    const S = frMonthly(prices);
    const endYm = Object.values(S).filter((s) => s.length).map((s) => s[s.length - 1].ym).sort()[0];
    const [y, m] = endYm.split('-').map(Number);
    const months = [];
    for (let k = 59; k >= 0; k--) { const t = y * 12 + (m - 1) - k; months.push(Math.floor(t / 12) + '-' + String((t % 12) + 1).padStart(2, '0')); }
    const R = {};
    frHold.forEach((h) => { const s = S[h.id] || []; const o = {}; for (let i = 1; i < s.length; i++) o[s[i].ym] = s[i].v / s[i - 1].v - 1; R[h.id] = o; });
    const ids = frHold.map((h) => h.id).filter((id) => w[id] > 0);
    const usable = months.filter((ym) => ids.every((id) => R[id][ym] != null));
    if (usable.length < 24) return frHold.map((h) => ({ id: h.id, fund: h.name, grp: h.grp, weight: Math.round(w[h.id] * 1000) / 10, share: null, months: usable.length }));
    const mean = {};
    ids.forEach((id) => { mean[id] = usable.reduce((a, ym) => a + R[id][ym], 0) / usable.length; });
    const cov = (a, b) => usable.reduce((s, ym) => s + (R[a][ym] - mean[a]) * (R[b][ym] - mean[b]), 0) / (usable.length - 1);
    const mc = {};
    ids.forEach((a) => { mc[a] = ids.reduce((s, b) => s + w[b] * cov(a, b), 0); });
    const pv = ids.reduce((s, a) => s + w[a] * mc[a], 0);
    return frHold.map((h) => ({
      id: h.id, fund: h.name, grp: h.grp,
      weight: Math.round(w[h.id] * 1000) / 10,
      share: w[h.id] > 0 ? Math.round(((w[h.id] * mc[h.id]) / pv) * 1000) / 10 : 0,
      port_vol: Math.round(Math.sqrt(pv * 12) * 1000) / 10,
      cash: Math.round(Math.max(0, 1 - total) * 1000) / 10,
      months: usable.length,
      from_month: usable[0], to_month: usable[usable.length - 1],
    }));
  },
});

dash.calc('risk_groups', {
  title: 'Share of portfolio swings by group',
  description: 'Adds up the target weights and shares of the portfolio\'s ups and downs by group (tech stocks, oil producers, gold, crypto, XEQT), and compares the two: a share of the swings more than 1.5 times the share of the money is "much more than its weight", 1.15 to 1.5 times "more than", 0.87 to 1.15 "roughly in line", 0.67 to 0.87 "less than", and below 0.67 "much less".',
  inputs: ['risk_share'],
  fn: (rows) => {
    const g = {};
    (rows || []).forEach((r) => { if (!r.weight || r.share == null) return; const x = (g[r.grp] = g[r.grp] || { grp: r.grp, weight: 0, share: 0 }); x.weight += r.weight; x.share += r.share; });
    return Object.values(g).map((x) => {
      const ratio = x.share / x.weight;
      return { grp: x.grp, weight: Math.round(x.weight * 10) / 10, share: Math.round(x.share * 10) / 10, ratio: Math.round(ratio * 100) / 100, how: ratio > 1.5 ? 'much more than its weight' : ratio > 1.15 ? 'more than its weight' : ratio < 0.67 ? 'much less than its weight' : ratio < 0.87 ? 'less than its weight' : 'roughly in line with its weight' };
    }).sort((a, b) => b.share - a.share);
  },
});
