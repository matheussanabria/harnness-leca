---
domain: backend
module: browser
feature: browser-jobs
summary: browser-job@1, queue, worker, sessions and browser limits in the engine host (EP-31.01, 31.02, 31.04, 31.05, 31.06).
paths: [ui/server/services/browser/*.js, ui/server/db/migrations/030-browser-jobs.js, ui/server/db/repos/browser-jobs.repo.js, tests/browser-job-schema.test.js, tests/browser-jobs-repo.test.js, tests/browser-worker.test.js, tests/browser-evidence.test.js, tests/browser-worker-queue.test.js, tests/browser-policy.test.js, tests/browser-policy-guard.test.js, tests/browser-challenge.test.js, tests/browser-challenge-frames.test.js, tests/browser-fence.test.js, tests/helpers/browser-policy-harness.js, tests/helpers/browser-fixture-server.js, tests/fixtures/browser/*]
keywords: [browser, browser-job, playwright, automation, queue, fila, navegador, mcp, policy, proxy, captcha, login, ep-31]
updated: 2026-12-06
---
# Browser jobs and worker (EP-31.01, EP-31.02)

Rules and rationale: `docs/harness-evolution/03-decisions/ADR-022-browser-runtime.md`. Dossiers: `docs/features/browser-job-contrato/` (31.01), `docs/features/browser-worker/` (31.02), `docs/features/browser-politica/` (31.06). Operator policy: optional `global/browser-policy.json` (`allowPrivate`, `blockedDomains`, `blockedLocalPorts`; `HARNESS_BROWSER_POLICY_FILE` overrides). Validators are pure (no I/O); problems are `{ path, code, message }`.

| File | Responsibility |
|---|---|
| `ui/server/services/browser/browser-job-schema.js` | `validateBrowserJob`: browser-job@1 envelope (requester, mode script or interactive, start URL, domain allow list, timeout, priority) and normalization; `hasSubmittingStep`. |
| `ui/server/services/browser/browser-job-steps.js` | `validateStep` for goto, click, fill, select, press, waitFor, snapshot, screenshot, extract, download and targets (ref, role, text, label, css); `redactStep` hides fill values. |
| `ui/server/services/browser/browser-job-url.js` | URL rules: https only (http on localhost), no credentials, host must match the allow list; wildcard covers subdomains only. |
| `ui/server/services/browser/browser-job-state.js` | Lifecycle states and allowed transitions, final states, boot recovery to `interrupted`, unknown submission guard. |
| `ui/server/services/browser/browser-launch.js` | Shared headless browser (installed Chrome, then Edge), one isolated context per job behind the filtering proxy and without service workers, idle close; `browser_unavailable` when none opens. |
| `ui/server/services/browser/browser-session.js` | Runs steps on a page: locators by ref, role, label, text or CSS; applies the guard and the challenge checks around each step; fenced snapshots; screenshots and downloads in the job folder; `secret` stops in `requires_input` until 31.03. |
| `ui/server/services/browser/browser-guard.js` | Loads a document only when the job allow list and the operator policy accept it, on the first request and on every redirect hop; new windows are never loaded; removes frames from outside before reading the page. |
| `ui/server/services/browser/browser-evidence.js` | EP-31.04: when a job ends (`attachEvidence` wraps `repo.setStatus`) writes `result.json` and `events.log` (fill values redacted), registers a `browser.run` artifact (owner = project or `_geral`, source key `browser:<id>`, fails open with a journal note), lists and reads evidence (plain names only; images up to 1 MB as base64). |
| `ui/server/services/browser/browser-policy.js` | Operator policy: Harness ports refused on every local address, private addresses only when listed, blocked domains and ports; an unreadable file refuses everything; `checkJob` refuses at creation. |
| `ui/server/services/browser/browser-proxy.js` | Loopback proxy every context uses: applies the policy to each connection and connects to the checked address. WebRTC over UDP does not pass through it. |
| `ui/server/services/browser/browser-challenge.js` | Stops in `requires_input` on HTTP authentication, CAPTCHA, login forms outside localhost and plain-text passwords; skips frames with no document and limits each frame check to 2 s. |
| `ui/server/services/browser/browser-fence.js` | Nonce fence and origin that mark page text as untrusted data. |
| `ui/server/services/browser/browser-worker.service.js` | Queue worker in the engine host: script jobs by priority, concurrency (`HARNESS_BROWSER_CONCURRENCY`, default 2), job timeout, cancel, interrupt on forced restart, journal events, result with extracts and files. |
| `ui/server/services/browser/browser-interactive.service.js` | EP-31.05 interactive sessions: first step opens the page, one step at a time (`busy`), failing steps go back to the agent, refusals, challenges and secrets end the job, finish/cancel/job timeout/idle limit (`HARNESS_BROWSER_IDLE_MS`, 5 min). |
| `ui/server/db/migrations/030-browser-jobs.js` | Tables `browser_jobs` and `browser_job_events` (journal idempotent by job_id + seq); owner the engine host. |
| `ui/server/db/repos/browser-jobs.repo.js` | Queue repository: insert, guarded `setStatus`, progress, next queued by priority, list, boot recovery, redacted event journal, pruning. |
| `tests/browser-job-schema.test.js` | CP-01 to CP-06: contract, steps and URL rules. |
| `tests/browser-jobs-repo.test.js` | CP-07 to CP-09: transitions, restart recovery, idempotent redacted events, queue order and pruning. |
| `tests/browser-worker.test.js` | 31.02 CP-01, CP-03 to CP-06, CP-10 and CP-11 (snapshot settle limit) against a real Chrome or Edge (skips without one). |
| `tests/browser-worker-queue.test.js` | 31.02 CP-02, CP-07 to CP-09 with a fake browser: priority, host routes, drain, missing browser. |
| `tests/browser-policy.test.js` | 31.06 CP-02 to CP-04: policy rules, proxy and refusal at creation (no browser). |
| `tests/browser-policy-guard.test.js` | 31.06 CP-01 and CP-05 to CP-07 against a real Chrome or Edge: redirects, new windows, frames, sub-resources. |
| `tests/browser-challenge-frames.test.js` | 31.02 CP-12 (fake page, no browser): a frame the guard refused is skipped and a check that never answers gives up, so a snapshot cannot hang. |
| `tests/browser-challenge.test.js` | 31.06 CP-10 to CP-14: login, CAPTCHA, HTTP authentication, passwords, journal. |
| `tests/browser-fence.test.js` | 31.06 CP-08 and CP-09: fenced results through the MCP server and a forged closing marker. |
| `tests/helpers/browser-policy-harness.js` | Inside and outside fixture sites with request counters, and a script-job runner. |
| `tests/helpers/browser-fixture-server.js` | Fixture server on 127.0.0.1 with a redirect to `localhost` and a CSV download. |
| `tests/fixtures/browser/form.html` | Fixture page: form, delayed result, table, outbound link, CSV link. |
