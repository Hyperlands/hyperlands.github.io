// mydosu 主页：装上清晨和夜晚两个场景，画名字的倒影，跟着滚动从清晨换到夜晚
(function () {
  var R = document.documentElement, $ = function (q) { return document.querySelector(q); };
  var dawnBox = $('.dawn'), nightBox = $('.night');
  var clamp = function (x) { return Math.max(0, Math.min(1, x)); }, ease = function (x) { x = clamp(x); return x * x * (3 - 2 * x); };
  var made = $('.made'), dawn = null, night = null, seen = R.classList.contains('seen');
  if (myDay.back) scrollTo({ top: myDay.back * innerHeight, behavior: 'instant' });

  // —— 场景 ——
  function put(u) { return new Promise(function (ok, no) { var css = /css$/.test(u), e = document.createElement(css ? 'link' : 'script'); if (css) { e.rel = 'stylesheet'; e.href = '../../' + u; } else { e.src = '../../' + u; e.async = false; } e.onload = ok; e.onerror = no; document.head.appendChild(e); }); }
  function mount(name, box, from, text, intro) {
    homeScenes[name] = homeScenes[name] || {};
    return Promise.all([put('scenes/' + name + '/scene.css'), put('scenes/' + name + '/scene.js')]).then(function () {
      SceneGL.from = from; SceneGL.text = text;
      var s = homeScenes[name].mount(box, { intro: intro });
      return s.ready.then(function () { box.classList.add('on'); return s; });
    });
  }
  window.homeScenes = {};
  function dawnIn() { return mount(myDay.dawn, dawnBox, 0, [['.name h1'], ['.name h1']], !seen).then(function (s) { dawn = s; }); }
  function nightIn() { return mount(myDay.night, nightBox, made.offsetTop / innerHeight, [['.doors'], ['.doors']], false).then(function (s) { night = s; }); }
  function oops(e) { console.error(e); }
  function ready() { if (R.classList.contains('is-ready')) return; R.classList.add('is-ready'); tick(); }
  // 先装眼前这一屏的，再装另一屏的
  var low = scrollY > innerHeight / 2, first = put('scenes/gl.js').then(low ? nightIn : dawnIn);
  first.catch(oops).then(low ? dawnIn : nightIn).catch(oops);
  Promise.all([first, document.fonts.load('italic 500 40px "Cormorant Garamond"', 'mydosu')]).then(ready, ready);
  setTimeout(ready, 3000);

  // —— 名字的倒影：把字翻过来，一行一行错开画，越往下波纹越宽 ——
  var mir = $('.mirror'), mx = mir.getContext('2d'), ink = document.createElement('canvas'), fs = 0, K = 1;
  function fit() {
    fs = parseFloat(getComputedStyle($('.name h1')).fontSize); K = Math.min(devicePixelRatio || 1, 2);
    mir.width = ink.width = Math.round(fs * 3 * K); mir.height = ink.height = Math.round(fs * .78 * K);
    var c = ink.getContext('2d'); c.scale(K, K); c.font = 'italic 500 ' + fs + 'px "Cormorant Garamond"'; c.letterSpacing = -.005 * fs + 'px'; c.fillStyle = '#fff';
    c.translate(.12 * fs, 0); c.scale(1, -1); c.fillText('mydosu', 0, 0);   // 基线落在最上沿：字从水面往下长
    c.globalCompositeOperation = 'destination-out'; c.lineWidth = .05 * fs; c.lineJoin = 'round'; c.scale(1, -1); c.translate(0, -.06 * fs); c.fillText('mydosu', 0, 0); c.strokeText('mydosu', 0, 0);   // y 的尾巴伸到水面以下，倒影在它旁边让开一圈
  }
  function ripple(t) {
    var w = mir.width, h = mir.height, y = 0;
    mx.clearRect(0, 0, w, h);
    while (y < h) {
      var d = y / h, step = Math.max(1, Math.round(K * (1 + d * 1.6))), a = fs * K * (.003 + .030 * d), f = 34 / (1 + 2.2 * d);
      var dx = a * (Math.sin(d * f * 2.1 - t * 1.5) * .6 + Math.sin(d * f * 4.7 - t * 2.3 + 1) * .4);
      mx.globalAlpha = .5 * Math.pow(1 - d, 1.25) * (.82 + .18 * Math.sin(d * f * 3.1 - t * 1.9));
      mx.drawImage(ink, 0, y, w, step, dx, y, w, step); y += step;
    }
  }

  // —— 每一帧：滚到哪儿，就是一天里的什么时候 ——
  var raf = 0, last = 0, T = 0, y = scrollY, on = {};
  function run(name, s, go) { if (!s || on[name] === go) return; on[name] = go; go ? s.start() : s.stop(); }
  function tick(now) {
    raf = requestAnimationFrame(tick); now = now || performance.now(); var dt = Math.min(.05, (now - (last || now)) / 1000); last = now; T += dt;
    var H = innerHeight; y += (scrollY - y) * (1 - Math.exp(-dt / .07)); if (Math.abs(scrollY - y) < .3) y = scrollY;
    var p = ease((y - made.offsetTop + H * .88) / (H * .8));
    nightBox.style.cssText = '--p:' + p.toFixed(4) + ';visibility:' + (p > 0 ? 'visible' : 'hidden');
    dawnBox.style.visibility = p < 1 ? 'visible' : 'hidden';
    run('dawn', dawn, p < 1); run('night', night, p > 0);
    if (p < 1 && y < H && fs) ripple(T);
  }
  // 换页前后：记下离开时在哪一屏；浏览器恢复滚动位置以后直接到位，不从清晨滑过去
  addEventListener('pagehide', function () { try { sessionStorage.setItem('mydosu-screen', (scrollY / innerHeight).toFixed(3)); } catch (e) {} });
  addEventListener('pagereveal', function () { y = scrollY; if (raf) { cancelAnimationFrame(raf); tick(); } });
  // 指到一个入口，花枝一颤、抖落雪粉（各场景自己的一阵风）
  document.querySelectorAll('.doors a').forEach(function (a) { a.addEventListener('pointerenter', function () { if (night && night.gust) night.gust(); }); });
  addEventListener('resize', fit); document.fonts.ready.then(fit);
  document.addEventListener('visibilitychange', function () { if (document.hidden) { cancelAnimationFrame(raf); last = 0; run('dawn', dawn, false); run('night', night, false); } else if (R.classList.contains('is-ready')) { cancelAnimationFrame(raf); tick(); } });
  if (seen || low) { $('.curtain').remove(); ready(); }
})();
