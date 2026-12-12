"""HUCRE404 klip uretimi (fal.ai). usage: python3 ai/hucre_job.py   -> hucre404/job.json
Butce siniri: job["cap"] USD (onceki harcamalar job["spent_before"]). Bitmis ciktilar tekrar uretilmez."""
import base64, concurrent.futures as cf, json, math, os, subprocess, sys, time
import requests
import fal_client

KEY = os.environ.get("FAL_KEY", "").strip()
D = "hucre404/"; OUT = D + "out/"
job = json.load(open(D + "job.json"))
os.makedirs(OUT, exist_ok=True)
H = {"Authorization": "Key " + KEY}


def uri(path, mime):
    return "data:%s;base64,%s" % (mime, base64.b64encode(open(path, "rb").read()).decode())


def cost(t):
    if t["type"] == "image":
        return 0.039
    if t["type"] == "omni":
        return 0.105 * math.ceil(t["end"] - t["start"])
    return 0.35  # 5 sn Kling 2.5 turbo pro


def target(t):
    return OUT + t["name"] + (".jpg" if t["type"] == "image" else ".mp4")


def submit(t):
    """istegi bir kez gonderir, kimligini saklar (tekrar calisinca yeniden odeme yapilmaz)"""
    req = OUT + t["name"] + ".req"
    if os.path.exists(req):
        return json.load(open(req))
    if t["type"] == "image":
        model = "fal-ai/nano-banana/edit"
        body = {"prompt": t["prompt"], "image_urls": [uri(D + p, "image/jpeg") for p in t["refs"]],
                "aspect_ratio": "16:9", "num_images": 1, "output_format": "jpeg"}
    elif t["type"] == "omni":
        model = "bytedance/omnihuman/v2"
        src = OUT + "vocals.mp3" if os.path.exists(OUT + "vocals.mp3") and not t.get("mix") else D + "song.mp3"
        clip = "/tmp/%s.mp3" % t["name"]
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", str(t["start"]), "-t", str(round(t["end"] - t["start"], 2)),
                        "-i", src, "-c:a", "libmp3lame", "-b:a", "192k", clip], check=True)
        body = {"image_url": fal_client.upload_file(D + t["image"]), "audio_url": fal_client.upload_file(clip), "prompt": t["prompt"]}
    else:
        model = "fal-ai/kling-video/v2.5-turbo/pro/image-to-video"
        body = {"image_url": fal_client.upload_file(D + t["image"]), "prompt": t["prompt"], "duration": "5",
                "negative_prompt": "blur, distortion, extra limbs, extra fingers, text, watermark, logo, face change"}
    r = requests.post("https://queue.fal.run/" + model, headers=H, json=body, timeout=180)
    if r.status_code >= 400:
        raise RuntimeError("submit %s: %s" % (r.status_code, r.text[:600]))
    j = r.json()
    json.dump(j, open(req, "w"))
    return j


def run(t):
    j = submit(t); t0 = time.time()
    while time.time() - t0 < 5400:
        try:
            st = requests.get(j["status_url"], headers=H, timeout=30).json().get("status")
        except Exception:
            st = None
        if st == "COMPLETED":
            break
        if st in ("FAILED", "ERROR", "CANCELLED"):
            raise RuntimeError("fal status " + str(st))
        time.sleep(8)
    else:
        raise RuntimeError("zaman asimi (istek kimligi saklandi)")
    res = requests.get(j["response_url"], headers=H, timeout=120)
    if res.status_code >= 400:
        if res.status_code == 422:
            os.remove(OUT + t["name"] + ".req")  # gecersiz girdi: video uretilmedi
        raise RuntimeError("result %s: %s" % (res.status_code, res.text[:600]))
    res = res.json()
    url = res["images"][0]["url"] if t["type"] == "image" else res["video"]["url"]
    data = requests.get(url, timeout=900); data.raise_for_status()
    open(target(t), "wb").write(data.content)
    json.dump({"url": url, "cost": cost(t), "duration": res.get("duration")}, open(OUT + t["name"] + ".json", "w"))
    print(t["name"], "ok", flush=True)


if not KEY:
    sys.exit("FAL_KEY missing")
# ayni istege iki kez para odenmemesi ve sinirin asilmamasi icin toplam hesap
known = {f[:-4] for f in os.listdir(OUT) if f.endswith(".req")}
spent = job["spent_before"] + sum(job["ledger"].get(n, 0) for n in known)
todo = [t for t in job["tasks"] if not os.path.exists(target(t))]
new = sum(cost(t) for t in todo if t["name"] not in known)
print("harcanan %.2f, bu tur %.2f, sinir %.2f" % (spent, new, job["cap"]), flush=True)
if spent + new > job["cap"]:
    sys.exit("butce siniri asiliyor")
errors = []
with cf.ThreadPoolExecutor(4) as ex:
    fut = {ex.submit(run, t): t for t in todo}
    for f in cf.as_completed(fut):
        try:
            f.result()
        except Exception as e:
            errors.append(fut[f]["name"] + ": " + repr(e)[:800])
            print(errors[-1], flush=True)
open(OUT + "error.txt", "w").write("\n".join(errors))
sys.exit(1 if errors else 0)
