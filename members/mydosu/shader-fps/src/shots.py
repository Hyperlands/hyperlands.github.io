"""把实拍截图做成文章里的对照图：原图、1280 宽的缩图、左上角「NN FPS (平均 NN」原样裁出的一块；再转出机箱屏幕的两张照片。

python shader-fps/src/shots.py 截图目录

目录里要有 走动-前/后.png、站定-前/后.png（2560×1440），和 机箱/改前*、改后*（照片，多大都行）。做完把图上的两个数（当时、平均）填进 data.json 的 shots，屏幕上的占用和温度填进 case，再运行 build.py。需要 pip install pillow。
"""
import pathlib, sys
from PIL import Image, ImageOps

OUT = pathlib.Path(__file__).resolve().parent.parent / "img"
HUD = (0, 0, 238, 34)  # 「NN FPS (平均 NN」在截图里的位置
for zh, k in (("走动", "walk"), ("站定", "stand")):
    for z, side in (("前", "before"), ("后", "after")):
        im = Image.open(pathlib.Path(sys.argv[1]) / f"{zh}-{z}.png").convert("RGB")
        assert im.size == (2560, 1440), im.size
        n = OUT / f"shot-{k}-{side}"
        im.save(f"{n}.webp", quality=86, method=6)
        im.resize((1280, 720), Image.LANCZOS).save(f"{n}-1280.webp", quality=84, method=6)
        im.crop(HUD).save(f"{n}-fps.webp", lossless=True)
for z, side in (("改前", "before"), ("改后", "after")):
    src, = (pathlib.Path(sys.argv[1]) / "机箱").glob(f"{z}*")
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    im.thumbnail((1455, 2000), Image.LANCZOS)  # 只缩不放；显示最宽 485，留三倍
    im.save(OUT / f"case-{side}.webp", quality=92, method=6)  # 不写拍摄信息
