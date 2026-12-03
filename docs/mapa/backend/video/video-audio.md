---
domain: backend
module: video
feature: video-audio
summary: Sound of a generated video (EP-30.09, music EP-30.18): effects, music bed, mix plan, offline mix, loudness, PCM.
paths: [ui/server/services/video-sfx.service.js, ui/server/services/video-audio-*.service.js, tests/video-audio-cues.test.js, ui/server/services/video-loudness.service.js, tests/video-sfx.test.js, tests/video-audio-mix.test.js, ui/server/services/video-music*.service.js, tests/video-music.test.js, tests/helpers/music-fixture.js]
keywords: [music, licence, audio, sfx, mix, loudness, lufs, true peak, voice, effects, aac, opus, ducking]
updated: 2026-12-03
---
# Video audio (voice and effects in the exported MP4)

Story: `docs/harness-evolution/02-epics/EP-30-criacao-de-videos-do-zero/30.09-exportar-motion-com-audio.md`. The export side (codec, encoder page, check) is in `docs/mapa/backend/motion/motion-export.md`. The mix runs in Node so it is deterministic and testable without Chrome; the page only encodes PCM.

| File | Responsibility |
|---|---|
| `ui/server/services/video-sfx.service.js` | Five synthesised effects (click, pop, whoosh, typing, stamp), seeded noise, each peaking at -1 dB; samples or WAV. |
| `ui/server/services/video-audio-mix-plan.service.js` | `audio-mix@1` plan from the scenes: scene start offsets, voice at scene start, `sfx[].t` relative to the scene, gains, ordered clips; `voiceFromStore` finds each scene's WAV through `timing@1`. |
| `ui/server/services/video-audio-cues.service.js` | One sound cue as the plan needs it: @1 `{t,cue}` and @2 `{at,name}`; ms, `focal-in`, `secondary-in:<n>`; unplaceable cues are reported. |
| `ui/server/services/video-audio-mix.service.js` | Renders the plan: resample, edge fades, gain, sum; scales to the target LUFS, true-peak limiter, pads or cuts to the video length. |
| `ui/server/services/video-audio-pcm.service.js` | Pure helpers: WAV reader (mono mix-down), cubic resampler, fades, look-ahead limiter. |
| `ui/server/services/video-loudness.service.js` | Integrated loudness (BS.1770-4 K-weighting, gating) and 4x true peak for mono 48 kHz. |
| `tests/video-audio-cues.test.js` | Both cue shapes, anchors, unplaceable cues, plan with @2 cues, compiler entries. |
| `tests/video-sfx.test.js` | RF2: effect names, determinism, -1 dB peak, WAV form. |
| `tests/video-audio-mix.test.js` | Loudness reference values, limiter, plan, CP-02 (effect onset within 40 ms), CP-05 (-16 LUFS, <= -1 dB), RF5 (exact length), voice lookup. |
| `ui/server/services/video-music.service.js` | Music file gate (EP-30.18): licence `own`/`cc0`/`generated` required, plain relative WAV name inside the music folder (HARNESS_MUSIC_DIR), symlink and size checks, no absolute path in errors. |
| `ui/server/services/video-music-track.service.js` | Music bed: loop to video length, level relative to the voice, ducking from the timing@1 speech windows (attack/release in dB), fade in and 1 s final fade. |
| `tests/video-music.test.js` | CP-37 licence, CP-38 ducking, CP-40 no path leak, confinement, loop and fades, -16 LUFS with music, mix unchanged without music. |
| `tests/helpers/music-fixture.js` | Generated tonal WAV used as the test music; nothing is downloaded. |
