// Hyperlands 组织首页共用的部分：场景的装入与切换、项目轮换、第二屏、语言切换、标签页隐藏时全停、点进项目的转场
// 画面在 scenes/<名>/ 里，场景表和按需下载在 index.html 的 homeScenes
(function () {
  var R = document.documentElement;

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

  // —— 场景：一个场景占一层 .stage；切换时新的一层淡入盖住旧的，字从原来的位置滑到新排版的位置 ——
  var S = window.homeScenes, stage = document.querySelector('.scene');
  var scene = null, busy = false, playing = false, moreOpen = false, TEXT = ['.mark', '.name', '.motto', '.projects'];
  function mount(name, intro) {
    var def = S[name], box = document.createElement('div');
    box.className = 'stage'; stage.appendChild(box);
    var s = def.mount(box, { intro: intro });
    s.name = name; s.box = box; s.def = def;
    if (moreOpen && s.deepen) s.deepen();
    return s;
  }
  // 字在屏上的实际位置（不算 transform 动画）：左上角和行高
  function spots() {
    return TEXT.map(function (q) {
      var el = document.querySelector(q), r = document.createRange(), t;
      if (/name|motto/.test(q)) r.selectNodeContents(el); else r.selectNode(el);
      t = r.getBoundingClientRect(); return { el: el, x: t.left, y: t.top, w: t.width, h: t.height };
    });
  }
  // 换场景：先把新场景的文件下好、画出第一帧，再动
  S.use = function (name) {
    if (busy || !S[name] || !scene || name === scene.name) return Promise.resolve();
    busy = true;
    try { sessionStorage.setItem('home-scene', name); } catch (e) {}  // 手动选的只管这次访问
    return S.load(name).then(function () {
      var next = mount(name, false), old = scene;
      next.box.style.opacity = 0;
      return next.ready.then(function () {
        next.start();
        var from = spots();
        R.dataset.scene = name;
        spots().forEach(function (b, i) {  // 新排版已生效：从旧位置、旧字号滑过来
          var a = from[i], k = /name|motto|mark/.test(TEXT[i]) ? a.h / b.h : 1, e = b.el.getBoundingClientRect();
          b.el.style.transformOrigin = '0 0';
          b.el.animate([{ transform: 'translate(' + (a.x - e.left - k * (b.x - e.left)) + 'px,' + (a.y - e.top - k * (b.y - e.top)) + 'px) scale(' + k + ')' }, { transform: 'none' }], { duration: 1500, easing: 'cubic-bezier(.45, 0, .15, 1)' })
            .onfinish = function () { b.el.style.transformOrigin = ''; };
        });
        dress(S[name], true);
        scene = next;
        return next.box.animate({ opacity: [0, 1] }, { duration: 1500, easing: 'ease-in-out', fill: 'forwards' }).finished;
      }).then(function () {
        next.box.style.opacity = ''; next.box.getAnimations().forEach(function (a) { if (a.effect.target === next.box) a.cancel(); });
        old.destroy(); old.box.remove(); busy = false;
      });
    }).catch(function (e) { busy = false; console.error(e); });
  };
  // 花饰换成这个场景的（多个项目时每个按钮一朵）
  function dress(def, fade) {
    document.querySelectorAll('.bud svg, svg.fleuron').forEach(function (s) {
      var put = function () { s.setAttribute('class', (s.closest('.bud') ? '' : 'fleuron ') + 'b-' + (def === S.sakura ? 'sakura' : def.name)); s.innerHTML = s.closest('.bud') ? def.bud : def.fleuron || s.innerHTML; };
      if (!fade) return put();
      s.animate({ opacity: [1, 0] }, { duration: 350, easing: 'ease-in' }).onfinish = function () { put(); s.animate({ opacity: [0, 1] }, { duration: 600, easing: 'ease-out' }); };
    });
  }
  // 标签页藏起来：场景和 CSS 动画全停；回来接着动，时间不跳
  document.addEventListener('visibilitychange', function () {
    R.classList.toggle('is-paused', document.hidden);
    if (scene && playing) scene[document.hidden ? 'stop' : 'start']();
  });
  // —— 项目轮换：两个以上才开。一行走完 7 秒（CSS 里底线那条 p-fill 动画）换下一行，悬停、键盘焦点、滚走、标签页藏起都由 CSS 停住那条动画 ——
  var dir = document.querySelector('.projects'), rows = [].slice.call(dir.querySelectorAll('.project'));
  var list = rows.map(function (a) { return a.cloneNode(true); });  // 第二屏「全部项目」
  function pair(zh, en) {
    return [['t-zh', zh], ['t-en', en]].map(function (x) { var s = document.createElement('span'); s.className = x[0]; s.textContent = x[1]; if (x[0] === 't-en') s.lang = 'en'; return s; });
  }
  if (rows.length > 1) {
    var cur = 0, fleuron = dir.querySelector('.fleuron'), box = document.createElement('div'), from = null;
    box.className = 'buds'; box.setAttribute('role', 'group'); box.setAttribute('aria-labelledby', 'projects-h');
    var buds = rows.map(function (a, i) {
      var b = document.createElement('button'), sr = document.createElement('span'), name = a.querySelector('b').textContent;
      b.type = 'button'; b.className = 'bud'; sr.className = 'sr'; sr.append.apply(sr, pair('显示 ' + name, 'Show ' + name));
      b.innerHTML = '<svg viewBox="-12 -12 24 24" aria-hidden="true"></svg>';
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
      cur = n; if (!right && scene && scene.gust) scene.gust(); show();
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
    if (moreOpen) return;
    moreOpen = true;
    var more = document.getElementById('more'), hint = document.querySelector('.hint');
    list.forEach(function (a, i) { a.style.setProperty('--i', i + 1); more.querySelector('.list').appendChild(a); });
    more.hidden = hint.hidden = false;
    R.classList.add('has-more');
    if (scene && scene.deepen) scene.deepen();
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

  function go() { if (playing) return; playing = true; if (scene) scene.start(); }
  // 第一个场景：index.html 开头已经在下它的文件；画出第一帧后入场（window.homeFirst，和字体一起等）
  window.homeFirst = S.load(R.dataset.scene).then(function () {
    scene = mount(R.dataset.scene, true);
    dress(scene.def);
    if (playing) scene.start();
    return scene.ready;
  });
  if (R.classList.contains('is-ready')) go(); else document.addEventListener('home-ready', go);
})();
