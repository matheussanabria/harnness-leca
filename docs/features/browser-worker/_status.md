---
feature: browser-worker
story: EP-31.02
route: completa
updated: 2026-11-30
---
# browser-worker: browser job worker inside the engine host

Started on 2026-11-30 after 31.01 (contract and queue) reached main.

## Modeling
- **Where it runs**: the engine host (`ui/engine-host.js`) creates the repository, a browser pool and the worker at boot (`engine-host/browser-host.js`); `HARNESS_BROWSER_WORKER=0` turns it off and a database failure leaves it off (routes answer 503 `browser_off`), never the host down.
- **Browser**: one shared headless browser from `tools/atelier-pilot/lib/browser.js` (installed Chrome, then Edge; no download), opened on first use and closed after 2 min idle; one new context per job. `playwright-core` moves to `dependencies` at the same version (ADR-022 decision 3).
- **Worker**: polls every 500 ms and on every new job; takes `script` jobs only (interactive ones wait for 31.05) by priority then age, up to `HARNESS_BROWSER_CONCURRENCY` (default 2); does nothing while the host drains. Each job: `running`, `goto startUrl`, steps in order, journal events `started`, `step` (redacted step, ms, fenced snapshot up to 20 000 chars, file) and `end`; result `{ extracts: { name: value }, files: [relative paths] }` in `data/browser-jobs/<id>/`.
- **Ending**: timeout -> `failed/timeout`; cancel -> `cancelled`; forced restart -> `interrupted/host_restart`; `fill` with `secret` -> `requires_input/secret_unavailable` (31.03); navigation outside the allow list -> `failed/domain_blocked`; no browser -> `failed/browser_unavailable`; any other error -> `failed` with the step code. Never retried by the worker.
- **Navigation guard**: `context.route` aborts main-frame navigation requests outside the allow list; since redirects bypass `route`, `request` and `framenavigated` on the main frame are watched too, and a page that landed outside is left for `about:blank` and the step fails `domain_blocked`. Hardening (stop before the redirected document renders) is a 31.06 item.
- **Host API** (`engine-host/browser-routes.js`, token required): `POST /browser/jobs` (400 `{ errors }`, 503 while draining, 201 `{ id, job }`), `GET /browser/jobs` (no spec), `GET /browser/jobs/:id` (fill values redacted), `GET /browser/jobs/:id/events?from=`, `POST /browser/jobs/:id/cancel` (202, 409 for a final job). Ids `bj-` + 16 hex.
- **Drain**: `activeRuns` = chat runs + running browser jobs; `force` interrupts both.

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | worktree `.claude/worktrees/ep-31-02-browser-worker`, branch `feat/ep-31-02-browser-worker` |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-31-browser-runtime/31.02-executor-no-engine-host.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-10 automatic |
| Prototype (prototype) | skipped | Sem elemento visual novo | | host API only; the screen is 31.08 |
| Modeling (modeling) | done | | `_status.md` | section Modeling above |
| Development (dev) | done | | `ui/server/services/browser/browser-{launch,session,worker.service}.js`, `ui/server/services/engine-host/browser-{routes,host}.js`, `ui/engine-host.js`, `host-routes.js`, `browser-jobs.repo.js` (`nextQueued` by mode), `package.json` | deviation found by CP-05: redirects bypass `route`, fixed with request and framenavigated watchers |
| Tests (tests) | done | | `tests/browser-worker.test.js`, `tests/browser-worker-queue.test.js` | CP-01 to CP-10; real-browser file stable in 4 consecutive runs after fixing a test race (CP-03 now awaits `settle`) |
| Review (review) | done | | | file names come from validated step names plus a sanitized extension (no traversal); a stop during context opening still closes the context; the idle close cannot run while a context opens (race found by the tests); the journal keeps fenced snapshots up to 20 000 chars, pruned with the job (LGPD retention is an EP-32 item); known limit: a redirected document outside the allow list renders before the page is left (31.06); the worker runs only in the engine host, not in the legacy in-process mode. Full suite 3682/3730, the 4 failures are timing tests of other areas that pass alone |
| Commit and PR (commit-pr) | done | | | commit 78e6e84; merge to main approved by the user on 2026-11-30 |
