"""Generate the episode's video clips with Wan 2.2 on fal.ai (pay per clip).

usage: python3 ai/fal_clips.py episodes/a001-last-person [shot_id ...]
Writes <ep>/build/clips/<shot>.mp4 and <ep>/build/clips/report.json. Existing clips are kept (only missing
or explicitly named shots are generated), so a re-run only pays for what is new.
"""
import os, sys, json, time, base64, concurrent.futures as cf
import requests

KEY = os.environ.get("FAL_KEY", "").strip()
QUEUE = "https://queue.fal.run/"


def shots(ep):
    spec = json.load(open(ep + "/spec.json"))
    out = []
    for si, s in enumerate(spec["segments"]):
        for k, p in enumerate(s["shots"]):
            hero = spec["hero"] if not spec.get("ref") else "the man"
            out.append({"id": "s%02d_%d" % (si, k), "seg": si,
                        "prompt": p.replace("{hero}", spec["hero"]) + ("" if spec.get("ref") else ". " + spec["style"]),
                        "motion": p.replace("{hero}", hero) + ". Cinematic, realistic motion, keep his face consistent."})
    return spec, out


def data_uri(path):
    mime = "image/png" if path.endswith(".png") else "image/jpeg"
    return "data:%s;base64,%s" % (mime, base64.b64encode(open(path, "rb").read()).decode())


def run(model, body, timeout=900):
    """Submit to the fal queue, wait, return the JSON result."""
    h = {"Authorization": "Key " + KEY, "Content-Type": "application/json"}
    r = requests.post(QUEUE + model, headers=h, json=body, timeout=120)
    if r.status_code >= 400:
        raise RuntimeError("submit %s: %s" % (r.status_code, r.text[:300]))
    j = r.json(); t0 = time.time()
    while time.time() - t0 < timeout:
        st = requests.get(j["status_url"], headers=h, timeout=30).json().get("status")
        if st == "COMPLETED":
            break
        if st in ("FAILED", "ERROR", "CANCELLED"):
            raise RuntimeError("fal status " + str(st))
        time.sleep(4)
    res = requests.get(j["response_url"], headers=h, timeout=60)
    if res.status_code >= 400:
        raise RuntimeError("result %s: %s" % (res.status_code, res.text[:300]))
    return res.json()


def keyframe(spec, shot, ep, dest):
    """Image-to-video episodes: first make a still of the owner's face in the scene."""
    if os.path.exists(dest):
        return data_uri(dest)
    body = {"prompt": "Create a new photorealistic image of this exact same man (same face, same identity). Scene: "
                      + shot["prompt"] + ". " + spec["style"],
            "image_urls": [data_uri(ep + "/" + spec["ref"])], "aspect_ratio": "9:16", "num_images": 1,
            "output_format": "jpeg", "seed": 77 + sum(map(ord, shot["id"]))}
    out = run(spec.get("image_model", "fal-ai/nano-banana/edit"), body, 300)
    url = out["images"][0]["url"]
    img = requests.get(url, timeout=120); img.raise_for_status()
    open(dest, "wb").write(img.content)
    return url


def gen(spec, shot, dest, ep):
    body = {"prompt": shot["prompt"], "resolution": spec.get("resolution", "720p"), "aspect_ratio": "9:16",
            "seed": 4242 + sum(map(ord, shot["id"])), "enable_prompt_expansion": False,
            "video_quality": "high"}
    for attempt in range(3):
        try:
            t0 = time.time()
            if spec.get("ref"):
                body["image_url"] = keyframe(spec, shot, ep, dest[:-4] + ".jpg")
                body["prompt"] = shot["motion"]
            out = run(spec["model"], body)
            v = requests.get(out["video"]["url"], timeout=300); v.raise_for_status()
            open(dest, "wb").write(v.content)
            return "ok %.0fs" % (time.time() - t0)
        except Exception as ex:
            err = "%s: %s" % (type(ex).__name__, str(ex)[:300])
            if "401" in err or "403" in err or "balance" in err.lower() or "locked" in err.lower():
                return "HATA " + err   # key/balance problem: retrying won't help
            time.sleep(10 * (attempt + 1))
    return "HATA " + err


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    kf_only = "--keyframes-only" in sys.argv
    ep = args[0].rstrip("/"); only = set(args[1:])
    spec, sh = shots(ep)
    d = ep + "/build/clips"; os.makedirs(d, exist_ok=True)
    todo = [s for s in sh if (s["id"] in only) or (not only and not os.path.exists(d + "/%s.mp4" % s["id"]))]
    for s in todo:   # explicitly redone shots get a fresh keyframe too
        if s["id"] in only and os.path.exists(d + "/%s.jpg" % s["id"]):
            os.remove(d + "/%s.jpg" % s["id"])
    if kf_only:
        if not spec.get("ref"):
            print("not an image-to-video episode"); return
        need = [s for s in sh if (s["id"] in only) or not os.path.exists(d + "/%s.jpg" % s["id"])]
        if only:
            need = [s for s in need if s["id"] in only]
        print("keyframes to make:", len(need))
        if need and not KEY:
            sys.exit("FAL_KEY secret is missing")
        def one(s):
            for attempt in range(3):
                try:
                    keyframe(spec, s, ep, d + "/%s.jpg" % s["id"]); return "ok"
                except Exception as ex:
                    err = str(ex)[:200]; time.sleep(5)
            return "HATA " + err
        with cf.ThreadPoolExecutor(6) as ex:
            for s, r in zip(need, ex.map(one, need)):
                print(s["id"], "keyframe", r, flush=True)
        return
    print("clips to generate:", len(todo))
    if todo and not KEY:
        sys.exit("FAL_KEY secret is missing")
    rp = d + "/report.json"
    rep = json.load(open(rp)) if os.path.exists(rp) else {}
    with cf.ThreadPoolExecutor(6) as ex:
        futs = {ex.submit(gen, spec, s, d + "/%s.mp4" % s["id"], ep): s["id"] for s in todo}
        for f in cf.as_completed(futs):
            rep[futs[f]] = f.result(); print(futs[f], rep[futs[f]], flush=True)
    json.dump(rep, open(rp, "w"), indent=1)
    bad = [s["id"] for s in todo if rep.get(s["id"], "").startswith("HATA")]
    if len(bad) == len(todo) and todo:
        sys.exit("all clips failed: " + rep[bad[0]])


if __name__ == "__main__":
    main()
