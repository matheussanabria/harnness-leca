---
feature: browser-evidencias
story: EP-31.04
route: completa
updated: 2026-12-04
---
# browser-evidencias: evidence of browser jobs as recoverable artifacts

Approved by the user on 2026-12-04 ("pode seguir") with decisions D1 to D4 of the story: evidence kinds are screenshot, download, `result.json` and `events.log` (HAR later); images over 1 MB return path and hash; owner is the job project or `_geral`; no automatic retention.

## Design
- **One hook**: `attachEvidence` wraps `repo.setStatus` in the engine host, so the script worker and the interactive sessions register evidence at the same point, with no change to either.
- **Ended states** that register: succeeded, failed, cancelled, requires_input, interrupted, expired. Registration is idempotent by source key `browser:<job id>`, so a job requeued after a stop keeps its first registration (known limit).
- **Fail open**: a registry problem is written to the job journal (`type: "evidence"`) and never changes the job state.
- **Secrets**: `events.log` redacts fill values, which the script worker still journals raw.
- **Reading**: `GET /browser/jobs/:id/evidence[/name]` on the host and the MCP tool `browser_evidence`; only plain file names; text is fenced by the MCP server.

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | worktree `.claude/worktrees/ep-31-04-evidencias`, branch `feat/ep-31-04-evidencias` |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-31-browser-runtime/31.04-evidencias-como-artefatos.md` | D1 to D4 approved |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-08, all automatic |
| Prototype (prototype) | skipped | No visual element | | the screen is 31.08 |
| Dev (dev) | done | | `ui/server/services/browser/browser-evidence.js` | host route, MCP tool, fence |
| Tests (tests) | done | | `tests/browser-evidence.test.js` | 8 new, 65 browser tests green |
| Review (review) | open | waits for the user's acceptance | | |
| Commit (commit-pr) | done | | | `4c74ed15` on `feat/ep-31-04-evidencias`; merge waits for acceptance |
