---
domain: backend
module: video
feature: video-check
summary: Automatic check of a rendered video: report, contact sheet, loudness, frozen frames and caption safe area.
paths: [ui/server/services/video-check*.service.js, tools/video-check.js, tests/video-check.test.js, docs/features/video-conferencia/**]
keywords: [video, check, contact sheet, loudness, freeze, captions, EP-27]
updated: 2026-11-28
---
# Video check

Rules: `docs/harness-evolution/03-decisions/ADR-021-recorded-video-editing.md` (27.08 notes).

| File | Responsibility |
|---|---|
| `ui/server/services/video-check-rules.service.js` | Pure verifications, overall status and the Portuguese markdown report. |
| `ui/server/services/video-check.service.js` | Runs ffmpeg for loudness, freezes, caption boxes and contact sheet; writes `saida/conferencia[-n].md` and `.json` with the video hash. |
| `tools/video-check.js` | CLI: `node tools/video-check.js <project> <video-id> [saida/final.mp4]`. |
| `tests/video-check.test.js` | CP-01 to CP-08; CP-05 and CP-06 need ffmpeg. |
| `docs/features/video-conferencia/` | Dossier: BDD and `_status.md`. |
