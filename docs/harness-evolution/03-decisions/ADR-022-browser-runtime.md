# ADR-022: Browser Runtime runs on the engine host, SQLite and Playwright, exposed through MCP

- Status: accepted by the user on 2026-11-30 (pilot runs locally; VPS worker deferred)
- Date: 2026-11-30
- Related: ADR-012 (SQLite as system of record), ADR-020 (open self-hosted distribution), ADR-018 (headless capture), EP-23 (persistent engine host), EP-25.03 (artifact registry), EP-31, EP-32

## Context
A master document asks for background browser automation that agents can start and that survives the UI being closed. It proposes Node + TypeScript, Playwright, Vercel Agent Browser, Docker workers, Redis + BullMQ, PostgreSQL, SSE/WebSocket and S3-compatible storage.

The Harness already has most of the execution pieces (EP-31 README, diagnosis): a long-lived engine host with drain and restart (EP-23), a persistent SQLite job queue (`video_jobs`), a write-then-publish event journal with SSE attach, an artifact registry, an approval queue and playwright-core launch code (G13, motion export). It is distributed as an open, self-hosted repository with one database per host (ADR-012, ADR-020). Redis, PostgreSQL and S3 would add three services that every self-hosted user must run, for a single-user, single-host workload.

## Decision
1. **Worker owner: the engine host.** Browser jobs run in the engine host process (or a child it supervises), not in the web server. Restart rules of EP-23 apply: drain, then mark running jobs `INTERRUPTED`.
2. **Queue and state: SQLite.** Tables `browser_jobs`, `browser_job_events`, `browser_sessions`, modelled on `video_jobs`. No Redis or BullMQ. Revisit only if several workers must share one queue across hosts, which is also ADR-012's revisit trigger.
3. **Engine: playwright-core, moved to `dependencies`,** launching the installed Chrome or Edge first (G13 pattern) and a managed Chromium on headless servers. One isolated browser context per job; persisted state only through the session store.
4. **Agent interface: a stdio MCP server `harness-browser`** that calls the engine host over loopback with its token. It works the same for Claude Code, Codex, Gemini and OpenCode, and for any external MCP client (OpenBot included, if it supports MCP servers). **Tools are our own thin layer on playwright-core** (accessibility snapshot via `ariaSnapshot` with short refs, then click, fill, select, press by ref, role or name), decided by spike EP-31.00 and accepted by the user on 2026-11-30 (`docs/features/ep-31-browser-spike/report.md`): 21/21 runs against 20/21 for Vercel agent-browser 0.45, 2x to 4x faster, similar snapshot size, no extra 22 MB binary, and agent-browser's download command failed on Windows. Borrowed from agent-browser: every snapshot is fenced with a per-call nonce and the page origin so page text reaches the model as data (required by 31.06). Stagehand, Browser Use and Steel are out of scope until a measured need.
5. **Evidence: the artifact registry on local disk.** S3-compatible storage is an optional later backend, not part of the MVP.
6. **Secrets: a local encrypted store,** referenced by name (`secret:<name>`). Values never enter an LLM prompt, an event or a log.
7. **Contract `browser-job@1`,** same validation spirit as `motion@1` and `video-edit@1`: allow list of keys, limits, errors `{ path, code, message }`, an explicit domain allow list per job, and a flag for steps that submit data outside.
8. **No automatic retry of an external submission.** An interrupted or unknown-result submission goes to `REQUIRES_INPUT` until its state is checked.
9. **CAPTCHA and authentication challenges stop the job** (`REQUIRES_INPUT`). No bypass mechanism is built or integrated.

## Consequences
- MVP needs no new service: it ships with `npm install` and a browser already on the machine.
- A VPS worker needs Docker packaging (EP-25.08/25.09) and a headless Chromium image; it keeps its own database, consistent with EP-23.06.
- Throughput is bounded by one host; acceptable for the first product (one accountant).
- TypeScript applies to new modules where the build supports it; the backend stays Node ES modules until a separate decision.

## Alternatives considered
- **Stack from the master document (Redis, BullMQ, PostgreSQL, S3):** rejected for the MVP; it fits multi-tenant SaaS, which ADR-020 rules out.
- **Use OpenBot's embedded browser:** rejected; it is a desktop app with no confirmed run API and a noncommercial license since v0.1.12.
- **Hosted browsers (Browserbase, Steel cloud):** deferred; sends client sessions to a third party, which conflicts with LGPD duties in EP-32.
