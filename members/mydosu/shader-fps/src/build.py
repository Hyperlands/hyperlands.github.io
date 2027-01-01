"""生成这篇文章的页面，和主页（主页上的前后数字取自这里的 data.json）。改完 data.json、src/page.html 或 ../src/home.html 后运行一次：

python shader-fps/src/build.py

只用标准库；标题字体里缺字时才需要 fontTools（见 fonts()）。分享图另由 cards.py 出。
data.json 的 headline 决定主页和文章首屏的大数字用哪一组：walk 走动，stand 站定。results 里 before 是改前，after 是不再互相等，fixed 是再修好模组冲突；有 fixed 的，大数字用 fixed。首屏、主页和分享图取整，表格用原数。
首屏的刻度图固定取走动的一秒，headline 换成 stand 时，它和图注也要跟着换。
"""
import html, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
URL = "https://hyperlands.github.io/members/mydosu/shader-fps/"
TITLE = {"zh": "处理器等显卡，显卡等处理器", "en": "The CPU waits for the GPU, the GPU waits for the CPU"}


def t(zh, en):
    return f'<span class="t-zh">{zh}</span><span class="t-en" lang="en">{en}</span>'


def tt(d):
    return t(html.escape(d["zh"]), html.escape(d["en"]))


def num(v):
    return "—" if v is None else f"{v:g}" if isinstance(v, (int, float)) else str(v)


def pct(v):
    return f"{v:.3f}%"


ARROW = '<svg class="ar" viewBox="0 0 60 20" aria-hidden="true"><path d="M1 10h56M48 2.5 57.5 10 48 17.5"/></svg>'
TO = ARROW + f'<span class="sr">{t("到", "to")}</span>'


# —— 图 ——

def fig_ticks(d):
    """刻度：一竖是一帧，横线断开的地方是处理器在等。"""
    s, rows = d["series"]["second"], ""
    for k, zh, en in (("before", "改前", "Before"), ("fixed", "改后", "After")):
        f = s[k]
        rows += (f'<p>{t(f"{zh}，这一秒", f"{en}, this second:")} <b data-count="{k}">{len(f)}</b> {t("帧", "frames")}</p><svg viewBox="0 0 1000 20" preserveAspectRatio="none" aria-hidden="true">'
                 f'<path class="v" d="{"".join(f"M{a:g} 1V19" for a, _, _ in f)}"/><path class="h" d="{"".join(f"M{a:g} 19H{min(1000, a + ms - w):.1f}" for a, ms, w in f)}"/></svg>')
    starts = html.escape(json.dumps({k: [f[0] for f in v] for k, v in s.items()}, separators=(",", ":")))
    return f'<div class="ticks" data-sweep="{starts}">{rows}</div>'


def fig_versus(d):
    """headline 那一组的前后对比。两个帧数的字号之比就是帧数之比。"""
    top = d["top"]; a, b = top["before"], top["after"]
    return (f'<div class="versus" style="--k:{a["avg"] / b["avg"]:.3f}"><p class="fps"><b class="from">{top["from"]}</b>{TO}<b class="now">{top["to"]}</b><span class="unit"><small>{t(top["zh"] + "平均", top["en"].lower())}</small>{t("帧", "fps")}</span></p>'
            f'<p class="usage">{t("显卡利用率", "GPU usage")} <b>{a["gpu"]}</b>{TO}<b>{b["gpu"]}</b></p></div>')


STAGES = (("before", "改前", "Before"), ("after", "不再<wbr>互相等", "No more waiting"), ("fixed", "再修好<wbr>模组冲突", "Conflict fixed too"))


def fig_table(d):
    head = "".join(f'<th scope="col">{t(z, e)}</th>' for _, z, e in STAGES)
    body = ""
    for r in d["results"].values():
        body += f'<tbody><tr><th class="what" scope="rowgroup" colspan="4">{tt(r)}</th></tr>'
        for k, z, e in (("avg", "平均帧数", "Average fps"), ("low", "1% 低", "1% low"), ("gpu", "显卡利用率", "GPU usage")):
            body += f'<tr class="{k}"><th scope="row">{t(z, e)}</th>' + "".join(f'<td>{num(r[s][k]) if s in r else "—"}</td>' for s, _, _ in STAGES) + "</tr>"
        body += "</tbody>"
    return f'<table class="results"><thead><tr><td></td>{head}</tr></thead>{body}</table>'


def fig_walk(d):
    w, top = d["series"]["walk"], 100
    n = len(w["before"])
    x = lambda i: f"{(i + .5) * 1000 / n:.1f}"
    y = lambda v: f"{100 - min(v, top) * 100 / top:.1f}"
    paths = ""
    for k, _, _ in STAGES:
        paths += f'<path class="line {k}" d="M{"L".join(f"{x(i)} {y(v[0])}" for i, v in enumerate(w[k]))}"/>'
    grid = "".join(f'<i style="bottom:{v}%"><span>{v}</span></i>' for v in (0, 30, 60, 90))
    secs = n * w["step"] / 1000
    ticks = "".join(f'<span style="left:{pct(s * 100 / secs)}">{s}{t(" 秒", " s")}</span>' for s in range(0, int(secs) + 1, 10))
    avg = lambda k: sum(v[0] for v in w[k][-12:]) / 12
    ends = "".join(f'<em class="{k}" style="bottom:{avg(k):.1f}%">{t(z, e)}</em>' for k, z, e in STAGES)
    data = html.escape(json.dumps({"step": w["step"], "lines": [[z.replace("<wbr>", ""), e, w[k]] for k, z, e in STAGES]}, separators=(",", ":")))
    return (f'<div class="walk" data-walk="{data}"><div class="plot">{grid}<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">{paths}</svg>{ends}'
            f'<div class="cursor" hidden></div><div class="tip" hidden></div></div><div class="axis">{ticks}</div></div>')


def fig_budget(d):
    rows, top = "", 120
    for b in d["budget"]:
        can = 1000 / b["gpuMs"]
        rows += (f'<div class="bar-row"><span class="name">{tt(b)}<small>{t("显卡每帧忙", "GPU busy per frame:")} {b["gpuMs"]:g} {t("毫秒", "ms")}</small></span>'
                 f'<span class="track"><i class="lost" style="width:{pct(can * 100 / top)}"></i><i class="real" style="width:{pct(b["fps"] * 100 / top)}"></i></span>'
                 f'<span class="val"><b>{b["fps"]:g}</b> / {can:.0f}</span></div>')
    return f'<div class="bars budget">{rows}</div>'


def fig_combos(d):
    top, rows = 90, ""
    mark = lambda on, name: f'<span class="sw{" on" if on else ""}">{name}</span>'
    for c in d["combos"]:
        rows += (f'<div class="bar-row"><span class="name">{mark(c["framepace"], "FramePace")}{mark(c["vulkan"], t("Vulkan 送画面", "Vulkan presentation"))}</span>'
                 f'<span class="track"><i class="real" style="width:{pct(c["fps"] * 100 / top)}"></i></span><span class="val"><b>{c["fps"]:g}</b></span></div>')
    return f'<div class="bars combos">{rows}</div>'


def fig_lanes(d):
    """改前是实测的连续三帧；不再互相等之后只有每帧的平均长度，位置按「两边各自连着做」排。"""
    span = 72
    box = lambda cls, a, b, label="": f'<i class="{cls}" style="left:{pct(a * 100 / span)};width:{pct((min(b, span) - a) * 100 / span)}">{label}</i>' if a < span - 1 else ""
    tl = [f for f in d["series"]["timeline"] if f[0] < 70.9]
    cpu = gpu = ""
    prev = 0
    for n, (c0, w0, w1, g0, g1) in enumerate(tl, 1):
        cpu += box("cpu", c0, w0, n) + box("wait", w0, w1, t("等显卡", "waiting"))
        gpu += box("idle", prev, g0) + box("gpu", g0, g1, n)
        prev = g1
    c = d["cycle"]
    period, cpu2, gpu2 = c["cpuBusy"] + c["cpuWait"], "", ""
    for n in range(7):
        a = n * period
        cpu2 += box("cpu", a, a + c["cpuBusy"], n + 1) + box("wait", a + c["cpuBusy"], a + period)
        g = a - period * .35
        gpu2 += box("gpu", max(g, 0), g + c["gpuBusy"], n or "") + box("idle", g + c["gpuBusy"], g + period)
    lane = lambda name, body, k: f'<div class="lane {k}"><span>{name}</span><div>{body}</div></div>'
    cpu_n, gpu_n = t("处理器", "CPU"), t("显卡", "GPU")
    ticks = "".join(f'<span style="left:{pct(s * 100 / span)}">{s}{t(" 毫秒", " ms") if s else ""}</span>' for s in (0, 20, 40, 60))
    return (f'<div class="lanes"><div class="state"><h3>{t("改前，实测的连续三帧", "Before: three consecutive frames, measured")}</h3>{lane(cpu_n, cpu, "c")}{lane(gpu_n, gpu, "g")}</div>'
            f'<div class="state"><h3>{t("不再互相等，按平均长度画的示意", "No more waiting: a sketch drawn from average lengths")}</h3>{lane(cpu_n, cpu2, "c")}{lane(gpu_n, gpu2, "g")}</div><div class="axis">{ticks}</div></div>')


def fig_tries(d):
    top, rows = 90, ""
    for r in d["tries"]:
        lo, hi = r["fps"]
        v = f"{lo:g}" if lo == hi else f"{lo:g}–{hi:g}"
        rows += (f'<div class="bar-row"><span class="name">{tt(r)}</span><span class="track"><i class="dot{" hit" if lo > 70 else ""}" style="left:{pct(lo * 100 / top)};width:{pct((hi - lo) * 100 / top)}"></i></span>'
                 f'<span class="val"><b>{v}</b></span></div>')
    return f'<div class="bars tries" style="--base:{pct(d["results"]["stand"]["before"]["avg"] * 100 / top)}">{rows}</div>'


def fig_video(d):
    if d["video"]:
        return f'<video src="{d["video"]}" poster="img/pond.webp" controls muted playsinline preload="none"></video>'
    return ('<img src="img/pond.webp" srcset="img/pond-1200.webp 1200w, img/pond.webp 2400w" sizes="(min-width: 60rem) 74rem, 100vw" width="2400" height="1002" loading="lazy" '
            'alt="开着光影的庭院：紫色樱花树、挂着的灯笼和池塘">')


def fig_shots(d):
    """实拍对照：点开是原图；左上角那块是同一张截图里裁出来的帧数，见 shots.py。"""
    out = ""
    for k, pair in d["shots"].items():
        for side, zh, en in (("before", "改前", "before"), ("after", "改后", "after")):
            r, n = d["results"][k], f"img/shot-{k}-{side}"
            now, avg = pair[side]
            alt = f'{r["zh"]}，{zh}，{now} 帧，平均 {avg} 帧 / {r["en"]}, {en}, {now} fps, average {avg} fps'
            out += (f'<figure><a href="{n}.webp"><img src="{n}-1280.webp" srcset="{n}-1280.webp 1280w, {n}.webp 2560w" sizes="(max-width: 700px) 90vw, 44vw" width="1280" height="720" loading="lazy" alt="{alt}"><img class="hud" src="{n}-fps.webp" alt=""></a>'
                    f'<figcaption>{t(r["zh"] + "，" + zh, r["en"] + ", " + en)}</figcaption></figure>')
    return f'<div class="wide shots">{out}</div>'


def fig_case(d):
    """机箱屏幕的照片，[占用, 温度]。照片由 shots.py 出，显示最宽 485 像素。"""
    out = ""
    for side, zh, en in (("before", "改前", "Before"), ("after", "改后", "After")):
        (c, ct), (g, gt) = d["case"][side]["cpu"], d["case"][side]["gpu"]
        alt = f"机箱屏幕，{zh}：处理器 {c}%，{ct}℃；显卡 {g}%，{gt}℃ / Case screen, {en.lower()}: CPU {c}%, {ct} °C; GPU {g}%, {gt} °C"
        out += (f'<figure><img src="img/case-{side}.webp" width="485" height="647" loading="lazy" alt="{alt}">'
                f'<figcaption>{t(f"{zh}，显卡 {g}%，{gt}℃", f"{en}, GPU {g}%, {gt} °C")}</figcaption></figure>')
    return out


FIGS = {f.__name__.removeprefix("fig_"): f for f in (fig_versus, fig_ticks, fig_walk, fig_budget, fig_combos, fig_lanes, fig_tries, fig_table, fig_video, fig_shots, fig_case)}


# —— 页面 ——

def fill(text, d):
    """{{a.b.c}} 取 data.json 里的值，{{fig 名}} 放图，{{if 名}}…{{end}} 在那一项没填或为 false 时整段不出。取不到就报错，不留空。"""
    def get(path):
        v = d
        for p in path.split("."):
            v = v[int(p)] if isinstance(v, list) else v[p]
        return v
    text = re.sub(r"\{\{if (not )?([\w.]+)\}\}\n?(.*?)\{\{end\}\}\n?", lambda m: m[3] if bool(get(m[2])) != bool(m[1]) else "", text, flags=re.S)
    def one(m):
        k = m[1].strip()
        if k.startswith("fig "):
            return FIGS[k[4:]](d)
        v = get(k)
        assert v is not None, f"data.json 里的 {k} 还没填"
        return num(v)
    return re.sub(r"\{\{(.+?)\}\}", one, text)


def page(d, body):
    a, b = d["top"]["before"], d["top"]["after"]
    versus = f'{d["top"]["from"]} 帧到 {d["top"]["to"]} 帧，显卡利用率从 {a["gpu"]} 到 {b["gpu"]}'
    zh, en = html.escape(TITLE["zh"]), html.escape(TITLE["en"])
    desc = f"Minecraft 开光影，同一台电脑、同样画质，{d["top"]["zh"]}时从 {versus}。原因和改法。"
    return fill((SRC / "head.html").read_text("utf-8"), {"zh": zh, "en": en, "desc": desc, "alt": f'{d["top"]["zh"]}时从 {versus}', "url": URL}) + body + "</body>\n</html>\n"


def fonts(text):
    """标题用的霞鹜文楷 Light 只收用到的字。字不够时重新裁：需要 pip install fonttools brotli，运行时第一个参数给 LXGWWenKai-Light.ttf 的路径（启动器仓库 assets/fonts 里有）。"""
    out, have = ROOT / "fonts/wenkai-light.woff2", ROOT / "fonts/wenkai.txt"
    need = "".join(sorted({c for c in re.sub(r"<[^>]+>", "", text) if ord(c) > 32} | set(map(chr, range(33, 127)))))
    if have.exists() and set(need) <= set(have.read_text("utf-8")):
        return
    from fontTools import subset
    opt = subset.Options(flavor="woff2", layout_features=["*"])
    f = subset.load_font(sys.argv[1], opt)
    lost = set(need) - set(map(chr, f.getBestCmap()))
    s = subset.Subsetter(opt); s.populate(text=need); s.subset(f)
    subset.save_font(f, out, opt)
    have.write_text(need, "utf-8")
    print(out.name, out.stat().st_size, "字体里没有：", "".join(sorted(lost)) or "无")


def load():
    d = json.loads((ROOT / "data.json").read_text("utf-8"))
    r = d["results"][d["headline"]]
    d["top"] = r | {"after": r.get("fixed", r["after"])}
    d["top"] |= {"from": round(d["top"]["before"]["avg"]), "to": round(d["top"]["after"]["avg"])}
    return d


if __name__ == "__main__":
    d = load()
    out = page(d, fill((SRC / "page.html").read_text("utf-8"), d))
    fonts("".join(re.findall(r"<(?:h[1-3]|em|a class=\"go\"|span class=\"unit\"|th scope=\"row\")\b.*?</(?:h[1-3]|em|a|span|th)>", out, re.S)) + "改前改后帧成员")
    (ROOT / "index.html").write_text(out, "utf-8", newline="\n")
    print("index.html", len(out))
    home = ROOT.parent
    (home / "index.html").write_text(fill((home / "src/home.html").read_text("utf-8"), d), "utf-8", newline="\n")
    print("../index.html")
