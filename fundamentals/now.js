// Whole-company assessments for every stock: calcs and drawing. ServiceNow keeps its own datasets (now_*); the others use co_*.
// Own helpers (draw.js consts are not visible here).
const nwN = (v) => window.frNum(v);
const nwCo = () => window.frPick();

// ---------------------------------------------------------------- per-company page settings
const NW_PCT = { pre: '', suf: '%' };
const NW_CFG = {
  now: {
    cur: 'US$',
    trendSub: 'Are the fundamentals still strong, and which way are they moving? Contracted revenue for the next 12 months (cRPO) leads reported revenue, so it shows slowing first.',
    charts: [
      { title: 'Contracted revenue growth vs a year earlier', fmt: NW_PCT, min: 14, series: [{ k: 'crpo_growth_cc', g: 'guide_crpo_cc', name: 'Reported', c: 0 }, { k: 'crpo_org_est', g: 'guide_crpo_org_est', name: 'Without acquisitions (estimate)', c: 1, dash: true }], guide: 'Q4 guidance', label: 'Line chart of contracted next-12-month revenue growth, reported and without acquisitions, with the Q4 guide' },
      { title: 'Margins and stock pay, % of revenue, by quarter', fmt: NW_PCT, min: 0, only: ['gaap_om', 'guide_om'], series: [{ k: 'nongaap_om', g: 'guide_om', name: 'Adjusted operating margin', c: 0 }, { k: 'gaap_om', name: 'GAAP operating margin', c: 1 }, { k: 'sbc_pct', name: 'Stock pay, % of revenue', c: 3 }], label: 'Line chart of adjusted and GAAP operating margin and stock pay as a share of revenue, by quarter' },
    ],
    histSub: 'Company value ÷ a year of spare cash after stock pay. Lower is cheaper. Band: normal range; dashed line: median.',
    histLabel: 'Price ÷ spare cash after stock pay',
    retSub: 'Four ways the next 10 years could go, from weak to management\'s plan. Earning power: spare cash after stock pay. Hover a bar for the path.',
    peersTitle: 'ServiceNow vs Salesforce and Workday',
    peersSub: 'Latest quarter. The last column divides price-to-sales by growth: lower means less paid per point of growth. Peer multiples from stockanalysis.com, Nov 23–24, 2026.',
    peerCols: [{ k: 'sub_growth', l: 'Subscription growth', f: 'pct' }, { k: 'op_margin', l: 'GAAP operating margin', f: 'margin' }, { k: 'ev_sales', l: 'EV/sales', f: 'x1' }, { k: 'ev_sales_per_growth', l: 'Per point of growth', f: 'x2', b: true }],
    ins: 'US Form 4 filings (via openinsider.com), open-market buys and sales, Dec 2025 to Nov 2026.',
  },
  googl: {
    cur: 'US$',
    trendSub: 'Which parts are growing, and is Cloud making money? Growth is each quarter against the same quarter a year earlier.',
    charts: [
      { title: 'Revenue growth by business vs a year earlier', fmt: NW_PCT, min: 0, series: [{ k: 'search_g', name: 'Search', c: 0 }, { k: 'yt_g', name: 'YouTube ads', c: 1 }, { k: 'cloud_g', name: 'Cloud', c: 2 }], label: 'Line chart of quarterly revenue growth for Search, YouTube ads and Cloud' },
      { title: 'Margins and AI spending, % of revenue, by quarter', fmt: NW_PCT, min: 0, series: [{ k: 'opm', name: 'Company operating margin', c: 0 }, { k: 'cloud_om', name: 'Cloud operating margin', c: 2 }, { k: 'capex_pct', name: 'Capital spending, % of revenue', c: 3, dash: true }], label: 'Line chart of company and Cloud operating margin and capital spending as a share of revenue' },
    ],
    histSub: 'Company value ÷ the last 12 months of operating profit, at each month-end. Lower is cheaper. Band: normal range; dashed line: median.',
    histLabel: 'Company value ÷ operating profit',
    retSub: 'Four ways the next 10 years could go. Earning power: operating profit after a 21% tax. Hover a bar for the path.',
    peersTitle: 'Alphabet vs Microsoft and Meta',
    peersSub: 'Company value (EV) ÷ last-12-months sales and operating profit, and price ÷ next year\'s expected earnings. All from stockanalysis.com, Nov 24, 2026.',
    peerCols: [{ k: 'op_margin', l: 'Operating margin', f: 'pcta' }, { k: 'ev_sales', l: 'EV/sales', f: 'x1' }, { k: 'ev_oi', l: 'EV/operating profit', f: 'x1', b: true }, { k: 'fwd_pe', l: 'Forward P/E', f: 'x1' }],
    ins: 'US Form 4 filings (via openinsider.com), open-market sales, Dec 2025 to Nov 2026.',
  },
  amzn: {
    cur: 'US$',
    trendSub: 'Is AWS still carrying the company? Growth excludes currency moves and is each quarter against the same quarter a year earlier.',
    charts: [
      { title: 'Growth by business vs a year earlier', fmt: NW_PCT, min: 0, series: [{ k: 'aws_g', name: 'AWS', c: 0 }, { k: 'ads_g', g: 'guide_ads_g', name: 'Advertising', c: 1 }, { k: 'stores_g', name: 'Online stores', c: 2 }], guide: 'Q4 guidance (high teens)', label: 'Line chart of quarterly growth for AWS, advertising and online stores' },
      { title: 'Operating margin by segment, by quarter', fmt: NW_PCT, min: 0, series: [{ k: 'aws_om', name: 'AWS', c: 0 }, { k: 'na_om', name: 'North America stores', c: 2 }, { k: 'intl_om', name: 'International stores', c: 3 }], label: 'Line chart of operating margin for AWS, North America and International' },
    ],
    histSub: 'Company value ÷ the last 12 months of operating profit, at each month-end. Lower is cheaper. Band: normal range; dashed line: median.',
    histLabel: 'Company value ÷ operating profit',
    retSub: 'Four ways the next 10 years could go. Earning power: operating profit after a 21% tax. Hover a bar for the path.',
    peersTitle: 'Amazon vs Microsoft and Walmart',
    peersSub: 'Company value (EV) ÷ last-12-months sales and operating profit, and price ÷ next year\'s expected earnings. All from stockanalysis.com, Nov 24, 2026.',
    peerCols: [{ k: 'op_margin', l: 'Operating margin', f: 'pcta' }, { k: 'ev_sales', l: 'EV/sales', f: 'x1' }, { k: 'ev_oi', l: 'EV/operating profit', f: 'x1', b: true }, { k: 'fwd_pe', l: 'Forward P/E', f: 'x1' }],
    ins: 'US Form 4 filings (via openinsider.com), open-market sales, Dec 2025 to Nov 2026.',
  },
  nvda: {
    cur: 'US$',
    trendSub: 'How fast is AI demand still growing, and are margins holding? NVIDIA\'s fiscal year ends in late January, so Q3 FY27 is the quarter to Oct 2026.',
    charts: [
      { title: 'Revenue growth vs a year earlier', fmt: NW_PCT, min: 0, series: [{ k: 'dc_g', name: 'Data centre', c: 0 }, { k: 'tot_g', g: 'guide_tot_g', name: 'Total', c: 1, dash: true }], guide: 'Q4 guidance', label: 'Line chart of quarterly revenue growth, data centre and total, with the Q4 guide' },
      { title: 'Margins and stock pay, % of revenue, by quarter', fmt: NW_PCT, min: 0, series: [{ k: 'gm', g: 'guide_gm', name: 'Gross margin', c: 0 }, { k: 'opm', name: 'Operating margin', c: 1 }, { k: 'sbc_pct', name: 'Stock pay, % of revenue', c: 3 }], guide: 'Q4 guidance', label: 'Line chart of gross margin, operating margin and stock pay as a share of revenue' },
    ],
    histSub: 'Company value ÷ the last 12 months of operating profit, at each month-end. Lower is cheaper. Band: normal range; dashed line: median.',
    histLabel: 'Company value ÷ operating profit',
    retSub: 'Four ways the next 10 years could go, year by year for the first few. Earning power: operating profit after a 21% tax. Hover a bar for the path.',
    peersTitle: 'NVIDIA vs AMD and Broadcom',
    peersSub: 'Company value (EV) ÷ last-12-months sales and operating profit, and price ÷ next year\'s expected earnings. All from stockanalysis.com, Nov 24, 2026.',
    peerCols: [{ k: 'op_margin', l: 'Operating margin', f: 'pcta' }, { k: 'ev_sales', l: 'EV/sales', f: 'x1' }, { k: 'ev_oi', l: 'EV/operating profit', f: 'x1', b: true }, { k: 'fwd_pe', l: 'Forward P/E', f: 'x1' }],
    ins: 'US Form 4 filings (via openinsider.com), open-market sales, Dec 2025 to Nov 2026.',
  },
  tsm: {
    cur: 'US$',
    trendSub: 'Is AI demand still lifting growth and margins? Growth is in NT$, each quarter against the same quarter a year earlier.',
    charts: [
      { title: 'Revenue growth and AI share of revenue', fmt: NW_PCT, min: 0, series: [{ k: 'rev_g', name: 'Revenue growth (NT$)', c: 0 }, { k: 'hpc', name: 'High-performance computing, % of revenue', c: 1, dash: true }], label: 'Line chart of quarterly revenue growth and the share of revenue from high-performance computing' },
      { title: 'Margins by quarter', fmt: NW_PCT, min: 40, series: [{ k: 'gm', g: 'guide_gm', name: 'Gross margin', c: 0 }, { k: 'om', g: 'guide_om', name: 'Operating margin', c: 1 }], guide: 'Q4 guidance (midpoint)', label: 'Line chart of gross and operating margin with the Q4 guide' },
    ],
    histSub: 'Company value ÷ the last 12 months of operating profit, in US$ at each month-end. Lower is cheaper. Band: normal range; dashed line: median.',
    histLabel: 'Company value ÷ operating profit',
    retSub: 'Four ways the next 10 years could go, in US$ per ADR. Earning power: operating profit after a 16% tax. Hover a bar for the path.',
    peersTitle: 'TSMC vs GlobalFoundries and UMC',
    peersSub: 'Company value (EV) ÷ last-12-months sales and operating profit, and price ÷ next year\'s expected earnings. All from stockanalysis.com, Nov 24, 2026.',
    peerCols: [{ k: 'op_margin', l: 'Operating margin', f: 'pcta' }, { k: 'ev_sales', l: 'EV/sales', f: 'x1' }, { k: 'ev_oi', l: 'EV/operating profit', f: 'x1', b: true }, { k: 'fwd_pe', l: 'Forward P/E', f: 'x1' }],
    ins: 'TSMC reports insider trades in Taiwan, not to the SEC.',
    insNone: 'No US insider filings: TSMC is a Taiwanese company and does not file Form 4s.',
  },
  bte: {
    cur: 'C$', cash: false,
    trendSub: 'Is production growing, and how fast are buybacks shrinking the share count? Canadian operations only (the US business was sold in Dec 2025).',
    charts: [
      { title: 'Production, thousand barrels of oil equivalent a day', fmt: { pre: '', suf: 'k' }, series: [{ k: 'prod', g: 'guide_prod', name: 'Production', c: 0 }], guide: '2027 guidance (midpoint)', label: 'Line chart of quarterly production with the 2027 guide' },
      { title: 'Shares outstanding, millions', fmt: { pre: '', suf: 'M' }, series: [{ k: 'shares', name: 'Shares outstanding', c: 1 }], label: 'Line chart of shares outstanding by quarter' },
    ],
    noHist: 'No 5-year history: Baytex sold its US business in Dec 2025, so older multiples describe a different company.',
    retSub: 'Four oil-price paths over the next 10 years. Earning power: spare cash (free cash flow), Jan–Sep 2026 scaled to a year. Hover a bar for the path.',
    peersTitle: 'Baytex vs Cenovus and Whitecap',
    peersSub: 'Company value (EV) ÷ sales, operating profit and cash earnings (EBITDA), and price ÷ next year\'s expected earnings. Peers from stockanalysis.com (Cenovus Oct 14, Whitecap Nov 9, 2026); Baytex is Claude\'s estimate.',
    peerCols: [{ k: 'op_margin', l: 'Operating margin', f: 'pcta' }, { k: 'ev_sales', l: 'EV/sales', f: 'x1' }, { k: 'ev_ebitda', l: 'EV/EBITDA', f: 'x1', b: true }, { k: 'fwd_pe', l: 'Forward P/E', f: 'x1' }],
    ins: 'Canadian SEDI filings (via TMX Money and insidertrades.com), open-market trades, Dec 2025 to Nov 2026. Values in C$.',
  },
  wcp: {
    cur: 'C$', cash: false,
    trendSub: 'Is production growing, and how much cash does each share earn? The Veren merger in May 2025 roughly doubled the company.',
    charts: [
      { title: 'Production, thousand barrels of oil equivalent a day', fmt: { pre: '', suf: 'k' }, series: [{ k: 'prod', g: 'guide_prod', name: 'Production', c: 0 }], guide: '2027 guidance (midpoint)', label: 'Line chart of quarterly production with the 2027 guide' },
      { title: 'Cash earned per share each quarter, C$', fmt: { pre: 'C$', suf: '', d: 2 }, min: 0, series: [{ k: 'ff_ps', name: 'Funds flow per share', c: 0 }, { k: 'fff_ps', name: 'After capital spending', c: 1 }], label: 'Line chart of funds flow per share and free funds flow per share by quarter' },
    ],
    noHist: 'No 5-year history: the Veren merger in 2025 doubled Whitecap, so older multiples describe a different company.',
    retSub: 'Four oil-price paths over the next 10 years. Earning power: free funds flow (funds flow minus capital spending), last 12 months. Hover a bar for the path.',
    peersTitle: 'Whitecap vs ARC Resources and Tourmaline',
    peersSub: 'Company value (EV) ÷ sales, operating profit and cash earnings (EBITDA), and price ÷ next year\'s expected earnings. From stockanalysis.com (Whitecap Nov 9, others Nov 24, 2026).',
    peerCols: [{ k: 'op_margin', l: 'Operating margin', f: 'pcta' }, { k: 'ev_sales', l: 'EV/sales', f: 'x1' }, { k: 'ev_ebitda', l: 'EV/EBITDA', f: 'x1', b: true }, { k: 'fwd_pe', l: 'Forward P/E', f: 'x1' }],
    ins: 'Canadian SEDI filings (via TMX Money and insidertrades.com), open-market trades, Dec 2025 to Nov 2026. Values in C$.',
  },
};
const nwCfg = () => NW_CFG[nwCo()] || NW_CFG.now;
const nwName = () => { const c = window.frCos.find((x) => x.id === nwCo()); return c ? c.name : '—'; };

// ---------------------------------------------------------------- model
const nwFade = (m, c, r) => {
  const gt = (m.gt == null ? 3 : m.gt) / 100;
  let rev = m.rev_ttm * (c.mult == null ? 1 : c.mult), pv = 0, cf = 0;
  const m0 = m.ep_b / m.rev_ttm, m10 = c.m10 == null ? m0 : c.m10 / 100;
  const gs = c.gs ? String(c.gs).split(',').map((x) => Number(x) / 100) : null;
  for (let t = 1; t <= 10; t++) { const g = gs ? gs[t - 1] : c.g0 / 100 + ((c.g10 - c.g0) / 100 * (t - 1)) / 9; rev *= 1 + g; cf = rev * (m0 + ((m10 - m0) * t) / 10); pv += cf / (1 + r) ** t; }
  return (pv + (cf * (1 + gt)) / (r - gt) / (1 + r) ** 10 - m.net_debt) / m.shares_m;
};
const nwIRR = (m, c) => {
  let lo = (m.gt == null ? 3 : m.gt) / 100 + 0.001, hi = 0.6;
  if (nwFade(m, c, hi) > m.price || nwFade(m, c, lo) < m.price) return null;
  for (let i = 0; i < 200; i++) { const x = (lo + hi) / 2; if (nwFade(m, c, x) > m.price) lo = x; else hi = x; }
  return (lo + hi) / 2;
};
// ServiceNow's model row uses its own field names; map it to the common shape.
const nwNowModel = (r) => (r ? { ...r, co: 'now', ccy: 'USD', price: r.price_nov27, price_date: '2026-11-27', ev: r.ev_nov27, gt: 3 } : null);
const nwModels = (nowM, coM) => [nwNowModel(Array.isArray(nowM) ? nowM[0] : null), ...(Array.isArray(coM) ? coM : [])].filter(Boolean);
const nwCaseRows = (nowC, coC) => [...(Array.isArray(nowC) ? nowC : []).map((c, i) => ({ ...c, co: 'now', key: c.id, ord: i })), ...(Array.isArray(coC) ? coC : [])];

dash.calc('co_fade', {
  title: 'Yearly return for four growth paths, every company',
  description: 'For each company and path: revenue (or, for the oil producers, spare cash scaled by an oil-price multiplier) grows at g0 in year 1 fading in a straight line to g10 in year 10, or follows a year-by-year path where one is given; the earning-power margin moves in a straight line from today\'s to m10 (unchanged when blank); after year 10 it grows 3% a year forever (0% for the oil producers). Return = the discount rate at which value per share ((present value − net debt) ÷ shares) equals the latest price.',
  inputs: ['now_model', 'now_cases', 'co_model', 'co_cases'],
  fn: (nowM, nowC, coM, coC) => {
    const ms = nwModels(nowM, coM), cs = nwCaseRows(nowC, coC);
    return cs.map((c0) => {
      const m = ms.find((x) => x.co === c0.co); if (!m) return null;
      const c = { g0: nwN(c0.g0), g10: nwN(c0.g10), m10: nwN(c0.m10), mult: nwN(c0.mult), gs: c0.gs || null };
      const irr = nwIRR(m, c);
      return { id: c0.co + '|' + c0.id, co: c0.co, key: c0.key, case: c0.case, desc: c0.desc, ord: nwN(c0.ord), irr: irr == null ? null : irr * 100, price: m.price, basis: m.price_date };
    }).filter(Boolean);
  },
});
dash.calc('co_hist_stats', {
  title: 'Valuation against its own 5 years, every company',
  description: 'For each company with a usable history: median, middle half (25th–75th percentile) and low of its valuation multiple over the last 61 month-ends (ServiceNow: company value ÷ spare cash after stock pay; others: company value ÷ last-12-months operating profit), and where the latest value ranks (share of month-ends lower).',
  inputs: ['now_hist', 'now_model', 'co_hist', 'co_model'],
  fn: (nh, nowM, ch, coM) => {
    const q = (s, p) => { const pos = (s.length - 1) * p, lo = Math.floor(pos), hi = Math.min(lo + 1, s.length - 1); return s[lo] + (s[hi] - s[lo]) * (pos - lo); };
    const out = [];
    const one = (co, rows, cur, curDate) => {
      if (!rows.length || cur == null) return;
      const v = rows.map((x) => x.v), s = [...v].sort((a, b) => a - b), low = rows.reduce((a, b) => (b.v < a.v ? b : a));
      out.push({ id: co, months: v.length, median: q(s, 0.5), q25: q(s, 0.25), q75: q(s, 0.75), low: low.v, low_date: low.d, cur, cur_date: curDate, cur_pct: (100 * v.filter((a) => a < cur).length) / v.length });
    };
    const nm = nwNowModel(Array.isArray(nowM) ? nowM[0] : null);
    if (Array.isArray(nh) && nm) one('now', nh.map((r) => ({ d: r.month_end, v: nwN(r.ev_oe) })).filter((x) => x.v != null), nm.ev / nm.ep_b, nm.price_date);
    (Array.isArray(coM) ? coM : []).forEach((m) => {
      const rows = (Array.isArray(ch) ? ch : []).filter((r) => r.co === m.co).sort((a, b) => (a.month_end < b.month_end ? -1 : 1));
      const cur = rows.find((r) => r.cur === true || r.cur === 'true');
      one(m.co, rows.filter((r) => r !== cur).slice(-61).map((r) => ({ d: r.month_end, v: nwN(r.v) })).filter((x) => x.v != null), cur ? nwN(cur.v) : null, cur ? cur.month_end : null);
    });
    return out;
  },
});
dash.calc('insider_summary', {
  title: 'Insider trades, last 12 months, by company',
  description: 'For each company: number and total value of open-market buys and sales by officers, directors and large holders in the saved insider file, and the date range covered. Values in the company\'s trading currency (US$ or C$).',
  inputs: ['insiders'],
  fn: (rows) => {
    const by = {};
    (Array.isArray(rows) ? rows : []).forEach((r) => {
      const k = r.co; const b = by[k] || (by[k] = { id: k, ccy: r.ccy, buys: 0, buy_value: 0, sells: 0, sell_value: 0, first: r.date, last: r.date, people_buying: new Set() });
      const v = nwN(r.value) || 0;
      if (r.side === 'Buy') { b.buys += 1; b.buy_value += v; b.people_buying.add(r.insider); } else { b.sells += 1; b.sell_value += v; }
      if (r.date < b.first) b.first = r.date; if (r.date > b.last) b.last = r.date;
    });
    return Object.values(by).map((b) => ({ ...b, people_buying: b.people_buying.size, net_value: b.buy_value - b.sell_value }));
  },
});

// ---------------------------------------------------------------- helpers
const nwF = (v, d = 1) => (v == null || !isFinite(v) ? 'N/A' : v.toFixed(d));
const nwPct = (v, d = 0) => (v == null || !isFinite(v) ? 'N/A' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d) + '%');
const nwC = (i) => dash.colors[i % dash.colors.length];
const nwRows = (id) => { const d = dash.data(id); return d.status === 'ok' && Array.isArray(d.data) ? d.data : []; };
const nwIsNow = () => nwCo() === 'now';
const nwM = () => (nwIsNow() ? nwNowModel(nwRows('now_model')[0]) : nwRows('co_model').find((r) => r.co === nwCo()) || null);
const nwASrc = () => (nwIsNow() ? 'now_assessment' : 'co_assess');
const nwA = (sec) => (nwIsNow() ? nwRows('now_assessment') : nwRows('co_assess').filter((r) => r.co === nwCo())).filter((r) => r.section === sec).sort((a, b) => a.ord - b.ord);
const nwW = (r, alt) => (r.id ? 'id=' + r.id : alt);
const nwEl = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const nwTd = (text, src, field, where, cls) => { const td = nwEl('td', cls, text); if (src) { td.dataset.source = src; td.dataset.field = field; if (where) td.dataset.where = where; } return td; };
const nwSvg = (el, H, label) => { const W = Math.max(260, el.clientWidth); const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', label); el.replaceChildren(svg.node()); return { svg, W }; };
const nwTip = (el, nodes, html) => {
  const tip = nwEl('div', 'fr-tip'); tip.hidden = true; el.appendChild(tip);
  nodes.on('pointerenter pointermove', function (ev, d) { tip.replaceChildren(...html(d).filter(Boolean).map((t, i) => nwEl('div', i === 0 ? 'd' : '', t))); tip.hidden = false; const [mx, my] = d3.pointer(ev, el); tip.style.left = Math.max(0, Math.min(el.clientWidth - tip.offsetWidth, mx + 12)) + 'px'; tip.style.top = Math.max(0, my - 40) + 'px'; }).on('pointerleave', () => { tip.hidden = true; });
};
const nwQ = (d) => d3.utcFormat("%b '%y")(d3.utcParse('%Y-%m-%d')(d));
const nwDay = (d) => (d ? d3.utcFormat('%b %-d, %Y')(d3.utcParse('%Y-%m-%d')(d)) : '—');
const nwShort = (d) => (d ? d3.utcFormat('%b %-d')(d3.utcParse('%Y-%m-%d')(d)) : '—');
const nwLoad = (el, ids) => el.classList.toggle('dash-skeleton', ids.some((i) => dash.data(i).status === 'loading'));
const nwType = (t) => ({ fact: 'Fact', estimate: 'Estimate', interpretation: 'Claude\'s view' }[t] || t);
const nwDirCls = (d) => (/^Improv|^Cheaper/.test(d || '') ? 'fr-pos' : /^Worse|^Rising|^Down/.test(d || '') ? 'fr-neg' : '');
const nwLeg = (el, items) => el.replaceChildren(...items.map(([l, c, dash2, diamond]) => { const s = nwEl('span'); if (diamond) { s.append(document.createTextNode('◇ ' + l)); return s; } const sw = nwEl('span', 'fr-sw'); if (dash2) { sw.style.background = 'none'; sw.style.borderTop = '2px dashed ' + nwC(c); sw.style.height = '0'; } else sw.style.background = nwC(c); s.append(sw, document.createTextNode(l)); return s; }));
const nwEmpty = (el, text) => el.replaceChildren(nwEl('div', 'fr-empty', text));
const nwMoney = (v, ccy) => (v == null ? 'N/A' : (ccy === 'CAD' ? 'C$' : 'US$') + (v >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? Math.round(v / 1e3) + 'K' : Math.round(v)));

// visibility: every stock now has an assessment, so the generic check and the placeholder stay hidden
const nwSync = () => {
  document.querySelectorAll('.nw-only').forEach((e) => { e.hidden = false; });
  document.querySelectorAll('.nw-gen, .nw-off').forEach((e) => { e.hidden = true; });
  const cw = document.getElementById('cash-wrap'); if (cw) cw.hidden = nwCfg().cash === false;
};
dash.onData(nwSync);
nwSync();
['nwName1', 'nwName2', 'nwName3', 'nwName4', 'nwName5'].forEach((k) => dash.draw(k, (el) => { el.textContent = nwName(); }));

// ---------------------------------------------------------------- verdict and scorecard
dash.draw('nwStory', (el) => {
  nwLoad(el, [nwASrc()]);
  const rows = nwA('story'); if (!rows.length) { el.replaceChildren(); return; }
  el.replaceChildren(...rows.map((r) => {
    const b = nwEl('div', 'nw-story' + (r.hl ? ' nw-read' : ''));
    const h = nwEl('h3', null, r.head); h.appendChild(nwEl('span', 'nw-tag', nwType(r.type)));
    const p = nwEl('p', null, r.text); p.dataset.source = nwASrc(); p.dataset.field = 'text'; p.dataset.where = 'id=' + r.id;
    b.append(h, p); return b;
  }));
});
dash.draw('nwMeta', (el) => {
  const r = nwA('story')[0], m = nwM(), cfg = nwCfg();
  el.textContent = m ? 'Claude\'s assessment, ' + nwDay(r ? r.date : null) + ', at the ' + nwShort(m.price_date) + ' close of ' + cfg.cur + nwF(nwN(m.price), 2) + '. Tags show fact, estimate or Claude\'s view.' : '—';
});
dash.draw('nwScoreBody', (tb) => {
  const src = nwASrc();
  tb.replaceChildren(...nwA('score').map((r) => { const tr = nwEl('tr'), w = nwW(r, 'area=' + r.area); tr.append(nwTd(r.area), nwTd(r.phrase, src, 'phrase', w, 'nw-b'), nwTd(r.dir || '—', src, 'dir', w, nwDirCls(r.dir)), nwTd(r.evidence), nwTd(r.compare || '—')); return tr; }));
});

// ---------------------------------------------------------------- fundamentals
const nwOps = () => {
  if (nwIsNow()) return nwRows('now_ops').map((r) => { const o = { q: r.q, end: r.end }; Object.keys(r).forEach((k) => { if (k !== 'q' && k !== 'end' && k !== 'src') o[k] = nwN(r[k]); }); return o; });
  return nwRows('co_ops').filter((r) => r.co === nwCo()).map((r) => { const o = { q: r.q, end: r.end }; Object.keys(r).forEach((k) => { if (!['q', 'end', 'co'].includes(k)) o[k] = nwN(r[k]); }); return o; }).sort((a, b) => (a.end < b.end ? -1 : 1));
};
const nwLines = (el, rows, spec) => {
  const fmt = spec.fmt || NW_PCT, dd = fmt.d == null ? 1 : fmt.d, show = (v, d = dd) => fmt.pre + v.toFixed(d) + fmt.suf;
  const H = 240, M = { top: 16, right: 14, bottom: 26, left: 48 };
  const { svg, W } = nwSvg(el, H, spec.label);
  const x = d3.scalePoint().domain(rows.map((d) => d.end)).range([M.left, W - M.right]).padding(0.3);
  const vals = []; rows.forEach((r) => spec.series.forEach((s) => [s.k, s.g].forEach((k) => { if (k && r[k] != null) vals.push(r[k]); })));
  const lo = d3.min(vals), hi = d3.max(vals), pad = Math.max((hi - lo) * 0.1, Math.abs(hi) * 0.02, 0.5);
  const y = d3.scaleLinear().domain([spec.min != null ? Math.min(spec.min, lo) : lo - pad, hi + pad]).nice().range([H - M.bottom, M.top]);
  const lab = new Map(rows.map((r) => [r.end, /guide/i.test(r.q || '') ? 'Guide' : nwQ(r.end)]));
  const every = Math.ceil(rows.length / Math.max(2, Math.floor((W - M.left) / 52)));
  svg.append('g').attr('transform', `translate(0,${H - M.bottom})`).call(d3.axisBottom(x).tickValues(rows.map((d) => d.end).filter((_, i) => (rows.length - 1 - i) % every === 0)).tickFormat((d) => lab.get(d)).tickSizeOuter(0));
  svg.append('g').attr('transform', `translate(${M.left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => fmt.pre + d3.format(',~f')(v) + fmt.suf).tickSize(-(W - M.left - M.right))).call((a) => a.select('.domain').remove());
  spec.series.forEach((s) => {
    const pts = rows.filter((r) => r[s.k] != null);
    svg.append('path').attr('d', d3.line().x((d) => x(d.end)).y((d) => y(d[s.k]))(pts)).attr('fill', 'none').attr('stroke-width', 2).attr('stroke-dasharray', s.dash ? '5 4' : null).style('stroke', nwC(s.c));
    const dots = svg.append('g').selectAll('circle').data(pts).join('circle').attr('cx', (d) => x(d.end)).attr('cy', (d) => y(d[s.k])).attr('r', 3.5).style('fill', nwC(s.c));
    nwTip(el, dots, (d) => [d.q, s.name + ': ' + show(d[s.k])]);
    if (s.g) {
      const gp = rows.filter((r) => r[s.g] != null);
      const gs = svg.append('g').selectAll('path').data(gp).join('path').attr('d', d3.symbol(d3.symbolDiamond, 55)).attr('transform', (d) => `translate(${x(d.end)},${y(d[s.g])})`).attr('fill', 'var(--color-panel)').attr('stroke-width', 1.5).style('stroke', nwC(s.c));
      nwTip(el, gs, (d) => [d.q, s.name + ', guided: ' + show(d[s.g])]);
    }
  });
};
[0, 1].forEach((i) => {
  const n = i + 1;
  dash.draw('nwG' + n + 'Title', (el) => { const s = nwCfg().charts[i]; el.textContent = s ? s.title : '—'; });
  dash.draw('nwG' + n + 'Legend', (el) => { const s = nwCfg().charts[i]; if (!s) { el.replaceChildren(); return; } const items = s.series.map((x) => [x.name, x.c, x.dash]); if (s.guide) items.push([s.guide, 0, false, true]); nwLeg(el, items); });
  dash.draw('nwG' + n, (el) => {
    nwLoad(el, nwIsNow() ? ['now_ops'] : ['co_ops']);
    const s = nwCfg().charts[i]; if (!s) { el.replaceChildren(); return; }
    const keys = s.series.flatMap((x) => [x.k, x.g]).filter(Boolean);
    const rows = nwOps().filter((r) => (s.only ? s.only : keys).some((k) => r[k] != null));
    if (!rows.length) { el.replaceChildren(); return; }
    nwLines(el, rows, s);
  });
});
dash.draw('nwTrendSub', (el) => { el.textContent = nwCfg().trendSub || '—'; });

// ---------------------------------------------------------------- over or undervalued
dash.draw('nwFadeChart', (el) => {
  nwLoad(el, ['co_model', 'co_cases', 'now_model', 'now_cases']);
  const rows = nwRows('co_fade').filter((r) => r.co === nwCo() && r.irr != null).sort((a, b) => a.ord - b.ord), m = nwM(), cfg = nwCfg(); if (!rows.length || !m) { el.replaceChildren(); return; }
  const H = 240, M = { top: 18, right: 16, bottom: 28, left: 40 };
  const { svg, W } = nwSvg(el, H, 'Bar chart of the yearly return each path gives at the latest price, against the 10-year Treasury yield');
  const x = d3.scaleBand().domain(rows.map((d) => d.case)).range([M.left, W - M.right]).padding(0.35);
  const y = d3.scaleLinear().domain([0, Math.max(13, d3.max(rows, (d) => d.irr) * 1.15)]).nice().range([H - M.bottom, M.top]);
  svg.append('g').attr('transform', `translate(0,${H - M.bottom})`).call(d3.axisBottom(x).tickSizeOuter(0));
  svg.append('g').attr('transform', `translate(${M.left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => v + '%').tickSize(-(W - M.left - M.right))).call((a) => a.select('.domain').remove());
  const bars = svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.case)).attr('width', x.bandwidth()).attr('y', (d) => y(Math.max(0, d.irr))).attr('height', (d) => Math.abs(y(0) - y(d.irr))).attr('rx', 2).style('fill', (d) => (d.key === 'mid' ? nwC(0) : nwC(2)));
  svg.append('g').selectAll('text').data(rows).join('text').attr('class', 'fr-lbl').attr('x', (d) => x(d.case) + x.bandwidth() / 2).attr('y', (d) => y(Math.max(0, d.irr)) - 4).attr('text-anchor', 'middle').text((d) => d.irr.toFixed(0) + '%');
  const t = nwN(m.treasury_10y);
  svg.append('line').attr('x1', M.left).attr('x2', W - M.right).attr('y1', y(t)).attr('y2', y(t)).style('stroke', 'var(--cds-chart-reference)').attr('stroke-dasharray', '4 4');
  svg.append('text').attr('class', 'fr-lbl').attr('x', W - M.right).attr('y', y(t) - 4).attr('text-anchor', 'end').text('10-year Treasury ' + t.toFixed(1) + '%');
  nwTip(el, bars, (d) => [d.case, d.desc, 'Return ' + d.irr.toFixed(1) + '% a year at ' + cfg.cur + d.price.toFixed(2)]);
});
dash.draw('nwRetSub', (el) => { el.textContent = nwCfg().retSub || '—'; });

// ---------------------------------------------------------------- history
const nwHist = () => (nwIsNow()
  ? nwRows('now_hist').map((d) => ({ d: d.month_end, v: nwN(d.ev_oe), price: nwN(d.price) }))
  : nwRows('co_hist').filter((r) => r.co === nwCo() && !(r.cur === true || r.cur === 'true')).map((d) => ({ d: d.month_end, v: nwN(d.v), price: nwN(d.price) }))
).filter((p) => p.v != null).sort((a, b) => (a.d < b.d ? -1 : 1)).slice(-61);
dash.draw('nwValSub', (el) => { const c = nwCfg(); el.textContent = c.histSub || 'Not available for this company.'; });
dash.draw('nwValNote', (el) => {
  const st = nwRows('co_hist_stats').find((r) => r.id === nwCo()); el.hidden = !st && !!nwCfg().noHist; if (!st) { el.textContent = '—'; return; }
  el.textContent = `Now ${st.cur.toFixed(0)}× vs a usual ${st.median.toFixed(0)}×: cheaper than ${Math.round(100 - st.cur_pct)}% of the last 5 years.`;
});
dash.draw('nwVal', (el) => {
  nwLoad(el, nwIsNow() ? ['now_hist', 'now_model'] : ['co_hist', 'co_model']);
  const cfg = nwCfg();
  if (cfg.noHist) { nwEmpty(el, cfg.noHist); return; }
  const h = nwHist(), st = nwRows('co_hist_stats').find((r) => r.id === nwCo()); if (!h.length || !st) { el.replaceChildren(); return; }
  const parse = d3.utcParse('%Y-%m-%d');
  const pts = h.map((d) => ({ t: parse(d.d), v: d.v, d }));
  const now = { t: parse(st.cur_date), v: st.cur };
  const H = 280, M = { top: 16, right: 16, bottom: 28, left: 48 };
  const { svg, W } = nwSvg(el, H, 'Line chart of ' + cfg.histLabel + ' at each month-end over 5 years, with median and middle-half band');
  const x = d3.scaleUtc().domain([pts[0].t, now.t]).range([M.left, W - M.right]);
  const y = d3.scaleLinear().domain([0, Math.max(now.v, d3.max(pts, (p) => p.v)) * 1.05]).nice().range([H - M.bottom, M.top]);
  const s21 = parse('2021-01-01'), e21 = parse('2021-12-31'), x0 = Math.max(+s21, +x.domain()[0]);
  if (x0 < +e21) {
    svg.append('rect').attr('x', x(x0)).attr('width', Math.max(0, x(e21) - x(x0))).attr('y', M.top).attr('height', H - M.top - M.bottom).style('fill', 'var(--cds-chart-grid)').style('opacity', 0.6);
    svg.append('text').attr('class', 'fr-lbl').attr('x', x(x0) + 4).attr('y', M.top + 12).text('2021');
  }
  svg.append('rect').attr('x', M.left).attr('width', W - M.left - M.right).attr('y', y(st.q75)).attr('height', y(st.q25) - y(st.q75)).style('fill', nwC(0)).style('opacity', 0.12);
  svg.append('g').attr('transform', `translate(0,${H - M.bottom})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.floor((W - M.left) / 80))).tickFormat(d3.utcFormat('%Y')).tickSizeOuter(0));
  svg.append('g').attr('transform', `translate(${M.left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => v + '×').tickSize(-(W - M.left - M.right))).call((a) => a.select('.domain').remove());
  svg.append('line').attr('x1', M.left).attr('x2', W - M.right).attr('y1', y(st.median)).attr('y2', y(st.median)).style('stroke', 'var(--cds-chart-reference)').attr('stroke-dasharray', '4 4');
  svg.append('text').attr('class', 'fr-lbl').attr('x', W - M.right).attr('y', y(st.median) - 4).attr('text-anchor', 'end').text('median ' + st.median.toFixed(0) + '×');
  svg.append('path').attr('d', d3.line().x((p) => x(p.t)).y((p) => y(p.v))(pts)).attr('fill', 'none').attr('stroke-width', 2).style('stroke', nwC(0));
  svg.append('circle').attr('cx', x(now.t)).attr('cy', y(now.v)).attr('r', 5).style('fill', nwC(1));
  svg.append('text').attr('class', 'fr-lbl').attr('x', x(now.t) - 8).attr('y', y(now.v) - 10).attr('text-anchor', 'end').text(nwShort(st.cur_date) + ': ' + now.v.toFixed(0) + '×');
  const hit = svg.append('g').selectAll('rect').data(pts).join('rect').attr('x', (p) => x(p.t) - (W - M.left - M.right) / pts.length / 2).attr('width', (W - M.left - M.right) / pts.length).attr('y', M.top).attr('height', H - M.top - M.bottom).attr('fill', 'transparent');
  nwTip(el, hit, (p) => [nwDay(p.d.d), cfg.histLabel + ': ' + p.v.toFixed(0) + '×', p.d.price != null ? 'Share price ' + cfg.cur + p.d.price.toFixed(2) : null]);
});

// ---------------------------------------------------------------- peers, risks, signals, insiders, sources
const nwPeerRows = () => (nwIsNow() ? nwRows('now_peers') : nwRows('co_peers').filter((r) => r.co === nwCo()));
const nwPeerCell = (r, c) => {
  const v = nwN(r[c.k]);
  if (c.f === 'pct') return nwPct(v);
  if (c.f === 'pcta') return v == null ? 'N/A' : v.toFixed(1) + '%';
  if (c.f === 'margin') return nwF(v, 0) + '%' + (r.op_margin_prev != null ? ' (was ' + nwF(nwN(r.op_margin_prev), 0) + '%)' : '');
  return v == null ? 'N/A' : v.toFixed(c.f === 'x2' ? 2 : 1) + '×';
};
dash.draw('nwPeersTitle', (el) => { el.textContent = nwCfg().peersTitle; });
dash.draw('nwPeersSub', (el) => { el.textContent = nwCfg().peersSub; });
dash.draw('nwPeersHead', (thead) => { const tr = nwEl('tr'); tr.append(nwEl('th', null, 'Company'), ...nwCfg().peerCols.map((c) => nwEl('th', null, c.l))); thead.replaceChildren(tr); });
dash.draw('nwPeersBody', (tb) => {
  const src = nwIsNow() ? 'now_peers' : 'co_peers', cols = nwCfg().peerCols;
  tb.replaceChildren(...nwPeerRows().map((r) => { const tr = nwEl('tr'), w = 'id=' + r.id; const a = nwEl('td'); a.append(nwEl('strong', null, r.name), nwEl('small', null, r.note)); tr.append(a, ...cols.map((c) => nwTd(nwPeerCell(r, c), src, c.k, w, 'fr-n' + (c.b ? ' nw-b' : '')))); return tr; }));
});
dash.draw('nwRiskBody', (tb) => {
  const src = nwASrc();
  tb.replaceChildren(...nwA('risk').map((r) => { const tr = nwEl('tr'); const a = nwEl('td'); a.append(nwEl('strong', null, r.risk), nwEl('small', null, r.evidence)); tr.append(a, nwTd(r.impact, src, 'impact', 'id=' + r.id), nwTd(r.likelihood, src, 'likelihood', 'id=' + r.id), nwTd(r.signal)); return tr; }));
});
dash.draw('nwSignalsBody', (tb) => {
  const src = nwASrc();
  tb.replaceChildren(...nwA('signal').map((r) => { const tr = nwEl('tr'); tr.append(nwTd(r.signal), nwTd(r.current, src, 'current', nwW(r, 'signal=' + r.signal), 'fr-n nw-b'), nwTd(r.last || '—', null, null, null, 'fr-n'), nwTd(r.dir || '—', null, null, null, nwDirCls(r.dir))); return tr; }));
});
dash.draw('nwInsSub', (el) => { el.textContent = nwCfg().ins || '—'; });
dash.draw('nwInsSummary', (el) => {
  nwLoad(el, ['insiders']);
  const cfg = nwCfg(), s = nwRows('insider_summary').find((r) => r.id === nwCo());
  if (!s) { el.textContent = cfg.insNone || (dash.data('insiders').status === 'ok' ? 'No insider trades in the saved file.' : '—'); return; }
  const span = (field, text, cls) => { const e = nwEl('span', cls, text); e.dataset.source = 'insider_summary'; e.dataset.field = field; e.dataset.where = 'id=' + s.id; return e; };
  const pl = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  el.replaceChildren(
    span('buys', pl(s.buys, 'buy'), s.buys ? 'fr-pos nw-b' : 'nw-b'), document.createTextNode(' worth '), span('buy_value', nwMoney(s.buy_value, s.ccy)),
    document.createTextNode(', and '), span('sells', pl(s.sells, 'sale'), 'nw-b'), document.createTextNode(' worth '), span('sell_value', nwMoney(s.sell_value, s.ccy)),
    document.createTextNode(', ' + nwDay(s.first) + ' to ' + nwDay(s.last) + '.'),
  );
});
dash.draw('nwInsBody', (tb) => {
  const rows = nwRows('insiders').filter((r) => r.co === nwCo()).sort((a, b) => nwN(b.value) - nwN(a.value)).slice(0, 10).sort((a, b) => (a.date < b.date ? 1 : -1));
  if (!rows.length) { const tr = nwEl('tr'), td = nwEl('td', 'fr-mute', nwCfg().insNone || 'No trades in the saved file.'); td.colSpan = 6; tr.append(td); tb.replaceChildren(tr); return; }
  tb.replaceChildren(...rows.map((r) => {
    const tr = nwEl('tr'), who = nwEl('td'); who.append(nwEl('strong', null, r.insider), nwEl('small', null, r.role + (r.note ? ' · ' + r.note : '')));
    const date = nwEl('td', 'fr-n'); const a = nwEl('a', null, nwDay(r.date)); a.href = r.url; a.target = '_blank'; a.rel = 'noopener'; date.append(a);
    const cur = r.ccy === 'CAD' ? 'C$' : 'US$';
    tr.append(date, who, nwTd(r.side, null, null, null, r.side === 'Buy' ? 'fr-pos nw-b' : 'nw-b'), nwTd(d3.format(',')(nwN(r.shares)), null, null, null, 'fr-n'), nwTd(cur + nwF(nwN(r.price), 2), null, null, null, 'fr-n'), nwTd(nwMoney(nwN(r.value), r.ccy), 'insiders', 'value', null, 'fr-n'));
    return tr;
  }));
});
['score', 'growth', 'margin', 'cash', 'val', 'ret', 'peers', 'risks', 'signals', 'insiders'].forEach((k) => dash.draw('nwNote_' + k, (el) => {
  const r = nwA('note').find((x) => x.key === k); el.hidden = !r; if (!r) { el.replaceChildren(); return; }
  const b = nwEl('strong', null, 'What it means: '); el.replaceChildren(b, document.createTextNode(r.text));
  el.dataset.source = nwASrc(); el.dataset.field = 'text'; el.dataset.where = 'id=' + r.id;
}));
dash.draw('nwLimits', (el) => { const r = nwA('limit'); el.replaceChildren(...r.map((x) => nwEl('li', null, x.text))); });
dash.draw('nwSources', (el) => {
  const r = nwA('source');
  el.replaceChildren(...r.map((x) => { const li = nwEl('li'); const a = nwEl('a', null, x.label); a.href = x.url; a.target = '_blank'; a.rel = 'noopener'; li.append(a, document.createTextNode(' (' + nwDay(x.date) + ')')); return li; }));
});
