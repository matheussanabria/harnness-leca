---
domain: backend
module: video
feature: video-scenes-v2
summary: Motion 2.0 F3a (EP-30.17): video-scenes@2 validator, adapter from @1, compiler, v2 blocks, benchmark demo.
paths: [ui/server/services/video-scenes-duration.service.js, ui/server/services/video-scenes-schema-v2.service.js, ui/server/services/video-scenes-upgrade.service.js, ui/server/services/video-scenes-compile-v2.service.js, ui/server/services/video-scenes-scene-v2.service.js, ui/server/services/video-blocks/v2-common.js, ui/server/services/video-blocks/headline.js, ui/server/services/video-blocks/key-phrase.js, ui/server/services/video-blocks/label-line.js, ui/server/services/video-blocks/timer-ring.js, ui/server/services/video-blocks/counter.js, ui/server/services/video-blocks/bar.js, ui/server/services/video-blocks/scene-cards.js, ui/server/services/video-blocks/pill.js, ui/server/services/video-blocks/prompt-card.js, ui/server/services/video-blocks/toggle-card.js, ui/server/services/video-blocks/comment-field.js, tests/video-scenes-v2.test.js, tests/video-scenes-upgrade.test.js, tests/helpers/benchmark-v2.js, tools/video-spike/f3a-render.js, docs/features/video-do-zero/motion-2/f3a]
keywords: [video-scenes@2, scenes, intent, layout, slot, role, script_hash, upgrade, adapter, legacy, compiler, blocks, counter, prompt-card, toggle-card, comment-field, benchmark, ep-30, motion-2, f3, f3a]
updated: 2026-12-03
---
# video-scenes@2 (EP-30.17, F3a)

Contract: `docs/features/video-do-zero/motion-2/motion-2-contracts.md` section 3. Recipes and templates: `video-recipes.md`.

| File | Responsibility |
|---|---|
| `ui/server/services/video-scenes-schema-v2.service.js` | Pure validator: script_hash, intent, layout, role, slot, screen, motion, transition_in, sfx anchors; legacy scenes go through the @1 rules. |
| `ui/server/services/video-scenes-duration.service.js` | `durationOf`: `dur`, or the reading time of the approved narration; shared by the validator (60 s total, sfx range) and the compiler. |
| `ui/server/services/video-scenes-upgrade.service.js` | `upgradeScenes` @1 to @2 in memory, recipe `legacy`; never rewrites the file. |
| `ui/server/services/video-scenes-compile-v2.service.js` | Document compiler: scene roots, transitions, legacy scenes byte for byte, track budget naming the scene. |
| `ui/server/services/video-scenes-scene-v2.service.js` | One scene: texts, recipes, layout, schedule, beats, emphasis, art, camera; returns when its blocks enter (`entries`, the sound-cue anchors). The compiler stats also carry `durs`. |
| `ui/server/services/video-blocks/v2-common.js` | Contract of a v2 block; faces, icon allowlist, labels, card tone, pointer. |
| `ui/server/services/video-blocks/headline.js` | Lead sentence: windows per line or spans per word by entry recipe. |
| `ui/server/services/video-blocks/key-phrase.js` | Large display italic phrase, drawn underline, accent highlight. |
| `ui/server/services/video-blocks/label-line.js` | One line of text or short label, icon, strike. |
| `ui/server/services/video-blocks/timer-ring.js` | Number inside a sweeping ring. |
| `ui/server/services/video-blocks/counter.js` | Rolling strip of values; emits the `count` moment and a camera punch. |
| `ui/server/services/video-blocks/bar.js` | Progress bar, alone or on the counter stair. |
| `ui/server/services/video-blocks/scene-cards.js` | Numbered cards that fill one by one. |
| `ui/server/services/video-blocks/pill.js` | Rounded chip with icon. |
| `ui/server/services/video-blocks/prompt-card.js` | Typed prompt, pointer, send button. |
| `ui/server/services/video-blocks/toggle-card.js` | Approval card: pointer, switch, stamp. |
| `ui/server/services/video-blocks/comment-field.js` | Comment field with typed keyword and glow. |
| `tests/video-scenes-v2.test.js` | CP-02 and structure of CP-03, determinism, budget. |
| `tests/video-scenes-upgrade.test.js` | CP-01: byte-identical motion@1 for the first video; store keeps @1 on disk. |
| `tests/helpers/benchmark-v2.js` | The 20 s benchmark: video-script@2 lines and video-scenes@2 document. |
| `tools/video-spike/f3a-render.js` | Demo through the agent tools, store and export: PNGs, MP4, metrics. |
| `docs/features/video-do-zero/motion-2/f3a/` | Demo output (PNGs, MP4, JSON) and README (metrics, gaps against the prototype, lint warnings). |
