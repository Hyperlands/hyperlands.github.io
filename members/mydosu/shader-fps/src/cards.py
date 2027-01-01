"""生成 1200×630 的分享图。改了大数字那一组、标题或首屏画面后，先运行 build.py，再运行一次：

python shader-fps/src/cards.py

需要 pip install playwright，用本机的 Edge 出图。
"""
import sys
from playwright.sync_api import sync_playwright
sys.dont_write_bytecode = True
import build

CSS = """html { font-size: 20px; } body { width: 1200px; height: 630px; overflow: hidden; }
.hero::before { background: linear-gradient(0deg, rgba(var(--deep), .8), rgba(var(--deep), .62) 45%, rgba(var(--deep), .5) 72%, rgba(var(--deep), 0)); } .hero { min-height: 630px; } .open { display: block; padding: 0 56px 34px; } .open > * { animation: none; }
.open h1 { font-size: 52px; line-height: 1.3; } .open h1 br { display: none; } .versus { --n: 292px; padding: 34px 0 0; } .usage { margin-top: 30px; font-size: 27px; } .usage b { font-size: 56px; } .usage .ar { width: 54px; } .usage small { margin-left: auto; font-size: 24px; }"""
d = build.load()
v = build.fig_versus(d).replace("</b></p>", "</b><small>Minecraft 开光影，没有超分和插帧</small></p>")
html = (f'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><link rel="stylesheet" href="../assets/site.css"><link rel="stylesheet" href="style.css"><style>{CSS}</style><body>'
        f'<header class="hero"><div class="scene"><img src="img/garden-1920.webp"></div><div class="open"><h1>{d["title"]["zh"]}</h1>{v}</div></header></body></html>')
tmp = build.ROOT / "card.tmp.html"
with sync_playwright() as pw:
    p = pw.chromium.launch(channel="msedge").new_page(viewport={"width": 1200, "height": 630})
    tmp.write_text(html, "utf-8")
    p.goto(tmp.as_uri())
    p.evaluate("document.fonts.ready")
    p.screenshot(path=build.ROOT / "card.jpg", quality=90)
    tmp.unlink()
print("card.jpg", (build.ROOT / "card.jpg").stat().st_size)
