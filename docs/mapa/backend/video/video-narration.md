---
domain: backend
module: video
feature: video-narration
summary: EP-30.16 (F2): video-script@2 with narration apart from screen text, pt-BR speech normalization, SSML voice, caption timing by span, timing@1 store.
paths: [ui/server/services/video-script-v2.service.js, ui/server/services/video-pt-numbers.service.js, ui/server/services/video-narration-normalize.service.js, ui/server/services/video-voice-ssml.service.js, ui/server/services/video-caption-span.service.js, ui/server/services/video-timing-store.service.js, ui/server/services/video-scenes-timing-v2.service.js, tests/video-script-v2.test.js, tests/video-narration-normalize.test.js, tests/video-voice-ssml.test.js, tests/video-timing-store.test.js, docs/features/video-do-zero/motion-2/motion-2-contracts.md]
keywords: [narration, script, video-script, intent, screen, span, normalize, numbers, pt-br, ssml, speakssml, timing, timing@1, caption, manual, voice, ep-30-16, f2]
updated: 2026-12-03
---
# Video narration (F2)

Contract: `docs/features/video-do-zero/motion-2/motion-2-contracts.md` sections 2 and 6. Story: `docs/harness-evolution/02-epics/EP-30-criacao-de-videos-do-zero/30.16-f2-narracao-separada-da-legenda.md`.
Existing files this story also changes: `video-script.service.js` (propose and approval for @2, `readScriptV2`), `video-scenes-tools.service.js` (propose accepts @2, agent rules and review checklist), `video-scenes-timing.service.js` (`captionOf(scene, line)`, `deps.script`), `video-voice.service.js` (`ssml` option), `video-scenes-context.service.js`.

| Path | What it does |
|---|---|
| `ui/server/services/video-script-v2.service.js` | video-script@2 validator (errors with field path), hash of [id, intent, narration, screen] (direction excluded), `toV2` reader that upgrades @1 in memory. |
| `ui/server/services/video-pt-numbers.service.js` | pt-BR cardinals (to 999 999 999, gender) and ordinals written out. |
| `ui/server/services/video-narration-normalize.service.js` | Narration to spoken form: numbers, percent, currency, times, units, abbreviations, acronyms, prosody marks; `remapSpan` follows words; `pronounceForSpeech` (spoken only). |
| `ui/server/services/video-voice-ssml.service.js` | SSML builder: one sentence element each, a break between sentences. Used by `createVoice({ ssml: true })`. |
| `ui/server/services/video-caption-span.service.js` | Caption window and word starts from the narration words of a span. |
| `ui/server/services/video-timing-store.service.js` | timing@1 per scene next to the voice cache; wave length, pauses, manual words kept on recompute. |
| `ui/server/services/video-scenes-timing-v2.service.js` | The @2 side of the sync: voice reads the approved narration, caption timed by span, timing persisted. |
| `tests/video-script-v2.test.js` | Validator, hash (CP-03), @1 reader (CP-04), approval binding, agent instruction. |
| `tests/video-narration-normalize.test.js` | Concrete pt-BR normalization cases. |
| `tests/video-voice-ssml.test.js` | SSML builder, voice call, real SpeakSsml check (skips without Windows SAPI). |
| `tests/video-timing-store.test.js` | Narration read by the sync, caption by span (CP-02, fake engine), timing@1 and manual words (CP-05). |
