// 主页、清单、文章共用：语言、页面之间的过渡。放在 <head> 里同步执行，首帧就是对的语言
(function () {
  var R = document.documentElement, $ = function (q) { return [].slice.call(document.querySelectorAll(q)); };
  R.classList.add('js');

  // —— 语言（规则同全站，记进 wtfml-lang）；从别的页返回时可能已经换过，再读一次 ——
  function label() {
    var en = R.lang === 'en', tip = en ? '切换到中文' : 'Switch to English';
    if (R.dataset.titleZh) document.title = R.dataset[en ? 'titleEn' : 'titleZh'];
    $('[data-lang-toggle]').forEach(function (b) { b.title = tip; b.setAttribute('aria-label', tip); });
  }
  function read() {
    var p = null, n = (navigator.languages && navigator.languages[0]) || navigator.language || '';
    try { p = localStorage.getItem('wtfml-lang'); } catch (e) {}
    R.lang = p === 'en' || (p !== 'zh' && !/^zh/i.test(n)) ? 'en' : 'zh-CN'; label();
  }
  read(); addEventListener('DOMContentLoaded', label); addEventListener('pageshow', read);
  addEventListener('click', function (e) {
    if (!e.target.closest('[data-lang-toggle]')) return;
    try { localStorage.setItem('wtfml-lang', R.lang === 'en' ? 'zh' : 'en'); } catch (x) {}
    R.lang = R.lang === 'en' ? 'zh-CN' : 'en'; label();
  });

  // —— 过渡：两页里 data-vt 相同、又都看得见的东西互相接上，滚出屏幕的不参加。时长和曲线在 site.css ——
  ['pageswap', 'pagereveal'].forEach(function (n) {
    addEventListener(n, function (e) {
      if (n === 'pagereveal') read();
      if (!e.viewTransition) return;
      var on = $('[data-vt]').filter(function (x) { var b = x.getBoundingClientRect(); return b.height && b.bottom > 0 && b.top < innerHeight; });
      var name = function (v) { on.forEach(function (x) { x.style.viewTransitionName = v ? x.dataset.vt : ''; }); }, off = function () { name(false); };
      name(true); e.viewTransition.finished.then(off, off);
      if (n === 'pagereveal') R.classList.add('via');
    });
  });

  // 指到站内链接就先在后台打开，点下去没有空档
  if (window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')) {
    var s = document.createElement('script'); s.type = 'speculationrules';
    s.textContent = '{"prerender":[{"where":{"selector_matches":"[data-pre]"},"eagerness":"moderate"}]}'; document.head.appendChild(s);
  }
})();
