// mydosu 主页：装上清晨和夜晚两个场景，画名字的倒影和庭院的花瓣，跟着滚动换景
(function () {
  var R = document.documentElement, $ = function (q) { return document.querySelector(q); };
  var dawnBox = $('.dawn'), garden = $('.garden'), nightBox = $('.night'), dusk = $('.dusk');
  var clamp = function (x) { return Math.max(0, Math.min(1, x)); }, ease = function (x) { x = clamp(x); return x * x * (3 - 2 * x); };
  var made = $('.made'), post = $('.post'), dawn = null, night = null;

  // —— 语言（规则同全站） ——
  function tip() { var b = $('[data-lang-toggle]'), t = R.lang === 'en' ? '切换到中文' : 'Switch to English'; b.title = t; b.setAttribute('aria-label', t); }
  tip(); $('[data-lang-toggle]').addEventListener('click', function () { var en = R.lang !== 'en'; R.lang = en ? 'en' : 'zh-CN'; tip(); try { localStorage.setItem('wtfml-lang', en ? 'en' : 'zh'); } catch (e) {} });

  // —— 场景 ——
  function put(u) { return new Promise(function (ok, no) { var css = /css$/.test(u), e = document.createElement(css ? 'link' : 'script'); if (css) { e.rel = 'stylesheet'; e.href = '../../' + u; } else { e.src = '../../' + u; e.async = false; } e.onload = ok; e.onerror = no; document.head.appendChild(e); }); }
  function mount(name, box, from, text, intro) {
    homeScenes[name] = homeScenes[name] || {};
    return Promise.all([put('scenes/' + name + '/scene.css'), put('scenes/' + name + '/scene.js')]).then(function () {
      SceneGL.from = from; SceneGL.text = text;
      var s = homeScenes[name].mount(box, { intro: intro });
      return s.ready.then(function () { return s; });
    });
  }
  var work = ['.works b', '.works li:nth-child(2) small', '.works li:last-child small'];   // 压暗只圈字，不圈右边的箭头：矮窗口里箭头挨着月亮
  window.homeScenes = {};
  var first = put('scenes/gl.js').then(function () { return mount(myDay.dawn, dawnBox, 0, [['.name h1'], ['.name h1']], true); }).then(function (s) { dawn = s; });
  function ready() { if (R.classList.contains('is-ready')) return; R.classList.add('is-ready'); tick(); }
  Promise.all([first, document.fonts.load('italic 500 40px "Cormorant Garamond"', 'mydosu')]).then(ready, function (e) { console.error(e); ready(); });
  setTimeout(ready, 3000);
  first.catch(function () {}).then(function () { return mount(myDay.night, nightBox, made.offsetTop / innerHeight, [work, work], false); }).then(function (s) { night = s; }).catch(function (e) { console.error(e); });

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

  // —— 庭院的花瓣 ——
  var air = $('.garden canvas'), ax = air.getContext('2d'), bits = [];
  for (var i = 0; i < 46; i++) { var z = Math.pow(Math.random(), 2); bits.push({ x: Math.random(), y: Math.random(), z: z, p: Math.random() * 9, s: .6 + Math.random() * .8, c: ['#F9CFE0', '#F4B6D2', '#FCE3EC'][i % 3] }); }
  function petals(t, dt) {
    var W = innerWidth, H = innerHeight, k = Math.min(devicePixelRatio || 1, 2); if (air.width !== Math.round(W * k)) { air.width = Math.round(W * k); air.height = Math.round(H * k); }
    ax.setTransform(k, 0, 0, k, 0, 0); ax.clearRect(0, 0, W, H); var u = Math.min(W, H) / 1080 + .25;
    bits.forEach(function (b) {
      b.y += dt * (.022 + .05 * b.z) * b.s; b.x -= dt * (.018 + .03 * b.z + .012 * Math.sin(t * .7 + b.p)) * b.s;
      if (b.y > 1.05) { b.y = -.05; b.x = Math.random() * 1.3; } if (b.x < -.05) b.x = 1.05;
      var r = (4.2 + 11 * b.z) * u;
      ax.save(); ax.translate(b.x * W + Math.sin(t * .9 + b.p) * 14 * u, b.y * H); ax.rotate(t * .5 * b.s + b.p); ax.scale(1, .35 + .65 * Math.abs(Math.cos(t * .8 * b.s + b.p)));
      ax.globalAlpha = b.z > .7 ? .55 : .9; ax.filter = b.z > .7 ? 'blur(' + 2.2 * u + 'px)' : 'none'; ax.fillStyle = b.c;
      ax.beginPath(); ax.moveTo(0, r * .5); ax.bezierCurveTo(-r * .72, r * .1, -r * .5, -r * .62, -r * .1, -r * .56); ax.lineTo(0, -r * .42); ax.lineTo(r * .1, -r * .56); ax.bezierCurveTo(r * .5, -r * .62, r * .72, r * .1, 0, r * .5); ax.fill(); ax.restore();
    });
  }

  // —— 每一帧：滚到哪儿，就是一天里的什么时候 ——
  var raf = 0, last = 0, T = 0, y = scrollY, tx = 0, ty = 0, cx = 0, cy = 0, on = {};
  function run(name, s, go) { if (!s || on[name] === go) return; on[name] = go; go ? s.start() : s.stop(); }
  function tick(now) {
    raf = requestAnimationFrame(tick); now = now || performance.now(); var dt = Math.min(.05, (now - (last || now)) / 1000); last = now; T += dt;
    var H = innerHeight, k = 1 - Math.exp(-dt / .07); y += (scrollY - y) * k; if (Math.abs(scrollY - y) < .3) y = scrollY;
    cx += (tx - cx) * k * .12; cy += (ty - cy) * k * .12;
    var a = post.offsetTop, b = made.offsetTop, p = ease((y - a + H * 1.12) / (H * .86)), q = ease((y - b + H * 1.12) / (H * .86));
    garden.style.cssText = '--p:' + p.toFixed(4) + ';--mx:' + cx.toFixed(3) + ';--my:' + cy.toFixed(3) + ';visibility:' + (p > 0 && q < 1 ? 'visible' : 'hidden');
    nightBox.style.cssText = '--p:' + q.toFixed(4) + ';visibility:' + (q > 0 ? 'visible' : 'hidden'); dusk.style.opacity = clamp(q * 2.2);
    dawnBox.style.visibility = p < 1 ? 'visible' : 'hidden';
    run('dawn', dawn, p < 1); run('night', night, q > 0);
    if (p < 1 && y < H) ripple(T); if (p > 0 && q < 1) petals(T, dt);
  }
  // 指到一行作品，花枝一颤、抖落雪粉（各场景自己的一阵风）
  document.querySelectorAll('.works a').forEach(function (a) { a.addEventListener('pointerenter', function () { if (night && night.gust) night.gust(); }); });
  addEventListener('resize', fit); document.fonts.ready.then(fit);
  addEventListener('pointermove', function (e) { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  // 从文章页回来直接落在庭院：不拉幕，也不等清晨的场景
  if (location.hash) post.scrollIntoView();
  if (scrollY > innerHeight * .8) { y = scrollY; $('.curtain').remove(); ready(); }
  document.addEventListener('visibilitychange', function () { if (document.hidden) { cancelAnimationFrame(raf); last = 0; run('dawn', dawn, false); run('night', night, false); } else tick(); });
})();
