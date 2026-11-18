#!/usr/bin/env python3
"""Build one episode: TTS -> timeline -> 3D render -> music -> final MP4.

Usage: python3 make.py episodes/<id> [--stills 1,5,9] [--skip-tts]
"""
import asyncio, json, os, ssl, subprocess, sys, shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent
VOICES = ["en-US-AndrewMultilingualNeural", "en-US-AndrewNeural", "en-US-BrianMultilingualNeural", "en-US-GuyNeural"]
SR = 48000


def sh(*a, **kw):
    print("+", " ".join(map(str, a))[:200], flush=True)
    return subprocess.run(list(map(str, a)), check=True, **kw)


def probe_dur(p):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)], capture_output=True, text=True, check=True)
    return float(out.stdout.strip())


async def tts_one(text, voice, rate, out_mp3):
    import edge_tts, edge_tts.communicate as c
    ca = os.environ.get("SSL_CERT_FILE") or ("/root/.ccr/ca-bundle.crt" if os.path.exists("/root/.ccr/ca-bundle.crt") else None)
    if ca:
        c._SSL_CTX = ssl.create_default_context(cafile=ca)
    com = edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary")
    words = []
    with open(out_mp3, "wb") as f:
        async for ch in com.stream():
            if ch["type"] == "audio":
                f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                s = ch["offset"] / 1e7
                words.append({"text": ch["text"], "start": s, "end": s + ch["duration"] / 1e7})
    return words


def tts(text, voice, rate, out_mp3):
    order = [voice] + [v for v in VOICES if v != voice]
    last = None
    for v in order:
        for attempt in range(3):
            try:
                words = asyncio.run(tts_one(text, v, rate, out_mp3))
                if words and out_mp3.stat().st_size > 1000:
                    return words, v
            except Exception as e:  # network hiccups / no audio
                last = e
                print(f"  tts retry {v} #{attempt+1}: {type(e).__name__}", flush=True)
    raise RuntimeError(f"TTS failed: {last}")


def attach_punct(words, text):
    """edge-tts word boundaries drop punctuation; re-attach it from the source text for caption chunking."""
    pos = 0
    for w in words:
        i = text.find(w["text"], pos)
        if i < 0:
            continue
        j = i + len(w["text"])
        while j < len(text) and text[j] in ".,!?;:":
            j += 1
        w["text"] = text[i:j]
        pos = j
    return words


def build_audio_and_timeline(epdir, ep):
    b = epdir / "build"
    b.mkdir(exist_ok=True)
    voice = ep.get("voice", VOICES[0])
    rate = ep.get("rate", "+8%")
    lead = float(ep.get("lead_in", 0.35))
    gap_default = float(ep.get("gap", 0.28))
    t = lead
    segs, all_words, parts = [], [], []
    sil = b / "sil.wav"
    for i, s in enumerate(ep["segments"]):
        mp3 = b / f"seg{i:02d}.mp3"
        wav = b / f"seg{i:02d}.wav"
        words, used = tts(s["text"], voice, rate, mp3)
        voice = used
        words = attach_punct(words, s["text"])
        sh("ffmpeg", "-y", "-loglevel", "error", "-i", mp3, "-ar", SR, "-ac", 1, wav)
        d = probe_dur(wav)
        segs.append({"i": i, "text": s["text"], "start": round(t, 3), "end": round(t + d, 3)})
        for w in words:
            all_words.append({"text": w["text"], "start": round(t + w["start"], 3), "end": round(t + w["end"], 3)})
        parts.append((wav, d))
        t += d + float(s.get("pause", gap_default))
    tail = float(ep.get("tail", 1.2))
    duration = round(t - float(ep["segments"][-1].get("pause", gap_default)) + tail, 3)
    # narration track: place each wav at its start time
    inputs, filt = [], []
    for k, (wav, d) in enumerate(parts):
        inputs += ["-i", wav]
        ms = int(segs[k]["start"] * 1000)
        filt.append(f"[{k}:a]adelay={ms}|{ms}[a{k}]")
    mix = "".join(f"[a{k}]" for k in range(len(parts)))
    filt.append(f"{mix}amix=inputs={len(parts)}:normalize=0,apad=whole_dur={duration}[out]")
    sh("ffmpeg", "-y", "-loglevel", "error", *inputs, "-filter_complex", ";".join(filt), "-map", "[out]", "-t", duration, "-ar", SR, b / "narration.wav")
    tl = {"duration": duration, "segments": segs, "words": all_words, "voice": voice}
    (b / "timeline.json").write_text(json.dumps(tl, indent=1))
    print(f"timeline: {duration:.1f}s, {len(segs)} segments, voice={voice}")
    return tl


MOODS = {
    # root frequencies of a slow minor/ambient chord progression
    "space": [(110.0, 130.81, 164.81), (98.0, 123.47, 146.83), (87.31, 110.0, 130.81), (98.0, 116.54, 146.83)],
    "tense": [(110.0, 130.81, 155.56), (103.83, 123.47, 155.56), (98.0, 116.54, 146.83), (103.83, 130.81, 155.56)],
    "wonder": [(130.81, 164.81, 196.0), (110.0, 138.59, 164.81), (116.54, 146.83, 174.61), (98.0, 123.47, 146.83)],
}


def make_music(epdir, duration, mood="space"):
    """Royalty-free ambient pad synthesized with numpy (no copyright risk)."""
    import numpy as np, wave
    b = epdir / "build"
    chords = MOODS.get(mood, MOODS["space"])
    bar = 4.0
    n = int(duration * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for ci, ch in enumerate(chords):
        period = bar * len(chords)
        ph = np.mod(t - ci * bar + bar * 0.5, period)  # overlap neighbouring chords
        env = np.where(ph < bar * 2, np.sin(np.pi * np.clip(ph / (bar * 2), 0, 1)) ** 2, 0.0)
        for f in ch:
            for det in (-0.6, 0.6):
                out += env * (np.sin(2 * np.pi * (f + det) * t) + 0.3 * np.sin(2 * np.pi * 2 * (f + det) * t) + 0.12 * np.sin(2 * np.pi * 3 * (f + det) * t))
    out += 0.8 * np.sin(2 * np.pi * 55 * t) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.125 * t))
    # soft shimmer: slow high bell every bar
    rng = np.random.default_rng(len(mood))
    for k in range(int(duration / bar) + 1):
        f = rng.choice([523.25, 587.33, 659.25, 783.99, 880.0])
        st = k * bar + 0.25
        m = t >= st
        out[m] += 0.35 * np.sin(2 * np.pi * f * (t[m] - st)) * np.exp(-(t[m] - st) * 1.6)
    # cheap reverb: feedback-free multi-tap delays
    rev = out.copy()
    for d, g in ((0.113, 0.45), (0.197, 0.35), (0.311, 0.28), (0.457, 0.2), (0.613, 0.14)):
        k = int(d * SR); rev[k:] += g * out[:-k]
    out = rev
    # fades + normalize
    fi, fo = int(1.5 * SR), int(1.8 * SR)
    out[:fi] *= np.linspace(0, 1, fi); out[-fo:] *= np.linspace(1, 0, fo)
    out = out / (np.max(np.abs(out)) + 1e-9) * 0.7
    st = np.stack([out, np.roll(out, int(0.012 * SR))], axis=1)
    pcm = (st * 32767).astype(np.int16)
    with wave.open(str(b / "music.wav"), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())


def mux(epdir, ep):
    b = epdir / "build"
    out = epdir / "build" / "final.mp4"
    mvol = float(ep.get("music_volume", 0.16))
    sh("ffmpeg", "-y", "-loglevel", "error", "-i", b / "video_noaudio.mp4", "-i", b / "narration.wav", "-i", b / "music.wav",
       "-filter_complex",
       f"[1:a]aformat=channel_layouts=stereo,highpass=f=70,acompressor=threshold=-18dB:ratio=3:attack=5:release=120,asplit=2[v][vk];"
       f"[2:a]volume={mvol}[m];[m][vk]sidechaincompress=threshold=0.05:ratio=6:attack=20:release=400[md];"
       f"[v][md]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[a]",
       "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", SR, "-shortest", "-movflags", "+faststart", out)
    print("final:", out, f"{probe_dur(out):.1f}s")
    return out


def main():
    epdir = (ROOT / sys.argv[1]).resolve()
    ep = json.loads((epdir / "episode.json").read_text())
    args = sys.argv[2:]
    if "--skip-tts" in args and (epdir / "build" / "timeline.json").exists():
        tl = json.loads((epdir / "build" / "timeline.json").read_text())
    else:
        tl = build_audio_and_timeline(epdir, ep)
    rel = str(epdir.relative_to(ROOT))
    if "--stills" in args:
        st = args[args.index("--stills") + 1]
        sh("node", ROOT / "engine" / "render.mjs", rel, "--stills", st)
        return
    if tl["duration"] > 59.5:
        print(f"WARNING: duration {tl['duration']}s exceeds 59.5s")
    if "--skip-render" not in args:
        sh("node", ROOT / "engine" / "render.mjs", rel, "--fps", ep.get("fps", 30))
    make_music(epdir, tl["duration"], ep.get("music", "space"))
    mux(epdir, ep)


if __name__ == "__main__":
    main()
