/* 点阵：同一批报告的三种排法。每个点是一份报告，橙色那个始终是同一份。 */
(() => {
  const { rows, pairs, soc, tracked } = window.REPORTS;
  const COL = { serious: '#2D4556', other: '#9DB2BF', tracked: '#F8981C', rule: '#C9D2D7', zone: '#F1F4F5', group: '#E6EDF1', ink: '#1B2A33' };
  const still = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width: 999px)');
  const GOLD = Math.PI * (3 - Math.sqrt(5));
  const order = (a, b) => rows[b][2] - rows[a][2] || rows[a][4] - rows[b][4] || a - b; // 严重的在前，再按剩余天数
  const groupBy = (k, n) => Array.from({ length: n }, (_, g) => rows.map((_, i) => i).filter(i => rows[i][k] === g).sort(order));
  const STAGES = groupBy(3, 4);
  const SOCS = groupBy(1, soc.length).map((ids, g) => ({ ids, g })).sort((a, b) => b.ids.length - a.ids.length);
  const PAIRS = groupBy(0, pairs.length);
  const clump = (ids, cx, cy, r, put) => ids.forEach((id, i) => { const d = r * 1.18 * Math.sqrt(i) * 1.05; put(id, cx + d * Math.cos(i * GOLD), cy + d * Math.sin(i * GOLD), r); });

  /* 横向队列：桌面标签在左，手机标签在上 */
  function lanes(groups, W, H, narrow, out) {
    const gut = narrow ? 0 : 172, top = narrow ? 21 : 0, longest = Math.max(...groups.map(g => g.ids.length));
    let p, lines;
    if (narrow) {
      for (p = 20; p > 6; p -= .25) { // 找得下的最大点距
        lines = groups.map(g => Math.ceil(g.ids.length / Math.floor(W / p)));
        if (lines.reduce((a, b) => a + b, 0) * p + groups.length * (top + 8) <= H) break;
      }
    } else { p = Math.min((W - gut) / Math.ceil(longest / 4), H / groups.length * .82 / 4); lines = groups.map(() => 4); }
    let y = 0;
    groups.forEach((g, gi) => {
      const h = narrow ? top + lines[gi] * p + 8 : H / groups.length, k = narrow ? Math.floor(W / p) : lines[gi];
      const y0 = narrow ? y + top : y + (h - 4 * p) / 2;
      g.ids.forEach((id, i) => {
        const c = narrow ? i % k : Math.floor(i / k), r = narrow ? Math.floor(i / k) : i % k;
        out.put(id, gut + (c + .5) * p, y0 + (r + .5) * p, p * .4);
      });
      out.label(0, narrow ? y : y + h / 2, `<b>${g.name}</b> <span>${g.ids.length}</span>`, narrow ? 'row' : 'lane');
      if (!narrow && gi) out.line(0, y, W, y);
      y += h;
    });
  }

  const VIEWS = {
    /* 官方标志里的 x：入场时从这里散开 */
    mark(W, H, narrow, T, out) {
      const G = [[67.8, 33.2, 2.4], [62.5, 39.2, 3.1], [56.6, 46.6, 4], [43.2, 63.2, 4], [37.3, 70.7, 3.2], [32, 77.2, 2.5], [27.8, 82.4, 2], [36, 39.2, 2.6], [42.2, 46.5, 3.2], [56.1, 63.1, 3.1], [62.3, 70.4, 2.6], [67.6, 76.5, 2.1], [72.1, 82, 1.6], [49.9, 54.9, 4.7]];
      const s = H / 58, area = G.reduce((a, g) => a + g[2] ** 2, 0); let i = 0, acc = 0;
      G.forEach(([x, y, r], gi) => {
        acc += r * r; const to = gi === G.length - 1 ? rows.length : Math.round(acc / area * rows.length), ids = [];
        for (; i < to; i++) if (i !== tracked) ids.push(i);
        if (gi === G.length - 1) ids.unshift(tracked);
        clump(ids, W / 2 + (x - 49.9) * s, H / 2 + (y - 57.8) * s, r * s / Math.sqrt(ids.length) / 1.3, out.put);
      });
    },
    cases(W, H, narrow, T, out) {
      lanes(STAGES.map((ids, g) => ({ ids, name: T.stages[g] })), W, H, narrow, out);
      const [x, y, r] = out.pts[tracked], ly = H * .75; // 引线走第三、四条队列之间
      out.lead([[x, y + r], [x, ly], [W - out.cardW, ly]], ly);
    },
    reports(W, H, narrow, T, out) {
      if (narrow) return lanes(SOCS.map(s => ({ ids: s.ids, name: soc[s.g] })), W, H, true, out);
      const cw = W / SOCS.length, base = H - 34, max = SOCS[0].ids.length;
      let m = 1, p = 0;
      for (let k = 3; k < 12; k++) { const q = Math.min(cw * .84 / k, (base - 30) / Math.ceil(max / k)); if (q > p) { p = q; m = k; } }
      out.line(0, base, W, base, COL.ink);
      let lane = 0;
      SOCS.forEach(({ ids, g }, c) => {
        const x0 = c * cw, at = ids.indexOf(tracked), order = [...ids];
        if (at >= 0) { const edge = Math.floor(at / m) * m + m - 1; [order[at], order[edge]] = [order[edge], order[at]]; lane = x0 + m * p + (cw - m * p) / 2; }
        order.forEach((id, i) => out.put(id, x0 + (i % m + .5) * p, base - 5 - (Math.floor(i / m) + .5) * p, p * .4));
        out.label(x0, base + 8, `<b>${soc[g]}</b>`, 'col');
        out.label(x0, base - 9 - Math.ceil(ids.length / m) * p, `<span>${ids.length}</span>`, 'top');
      });
      const [x, y, r] = out.pts[tracked], ly = Math.max(46, H * .3);
      out.lead([[x + r, y], [lane, y], [lane, ly], [W - out.cardW, ly]], ly);
    },
    signals(W, H, narrow, T, out) {
      const l = 34, b = H - (narrow ? 50 : 40), t = 8, x1 = W - (narrow ? 22 : 44), LO = .36, OCT = Math.log2(7 / LO);
      const X = n => l + 16 + (Math.sqrt(n) - 1) / (Math.sqrt(31) - 1) * (x1 - l - 16), Y = v => b - Math.log2(v / LO) / OCT * (b - t);
      const zx = X(2.55), zy = Y(2);
      out.zone(zx, t, W - zx, zy - t);
      [.5, 1, 2, 4].forEach(v => { out.line(l, Y(v), W, Y(v), v === 2 ? COL.ink : COL.rule, v === 2); out.label(l - 8, Y(v), v, 'ytick'); });
      [1, 3, 10, 20, 30].forEach(n => out.label(X(n), b + 8, n, 'xtick'));
      out.line(l, b, W, b, COL.ink); out.line(zx, t, zx, b, COL.ink, true);
      narrow ? out.label(zx + 10, zy - 8, T.zone, 'zone') : out.label(W - 12, zy - 8, T.zone, 'zone l-end'); out.label(l + 8, t + 8, 'PRR', 'axis'); narrow ? out.label(W, b + 27, T.x, 'xname') : out.label((X(10) + X(20)) / 2, b + 8, T.x, 'xtick');
      const r = Math.min(5.8, Math.max(2.4, W / 220));
      const size = n => r * 1.24 * Math.sqrt(n - 1) + r + 2, C = pairs.map(([n, prr]) => ({ n, x: X(n), lo: X(n - .45), hi: X(n + .45), y: Y(Math.max(prr, LO * 1.08)), r: size(n) }));
      // 报告数是整数，团心只在 ±0.45 份以内左右错开；PRR 不动
      for (let k = 0; k < 120; k++) C.forEach((A, i) => { for (let j = 0; j < i; j++) {
        const B = C[j], dy = A.y - B.y, need = A.r + B.r; if (Math.abs(dy) >= need) continue;
        const push = (Math.sqrt(need * need - dy * dy) - Math.abs(A.x - B.x)) / 2; if (push <= 0) continue;
        const s = (A.x - B.x || (i % 2 ? 1 : -1)) > 0 ? push : -push; A.x = Math.min(A.hi, Math.max(A.lo, A.x + s)); B.x = Math.min(B.hi, Math.max(B.lo, B.x - s));
      } });
      PAIRS.forEach((ids, g) => { const c = C[g]; if (c.n > 1) out.disc(c.x, c.y, c.r + 1); clump(ids.includes(tracked) ? [tracked, ...ids.filter(i => i !== tracked)] : ids, c.x, c.y, r, out.put); });
      const [x, y] = out.pts[tracked], ring = r * 1.24 * Math.sqrt(pairs[rows[tracked][0]][0]) + r + 3; out.ring(x, y, ring);
      out.lead([[x - ring, y], [x - ring - 36, y]], y - 26, x - ring - 36 - out.cardW);
    },
  };

  const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  const lag = rows.map((_, i) => i === tracked ? .3 : (i * .618034 % 1) * .3); // 错开起步，看得出每个点各走各的

  window.mountDots = function (root) {
    const cv = root.querySelector('canvas'), layer = root.querySelector('.dots-labels'), card = root.querySelector('.dots-card');
    const T = JSON.parse(root.dataset.text), g = cv.getContext('2d');
    let W, H, narrow, from, to, cur, scene, away = false, view = root.dataset.view, t0 = 0, dur = 0, raf = 0;

    function compute(v) {
      const pts = Array(rows.length), S = { lines: [], labels: [], zones: [], rings: [], discs: [], leads: [] };
      const cardW = card && !narrow ? card.offsetWidth : 0;
      VIEWS[v](W, H, narrow, T, {
        pts, cardW, put: (i, x, y, r) => { pts[i] = [x, y, r]; }, line: (...a) => S.lines.push(a), zone: (...a) => S.zones.push(a), ring: (...a) => S.rings.push(a), disc: (...a) => S.discs.push(a),
        label: (x, y, html, cls) => S.labels.push([x, y, html, cls]), lead: (path, y, x = W - cardW) => { if (cardW) { S.leads.push(path); S.cardY = y; S.cardX = x; } },
      });
      S.pts = pts; return S;
    }
    function draw(k) { // k：0–1，辅助线随点落位淡入
      g.clearRect(0, 0, W, H);
      g.globalAlpha = k;
      for (const z of scene.zones) { g.fillStyle = COL.zone; g.fillRect(...z); }
      for (const [x1, y1, x2, y2, c = COL.rule, dash] of scene.lines) { g.strokeStyle = c; g.lineWidth = 1; g.setLineDash(dash ? [5, 4] : []); g.beginPath(); g.moveTo(x1, Math.round(y1) + .5); g.lineTo(x2, Math.round(y2) + .5); g.stroke(); }
      g.setLineDash([]); g.fillStyle = COL.group; g.strokeStyle = '#fff'; g.lineWidth = 1.5;
      for (const [x, y, r] of scene.discs) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); }
      g.strokeStyle = COL.tracked; g.lineWidth = 2;
      for (const path of scene.leads) { g.beginPath(); path.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
      for (const [x, y, r] of scene.rings) { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
      g.globalAlpha = 1;
      for (const serious of [0, 1]) {
        g.fillStyle = serious ? COL.serious : COL.other; g.beginPath();
        cur.forEach(([x, y, r], i) => { if (rows[i][2] === serious && i !== tracked) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } });
        g.fill();
      }
      const [x, y, r] = cur[tracked], R = Math.max(r * 1.5, narrow ? 5 : 9);
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, R + 2.5, 0, 7); g.fill();
      g.beginPath(); g.arc(x, y, away ? R - 1.5 : R, 0, 7);
      if (away) { g.strokeStyle = COL.tracked; g.lineWidth = 3; g.stroke(); } else { g.fillStyle = COL.tracked; g.fill(); }
    }
    function labels() {
      layer.innerHTML = scene.labels.map(([x, y, h, c]) => `<div class="l-${c}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px">${h}</div>`).join('');
      if (card) card.style.cssText = narrow || !scene.cardY ? '' : `top:${scene.cardY}px;left:${scene.cardX}px`;
    }
    function frame(now) {
      const t = Math.min(1, (now - t0) / dur);
      cur = to.map((p, i) => { const e = ease(Math.max(0, Math.min(1, (t - lag[i]) / .7))), a = from[i]; return [a[0] + (p[0] - a[0]) * e, a[1] + (p[1] - a[1]) * e, a[2] + (p[2] - a[2]) * e]; });
      draw(Math.max(0, (t - .55) / .45));
      if (t < 1) raf = requestAnimationFrame(frame); else { raf = 0; root.classList.remove('is-moving'); }
    }
    function go(v, ms = 1300) {
      if (!W) { view = root.dataset.view = v; return; } // 弹窗没打开时没有尺寸
      view = root.dataset.view = v; scene = compute(v); to = scene.pts; labels();
      cancelAnimationFrame(raf); raf = 0;
      if (still.matches || !cur || !ms) { cur = to; root.classList.remove('is-moving'); return draw(1); }
      from = cur; t0 = performance.now(); dur = ms; root.classList.add('is-moving'); raf = requestAnimationFrame(frame);
    }
    function size() {
      const w = cv.clientWidth, h = cv.clientHeight; if (!w || (w === W && h === H)) return;
      const dpr = Math.min(devicePixelRatio || 1, 2); W = w; H = h; narrow = small.matches;
      cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); go(view, 0);
    }
    size(); new ResizeObserver(size).observe(cv);
    // 字体到了卡片宽度会变，重算一次；首页在这时从标志的 x 散开
    if (root.hasAttribute('data-intro') && !still.matches) { cur = compute('mark').pts; draw(0); }
    document.fonts.ready.then(() => go(view, root.hasAttribute('data-intro') ? 1700 : 0));
    // 滚动时橙点离开画布，原位留一个空圈（site.js 的 .traveller 接着画）
    return { go, at: () => { const b = cv.getBoundingClientRect(), [x, y, r] = cur[tracked]; return [b.left + x, b.top + y, Math.max(r * 1.5, narrow ? 5 : 9)]; }, leave: on => { if (on !== away) { away = on; if (!raf) draw(1); } } };
  };
})();
