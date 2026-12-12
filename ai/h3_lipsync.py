"""HUCRE404 klip denemesi: H3 Max Lip Sync (fal.ai), 480P. usage: python3 ai/h3_lipsync.py  (hucre404/test.json)"""
import base64, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fal_clips import KEY, data_uri, run  # noqa: E402
import requests

if not KEY:
    sys.exit("FAL_KEY missing")
spec = json.load(open("hucre404/test.json"))
os.makedirs("hucre404/out", exist_ok=True)
assert sum(c["seconds"] for c in spec["clips"]) <= 20, "butce siniri"
for c in spec["clips"]:
    name = c["name"]
    dest = "hucre404/out/%s.mp4" % name
    if os.path.exists(dest):
        continue  # tekrar para odeme
    vocal = "hucre404/vocals/%s.mp3" % name
    audio = vocal if os.path.exists(vocal) else "hucre404/%s.mp3" % name
    body = {"image_url": data_uri("hucre404/%s.jpg" % name),
            "audio_url": "data:audio/mpeg;base64," + base64.b64encode(open(audio, "rb").read()).decode(),
            "resolution": "480P", "enable_transcription": True}
    try:
        r = run("minimax/h3-max/lip-sync/image-to-video", body, 1800)
    except Exception as ex:
        open("hucre404/out/error.txt", "w").write(name + ": " + repr(ex)[:3000])
        raise
    json.dump(r, open("hucre404/out/%s.json" % name, "w"))
    open(dest, "wb").write(requests.get(r["video"]["url"], timeout=600).content)
    print(name, "ok", r.get("duration"), r["video"]["url"], flush=True)
