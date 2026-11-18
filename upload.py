#!/usr/bin/env python3
"""Upload an episode's final.mp4 to YouTube via the Data API (resumable upload).

Needs env: YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN
Optional : YT_PRIVACY (public|unlisted|private, default public)
Usage    : python3 upload.py episodes/<id>
Writes   : episodes/<id>/published.json
"""
import json, os, sys
from pathlib import Path
import requests

ROOT = Path(__file__).resolve().parent


def access_token():
    r = requests.post("https://oauth2.googleapis.com/token", data={
        "client_id": os.environ["YT_CLIENT_ID"],
        "client_secret": os.environ["YT_CLIENT_SECRET"],
        "refresh_token": os.environ["YT_REFRESH_TOKEN"],
        "grant_type": "refresh_token",
    }, timeout=30)
    r.raise_for_status()
    return r.json()["access_token"]


def main():
    epdir = (ROOT / sys.argv[1]).resolve()
    ep = json.loads((epdir / "episode.json").read_text())
    video = epdir / "build" / "final.mp4"
    tok = access_token()
    title = ep["title"][:100]
    desc = ep.get("description", "")
    if "#shorts" not in desc.lower():
        desc += "\n\n#shorts"
    body = {
        "snippet": {"title": title, "description": desc[:4900], "tags": ep.get("tags", [])[:30],
                    "categoryId": str(ep.get("category_id", "28")), "defaultLanguage": "en", "defaultAudioLanguage": "en"},
        "status": {"privacyStatus": os.environ.get("YT_PRIVACY", "public"), "selfDeclaredMadeForKids": False,
                   "containsSyntheticMedia": False},
    }
    size = video.stat().st_size
    init = requests.post(
        "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
        headers={"Authorization": f"Bearer {tok}", "Content-Type": "application/json; charset=UTF-8",
                 "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": str(size)},
        data=json.dumps(body), timeout=60)
    init.raise_for_status()
    url = init.headers["Location"]
    with open(video, "rb") as f:
        r = requests.put(url, headers={"Authorization": f"Bearer {tok}", "Content-Type": "video/mp4"}, data=f, timeout=600)
    r.raise_for_status()
    res = r.json()
    vid = res["id"]
    out = {"video_id": vid, "url": f"https://youtube.com/shorts/{vid}", "privacy": res.get("status", {}).get("privacyStatus")}
    (epdir / "published.json").write_text(json.dumps(out, indent=1))
    print("uploaded:", out)


if __name__ == "__main__":
    main()
