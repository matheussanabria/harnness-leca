---
domain: backend
module: video
feature: video-scenes
summary: Video from scratch (EP-30.01 to 30.08): contract, style, blocks, compiler, store, agent tools, ADR-023.
paths: [ui/server/services/video-scenes-timing.service.js, ui/server/services/video-words-align.service.js, ui/server/services/video-voice.service.js, ui/server/services/video-audio-onset.service.js, tests/video-scenes-timing.test.js, tools/video-spike/audio-fx.js, docs/features/video-do-zero/audio-spike, docs/harness-evolution/03-decisions/ADR-024-audio-for-generated-video.md, tests/video-scenes-first-video.test.js, tests/helpers/first-video.js, docs/features/video-do-zero/primeiro-video, ui/server/services/video-script.service.js, ui/server/services/video-scenes-tools.service.js, ui/server/services/video-scenes-context.service.js, tests/video-scenes-tools.test.js, ui/server/services/video-scenes-schema.service.js, ui/server/services/video-style-profiles.service.js, ui/server/services/video-style-presets, ui/server/services/video-blocks, ui/server/services/video-scenes-compile.service.js, ui/server/services/video-scenes-store.service.js, tests/video-scenes-compile.test.js, tests/video-scenes-store.test.js, tests/video-scenes-player.test.js, tests/helpers/video-scenes-sample.js, tests/video-blocks.test.js, tests/video-blocks-layout.test.js, tests/video-scenes-schema.test.js, tests/video-style-profiles.test.js, docs/harness-evolution/03-decisions/ADR-023-video-from-scenes.md, docs/features/video-do-zero]
keywords: [voice, sync, timing, words, audio, agent, tools, script, approval, video, compiler, store, player, blocks, animated, caption, typewriter, cta, style, profile, contrast, fonts, scenes, video-scenes, contract, validator, motion, ep-30, adr-023, blocks, style]
updated: 2026-12-02
---
# Video scenes contract

Decision: `docs/harness-evolution/03-decisions/ADR-023-video-from-scenes.md`. Epic: `docs/harness-evolution/02-epics/EP-30-criacao-de-videos-do-zero/README.md`.

| File | Responsibility |
|---|---|
| `ui/server/services/video-scenes-schema.service.js` | Pure `video-scenes@1` validator: header (format, fps, style), 1 to 40 scenes of 1000 to 10000 ms, total up to 60000 ms, closed list of block types, plain-text props, sfx cues, optional style-token check; errors as `{ path, code, message }`. |
| `tests/video-scenes-schema.test.js` | CP-01 to CP-05 of EP-30.01 plus limits, header, props, sfx and token cases. |
| `ui/server/services/video-style-profiles.service.js` | Style profile (EP-30.02): validates 3 background tokens (colour, text, accent as 6-digit hex), WCAG contrast (text 4.5, accent 3), open-licence font list, text scale and safe area; `tokensOf` feeds the scene validator; `fontsCssUrl` builds the font URL; `getProfile` and `listProfiles` read the presets. |
| `ui/server/services/video-style-presets/editorial.json` | The first preset: dark, cream and terracotta backgrounds; Fraunces, Inter, JetBrains Mono; type floor and Reels safe area (EP-30.15). |
| `tests/video-style-profiles.test.js` | CP-06 to CP-09 of EP-30.02 plus contrast, hex injection, tokens, scale and safe-area cases. |
| `ui/server/services/video-blocks/common.js` | Block helpers: HTML escape, context check, colours and fonts from the profile, slot wrapper (`data-role`) and `compose` (EP-30.15: see video-scenes-layout.md), track builder, `BlockError`. |
| `ui/server/services/video-blocks/index.js` | `renderBlock(block, ctx)` returns `{ html, tracks, boxes, minDuration, trackCount, fits }`; `BLOCK_TYPES` matches the scene validator. |
| `ui/server/services/video-blocks/{kinetic-caption,step-number,chip,prompt-typewriter,cta-comment}.js` | One pure block each (EP-30.03): word-by-word caption, numeral with label, skill chip, mono prompt typed by `width` steps with tags, comment-field call to action. |
| `tests/video-blocks.test.js` | CP-10 to CP-13: motion validator, determinism, word starts, escaping, typing steps, fits, bad input. |
| `tests/video-blocks-layout.test.js` | CP-14: worst-case text of every block inside the safe area in a real browser (skipped without Chrome or Edge). |
| `ui/server/services/video-scenes-compile.service.js` | Pure compiler (EP-30.04): validates scenes against the profile, renders each block, adds one step-end visibility track per scene, enforces the 200-track and 64 KB limits, validates the result with the motion validator. Returns `{ html, motion, stats, warnings }` or errors with paths. |
| `ui/server/services/video-scenes-store.service.js` | Stores a video as an Atelier prototype: `data/video-scenes.json` (source), `screens/video.html` and `video.motion.json` (compiled); `rev` check, history version through `savePrototypeFiles`, drops the placeholder home screen. |
| `tests/video-scenes-compile.test.js` | CP-15 to CP-17 plus visibility keys, error paths, warnings, formats and size. |
| `tests/video-scenes-store.test.js` | Store cases and CP-20: new video, edit and recompile, 409 on stale rev, 422 and no leftovers, id check. |
| `ui/server/services/video-script.service.js` | Script of a video (EP-30.05): propose, approve (bound to a hash of the lines), approveFromReply for a plain chat approval, approvalProblem checks ids and order. |
| `ui/server/services/video-scenes-tools.service.js` | Agent tools video_scenes_propose / write / patch plus the prompt rules; errors go back to the model with their paths. |
| `ui/server/services/video-scenes-context.service.js` | Short summary of script state and scenes for the agent prompt; empty for plain prototypes. |
| `tests/video-scenes-tools.test.js` | CP-21 to CP-25 plus approval binding, id order, patch rules and context. |
| `tests/video-scenes-first-video.test.js` | Marco 1 (CP-26 to CP-28): agent tools to a 35 s MP4 1080x1920 in real Chrome, duration, size and one frame per scene checked. Slow (about 2.5 min). |
| `tests/helpers/first-video.js` | The first video document and its script lines. |
| `docs/features/video-do-zero/primeiro-video/` | Evidence: MP4, one sample frame per scene, resultado.json, README. |
| `docs/harness-evolution/03-decisions/ADR-024-audio-for-generated-video.md` | Audio decision (EP-30.07): local voice aligned by transcription, synthesized effects, no music yet. |
| `tools/video-spike/audio-fx.js` | Spike: deterministic synthesized effects (click, pop, whoosh, typing, stamp) as WAV, peak -1 dB. |
| `ui/server/services/video-scenes-timing.service.js` | Word-by-word sync (EP-30.08): speaks each caption, transcribes, aligns, sets wordTimes and scene duration (speech + gap, never less than the blocks need); cache by hash; refuses over 60 s. |
| `ui/server/services/video-words-align.service.js` | Pure: matches recognised words to script words by order (edit distance); misheard words keep their slot, missing ones are interpolated. |
| `ui/server/services/video-voice.service.js` | Local voice behind an interface; Windows System.Speech (Microsoft Maria, pt-BR), 16 kHz mono; text via environment variable. |
| `ui/server/services/video-audio-onset.service.js` | Pure: measures where speech starts and ends in a PCM WAV; used to correct the first word and the speech end. |
| `tests/video-scenes-timing.test.js` | CP-30 to CP-33 plus alignment, onset and voice adapter; one test uses the real voice and transcription. |
| `docs/features/video-do-zero/audio-spike/` | Listening samples (voice, effects) and the word timing of the spike. |
| `tests/video-scenes-player.test.js` | CP-18 and CP-19 in a real browser with the motion runtime (skipped without Chrome or Edge). |
| `tests/helpers/video-scenes-sample.js` | Six-scene sample document shared by the EP-30 tests. |
| `docs/features/video-do-zero/` | Dossier of the feature: BDD scenarios and status. |
| `docs/features/video-do-zero/motion-2/` | Harness Motion 2.0 proposal (planning, pt-BR): audit, architecture, contracts, motion design, voice and audio, implementation plan, quality benchmark. |
