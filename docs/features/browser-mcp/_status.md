---
feature: browser-mcp
story: EP-31.05
route: completa
updated: 2026-11-30
---
# browser-mcp: harness-browser MCP server and interactive sessions

Started on 2026-11-30, moved ahead of 31.03 (vault) by the user's decision: with it, the four engines and OpenBot can already ask for and follow automations.

## Modeling
- **Server**: `tools/browser-mcp.js`, stdio JSON-RPC with no dependencies (same shape as `tools/permission-mcp.js`). Tools: `browser_start` (interactive by default; `script` takes steps), `browser_step`, `browser_snapshot` (= step `snapshot`), `browser_status` (no spec), `browser_events`, `browser_finish`, `browser_cancel`, `browser_list`. A failed call is a tool result with `isError: true` and `{ ok: false, code, message, errors?, status? }`. A snapshot comes as a second text block, fenced by the session.
- **Requester**: `{ kind: "agent", id: HARNESS_BROWSER_AGENT_ID or "<engine>-agent", engine: HARNESS_BROWSER_ENGINE or "external" }`, set by the server, never by the model.
- **Host client**: loopback with the host token (`data/engine-host.token`); `HARNESS_ENGINE_HOST_URL` / `HARNESS_ENGINE_HOST_TOKEN_FILE` override. Host down: `host_unavailable`; token refused: `host_token_refused`.
- **Interactive sessions** (`browser-interactive.service.js`): `POST /browser/jobs/:id/step { step }` validates the step against the job allow list (400 `invalid_step`), opens the session on the first step (`running`, goto start URL), runs one step at a time (409 `busy`). Step errors go back with the job still running; `domain_blocked` ends it `failed`, a secret ends it `requires_input`. `POST /browser/jobs/:id/finish` ends it `succeeded` with `{ extracts, files }`. Job timeout -> `failed/timeout`; no step for `HARNESS_BROWSER_IDLE_MS` (5 min) -> `failed/idle_timeout`; forced restart -> `interrupted/host_restart`. Cancel covers both modes.
- **Capacity and drain**: open sessions take worker slots (`othersActive`) and are listed for the drain; force interrupts them.
- **Engine registration** (`--config`): Claude `.mcp.json` or project `mcp.json` (`mcpServers`), Gemini `settings.json` (`mcpServers`), OpenCode `opencode.json` (`mcp`, type local), Codex `~/.codex/config.toml` (`[mcp_servers.harness-browser]`). Printed only, never written (rule: the Harness does not write into the user's repositories). OpenBot: add the same command as an MCP server in its agent settings, if its MCP support allows (not verified, docs unreadable in the 31.00 research).

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | worktree `.claude/worktrees/ep-31-05-browser-mcp`, branch `feat/ep-31-05-browser-mcp` |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-31-browser-runtime/31.05-servidor-mcp-harness-browser.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-10 automatic |
| Prototype (prototype) | skipped | Sem elemento visual novo | | MCP tools and host API only |
| Modeling (modeling) | done | | `_status.md` | section Modeling above |
| Development (dev) | done | | `tools/browser-mcp.js`, `tools/lib/browser-mcp/*.js`, `ui/server/services/browser/browser-interactive.service.js`, `browser-routes.js`, `browser-host.js`, `browser-worker.service.js` (`othersActive`), `ui/engine-host.js` | |
| Tests (tests) | done | | `tests/browser-mcp.test.js`, `tests/browser-interactive.test.js` | CP-01 to CP-10, stable in 3 runs; smoke against the real worktree engine host and example.com: snapshot fenced, screenshot saved, job succeeded with the agent as requester |
| Review (review) | done | | | found and fixed: nothing capped the number of open interactive sessions (each holds a browser context), now `HARNESS_BROWSER_MAX_SESSIONS` (default 4) answers `capacity`. Checked: the requester is set by the server after the model's arguments, so a model cannot pose as a person; the host validates every job and step again; ids are URL-encoded and matched by the route pattern. Accepted: a step still running when the job times out logs its error after the end event. Full suite 3695/3739; the one failure is the known timing test of the project list, passing alone |
| Commit and PR (commit-pr) | done | | | merge approved by the user and made in `b0d949c`, not pushed. Suite after merging main: 3771 tests, 3726 pass, 43 skipped, 2 fail outside this story (`project-picker-browser` CP-15 also fails on main; `project-meta-http` CP-09 is a timing test that passed alone). Card US-1796093770397-32250. On 2026-12-01, after the push-estavel fix (2015aa7), the full suite on clean main cffd047 passed: 3787 tests, 3742 pass, 45 skipped, 0 fail |
