---
domain: backend
module: video
feature: video-render
summary: Final video composition with ffmpeg: frame-exact cuts, caption overlay, framing and sound (EP-27.07).
paths: [ui/server/services/video-render.service.js, ui/server/services/video-compose-plan.service.js, ui/server/services/video-timeline.service.js, tools/video-render.js, tests/video-render.test.js, docs/features/video-composicao/**]
keywords: [video, render, composition, ffmpeg, overlay, music, loudnorm, EP-27]
updated: 2026-11-28
---
# Video render

Rules: `docs/harness-evolution/03-decisions/ADR-021-recorded-video-editing.md` (27.07 notes).

| File | Responsibility |
|---|---|
| `ui/server/services/video-timeline.service.js` | Pure: cuts on the output frame grid and word remapping. |
| `ui/server/services/video-compose-plan.service.js` | Pure: ffmpeg filter script, argument vector, caption list and blank PNG. |
| `ui/server/services/video-render.service.js` | Probe, validation, caption layer, ffmpeg with progress, timeout and cancel, atomic `saida/final.mp4`. |
| `tools/video-render.js` | CLI: `node tools/video-render.js <project> <video-id> --source <path> --style <style> [--auto-cuts]`. |
| `tests/video-render.test.js` | CP-01 to CP-10; the real renders need ffmpeg. |
| `docs/features/video-composicao/` | Dossier: BDD and `_status.md`. |
