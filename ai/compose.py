"""Compose an AI-clip episode into the final 1080x1920 Short (Scale Lab brand).

usage: python3 ai/compose.py episodes/a001-last-person
Needs <ep>/spec.json, timing.json, words.json, audio.flac and <ep>/build/clips/*.mp4.
Output: <ep>/build/final.mp4 and <ep>/build/cover.jpg
"""
import os, sys, json, subprocess, shutil
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import imageio.v3 as iio

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = HERE + "/Anton-Regular.ttf"
OW, OH, FPS = 1080, 1920, 30


def load(path):
    meta = {}
    try:
        meta = iio.immeta(path)
    except Exception:
        pass
    fps = float(meta.get("fps") or 16)
    return [f for f in iio.imiter(path)], fps


def main(ep):
    spec = json.load(open(ep + "/spec.json"))
    tm = json.load(open(ep + "/timing.json")); words = json.load(open(ep + "/words.json"))
    meta = json.load(open(ep + "/meta.json")) if os.path.exists(ep + "/meta.json") else {}
    segs, total = tm["segments"], tm["total"]
    cd = ep + "/build/clips"
    bounds = [0.0] + [s["start"] for s in segs[1:]] + [total]
    plan, last = [], None
    for si in range(len(segs)):
        ids = ["s%02d_%d" % (si, k) for k in range(len(spec["segments"][si]["shots"]))]
        have = [cd + "/%s.mp4" % i for i in ids if os.path.exists(cd + "/%s.mp4" % i)] or ([last] if last else [None])
        t0, t1 = bounds[si], bounds[si + 1]; step = (t1 - t0) / len(have)
        for k, p in enumerate(have):
            plan.append((t0 + k * step, t0 + (k + 1) * step, p))
        last = have[-1]
    print("plan:", [(round(a, 1), round(b, 1), p and os.path.basename(p)) for a, b, p in plan])

    chunks, cur = [], []
    for w in words:
        cur.append(w)
        if len(cur) == 3 or w["w"][-1:] in ".,?!":
            chunks.append(cur); cur = []
    if cur:
        chunks.append(cur)
    for i, c in enumerate(chunks):
        nxt = chunks[i + 1][0]["s"] if i + 1 < len(chunks) else None
        end = nxt if nxt is not None and nxt - c[-1]["e"] < 0.6 else c[-1]["e"] + 0.25
        for w in c:
            w["chunk_end"] = end; w["chunk"] = i

    tagf = ImageFont.truetype(FONT, 46); smallf = ImageFont.truetype(FONT, 34)
    fonts = {s: ImageFont.truetype(FONT, s) for s in (92, 84, 76, 68, 60)}
    over = Image.new("RGBA", (OW, OH), (0, 0, 0, 0)); d = ImageDraw.Draw(over)
    tag = spec.get("tag", "WHAT IF…"); tw = d.textlength(tag, font=tagf)
    d.rounded_rectangle(((OW - tw) / 2 - 34, 150, (OW + tw) / 2 + 34, 228), 39, fill=(255, 214, 10, 255))
    d.text(((OW - tw) / 2, 158), tag, font=tagf, fill=(15, 15, 15, 255))
    vig = Image.new("L", (OW, OH), 0); ImageDraw.Draw(vig).ellipse((-260, -200, OW + 260, OH + 200), fill=255)
    vig = (np.asarray(vig.filter(ImageFilter.GaussianBlur(160)), np.float32) / 255 * 0.38 + 0.62)[..., None]
    ov = np.asarray(over, np.float32); o_rgb, o_a = ov[..., :3], ov[..., 3:] / 255

    def caption(img, t):
        act = [w for w in words if w["s"] <= t < w["chunk_end"]]
        if not act:
            return
        w0 = act[-1]; chunk = chunks[w0["chunk"]]; dr = ImageDraw.Draw(img)
        txt = [w["w"].upper() for w in chunk]
        for size, f in fonts.items():
            widths = [dr.textlength(x, font=f) for x in txt]; tot = sum(widths) + 22 * (len(txt) - 1)
            if tot <= 940:
                break
        x = (OW - tot) / 2
        for w, s, wd in zip(chunk, txt, widths):
            dr.text((x, 1180), s, font=f, fill=(255, 214, 10) if w is w0 else (255, 255, 255), stroke_width=9, stroke_fill=(0, 0, 0))
            x += wd + 22

    ff = shutil.which("ffmpeg")
    os.makedirs(ep + "/build", exist_ok=True)
    wr = subprocess.Popen([ff, "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "%dx%d" % (OW, OH), "-r", str(FPS),
                           "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", ep + "/build/video.mp4"],
                          stdin=subprocess.PIPE)
    cache = {}
    cover_t = float(meta.get("cover_second", 1.5))
    for n in range(int(round(total * FPS))):
        t = n / FPS
        a, b, p = next(x for i, x in enumerate(plan) if x[0] <= t < x[1] or i == len(plan) - 1)
        if p is None:
            fr = np.zeros((1280, 720, 3), np.uint8)
        else:
            if p not in cache:
                cache.clear(); cache[p] = load(p)
            fs, cfps = cache[p]
            clip_len = (len(fs) - 1) / cfps
            # normal speed if the clip is long enough, otherwise stretch it to fill the slot
            ct = (t - a) if clip_len >= (b - a) else (t - a) * clip_len / max(1e-6, b - a)
            pos = min(ct * cfps, len(fs) - 1); i0 = int(pos); fr_ = pos - i0; i1 = min(i0 + 1, len(fs) - 1)
            fr = fs[i0] if fr_ < 0.05 else (fs[i0].astype(np.float32) * (1 - fr_) + fs[i1].astype(np.float32) * fr_).astype(np.uint8)
        im = Image.fromarray(fr[..., :3])
        sc = max(OW / im.width, OH / im.height)
        im = im.resize((int(round(im.width * sc)), int(round(im.height * sc))), Image.LANCZOS)
        l, tp = (im.width - OW) // 2, (im.height - OH) // 2
        im = im.crop((l, tp, l + OW, tp + OH))
        arr = np.clip((np.asarray(im, np.float32) - 128) * 1.05 + 128, 0, 255) * vig
        arr = arr * (1 - o_a) + o_rgb * o_a
        arr *= min(1.0, t / 0.5, max(0.0, (total - t) / 0.6))
        im = Image.fromarray(arr.astype(np.uint8))
        if t < 3.6 and spec.get("label"):
            dr = ImageDraw.Draw(im); lab = spec["label"]
            dr.text(((OW - dr.textlength(lab, font=smallf)) / 2, 250), lab, font=smallf, fill=(235, 235, 235), stroke_width=4, stroke_fill=(0, 0, 0))
        caption(im, t)
        wr.stdin.write(im.tobytes())
        if n == int(cover_t * FPS):
            im.save(ep + "/build/cover.jpg", quality=92)
    wr.stdin.close(); wr.wait()
    subprocess.run([ff, "-y", "-v", "error", "-i", ep + "/build/video.mp4", "-i", ep + "/audio.flac", "-c:v", "copy", "-c:a", "aac",
                    "-b:a", "192k", "-shortest", "-movflags", "+faststart", ep + "/build/final.mp4"], check=True)
    print("done", ep + "/build/final.mp4")


if __name__ == "__main__":
    main(sys.argv[1].rstrip("/"))
