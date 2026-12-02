window.frPick = () => { const v = dash.params().co; return frCos.some((c) => c.id === v) ? v : 'now'; };
window.frRow = () => { const c = dash.data('co_check'); return c.status === 'ok' && Array.isArray(c.data) ? c.data.find((r) => r.id === frPick()) : null; };
const frSign = (v, d = 1) => (v == null ? 'N/A' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d) + '%');
const frPts = (v) => (v == null ? 'N/A' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + ' points');
const frCcy = (c) => ({ USD: 'US$', TWD: 'NT$', CAD: 'C$' }[c] || '$');
const frDate = (d) => (d ? d3.utcFormat('%b %Y')(d3.utcParse('%Y-%m-%d')(d)) : '—');
const frDay = (d) => (d ? d3.utcFormat('%b %-d, %Y')(d3.utcParse('%Y-%m-%d')(d)) : '—');
const frQ = (d) => { if (!d) return '—'; const t = d3.utcParse('%Y-%m-%d')(d); return d3.utcFormat("%b '%y")(t); };
const frColor = (i) => dash.colors[i % dash.colors.length];

// Builds a paragraph from text and marked values: parts are strings or [field, text, cls?].
const frPara = (src, where, parts) => {
  const p = document.createElement('p');
  parts.forEach((x) => {
    if (typeof x === 'string') { p.appendChild(document.createTextNode(x)); return; }
    const s = document.createElement('span');
    s.dataset.source = src; s.dataset.field = x[0]; s.dataset.where = where;
    s.textContent = x[1];
    if (x[2]) s.className = x[2];
    p.appendChild(s);
  });
  return p;
};
const frCls = (v) => (v == null ? '' : v < 0 ? 'fr-neg' : '');

document.querySelectorAll('#co-pick').forEach((sel) => sel.addEventListener('change', () => dash.setParams({ co: sel.value })));
dash.onData(() => {
  document.querySelectorAll('#co-pick').forEach((sel) => { if (document.activeElement !== sel) sel.value = frPick(); });
  const w = dash.params().w || {};
  document.querySelectorAll('#weights input[data-id]').forEach((inp) => { if (document.activeElement !== inp) inp.value = w[inp.dataset.id] != null && w[inp.dataset.id] !== '' ? w[inp.dataset.id] : ''; });
});

dash.draw('asOfPrice', (el) => {
  const r = dash.data('risk');
  const row = r.status === 'ok' && r.data ? r.data.find((x) => x.id === 'xeqt') : null;
  el.textContent = row ? frDay(row.as_of) : '—';
});

dash.draw('verdict', (el) => {
  const c = dash.data('co_check');
  el.classList.toggle('dash-skeleton', c.status === 'loading');
  const r = frRow();
  if (!r) { el.textContent = c.status === 'error' ? 'The company data didn\'t load.' : '—'; return; }
  const W = 'id=' + r.id;
  const P = (parts) => frPara('co_check', W, parts);
  const paras = [];
  const head = document.createElement('p');
  const b = document.createElement('b');
  b.textContent = 'What it adds up to';
  head.appendChild(b);
  paras.push(head);
  if (r.has_valuation && r.price_chg_1y != null) {
    const p = r.price_chg_1y, s = r.sps_chg_1y, m = r.ps_chg_1y;
    if (p < -10 && s > 0) {
      paras.push(P(['Over the past year the share price fell ', ['price_chg_1y', frSign(p), 'fr-neg'], ' while revenue per share grew ', ['sps_chg_1y', frSign(s)], '. So the whole fall came from investors paying less for each dollar of sales: price-to-sales dropped ', ['ps_chg_1y', frSign(m), 'fr-neg'], '. The business moved one way and the price the other.']));
    } else if (p < -10) {
      paras.push(P(['Over the past year the share price fell ', ['price_chg_1y', frSign(p), 'fr-neg'], '. Revenue per share also fell (', ['sps_chg_1y', frSign(s), 'fr-neg'], '), which explains about ', ['biz_share_1y', (r.biz_share_1y == null ? '—' : r.biz_share_1y + '%')], ' of the drop; the rest came from a lower multiple (', ['ps_chg_1y', frSign(m), frCls(m)], ').']));
    } else if (Math.abs(p) <= 10 && s > 10 && m < -10) {
      paras.push(P(['The share price is roughly where it was a year ago (', ['price_chg_1y', frSign(p), frCls(p)], ') even though revenue per share grew ', ['sps_chg_1y', frSign(s)], '. The difference is a lower multiple: price-to-sales fell ', ['ps_chg_1y', frSign(m), 'fr-neg'], '. In effect the business grew into its price.']));
    } else if (p > 10 && m > 0) {
      paras.push(P(['Over the past year the share price rose ', ['price_chg_1y', frSign(p)], ': revenue per share grew ', ['sps_chg_1y', frSign(s)], ' and investors also paid more for each dollar of sales (', ['ps_chg_1y', frSign(m)], '). Part of the gain is a higher valuation, which can reverse.']));
    } else {
      paras.push(P(['Over the past year the share price moved ', ['price_chg_1y', frSign(p), frCls(p)], ', revenue per share ', ['sps_chg_1y', frSign(s), frCls(s)], ' and price-to-sales ', ['ps_chg_1y', frSign(m), frCls(m)], '.']));
    }
  } else if (!r.has_valuation) {
    paras.push(P(['The price-versus-business split isn\'t available for ' + r.fund + ' yet: its share price is in US$ but it reports in NT$, and the exchange rates still need to be added. The business figures below are complete.']));
  }
  const biz = ['The business itself: revenue growth is ', ['growth_trend', r.growth_trend || 'unclear'], ' at ', ['yoy_recent', frSign(r.yoy_recent)], ' a year over the last two quarters (', ['yoy_before', frSign(r.yoy_before)], ' in the four before). Operating margin is ', ['opm_trend', r.opm_trend || 'unclear', r.opm_trend === 'falling' ? 'fr-neg' : ''], ' at ', ['opm_now', r.opm_now == null ? 'N/A' : r.opm_now.toFixed(1) + '%'], ' (', ['opm_change', frPts(r.opm_change), frCls(r.opm_change)], ' on a year ago).'];
  paras.push(P(biz));
  if (r.has_valuation && r.ps_now != null) {
    const parts = ['At ', ['ps_now', r.ps_now.toFixed(2) + '×'], ' sales, it is ', ['val_label', r.val_label], ' (median ', ['ps_median', r.ps_median.toFixed(2) + '×'], ')'];
    const g = r.ttm_growth, ga = r.growth_avg_5y;
    if (g != null && ga != null) {
      const gp = ['ttm_growth', frSign(g)], gap = ['growth_avg_5y', frSign(ga)];
      if (r.ps_pct_below < 40) {
        if (g < ga - 5) parts.push(', but it is also growing more slowly than its 5-year average (', gp, ' vs ', gap, '), so part of that discount is deserved.');
        else if (g > ga + 5) parts.push(', and it is growing faster than its 5-year average (', gp, ' vs ', gap, '). Slower growth doesn\'t explain the discount.');
        else parts.push(', with growth close to its 5-year average (', gp, ' vs ', gap, '). Slower growth doesn\'t explain the discount.');
      } else if (r.ps_pct_below > 60) {
        if (g > ga + 5) parts.push(', but it is also growing faster than its 5-year average (', gp, ' vs ', gap, '), which helps justify the premium.');
        else parts.push(', without faster growth to back it (', gp, ' now vs ', gap, ' on average). The premium rests on the market expecting more.');
      } else parts.push(', growing ', gp, ' against a 5-year average of ', gap, '.');
    } else parts.push('.');
    paras.push(P(parts));
  }
  const cautions = [];
  if (r.opm_trend === 'falling') cautions.push(P(['The real weakening is profitability: operating margin fell ', ['opm_change', frPts(r.opm_change), 'fr-neg'], ' in a year', r.opm_lowest_since ? ' and is the lowest since ' + frQ(r.opm_lowest_since) : '', '. The filings don\'t say why; the earnings report would.']));
  if (r.cash_vs_profit != null && r.cash_vs_profit < 0.5) {
    const up = r.capex_pct_2y_ago != null && r.capex_pct > r.capex_pct_2y_ago + 5;
    cautions.push(P(['Reported profit isn\'t turning into spare cash: after capital spending and stock pay, it kept ', ['fcf_sbc_b', frCcy(r.ccy) + r.fcf_sbc_b.toFixed(1) + 'B', frCls(r.fcf_sbc_b)], ' against ', ['net_b', frCcy(r.ccy) + r.net_b.toFixed(1) + 'B'], ' of net income.', up ? ' The reason is heavy investment: capital spending is ' : '', up ? ['capex_pct', r.capex_pct.toFixed(1) + '%'] : '', up ? ' of revenue, up from ' : '', up ? ['capex_pct_2y_ago', r.capex_pct_2y_ago.toFixed(1) + '%'] : '', up ? ' two years ago. That pays off only if the new capacity earns a return.' : '']));
  }
  if (r.net_above_op) cautions.push(P(['Net income (', ['net_b', frCcy(r.ccy) + r.net_b.toFixed(1) + 'B'], ') is above operating income (', ['op_income_b', frCcy(r.ccy) + r.op_income_b.toFixed(1) + 'B'], '), mostly from gains on investments it holds. Those gains don\'t repeat reliably, so operating margin is the better guide.']));
  paras.push(...cautions);
  el.replaceChildren(...paras);
});

dash.draw('bPrice', (el) => {
  const r = frRow();
  if (!r) { el.textContent = '—'; return; }
  const P = (parts) => frPara('co_check', 'id=' + r.id, parts);
  if (!r.has_valuation) { el.replaceChildren(P(['See the risk section below for how far TSMC is from its high (in CAD).'])); return; }
  const out = [P([['below_high', frSign(r.below_high), frCls(r.below_high)], ' from its 5-year high (', ['high_5y_date', frDate(r.high_5y_date)], ').'])];
  out.push(P(['1 year: ', ['price_chg_1y', frSign(r.price_chg_1y), frCls(r.price_chg_1y)], ' · 5 years: ', ['price_chg_5y', frSign(r.price_chg_5y), frCls(r.price_chg_5y)], ' (US$, to ', ['price_date', frDay(r.price_date)], ').']));
  el.replaceChildren(...out);
});

dash.draw('bBusiness', (el) => {
  const r = frRow();
  if (!r) { el.textContent = '—'; return; }
  const P = (parts) => frPara('co_check', 'id=' + r.id, parts);
  const out = [];
  out.push(P(['Revenue ', ['ttm_rev_b', r.ttm_rev_b == null ? 'N/A' : frCcy(r.ccy) + r.ttm_rev_b.toFixed(1) + 'B'], ' over the last 4 quarters, ', ['ttm_growth', frSign(r.ttm_growth)], ' on the year before (', ['ttm_growth_2y_ago', frSign(r.ttm_growth_2y_ago)], ' two years ago).']));
  const pc = (v) => (v == null ? 'N/A' : v.toFixed(1) + '%');
  out.push(P(['Operating margin ', ['opm_now', pc(r.opm_now)], ' vs ', ['opm_year_ago', pc(r.opm_year_ago)], ' a year earlier', r.opm_lowest_since ? ': the lowest since ' + frQ(r.opm_lowest_since) : r.opm_lowest_in_data ? ': the lowest since ' + frQ(r.opm_data_start) : '', '.']));
  if (r.cash_vs_profit != null) {
    const c = r.cash_vs_profit;
    const word = c >= 0.9 ? 'Cash backs up the reported profit' : c >= 0.5 ? 'Cash covers part of the reported profit' : 'Little or none of the reported profit is left as spare cash';
    out.push(P([word + ': ', ['fcf_sbc_b', frCcy(r.ccy) + r.fcf_sbc_b.toFixed(1) + 'B', frCls(r.fcf_sbc_b)], ' after capital spending and stock pay, against ', ['net_b', frCcy(r.ccy) + r.net_b.toFixed(1) + 'B'], ' net income.']));
  }
  el.replaceChildren(...out);
});

dash.draw('bValuation', (el) => {
  const r = frRow();
  if (!r) { el.textContent = '—'; return; }
  const P = (parts) => frPara('co_check', 'id=' + r.id, parts);
  if (!r.has_valuation) { el.replaceChildren(P(['Waiting on US$-to-NT$ exchange rates. Ask Claude to finish TSMC\'s valuation.'])); return; }
  el.replaceChildren(
    P(['Price-to-sales ', ['ps_now', r.ps_now.toFixed(2) + '×'], ': ', ['val_label', r.val_label], '.']),
    P(['It was cheaper than today in ', ['ps_pct_below', r.ps_pct_below + '%'], ' of the last ', ['ps_months', String(r.ps_months)], ' month-ends. Range ', ['ps_low', r.ps_low.toFixed(2) + '×'], ' to ', ['ps_high', r.ps_high.toFixed(2) + '×'], ', median ', ['ps_median', r.ps_median.toFixed(2) + '×'], '.']),
  );
});

dash.draw('bSentiment', (el) => {
  const r = frRow();
  if (!r) { el.textContent = '—'; return; }
  const P = (parts) => frPara('co_check', 'id=' + r.id, parts);
  el.replaceChildren(
    P(['Coverage leans ', ['fool_lean', (r.fool_lean || 'N/A').toLowerCase()], '; change over the last month: ', ['fool_shift', (r.fool_shift || 'N/A').toLowerCase()], '.']),
    P(['From the saved ratings on the Watchlist dashboard (', ['fool_as_of', frDay(r.fool_as_of)], '). Sentiment says what writers think, not what the business did.']),
  );
});

dash.draw('breakdownBody', (tbody) => {
  const r = frRow();
  const mkRow = (cells, key) => { const tr = document.createElement('tr'); tr.dataset.key = key; cells.forEach((c) => tr.appendChild(c)); return tr; };
  const td = (text, field, cls) => { const t = document.createElement('td'); const s = document.createElement('span'); s.textContent = text; if (cls) s.className = cls; if (field) { s.dataset.source = 'co_check'; s.dataset.field = field; s.dataset.where = 'id=' + (r ? r.id : ''); } t.className = 'fr-n'; t.appendChild(s); return t; };
  if (!r || !r.has_valuation) {
    const t = document.createElement('td'); t.colSpan = 5; t.className = 'fr-mute';
    t.textContent = r ? 'Not available for TSMC until exchange rates are added.' : '—';
    tbody.replaceChildren(mkRow([t], 'none'));
    return;
  }
  const rows = [['1y', 'Last 12 months'], ['5y', 'Last 5 years']].filter(([k]) => r['price_chg_' + k] != null).map(([k, lbl]) => {
    const first = document.createElement('td');
    first.textContent = lbl;
    const sm = document.createElement('small');
    sm.textContent = 'from ' + frDate(r['start_' + k]);
    first.appendChild(sm);
    const om = td((r['opm_then_' + k] == null ? 'N/A' : r['opm_then_' + k].toFixed(1) + '%') + ' → ' + r.opm_now.toFixed(1) + '%', null, '');
    return mkRow([first, td(frSign(r['price_chg_' + k]), 'price_chg_' + k, frCls(r['price_chg_' + k])), td(frSign(r['sps_chg_' + k]), 'sps_chg_' + k, frCls(r['sps_chg_' + k])), td(frSign(r['ps_chg_' + k]), 'ps_chg_' + k, frCls(r['ps_chg_' + k])), om], r.id + '|' + k);
  });
  tbody.replaceChildren(...rows);
});

dash.draw('breakdownMath', (el) => {
  const r = frRow();
  if (!r || !r.has_valuation || r.price_chg_1y == null) { el.textContent = ''; return; }
  const f = (v) => (v >= 0 ? '1 + ' + v.toFixed(1) + '%' : '1 − ' + Math.abs(v).toFixed(1) + '%');
  el.textContent = 'Check, last 12 months: (' + f(r.sps_chg_1y) + ') × (' + f(r.ps_chg_1y) + ') − 1 = ' + frSign(((1 + r.sps_chg_1y / 100) * (1 + r.ps_chg_1y / 100) - 1) * 100) + ', the price change.';
});

const frName = (el) => { const c = frCos.find((x) => x.id === frPick()); el.textContent = c ? c.name : '—'; };
dash.draw('trendName', frName);
dash.draw('valName', frName);

const frEmpty = (el, text) => { const m = document.createElement('div'); m.className = 'fr-empty'; m.textContent = text; el.replaceChildren(m); };
const frSvg = (el, H, label) => {
  const W = Math.max(260, el.clientWidth);
  const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', label);
  el.replaceChildren(svg.node());
  return { svg, W };
};
const frTip = (el, svg, W, nodes, html) => {
  const tip = document.createElement('div');
  tip.className = 'fr-tip'; tip.hidden = true; el.appendChild(tip);
  nodes.on('pointerenter pointermove', function (ev, d) {
    const lines = html(d);
    tip.replaceChildren(...lines.map((t, i) => { const x = document.createElement('div'); if (i === 0) x.className = 'd'; x.textContent = t; return x; }));
    tip.hidden = false;
    const [mx, my] = d3.pointer(ev, el);
    const w = tip.offsetWidth;
    tip.style.left = Math.max(0, Math.min(el.clientWidth - w, mx + 12)) + 'px';
    tip.style.top = Math.max(0, my - 40) + 'px';
  }).on('pointerleave', () => { tip.hidden = true; });
};
const frQRows = () => { const q = dash.data('co_quarters'); return q.status === 'ok' && q.data ? q.data.filter((r) => r.id === frPick()) : []; };

dash.draw('growthChart', (el) => {
  const q = dash.data('co_quarters');
  el.classList.toggle('dash-skeleton', q.status === 'loading');
  const rows = frQRows().filter((r) => r.yoy != null).slice(-12);
  if (!rows.length) { if (q.status === 'ok') frEmpty(el, 'No quarterly data.'); else el.replaceChildren(); return; }
  const H = 220, M = { top: 14, right: 8, bottom: 26, left: 44 };
  const { svg, W } = frSvg(el, H, 'Bar chart of quarterly revenue growth against the same quarter a year earlier');
  const x = d3.scaleBand().domain(rows.map((d) => d.end)).range([M.left, W - M.right]).padding(0.25);
  const y = d3.scaleLinear().domain([Math.min(0, d3.min(rows, (d) => d.yoy)), Math.max(5, d3.max(rows, (d) => d.yoy)) * 1.1]).nice().range([H - M.bottom, M.top]);
  const every = Math.ceil(rows.length / Math.max(2, Math.floor((W - M.left) / 48)));
  svg.append('g').attr('transform', `translate(0,${H - M.bottom})`).call(d3.axisBottom(x).tickValues(rows.map((d) => d.end).filter((_, i) => (rows.length - 1 - i) % every === 0)).tickFormat(frQ).tickSizeOuter(0));
  svg.append('g').attr('transform', `translate(${M.left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => v + '%').tickSize(-(W - M.left - M.right))).call((a) => a.select('.domain').remove());
  svg.append('line').attr('x1', M.left).attr('x2', W - M.right).attr('y1', y(0)).attr('y2', y(0)).style('stroke', 'var(--cds-chart-axis)');
  const bars = svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.end)).attr('width', x.bandwidth()).attr('y', (d) => y(Math.max(0, d.yoy))).attr('height', (d) => Math.max(1, Math.abs(y(d.yoy) - y(0)))).attr('rx', 2).style('fill', (d) => (d.yoy < 0 ? 'var(--color-bad)' : frColor(0)));
  frTip(el, svg, W, bars, (d) => ['Quarter ending ' + frDay(d.end), 'Revenue ' + frSign(d.yoy) + ' on a year earlier']);
});

dash.draw('marginChart', (el) => {
  const q = dash.data('co_quarters');
  el.classList.toggle('dash-skeleton', q.status === 'loading');
  const rows = frQRows().filter((r) => r.ttm_op_margin != null).slice(-12);
  if (!rows.length) { if (q.status === 'ok') frEmpty(el, 'No quarterly data.'); else el.replaceChildren(); return; }
  const H = 220, M = { top: 14, right: 12, bottom: 26, left: 44 };
  const { svg, W } = frSvg(el, H, 'Line chart of operating margin over the last four quarters, by quarter');
  const x = d3.scalePoint().domain(rows.map((d) => d.end)).range([M.left, W - M.right]).padding(0.3);
  const lo = d3.min(rows, (d) => d.ttm_op_margin), hi = d3.max(rows, (d) => d.ttm_op_margin);
  const y = d3.scaleLinear().domain([Math.min(0, lo - 2), hi + 3]).nice().range([H - M.bottom, M.top]);
  const every = Math.ceil(rows.length / Math.max(2, Math.floor((W - M.left) / 48)));
  svg.append('g').attr('transform', `translate(0,${H - M.bottom})`).call(d3.axisBottom(x).tickValues(rows.map((d) => d.end).filter((_, i) => (rows.length - 1 - i) % every === 0)).tickFormat(frQ).tickSizeOuter(0));
  svg.append('g').attr('transform', `translate(${M.left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => v + '%').tickSize(-(W - M.left - M.right))).call((a) => a.select('.domain').remove());
  svg.append('path').attr('d', d3.line().x((d) => x(d.end)).y((d) => y(d.ttm_op_margin))(rows)).attr('fill', 'none').attr('stroke-width', 2).style('stroke', frColor(1));
  const dots = svg.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.end)).attr('cy', (d) => y(d.ttm_op_margin)).attr('r', 4).style('fill', frColor(1));
  frTip(el, svg, W, dots, (d) => ['4 quarters to ' + frDay(d.end), 'Operating margin ' + d.ttm_op_margin.toFixed(1) + '%']);
});

dash.draw('cashSub', (el) => {
  const r = frRow();
  el.textContent = r ? 'Net income is the reported profit. Spare cash is operating cash flow minus capital spending; the lower line also subtracts stock-based pay. Amounts in ' + frCcy(r.ccy) + ' billions.' : '—';
});
dash.draw('cashLegend', (el) => {
  el.replaceChildren(...[['Net income', 2], ['Spare cash', 0], ['Spare cash after stock pay', 3]].map(([t, i]) => { const s = document.createElement('span'); const sw = document.createElement('span'); sw.className = 'fr-sw'; sw.style.background = frColor(i); s.append(sw, document.createTextNode(t)); return s; }));
});
dash.draw('cashChart', (el) => {
  const q = dash.data('co_quarters');
  el.classList.toggle('dash-skeleton', q.status === 'loading');
  const rows = frQRows().filter((r) => r.ttm_net != null && r.ttm_fcf != null).slice(-12);
  if (!rows.length) { if (q.status === 'ok') frEmpty(el, 'No quarterly data.'); else el.replaceChildren(); return; }
  const ccy = frCcy(rows[rows.length - 1].ccy);
  const keys = [['ttm_net', 'Net income', 2], ['ttm_fcf', 'Spare cash', 0], ['ttm_fcf_sbc', 'Spare cash after stock pay', 3]];
  const H = 240, M = { top: 14, right: 12, bottom: 26, left: 60 };
  const { svg, W } = frSvg(el, H, 'Line chart of net income, free cash flow and free cash flow after stock-based pay, last four quarters, by quarter');
  const x = d3.scalePoint().domain(rows.map((d) => d.end)).range([M.left, W - M.right]).padding(0.3);
  const vals = rows.flatMap((d) => keys.map(([k]) => d[k])).filter((v) => v != null).map((v) => v / 1e9);
  const y = d3.scaleLinear().domain([Math.min(0, d3.min(vals)), d3.max(vals)]).nice().range([H - M.bottom, M.top]);
  const every = Math.ceil(rows.length / Math.max(2, Math.floor((W - M.left) / 48)));
  svg.append('g').attr('transform', `translate(0,${H - M.bottom})`).call(d3.axisBottom(x).tickValues(rows.map((d) => d.end).filter((_, i) => (rows.length - 1 - i) % every === 0)).tickFormat(frQ).tickSizeOuter(0));
  svg.append('g').attr('transform', `translate(${M.left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => ccy + d3.format(',~f')(v) + 'B').tickSize(-(W - M.left - M.right))).call((a) => a.select('.domain').remove());
  svg.append('line').attr('x1', M.left).attr('x2', W - M.right).attr('y1', y(0)).attr('y2', y(0)).style('stroke', 'var(--cds-chart-axis)');
  keys.forEach(([k, , ci]) => {
    const pts = rows.filter((d) => d[k] != null);
    svg.append('path').attr('d', d3.line().x((d) => x(d.end)).y((d) => y(d[k] / 1e9))(pts)).attr('fill', 'none').attr('stroke-width', 2).style('stroke', frColor(ci)).attr('stroke-dasharray', k === 'ttm_fcf_sbc' ? '5 3' : null);
  });
  const hit = svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.end) - x.step() / 2).attr('width', x.step()).attr('y', M.top).attr('height', H - M.top - M.bottom).attr('fill', 'transparent');
  const b = (v) => (v == null ? 'N/A' : ccy + (v / 1e9).toFixed(1) + 'B');
  frTip(el, svg, W, hit, (d) => ['4 quarters to ' + frDay(d.end), 'Net income ' + b(d.ttm_net), 'Spare cash ' + b(d.ttm_fcf), 'After stock pay ' + b(d.ttm_fcf_sbc), 'Capital spending ' + (d.ttm_capex_pct == null ? 'N/A' : d.ttm_capex_pct.toFixed(1) + '% of revenue')]);
});

dash.draw('psChart', (el) => {
  const v = dash.data('co_valuation');
  el.classList.toggle('dash-skeleton', v.status === 'loading');
  if (frPick() === 'tsm') { frEmpty(el, 'TSMC\'s valuation history needs US$-to-NT$ exchange rates, which Claude will add on the next refresh.'); return; }
  const r = frRow();
  const all = v.status === 'ok' && v.data ? v.data.filter((d) => d.id === frPick()) : [];
  const rows = all.slice(-61);
  if (!rows.length || !r) { if (v.status === 'ok') frEmpty(el, 'No valuation data.'); else el.replaceChildren(); return; }
  const parse = d3.utcParse('%Y-%m-%d');
  const pts = rows.map((d) => ({ t: parse(d.date), v: d.ps, d }));
  const sorted = pts.map((p) => p.v).sort((a, b) => a - b);
  const q25 = d3.quantileSorted(sorted, 0.25), q75 = d3.quantileSorted(sorted, 0.75);
  const H = 280, M = { top: 16, right: 16, bottom: 28, left: 48 };
  const { svg, W } = frSvg(el, H, 'Line chart of monthly price-to-sales over 5 years with the middle-half band and median');
  const x = d3.scaleUtc().domain(d3.extent(pts, (p) => p.t)).range([M.left, W - M.right]);
  const y = d3.scaleLinear().domain([0, d3.max(pts, (p) => p.v) * 1.08]).nice().range([H - M.bottom, M.top]);
  const s21 = parse('2021-01-01'), e21 = parse('2021-12-31');
  if (x.domain()[0] < e21) svg.append('rect').attr('x', x(Math.max(+s21, +x.domain()[0]))).attr('width', Math.max(0, x(e21) - x(Math.max(+s21, +x.domain()[0])))).attr('y', M.top).attr('height', H - M.top - M.bottom).style('fill', 'var(--cds-chart-grid)').style('opacity', 0.6);
  svg.append('rect').attr('x', M.left).attr('width', W - M.left - M.right).attr('y', y(q75)).attr('height', y(q25) - y(q75)).style('fill', frColor(0)).style('opacity', 0.12);
  svg.append('g').attr('transform', `translate(0,${H - M.bottom})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.floor((W - M.left) / 80))).tickFormat(d3.utcFormat('%Y')).tickSizeOuter(0));
  svg.append('g').attr('transform', `translate(${M.left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => v + '×').tickSize(-(W - M.left - M.right))).call((a) => a.select('.domain').remove());
  svg.append('line').attr('x1', M.left).attr('x2', W - M.right).attr('y1', y(r.ps_median)).attr('y2', y(r.ps_median)).style('stroke', 'var(--cds-chart-reference)').attr('stroke-dasharray', '4 4');
  svg.append('text').attr('class', 'fr-lbl').attr('x', W - M.right).attr('y', y(r.ps_median) - 4).attr('text-anchor', 'end').text('median ' + r.ps_median.toFixed(2) + '×');
  if (x.domain()[0] < e21) svg.append('text').attr('class', 'fr-lbl').attr('x', x(Math.max(+s21, +x.domain()[0])) + 4).attr('y', M.top + 12).text('2021');
  svg.append('path').attr('d', d3.line().x((p) => x(p.t)).y((p) => y(p.v))(pts)).attr('fill', 'none').attr('stroke-width', 2).style('stroke', frColor(0));
  const last = pts[pts.length - 1];
  svg.append('circle').attr('cx', x(last.t)).attr('cy', y(last.v)).attr('r', 5).style('fill', frColor(0));
  svg.append('text').attr('class', 'fr-lbl').attr('x', x(last.t) - 8).attr('y', y(last.v) + 16).attr('text-anchor', 'end').text('now ' + last.v.toFixed(2) + '×');
  const hit = svg.append('g').selectAll('rect').data(pts).join('rect').attr('x', (p) => x(p.t) - (W - M.left - M.right) / pts.length / 2).attr('width', (W - M.left - M.right) / pts.length).attr('y', M.top).attr('height', H - M.top - M.bottom).attr('fill', 'transparent');
  frTip(el, svg, W, hit, (p) => [frDay(p.d.date), 'Price-to-sales ' + p.v.toFixed(2) + '×', 'Share price US$' + p.d.price.toFixed(2), 'Revenue growth then ' + frSign(p.d.ttm_growth)]);
});

dash.draw('riskBody', (tbody) => {
  const r = dash.data('risk');
  if (r.status !== 'ok' || !r.data || !r.data.length) {
    const tr = document.createElement('tr'); const t = document.createElement('td'); t.colSpan = 6; t.className = 'fr-mute';
    t.textContent = r.status === 'error' ? 'The price data didn\'t load.' : '—';
    tr.appendChild(t); tbody.replaceChildren(tr); return;
  }
  const cell = (row, field, text, cls, note) => {
    const t = document.createElement('td');
    const s = document.createElement('span'); s.className = 'fr-n' + (cls ? ' ' + cls : '');
    if (field) { s.dataset.source = 'risk'; s.dataset.field = field; s.dataset.where = 'id=' + row.id; }
    s.textContent = text; t.appendChild(s);
    if (note) { const sm = document.createElement('small'); sm.textContent = note; t.appendChild(sm); }
    return t;
  };
  tbody.replaceChildren(...r.data.map((d) => {
    const tr = document.createElement('tr'); tr.dataset.key = d.id;
    const n = document.createElement('td'); n.textContent = d.fund;
    const since = document.createElement('small'); since.textContent = 'data from ' + frDate(d.data_start); n.appendChild(since);
    tr.appendChild(n);
    if (d.current_drop == null) { const t = document.createElement('td'); t.colSpan = 5; t.className = 'fr-mute'; t.textContent = 'Not enough history.'; tr.appendChild(t); return tr; }
    const down = d.current_drop < -0.05;
    tr.appendChild(cell(d, 'current_drop', down ? frSign(d.current_drop) : 'At its high', down ? 'fr-neg' : 'fr-pos', down ? 'high was ' + frDate(d.current_peak_date) + ', ' + d.current_months_down + ' months ago' : null));
    let txt, note;
    if (!down || d.current_drop > -10) { txt = 'Not a meaningful fall'; note = 'within 10% of its high'; }
    else if (d.prior_as_deep === 0) { txt = 'No'; note = 'deepest fall since ' + frDate(d.data_start) + ', so there is no earlier recovery to go by'; }
    else { txt = d.prior_as_deep === 1 ? 'Once' : d.prior_as_deep + ' times'; note = 'got back to its high in ' + d.prior_recovery_months + ' months'; }
    tr.appendChild(cell(d, 'prior_as_deep', txt, '', note));
    const deepIsNow = d.deepest_recovered === false;
    tr.appendChild(cell(d, 'deepest_drop', frSign(d.deepest_drop), 'fr-neg', frDate(d.deepest_date) + (deepIsNow ? ', the current fall' : ', since recovered')));
    tr.appendChild(cell(d, 'vol_vs_xeqt', d.id === 'xeqt' ? '1.0×' : d.vol_vs_xeqt.toFixed(1) + '×', '', d.id === 'xeqt' ? 'about ±' + Math.round(d.vol) + '% in a typical year' : d.vol_label + '; about ±' + Math.round(d.vol) + '% in a typical year'));
    if (d.id === 'xeqt') tr.appendChild(cell(d, null, '—', 'fr-mute', 'the reference'));
    else {
      const how = d.corr < 0.3 ? 'mostly moves on its own' : d.corr < 0.6 ? 'partly follows the market' : 'closely follows the market';
      tr.appendChild(cell(d, 'beta', d.beta.toFixed(2) + '×', '', 'when XEQT moves 1%, it has typically moved ' + d.beta.toFixed(1) + '%; ' + how + ' (correlation ' + d.corr.toFixed(2) + ')'));
    }
    return tr;
  }));
});

dash.draw('weights', (el) => {
  if (el.querySelector('input')) return;
  const w = dash.params().w || {};
  el.replaceChildren(...frHold.map((h) => {
    const l = document.createElement('label');
    const t = document.createElement('span'); t.textContent = h.name;
    const inp = document.createElement('input');
    inp.type = 'number'; inp.min = '0'; inp.max = '100'; inp.step = '0.5'; inp.inputMode = 'decimal';
    inp.dataset.id = h.id; inp.setAttribute('aria-label', h.name + ' target weight, %');
    inp.value = w[h.id] != null ? w[h.id] : '';
    inp.placeholder = '0';
    inp.addEventListener('change', () => {
      const next = {};
      el.querySelectorAll('input[data-id]').forEach((i) => { const v = Number(i.value); if (i.value !== '' && isFinite(v) && v > 0) next[i.dataset.id] = Math.min(100, v); });
      dash.setParams({ w: next });
    });
    l.append(t, inp);
    return l;
  }));
});

dash.draw('shareSummary', (el) => {
  const s = dash.data('risk_share');
  const rows = s.status === 'ok' && Array.isArray(s.data) ? s.data : [];
  if (!rows.length) { el.textContent = 'Enter your target weights above to see which holdings drive your portfolio\'s ups and downs.'; return; }
  if (rows[0].share == null) { el.textContent = 'There isn\'t enough shared price history for the holdings entered (need at least 24 months in common).'; return; }
  const total = rows.reduce((a, r) => a + r.weight, 0);
  const gq = dash.data('risk_groups');
  const groups = gq.status === 'ok' && Array.isArray(gq.data) ? gq.data : [];
  const ps = [];
  const p1 = document.createElement('p');
  const b = document.createElement('b'); b.textContent = 'What it adds up to'; p1.appendChild(b); ps.push(p1);
  const vol = document.createElement('p');
  const xv = dash.data('risk');
  const xrow = xv.status === 'ok' && xv.data ? xv.data.find((r) => r.id === 'xeqt') : null;
  const pv = document.createElement('span'); pv.dataset.source = 'risk_share'; pv.dataset.field = 'port_vol'; pv.dataset.row = '0'; pv.textContent = '±' + rows[0].port_vol.toFixed(1) + '%';
  const xs = document.createElement('span'); if (xrow) { xs.dataset.source = 'risk'; xs.dataset.field = 'vol'; xs.dataset.where = 'id=xeqt'; xs.textContent = '±' + xrow.vol.toFixed(1) + '%'; }
  vol.append(document.createTextNode('With these weights' + (rows[0].cash > 0 ? ' (' + rows[0].cash.toFixed(1) + '% left as cash)' : '') + ', the portfolio would typically swing about '), pv, document.createTextNode(' in a year'));
  if (xrow) vol.append(document.createTextNode(', against '), xs, document.createTextNode(' for XEQT on its own.')); else vol.append(document.createTextNode('.'));
  ps.push(vol);
  groups.forEach((g) => ps.push(frPara('risk_groups', 'grp=' + g.grp, [g.grp + ': ', ['weight', g.weight.toFixed(1) + '%'], ' of the money, ', ['share', g.share.toFixed(1) + '%'], ' of the ups and downs (', ['how', g.how], ').'])));
  if (Math.abs(total - 100) > 0.5 && total > 100) { const p = document.createElement('p'); p.className = 'fr-neg'; p.textContent = 'The weights add up to ' + total.toFixed(1) + '%, more than 100%.'; ps.push(p); }
  el.replaceChildren(...ps);
});

dash.draw('shareLegend', (el) => {
  el.replaceChildren(...[['Share of the money', 'var(--cds-chart-grid)'], ['Share of the ups and downs', frColor(0)]].map(([t, c]) => { const s = document.createElement('span'); const sw = document.createElement('span'); sw.className = 'fr-sw'; sw.style.background = c; s.append(sw, document.createTextNode(t)); return s; }));
});

dash.draw('shareChart', (el) => {
  const s = dash.data('risk_share');
  const rows = s.status === 'ok' && Array.isArray(s.data) ? s.data.filter((r) => r.weight > 0 && r.share != null) : [];
  if (!rows.length) { el.replaceChildren(); return; }
  rows.sort((a, b) => b.share - a.share);
  const rowH = 26, M = { top: 6, right: 56, bottom: 22, left: 130 };
  const H = M.top + M.bottom + rows.length * rowH;
  const { svg, W } = frSvg(el, H, 'Bar chart comparing each holding\'s share of the money with its share of the portfolio\'s ups and downs');
  const x = d3.scaleLinear().domain([Math.min(0, d3.min(rows, (d) => d.share)), d3.max(rows, (d) => Math.max(d.share, d.weight))]).nice().range([M.left, W - M.right]);
  const y = d3.scaleBand().domain(rows.map((d) => d.id)).range([M.top, H - M.bottom]).padding(0.2);
  svg.append('g').attr('transform', `translate(0,${H - M.bottom})`).call(d3.axisBottom(x).ticks(5).tickFormat((v) => v + '%').tickSize(-(H - M.top - M.bottom))).call((a) => a.select('.domain').remove());
  svg.append('g').selectAll('text').data(rows).join('text').attr('class', 'fr-lbl').attr('x', M.left - 8).attr('y', (d) => y(d.id) + y.bandwidth() / 2 + 4).attr('text-anchor', 'end').text((d) => d.fund);
  svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', x(0)).attr('y', (d) => y(d.id)).attr('height', y.bandwidth() / 2 - 1).attr('width', (d) => Math.max(1, x(d.weight) - x(0))).style('fill', 'var(--cds-chart-grid)');
  const bars = svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(Math.min(0, d.share))).attr('y', (d) => y(d.id) + y.bandwidth() / 2).attr('height', y.bandwidth() / 2).attr('width', (d) => Math.max(1, Math.abs(x(d.share) - x(0)))).style('fill', frColor(0));
  svg.append('g').selectAll('text.v').data(rows).join('text').attr('class', 'fr-lbl').attr('x', (d) => x(Math.max(d.share, d.weight)) + 4).attr('y', (d) => y(d.id) + y.bandwidth() / 2 + 4).text((d) => d.share.toFixed(1) + '%');
  frTip(el, svg, W, bars, (d) => [d.fund, d.weight.toFixed(1) + '% of the money', d.share.toFixed(1) + '% of the ups and downs']);
});
