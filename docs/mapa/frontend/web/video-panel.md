---
domain: frontend
module: web
feature: video-panel
summary: Video editor screen at /video: island, endpoints, prototype and end-to-end run (EP-27.11).
paths: [ui/web/src/islands/video/*, ui/web/src/features/video/*.ts, ui/public/video.html, scripts/e2e-video.js, tests/video-panel-model.test.js, docs/features/video-painel/**]
keywords: [video, panel, painel, prototype, editor, recording script, EP-27]
updated: 2026-11-30
---
# Video panel

| File | Responsibility |
|---|---|
| `docs/features/video-painel/03-prototype.html` | Clickable prototype of the screen with demo data, waiting for approval. |
| `docs/features/video-painel/_status.md` | Dossier of EP-27.11. |
| `docs/features/video-painel/evidence/` | Screenshots of the prototype at 1280 and 390 px. |
| `ui/public/video.html` | Page shell with the shared side menu and the island root. |
| `ui/web/src/features/video/model.ts` | Pure rules: stages, approval rule, ids, labels. |
| `ui/web/src/features/video/api.ts` | Typed client, upload with progress. |
| `ui/web/src/islands/video/*.tsx`, `useVideo.ts`, `video.css` | Screen: header, steps, upload, transcribe, edit (cuts, style, words), review and approval. |
| `tests/video-panel-model.test.js` | Model and client unit tests. |
| `scripts/e2e-video.js` | Browser run of CP-09 to CP-13 (`npm run e2e:video`). |
| `ui/web/src/islands/video/CutsList.tsx` | List of removed stretches: play the join in the final video or the stretch in the recording. |
| `ui/web/src/islands/video/InterruptedNotice.tsx` | Amber "Interrompido" notice of a job stopped by a restart (EP-28.09): kept windows, Tentar de novo and Descartar. |
