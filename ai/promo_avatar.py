"""Promo videolari: Turkce seslendirme (edge-tts) ve konusan avatar (Kling AI Avatar, fal.ai).

usage: python3 ai/promo_avatar.py episodes/p002-... 
avatar.json: {"stage": "tts"|"avatar", "voice", "rate", "pitch", "lines": [...], "image", "audio", "model", "prompt"}
Ciktilar <ep>/out/ altina yazilir (workflow bunlari promo-out dalina koyar).
"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fal_clips import KEY, data_uri, run  # noqa: E402
import base64, requests

ep = sys.argv[1].rstrip("/")
spec = json.load(open(ep + "/avatar.json"))
out = ep + "/out"
os.makedirs(out, exist_ok=True)
if spec["stage"] == "tts":
    for i, line in enumerate(spec["lines"]):
        dest = "%s/vo_%02d.mp3" % (out, i)
        subprocess.run(["edge-tts", "--voice", spec["voice"], "--rate=" + spec.get("rate", "+0%"),
                        "--pitch=" + spec.get("pitch", "+0Hz"), "--text", line, "--write-media", dest], check=True)
        print("tts", i, "ok", flush=True)
elif spec["stage"] == "avatar":
    if not KEY:
        sys.exit("FAL_KEY missing")
    audio = "data:audio/mpeg;base64," + base64.b64encode(open(ep + "/" + spec["audio"], "rb").read()).decode()
    body = {"image_url": data_uri(ep + "/" + spec["image"]), "audio_url": audio, "prompt": spec.get("prompt", ".")}
    r = run(spec.get("model", "fal-ai/kling-video/ai-avatar/v2/standard"), body, 3000)
    url = r["video"]["url"]
    open(out + "/avatar.mp4", "wb").write(requests.get(url, timeout=600).content)
    json.dump(r, open(out + "/result.json", "w"))
    print("avatar ok", url)

elif spec["stage"] == "dance":
    if not KEY:
        sys.exit("FAL_KEY missing")
    kf = out + "/start.jpg"
    if not os.path.exists(kf):
        try:
          r = run("fal-ai/nano-banana/edit", {"prompt": spec["keyframe_prompt"], "image_urls": [data_uri(ep + "/" + spec["ref"])],
                "aspect_ratio": "9:16", "num_images": 1, "output_format": "jpeg"}, 300)
        except Exception as ex:
          open(out + "/error.txt", "w").write("keyframe " + repr(ex)[:4000]); raise
        open(kf, "wb").write(requests.get(r["images"][0]["url"], timeout=120).content)
        print("keyframe ok", flush=True)
    img = kf
    for i, move in enumerate(spec["moves"]):
        dest = "%s/dance_%02d.mp4" % (out, i)
        if os.path.exists(dest):
            img = "%s/last_%02d.jpg" % (out, i)
            if not os.path.exists(img):
                subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-sseof", "-0.15", "-i", dest, "-frames:v", "1", "-q:v", "2", img], check=True)
            continue
        body = {"prompt": move + " " + spec["common"], "image_url": data_uri(img), "duration": str(spec.get("clip_dur", 10)),
                "negative_prompt": "blur, distort, low quality, extra limbs, glasses, text, watermark, logo", "cfg_scale": 0.5}
        try:
            r = run(spec.get("model", "fal-ai/kling-video/v2.5-turbo/pro/image-to-video"), body, 1800)
        except Exception as ex:
            open(out + "/error.txt", "w").write(repr(ex)[:4000])
            raise
        open(dest, "wb").write(requests.get(r["video"]["url"], timeout=300).content)
        img = "%s/last_%02d.jpg" % (out, i)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-sseof", "-0.15", "-i", dest, "-frames:v", "1", "-q:v", "2", img], check=True)
        print("clip", i, "ok", flush=True)

elif spec["stage"] == "balance":
    r = requests.get("https://api.fal.ai/v1/account/billing", params={"expand": "credits"},
                     headers={"Authorization": "Key " + KEY}, timeout=60)
    open(out + "/balance.json", "w").write(json.dumps({"status": r.status_code, "body": r.text[:2000]}))
    print("balance", r.status_code)
