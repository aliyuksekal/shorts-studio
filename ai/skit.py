"""AI family skit pipeline (separate channel, no dialogue): cast sheet -> keyframes -> clips -> SFX -> final.

usage: python3 ai/skit.py episodes/k001-3am-feeding [shot_id ...]
Files in <ep>/build/: cast.jpg, <shot>.jpg (keyframe), <shot>.mp4 (clip with sound), final.mp4, cover.jpg, report.json
Existing files are reused, so a re-run only pays for missing or explicitly named shots.
"""
import json
import os
import subprocess
import sys
import time

import requests

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fal_clips import KEY, data_uri, run  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = HERE + "/Anton-Regular.ttf"
W, H, FPS = 1080, 1920, 30


def dl(url, dest):
    r = requests.get(url, timeout=300)
    r.raise_for_status()
    open(dest, "wb").write(r.content)


def cast_sheet(spec, b):
    dest = b + "/cast.jpg"
    if os.path.exists(dest):
        return dest
    if spec.get("cast_file"):  # sabit aile: her bolumde ayni karakterler
        import shutil
        shutil.copy(os.path.join(os.path.dirname(HERE), spec["cast_file"]), dest)
        return dest
    body = {"prompt": spec["cast_prompt"] + " " + spec["style"], "num_images": 1,
            "aspect_ratio": "16:9", "output_format": "jpeg"}
    out = run(spec.get("image_t2i", "fal-ai/nano-banana"), body, 300)
    dl(out["images"][0]["url"], dest)
    return dest


def portraits(spec, b):
    """Her karakter icin ayri, tek kisilik referans gorsel (kopya/karisma riskini azaltir)."""
    out = {}
    for cid, desc in spec.get("characters", {}).items():
        dest = b + "/char_%s.jpg" % cid
        fixed = spec.get("character_files", {}).get(cid)
        if not os.path.exists(dest) and fixed:
            import shutil
            shutil.copy(os.path.join(os.path.dirname(HERE), fixed), dest)
        if not os.path.exists(dest):
            body = {"prompt": "Full-body character design of ONE single person only, front view, standing, plain light grey "
                              "studio background, nobody else, no pets, no text. " + desc + " " + spec["style"],
                    "num_images": 1, "aspect_ratio": "3:4", "output_format": "jpeg"}
            r = run(spec.get("image_t2i", "fal-ai/nano-banana"), body, 300)
            dl(r["images"][0]["url"], dest)
        out[cid] = dest
    return out


def sets(spec, b):
    """Bos mekan gorselleri (insansiz): her sahnede ayni oda."""
    out = {}
    for sid, desc in spec.get("sets", {}).items():
        dest = b + "/set_%s.jpg" % sid
        if not os.path.exists(dest):
            body = {"prompt": "Empty location, no people, no characters, no text. " + desc + " " + spec["style"],
                    "num_images": 1, "aspect_ratio": "9:16", "output_format": "jpeg"}
            r = run(spec.get("image_t2i", "fal-ai/nano-banana"), body, 300)
            dl(r["images"][0]["url"], dest)
        out[sid] = dest
    return out


def keyframe(spec, shot, b, cast):
    dest = b + "/%s.jpg" % shot["id"]
    if os.path.exists(dest):
        return dest
    prompt = ("Use the exact same cartoon characters from the reference sheet (same faces, hairstyles, glasses, "
              "body shapes and clothes, same 3D animation style). " + spec.get("cast_rules", "") +
              " New scene: " + shot["scene"] + " Only the characters named in this scene appear, no other people, "
              "no strangers, no duplicates. Do not write any names or text in the image. " + spec["style"])
    if isinstance(cast, dict):  # karakter portreleri: sadece sahnedekiler
        who = shot.get("who", list(cast))
        urls = [data_uri(cast[c]) for c in who]
        names = ", ".join("reference image %d = %s" % (i + 1, spec["characters"][c].split(":")[0]) for i, c in enumerate(who))
        prompt = prompt.replace("from the reference sheet", "from the reference images (%s)" % names)
        prompt += " This image contains exactly %d %s, each appearing only once." % (len(who), "person" if len(who) == 1 else "people")
        if shot.get("set"):
            urls.append(data_uri(b + "/set_%s.jpg" % shot["set"]))
            prompt += (" The last reference image is the empty location: place the scene in exactly that room "
                       "(same furniture, table, window, colors and lighting).")
    else:
        urls = [data_uri(cast)]
    for r in shot.get("refs", []):
        rp = b + "/%s.jpg" % r
        if os.path.exists(rp):
            urls.append(data_uri(rp))
    if shot.get("refs"):
        prompt += (" Keep the exact same room, furniture, table, food and lighting as in the additional reference "
                   "image(s); only the camera angle and the action change.")
    body = {"prompt": prompt, "image_urls": urls, "aspect_ratio": "9:16", "num_images": 1,
            "output_format": "jpeg"}
    out = run(spec.get("image_edit", "fal-ai/nano-banana/edit"), body, 300)
    dl(out["images"][0]["url"], dest)
    return dest


def sfx_only(shot, dest):
    """Klip ayni kalir, sadece ses efektleri yeniden uretilir (cok ucuz)."""
    silent = dest[:-4] + "_v.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", dest, "-an", "-c:v", "copy", silent], check=True)
    a = run("fal-ai/mmaudio-v2", {"video_url": data_uri_video(silent), "prompt": shot["sfx"],
                                 "negative_prompt": NEG, "duration": 6, "num_steps": 25, "cfg_strength": 4.5}, 600)
    dl(a["video"]["url"], dest)
    os.remove(silent)


def data_uri_video(path):
    import base64
    return "data:video/mp4;base64," + base64.b64encode(open(path, "rb").read()).decode()


def narration(spec, b):
    """Promo videolari icin Turkce anlatim: her satir ayri ses dosyasi (vo_<ses>_<NN>.mp3)."""
    for v in spec.get("voices", []):
        for i, line in enumerate(spec.get("narration", [])):
            dest = b + "/vo_%s_%02d.mp3" % (v["id"], i)
            if os.path.exists(dest):
                continue
            try:
                if v["engine"] == "edge":
                    subprocess.run(["edge-tts", "--voice", v["voice"], "--rate", v.get("rate", "-5%"),
                                    "--pitch", v.get("pitch", "-8Hz"), "--text", line, "--write-media", dest], check=True)
                else:
                    body = {"text": line, "voice": v["voice"], "stability": v.get("stability", 0.4),
                            "similarity_boost": 0.8, "style": v.get("style", 0.5), "speed": v.get("speed", 0.95)}
                    out = run(v.get("model", "fal-ai/elevenlabs/tts/multilingual-v2"), body, 300)
                    dl(out["audio"]["url"], dest)
                print("voice", v["id"], i, "ok", flush=True)
            except Exception as ex:
                print("voice", v["id"], i, "HATA", str(ex)[:200], flush=True)


NEG = "speech, talking, words, dialogue, singing, lyrics, music"


def clip(spec, shot, b):
    dest = b + "/%s.mp4" % shot["id"]
    tag = b + "/%s.sfx.txt" % shot["id"]
    if os.path.exists(dest):
        old = open(tag).read() if os.path.exists(tag) else None
        if (old is not None and old != shot["sfx"]) or (old is None and shot.get("resfx")):
            sfx_only(shot, dest)
            open(tag, "w").write(shot["sfx"])
            return "sfx redone"
        open(tag, "w").write(shot["sfx"])
        return "kept"
    open(tag, "w").write(shot["sfx"])
    kf = b + "/%s.jpg" % shot["id"]
    body = {"prompt": shot["motion"] + ". " + spec["motion_style"], "image_url": data_uri(kf),
            "resolution": "720p", "aspect_ratio": "9:16", "enable_prompt_expansion": False,
            "seed": 1234 + sum(map(ord, shot["id"]))}
    out = run(spec["video_model"], body)
    vurl = out["video"]["url"]
    # ses efektleri: videoya bakarak uretir (konusma yok)
    try:
        a = run("fal-ai/mmaudio-v2", {"video_url": vurl, "prompt": shot["sfx"],
                                     "negative_prompt": NEG,
                                     "duration": 6, "num_steps": 25, "cfg_strength": 4.5}, 600)
        dl(a["video"]["url"], dest)
        return "ok+sfx"
    except Exception as ex:
        dl(vurl, dest)
        return "ok (sfx failed: %s)" % str(ex)[:120]


def esc(t):
    return t.replace("\\", "\\\\").replace(":", "\\:").replace("'", "’").replace("%", "\\%")


def bars_crop(src):
    """Ust/alt/yanlardaki duz renkli (siyah, gri, beyaz) bantlari bulup crop filtresi dondurur."""
    import numpy as np
    from PIL import Image
    tmp = src + ".probe.png"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", "1", "-i", src, "-frames:v", "1", tmp])
    if not os.path.exists(tmp):
        return ""
    a = np.asarray(Image.open(tmp).convert("L"), dtype=np.float32)
    os.remove(tmp)
    h, w = a.shape

    def flat(lines):
        return lines.std(axis=1) < 4.0

    rows, cols = flat(a), flat(a.T)
    top = 0
    while top < h // 3 and rows[top]:
        top += 1
    bot = h
    while bot > h * 2 // 3 and rows[bot - 1]:
        bot -= 1
    left = 0
    while left < w // 3 and cols[left]:
        left += 1
    right = w
    while right > w * 2 // 3 and cols[right - 1]:
        right -= 1
    ch, cw = bot - top, right - left
    if ch < h * 0.96 or cw < w * 0.96:
        return "crop=%d:%d:%d:%d," % (cw // 2 * 2, ch // 2 * 2, left, top)
    return ""


def compose(spec, b):
    parts = []
    for i, s in enumerate(spec["shots"]):
        src = b + "/%s.mp4" % s["id"]
        if not os.path.exists(src):
            continue
        dur = s.get("dur", 4.6)
        z = s.get("zoom", 1.0)  # siyah bantli klipleri kirpmak icin
        pre = bars_crop(src)
        if pre:
            print("  autocrop", s["id"], pre, flush=True)
        vf = (pre + "scale=%d:%d:force_original_aspect_ratio=increase,crop=%d:%d,fps=%d,setsar=1"
              % (int(W * z) // 2 * 2, int(H * z) // 2 * 2, W, H, FPS))
        if s.get("caption"):
            fs = int(min(96, 960 / (0.47 * max(1, len(s["caption"])))))  # uzun yazilar ekrana sigsin
            vf += (",drawtext=fontfile=%s:text='%s':fontsize=%d:fontcolor=white:borderw=7:bordercolor=black@0.85:"
                   "x=(w-text_w)/2:y=h*0.13" % (FONT, esc(s["caption"]), fs))
        out = b + "/part_%02d.mp4" % i
        has_audio = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries",
                                    "stream=index", "-of", "csv=p=0", src], capture_output=True, text=True).stdout.strip()
        if spec.get("hook"):
            vf += (",drawtext=fontfile=%s:text='%s':fontsize=58:fontcolor=white:box=1:boxcolor=black@0.55:"
                   "boxborderw=18:x=(w-text_w)/2:y=h*0.075" % (FONT, esc(spec["hook"])))
        cmd = ["ffmpeg", "-y", "-loglevel", "error", "-ss", str(s.get("ss", 0)), "-i", src]
        if not has_audio:
            cmd += ["-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo"]
        cmd += ["-t", str(dur), "-vf", vf, "-af", "aresample=44100,afade=t=out:st=%.2f:d=0.25" % (dur - 0.25),
                "-map", "0:v:0", "-map", "0:a:0" if has_audio else "1:a:0",
                "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "160k", "-ac", "2", out]
        subprocess.run(cmd, check=True)
        parts.append(out)
    lst = b + "/parts.txt"
    open(lst, "w").write("".join("file '%s'\n" % os.path.abspath(p) for p in parts))
    final = b + "/final.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lst,
                    "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
                    "-movflags", "+faststart", final], check=True)
    # kapak: son sahnenin anahtar karesi
    last = spec["shots"][spec.get("cover_shot", -1)]["id"]
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", b + "/%s.jpg" % last, "-q:v", "2", b + "/cover.jpg"])
    return final


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    ep = args[0].rstrip("/")
    redo = set(args[1:])
    spec = json.load(open(ep + "/skit.json"))
    b = ep + "/build"
    os.makedirs(b, exist_ok=True)
    if not KEY:
        sys.exit("FAL_KEY secret is missing")
    for sid in redo:
        for ext in (".jpg", ".mp4"):
            p = b + "/" + sid + ext
            if os.path.exists(p):
                os.remove(p)
    if "cast" in redo and os.path.exists(b + "/cast.jpg"):
        os.remove(b + "/cast.jpg")
    cast = portraits(spec, b) if spec.get("characters") else cast_sheet(spec, b)
    sets(spec, b)
    print("cast ok", flush=True)
    rp = b + "/report.json"
    rep = json.load(open(rp)) if os.path.exists(rp) else {}
    import concurrent.futures as cf

    def one(s):
        for attempt in range(3):
            try:
                t0 = time.time()
                keyframe(spec, s, b, cast)
                r = clip(spec, s, b)
                return "%s %.0fs" % (r, time.time() - t0)
            except Exception as ex:
                err = "%s: %s" % (type(ex).__name__, str(ex)[:300])
                if "401" in err or "403" in err or "balance" in err.lower() or "locked" in err.lower():
                    return "HATA " + err
                time.sleep(10 * (attempt + 1))
        return "HATA " + err

    def kf(s):
        for attempt in range(3):
            try:
                keyframe(spec, s, b, cast)
                return "ok"
            except Exception as ex:
                err = str(ex)[:200]
                time.sleep(5)
        return "HATA " + err

    narration(spec, b)
    first = [s for s in spec["shots"] if not s.get("refs")]
    later = [s for s in spec["shots"] if s.get("refs")]
    with cf.ThreadPoolExecutor(6) as ex:
        for grp in (first, later):
            for s, r in zip(grp, ex.map(kf, grp)):
                print(s["id"], "keyframe", r, flush=True)
    if spec.get("stage") == "keyframes":  # once sadece anahtar kareler (ucuz onizleme)
        print("keyframes only, stopping", flush=True)
        return
    with cf.ThreadPoolExecutor(6) as ex:
        for s, r in zip(spec["shots"], ex.map(one, spec["shots"])):
            rep[s["id"]] = r
            print(s["id"], r, flush=True)
    json.dump(rep, open(rp, "w"), indent=1)
    print("final:", compose(spec, b))


if __name__ == "__main__":
    main()
