---
feature: video-lote
story: EP-28.05
route: completa
updated: 2026-11-30
---
# video-lote: Batch clips from one source

Started on 2026-11-30, after EP-28.04 (manual marking) was delivered and checked by the user.

## Modeling
- **List approval starts the batch (RF5)**: `POST /api/project/:slug/video/:id/clips/render` with `{ rev }` of the approved list. The server refuses an old `rev` (`stale_clips`, 409), an empty list of accepted clips (`no_clips`, 400) and a busy video (`video_busy`, 409). It records the approval (`approvedRev`, `approvedAt`, `approvedBy`) in `trabalho/lote.json` and enqueues one job. Only clips in state `accepted` are rendered; pending suggestions are skipped.
- **Job kind `clips`**: migration `029-video-jobs-kind-free.js` rebuilds `video_jobs` once more without the CHECK on `kind` (kinds are validated in code, so a new kind no longer needs a table rebuild). The runner renders the clips one by one, in list order: one failure is recorded and the next clip still runs (RF4). Cancel stops the current clip and marks the rest `cancelled`. Overall progress on the job (`step: "recorte 2 de 5"`, `percent` over the summed durations); per-clip state in `trabalho/lote.json`, so the job view keeps its fields (EP-28.09 CP-08).
- **One clip = one `video-edit@1` (RF1)**: the existing `prepareEdit` with `{ source, keep: [{ from: startMs, to: endMs }], target, captions }`; captions come from the words already transcribed, remapped to the stretch by `remapWords` (RF2). No new transcription.
- **Output (RF3)**: `saida/recortes/<folder>/final.mp4` with its check report and contact sheet next to it; `<folder>` = clip id plus a safe slug of the title (e.g. `c3-helicoptero-cai`). `renderVideo` gains an `outputDir` option (default `saida/`), and the check, the approval and the file routes accept these paths. Approval stays per file, bound to its SHA-256, so approving one clip never approves another.
- **`trabalho/lote.json`** (`video-batch@1`): `{ schema, approvedRev, approvedAt, approvedBy, jobId, items: [{ clipId, title, target, folder, status: "queued" | "running" | "done" | "error" | "cancelled", output, check, error, code, durationMs }] }`. Served by `GET /api/project/:slug/video/:id/clips/batch`.
- **Estimate before starting (risk)**: the summary dialog shows the number of clips and an estimate of about 0.35x the summed clip duration, plus captions.
- Out of scope: horizontal captions and the full clips panel (EP-28.06).

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | worktree `.claude/worktrees/ep28-05-lote`, branch `feat/ep28-05-lote` |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-28-recortes-de-videos-longos/28.05-recortes-em-lote.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-09 automatic, CP-10 manual |
| Prototype (prototype) | open | | `03-prototype.html` | batch progress and per-clip review; waiting for approval |
| Modeling (modeling) | done | | `_status.md` | section Modeling above |
| Development (dev) | open | | `ui/server/services/video-batch*.service.js`, `ui/server/controllers/video-batch.controller.js`, `ui/server/db/migrations/029-video-jobs-kind-free.js` | backend done: clips snapshot taken at approval in the job spec; captions only for vertical targets (YouTube without captions until EP-28.06); a clip cancelled after publishing but before its check loses the MP4; re-runs keep old files (`final-2.mp4`). Panel waits for the prototype |
| Tests (tests) | open | | `tests/video-batch.test.js`, `tests/video-batch-http.test.js` | backend: CP-01 to CP-09 pass; CP-13 of 28.08 now migrates only up to 028 |
| Review (review) | open | | | |
| Commit and PR (commit-pr) | open | | | |
