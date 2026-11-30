---
feature: video-fila-persistente
story: EP-28.09
route: completa
updated: 2026-11-30
---
# video-fila-persistente: Fila de video persistente no SQLite

Started on 2026-11-30. Prototype approved by the user on 2026-11-30. Delivered on main on 2026-11-30; CP-11 manual check pending with the user.

## Modeling (approved prototype on 2026-11-30)
- **Migration `027-video-jobs.js`**, table `video_jobs`, owner `web` in `ui/server/db/owners.js`. Columns: `id` TEXT PK (12 hex), `slug`, `video_id`, `kind` (`render`, `transcribe`, `cuts`), `spec` TEXT JSON (includes the absolute work folder), `timeout_ms` INTEGER, `status` CHECK in (`queued`, `running`, `done`, `error`, `cancelled`, `interrupted`), `step`, `percent` INTEGER, `error`, `code`, `result` TEXT JSON, `created_at` INTEGER ms, `finished_at` INTEGER ms. Indexes on (`status`) and (`slug`, `video_id`, `created_at`).
- **Repo `ui/server/db/repos/video-jobs.repo.js`**: `insert`, `update(id, patch)`, `get`, `listOpen()` (queued, running, interrupted, oldest first), `lastForVideo(slug, videoId)`, `pruneFinished(keep)` (keeps the latest 200 finished rows).
- **Queue (`video-queue.service.js`)**: new optional dependency `store` (the repo). Without a store it behaves as today, so the current tests stay valid. With a store, `createVideoQueue` reconciles before accepting jobs: `running` rows become `interrupted` (no restart on their own; an interrupted render also loses its `*.tmp` in `saida/` at once), `queued` and `interrupted` rows load into memory and each project is pumped. Every status change is written; progress writes are throttled (step change, or at most one every 2 s).
- **New queue methods**: `retry(id)` (interrupted to queued, clears step, percent, error and code, keeps the same spec, then pumps), `lastFor(slug, videoId)`. `cancel(id)` on an interrupted job marks it `cancelled` (this is "Descartar"; finished transcription windows stay in `trabalho/transcricao.partial.jsonl` and a new transcription of the same source reuses them). `busyWith` ignores interrupted jobs; enqueueing a new job for a video cancels its interrupted jobs.
- **Store failure (CP-09)**: when the database cannot open or migrate, the controller logs one clear line (`[video] fila de video indisponivel: ...`) and the queue refuses new jobs with HTTP 503 and code `video_queue_unavailable`.
- **Routes**: `GET` and `DELETE /api/project/:slug/video-jobs/:jobId` keep their fields; `status` can be `interrupted`. New `POST /api/project/:slug/video-jobs/:jobId/retry` (same-origin guard, 409 `job_not_interrupted` when the job is not interrupted).
- **Video state (additive, approved with the prototype)**: `lastJob` (the job route view, or null) and `transcriptResume` (`{ doneMs, totalMs }` from `trabalho/transcricao.partial.jsonl`, total estimated from the 16 kHz audio size; null when there is nothing to resume). The panel shows windows as 10-minute blocks.
- **Panel**: on load, when `state.lastJob` is queued or running it resumes polling; when interrupted it shows the amber notice with the kept windows and the buttons "Tentar de novo" (retry route) and "Descartar" (delete route). `Job.status` in `api.ts` gains `interrupted`.
- **Prototype texts (included on 2026-11-30 at the user's request)**: the job view gains an additive `resumed: true`, present only on a queued job brought back by the restart reconcile (memory only, not stored); the panel shows "Retomado após reinício do servidor.", "As N janelas anteriores foram reaproveitadas." after a retry and "Trabalho descartado." after a discard.
- Out of scope: the motion export queue.

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | worktree `.claude/worktrees/ep28-09-fila`, branch `feat/ep28-09-fila-persistente` |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-28-recortes-de-videos-longos/28.09-fila-de-video-persistente.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-10 automatic, CP-11 manual |
| Prototype (prototype) | done | | `03-prototype.html` | approved by the user on 2026-11-30, together with the additive `lastJob` field |
| Modeling (modeling) | done | | `_status.md` | section Modeling above |
| Development (dev) | done | | `ui/server/services/video-queue*.service.js`, `ui/server/db/repos/video-jobs.repo.js`, `ui/web/src/islands/video/InterruptedNotice.tsx` | queue opens lazily (`queue.start()` at server boot) so loading the controller never opens the database; retry answers 200 with the job view |
| Tests (tests) | done | | `tests/video-queue-persist.test.js`, `tests/video-queue-persist-contract.test.js`, `tests/video-panel-model.test.js` | CP-01 to CP-10 automatic; full suite 3638 pass, 2 load-dependent browser/timing failures that pass alone (23/23); CP-11 manual pending with the user |
| Review (review) | done | | | reviewed against the modeling; the three prototype texts left out at first were added |
| Commit and PR (commit-pr) | done | | | commit 260a40c, merged to main in f2ec516; CP-11 (manual check of the interrupted notice) stays pending with the user |
