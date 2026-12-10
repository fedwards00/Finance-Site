/*
 * calc.js — Buffett-style owner earnings, intrinsic value and quality checks.
 * Pure functions over the saved statements in data/buffett.json; no network.
 * Money is in millions of the company's currency (TSMC in US$); shares in millions.
 */
(function (root) {
  'use strict';

  const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);
  const sum = (a) => a.reduce((s, x) => s + x, 0);
  const avg = (a) => (a.length ? sum(a) / a.length : null);

  // Average net PP&E / revenue over the latest five years that report PP&E (Greenwald).
  function ppeRatio(c) {
    const yrs = c.annual.filter((r) => num(r.ppe) && num(r.rev) && r.rev > 0).slice(-5);
    return yrs.length ? avg(yrs.map((r) => r.ppe / r.rev)) : null;
  }

  // Owner earnings for one period. row needs ocf, ni, da, sbc, capex, rev; prevRev for Greenwald.
  function ownerEarnings(row, prevRev, ratio, o) {
    const { ocf, ni, da, capex } = row;
    if ([ocf, ni, da, capex].some((v) => num(v) === null)) return null;
    const sbc = num(row.sbc) || 0;
    const other = ocf - ni - da - sbc; // other non-cash items + working-capital changes
    const growthCapex = ratio !== null && num(prevRev) !== null && num(row.rev) !== null ? ratio * Math.max(0, row.rev - prevRev) : null;
    const maint = {
      da: da,
      greenwald: growthCapex === null ? null : Math.max(Math.min(capex, da), capex - growthCapex),
      all: capex,
    };
    const m = maint[o.capex];
    if (m === null || m === undefined) return null;
    const sbcBack = o.sbcCost ? 0 : sbc;
    return { ni, da, other, sbc, sbcBack, capex, growthCapex, maint, m, oe: ni + da + other + sbcBack - m };
  }

  // Base-year owner earnings: TTM, or the average of the last three fiscal years.
  function baseOE(c, o) {
    if (num(c.oe_override) !== null) return { oe: c.oe_override, override: true };
    const ratio = ppeRatio(c);
    if (o.base === 'avg3') {
      const a = c.annual;
      const parts = [];
      for (let i = a.length - 3; i < a.length; i++) {
        const p = ownerEarnings(a[i], a[i - 1] && a[i - 1].rev, ratio, o);
        if (!p) return null;
        parts.push(p);
      }
      const keys = ['ni', 'da', 'other', 'sbc', 'sbcBack', 'capex', 'm', 'oe'];
      const out = {};
      keys.forEach((k) => (out[k] = avg(parts.map((p) => p[k]))));
      out.maint = {};
      ['da', 'greenwald', 'all'].forEach((k) => (out.maint[k] = avg(parts.map((p) => p.maint[k]))));
      out.growthCapex = avg(parts.map((p) => p.growthCapex || 0));
      return out;
    }
    return ownerEarnings(c.ttm, c.ttm.rev_prev, ratio, o);
  }

  // Two-stage value: 10 years at g1, then perpetuity at g, discounted at r. Rates in %.
  function twoStage(oe, r, g1, g) {
    r /= 100; g1 /= 100; g /= 100;
    if (r <= g) return null;
    let pv = 0, cf = oe;
    for (let t = 1; t <= 10; t++) { cf *= 1 + g1; pv += cf / Math.pow(1 + r, t); }
    return pv + (cf * (1 + g)) / (r - g) / Math.pow(1 + r, 10);
  }
  const perpetuity = (oe, r, g) => (r > g ? oe / ((r - g) / 100) : null);

  function value(c, o) {
    const b = baseOE(c, o);
    const sh = c.ttm.shares;
    if (!b || !num(b.oe) || !sh) return { base: b, ok: false };
    const g1 = num(o.g1[c.id]) !== null ? o.g1[c.id] : c.g1;
    const g = num(c.gT) !== null ? Math.min(c.gT, o.g) : o.g; // oil producers: no long-run growth
    const mcap = c.price * sh;
    const perp = perpetuity(b.oe, o.r, g);
    const two = twoStage(b.oe, o.r, g1, g);
    const iv = (o.model === 'perp' ? perp : two);
    const ivps = iv === null ? null : iv / sh;
    return {
      ok: true, base: b, g1, g, mcap,
      oeps: b.oe / sh,
      oeYield: b.oe / mcap * 100,
      impliedG: o.r - b.oe / mcap * 100, // perpetual growth the price implies
      perpPS: perp === null ? null : perp / sh,
      twoPS: two === null ? null : two / sh,
      ivps,
      buyBelow: ivps === null || ivps <= 0 ? null : ivps * (1 - o.mos / 100),
      mosNow: ivps === null || ivps <= 0 ? null : (1 - c.price / ivps) * 100,
    };
  }

  // Buffett-style quality checks over the last ten fiscal years.
  function quality(c) {
    const a = c.annual.slice(-10);
    if (!a.length) return null;
    const last3 = a.slice(-3);
    const roe = a.map((r) => (num(r.ni) !== null && r.equity > 0 ? r.ni / r.equity * 100 : null)).filter((v) => v !== null);
    const gm = a.slice(-5).map((r) => (r.gp && r.rev ? r.gp / r.rev * 100 : null)).filter((v) => v !== null);
    const nis = a.map((r) => r.ni);
    let up = 0, cmp = 0;
    for (let i = 1; i < nis.length; i++) if (num(nis[i]) !== null && num(nis[i - 1]) !== null) { cmp++; if (nis[i] > nis[i - 1]) up++; }
    const avgNi3 = avg(last3.map((r) => r.ni));
    const lastBS = c.ttm.debt !== undefined ? c.ttm : a[a.length - 1];
    const t = c.ttm;
    const debt = num(lastBS.debt), cash = num(lastBS.cash);
    const opTTM = num(t.op), intTTM = num(t.intexp);
    const capex5 = sum(a.slice(-5).map((r) => r.capex || 0)), ni5 = sum(a.slice(-5).map((r) => r.ni || 0));
    const sh0 = a[0].shares, sh1 = t.shares || a[a.length - 1].shares;
    // $1 test: market value added since the fiscal year-end five years back vs earnings retained since.
    const i0 = a.length - 6;
    let dollar = null;
    if (i0 >= 0 && a[i0].px && a[i0].shares) {
      const mv0 = a[i0].px * a[i0].shares, mv1 = c.price * sh1;
      const retained = sum(a.slice(i0 + 1).map((r) => (r.ni || 0) - (r.div || 0)));
      dollar = { from: a[i0].fy, mvAdded: mv1 - mv0, retained, ratio: retained > 0 ? (mv1 - mv0) / retained : null };
    }
    return {
      years: a.length, from: a[0].fy, to: a[a.length - 1].fy,
      roeAvg: avg(roe), roeMin: roe.length ? Math.min(...roe) : null, roeYears15: roe.filter((v) => v >= 15).length, roeN: roe.length,
      lossYears: nis.filter((v) => num(v) !== null && v < 0).length,
      niUp: up, niCmp: cmp,
      gmAvg: avg(gm), gmRange: gm.length ? Math.max(...gm) - Math.min(...gm) : null,
      debt, cash, netDebt: debt !== null && cash !== null ? debt - cash : null,
      debtYears: debt !== null && avgNi3 > 0 ? debt / avgNi3 : null,
      cover: opTTM !== null && intTTM ? opTTM / intTTM : null,
      capexToNi: ni5 > 0 ? capex5 / ni5 * 100 : null,
      shareChg: sh0 && sh1 ? (sh1 / sh0 - 1) * 100 : null,
      dollar,
    };
  }

  // Pass / fail for each rule of thumb. null = no data.
  function checks(q) {
    if (!q) return null;
    const P = (v, test) => (v === null || v === undefined ? null : test(v));
    return {
      roe: P(q.roeAvg, (v) => v >= 15 && q.roeYears15 >= Math.ceil(q.roeN * 0.8)),
      predict: P(q.lossYears, (v) => v === 0 && q.niUp >= Math.ceil(q.niCmp * 0.7)),
      debt: P(q.debtYears, (v) => v <= 4),
      cover: P(q.cover, (v) => v >= 10),
      moat: P(q.gmAvg, (v) => v >= 40 && q.gmRange <= 10),
      capex: P(q.capexToNi, (v) => v <= 50),
      shares: P(q.shareChg, (v) => v <= 0),
      dollar: q.dollar && q.dollar.ratio !== null ? q.dollar.ratio >= 1 : null,
    };
  }

  // Annual owner earnings and net income per share, for the history chart.
  function history(c, o) {
    const ratio = ppeRatio(c);
    return c.annual.slice(-10).map((r) => {
      const i = c.annual.indexOf(r);
      const p = ownerEarnings(r, c.annual[i - 1] && c.annual[i - 1].rev, ratio, o);
      const sh = r.shares;
      return { fy: r.fy, ni: sh && num(r.ni) !== null ? r.ni / sh : null, oe: sh && p ? p.oe / sh : null };
    });
  }

  const api = { ppeRatio, ownerEarnings, baseOE, twoStage, perpetuity, value, quality, checks, history };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BF = api;
})(this);
