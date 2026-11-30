---
domain: backend
module: video
feature: video-render
summary: Final video composition with ffmpeg: frame-exact cuts, caption overlay, framing and sound (EP-27.07).
paths: [docs/features/video-fila-persistente/**, ui/server/db/migrations/027-video-jobs.js, ui/server/db/migrations/028-video-jobs-import-kind.js, ui/server/db/repos/video-jobs.repo.js, ui/server/services/video-queue-store.service.js, ui/server/services/video-job-view.service.js, tests/video-queue-persist*.test.js, ui/server/services/video-targets.js, tests/video-targets.test.js, docs/features/video-destinos/**, ui/server/services/video-panel-state.service.js, ui/server/services/video-jobs-run.service.js, ui/server/controllers/video-panel.controller.js, tests/video-panel.test.js, ui/server/services/video-render.service.js, ui/server/services/video-compose-plan.service.js, ui/server/services/video-timeline.service.js, tools/video-render.js, ui/server/services/video-queue.service.js, ui/server/services/video-render-files.service.js, tools/lib/video/limits.js, tests/video-review-fixes.test.js, ui/server/services/video-upload.service.js, ui/server/services/video-render-request.service.js, ui/server/controllers/video.controller.js, ui/server/routes/video.routes.js, tests/video-render*.test.js, docs/features/video-composicao/**, ui/server/services/video-clips*.js, ui/server/controllers/video-clips.controller.js, tests/video-clips*.test.js, docs/features/video-marcacao/**, docs/features/video-lote/**, ui/server/db/migrations/029-video-jobs-kind-free.js, ui/server/services/video-batch.service.js, ui/server/services/video-batch-job.service.js, ui/server/services/video-batch-retry.service.js, ui/server/services/video-batch-view.service.js, ui/server/controllers/video-batch.controller.js, tests/video-batch*.test.js]
keywords: [video, render, composition, ffmpeg, overlay, music, loudnorm, EP-27]
updated: 2026-11-30
---
# Video render

Rules: `docs/harness-evolution/03-decisions/ADR-021-recorded-video-editing.md` (27.07 notes).

| File | Responsibility |
|---|---|
| `ui/server/services/video-timeline.service.js` | Pure: cuts on the output frame grid and word remapping. |
| `ui/server/services/video-compose-plan.service.js` | Pure: ffmpeg filter script, argument vector, caption list and blank PNG. |
| `ui/server/services/video-render.service.js` | Probe, validation, caption layer, ffmpeg with progress, timeout and cancel, atomic `saida/final.mp4`. |
| `ui/server/services/video-render-request.service.js` | Choices of a render to `captions.json` and `video-edit.json`; shared by the CLI and the route. |
| `ui/server/services/video-render-files.service.js` | Caption layer hash and the remembered render options (`render-options.json`). |
| `tools/lib/video/limits.js` | Configurable output duration limit (`HARNESS_VIDEO_MAX_DURATION_S`, 30 min by default, at most 6 h). |
| `tests/video-review-fixes.test.js` | Regressions of the 2026-11-28 code review. |
| `ui/server/services/video-queue.service.js` | Job queue: one per project, cancel, per-job timeout, old `.tmp` cleanup; with a store it reconciles on start (running to interrupted), retry and `lastFor` (EP-28.09). |
| `ui/server/services/video-upload.service.js` | Streams an upload to disk with type, size and no-overwrite rules. |
| `ui/server/controllers/video.controller.js` | Upload, render, job status and cancel, download with `Range`. |
| `ui/server/routes/video.routes.js` | Route table of the recorded video. |
| `tests/video-render-queue.test.js` | CP-11 to CP-18: queue, upload, routes and HTTP gate through the real server. |
| `tools/video-render.js` | CLI: `node tools/video-render.js <project> <video-id> --source <path> --style <style> [--auto-cuts]`. |
| `tests/video-render.test.js` | CP-01 to CP-10; the real renders need ffmpeg. |
| `docs/features/video-composicao/` | Dossier: BDD and `_status.md`. |
| `ui/server/services/video-panel-state.service.js` | Read model: videos of a project, state of one, words and word correction. |
| `ui/server/services/video-jobs-run.service.js` | What a queued job does by kind: render with check, transcription, cuts. |
| `ui/server/controllers/video-panel.controller.js` | List, state, words, job start and web approval endpoints. |
| `tests/video-panel.test.js` | Panel endpoints through the real server. |
| `ui/server/services/video-targets.js` | Destinations (Reels, TikTok, Shorts, YouTube): size, fps, suggested length. |
| `tests/video-targets.test.js` | EP-28.01 destinations. |
| `ui/server/services/video-clips.service.js` | EP-28.04: clip list `trabalho/recortes.json` (`video-clips@1`): read, validate, atomic save with `rev` (`stale_clips`). |
| `ui/server/services/video-clips-overview.service.js` | EP-28.04: speech density and loudness (dBFS) per 5 s from the words and the 16 kHz WAV, streamed, cached in `trabalho/visao-geral.json`. |
| `ui/server/controllers/video-clips.controller.js` | EP-28.04: `GET`/`PUT` `.../video/:id/clips` and `GET` `.../video/:id/overview`. |
| `tests/video-clips.test.js`, `tests/video-clips-overview.test.js` | EP-28.04 CP-06 to CP-08. |
| `docs/features/video-destinos/` | Dossier of EP-28.01. |
| `docs/features/video-fila-persistente/` | Dossier of EP-28.09 (persistent video job queue): BDD, prototype and `_status.md`. |
| `ui/server/db/migrations/027-video-jobs.js` | Table `video_jobs` (owner `web`): queued, running, interrupted and finished video jobs. |
| `ui/server/db/migrations/028-video-jobs-import-kind.js` | Rebuilds `video_jobs` so the kind `import` is accepted (EP-28.08); rows and both indexes are kept. |
| `ui/server/db/repos/video-jobs.repo.js` | Repo: insert, update, get, listOpen, lastForVideo, pruneFinished (keeps 200); camelCase jobs to snake_case rows. |
| `ui/server/services/video-queue-store.service.js` | Queue persistence: throttled writes, reconcile of the previous process, `*.tmp` cleanup of interrupted renders, unavailable mode when the store fails, lazy facade opened at boot (`queue.start()`). |
| `ui/server/services/video-job-view.service.js` | Public view of a job (no absolute paths), shared by the job routes and the video state. |
| `tests/video-queue-persist.test.js` | EP-28.09 CP-01 to CP-07: reconcile, retry, resume, one job per project, timeout, throttle. |
| `tests/video-queue-persist-contract.test.js` | EP-28.09 CP-08 to CP-10: job view keys, unavailable queue, video state, repo. |
| `ui/server/services/video-batch.service.js` | EP-28.05: `trabalho/lote.json` (`video-batch@1`) read and written atomically, `planBatch` (stale_clips, no_clips; accepted clips only), clip folder name and the render request of one clip. |
| `ui/server/services/video-batch-job.service.js` | EP-28.05: runner of the job kind `clips`: renders each accepted clip into `saida/recortes/<folder>/` with its check; a failure does not stop the rest; cancel marks the rest `cancelled`. `seam` swaps the render and check in tests. |
| `ui/server/controllers/video-batch.controller.js` | EP-28.05: `POST` `.../video/:id/clips/render` `{ rev }` (202, job and batch) and `GET` `.../clips/batch` (items with the computed `approved`, no snapshot) and `POST` `.../clips/batch/retry` `{ clipIds? }` (202; `video_busy`, `nothing_to_retry`, `unknown_clip`). |
| `ui/server/services/video-batch-retry.service.js` | EP-28.05: `planRetry`: the clips in `error` or `cancelled` (all or the given ids) from the approved snapshot kept in `lote.json`. |
| `ui/server/services/video-batch-view.service.js` | EP-28.05: what the panel gets of a batch: no snapshot, plus `approved` per item computed from the file hash. |
| `ui/server/db/migrations/029-video-jobs-kind-free.js` | Rebuilds `video_jobs` without the CHECK on `kind` (validated in `video-queue.service.js`); status CHECK, rows and indexes are kept. |
| `tests/video-batch.test.js`, `tests/video-batch-http.test.js` | EP-28.05 CP-01 to CP-09. |
| `tests/video-batch-retry.test.js` | EP-28.05 retry route (CP-04 and CP-05 follow-ups). |
