// 成员目录：语言切换（同首页，记进 wtfml-lang）、头像错开入场、换页转场（字上移淡出、幕布合上再走）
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
