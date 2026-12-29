// 成员目录和起始页跟着季节走。这次访问在首页手动选过场景的，跟那个场景的季节；没有就看访客本地月份（同首页：3～5 春、6～8 夏、9～11 秋、12～2 冬）
// 每季 scenes 里排第一的是这两种页面用的场景；三个颜色照 index.html 场景表里它那一行，改一处就要改两处。写在 <head> 里同步执行，首帧就是当季的颜色
(function () {
  var S = {
    spring: { scenes: ['sakura', 'terraces', 'wisteria'], curtain: '#FFF7FA', back: '#6FA3DD', bar: '#3D7CC9' },
    summer: { scenes: ['sea', 'rain-hills', 'milky-way'], curtain: '#0A4F78', back: '#04305A', bar: '#1D568F' },
    autumn: { scenes: ['maple-fuji', 'red-hills', 'moon-grass'], curtain: '#17152B', back: '#120F1F', bar: '#3A3A63' },
    winter: { scenes: ['snow-creek', 'pink-peak', 'moon-plum'], curtain: '#A9B6D6', back: '#1B2547', bar: '#43507E' }
  }, r = document.documentElement, names = Object.keys(S), pick = null, q, bar = document.querySelector('meta[name="theme-color"]');
  try { pick = sessionStorage.getItem('home-scene'); } catch (e) {}
  q = names.filter(function (n) { return S[n].scenes.indexOf(pick) >= 0; })[0] || names[Math.floor((new Date().getMonth() + 10) % 12 / 3)];
  r.dataset.season = q;
  r.style.setProperty('--curtain', S[q].curtain); r.style.setProperty('--back', S[q].back);
  if (bar) bar.content = S[q].bar;
  window.memberScene = S[q].scenes[0];
})();
