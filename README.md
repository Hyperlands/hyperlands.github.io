# hyperlands.github.io

Hyperlands 组织官网。根目录是组织首页，`wtfml/` 是 WTFML 启动器站，`members/` 是成员空间。

## 成员空间

每位成员在 `members/` 下有一个自己的文件夹，文件夹名是 GitHub 用户名的小写形式：

| 地址 | 内容 |
| --- | --- |
| `https://hyperlands.github.io/members/` | 成员目录 |
| `https://hyperlands.github.io/members/<用户名小写>/` | 成员自己的页面，即该文件夹里的 `index.html` |

例如 `members/loserkugua/index.html` 对应 `https://hyperlands.github.io/members/loserkugua/`；文件夹里的 `posts/first.html` 对应 `…/members/loserkugua/posts/first.html`。

### 规则

- 每人只改自己的文件夹，不改别人的文件夹，也不改文件夹以外的文件。成员目录 `members/index.html` 里自己的那张卡片除外，可以在上面加一句介绍，写法见下文。
- 链接和资源一律写相对路径。回组织首页写 `../../`，回成员目录写 `../`；不写以 `/` 开头的路径。
- 仓库开启了 `.nojekyll`，Markdown 不会转成网页。页面请直接写 HTML，或用生成器生成 HTML 后提交生成结果。
- 单个文件不能超过 100 MB。
- 文件夹里已有的 `index.html` 是起始页，写自己的内容时可整页替换；`avatar.webp` 是成员目录使用的头像，请保留。

## 新成员加入

1. 在 `members/` 下新建文件夹，名称为 GitHub 用户名的小写形式。
2. 下载头像 `https://github.com/<用户名>.png`，缩放为 256×256，转成 WebP，存为该文件夹下的 `avatar.webp`。
3. 复制任一成员的起始页 `index.html` 到新文件夹，把 `<title>` 和 `<h1>` 中的名字改为 GitHub 原名（保留原大小写）。
4. 在 `members/index.html` 的成员列表中加一张卡片，按用户名字母顺序插入：

   ```html
   <li><a class="member" href="<用户名小写>/"><img src="<用户名小写>/avatar.webp" width="256" height="256" alt=""><b><GitHub 原名></b></a></li>
   ```

   需要一句介绍时，写在 `</b>` 之后：`<span><span class="t-zh">中文介绍</span><span class="t-en" lang="en">English intro</span></span>`。

组织首页不需要改动。
