---
feature: browser-politica
story: EP-31.06
route: completa
updated: 2026-12-01
---
# browser-politica: domain policy, page-content fencing and stop on login or CAPTCHA

Started on 2026-12-01 after the user accepted 31.01, 31.02 and 31.05 and confirmed 31.06 as the next story. The user said to follow the recommendations on 2026-12-01, which approves the story, its BDD and decisions D1 to D4.

## Modeling
Spike on the installed Chrome (158) before writing code: a second DevTools Fetch session sees every redirect hop and can refuse it before the destination receives anything, while `context.route` sees only the first request; a new window escapes that session, so new windows are never loaded; a per-context proxy receives all traffic, loopback included.

- **Two layers**: `browser-guard.js` applies the job allow list and the operator policy to documents; `browser-proxy.js` applies the operator policy to every connection and connects to the checked address.
- **Policy** (`browser-policy.js`): defaults without a file; refusal at job creation (`400`, `policy_blocked` or `policy_unavailable` with the path) and again at runtime. A name that does not resolve at creation is left to the runtime, which refuses it.
- **Challenges** (`browser-challenge.js`): HTTP 401/407 and CAPTCHA widgets stop at once; a visible password field outside localhost stops before the next step or at the end; a password field is checked again right before typing.
- **Fence**: the host keeps raw values; the MCP server fences them (`fence-results.js`). Snapshots stay fenced by the session.
- **Contract changes**: extracted values and error messages reach MCP clients fenced; new codes `policy_blocked`, `policy_unavailable`, `login_required`, `captcha_detected`, `auth_challenge`, `password_value_refused`; the `end` and `step_error` events may carry `url` without query.

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | worktree `.claude/worktrees/ep-31-06-politica`, branch `feat/ep-31-06-politica-injecao` |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-31-browser-runtime/31.06-politica-injecao-requires-input.md` | D1 to D4 approved |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-14 automatic |
| Prototype (prototype) | skipped | Sem elemento visual novo | | policy, host and MCP only; the resume screen is 31.08 |
| Modeling (modeling) | done | | `_status.md` | section Modeling above |
| Development (dev) | done | | `ui/server/services/browser/browser-{policy,proxy,guard,challenge,fence}.js`, `browser-{session,launch,worker.service,interactive.service}.js`, `ui/server/services/engine-host/browser-{routes,host}.js`, `tools/lib/browser-mcp/{tools,fence-results}.js`, `.gitignore` | |
| Tests (tests) | done | | `tests/browser-policy.test.js`, `tests/browser-policy-guard.test.js`, `tests/browser-challenge.test.js`, `tests/browser-fence.test.js`, `tests/helpers/browser-policy-harness.js` | CP-01 to CP-14; the 57 browser tests passed in 3 runs on Chrome. Two existing assertions changed with the fenced values. Smoke through the MCP server: snapshot and extract on `https://example.com` worked through the proxy and the Harness UI was refused |
| Review (review) | done | | | self review of the diff, no second reviewer. Found and fixed: a password field that appeared during the fill, or was aimed at through its label, received the plain value before the job stopped (reproduced by a test first); the proxy kept upstream HTTP sockets open. Open limits are listed in section 10 of the story |
| Commit and PR (commit-pr) | done | | | merge to main approved by the user on 2026-12-01; commit 314d86f; main merged in 5f80dd5. Full suite on the merged branch: 3812 tests, 3767 pass, 45 skipped, 0 fail. Nothing pushed |
