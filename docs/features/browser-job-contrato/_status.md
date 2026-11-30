---
feature: browser-job-contrato
story: EP-31.01
route: completa
updated: 2026-11-30
---
# browser-job-contrato: browser-job@1 contract and persistent job queue

Started on 2026-11-30 after the user accepted ADR-022 and spike 31.00 (own playwright-core layer). No browser runs in this story; the worker is 31.02.

## Modeling
- **Contract `browser-job@1`** (`ui/server/services/browser/browser-job-schema.js`): `{ schema, title, requestedBy: { kind: agent|human|routine, id, engine? }, project?, mode: script|interactive, startUrl, allowDomains[1..20], steps?, timeoutMs (5 s..30 min, default 5 min), priority: low|normal|high (default normal), sessionRef? }`. An agent request must name its engine. `script` needs 1 to 100 steps; `interactive` declares none and the agent sends steps later (31.05), each through the same `validateStep`.
- **Steps**: `goto{url}`, `click{target, submits?}`, `fill{target, value|secret}`, `select{target, value}`, `press{key, target?, submits?}`, `waitFor{target|text, timeoutMs?}`, `snapshot`, `screenshot{name}`, `extract{name, target?, as: text|table}`, `download{target, name, submits?}`. A target is exactly one of `ref` (snapshot ref `e12`, from the 31.00 layer), `role` (+ `name`), `text`, `label`, `css`. `secret` is a vault name resolved by 31.03.
- **URLs**: https only, http only on localhost/127.0.0.1/[::1]; no credentials in the URL; the host must match `allowDomains`; `*.x.y` covers subdomains only and `*.com` is refused.
- **Lifecycle** (`browser-job-state.js`): queued, running, waiting_approval, requires_input, succeeded, failed, cancelled, interrupted, expired. Final: succeeded, failed, cancelled, expired. At boot, running/waiting/requires_input become interrupted; if a `submits` step already ran, `unknown_submission` is set and the job can only go to `requires_input` (a person checks the outside state) or be cancelled, never straight back to the queue.
- **Storage**: migration 030 (029 is taken by the EP-28.05 branch), tables `browser_jobs` and `browser_job_events` (PK job_id + seq, cascade), owner `host` in `owners.js`. Fill values are replaced by `[redacted]` before an event is written.
- Out of scope: worker, sessions and vault, evidence, MCP, injection policy, approval (31.02 to 31.07).

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | worktree `.claude/worktrees/ep-31-01-browser-job`, branch `feat/ep-31-01-browser-job` |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-31-browser-runtime/31.01-contrato-browser-job.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-09 automatic |
| Prototype (prototype) | skipped | Sem elemento visual novo | | backend contract and tables only |
| Modeling (modeling) | done | | `_status.md` | section Modeling above |
| Development (dev) | done | | `ui/server/services/browser/*.js`, `ui/server/db/migrations/030-browser-jobs.js`, `ui/server/db/repos/browser-jobs.repo.js`, `ui/server/db/owners.js` | |
| Tests (tests) | done | | `tests/browser-job-schema.test.js`, `tests/browser-jobs-repo.test.js` | CP-01 to CP-09 automatic |
| Review (review) | done | | | db layer imports only pure services (db-boundary test passes); refused transitions change nothing (inside the transaction); wildcard never matches the bare domain; files under 150 lines. Accepted: a script job's stored spec keeps plain fill values, since secrets travel only as vault names (`secret`), and events redact every fill value |
| Commit and PR (commit-pr) | done | | | commit e7fd478; merge to main approved by the user on 2026-11-30 |
