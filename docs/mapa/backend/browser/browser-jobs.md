---
domain: backend
module: browser
feature: browser-jobs
summary: browser-job@1 contract, step and URL rules, job lifecycle and the SQLite job queue owned by the engine host (EP-31.01).
paths: [ui/server/services/browser/*.js, ui/server/db/migrations/030-browser-jobs.js, ui/server/db/repos/browser-jobs.repo.js, tests/browser-job-schema.test.js, tests/browser-jobs-repo.test.js]
keywords: [browser, browser-job, playwright, automation, queue, fila, navegador, mcp, ep-31]
updated: 2026-11-30
---
# Browser jobs (EP-31.01)

Rules and rationale: `docs/harness-evolution/03-decisions/ADR-022-browser-runtime.md`. Dossier: `docs/features/browser-job-contrato/`. Validators are pure (no I/O); problems are `{ path, code, message }`.

| File | Responsibility |
|---|---|
| `ui/server/services/browser/browser-job-schema.js` | `validateBrowserJob`: browser-job@1 envelope (requester, mode script or interactive, start URL, domain allow list, timeout, priority) and normalization; `hasSubmittingStep`. |
| `ui/server/services/browser/browser-job-steps.js` | `validateStep` for goto, click, fill, select, press, waitFor, snapshot, screenshot, extract, download and targets (ref, role, text, label, css); `redactStep` hides fill values. |
| `ui/server/services/browser/browser-job-url.js` | URL rules: https only (http on localhost), no credentials, host must match the allow list; wildcard covers subdomains only. |
| `ui/server/services/browser/browser-job-state.js` | Lifecycle states and allowed transitions, final states, boot recovery to `interrupted`, unknown submission guard. |
| `ui/server/db/migrations/030-browser-jobs.js` | Tables `browser_jobs` and `browser_job_events` (journal idempotent by job_id + seq); owner the engine host. |
| `ui/server/db/repos/browser-jobs.repo.js` | Queue repository: insert, guarded `setStatus`, progress, next queued by priority, list, boot recovery, redacted event journal, pruning. |
| `tests/browser-job-schema.test.js` | CP-01 to CP-06: contract, steps and URL rules. |
| `tests/browser-jobs-repo.test.js` | CP-07 to CP-09: transitions, restart recovery, idempotent redacted events, queue order and pruning. |
