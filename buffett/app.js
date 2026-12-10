/* app.js — renders the Buffett review page from data/buffett.json using calc.js (BF). */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let D = null;

  const DEF = { rsel: 'y10', r: null, g: 2, mos: 35, capex: 'da', sbc: 'cost', base: 'ttm', model: 'two', co: 'googl', g1: {} };
  let S = {};

  // ---------- state in the URL hash ----------
  const readHash = () => {
    const h = location.hash.replace(/^#/, '');
    if (!h.startsWith('s=')) return {};
    try { return JSON.parse(decodeURIComponent(h.slice(2))) || {}; } catch (e) { return {}; }
  };
  const writeHash = () => {
    const diff = {};
    Object.keys(S).forEach((k) => { if (JSON.stringify(S[k]) !== JSON.stringify(DEF[k])) diff[k] = S[k]; });
    try { history.replaceState(null, '', Object.keys(diff).length ? '#s=' + encodeURIComponent(JSON.stringify(diff)) : location.pathname); } catch (e) { /* ignore */ }
  };

  // ---------- formatting ----------
  const sym = (c) => (c.ccy === 'CAD' ? 'C$' : '$');
  const money = (v, c, d = 2) => (v === null || v === undefined || !isFinite(v) ? '—' : (v < 0 ? '−' : '') + sym(c) + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));
  const big = (v, c) => {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    const a = Math.abs(v), s = v < 0 ? '−' : '';
    return a >= 1000 ? s + sym(c) + (a / 1000).toLocaleString('en-US', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + 'B' : s + sym(c) + a.toLocaleString('en-US', { maximumFractionDigits: 0 }) + 'M';
  };
  const pct = (v, d = 1) => (v === null || v === undefined || !isFinite(v) ? '—' : (v < 0 ? '−' : '') + Math.abs(v).toFixed(d) + '%');
  const fy = (s) => (s && /^\d{4}/.test(s) ? 'FY' + s.slice(0, 4) : s);
  const mark = (v) => (v === null || v === undefined ? '<span class="mute" aria-label="no data">–</span>' : v ? '<span class="ok" aria-label="pass">✓</span>' : '<span class="bad" aria-label="fail">✗</span>');

  const rate = () => (S.rsel === 'custom' ? S.r : D.meta.treasury[S.rsel]);
  const opts = () => ({ r: rate(), g: S.g, mos: S.mos, capex: S.capex, sbcCost: S.sbc === 'cost', base: S.base, model: S.model, g1: S.g1 });
  const capexName = { da: 'D&A as maintenance capex', greenwald: 'Greenwald maintenance capex', all: 'all capex' };

  // ---------- controls ----------
  function initControls() {
    const t = D.meta.treasury;
    $('c-rsel').innerHTML = `<option value="y10">10-year ${t.y10.toFixed(2)}%</option><option value="y30">30-year ${t.y30.toFixed(2)}%</option><option value="custom">Custom</option>`;
    $('c-co').innerHTML = D.companies.map((c) => `<option value="${c.id}">${esc(c.name)} (${c.sym})</option>`).join('');
    const bind = (id, key, isNum) => $(id).addEventListener('change', (e) => {
      const v = isNum ? parseFloat(e.target.value) : e.target.value;
      if (isNum && !isFinite(v)) return;
      S[key] = v; if (key === 'r') S.rsel = 'custom';
      update();
    });
    bind('c-rsel', 'rsel'); bind('c-r', 'r', true); bind('c-g', 'g', true); bind('c-mos', 'mos', true);
    bind('c-capex', 'capex'); bind('c-sbc', 'sbc'); bind('c-base', 'base'); bind('c-model', 'model'); bind('c-co', 'co');
    $('co-chips').innerHTML = D.companies.map((c) => `<button type="button" data-co="${c.id}" aria-pressed="false">${esc(c.sym)}</button>`).join('');
    $('co-chips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.co = b.dataset.co; update(); });
    $('c-reset').addEventListener('click', () => { S = JSON.parse(JSON.stringify(DEF)); update(); });
    $('t-value').addEventListener('change', (e) => {
      const id = e.target.dataset && e.target.dataset.g1;
      if (!id) return;
      const v = parseFloat(e.target.value);
      if (!isFinite(v)) return;
      const c = D.companies.find((x) => x.id === id);
      if (v === c.g1) delete S.g1[id]; else S.g1[id] = v;
      S.g1 = Object.assign({}, S.g1);
      update();
    });
  }
  function syncControls() {
    $('c-rsel').value = S.rsel; $('c-r').value = rate(); $('c-g').value = S.g; $('c-mos').value = S.mos;
    $('c-capex').value = S.capex; $('c-sbc').value = S.sbc; $('c-base').value = S.base; $('c-model').value = S.model; $('c-co').value = S.co;
    [...$('co-chips').children].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.co === S.co)));
  }

  // ---------- value table ----------
  function verdict(c, v) {
    if (!v.ok || v.ivps === null) return '<span class="mute">No value</span>';
    if (v.base.oe <= 0) return '<span class="bad">Owner earnings negative</span>';
    if (c.price <= v.buyBelow) return '<span class="ok">Below buy price</span>';
    if (c.price <= v.ivps) return 'Below value, thin margin';
    return '<span class="bad">Above value</span>';
  }
  function renderValue() {
    const o = opts();
    const r = o.r;
    $('value-sub').innerHTML = `Discount rate ${pct(r, 2)}, growth after year 10 ${pct(S.g, 2)}, ${capexName[S.capex]}, stock pay ${S.sbc === 'cost' ? 'counted as a cost' : 'added back'}, ${S.base === 'ttm' ? 'last 12 months' : '3-year average'} owner earnings. Buy price = value × (1 − ${S.mos}% margin of safety), using the ${S.model === 'two' ? '10-year projection' : 'perpetuity shortcut'}. Edit the growth column to change a company's years 1–10.`;
    const head = `<thead><tr><th>Company</th><th>Price<br>${esc(D.meta.price_date.slice(5).replace('-', '/'))}</th><th>Owner earnings<br>per share</th><th>Earnings yield<br>vs ${pct(r, 2)} bond</th><th>Growth the price<br>implies (forever)</th><th>Growth<br>yrs 1–10 %</th><th>Value: OE ÷ (r − g)</th><th>Value: 10-yr<br>projection</th><th>Buy below</th><th>Discount to<br>value now</th><th>Verdict</th></tr></thead>`;
    const rows = D.companies.map((c) => {
      const v = BF.value(c, o);
      const tag = c.pile === 'hard' ? '<span class="bf-tag" title="Hard to predict in Buffett\'s sense">too hard?</span>' : '';
      const ny = v.ok ? v.oeYield : null;
      return `<tr><td><b>${esc(c.name)}</b>${tag}<small>${c.sym}${c.oe_override ? ' · free cash flow, 0% growth' : ''}</small></td>
        <td>${money(c.price, c)}</td>
        <td>${v.ok ? money(v.oeps, c) : '—'}<small>${v.ok ? big(v.base.oe, c) + ' total' : 'no data'}</small></td>
        <td class="${ny === null ? '' : ny >= r ? 'ok' : 'bad'}">${pct(ny)}</td>
        <td>${v.ok ? pct(v.impliedG) : '—'}</td>
        <td>${c.oe_override ? '<span class="mute">0</span>' : `<input class="bf-in" type="number" step="1" min="-10" max="30" value="${v.g1}" data-g1="${c.id}" aria-label="${esc(c.name)} growth years 1 to 10">`}</td>
        <td>${v.ok ? money(v.perpPS, c) : '—'}</td>
        <td>${v.ok ? money(v.twoPS, c) : '—'}</td>
        <td><b>${v.ok ? money(v.buyBelow, c) : '—'}</b></td>
        <td class="${v.mosNow === null || v.mosNow === undefined ? '' : v.mosNow >= S.mos ? 'ok' : v.mosNow < 0 ? 'bad' : ''}">${v.ok && v.mosNow !== null ? pct(v.mosNow, 0) : '—'}</td>
        <td class="bf-verdict">${verdict(c, v)}</td></tr>`;
    }).join('');
    $('t-value').innerHTML = head + '<tbody>' + rows + '</tbody>';
  }

  // ---------- owner earnings detail ----------
  function renderDetail() {
    const c = D.companies.find((x) => x.id === S.co) || D.companies[0];
    const o = opts();
    $('co-note').textContent = c.note;
    const b = BF.baseOE(c, o);
    const period = S.base === 'ttm' ? c.ttm.fy.replace('TTM to ', 'last 12 months to ') : 'average of ' + c.annual.slice(-3).map((r) => fy(r.fy)).join(', ');
    $('oe-h').textContent = `Build-up, ${period}`;
    const L = (label, v, note, cls) => `<tr class="${cls || ''}"><td>${label}${note ? `<small>${note}</small>` : ''}</td><td>${big(v, c)}</td></tr>`;
    if (c.oe_override) {
      $('t-oe').innerHTML = '<tbody>' + L('Owner earnings used', c.oe_override, 'Free cash flow from the Fundamentals page; statements are not usable here (see the note above).', 'total') + '</tbody>';
      $('t-maint').innerHTML = '<tbody><tr><td class="mute">Not estimated for this company.</td></tr></tbody>';
    } else if (!b) {
      $('t-oe').innerHTML = '<tbody><tr><td class="mute">Missing statement lines for this period.</td></tr></tbody>';
      $('t-maint').innerHTML = '';
    } else {
      $('t-oe').innerHTML = '<tbody>' +
        L('Net income', b.ni) +
        L('+ Depreciation &amp; amortization', b.da) +
        L('± Other non-cash items &amp; working capital', b.other, 'Operating cash flow minus the lines above and stock pay: investment gains, deferred taxes, receivables, inventory, payables.') +
        L(S.sbc === 'cost' ? '+ Stock-based pay (not added back)' : '+ Stock-based pay added back', b.sbcBack, S.sbc === 'cost' ? `${big(b.sbc, c)} of stock pay treated as a real cost, as Buffett argues.` : 'Treated as non-cash; owners are diluted instead.') +
        L('− Maintenance capex', -b.m, capexName[S.capex] + '; total capex was ' + big(b.capex, c) + '.') +
        L('= Owner earnings', b.oe, `${money(b.oe / c.ttm.shares, c)} per share on ${c.ttm.shares.toLocaleString('en-US', { maximumFractionDigits: 0 })}M shares`, 'total') + '</tbody>';
      const sbcCost = S.sbc === 'cost' ? b.sbc : 0;
      const ocf = b.ni + b.da + b.other + b.sbc;
      const ratio = BF.ppeRatio(c);
      const mrow = (k, label, note) => {
        const m = b.maint[k];
        const oe = m === null || m === undefined ? null : ocf - sbcCost - m;
        return `<tr${k === S.capex ? ' class="total"' : ''}><td>${label}<small>${note}</small></td><td>${big(m, c)}</td><td>${big(oe, c)}</td><td>${oe === null ? '—' : money(oe / c.ttm.shares, c)}</td></tr>`;
      };
      $('t-maint').innerHTML = `<thead><tr><th>Method</th><th>Maintenance capex</th><th>Owner earnings</th><th>Per share</th></tr></thead><tbody>` +
        mrow('da', 'D&amp;A proxy', 'Spending that matches what wears out each year.') +
        mrow('greenwald', 'Greenwald', ratio === null ? 'No PP&amp;E history.' : `Capex minus growth capex (${ratio.toFixed(2)} × revenue growth ≈ ${big(b.growthCapex, c)}), never below D&amp;A unless total capex is lower.`) +
        mrow('all', 'All capex', 'Strictest: owner earnings = free cash flow.') + '</tbody>';
    }
    renderBridge(c, b, period);
    renderHistory(c, o);
    renderSens(c, o);
  }

  // Waterfall: each line moves a running total from net income to owner earnings.
  function renderBridge(c, b, period) {
    $('bridge-h').textContent = `${c.name}: from net income to owner earnings, ${period}`;
    if (c.oe_override || !b) {
      $('bridge').innerHTML = '';
      $('bridge-note').textContent = c.oe_override ? 'Not shown: this company is valued on free cash flow because its statements are not usable here (see the note above).' : 'Missing statement lines for this period.';
      return;
    }
    const rows = [
      ['Net income', b.ni],
      ['+ Depreciation & amortization', b.da],
      ['± Other non-cash & working capital', b.other],
      [S.sbc === 'cost' ? 'Stock pay (counted as a cost)' : '+ Stock pay added back', b.sbcBack, S.sbc === 'cost'],
      ['− Maintenance capex', -b.m],
    ];
    let run = 0;
    const pts = [0];
    rows.forEach((r) => { run += r[1]; pts.push(run); });
    const lo = Math.min(0, ...pts), hi = Math.max(0, ...pts), span = hi - lo || 1;
    const x = (v) => (v - lo) / span * 100;
    const bar = (a, z, col) => `<div class="bar"><i class="zero" style="left:${x(0)}%"></i><span style="left:${x(Math.min(a, z))}%;width:${Math.max(0.6, Math.abs(x(z) - x(a)))}%;background:${col}"></span></div>`;
    run = 0;
    $('bridge').innerHTML = rows.map((r) => {
      const a = run, z = run + r[1];
      run = z;
      const v = r[2] ? 'not added' : big(r[1], c);
      return `<div class="bf-br"><span>${esc(r[0])}</span>${r[2] ? '<div class="bar"><i class="zero" style="left:' + x(0) + '%"></i></div>' : bar(a, z, r[1] < 0 ? 'var(--color-bad)' : 'var(--color-ok)')}<span class="v">${v}</span></div>`;
    }).join('') + `<div class="bf-br tot"><span>= Owner earnings</span>${bar(0, run, 'var(--color-fg)')}<span class="v">${big(run, c)}</span></div>`;
    const sh = c.ttm.shares;
    $('bridge-note').innerHTML = `${money(run / sh, c)} per share vs ${money(b.ni / sh, c)} of net income per share. Green adds cash, red takes it away. ` +
      (S.sbc === 'cost' ? `${big(b.sbc, c)} of stock pay is treated as a real cost, so it isn't added back. ` : '') +
      `"Other" is ${big(b.other, c)}: ${b.other < 0 ? 'less cash came in than reported profit (paper gains, working capital tied up)' : 'more cash came in than reported profit'}. Follows the capex, stock-pay and base-year settings above.`;
  }

  function renderHistory(c, o) {
    const el = $('hist');
    el.innerHTML = '';
    const data = c.oe_override ? [] : BF.history(c, o).filter((d) => d.ni !== null || d.oe !== null);
    const cs = getComputedStyle(document.documentElement);
    const col = { ni: cs.getPropertyValue('--series-1').trim(), oe: cs.getPropertyValue('--series-2').trim() };
    $('hist-legend').innerHTML = data.length ? `<span><i class="bf-sw" style="background:${col.ni}"></i>Net income per share</span><span><i class="bf-sw" style="background:${col.oe}"></i>Owner earnings per share</span>` : '';
    if (!data.length) { el.innerHTML = '<p class="mute" style="padding:var(--cds-pad-lg) 0">No statement history for this company.</p>'; return; }
    const W = el.clientWidth || 480, H = 240, m = { t: 10, r: 8, b: 26, l: 52 };
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', `Net income and owner earnings per share, ${c.name}`);
    const x0 = d3.scaleBand().domain(data.map((d) => d.fy)).range([m.l, W - m.r]).paddingInner(0.25).paddingOuter(0.1);
    const x1 = d3.scaleBand().domain(['ni', 'oe']).range([0, x0.bandwidth()]).padding(0.08);
    const vals = data.flatMap((d) => [d.ni, d.oe]).filter((v) => v !== null);
    const y = d3.scaleLinear().domain([Math.min(0, d3.min(vals)), Math.max(0, d3.max(vals))]).nice().range([H - m.b, m.t]);
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat((v) => sym(c) + d3.format(',.2~f')(v))).call((g) => g.select('.domain').remove());
    svg.append('g').attr('transform', `translate(0,${y(0)})`).call(d3.axisBottom(x0).tickSize(0).tickFormat((d) => "'" + d.slice(2, 4))).call((g) => g.selectAll('text').attr('dy', '1em').attr('transform', `translate(0,${H - m.b - y(0)})`));
    const tip = d3.select(el).append('div').attr('class', 'bf-tip').style('display', 'none');
    const bar = (v, x, w) => {
      // rounded data-end anchored to the zero line
      const r = Math.min(4, w / 2, Math.abs(y(v) - y(0)));
      const y0 = y(0), y1 = y(v);
      if (v >= 0) return `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`;
      return `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`;
    };
    const g = svg.append('g');
    data.forEach((d) => {
      ['ni', 'oe'].forEach((k) => {
        if (d[k] === null) return;
        g.append('path').attr('d', bar(d[k], x0(d.fy) + x1(k), x1.bandwidth())).attr('fill', col[k]);
      });
      g.append('rect').attr('x', x0(d.fy)).attr('width', x0.bandwidth()).attr('y', m.t).attr('height', H - m.t - m.b).attr('fill', 'transparent')
        .on('mousemove', (e) => {
          const [px, py] = d3.pointer(e, el);
          tip.style('display', null).style('left', Math.min(px + 12, W - 190) + 'px').style('top', py + 'px')
            .html(`<div style="color:var(--cds-text-secondary);margin-bottom:4px">${fy(d.fy)}</div>Net income ${money(d.ni, c)}<br>Owner earnings ${money(d.oe, c)}`);
        })
        .on('mouseleave', () => tip.style('display', 'none'));
    });
    const zero = svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', 'var(--cds-chart-axis)');
    zero.lower(); g.raise();
  }

  function renderSens(c, o) {
    const b = BF.baseOE(c, o);
    const sh = c.ttm.shares;
    if (!b || !(b.oe > 0) || !sh) { $('t-sens').innerHTML = '<tbody><tr><td class="mute">Owner earnings are not positive, so there is no value to show.</td></tr></tbody>'; $('sens-sub').textContent = ''; return; }
    const r0 = o.r, gs = [0, 1, 2, 3, 4];
    const rs = [r0 - 1, r0 - 0.5, r0, r0 + 0.5, r0 + 1, r0 + 2];
    $('sens-sub').innerHTML = `${money(b.oe / sh, c)} of owner earnings per share ÷ (r − g). <b>Bold</b> = today's price ${money(c.price, c)} is at or below the buy price with a ${S.mos}% margin of safety. Outlined = your current settings.`;
    let h = '<thead><tr><th>r \\ g</th>' + gs.map((g) => `<th>${g}%</th>`).join('') + '</tr></thead><tbody>';
    rs.forEach((r) => {
      h += `<tr><td>${pct(r, 2)}</td>` + gs.map((g) => {
        const v = BF.perpetuity(b.oe, r, g);
        const ps = v === null ? null : v / sh;
        const hit = ps !== null && c.price <= ps * (1 - S.mos / 100);
        const cur = Math.abs(r - r0) < 1e-9 && g === S.g;
        return `<td class="${hit ? 'hit ok' : ''}${cur ? ' cur' : ''}">${ps === null ? '—' : money(ps, c, ps >= 100 ? 0 : 2)}</td>`;
      }).join('') + '</tr>';
    });
    $('t-sens').innerHTML = h + '</tbody>';
  }

  // ---------- quality checks ----------
  function renderQuality() {
    const cols = [
      ['roe', 'Return on equity', 'avg ≥15%, ≥15% in 8 of 10 yrs', (q) => `${pct(q.roeAvg)} avg<small>${q.roeYears15} of ${q.roeN} yrs ≥15%, low ${pct(q.roeMin, 0)}</small>`],
      ['predict', 'Predictable earnings', 'no losses, profit up 7 of 9 yrs', (q) => `${q.lossYears} loss yrs<small>up in ${q.niUp} of ${q.niCmp} yrs</small>`],
      ['debt', 'Debt', 'repayable from ≤4 yrs of profit', (q, c) => `${q.debtYears === null ? '—' : q.debtYears.toFixed(1) + ' yrs'}<small>debt ${big(q.debt, c)}, cash ${big(q.cash, c)}</small>`],
      ['cover', 'Interest cover', 'operating profit ≥10× interest', (q) => `${q.cover === null ? '—' : q.cover.toFixed(0) + '×'}<small>last 12 months</small>`],
      ['moat', 'Moat signal', 'gross margin ≥40%, range ≤10 pts (5 yrs)', (q) => `${pct(q.gmAvg)}<small>range ${q.gmRange === null ? '—' : q.gmRange.toFixed(1) + ' pts'}</small>`],
      ['capex', 'Capital-light', 'capex ≤50% of profit (5 yrs)', (q) => `${pct(q.capexToNi, 0)}<small>of net income</small>`],
      ['shares', 'Share count', 'flat or shrinking over 10 yrs', (q) => `${q.shareChg === null ? '—' : (q.shareChg > 0 ? '+' : '') + pct(q.shareChg)}`],
      ['dollar', '$1 test', 'market value added ≥ profit retained (5 yrs)', (q, c) => q.dollar ? `${q.dollar.ratio === null ? '—' : (q.dollar.ratio < 0 ? '−$' : '$') + Math.abs(q.dollar.ratio).toFixed(2)}<small>per $1 retained since ${fy(q.dollar.from)}: ${big(q.dollar.mvAdded, c)} vs ${big(q.dollar.retained, c)}</small>` : '—'],
    ];
    let h = '<thead><tr><th>Company</th><th>Score</th>' + cols.map((x) => `<th title="${esc(x[2])}">${x[1]}<br><span style="font-weight:400">${esc(x[2])}</span></th>`).join('') + '</tr></thead><tbody>';
    D.companies.forEach((c) => {
      const q = BF.quality(c), k = BF.checks(q);
      if (!q) { h += `<tr><td><b>${esc(c.name)}</b><small>${c.sym}</small></td><td class="mute">—</td><td colspan="${cols.length}" class="mute" style="text-align:left">No statement history available.</td></tr>`; return; }
      const vals = Object.values(k).filter((v) => v !== null);
      const score = vals.filter(Boolean).length;
      h += `<tr><td><b>${esc(c.name)}</b><small>${fy(q.from)}–${fy(q.to)}</small></td><td><b>${score}/${vals.length}</b></td>` + cols.map((x) => `<td>${mark(k[x[0]])} ${x[3](q, c)}</td>`).join('') + '</tr>';
    });
    $('t-q').innerHTML = h + '</tbody>';
  }

  function renderMoat() {
    $('moat').innerHTML = D.companies.filter((c) => c.moat).map((c) => `<article><h3>${esc(c.name)}${c.pile === 'hard' ? '<span class="bf-tag">too hard?</span>' : ''}</h3>
      <p><span class="k">Where the moat comes from</span>${esc(c.moat.source)}</p>
      <p><span class="k">Outlook and threats</span>${esc(c.moat.outlook)}</p>
      <p><span class="k">Signs it is eroding or holding</span>${esc(c.moat.watch)}</p></article>`).join('');
    if (D.meta.moat_date) $('moat-sub').textContent += ` Claude's view as of ${D.meta.moat_date}.`;
  }

  function renderStatic() {
    const m = D.meta;
    renderMoat();
    $('bf-meta').textContent = `Prices: close on ${m.price_date}. Treasury yields: ${m.treasury.date} (10-year ${m.treasury.y10}%, 30-year ${m.treasury.y30}%). Statements through each company's latest quarter (Sep or Oct 2026). Prepared ${m.prepared}. Not investment advice.`;
    $('method').innerHTML = [
      '<b>Owner earnings</b> = operating cash flow (net income + D&amp;A + other non-cash items + working-capital changes) − maintenance capex, minus stock-based pay when it is counted as a cost. Owner earnings are after interest and tax, so they belong to shareholders: value is compared straight to market value, without adding cash or subtracting debt.',
      '<b>Maintenance capex</b> is never reported. The D&amp;A proxy assumes spending equal to what wears out; Greenwald\'s method takes total capex minus the capex needed for growth (the company\'s average PP&amp;E-to-revenue ratio over its last five reported years × the rise in revenue). Alphabet, Amazon and TSMC are spending far above depreciation on AI capacity, so their owner earnings swing widely between methods.',
      '<b>Discount rate</b> is the long-term Treasury yield for every company, as Buffett described: no extra for risk. The risk is meant to be handled by only valuing predictable businesses and by the margin of safety.',
      '<b>10-year projection</b>: owner earnings grow at the "years 1–10" rate (Claude\'s conservative defaults, editable), then at g forever. <b>Perpetuity shortcut</b>: today\'s owner earnings ÷ (r − g). With r near 5%, each point of g changes value by a third or more, which the sensitivity table shows.',
      '<b>Growth the price implies</b> = r − owner-earnings yield: the perpetual growth you would need for today\'s price to equal the perpetuity value. If it is above a sensible long-run rate (2–3%), the price already assumes a lot.',
      '<b>Data limits</b>: statements are Alpha Vantage\'s normalised versions of company filings; a few lines are missing in some years (PP&amp;E for recent Alphabet and NVIDIA years, so Greenwald uses earlier years). Debt includes lease liabilities where reported. Alphabet\'s and NVIDIA\'s last-12-months net income include large gains on investments; owner earnings remove them through the cash-flow line. Market values in the $1 test use month-end adjusted prices.',
      '<b>Oil producers</b> (Baytex, Whitecap): valued on current free cash flow at 0% growth and flagged "too hard?", because their earnings track oil prices rather than a predictable business.',
    ].map((s) => `<li>${s}</li>`).join('');
    $('sources').innerHTML = [
      `<b>Statements</b>: ${esc(m.statements)}`,
      `<b>Treasury yields</b>: ${esc(m.treasury.source)}, ${esc(m.treasury.date)}.`,
      `<b>Prices</b>: EODHD end-of-day closes, ${esc(m.price_date)}; month-end history from the Fundamentals page's saved prices.`,
      `<b>Currency</b>: ${esc(m.fx.note)} Rate ${m.fx.usdtwd} NT$ per US$ (EODHD, ${esc(m.fx.date)}).`,
      '<b>Baytex and Whitecap free cash flow</b>: the Fundamentals page\'s company valuation inputs (Nov 30, 2026).',
      '<b>Method</b>: Berkshire Hathaway 1986 shareholder letter (owner earnings); Greenwald et al., <i>Value Investing: From Graham to Buffett and Beyond</i> (maintenance capex).',
    ].map((s) => `<li>${s}</li>`).join('');
  }

  function update() {
    const r = rate();
    const err = !(r > S.g) ? 'The discount rate must be above long-run growth (r > g) for the perpetuity to have a value.' : '';
    $('c-err').hidden = !err; $('c-err').textContent = err;
    syncControls();
    writeHash();
    if (err) return;
    renderValue(); renderDetail(); renderQuality();
  }

  fetch('data/buffett.json', { cache: 'no-cache' }).then((r) => r.json()).then((d) => {
    D = d;
    DEF.r = d.meta.treasury.y10;
    S = Object.assign(JSON.parse(JSON.stringify(DEF)), readHash());
    if (S.rsel !== 'custom') S.r = d.meta.treasury[S.rsel];
    initControls(); renderStatic(); update();
    let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(renderDetail, 150); });
  }).catch((e) => { document.getElementById('bf').insertAdjacentHTML('beforeend', `<p class="bf-err">Could not load data: ${esc(e.message)}</p>`); });
})();
