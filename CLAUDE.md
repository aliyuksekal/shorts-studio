# Shorts Studio — daily production guide

Automated English YouTube Shorts channel: **3D-animated science "what if" / scale videos**, one per day, ≤ 59 s.
Owner talks Turkish (reply to him in Turkish); all video content is English.

## Pipeline
- `episodes/<NNN>-<slug>/episode.json` — title, description, tags, voice, music mood, narration `segments`.
- `episodes/<NNN>-<slug>/scene.js` — Three.js scene module (`export default async function(ctx) → { update(t) }`).
  `ctx` gives `THREE, kit, renderer, timeline (segments with start/end, words), overlay, fader, segAt(t)`.
  Helpers in `engine/kit.js`: easing/prog/window01, procedural earth/rocky/cloud textures, starfield, atmosphere,
  glowSprite, textSprite, hud(), fmt(). Captions are drawn automatically from TTS word timings.
- `python3 make.py episodes/<id>` → edge-tts narration → render (headless Chrome, ~0.3 s/frame) → synthesized
  royalty-free music → `build/final.mp4` (1080×1920, −14 LUFS).
  Fast check: `python3 make.py episodes/<id> --stills 1,8,15` renders stills only (build/still_*.jpg).
- Push to `main` → GitHub Actions (`.github/workflows/build.yml`) renders the newest unpublished episode,
  creates a GitHub Release with the MP4 (owner downloads it on his phone), and uploads to YouTube when
  `YT_*` secrets exist (until the API audit passes, the owner uploads manually from the Release).

## Daily task (what the scheduled run does)
1. Read `topics.md` (history + rotation). Pick the next format in rotation:
   **A. Scale/size/depth/speed comparison · B. "What if…" physics scenario · C. News hook** (a real, current
   science/space/nature story from the last few days, found with web search, explained in 3D).
2. Research the facts with web search; every number in the script must be checked. Prefer conservative wording.
3. Write the script: 7–10 short segments, 95–125 words total, ≤ 55 s spoken.
   Segment 1 = hook question/claim in ≤ 12 words. Last segment = payoff + "Follow for more…" CTA.
4. Write a NEW `scene.js` — do not copy the previous episode's scenes verbatim. Vary camera moves, colors,
   environments, HUD. Visuals must match each sentence. Avoid characters/people (code-made characters look bad);
   use planets, objects, landscapes, cities, particles, charts, labels.
5. Render stills for every segment, look at them, fix framing (keep top 140 px for the tag, captions sit at y≈1180,
   nothing important hidden behind captions), then render the full video and check duration ≤ 59 s.
6. Commit only source files (never `build/`), append the episode to `topics.md`, push to `main`.
7. Tell the owner (Turkish, short): topic, why it should do well, and that the video will appear under Releases
   in ~15 min. Remind him to schedule it for **18:30 Istanbul time** (his fixed daily slot) and give the cover frame
   time (second) to pick.

## Rules
- No copyrighted music/characters/logos. Music is synthesized in make.py.
- No medical/financial advice, no fear-mongering or misleading claims; label illustrations "not to scale" when needed.
- SEO metadata (every episode):
  - Title ≤ 60 chars, main search phrase first ("What If the Moon Was 2x Closer to Earth?"), curiosity-driven, honest. Max 1 emoji, at the end.
  - Description: line 1 repeats the search phrase as a question + what the video shows; then 4–6 "•" bullet facts with the
    real numbers; then a comment question + "Subscribe to Scale Lab for daily 3D science: how big, how deep, what if.";
    last line 4–5 hashtags, always ending with #shorts.
  - Tags: 15–20, ≤ 450 chars total, from specific long-tail phrases to broad ones (topic phrases, "what if", "space facts",
    "science shorts", "3d animation", "scale lab", "shorts").
- Keep the visual brand: yellow "WHAT IF…"/"SCALE" pill tag on top, Anton captions with yellow active word.
