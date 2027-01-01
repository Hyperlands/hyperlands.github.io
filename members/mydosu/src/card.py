"""生成主页 1200×630 的分享图：就是冬天清晨那一屏，不带顶栏。改了首屏后运行一次：

python src/card.py

需要 pip install playwright，用本机的 Edge 出图。
"""
import functools, http.server, pathlib, threading
from datetime import datetime
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]


class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = http.server.SimpleHTTPRequestHandler.extensions_map | {".avif": "image/avif", ".js": "text/javascript"}

    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT.parents[1]))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    p = pw.chromium.launch(channel="msedge", args=["--enable-gpu", "--ignore-gpu-blocklist"]).new_page(viewport={"width": 1200, "height": 630}, device_scale_factor=2)
    p.clock.set_fixed_time(datetime(2027, 1, 1, 12))
    p.goto(f"http://127.0.0.1:{srv.server_port}/members/mydosu/")
    p.add_style_tag(content=".top, .hint { display: none !important; } .dawn::after { display: none; } .name { --fs: 270px !important; }")
    p.evaluate("dispatchEvent(new Event('resize'))")
    p.wait_for_timeout(9000)
    p.screenshot(path=ROOT / "assets/card.jpg", quality=90, scale="css")
print("card.jpg", (ROOT / "assets/card.jpg").stat().st_size)
