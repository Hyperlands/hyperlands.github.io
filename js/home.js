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
  //    点进成员目录（data-soft）：同样淡出，幕布是那边当季场景的开场色（--soft），那边从同一个颜色退开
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
  var scene = null, drawn = false, playing = false, moreOpen = false, TEXT = ['.mark', '.name', '.motto', '.projects'];
  function mount(name, intro) {
    var def = S[name], box = document.createElement('div'), s;
    box.className = 'stage'; stage.appendChild(box);
    try { s = def.mount(box, { intro: intro }); } catch (e) { box.remove(); throw e; }
    s.name = name; s.box = box; s.def = def;
    if (moreOpen && s.deepen) s.deepen();
    return s;
  }
  // 换走：场景自己停掉、清掉显存，这里再把视频和画布占的内存放掉
  function drop(s) {
    s.destroy();
    s.box.querySelectorAll('video').forEach(function (v) { v.removeAttribute('src'); v.load(); });
    s.box.querySelectorAll('canvas').forEach(function (c) { c.width = c.height = 0; });
    s.box.remove();
  }
  // 整幅画面到齐：第一帧画好，图层和 CSS 背景图也都下好、解码好；缺一样就算没下成
  function whole(s) {
    function shown(i) { var u = i.src; return i.decode().catch(function (e) { if (i.src !== u) return shown(i); throw e; }); }  // 解码途中换成了大图：等大图
    return s.ready.then(function (e) {  // e：场景退到静态图的原因。没下成就不换；浏览器不认图片格式、显卡不行，静态图也算一整幅
      if (e && (e.name === 'TypeError' || /^scenes\//.test(e.message))) throw e;
      var all = [].slice.call(s.box.querySelectorAll('*')), w = [];
      all.concat(s.box).forEach(function (e) {
        if (e.tagName === 'IMG') w.push(shown(e));
        (getComputedStyle(e).backgroundImage.match(/url\("[^"]+/g) || []).forEach(function (u) { var i = new Image(); i.src = u.slice(5); w.push(shown(i)); });
      });
      return Promise.all(w);
    }).then(function () { return s; });
  }
  // 字在屏上的位置：名字和题词量字本身（两边的留白各场景不同），商标和目录量整块
  function spots() {
    return TEXT.map(function (q) {
      var el = document.querySelector(q), r = document.createRange(), t;
      r.selectNodeContents(el);
      t = (/name|motto/.test(q) ? r : el).getBoundingClientRect(); return { el: el, x: t.left, y: t.top, w: t.width, h: t.height };
    });
  }
  // 一起滑过去时谁会和别的字叠上：沿途取 40 个位置看，撞上的先让商标淡，再让目录淡，名字和题词总在
  function crossing(from, to) {
    var out = [];
    function at(i, p) { var a = from[i], b = to[i], f = function (k) { return a[k] + (b[k] - a[k]) * p; }; return { l: f('x') + 4, t: f('y') + 4, r: f('x') + f('w') - 4, b: f('y') + f('h') - 4 }; }
    [0, 3].forEach(function (i) {
      for (var n = 1; n < 40 && !out[i]; n++) for (var k = 0; k < 4; k++) {
        var a = at(i, n / 40), b = at(k, n / 40);
        if (k !== i && !out[k] && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b) out[i] = [.15, .7];  // 到什么时候淡完、从什么时候再现出来
      }
    });
    // 商标不动时名字从它那里滑过：滑进来以前就得淡完，滑出去以后才再现出来。大写字母的笔画从字块高的两成处起
    if (out[0]) for (var n = 1; n < 60; n++) {
      var t = n / 60, m = at(1, glide(t)), top = m.t + (from[1].h + (to[1].h - from[1].h) * glide(t)) * .2;
      [0, 1].forEach(function (p) {
        var a = at(0, p);
        if (a.l >= m.r || m.l >= a.r || a.t >= m.b || top >= a.b) return;
        if (!p && t < .15) out[0][0] = Math.min(out[0][0], Math.max(.06, t - 1 / 60));
        if (p && t > .7) out[0][1] = Math.min(.88, t + 1 / 60);
      });
    }
    return out;
  }
  // 滑动用的 cubic-bezier(.45, 0, .15, 1)：时间过了 t，路走了多少
  function glide(t) {
    for (var a = 0, b = 1, i = 0, u; i < 20; i++) { u = (a + b) / 2; if (3 * u * (1 - u) * (1 - u) * .45 + 3 * u * u * (1 - u) * .15 + u * u * u < t) a = u; else b = u; }
    return u * u * (3 - 2 * u);
  }
  // 垫在字后面的晕是各场景自己的 ::before：换的时候旧的照原样留一份淡出，新的淡入
  function halos() {
    var old = ['.top', '.brand', '.projects'].map(function (q) {
      var el = document.querySelector(q), c = getComputedStyle(el, '::before'), g = document.createElement('i');
      if (c.display !== 'none') g.style.cssText = 'position:absolute;z-index:-1;pointer-events:none;opacity:0;left:' + c.left + ';top:' + c.top + ';width:' + c.width + ';height:' + c.height + ';background-image:' + c.backgroundImage;
      return { el: el, g: g, a: c.opacity };
    });
    return function () {
      old.forEach(function (o) {
        o.el.appendChild(o.g);
        o.g.animate({ opacity: [o.a, 0] }, { duration: 1500, easing: 'ease-in-out' }).finished.then(function () { o.g.remove(); });
        o.el.animate({ opacity: [0, 1] }, { duration: 1500, easing: 'ease-in-out', pseudoElement: '::before' });
      });
    };
  }
  // 换场景：S.use('名字')；不写名字是跟随时节。先把新场景的文件下好、画出第一帧，再动；没下成就留在原来的场景
  // 换的途中又选了别的，以最后一次选的为准：还在下载就放下手里这个，已经在淡入就等它走完再换
  var want = null, auto = S.auto, fail = false, busy = null, skip = null, first;
  S.use = function (name) {
    auto = !name; want = name || S.now(); fail = false;
    if (skip) skip();
    return busy || (busy = change().finally(function () { busy = null; mark(); say(fail ? pair('场景未能载入，已保留当前场景', 'The scene could not be loaded. The current scene is kept.') : pair('当前场景：' + S[want].zh, 'Current scene: ' + S[want].en)); }));
  };
  async function change() {
    pick.setAttribute('aria-busy', 'true'); say(pair('正在切换场景', 'Changing the scene'));
    await first.catch(function () {});  // 第一个场景没下成也能换到别的
    while (want && !(scene && scene.name === want)) {
      var name = want, next = null, sign = S[name].season !== S[R.dataset.scene].season && S.mark(name);  // 换了季节才换商标
      try { next = await bring(name, sign); } catch (e) { console.error(e); if (want === name) { want = scene && scene.name; fail = true; } }
      if (next) { skip = null; await swap(next, sign); }
    }
    if (fail) return;
    S.auto = auto;
    try { if (auto) sessionStorage.removeItem('home-scene'); else sessionStorage.setItem('home-scene', want); } catch (e) {}  // 手动选的只管这次访问
  }
  // 返回准备好的新场景；途中改选了别的就返回空
  function bring(name, sign) {
    var next = null, live = true;
    return Promise.race([
      new Promise(function (ok) { skip = function () { if (want !== name) ok(); }; }),
      Promise.all([S.load(name).then(function () { if (!live) return; next = mount(name, false); next.box.style.opacity = 0; return whole(next); }), sign && sign.decode()]).then(function (r) { return r[0]; })
    ]).then(function (s) { live = false; if (!s && next) drop(next); return s; }, function (e) { live = false; if (next) drop(next); throw e; });
  }
  function swap(next, sign) {
    var old = scene, from = spots(), fade = halos();
    scene = next; drawn = true;
    R.classList.add('is-turning'); R.dataset.scene = next.name; S.tint(next.name);
    var to = spots(), out = crossing(from, to);
    next.start();  // 新排版生效以后才开始：场景要照新位置给字压暗、定地平线
    to.forEach(function (b, i) {  // 新排版已生效：从旧位置、旧字号滑过来；会撞上别的字的，原地淡掉、到了新位置再现出来
      var a = from[i], k = /projects/.test(TEXT[i]) ? a.w / b.w : a.h / b.h, e = b.el.getBoundingClientRect();
      var start = 'translate(' + (a.x - e.left - k * (b.x - e.left)) + 'px,' + (a.y - e.top - k * (b.y - e.top)) + 'px) scale(' + k + ')';
      b.el.style.transformOrigin = '0 0';
      b.el.animate(out[i] ? [{ transform: start, opacity: 1, easing: 'ease-out' }, { transform: start, opacity: 0, offset: out[i][0] }, { transform: 'none', opacity: 0, offset: out[i][1], easing: 'ease-in-out' }, { transform: 'none', opacity: 1 }] : [{ transform: start }, { transform: 'none' }],
        { duration: 1500, easing: out[i] ? 'linear' : 'cubic-bezier(.45, 0, .15, 1)' })
        .finished.then(function () { b.el.style.transformOrigin = ''; });
    });
    fade(); dress(next.def, true); if (sign) resign(sign, out[0]);
    var a = next.box.animate({ opacity: [0, 1] }, { duration: 1500, easing: 'ease-in-out', fill: 'forwards' });
    return a.finished.then(function () {
      next.box.style.opacity = ''; a.cancel(); R.classList.remove('is-turning');
      if (old) drop(old);
    });
  }
  // 商标换季：两张在同一个 .mark 里，位置、大小一起走；不透明度相加总是 1。整块要先淡掉再现出来时，趁看不见换
  function resign(sign, hidden) {
    var el = document.querySelector('.mark'), old = el.querySelector('img'), how = { duration: hidden ? 825 : 1500, delay: hidden ? 225 : 0, easing: 'ease-in-out', fill: 'both' };
    el.appendChild(sign);
    var a = sign.animate({ opacity: [0, 1] }, how);
    old.animate({ opacity: [1, 0] }, how).finished.then(function () { old.remove(); a.cancel(); });
  }
  // 花饰换成这个场景的（多个项目时每个按钮一朵）
  function dress(def, fade) {
    document.querySelectorAll('.bud svg, svg.fleuron').forEach(function (s) {
      var put = function () { s.setAttribute('class', (s.closest('.bud') ? '' : 'fleuron ') + 'b-' + def.name); s.innerHTML = s.closest('.bud') ? def.bud : def.fleuron; };
      if (!fade) return put();
      s.animate({ opacity: [1, 0] }, { duration: 350, easing: 'ease-in' }).finished.then(function () { put(); s.animate({ opacity: [0, 1] }, { duration: 600, easing: 'ease-out' }); });
    });
  }
  // —— 顶栏的场景列表：照 homeScenes 排，做好几个列几个 ——
  var pick = document.querySelector('.pick'), menu = document.getElementById('scenes'), said = document.querySelector('.top [role="status"]');
  var SEASONS = { spring: ['春', 'Spring'], summer: ['夏', 'Summer'], autumn: ['秋', 'Autumn'], winter: ['冬', 'Winter'] }, TIMES = { dawn: ['清晨', 'Dawn'], day: ['白天', 'Day'], night: ['夜晚', 'Night'] };
  var items = [];
  function el(tag, cls, zh, en) { var e = document.createElement(tag); e.className = cls; if (zh) e.append.apply(e, pair(zh, en)); return e; }
  function item(name, role, kids) {
    var b = el('button', 'scene-item'); b.type = 'button'; b.tabIndex = -1; b.setAttribute('role', role); b.append.apply(b, kids);
    b.addEventListener('click', function (e) { open(false); if (!e.detail) pick.focus(); S.use(name); });
    items.push({ el: b, name: name }); return b;
  }
  menu.firstChild.appendChild(item('', 'menuitemcheckbox', [el('span', 'scene-name', '跟随时节', 'Follow the Season')]));
  Object.keys(SEASONS).forEach(function (q) {
    var list = Object.keys(TIMES).map(function (t) { return Object.keys(S).filter(function (n) { return S[n].season === q && S[n].time === t; }); });
    list = [].concat.apply([], list);
    if (!list.length) return;
    var g = el('div', 'season'), h = el('span', 'season-name', SEASONS[q][0], SEASONS[q][1]);
    h.id = 'season-' + q; g.setAttribute('role', 'group'); g.setAttribute('aria-labelledby', h.id); g.appendChild(h);
    list.forEach(function (n) { g.appendChild(item(n, 'menuitemradio', [el('span', 'scene-name', S[n].zh, S[n].en), el('span', 'scene-time', TIMES[S[n].time][0], TIMES[S[n].time][1])])); });
    menu.firstChild.appendChild(g);
  });
  var shown = null;
  function say(text) {  // 读屏都读；没换成的那句也显示在入口下方，约 4 秒后淡出
    said.replaceChildren.apply(said, text);
    if (shown) shown.cancel();
    said.classList.toggle('sr', !fail);
    if (!fail) return;
    shown = said.animate([{ opacity: 0 }, { opacity: 1, offset: .07 }, { opacity: 1, offset: .87 }, { opacity: 0 }], 4600);
    shown.onfinish = function () { said.classList.add('sr'); };
  }
  function mark() {
    items.forEach(function (i) { i.el.setAttribute('aria-checked', i.name ? i.name === (scene ? scene.name : R.dataset.scene) : S.auto); });
    pick.removeAttribute('aria-busy');
  }
  function open(yes) { pick.setAttribute('aria-expanded', yes); }
  function opened() { return pick.getAttribute('aria-expanded') === 'true'; }
  function move(i) { items[(i + items.length) % items.length].el.focus(); }
  pick.addEventListener('click', function (e) {
    open(!opened());
    if (!opened()) return;
    pick.focus({ focusVisible: !e.detail });  // Safari 点按钮不给焦点，方向键要有落脚处；鼠标点的不画焦点框
    if (!e.detail) move(items.findIndex(function (i) { return i.name && i.el.getAttribute('aria-checked') === 'true'; }));  // 键盘打开的：直接落在当前场景上
  });
  document.querySelector('.top').addEventListener('keydown', function (e) {
    var at = items.findIndex(function (i) { return i.el === document.activeElement; });
    if (e.key === 'Escape' && opened()) { open(false); pick.focus(); return; }
    if (at < 0 && document.activeElement !== pick) return;
    var to = { ArrowDown: at + 1, ArrowUp: at < 0 ? -1 : at - 1, Home: 0, End: -1 }[e.key];
    if (to === undefined || (at < 0 && !/^Arrow/.test(e.key))) return;
    e.preventDefault(); open(true); move(to);
  });
  document.addEventListener('pointerdown', function (e) { if (!menu.contains(e.target) && !pick.contains(e.target)) open(false); });
  document.querySelector('.top').addEventListener('focusout', function (e) { if (e.relatedTarget && !menu.contains(e.relatedTarget) && e.relatedTarget !== pick) open(false); });  // Tab 走出去就收起
  mark();
  // 标签页藏起来：场景和 CSS 动画全停；回来接着动，时间不跳
  document.addEventListener('visibilitychange', function () {
    R.classList.toggle('is-paused', document.hidden);
    if (drawn && playing) scene[document.hidden ? 'stop' : 'start']();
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

  function go() { if (playing) return; playing = true; if (drawn) scene.start(); }
  // 第一个场景：index.html 开头已经在下它的文件；画出第一帧后入场（window.homeFirst，和字体一起等）
  first = window.homeFirst = S.load(R.dataset.scene).then(function () {
    scene = mount(R.dataset.scene, true); mark();
    dress(scene.def);
    return scene.ready;
  }).then(function () { drawn = true; if (playing) scene.start(); });  // 第一帧没画好之前不能动：着色器还在编
  if (R.classList.contains('is-ready')) go(); else document.addEventListener('home-ready', go);
})();
