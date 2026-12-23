/* 第二轮页面的交互：搜索、筛选（含分组）、计算器、架构选择、AI 工作流、Cookie 选择。没有对应元素就直接退出。 */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const lang = document.documentElement.lang || 'en';

  /* ---------- 1. 站内搜索 ---------- */
  (() => {
    const form = $('[data-search]'); if (!form || !window.SEARCH) return;
    const field = $('#q', form), out = $('[data-results]'), none = $('[data-none]'), status = $('[data-status]'), suggest = $('[data-suggest]');
    const root = form.dataset.root || '';
    const norm = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim(); // \p{M} 保住日文浊点
    const dist = (a, b) => {                       // Damerau-Levenshtein，相邻换位算 1
      const m = a.length, n = b.length; if (Math.abs(m - n) > 2) return 9;
      const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
      for (let j = 0; j <= n; j++) d[0][j] = j;
      for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
        const c = a[i - 1] === b[j - 1] ? 0 : 1;
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
      return d[m][n];
    };
    const idx = window.SEARCH.map(e => {
      const tw = new Set(norm(e.t).split(' ').filter(Boolean));
      return { ...e, tw, words: [...new Set([...tw, ...norm((e.k || '') + ' ' + (e.s || '')).split(' ')])].filter(Boolean) };
    });
    const kindOf = (e, w) => {                     // 一个查询词对一个条目的最好匹配
      let best = { s: 0, k: '' };
      const cjk = /[\u3040-\u30ff\u4e00-\u9fff]/.test(w);   // 日文不分词，按包含算
      for (const word of e.words) {
        let s = 0, k = '';
        if (word === w) { s = e.tw.has(word) ? 6 : 4; k = 'exact'; }
        else if (w.length >= 3 && word.startsWith(w)) { s = e.tw.has(word) ? 3.5 : 2.5; k = 'prefix'; }
        else if ((cjk ? w.length >= 2 : w.length >= 4) && word.includes(w)) { s = 2.5; k = 'contain'; }
        else if (!cjk && w.length >= 4 && Math.abs(word.length - w.length) <= 2 && dist(word, w) <= (w.length >= 8 ? 2 : 1)) { s = e.tw.has(word) ? 2.2 : 1.8; k = 'fuzzy'; }
        if (s > best.s) best = { s, k };
      }
      return best;
    };
    const tags = { product: form.dataset.lProduct, domain: form.dataset.lDomain, page: form.dataset.lPage, item: form.dataset.lItem };
    const render = q => {
      const tokens = norm(q).split(' ').filter(Boolean);
      let rows = [];
      if (tokens.length) {
        rows = idx.map(e => {
          let total = 0, near = false;
          for (const w of tokens) {
            const r = kindOf(e, w);
            if (!r.s) return null;                   // 每个词都要命中
            if (r.k === 'fuzzy') near = true;
            total += r.s;
          }
          return { e, total, near };
        }).filter(Boolean).sort((a, b) => b.total - a.total || a.e.t.length - b.e.t.length).slice(0, 12);
      }
      none.hidden = !(tokens.length && !rows.length);
      if (suggest) suggest.hidden = !!tokens.length;
      out.innerHTML = rows.map(({ e, near }) => {
        const ext = /^https?:/.test(e.h);
        return `<li${near ? ' class="is-near"' : ''}><a href="${ext ? e.h : root + e.h}"${ext ? ' rel="noopener"' : ''}><b>${e.t}</b>${e.s ? `<span>${e.s}</span>` : ''}</a><span class="rtag">${tags[e.g] || ''}</span></li>`;
      }).join('');
      if (!tokens.length || !rows.length) status.textContent = '';
      else if (rows[0].near) {
        status.innerHTML = `${form.dataset.lDid} <button type="button" class="linkish" data-take>${rows[0].e.t}</button>?`;
        $('[data-take]', status).addEventListener('click', () => { field.value = rows[0].e.t; field.focus(); render(field.value); sync(field.value); });
      } else status.textContent = `${rows.length} ${form.dataset.lHits}`;
    };
    const sync = q => {
      const u = new URL(location.href); if (q) u.searchParams.set('q', q); else u.searchParams.delete('q');
      history.replaceState(null, '', u);
    };
    let timer = 0;
    field.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { render(field.value); sync(field.value); }, 120); });
    form.addEventListener('submit', e => { e.preventDefault(); render(field.value); sync(field.value); });
    const start = new URL(location.href).searchParams.get('q') || '';
    if (start) { field.value = start; render(start); } else field.focus();
  })();

  /* ---------- 2. 筛选：Interact、地点、Innovation ---------- */
  const KEYS = { type: 'type', product: 'products', domain: 'domains', country: 'country' };
  const filt = (root, { push = false } = {}) => {
    const scope = root.parentElement;
    const items = $$('[data-items] > li', scope), count = $('[data-count-out]', scope),
      none = $('[data-none-box]', scope), locked = root.dataset.locked || '';
    const keys = (root.dataset.filters || 'type product domain').split(' ');
    const sel = k => $(`[data-filter="${k}"]`, root);
    const read = () => Object.fromEntries(keys.map(k => [k, (sel(k) ? sel(k).value : (k === 'type' ? locked : '')) || '']));
    const groups = $$('[data-groups] .igroup', scope);
    const apply = s => {
      keys.forEach(k => {
        const el = sel(k); if (!el) return;
        if (k === 'type' && !s.type) return;
        el.value = s[k] || '';
      });
      let n = 0;
      items.forEach(li => {
        const ok = keys.every(k => !s[k] || (li.dataset[KEYS[k]] || '').split(' ').includes(s[k]));
        li.hidden = !ok; if (ok) n++;
      });
      groups.forEach(g => { g.hidden = !$$('[data-items] > li', g).some(li => !li.hidden); }); // 分组空了就不显示
      if (count) count.textContent = (root.dataset.count || '%n').replace('%n', n);
      if (none) none.hidden = n > 0;
      return n;
    };
    const url = s => {
      const u = new URL(location.href);
      keys.forEach(k => {
        const v = s[k];
        if (v && !(k === 'type' && v === locked)) u.searchParams.set(k, v); else u.searchParams.delete(k);
      });
      return u;
    };
    root.addEventListener('change', () => { const s = read(); apply(s); if (push) history.pushState(null, '', url(s)); });
    $$('[data-reset]', scope).forEach(a => a.addEventListener('click', e => {
      e.preventDefault();
      const s = Object.fromEntries(keys.map(k => [k, k === 'type' ? locked : '']));
      apply(s);
      if (push) history.pushState(null, '', url(s));
    }));
    const fromUrl = () => { const u = new URL(location.href); return Object.fromEntries(keys.map(k => [k, u.searchParams.get(k) || (k === 'type' ? locked : '')])); };
    addEventListener('popstate', () => {
      const u = new URL(location.href);
      apply(fromUrl());
      const y = sessionStorage.getItem('scroll:' + u.pathname + u.search);
      if (y) requestAnimationFrame(() => scrollTo(0, +y));
    });
    const save = () => { const u = new URL(location.href); sessionStorage.setItem('scroll:' + u.pathname + u.search, String(Math.round(scrollY))); };
    addEventListener('scroll', () => { clearTimeout(save.t); save.t = setTimeout(save, 150); }, { passive: true });
    addEventListener('pagehide', save);
    apply(fromUrl());
    const y = sessionStorage.getItem('scroll:' + location.pathname + location.search);
    if (y) requestAnimationFrame(() => scrollTo(0, +y));
  };
  const ix = $('[data-interact]'); if (ix) filt(ix, { push: true });
  const of = $('[data-offices]'); if (of) filt(of);
  const ms = $('[data-milestones]'); if (ms) filt(ms);

  /* ---------- 3. 架构：选一个模块，看它连到哪里 ---------- */
  (() => {
    const box = $('[data-arch]'); if (!box) return;
    const out = $('[data-arch-out]', box), root = box.dataset.root || '';
    const name = b => ($('span', b) || b).textContent.trim();
    $$('[data-mod]', box).forEach(b => b.addEventListener('click', () => {
      $$('[data-mod]', box).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      const col = b.closest('.arch-g') || b.closest('.arch-band');
      const peers = col ? $$('[data-mod]', col).filter(x => x !== b) : [];
      const g = b.dataset.g || '';
      out.innerHTML = `<h3>${name(b)}</h3><dl class="arch-rel">
<dt>${box.dataset.lGroup}</dt><dd>${g}${peers.length ? ' · ' + peers.map(p => `<a href="${root}platform/${p.dataset.mod}/">${name(p)}</a>`).join(' · ') : ''}</dd>
<dt>${box.dataset.lData}</dt><dd>${b.dataset.mod === 'pv-datahub' ? '—' : `<a href="${root}platform/pv-datahub/">PV DataHub</a>`}</dd>
<dt>${box.dataset.lAi}</dt><dd><a href="${root}pvone-ai/">PVOne.AI</a></dd></dl>`;
    }));
  })();

  /* ---------- 4. AI 工作流：选一个，看输入、触发、输出和审阅点 ---------- */
  (() => {
    const box = $('[data-agents]'); if (!box) return;
    const raw = $('[data-wf-data]', box), panel = $('.wf-panel', box), buttons = $$('[data-wf-id]', box);
    if (!raw || !panel) return;
    const data = JSON.parse(raw.textContent);
    const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const dt = (k, v) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`;
    const paint = i => {
      const d = data[i], labels = [...panel.querySelectorAll('dt')].map(x => x.textContent);
      panel.innerHTML = `<h2>${esc(d.name)}</h2><dl class="wf-detail">${dt(labels[0], esc(d.task))}${dt(labels[1], esc(d.trigger))}${dt(labels[2], esc(d.does))}${dt(labels[3], esc(d.review))}${dt(labels[4], esc(d.check))}${dt(labels[5], `<a href="${d.moduleUrl}">${esc(d.moduleName)}</a>`)}</dl>`;
      buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
    };
    buttons.forEach((b, i) => b.addEventListener('click', () => paint(i)));
  })();

  /* ---------- 5. 总保有成本 ---------- */
  (() => {
    const box = $('[data-ownership]'); if (!box) return;
    const out = k => $(`[data-out="${k}"]`, box);
    const money = new Intl.NumberFormat(lang, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
    const val = id => { const el = $('#' + id, box); return el.value.trim() === '' ? NaN : Number(el.value); };
    const calc = () => {
      const years = Number(($('input[name=years]:checked', box) || {}).value || 5);
      const v = [val('build-one'), val('build-year'), val('buy-one'), val('buy-year')];
      const bad = v.some(x => !Number.isFinite(x) || x < 0);
      $('[data-err]', box).hidden = !bad;
      if (bad) { ['build-total', 'buy-total', 'build-annual', 'buy-annual', 'diff'].forEach(k => out(k).textContent = '–'); out('diff-note').textContent = ''; return; }
      const [bo, by, uo, uy] = v;
      const bt = bo + by * years, ut = uo + uy * years, d = ut - bt;
      out('build-total').textContent = money.format(bt);
      out('buy-total').textContent = money.format(ut);
      out('build-annual').textContent = money.format(bt / years);
      out('buy-annual').textContent = money.format(ut / years);
      out('diff').textContent = money.format(Math.abs(d));
      out('diff-note').textContent = d === 0 ? box.dataset.same : (d < 0 ? box.dataset.cheaper : box.dataset.cheaperBuild);
    };
    $$('input', box).forEach(i => i.addEventListener('input', calc));
    $$('input[name=years]', box).forEach(i => i.addEventListener('change', calc));
    calc();
  })();

  /* ---------- 6. ROI ---------- */
  (() => {
    const box = $('[data-roi]'); if (!box) return;
    const out = k => $(`[data-out="${k}"]`, box), err = $('[data-err]', box);
    const calc = () => {
      const bEl = $('#roi-benefit', box), cEl = $('#roi-cost', box);
      const b = bEl.value.trim() === '' ? NaN : Number(bEl.value), c = cEl.value.trim() === '' ? NaN : Number(cEl.value);
      const bad = !Number.isFinite(b) || !Number.isFinite(c) || b < 0 || c < 0;
      err.hidden = !bad;
      if (bad) { out('roi').textContent = '–'; out('roi-note').textContent = ''; return; }
      if (c === 0) { out('roi').textContent = box.dataset.unavailable; out('roi-note').textContent = ''; return; }
      const r = Math.round((b - c) / c * 1000) / 10;
      out('roi').textContent = r.toLocaleString(lang, { maximumFractionDigits: 1 }) + '%';
      out('roi-note').textContent = box.dataset.label;
    };
    $$('input', box).forEach(i => i.addEventListener('input', calc));
    calc();
  })();

  /* ---------- 7. Cookie 选择 ---------- */
  (() => {
    const form = $('[data-cookies]'); if (!form) return;
    const status = $('[data-status]', form);
    form.addEventListener('submit', e => {
      e.preventDefault();
      const pick = $('input[name=cookie-choice]:checked', form);
      status.textContent = pick ? form.dataset.saved.replace('{choice}', $('b', pick.parentElement).textContent.trim()) : '';
    });
    $('[data-withdraw]', form).addEventListener('click', () => {
      $$('input[name=cookie-choice]', form).forEach(i => i.checked = false);
      status.textContent = form.dataset.withdrawn;
    });
  })();
})();
