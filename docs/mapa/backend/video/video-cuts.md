---
domain: backend
module: video
feature: video-cuts
summary: Automatic cuts by pause from word timing and audio silence, written as cuts.json (EP-27.05).
paths: [ui/server/services/video-cuts*.service.js, tools/video-cuts.js, tests/video-cuts.test.js, docs/features/video-cortes/**]
keywords: [video, cuts, silence, silencedetect, pause, EP-27]
updated: 2026-11-28
---
# Video cuts

Rules: `docs/harness-evolution/03-decisions/ADR-021-recorded-video-editing.md` (27.05 notes).

| File | Responsibility |
|---|---|
| `ui/server/services/video-cuts-plan.service.js` | Pure `planCuts`: pauses between words with padding, intersected with audio silences, capped at 1000 segments. |
| `ui/server/services/video-cuts.service.js` | Reads the transcription, runs `silencedetect`, writes and reads `trabalho/cortes.json` (`cuts@1`). |
| `tools/video-cuts.js` | CLI: `node tools/video-cuts.js <project> <video-id> <path> [--min-pause] [--pad] [--noise] [--words-only]`. |
| `tests/video-cuts.test.js` | CP-01 to CP-08; CP-07 needs ffmpeg. |
| `docs/features/video-cortes/` | Dossier: BDD and `_status.md`. |
