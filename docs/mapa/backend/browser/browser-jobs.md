---
domain: backend
module: browser
feature: browser-jobs
summary: browser-job@1 contract, job queue, worker and interactive sessions in the engine host (EP-31.01, 31.02, 31.05).
paths: [ui/server/services/browser/*.js, ui/server/db/migrations/030-browser-jobs.js, ui/server/db/repos/browser-jobs.repo.js, tests/browser-job-schema.test.js, tests/browser-jobs-repo.test.js, tests/browser-worker.test.js, tests/browser-worker-queue.test.js, tests/helpers/browser-fixture-server.js, tests/fixtures/browser/*]
keywords: [browser, browser-job, playwright, automation, queue, fila, navegador, mcp, ep-31]
updated: 2026-11-30
---
# Browser jobs and worker (EP-31.01, EP-31.02)

Rules and rationale: `docs/harness-evolution/03-decisions/ADR-022-browser-runtime.md`. Dossiers: `docs/features/browser-job-contrato/` (31.01), `docs/features/browser-worker/` (31.02). Validators are pure (no I/O); problems are `{ path, code, message }`.

| File | Responsibility |
|---|---|
| `ui/server/services/browser/browser-job-schema.js` | `validateBrowserJob`: browser-job@1 envelope (requester, mode script or interactive, start URL, domain allow list, timeout, priority) and normalization; `hasSubmittingStep`. |
| `ui/server/services/browser/browser-job-steps.js` | `validateStep` for goto, click, fill, select, press, waitFor, snapshot, screenshot, extract, download and targets (ref, role, text, label, css); `redactStep` hides fill values. |
| `ui/server/services/browser/browser-job-url.js` | URL rules: https only (http on localhost), no credentials, host must match the allow list; wildcard covers subdomains only. |
| `ui/server/services/browser/browser-job-state.js` | Lifecycle states and allowed transitions, final states, boot recovery to `interrupted`, unknown submission guard. |
| `ui/server/services/browser/browser-launch.js` | Shared headless browser (installed Chrome, then Edge), one isolated context per job, idle close; `browser_unavailable` when none opens. |
| `ui/server/services/browser/browser-session.js` | Runs steps on a page: locators by ref, role, label, text or CSS; blocks main-frame navigations and redirects outside the allow list (`domain_blocked`); fenced snapshots; screenshots and downloads in the job folder; `secret` stops in `requires_input` until 31.03. |
| `ui/server/services/browser/browser-worker.service.js` | Queue worker in the engine host: script jobs by priority, concurrency (`HARNESS_BROWSER_CONCURRENCY`, default 2), job timeout, cancel, interrupt on forced restart, journal events, result with extracts and files. |
| `ui/server/services/browser/browser-interactive.service.js` | EP-31.05 interactive sessions: first step opens the page, one step at a time (`busy`), failing steps go back to the agent, `domain_blocked` and secrets end the job, finish/cancel/job timeout/idle limit (`HARNESS_BROWSER_IDLE_MS`, 5 min). |
| `ui/server/db/migrations/030-browser-jobs.js` | Tables `browser_jobs` and `browser_job_events` (journal idempotent by job_id + seq); owner the engine host. |
| `ui/server/db/repos/browser-jobs.repo.js` | Queue repository: insert, guarded `setStatus`, progress, next queued by priority, list, boot recovery, redacted event journal, pruning. |
| `tests/browser-job-schema.test.js` | CP-01 to CP-06: contract, steps and URL rules. |
| `tests/browser-jobs-repo.test.js` | CP-07 to CP-09: transitions, restart recovery, idempotent redacted events, queue order and pruning. |
| `tests/browser-worker.test.js` | 31.02 CP-01, CP-03 to CP-06 and CP-10 against a real Chrome or Edge (skips without one). |
| `tests/browser-worker-queue.test.js` | 31.02 CP-02, CP-07 to CP-09 with a fake browser: priority, host routes, drain, missing browser. |
| `tests/helpers/browser-fixture-server.js` | Fixture server on 127.0.0.1 with a redirect to `localhost` and a CSV download. |
| `tests/fixtures/browser/form.html` | Fixture page: form, delayed result, table, outbound link, CSV link. |
