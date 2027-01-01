"""把测试台的逐帧记录降采样，写进文章 data.json 的 series 段；手写的数字不动。

python shader-fps/src/extract.py shader-fps --before-walk a.csv --after-walk b.csv --fixed-walk c.csv --gpu d-gpu.csv

只更新给了文件的那几段。--after-walk 是不再互相等，--fixed-walk 是再修好模组冲突。首屏的那一秒取自走动，要同时给 --before-walk 和 --fixed-walk。
"""
import argparse, collections, csv, json, pathlib

GHZ = 3.8  # 9700X 的 TSC 频率：c_ 列是周期数，换成毫秒用


def rows(path):
    return list(csv.DictReader(open(path, encoding="utf-8-sig")))


def frames(path):
    """每帧 (开始毫秒, 长度毫秒, 其中在等的毫秒)。一行的时刻是这一帧结束的时刻。"""
    r = rows(path)
    segs = [k for k in r[0] if "c_" + k in r[0]]
    t0 = int(r[0]["t_ns"])
    out = []
    for a, b in zip(r, r[1:]):
        ms = (int(b["t_ns"]) - int(a["t_ns"])) / 1e6
        busy = sum(int(b["c_" + k]) for k in segs) / GHZ / 1e6
        out.append(((int(a["t_ns"]) - t0) / 1e6, ms, max(0.0, ms - busy)))
    return out


def second(before, fixed):
    """两趟走动里的同一秒（路线相同，同一时刻就在同一处），两边的帧数都等于各自整段的平均值（四舍五入），取离正中间最近的。"""
    fs = {"before": frames(before), "fixed": frames(fixed)}
    end = min(f[-1][0] + f[-1][1] for f in fs.values())
    cut = lambda f, o: [x for x in f if o <= x[0] < o + 1000]
    avg = {k: round(len(f) * 1000 / (f[-1][0] + f[-1][1])) for k, f in fs.items()}
    fits = [a for a, _, _ in fs["before"] if a + 1000 <= end and all(len(cut(f, a)) == avg[k] for k, f in fs.items())]
    assert fits, f"这两趟里没有哪一秒同时是 {avg}，换一趟"
    o = min(fits, key=lambda a: abs(a + 500 - end / 2))
    print("首屏那一秒从路线的第", round(o / 1000, 2), "秒开始")
    return {k: [[round(s - o, 2), round(ms, 2), round(w, 2)] for s, ms, w in cut(f, o)] for k, f in fs.items()}


def walk(path, step=250):
    """每 step 毫秒一格：[平均帧数, 这一格里最慢那帧折合的帧数]。跨格的帧按落在格里的长度算。"""
    f = frames(path)
    n = int((f[-1][0] + f[-1][1]) // step)
    cnt, worst = [0.0] * n, [0.0] * n
    for s, ms, _ in f:
        for i in range(int(s // step), min(n - 1, int((s + ms) // step)) + 1):
            cnt[i] += max(0, min(s + ms, (i + 1) * step) - max(s, i * step)) / ms
            worst[i] = max(worst[i], ms)
    return [[round(c * 1000 / step, 1), round(1000 / w, 1)] for c, w in zip(cnt, worst)]


def timeline(path, first=200, n=4):
    """连续 n 帧：处理器开始、开始等、等完；显卡收到第一批命令、画完。毫秒，从第一帧开头算。"""
    F = collections.defaultdict(dict)
    for r in rows(path):
        F[int(r["frame"])].setdefault(r["event"], (int(r["cpu_ns"]), int(r["gpu_ns"])))
    o = F[first]["frame"][0]
    m = lambda v: round((v - o) / 1e6, 2)
    return [[m(F[i]["frame"][0]), m(F[i]["swap+"][0]), m(F[i]["swap-"][0]), m(F[i]["frame"][1]), m(F[i]["swap+"][1])] for i in range(first, first + n)]


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("post", type=pathlib.Path)
    for k in ("before-walk", "after-walk", "fixed-walk", "gpu"):
        p.add_argument("--" + k)
    a = p.parse_args()
    f = a.post / "data.json"
    s = json.loads(f.read_text("utf-8"))["series"]
    if a.before_walk and a.fixed_walk:
        s["second"] = second(a.before_walk, a.fixed_walk)
    for k in ("before", "after", "fixed"):
        if csv_ := getattr(a, k + "_walk"):
            s["walk"][k] = walk(csv_)
    if a.gpu:
        s["timeline"] = timeline(a.gpu)
    # series 固定是最后一行，只换这一行，上面手写的排版不动
    head = f.read_text("utf-8").split(',\n  "series":')[0]
    text = head + ',\n  "series": ' + json.dumps(s, separators=(",", ":")) + "\n}\n"
    json.loads(text)
    f.write_text(text, "utf-8", newline="\n")
    for k, v in s["second"].items():
        print(k, len(v), "帧，每帧在等", round(sum(x[2] for x in v) / len(v), 2), "毫秒")
    for k in ("before", "after", "fixed"):
        w = s["walk"].get(k)
        if w: print("走动", k, len(w), "格，平均", round(sum(x[0] for x in w) / len(w), 1))
    print("时间线", s["timeline"])
