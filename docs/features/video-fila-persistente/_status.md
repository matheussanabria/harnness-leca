---
feature: video-fila-persistente
story: EP-28.09
route: completa
updated: 2026-11-30
---
# video-fila-persistente: Fila de video persistente no SQLite

Started on 2026-11-30. Waiting for the user to approve the prototype (`03-prototype.html`) before any code.

## Modeling notes (draft, confirm at the modeling stage)
- Table `video_jobs` (new forward-only migration, owner: video module in `ui/server/db/owners.js`): id, slug, video_id, kind, spec (JSON, includes the absolute work folder), timeout_ms, status, step, percent, error, code, result (JSON), created_at, finished_at.
- The queue keeps its public API (`enqueue`, `get`, `busyWith`, `cancel`, `settled`) and writes every state change; progress writes are throttled.
- Startup reconciliation runs before the queue accepts jobs: `queued` stays queued and is pumped, `running` becomes `interrupted`.
- New action: retry of an `interrupted` job (back to `queued`, same spec). Discard marks it `cancelled`.
- Additive contract change found during the start stage: the panel only knows a job by the id returned when it was started, so after a reload it loses it. The video state read model (`video-panel-state.service.js`) gains `lastJob` (same fields as the job route). The story allowed only `interrupted` as a new value; this extra field is additive and needs the user's agreement together with the prototype.
- Only the recorded-video queue changes; the motion export queue is out of scope.

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | worktree `.claude/worktrees/ep28-09-fila`, branch `feat/ep28-09-fila-persistente` |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-28-recortes-de-videos-longos/28.09-fila-de-video-persistente.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-10 automatic, CP-11 manual |
| Prototype (prototype) | open | | `03-prototype.html` | new visual state: interrupted job with retry and discard; waiting for approval |
| Modeling (modeling) | open | | | draft notes above |
| Development (dev) | open | | | |
| Tests (tests) | open | | | |
| Review (review) | open | | | |
| Commit and PR (commit-pr) | open | | | |
