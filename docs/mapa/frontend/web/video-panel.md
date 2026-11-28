---
domain: frontend
module: web
feature: video-panel
summary: Prototype of the video editor screen (EP-27.11) and the recording script used to accept transcription and render.
paths: [docs/features/video-painel/**, ui/server/services/video-panel-state.service.js, ui/server/services/video-jobs-run.service.js, ui/server/controllers/video-panel.controller.js, tests/video-panel.test.js]
keywords: [video, panel, painel, prototype, editor, recording script, EP-27]
updated: 2026-11-28
---
# Video panel

| File | Responsibility |
|---|---|
| `docs/features/video-painel/03-prototype.html` | Clickable prototype of the screen with demo data, waiting for approval. |
| `docs/features/video-painel/_status.md` | Dossier of EP-27.11. |
| `docs/features/video-painel/evidence/` | Screenshots of the prototype at 1280 and 390 px. |
| `ui/server/services/video-panel-state.service.js` | Read model: videos of a project, state of one, words and word correction. |
| `ui/server/services/video-jobs-run.service.js` | What a queued job does by kind: render with check, transcription, cuts. |
| `ui/server/controllers/video-panel.controller.js` | List, state, words, job start and web approval endpoints. |
| `tests/video-panel.test.js` | Panel endpoints through the real server. |
