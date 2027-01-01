"""生成主页、文章清单和项目清单，并把「上一篇 / 下一篇」填进各篇文章。只用标准库：

python src/pages.py

加一篇文章：新建 <名>/，里面放 index.html 和 data.json；data.json 要有 title、summary（都分 zh 和 en）和 date。清单按日期倒序，跨年时按年份分组。
文章页要带上 nav("articles") 的顶栏和一对 <!--pager--><!--/pager-->，写法见 shader-fps/src/page.html。
加一个项目：在 src/projects.json 里加一条，按里面的顺序排。link 相对 projects/ 写。
"""
import html, itertools, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = "https://hyperlands.github.io/members/mydosu/"


def t(zh, en):
    return f'<span class="t-zh">{zh}</span><span class="t-en" lang="en">{en}</span>'


def tt(d):
    return t(html.escape(d["zh"]), html.escape(d["en"]))


def nav(here, up="../"):
    """各页共用的顶栏。here 是所在的一项：home、articles、projects；up 是回到主页那一层的路径。"""
    on = lambda k: ' aria-current="true"' if k == here else ""
    return (f'<header class="top" data-vt="top"><nav aria-label="Breadcrumb"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H6m5-5-5 5 5 5"/></svg><a href="{up}../../">Hyperlands</a><i aria-hidden="true">/</i>'
            f'<a href="{up}../">{t("成员", "Members")}</a><i aria-hidden="true">/</i><a class="me" href="{up or "./"}"{on("home")}>mydosu</a></nav>'
            f'<nav class="go-to" aria-label="mydosu"><a href="{up}articles/" data-pre{on("articles")}>{t("文章", "Article")}</a><a href="{up}projects/" data-pre{on("projects")}>{t("项目", "Project")}</a><a class="ui" href="https://github.com/mydosu">GitHub</a></nav>'
            f'<button type="button" data-lang-toggle><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/></svg>{t("中文", "EN")}</button></header>')


def word(name, zh, en):
    """主页的入口和清单页的标题是同一个东西：换页时它从一处移到另一处。"""
    return f'<span class="word" data-vt="{name}"><span class="t-zh">{zh}<i lang="en">{en}</i></span><span class="t-en" lang="en">{en}</span></span>'


def articles():
    """新的在前。"""
    found = [json.loads(p.read_text("utf-8")) | {"slug": p.parent.name} for p in ROOT.glob("*/data.json")]
    return sorted(found, key=lambda a: (a["date"], a["slug"]), reverse=True)


def row(link, d, more="", vt=""):
    return f'<li><a href="{html.escape(link)}"{" data-pre" if vt else ""}><b><span{vt}>{tt(d["title"])}</span></b><small>{tt(d["summary"])}</small>{more}</a></li>\n'


def article_rows(found):
    years = [(y, list(g)) for y, g in itertools.groupby(found, lambda a: a["date"][:4])]
    out = ""
    for y, group in years:
        many = len(years) > 1
        rows = "".join(row(f'../{a["slug"]}/', a, f'<time datetime="{a["date"]}">{a["date"][5:] if many else a["date"]}</time>', f' data-vt="a-{a["slug"]}"') for a in group)
        out += (f'<h2>{y}</h2>\n' if many else "") + f'<ul class="rows" role="list">\n{rows}</ul>\n'
    return out


def pager(found, i):
    def one(rel, zh, en, j):
        return f'<a rel="{rel}" href="../{found[j]["slug"]}/"><small>{t(zh, en)}</small>{tt(found[j]["title"])}</a>' if 0 <= j < len(found) else ""
    links = one("prev", "上一篇", "Previous", i + 1) + one("next", "下一篇", "Next", i - 1)
    return links and f'<nav class="pager" aria-label="Articles">{links}</nav>'


def write(path, src, v):
    out = re.sub(r"\{\{(\w+)\}\}", lambda m: v[m[1]], (ROOT / "src" / src).read_text("utf-8"))
    path.parent.mkdir(exist_ok=True)
    path.write_text(out, "utf-8", newline="\n")
    print(path.relative_to(ROOT))


def main():
    found = articles()
    write(ROOT / "index.html", "home.html", {"nav": nav("home", ""), "articles": word("articles", "文章", "Article"), "projects": word("projects", "项目", "Project"), "latest": html.escape(found[0]["title"]["zh"])})
    projects = json.loads((ROOT / "src/projects.json").read_text("utf-8"))
    for name, zh, en, desc, rows in (("articles", "文章", "Article", "mydosu 写的文章。", article_rows(found)),
                                     ("projects", "项目", "Project", "mydosu 参与的项目。", '<ul class="rows" role="list">\n' + "".join(row(p["link"], p) for p in projects) + "</ul>\n")):
        write(ROOT / name / "index.html", "list.html", {"nav": nav(name), "zh": zh, "en": en, "desc": desc, "url": f"{URL}{name}/", "word": word(name, zh, en), "rows": rows})
    for i, a in enumerate(found):
        p = ROOT / a["slug"] / "index.html"
        old = p.read_text("utf-8")
        new, n = re.subn(r"<!--pager-->.*?<!--/pager-->", lambda m: f"<!--pager-->{pager(found, i)}<!--/pager-->", old, flags=re.S)
        assert n == 1, f"{p} 里要有一对 <!--pager--><!--/pager-->"
        if new != old:
            p.write_text(new, "utf-8", newline="\n")


if __name__ == "__main__":
    main()
