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

## GTA series (separate channel) — "GTA 5 vs GTA 6"
Owner asked (2026-11-24) for **2 videos per day** comparing GTA 5 and GTA 6: vehicles, places, events/features.
They go to a **separate, new YouTube channel** (not Scale Lab). The science series above continues unchanged.
- Episode ids: `episodes/g<NNN>-<slug>` with `"series": "gta"` in episode.json. Log + backlog: `topics_gta.md`.
- No game footage is available here, so visuals are code-made 3D infographics: real-world maps, generic vehicle
  shapes, charts, counters, cards ("IN GAME → REAL LIFE", "GTA 5 vs GTA 6"). Never draw Rockstar logos, the GTA
  wordmark, box art or characters; write "GTA 5"/"GTA 6" in our own fonts only. If the owner sends his own gameplay
  clips, use them instead.
- Brand: yellow "GTA 5 vs GTA 6" pill tag, GTA 5 = green (#3fe08a), GTA 6 = pink (#ff4fb8), Anton captions.
- Facts: verify with web search; say "Rockstar says"/"reportedly" for anything not officially confirmed.
  Bottom note on screen + description line: "Unofficial fan comparison — not affiliated with Rockstar Games."
- Script: 7–10 segments, 90–120 words, ≤ 55 s; hook ≤ 10 words; last segment = question + "Follow for part two"/CTA.
- SEO: title ≤ 60 chars starting with "GTA 5 vs GTA 6 …" (or "GTA 6 vs GTA 5 …"), max 1 emoji; description line 1 =
  search phrase + what the video shows, 4–6 "•" facts, comment question, the unofficial line, hashtags ending #shorts.
  Tags 14–20, ≤ 450 chars, category_id "20" (Gaming). No "Scale Lab" subscribe line.
- The workflow builds the episode changed by the push and never auto-uploads `g*` episodes to the Scale Lab channel.
- Suggested upload slots (owner uploads manually): **17:00 and 21:00 Istanbul**.

## AI-clip episodes (Wan 2.2 on fal.ai) — `episodes/a<NNN>-<slug>`
Owner approved (2026-11-28) paid fal.ai clips for full-3D "what if" stories with a character (first: a001 Last Person on Earth).
- Files: `spec.json` (segments with narration text + 1–2 shot prompts each, `hero`, `style`, `model`, `resolution`),
  `meta.json` (title/description/tags, same SEO rules), `timing.json` + `words.json` (narration timing), `audio.flac` (final mix).
- Narration: Kokoro `bm_george` (made offline, see lost-signal `ai/last_person/tts.py` + `mix.py`), word timings via Whisper.
- `.github/workflows/ai-video.yml` (push of `episodes/a*/spec.json`, or dispatch with `redo` shot ids): `ai/fal_clips.py` →
  `ai/compose.py` → Release `<id>` with MP4, cover.jpg and clips.zip (re-runs reuse clips.zip; only missing/redo shots are paid).
- Cost ≈ $0.10 per 720p clip (Turbo). Keep prompts free of brands/logos; same `hero` text in every shot for consistency.

## Family skits (separate channel, AI animated, no dialogue) — `episodes/k<NNN>-<slug>`
Owner asked (2026-11-30) for Instagram-style AI-animated family comedy skits for new TikTok/Instagram/YouTube accounts.
From k002 on the family is an original **Korean family** (Dad Jun, Mom Sora, teen daughter Hana, Grandma Halmeoni) — natural,
appealing features, never caricatured. Humor comes from situations: current everyday family problems (phones, prices,
homework, dieting, delivery apps, grandma's antics).
- `skit.json`: `cast_prompt`, `style`, `motion_style`, `shots` (scene → keyframe, motion → clip, sfx → MMAudio, caption, dur, zoom).
- `ai/skit.py` + `.github/workflows/skit.yml` (push of `episodes/k*/skit.json`, or dispatch with `redo` shot ids / `cast`):
  nano-banana cast sheet + keyframes → Wan 2.2 turbo clips → MMAudio SFX → 1080×1920 final with Anton captions.
  Release `<id>` + `previews` branch (keyframes, final.mp4, report) for review. ≈ $1 per 5-shot skit.
- Mark posts as AI-generated on every platform.
