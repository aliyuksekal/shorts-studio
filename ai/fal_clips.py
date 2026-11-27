"""Generate the episode's video clips with Wan 2.2 on fal.ai (pay per clip).

usage: python3 ai/fal_clips.py episodes/a001-last-person [shot_id ...]
Writes <ep>/build/clips/<shot>.mp4 and <ep>/build/clips/report.json. Existing clips are kept (only missing
or explicitly named shots are generated), so a re-run only pays for what is new.
"""
import os, sys, json, time, concurrent.futures as cf
import requests

KEY = os.environ.get("FAL_KEY", "").strip()
QUEUE = "https://queue.fal.run/"


def shots(ep):
    spec = json.load(open(ep + "/spec.json"))
    out = []
    for si, s in enumerate(spec["segments"]):
        for k, p in enumerate(s["shots"]):
            out.append({"id": "s%02d_%d" % (si, k), "seg": si,
                        "prompt": p.replace("{hero}", spec["hero"]) + ". " + spec["style"]})
    return spec, out


def gen(spec, shot, dest):
    h = {"Authorization": "Key " + KEY, "Content-Type": "application/json"}
    body = {"prompt": shot["prompt"], "resolution": spec.get("resolution", "720p"), "aspect_ratio": "9:16",
            "seed": 4242 + sum(map(ord, shot["id"])), "enable_prompt_expansion": False,
            "video_quality": "high"}
    for attempt in range(3):
        try:
            r = requests.post(QUEUE + spec["model"], headers=h, json=body, timeout=60)
            r.raise_for_status(); j = r.json()
            status_url, resp_url = j["status_url"], j["response_url"]
            t0 = time.time()
            while time.time() - t0 < 900:
                st = requests.get(status_url, headers=h, timeout=30).json().get("status")
                if st == "COMPLETED":
                    break
                if st in ("FAILED", "ERROR", "CANCELLED"):
                    raise RuntimeError("fal status " + str(st))
                time.sleep(4)
            res = requests.get(resp_url, headers=h, timeout=60)
            res.raise_for_status()
            url = res.json()["video"]["url"]
            v = requests.get(url, timeout=300); v.raise_for_status()
            open(dest, "wb").write(v.content)
            return "ok %.0fs" % (time.time() - t0)
        except Exception as ex:
            err = "%s: %s" % (type(ex).__name__, str(ex)[:300])
            if "401" in err or "403" in err or "balance" in err.lower() or "locked" in err.lower():
                return "HATA " + err   # key/balance problem: retrying won't help
            time.sleep(10 * (attempt + 1))
    return "HATA " + err


def main():
    ep = sys.argv[1].rstrip("/"); only = set(sys.argv[2:])
    spec, sh = shots(ep)
    d = ep + "/build/clips"; os.makedirs(d, exist_ok=True)
    todo = [s for s in sh if (s["id"] in only) or (not only and not os.path.exists(d + "/%s.mp4" % s["id"]))]
    print("clips to generate:", len(todo))
    if todo and not KEY:
        sys.exit("FAL_KEY secret is missing")
    rp = d + "/report.json"
    rep = json.load(open(rp)) if os.path.exists(rp) else {}
    with cf.ThreadPoolExecutor(6) as ex:
        futs = {ex.submit(gen, spec, s, d + "/%s.mp4" % s["id"]): s["id"] for s in todo}
        for f in cf.as_completed(futs):
            rep[futs[f]] = f.result(); print(futs[f], rep[futs[f]], flush=True)
    json.dump(rep, open(rp, "w"), indent=1)
    bad = [s["id"] for s in todo if rep.get(s["id"], "").startswith("HATA")]
    if len(bad) == len(todo) and todo:
        sys.exit("all clips failed: " + rep[bad[0]])


if __name__ == "__main__":
    main()
