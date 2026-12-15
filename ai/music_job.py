"""HUCRE404 sarki denemesi (fal minimax/music-3). usage: python3 ai/music_job.py -> hucre404/music.json"""
import json, os, sys, time
import requests

KEY = os.environ.get("FAL_KEY", "").strip()
D = "hucre404/"; OUT = D + "mout/"
job = json.load(open(D + "music.json")); lyrics = open(D + "music/lyrics.txt", encoding="utf-8").read().strip()
os.makedirs(OUT, exist_ok=True)
H = {"Authorization": "Key " + KEY}
if not KEY:
    sys.exit("FAL_KEY missing")
cost = lambda t: 0.002 * t["duration"]
todo = [t for t in job["tasks"] if not os.path.exists(OUT + t["name"] + ".mp3")]
new = sum(cost(t) for t in todo if not os.path.exists(OUT + t["name"] + ".req"))
print("bu tur %.2f, sinir %.2f" % (new, job["cap"]), flush=True)
if new > job["cap"]:
    sys.exit("butce siniri asiliyor")
errors = []
for t in todo:
    try:
        req = OUT + t["name"] + ".req"
        if os.path.exists(req):
            j = json.load(open(req))
        else:
            body = {"prompt": job["prompt"], "lyrics": lyrics, "duration": t["duration"], "seed": t["seed"]}
            r = requests.post("https://queue.fal.run/minimax/music-3", headers=H, json=body, timeout=120)
            if r.status_code >= 400:
                raise RuntimeError("submit %s: %s" % (r.status_code, r.text[:600]))
            j = r.json(); json.dump(j, open(req, "w"))
        t0 = time.time()
        while time.time() - t0 < 1800:
            st = requests.get(j["status_url"], headers=H, timeout=30).json().get("status")
            if st == "COMPLETED":
                break
            if st in ("FAILED", "ERROR", "CANCELLED"):
                raise RuntimeError("fal status " + str(st))
            time.sleep(8)
        res = requests.get(j["response_url"], headers=H, timeout=120)
        if res.status_code >= 400:
            if res.status_code == 422:
                os.remove(req)
            raise RuntimeError("result %s: %s" % (res.status_code, res.text[:600]))
        res = res.json(); url = res["audio"]["url"]
        open(OUT + t["name"] + ".mp3", "wb").write(requests.get(url, timeout=600).content)
        json.dump(res, open(OUT + t["name"] + ".json", "w"))
        print(t["name"], "ok", flush=True)
    except Exception as e:
        errors.append(t["name"] + ": " + repr(e)[:800]); print(errors[-1], flush=True)
open(OUT + "error.txt", "w").write("\n".join(errors))
sys.exit(1 if errors else 0)
