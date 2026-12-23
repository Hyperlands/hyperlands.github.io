# 首页场景：结构与写法

给继续做其余场景的人看：一个场景要放哪些文件、写哪些函数、哪些能直接复用。成品例子是 `scenes/sea/`（全用着色器画）和 `scenes/sakura/`（图层加画布粒子）。

## 分工

- `index.html` 开头的 `homeScenes`：场景表，加场景就加一行，写样式、脚本和幕布颜色。脚本按数组顺序执行，用到 WebGL 的把 `scenes/gl.js` 放在前面。只有当前场景的文件会被下载。
- `js/home.js`：字、项目轮换、第二屏、语言、标签页隐藏全停、场景装入与切换。场景里不要碰这些。
- `css/home.css`：所有场景共用的排版。场景对排版的改动写在自己的 `scene.css`，一律以 `[data-scene="名字"]` 开头。
- `scenes/<名>/`：这个场景的画面、排版差异、花饰、图片。

## 选场景

打开页面时在 `index.html` 开头定一次：先看 `sessionStorage` 里的 `home-scene`（这次访问手动选过的），没有就用 `'sakura'`。按季节和时段自动选的表接在这个 `'sakura'` 的位置，返回一个场景名即可。

- 顶栏按钮调用 `homeScenes.use('名字')`：下载目标场景、画出第一帧、交叉淡入 1.5 秒，同时字从旧位置滑到新位置，选择记进 `sessionStorage`。返回 Promise，切换途中再点会被忽略。

## 加一个场景要写什么

1. `homeScenes` 加一行：`css`、`js`、`curtain`（开场幕布色）、`back`（页面底色）。
2. `scene.js`：

   ```js
   homeScenes.名字.mount = function (box, opt) {   // box：空的 .stage；opt.intro：是不是打开页面的第一个场景（要不要演开场）
     // 往 box 里放画布或图层
     return {
       ready: Promise,        // 能画出第一帧了
       start: function () {}, // 开始动（也会在标签页回来时再叫一次）
       stop: function () {},  // 全停
       destroy: function () {},// 换走以后清理：监听、显存
       gust: function () {},  // 可选：自动或点选换到下一个项目时来一下（樱花是一阵风，海面是一串气泡）
       deepen: function () {} // 可选：有第二屏时叫一次，用来准备第二屏才用的图层
     };
   };
   homeScenes.名字.bud = '<g>…</g>';      // 花饰页码，viewBox 是 -12 -12 24 24
   homeScenes.名字.fleuron = '<g>…</g>';  // 只有一个项目时的花饰
   ```
3. `scene.css`：字的位置、文字投影颜色、顶栏深字还是白字、花饰的当前与非当前两种样子（`.bud .b-名字` 与 `.bud[aria-current] .b-名字`）、`.no-gl` 时的静态图。横屏、大竖屏、手机、矮手机各看一遍。`css/home.css` 只给默认排版；按花枝量出来的上移和暗晕在樱花的 `scene.css` 里，不会带过来。
4. `still-p.webp`、`still-l.webp`：没有 WebGL 时的整幅静态图。

代码里的图片路径写成完整的 `'scenes/名字/文件.webp'` 字符串，不要拼接：预览打包工具靠它找文件。

## gl.js 能直接用的

`var G = SceneGL.create(box)`，返回 `null` 时给 `box` 加 `no-gl`。

- `G.frame = function (G) {…}` 每帧画一次。可用的值：`G.W G.H`（CSS 像素）、`G.K`（每个 CSS 像素画几个点）、`G.t G.dt`、`G.v`（滚到第二屏的进度 0～1，已抹平滚轮的跳动）、`G.more`（再往下滚了几屏）、`G.mx G.my`（鼠标 -1～1，慢慢跟上）、`G.phone`。
- `G.program(片元着色器)`、`P.use({名字: 值})`、`G.image(地址)`、`G.target(宽, 高)`、`G.compiled()`。清晰度最高 1.5 倍，连续 90 帧平均超过 21 毫秒时自动降，最多降两级。
- `G.noise` + `SceneGL.glsl.noise`：平滑噪声 `noise()`、`fbm()`、`hash()`，以及去色带的 `dither()`。深色大渐变最后一定要过 `dither()`。
- `SceneGL.glsl.calm` + `uTx: G.text()`：`calm(颜色, 位置)` 把字背后的高光柔和封顶，白字对比度在动画途中也够。先画好看，再靠它兜住可读性。
- `SceneGL.glsl.sky`：会变形的云，见下一节。`skySoft()` 是给水面倒影用的虚版本。银河、晚霞也能用，只要有两张同机位的天空。
- `SceneGL.water(G, {...})`：能无缝平铺的水波（`tex[0]` 坡度、`tex[1].x` 高度）和焦散（`caustic`）。`slopeA slopeB` 越小水越静：海面 0.1，湖面可从 0.02 试起。`sea/scene.js` 里的 `sea()` 把它按透视铺到海平线并映出天空，湖面场景照它改底色和太阳位置。

## 会变形的云怎么做素材

1. 从底图裁出天空，用 Gemini「提高分辨率、构图完全不变」放大一遍，得到清楚的 A。
2. 让 Gemini 只改云的形状（「十五分钟后，同一机位，云的轮廓明显不同，其余完全不变」），得到 B。措辞要强，写「不要照抄原来的轮廓」，否则它几乎不改。
3. 两张对齐到原底图，把陆地抠成单独一条（`land-*.webp`），天空里补掉陆地。陆地单独画，才不会跟着云动。
4. `cloud.py` 的 `build()` 输出 `-a -b -m` 三张图，并打印 `box`、`flow`、宽高比，填进场景。`-m` 记录每一处往哪挪、什么时候变：新云从云体往外长，旧云从外缘往里消，中途没有重影。输出的 `-chk.png` 是六个时刻的检查图。

OpenCV 在 Windows 上不能读写带中文的路径，先在纯英文目录里做，再拷进来。

## 看效果和检查

开发工具在 `.tongxi/官网/预览-四季/`，不进站点：

- `build.py [场景名]`：打成单文件预览，双击能开。加场景后在 `NAMES` 里补名字；那里的切换按钮只在两个场景之间来回，场景多了要改。
- `record.py video|slice`：手动时钟逐帧录像、隔几秒取一帧拼图。`shoot.py`：各尺寸截图。
- `contrast.py 宽x高`：两分钟里和滚动途中，每块字的最低对比度。要求 4.5 以上。
- `工具/perf.py 宽x高@像素比 降速倍数`、`工具/交互检查.py`、`工具/樱花对照.py`。

## 注意

- 不要让 `<video>` 直接上屏，也不要给画布设 `alpha: false`：用户的显卡上半透明边缘会出黑影，截图拍不到。视频要先画到画布或当贴图。
- 着色器里除了噪声贴图不要用随机数；每帧新建数组能省就省。
