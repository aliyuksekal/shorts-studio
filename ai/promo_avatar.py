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
