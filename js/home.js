// Hyperlands 组织首页：项目轮换、第二屏、语言切换、樱枝摇摆与视差、画布粒子（花瓣 / 飞鸟 / 散景 / 浮尘）、天空视频、标签页隐藏时全停、点进项目的转场
// 参数照原壁纸 scene.json（见 官网/素材/sakura-web/场景说明.md），换算到 1920×1080 的屏上
(function () {
  var R = document.documentElement;
  var coarse = matchMedia('(pointer: coarse)').matches;
  var small = matchMedia('(max-width: 760px)').matches || coarse;  // 手机：粒子减到三分之一上下
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // —— 语言：页内切换，记进 wtfml-lang（启动器站也照这个走） ——
  function syncLangBtn() {
    var tip = R.lang === 'en' ? '切换到中文' : 'Switch to English';
    document.querySelectorAll('[data-lang-toggle]').forEach(function (b) {
      b.title = tip;
      b.setAttribute('aria-label', tip);
    });
  }
  syncLangBtn();
  document.querySelectorAll('[data-lang-toggle]').forEach(function (b) {
    b.addEventListener('click', function () {
      var en = R.lang !== 'en';
      R.lang = en ? 'en' : 'zh-CN';
      syncLangBtn();
      try { localStorage.setItem('wtfml-lang', en ? 'en' : 'zh'); } catch (e) {}
    });
  });

  // —— 点进项目：字淡出、幕布换成启动器站的深底，再走；那边按「从主页进来」从 #10121A 退开并升起 ——
  //    点进成员目录（data-soft）：同样淡出，幕布是樱花白，那边从白幕退开
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a.project, a[data-soft]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (a.hasAttribute('data-soft')) R.classList.add('is-soft');
    else try { sessionStorage.setItem('wtfml-enter', 'home'); } catch (err) {}
    R.classList.add('is-leaving');
    setTimeout(function () { location.href = a.href; }, 500);
  });
  addEventListener('pageshow', function (e) { if (e.persisted) R.classList.remove('is-leaving', 'is-soft', 'from-dark', 'from-back'); });  // 后退回来（bfcache）复原

  var video = document.getElementById('sky');
  var back = document.getElementById('fx-back'), front = document.getElementById('fx-front');
  if (!back.getContext) return;
  // 天空：视频有新帧（30fps）才画一次；暂停、标签页藏起、加载失败时自然不画。
  // 视频不直接上屏的缘由见 css/home.css .sky。画布别设 alpha:false / desynchronized：没验证过，可能重新出现黑影
  var skyCanvas = document.getElementById('sky-canvas'), skyG = skyCanvas.getContext('2d');
  if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(function paintSky() {
    skyG.drawImage(video, 0, 0, skyCanvas.width, skyCanvas.height);
    video.requestVideoFrameCallback(paintSky);
  });
  var bc = back.getContext('2d'), fc = front.getContext('2d');
  var layers = ['f1', 'f2', 'f3'].map(function (k) { var el = document.querySelector('.' + k); return { box: el, img: el.querySelector('img') }; });
  var sky = document.querySelector('.layer.sky'), veil = document.querySelector('.veil');

  // 天空视频、高分屏用的大樱枝都等页面加载完再取（首屏只要海报图和小图）
  addEventListener('load', function () {
    video.src = 'assets/home/sky-loop.mp4';
    if (!document.hidden) video.play().catch(function () {});
    sharpen();
    addEventListener('resize', sharpen);
  });
  // 按这一层在屏上实际多宽 × 像素比，挑够用的最小一档；比现在的清楚才换，先解码好再换，不闪
  function sharpen() {
    document.querySelectorAll('.scene img[data-hi]').forEach(function (img) {
      // 手机像素比按 2 算，省流量
      var need = img.getBoundingClientRect().width * Math.min(devicePixelRatio || 1, small ? 2 : 3), cur = +img.dataset.cur || img.naturalWidth || 0, pick = null;
      img.dataset.hi.split(',').forEach(function (c) {
        var w = +c.trim().split(' ')[0], u = c.trim().split(' ')[1];
        if (w > cur && (!pick || (pick.w < need ? w > pick.w : (w >= need && w < pick.w)))) pick = { w: w, u: u };
      });
      if (!pick || cur >= need) return;
      img.dataset.cur = pick.w;
      var n = new Image(); n.src = pick.u;
      (n.decode ? n.decode() : Promise.resolve()).then(function () { img.src = pick.u; }, function () {});
    });
  }

  // —— 尺寸 ——
  var W, H, DPR, U, lift;
  function resize() {
    W = innerWidth; H = innerHeight;
    DPR = Math.min(devicePixelRatio || 1, small ? 1.25 : 1.5);
    [back, front].forEach(function (c) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); });
    U = Math.min(2, Math.max(.62, Math.sqrt(W * H / 2073600)));  // 相对 1920×1080 的尺度
    // 滚完一屏，各层往上走多远：近的快、远的慢，至少走到整枝出画面
    lift = layers.map(function (L, i) { return Math.max(H * [1, 1.25, 1.5][i], L.box.offsetTop + L.box.offsetHeight + H * .04); });
  }
  resize();
  addEventListener('resize', resize);

  var rnd = function (a, b) { return a + Math.random() * (b - a); };

  // —— 花瓣贴图：五瓣樱花的一片，尖上一个小缺口；白到淡粉几档（原层 rosepetals，颜色 255,255,255 ~ 255,192,248） ——
  function petalSprite(tip, base) {
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var g = c.getContext('2d');
    g.beginPath();
    g.moveTo(32, 60);
    g.bezierCurveTo(10, 46, 6, 18, 24, 6);
    g.quadraticCurveTo(29, 4, 32, 11);
    g.quadraticCurveTo(35, 4, 40, 6);
    g.bezierCurveTo(58, 18, 54, 46, 32, 60);
    var gr = g.createLinearGradient(32, 60, 32, 4);
    gr.addColorStop(0, base); gr.addColorStop(1, tip);
    g.fillStyle = gr; g.fill();
    g.globalAlpha = .18; g.strokeStyle = base; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(32, 56); g.quadraticCurveTo(31, 34, 32, 16); g.stroke();
    return c;
  }
  var petalImgs = [
    petalSprite('#FFFFFF', '#FFD6E4'), petalSprite('#FFF4F8', '#FFC0D8'),
    petalSprite('#FFE9F2', '#F9A9C6'), petalSprite('#FFFFFF', '#FFC6EE')
  ];
  // 散景、浮尘：原层的柔边光斑，染成偏暖的白（原层暖金 colorn .965 .698 .271 是叠加发光；这里普通混合，压在蓝天上要淡一些才像光）和浅粉
  function tint(img, color) {
    var c = document.createElement('canvas'); c.width = 64; c.height = 64;
    var g = c.getContext('2d'); g.drawImage(img, 0, 0, 64, 64);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, 64, 64);
    return c;
  }
  var bokehSrc = new Image(), birds = new Image(), glowGold = null, glowPink = null, glowWarm = null;
  bokehSrc.onload = function () { glowGold = tint(bokehSrc, '#FFE6B8'); glowPink = tint(bokehSrc, '#FFD3E6'); glowWarm = tint(bokehSrc, '#FFF8E0'); };
  bokehSrc.src = 'assets/home/particle-bokeh.webp';
  birds.src = 'assets/home/particle-birds.webp';  // 8×2 共 16 帧振翅，一帧 128×120，一秒一圈

  // —— 粒子 ——
  var N = small ? { back: 14, front: 12, bokeh: 5, dust: 16, birds: 2 } : { back: 38, front: 30, bokeh: 14, dust: 46, birds: 4 };
  function petal(layer, anywhere) {
    var near = layer === 'front';
    var p = {
      near: near,
      s: (near ? rnd(15, 30) : rnd(7, 14)) * U,
      a: near ? rnd(.78, .95) : rnd(.38, .55),          // 远景那几组 alpha .47
      vx: -(near ? rnd(55, 105) : rnd(30, 60)) * U,      // 原层 velocity (-100~-50, -100~-15)：往左下飘
      vy: (near ? rnd(28, 70) : rnd(16, 40)) * U,
      r: rnd(0, 6.283), vr: rnd(-2.2, 2.2), f: rnd(0, 6.283), vf: rnd(1.2, 3.4),
      ph: rnd(0, 100), img: petalImgs[(Math.random() * petalImgs.length) | 0]
    };
    if (anywhere) { p.x = rnd(-.05, 1.05) * W; p.y = rnd(-.05, 1) * H; }
    else if (Math.random() < .62) { p.x = rnd(.1, 1.35) * W; p.y = -p.s * 2; }      // 从上沿（樱枝底下）落下
    else { p.x = W + p.s * 2; p.y = rnd(-.1, .75) * H; }                             // 从右边吹进来
    return p;
  }
  function glow(kind) {
    var b = kind === 'bokeh';
    return { kind: kind, x: rnd(0, W), y: rnd(0, H), s: b ? rnd(40, 200) * .62 * U : rnd(4, 11) * U,
      life: rnd(3, 10), t: rnd(-3, 0), fo: rnd(3, 7), ox: rnd(.5, 1), ph: rnd(0, 100), pink: Math.random() < .3 };
  }
  function bird() { return { x: W + rnd(20, 120), y: rnd(.32, .6) * H, vx: -rnd(62, 92) * U, vy: -rnd(6, 16) * U, s: rnd(46, 56) * .55 * U, ph: rnd(0, 16) }; }
  var backP = [], frontP = [], glows = [], flock = [], nextBird = 1.5;
  for (var i = 0; i < N.back; i++) backP.push(petal('back', true));
  for (i = 0; i < N.front; i++) frontP.push(petal('front', true));
  for (i = 0; i < N.bokeh; i++) glows.push(glow('bokeh'));
  for (i = 0; i < N.dust; i++) glows.push(glow('dust'));

  // —— 视差：鼠标带着各层按深度挪（原壁纸 parallaxDepth 远 2 / 中 4 / 近 6，延迟 2 秒跟上） ——
  var mx = 0, my = 0, tx = 0, ty = 0;
  if (fine) addEventListener('pointermove', function (e) { tx = e.clientX / W * 2 - 1; ty = e.clientY / H * 2 - 1; }, { passive: true });

  var t0 = 0, last = 0, raf = 0, started = false, lite = false, slow = [], prev = 0;
  function wind(t) { return 1 + .35 * Math.sin(t * .13) + .2 * Math.sin(t * .41 + 1) + 1.6 * Math.exp(-t / 2.2); }  // 开场一阵风，之后忽强忽弱

  var deep = null, lastY = 0, lastV = -1, gust = 0;  // deep：第二屏的虚化层，没有第二屏时是 null；gust：换项目时带起的一阵风
  // 往下滚时粒子跟着往上让（近的让得多）；从上沿出去的从下沿补回来
  function rise(p, d) { p.y -= d; if (d > 0 && p.y < -60) p.y += H + 120; else if (d < 0 && p.y > H + 60) p.y -= H + 120; }

  function drawPetal(g, p, t, dt, k) {
    p.x += (p.vx * k + Math.sin(t * .9 + p.ph) * 26 * U) * dt;
    p.y += (p.vy + Math.cos(t * .7 + p.ph) * 14 * U) * dt;
    p.r += p.vr * dt; p.f += p.vf * dt;
    var fl = Math.cos(p.f), sx = Math.abs(fl) < .14 ? (fl < 0 ? -.14 : .14) : fl;  // 翻面：一侧压扁
    var c = Math.cos(p.r), s = Math.sin(p.r);
    g.globalAlpha = p.a * (.75 + .25 * Math.abs(fl));
    g.setTransform(c * DPR, s * DPR, -s * sx * DPR, c * sx * DPR, p.x * DPR, p.y * DPR);
    g.drawImage(p.img, -p.s / 2, -p.s / 2, p.s, p.s);
    return p.x < -60 || p.y > H + 60;
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!t0) { t0 = now; last = now; }
    var dt = Math.min(.05, (now - last) / 1000); last = now;
    var t = (now - t0) / 1000;
    // 机器带不动（没有显卡加速时常见）：开场后连续 3 秒平均一帧超过 28ms，就把粒子减半、画布按 1 倍像素画，只降一次
    if (!lite && t > 3) {
      slow.push(now - prev); if (slow.length > 180) slow.shift();
      if (slow.length >= 30 && t > 6 && slow.reduce(function (s, x) { return s + x; }, 0) / slow.length > 28) {
        lite = true; small = true; backP.length >>= 1; frontP.length >>= 1; glows.length >>= 1; N.birds = Math.min(N.birds, 2); resize();
      }
    }
    prev = now;

    // 视差缓动
    var e = 1 - Math.exp(-dt / .7);
    mx += (tx - mx) * e; my += (ty - my) * e;
    var px = 4 * U;
    // 滚到第二屏：0 → 1，花枝上移出画面、天空推近，虚化层淡入
    var Y = deep ? scrollY : 0, v = Math.min(1, Math.max(0, Y / H)), dY = Y - lastY; lastY = Y;
    sky.style.transform = 'translate3d(' + (-mx * px * .5).toFixed(2) + 'px,' + (-my * px * .3 - v * H * .05).toFixed(2) + 'px,0) scale(' + (1 + v * .12).toFixed(4) + ')';
    if (deep && v !== lastV) {  // 没滚就不写，静置时不多花力气
      lastV = v;
      var f = Math.min(1, v / .45);  // 花枝在滚过半屏前就虚掉：先盖上虚的，再撤掉清楚的
      deep.sky.style.opacity = (v * .85).toFixed(3); deep.dusk.style.opacity = v.toFixed(3); veil.style.opacity = (1 - v).toFixed(3);
      // 远景：滚头 8% 先换成下沿渐隐的虚图，再往上走，边走边化进天里
      deep.soft[0].style.opacity = Math.min(1, v / .04, Math.max(0, (.75 - v) / .5)).toFixed(3); layers[0].img.style.opacity = Math.min(1, Math.max(0, 2 - v / .04)).toFixed(3);
      for (var d = 1; d < 3; d++) { deep.soft[d].style.opacity = Math.min(1, f * 2).toFixed(3); layers[d].img.style.opacity = Math.min(1, 2 - f * 2).toFixed(3); }
      layers.forEach(function (L) { L.box.style.visibility = v < 1 ? '' : 'hidden'; });
    }

    // 樱枝摇摆（foliagesway：四阶正弦叠加，越近越快）+ 水波微动；只转图片，外框留给入场和视差
    for (var j = 0; j < 3; j++) {
      var L = layers[j], depth = [2, 4, 6][j], sp = [1.2, 1.6, 2.2][j] * .55, amp = [.38, .62, .95][j];
      var a = amp * (Math.sin(t * sp + j) + .32 * Math.sin(t * sp * 2.3 + 1.7 + j) + .12 * Math.sin(t * sp * 4.1 + .4));
      var wy = Math.sin(t * 1.25 * .6 + j * 2) * 2.2 * U;
      if (v === 1) continue;  // 花枝都出画面了
      L.img.style.transform = 'rotate(' + a.toFixed(3) + 'deg) translate3d(0,' + wy.toFixed(2) + 'px,0)';
      if (v) deep.soft[j].style.transform = L.img.style.transform;
      L.box.style.transform = 'translate3d(' + (-mx * px * depth).toFixed(2) + 'px,' + (-my * px * depth * .6 - (j ? v : Math.max(0, v - .08) / .92) * lift[j]).toFixed(2) + 'px,0)';
    }

    gust *= Math.exp(-dt / .8);
    var k = wind(t) + 1.8 * gust;
    if (dY) {
      backP.concat(flock).forEach(function (p) { rise(p, dY * .25); });
      frontP.concat(glows).forEach(function (p) { rise(p, dY * .5); });
    }
    // 后层：飞鸟 + 远景花瓣（在樱枝后面）
    bc.setTransform(1, 0, 0, 1, 0, 0); bc.clearRect(0, 0, back.width, back.height);
    if (birds.complete && birds.naturalWidth) {
      nextBird -= dt;
      if (nextBird <= 0 && flock.length < N.birds) { flock.push(bird()); if (Math.random() < .5 && flock.length < N.birds) { var b2 = bird(); b2.x += rnd(30, 90) * U; b2.y += rnd(-30, 30) * U; flock.push(b2); } nextBird = rnd(5, 10); }
      bc.globalAlpha = .88;
      for (j = flock.length - 1; j >= 0; j--) {
        var b = flock[j];
        b.x += b.vx * dt; b.y += b.vy * dt + Math.sin(t * 2 + b.ph) * 4 * U * dt;
        var fr = Math.floor(t * 16 + b.ph) % 16, w = b.s * 128 / 120;
        bc.setTransform(-DPR, 0, 0, DPR, b.x * DPR, b.y * DPR);  // 贴图头朝右，原层水平镜像，往左飞
        bc.drawImage(birds, (fr % 8) * 128, (fr >> 3) * 120, 128, 120, -w / 2, -b.s / 2, w, b.s);
        if (b.x < -80) flock.splice(j, 1);
      }
    }
    for (j = 0; j < backP.length; j++) if (drawPetal(bc, backP[j], t, dt, k)) backP[j] = petal('back');

    // 前层：先散景、浮尘，再是近景花瓣（樱枝前面）
    fc.setTransform(1, 0, 0, 1, 0, 0); fc.clearRect(0, 0, front.width, front.height);
    if (glowGold) {
      for (j = 0; j < glows.length; j++) {
        var q = glows[j];
        q.t += dt;
        if (q.t > q.life) { glows[j] = glow(q.kind); continue; }
        if (q.t < 0) continue;
        var u = q.t / q.life, fade = u < .3 ? u / .3 : u > .7 ? (1 - u) / .3 : 1;  // 淡入 .3、淡出 .7
        var al = (q.kind === 'bokeh' ? .32 : .7) * fade * (.72 + .18 * Math.sin(t * q.fo + q.ph));
        var ox = Math.sin(t * q.ox + q.ph) * 10 * U, oy = Math.cos(t * q.ox * .8 + q.ph) * 10 * U;
        fc.globalAlpha = al;
        fc.setTransform(DPR, 0, 0, DPR, (q.x + ox - mx * px * 6) * DPR, (q.y + oy - my * px * 3.6) * DPR);
        fc.drawImage(q.kind === 'bokeh' ? glowGold : (q.pink ? glowPink : glowWarm), -q.s / 2, -q.s / 2, q.s, q.s);
      }
    }
    for (j = 0; j < frontP.length; j++) if (drawPetal(fc, frontP[j], t, dt, k)) frontP[j] = petal('front');
  }

  function start() { if (raf || document.hidden) return; last = performance.now(); if (t0) t0 += last - pausedAt; raf = requestAnimationFrame(frame); }
  var pausedAt = 0;
  function stop() { cancelAnimationFrame(raf); raf = 0; pausedAt = performance.now(); }
  // 标签页藏起来：画布、视频、CSS 动画全停；回来接着动，时间不跳
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { stop(); video.pause(); R.classList.add('is-paused'); }
    else { R.classList.remove('is-paused'); if (video.src) video.play().catch(function () {}); if (started) start(); }
  });
  // —— 项目轮换：两个以上才开。一行走完 7 秒（CSS 里底线那条 p-fill 动画）换下一行，悬停、键盘焦点、滚走、标签页藏起都由 CSS 停住那条动画 ——
  var dir = document.querySelector('.projects'), rows = [].slice.call(dir.querySelectorAll('.project'));
  var list = rows.map(function (a) { return a.cloneNode(true); });  // 第二屏「全部项目」
  function pair(zh, en) {
    return [['t-zh', zh], ['t-en', en]].map(function (x) { var s = document.createElement('span'); s.className = x[0]; s.textContent = x[1]; if (x[0] === 't-en') s.lang = 'en'; return s; });
  }
  if (rows.length > 1) {
    var cur = 0, fleuron = dir.querySelector('.fleuron'), petalD = fleuron.querySelector('path').getAttribute('d'), box = document.createElement('div'), from = null;
    box.className = 'buds'; box.setAttribute('role', 'group'); box.setAttribute('aria-labelledby', 'projects-h');
    var buds = rows.map(function (a, i) {
      var b = document.createElement('button'), sr = document.createElement('span'), name = a.querySelector('b').textContent;
      b.type = 'button'; b.className = 'bud'; sr.className = 'sr'; sr.append.apply(sr, pair('显示 ' + name, 'Show ' + name));
      b.innerHTML = '<svg viewBox="-12 -12 24 24" aria-hidden="true"><g>' + [-2, 2, -1, 1, 0].map(function (k) { return '<path class="p" style="--k:' + k + '" d="' + petalD + '"/>'; }).join('') +
        '<path class="c" d="M0 0C-4.6-1.4-4.8-6.4 0-11 4.8-6.4 4.6-1.4 0 0Z"/><path class="s" d="M0 .8C-3 .4-3.6-2-3.3-4.4-2-3.7-.9-3 0-1.8.9-3 2-3.7 3.3-4.4 3.6-2 3 .4 0 .8ZM-.45.4h.9v3.4h-.9Z"/><circle r="1.6"/></g></svg>';
      b.appendChild(sr); b.addEventListener('click', function () { turn(i); });
      box.appendChild(b); return b;
    });
    fleuron.replaceWith(box);
    var show = function () {
      rows.forEach(function (a, i) { a.classList.toggle('is-on', i === cur); a.inert = i !== cur; });
      buds.forEach(function (b, i) { if (i === cur) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    };
    var turn = function (n, right) {
      n = (n + rows.length) % rows.length;
      if (n === cur) return;
      var old = rows[cur];
      old.style.setProperty('--at', new DOMMatrix(getComputedStyle(old, '::after').transform).a);  // 没走完就被点走：底线停在原处淡掉
      dir.style.setProperty('--blow', right ? 1 : -1);
      rows.forEach(function (a) { a.classList.toggle('is-out', a === old); });
      dir.classList.add('is-turned');
      cur = n; gust = right ? 0 : 1; show();
    };
    dir.addEventListener('animationend', function (e) {
      if (e.animationName === 'p-fill') turn(cur + 1);
      else if (e.animationName === 'p-gone') e.target.classList.remove('is-out');
    });
    // 手机左右滑：竖着滑时浏览器接管滚动并发 pointercancel，不会走到这里
    dir.addEventListener('pointerdown', function (e) { from = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY }; });
    dir.addEventListener('pointermove', function (e) {
      var dx = from ? e.clientX - from.x : 0;
      if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(e.clientY - from.y) * 1.5) return;
      from = null; turn(cur + (dx < 0 ? 1 : -1), dx > 0);
    });
    ['pointerup', 'pointercancel'].forEach(function (k) { dir.addEventListener(k, function () { from = null; }); });
    new IntersectionObserver(function (es) { dir.classList.toggle('is-away', es[es.length - 1].intersectionRatio < .5); }, { threshold: .5 }).observe(dir);
    dir.classList.add('is-live'); show();
    openMore();
  }

  // —— 第二屏：有第二个项目或第一篇日志才打开 ——
  function openMore() {
    if (deep) return;
    var more = document.getElementById('more'), hint = document.querySelector('.hint');
    var el = function (tag, cls, to) { var x = document.createElement(tag); x.className = cls; to.appendChild(x); return x; };
    deep = { sky: el('i', '', sky), dusk: el('div', 'dusk', sky), soft: ['assets/home/flower-1-soft.webp', 'assets/home/flower-2-soft.webp', 'assets/home/flower-3-soft.webp'].map(function (u, i) {
      var m = el('img', 'soft', layers[i].box); m.alt = ''; m.src = u; return m;
    }) };
    list.forEach(function (a, i) { a.style.setProperty('--i', i + 1); more.querySelector('.list').appendChild(a); });
    more.hidden = hint.hidden = false;
    R.classList.add('has-more');
    hint.addEventListener('click', function () { more.scrollIntoView({ behavior: 'smooth' }); });
    new IntersectionObserver(function (es, io) { if (es[es.length - 1].isIntersecting) { more.classList.add('is-in'); io.disconnect(); } }, { rootMargin: '0px 0px -25% 0px' }).observe(more);
  }
  window.homePosts.then(function (posts) {
    if (!posts.length) return;
    openMore();
    var log = document.querySelector('.log'), ol = log.querySelector('.posts'), rest = log.querySelector('.rest');
    posts.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var items = posts.map(function (p, i) {
      var li = document.createElement('li'), a = document.createElement('a'), t = document.createElement('time'), b = document.createElement('b'), m = document.createElement('img');
      a.className = 'post'; a.href = p.link; if (a.origin === location.origin) a.setAttribute('data-soft', '');
      a.style.setProperty('--i', i < 5 ? i + 3 : i - 5);
      t.dateTime = p.date; t.textContent = p.date.replace(/-/g, '.');
      b.append.apply(b, pair(p.title.zh, p.title.en));
      m.src = 'members/' + p.author.toLowerCase() + '/avatar.webp'; m.width = m.height = 28; m.alt = m.title = p.author;
      a.append(t, b, m); li.appendChild(a); li.hidden = i >= 5; ol.appendChild(li); return li;
    });
    log.hidden = false; rest.hidden = items.length <= 5;
    rest.addEventListener('click', function () {
      items.forEach(function (li) { li.hidden = false; });
      rest.hidden = true;
      items[5].firstChild.focus({ preventScroll: true });  // 按钮没了，焦点交给展开的第一篇
    });
  });

  function go() { if (started) return; started = true; start(); }
  if (R.classList.contains('is-ready')) go(); else document.addEventListener('home-ready', go);
})();
