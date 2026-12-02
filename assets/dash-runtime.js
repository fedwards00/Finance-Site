/*
 * dash-runtime.js — a small, self-contained stand-in for the dashboard runtime
 * the pages were first written against. It reads saved snapshot files from the
 * page's own data/ folder (listed in data/datasets.json) and offers the same
 * `dash` API the page scripts use: data, calc, loader, draw, onData, params,
 * setParams, resetParams, colors, setLink, refresh.
 *
 * Nothing here calls a connector, an API or any other host: every number on the
 * page comes from a file committed to this repository.
 */
(function () {
  'use strict';

  const manifestUrl = (document.querySelector('meta[name="dash-manifest"]') || {}).content || 'data/datasets.json';
  const base = manifestUrl.replace(/[^/]*$/, '');

  const sources = {};      // id -> {status, data, columns, meta, message, def}
  const calcs = {};        // id -> {inputs, fn, title, description}
  const loaders = {};      // id -> {fn, description}
  const draws = {};        // name -> fn | {mount, update, unmount}
  const onDataFns = [];
  const mounted = new WeakMap();
  let calcCache = {};
  let manifest = null;
  let defaults = {};
  let params = {};
  let rendering = false;
  let scheduled = false;
  let started = false;

  // ---------- params (filters), kept in the URL hash so links can be shared ----------
  const readHash = () => {
    const h = location.hash.replace(/^#/, '');
    if (!h.startsWith('p=')) return {};
    try { return JSON.parse(decodeURIComponent(h.slice(2))) || {}; } catch (e) { return {}; }
  };
  const writeHash = () => {
    const diff = {};
    Object.keys(params).forEach((k) => { if (JSON.stringify(params[k]) !== JSON.stringify(defaults[k])) diff[k] = params[k]; });
    const next = Object.keys(diff).length ? '#p=' + encodeURIComponent(JSON.stringify(diff)) : ' ';
    try { history.replaceState(null, '', next === ' ' ? location.pathname + location.search : next); } catch (e) { /* ignore */ }
  };

  // ---------- CSV ----------
  const parseCSV = (text) => {
    const rows = [];
    let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    const nonEmpty = rows.filter((r) => !(r.length === 1 && r[0] === ''));
    const head = nonEmpty.shift() || [];
    const data = nonEmpty.map((r) => {
      const o = {};
      head.forEach((h, i) => { const v = r[i]; o[h] = v === undefined || v === '' ? null : v; });
      return o;
    });
    return { data, columns: head };
  };

  // ---------- loading ----------
  const load = async (id) => {
    const def = manifest && manifest.datasets ? manifest.datasets[id] : null;
    const src = sources[id];
    if (!def) { src.status = 'missing'; src.message = 'No saved file for this source.'; return; }
    if (def.off) { src.status = 'declined'; src.message = def.offMessage || 'Not part of the static site.'; return; }
    try {
      const res = await fetch(base + def.file, { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status + ' for ' + def.file);
      const text = await res.text();
      let out;
      if (def.format === 'csv') {
        out = parseCSV(text);
        (def.numbers || []).forEach((col) => out.data.forEach((r) => { if (r[col] != null) r[col] = Number(r[col]); }));
      }
      else if (def.format === 'json') {
        const j = JSON.parse(text);
        if (Array.isArray(j)) out = { data: j, columns: j[0] && typeof j[0] === 'object' ? Object.keys(j[0]) : [] };
        else if (j && Array.isArray(j.rows)) out = { data: j.rows, columns: j.rows[0] ? Object.keys(j.rows[0]) : [], meta: j.meta || [] };
        else out = { data: j, columns: [] };
      } else out = { data: text, columns: [] };
      if (loaders[id] && def.loader !== false) {
        const r = await loaders[id].fn({ answer: out.data, text, call: () => Promise.reject(new Error('Live calls are not available on the static site.')) });
        out = r && typeof r === 'object' && 'data' in r ? { data: r.data, columns: r.columns || [], meta: r.meta || [] } : { data: r, columns: [] };
      }
      Object.assign(src, { status: 'ok', data: out.data, columns: out.columns, meta: out.meta || [], message: '' });
    } catch (e) {
      Object.assign(src, { status: 'error', data: [], message: String((e && e.message) || e) });
      console.warn('[dash] ' + id + ': ' + src.message);
    }
  };

  const sourceOf = (id) => {
    if (!sources[id]) {
      sources[id] = { status: 'loading', data: [], columns: [], meta: [], message: '' };
      const go = () => load(id).then(() => { calcCache = {}; schedule(); });
      if (manifest) go(); else manifestReady.then(go);
    }
    return sources[id];
  };

  const view = (s) => ({ status: s.status, data: s.data, columns: s.columns || [], message: s.message || '', refreshing: false, truncated: false, meta: s.meta || [] });

  const calcValue = (id, stack) => {
    if (calcCache[id]) return calcCache[id];
    if (stack.includes(id)) return { status: 'error', data: null, message: 'Circular calc: ' + stack.concat(id).join(' → ') };
    const c = calcs[id];
    const ins = (c.inputs || []).map((i) => (calcs[i] ? calcValue(i, stack.concat(id)) : view(sourceOf(i))));
    const bad = ins.find((r) => r.status !== 'ok');
    let out;
    if (bad) out = { status: bad.status === 'missing' ? 'error' : bad.status, data: null, message: bad.message || '', columns: [], meta: [] };
    else {
      try {
        const v = c.fn(...ins.map((r) => (typeof r.data === 'string' ? [] : r.data)));
        out = { status: 'ok', data: v, columns: Array.isArray(v) && v[0] && typeof v[0] === 'object' ? Object.keys(v[0]) : [], message: '', meta: [] };
      } catch (e) {
        console.error('[dash] calc ' + id, e);
        out = { status: 'error', data: null, message: String((e && e.message) || e), columns: [], meta: [] };
      }
    }
    out.refreshing = false; out.truncated = false;
    calcCache[id] = out;
    return out;
  };

  // ---------- drawing ----------
  const isHidden = (el) => !!el.closest('[hidden]');

  const runDraw = (name, el) => {
    const d = draws[name];
    if (!d) return;
    try {
      if (typeof d === 'function') d(el);
      else {
        let st = mounted.get(el);
        if (!st) {
          el.replaceChildren();
          st = { made: d.mount ? d.mount(el) : undefined };
          mounted.set(el, st);
        }
        if (d.update) d.update(el, st.made);
      }
    } catch (e) {
      console.error('[dash] draw ' + name, e);
      if (typeof d === 'object') {
        const st = mounted.get(el);
        try { if (d.unmount && st) d.unmount(el, st.made); } catch (e2) { /* ignore */ }
        mounted.delete(el);
      }
    }
  };

  const render = () => {
    scheduled = false;
    if (!started) return;
    rendering = true;
    try {
      onDataFns.forEach((fn) => { try { fn(); } catch (e) { console.error('[dash] onData', e); } });
      Object.keys(draws).forEach((name) => {
        document.querySelectorAll('[data-draw="' + CSS.escape(name) + '"]').forEach((el) => {
          if (isHidden(el)) return;
          if (el.parentElement && el.parentElement.closest('[data-draw]') && draws[el.parentElement.closest('[data-draw]').dataset.draw]) return;
          runDraw(name, el);
        });
      });
    } finally {
      // let attribute changes made during this pass settle before listening again
      setTimeout(() => { rendering = false; }, 0);
    }
  };

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(render);
  }

  // ---------- public API ----------
  const palette = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)', 'var(--series-5)', 'var(--series-6)', 'var(--series-7)', 'var(--series-8)'];

  const dash = {
    colors: palette,
    data(id) {
      if (calcs[id]) return calcValue(id, []);
      return view(sourceOf(id));
    },
    calc(id, spec) { calcs[id] = spec; calcCache = {}; schedule(); },
    loader(id, spec) { loaders[id] = spec; },
    draw(name, fnOrSpec) {
      if (fnOrSpec === undefined) {
        document.querySelectorAll('[data-draw="' + CSS.escape(name) + '"]').forEach((el) => { if (!isHidden(el)) runDraw(name, el); });
        return;
      }
      draws[name] = fnOrSpec;
      schedule();
    },
    onData(fn) { onDataFns.push(fn); if (started) { try { fn(); } catch (e) { console.error(e); } } },
    params() { return params; },
    setParams(obj) {
      const next = Object.assign({}, params);
      Object.keys(obj || {}).forEach((k) => { if (obj[k] === null || obj[k] === undefined) delete next[k]; else next[k] = obj[k]; });
      params = next;
      calcCache = {};
      writeHash();
      schedule();
    },
    resetParams() { params = Object.assign({}, defaults); calcCache = {}; writeHash(); schedule(); },
    setLink() { /* sections are addressed by their id in the URL hash; nothing to do */ },
    refresh() { /* static snapshots: nothing to refresh in the browser */ },
    sources() { return manifest; },
  };
  window.dash = dash;

  // ---------- start ----------
  let resolveManifest;
  const manifestReady = new Promise((r) => { resolveManifest = r; });
  fetch(manifestUrl, { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))))
    .catch((e) => { console.error('[dash] manifest', e); return { datasets: {}, params: {} }; })
    .then((m) => {
      manifest = m;
      defaults = Object.assign({}, m.params || {});
      params = Object.assign({}, defaults, readHash());
      resolveManifest();
      renderSources();
      schedule();
    });

  const start = () => {
    started = true;
    schedule();
    let lastW = window.innerWidth;
    window.addEventListener('resize', () => { if (window.innerWidth !== lastW) { lastW = window.innerWidth; schedule(); } });
    const root = document.getElementById('dash-root') || document.body;
    new MutationObserver((recs) => {
      if (rendering) return;
      if (recs.some((r) => (r.oldValue === null) !== !r.target.hasAttribute(r.attributeName) || r.attributeName === 'open')) schedule();
    }).observe(root, { subtree: true, attributes: true, attributeFilter: ['hidden', 'open'], attributeOldValue: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  // ---------- "Where the numbers come from" panel ----------
  function renderSources() {
    const box = document.getElementById('dash-sources');
    if (!box || !manifest) return;
    const list = document.createElement('ul');
    const off = Object.keys(manifest.datasets).filter((id) => manifest.datasets[id].off);
    Object.keys(manifest.datasets).filter((id) => !manifest.datasets[id].off).forEach((id) => {
      const d = manifest.datasets[id];
      const li = document.createElement('li');
      const t = document.createElement('b');
      t.textContent = d.title || id;
      li.appendChild(t);
      if (d.description) li.appendChild(document.createTextNode(' — ' + d.description));
      const meta = document.createElement('small');
      const bits = [];
      if (d.updated) bits.push('Saved ' + String(d.updated).slice(0, 10));
      if (d.off) bits.push('not included on the static site');
      meta.textContent = bits.join(' · ');
      if (bits.length) { li.appendChild(document.createElement('br')); li.appendChild(meta); }
      if (d.file && !d.off) {
        meta.appendChild(document.createTextNode(bits.length ? ' · ' : ''));
        const a = document.createElement('a');
        a.href = base + d.file;
        a.textContent = d.file.split('/').pop();
        meta.appendChild(a);
        if (!bits.length) { li.appendChild(document.createElement('br')); li.appendChild(meta); }
      }
      list.appendChild(li);
    });
    if (off.length) {
      const li = document.createElement('li');
      li.textContent = 'Left out of the static site: ' + off.map((id) => manifest.datasets[id].title || id).join(', ') + '. These ran live searches in the original dashboard.';
      list.appendChild(li);
    }
    box.replaceChildren(list);
  }
})();
