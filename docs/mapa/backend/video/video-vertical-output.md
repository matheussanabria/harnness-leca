---
domain: backend
module: video
feature: video-vertical-output
summary: Parts of a vertical output: split by platform limit, frame position keys, small facecam window (35.07, 37.05, 37.06).
paths: [ui/server/services/video-platform-split.service.js, ui/server/services/video-crop-keys.service.js, ui/server/services/video-facecam.service.js, tests/video-platform-split.test.js, tests/video-crop-keys.test.js, tests/video-layout.test.js, docs/features/video-quebra-plataforma/**]
keywords: [vertical, plataforma, partes, enquadramento, pontos, cropKeys, facecam, layout, fit, EP-35, EP-37]
updated: 2026-12-07
---
# Video vertical output

Wired into `video-clips.service.js` (contract), `video-batch.service.js` (`planBatch`, `clipRequest`), `video-render-request.service.js`, `video-schema.service.js` and `video-compose-plan.service.js` (`buildFilter`).

| File | Responsibility |
|---|---|
| `ui/server/services/video-platform-split.service.js` | EP-35.07: splits a clip past the limit of a vertical destination into the fewest parts (max 6), at sentence ends; `POST .../clips/plan` shows them. |
| `ui/server/services/video-crop-keys.service.js` | EP-37.05: frame position keys `cropKeys` (validation, ffmpeg expression, curve, keys per part). |
| `ui/server/services/video-facecam.service.js` | EP-37.06: small facecam window (validation, ffmpeg crop, scale, mask for shape and border, corner). Used by `buildFilter`; `layout` `fit` becomes `fit: "contain"`. |
| `tests/video-layout.test.js` | EP-37.06: CP-01 to CP-07 and CP-09. |
| `tests/video-crop-keys.test.js` | EP-37.05: CP-01 to CP-07. |
| `tests/video-platform-split.test.js` | EP-35.07: CP-01 to CP-08. |
