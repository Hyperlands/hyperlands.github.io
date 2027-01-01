# hyperlands.github.io

Hyperlands 组织官网。根目录是组织首页，`wtfml/` 是 WTFML 启动器站，`members/` 是成员空间。

## 组织首页

- 加一个项目：在 `index.html` 的项目目录里复制一行 `<a class="project">`，改图标、名字、一句介绍（中英各一句）和链接。只写这一处：两个以上时首页自动轮换，第二屏的「全部项目」也由它生成。图标按项目是做什么的画一张细线小图，存成单个 SVG，笔画粗细随 WTFML 的 W；不用首字母，以后会重名。
- 加一篇日志：在 `blog/posts.json` 的数组里加一条，顺序不限，页面按日期排列：

  ```json
  { "title": { "zh": "中文标题", "en": "English title" }, "date": "2026-12-23", "author": "GitHub 用户名", "link": "blog/<名>/" }
  ```

  `author` 用来取 `members/<用户名小写>/avatar.webp` 作头像；`link` 可以指向 `blog/<名>/`，也可以指向成员空间里的文章。
- 只有一个项目且没有日志时，首页只有第一屏。

## 成员空间

每位成员在 `members/` 下有一个自己的文件夹，文件夹名是 GitHub 用户名的小写形式：

| 地址 | 内容 |
| --- | --- |
| `https://hyperlands.github.io/members/` | 成员目录 |
| `https://hyperlands.github.io/members/<用户名小写>/` | 成员自己的页面，即该文件夹里的 `index.html` |

例如 `members/loserkugua/index.html` 对应 `https://hyperlands.github.io/members/loserkugua/`；文件夹里的 `posts/first.html` 对应 `…/members/loserkugua/posts/first.html`。

### 背景跟着季节

- 成员目录和起始页按季节换背景，规则同首页：春樱花、夏海面、秋枫下富士、冬雪溪；这次访问在首页手动选过场景的，跟那个场景的季节。季节和颜色都写在 `js/season.js`。
- 起始页的 `<head>` 里有 `<script src="../../js/season.js"></script>` 就跟着换，去掉这一行固定是春天；整页自己写的页面不受影响。

### 规则

- 每人只改自己的文件夹，不改别人的文件夹，也不改文件夹以外的文件。成员目录 `members/index.html` 里自己的那张卡片除外，可以在上面加一句介绍，写法见下文。
- 链接和资源一律写相对路径。回组织首页写 `../../`，回成员目录写 `../`；不写以 `/` 开头的路径。
- 仓库开启了 `.nojekyll`，Markdown 不会转成网页。页面请直接写 HTML，或用生成器生成 HTML 后提交生成结果。
- 单个文件不能超过 100 MB。
- 文件夹里已有的 `index.html` 是起始页，写自己的内容时可整页替换；`avatar.webp` 是成员目录使用的头像，请保留。

## 新成员加入

1. 在 `members/` 下新建文件夹，名称为 GitHub 用户名的小写形式。
2. 下载头像 `https://github.com/<用户名>.png`，缩放为 256×256，转成 WebP，存为该文件夹下的 `avatar.webp`。
3. 复制一份起始页（如 `members/awa108/index.html`）到新文件夹，把 `<title>` 和 `<h1>` 中的名字改为 GitHub 原名（保留原大小写）。
4. 在 `members/index.html` 的成员列表中加一张卡片，按用户名字母顺序插入：

   ```html
   <li><a class="member" href="<用户名小写>/"><img src="<用户名小写>/avatar.webp" width="256" height="256" alt=""><b><GitHub 原名></b></a></li>
   ```

   需要一句介绍时，写在 `</b>` 之后：`<span><span class="t-zh">中文介绍</span><span class="t-en" lang="en">English intro</span></span>`。

组织首页不需要改动。
