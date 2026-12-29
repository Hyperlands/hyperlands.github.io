// 成员目录：语言切换（同首页，记进 wtfml-lang）、夏秋冬的场景、头像错开入场、换页转场（字上移淡出、幕布合上再走）
(function () {
  var R = document.documentElement;

  function syncLangBtn() {
    var tip = R.lang === 'en' ? '切换到中文' : 'Switch to English';
    document.querySelectorAll('[data-lang-toggle]').forEach(function (b) { b.title = tip; b.setAttribute('aria-label', tip); });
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

  // —— 夏秋冬：装上首页的场景（scenes/<名>/），标题下的花饰也用它的；opt.members 让场景按这一页的字取景 ——
  if (window.memberFiles) {
    var scene = null, drawn = false, go = function () { if (drawn && !document.hidden && R.classList.contains('is-ready')) scene.start(); };
    window.memberFirst = memberFiles.then(function () {
      var box = document.createElement('div'), f = document.querySelector('.fleuron');
      box.className = 'stage'; document.querySelector('.scene').appendChild(box);
      f.innerHTML = homeScenes[memberScene].fleuron; f.classList.add('b-' + memberScene);
      SceneGL.text = [['.title', '.members'], ['.members']];  // 标题和头像合成一大块：只圈标题的话字块太小，压暗看得出方形的边
      scene = homeScenes[memberScene].mount(box, { intro: true, members: true });
      return scene.ready.then(function () {
        if (R.classList.contains('is-ready')) box.animate({ opacity: [0, 1] }, 900);  // 来晚了，幕布已经退开：淡进来，不突然跳出
        drawn = true; go();
      });
    }).catch(function (e) { console.error(e); });
    document.addEventListener('members-ready', go);
    document.addEventListener('visibilitychange', function () { if (drawn && document.hidden) scene.stop(); else go(); });
  }

  document.querySelectorAll('.member').forEach(function (a, i) { a.style.setProperty('--i', i); });

  // 站内链接（首页、成员页）：先放离场动画再走；回首页时告诉首页走「退回上一层」的开场
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.origin !== location.origin) return;
    e.preventDefault();
    // 回首页的幕布用首页那个场景的颜色（首页记在 home-curtain）；没经过首页、直接打开这里的，照启动器站压暗到 #10121A，两种都和首页的第一帧同色
    var home = a.hasAttribute('data-home'), color = null;
    if (home) try { color = sessionStorage.getItem('home-curtain'); sessionStorage.setItem('wtfml-enter', color ? 'members' : 'back'); } catch (err) {}
    document.querySelector('.curtain').style.background = home ? color || '#10121A' : '';
    R.classList.add('is-leaving');
    setTimeout(function () { location.href = a.href; }, 480);
  });
  addEventListener('pageshow', function (e) { if (e.persisted) R.classList.remove('is-leaving'); });  // 后退回来（bfcache）复原
})();
