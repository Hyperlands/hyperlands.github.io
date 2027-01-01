// 语言切换（同站点其他页，记进 wtfml-lang）、一秒钟的重放与计数、走动图的读数
(function () {
  var R = document.documentElement, $ = function (s, e) { return [].slice.call((e || document).querySelectorAll(s)); };

  function sync() {
    var en = R.lang === 'en', tip = en ? '切换到中文' : 'Switch to English';
    document.title = R.dataset[en ? 'titleEn' : 'titleZh'];
    $('[data-lang-toggle]').forEach(function (b) { b.title = tip; b.setAttribute('aria-label', tip); });
  }
  sync();
  $('[data-lang-toggle]').forEach(function (b) {
    b.addEventListener('click', function () {
      R.lang = R.lang === 'en' ? 'zh-CN' : 'en';
      try { localStorage.setItem('wtfml-lang', R.lang === 'en' ? 'en' : 'zh'); } catch (e) {}
      sync();
    });
  });

  // 一秒钟放慢四倍：遮罩和计数共用一个时钟，走到哪一帧就数到哪一帧
  $('[data-sweep]').forEach(function (box) {
    var starts = JSON.parse(box.dataset.sweep), raf;
    function play() {
      cancelAnimationFrame(raf);
      var t0;
      (function step(now) {
        if (now === undefined) { box.style.setProperty('--p', 0); raf = requestAnimationFrame(step); return; }
        t0 = t0 || now;
        var ms = Math.min((now - t0) / 4, 1000);
        box.style.setProperty('--p', ms / 1000);
        for (var k in starts) box.querySelector('[data-count="' + k + '"]').textContent = ms < 1000 ? starts[k].filter(function (s) { return s <= ms; }).length : starts[k].length;
        if (ms < 1000) raf = requestAnimationFrame(step);
      })();
    }
    play();
    $('[data-replay]').forEach(function (b) { b.addEventListener('click', play); });
  });

  // 走动图：指到哪一刻，读出每条线的帧数
  $('[data-walk]').forEach(function (box) {
    var d = JSON.parse(box.dataset.walk), plot = box.querySelector('.plot'), cur = box.querySelector('.cursor'), tip = box.querySelector('.tip'), n = d.lines[0][2].length;
    plot.addEventListener('pointermove', function (e) {
      var r = plot.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left) / r.width * n))), en = R.lang === 'en', x = (i + .5) / n;
      cur.hidden = tip.hidden = false;
      cur.style.left = x * 100 + '%';
      tip.style.left = x * 100 + '%'; tip.style.translate = (x > .5 ? '-100%' : '0') + ' 0';
      tip.textContent = (i * d.step / 1000).toFixed(2) + (en ? ' s\n' : ' 秒\n') + d.lines.map(function (k) {
        var v = k[2][Math.min(i, k[2].length - 1)];
        return k[en ? 1 : 0] + ' ' + v[0].toFixed(0) + (en ? ', slowest ' : '，最慢 ') + v[1].toFixed(0);
      }).join('\n');
    });
    plot.addEventListener('pointerleave', function () { cur.hidden = tip.hidden = true; });
  });
})();
