---
domain: backend
module: video
feature: video-scenes-layout
summary: Motion 2.0 F1 (EP-30.15): type floors, Reels safe area, block hold and exit, structural lint, ADR-018 amendment.
paths: [ui/server/services/video-style-layout.service.js, ui/server/services/video-lint-structure.service.js, ui/server/services/video-blocks/layout.js, ui/server/services/video-blocks/presence.js, tests/video-lint-structure.test.js, tests/video-blocks-motion.test.js, docs/harness-evolution/03-decisions/ADR-018-motion-timeline-format.md]
keywords: [floor, safe area, reels, lint, structure, hold, exit, presence, overshoot, layout, slot, boxes, ep-30, motion-2, f1, adr-018, linear, steps]
updated: 2026-12-03
---
# Video scenes: legibility, safe area and presence (EP-30.15)

Story: `docs/harness-evolution/02-epics/EP-30-criacao-de-videos-do-zero/30.15-f1-piso-tipografico-zonas-seguras-e-permanencia.md`. Files of the blocks and the compiler are in `video-scenes.md`.

| File | Responsibility |
|---|---|
| `ui/server/services/video-style-layout.service.js` | Profile layout tokens: `type.floorPx` (default 44/56/64) and `safeArea` (legacy fractions or px form 220/480/64) validators, `floorOf`, `safeBox`. |
| `ui/server/services/video-blocks/layout.js` | Slots as bands of the safe box, `px` scale by the short side, `fontPx` (never below the floor), estimated text boxes (`textBox`, `place`). |
| `ui/server/services/video-blocks/presence.js` | One track on the slot wrapper: hold (scale 1.5 to 3%, a few px of drift) and a 160 ms exit; no exit before a cut or in the last scene. |
| `ui/server/services/video-lint-structure.service.js` | Pure lint L1 to L7 over the estimated boxes (focal, floor, safe area, overlap, density, repetition, reading time); run by the compiler. |
| `tests/video-lint-structure.test.js` | Each rule, first video clean, compiler error path, determinism. |
| `tests/video-blocks-motion.test.js` | Presence track, roles, overshoot pops, floors in the html, hold coverage in the first video. |
| `docs/harness-evolution/03-decisions/ADR-018-motion-timeline-format.md` | Motion timeline decision; Amendment 1 (2026-12-03) adds `linear()` and `steps()` easings and four properties. |
