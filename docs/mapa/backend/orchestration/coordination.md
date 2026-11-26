---
domain: backend
module: orchestration
feature: coordination
summary: Automatic multi-agent coordination CLI, library, ledger, events, inboxes and ADR.
paths: [tools/route.js, tools/lib/routing/**, tests/routing.test.js, tests/routing-suggest.test.js, tools/lib/routing/routing-matrix.json, .agents/skills/multi-agent-coordination/references/roteamento-por-tier.md, tools/coordination.js, tools/lib/coordination/**, tests/coordination-flow.test.js, tests/coordination-backlog-deps.test.js, tests/coordination-sprint-args.test.js, .agents/skills/multi-agent-coordination/references/scrum-multiagent-flow.md, docs/harness-evolution/03-decisions/ADR-007-ledger-coordenacao-agentes.md]
keywords: [coordination, claim, handoff, ledger, inbox, agents]
updated: 2026-11-26
---
# Automatic agent coordination

| File | Responsibility |
|---|---|
| `tools/coordination.js` | CLI for init, sync, status, claim, start, heartbeat, block, complete, handoff, notify and inbox. |
| `tools/lib/coordination/scopes.js` | Reads a story's file scope (`owns:` or the "## 5." list) and detects overlapping globs; the reducer refuses a claim that overlaps an active story. |
| `tools/lib/coordination/flow.js` | Scrum flow: worktree per claim (`agent/<provider>/<story>`), parallel sprint waves, commit check on `complete`, story delegation to OpenCode. |
| `tests/coordination-flow.test.js` | Scopes, overlap, claim refusal, worktree record, waves, commit check and delegation (fake OpenCode). |
| `tests/coordination-backlog-deps.test.js` | Backlog import: an explicit `dependencias: []` means no dependency; an absent line still falls back to the previous story. |
| `tests/coordination-sprint-args.test.js` | Runs the real `sprint` CLI in an isolated root: id filtering (`pilot`, flag values), first id kept, overlapping stories in different waves. |
| `.agents/skills/multi-agent-coordination/references/scrum-multiagent-flow.md` | Playbook: roles, waves, claim with worktree, delegate, verify, integrate. |
| `tools/route.js` | CLI that answers who executes a task: tier, executor, limit and fallback (`--json`, `--table`, `--check`). |
| `tools/lib/routing/matrix.js` | Loads the routing matrix, classifies a task (script, lookup, surgical, then the SDLC types of `hia/combo-map.js`) and validates tiers and fallbacks. |
| `tools/lib/routing/routing-matrix.json` | Routing matrix: tiers T0 to T3 mapped to models, and per task type the executor, limit and fallback. Edit here when a model fails. |
| `tests/routing.test.js` | Matrix validity, classification to tier and broken-fallback detection. |
| `tools/lib/routing/suggest.js` | `suggestRouted(prompt)`: combo suggestion from the matrix (same shape as `suggestCombo` plus `tier`); executors that are not a `harness-*` combo map to the general combo so the picked model is kept; falls back to the keyword map on any error. Used by `tools/lib/hia/router.js`. |
| `tests/routing-suggest.test.js` | Combo and tier from the matrix, carousel editor preamble ignored by the classifier, session-only tasks keep the picked model, end to end with `resolveComboModel`. |
| `.agents/skills/multi-agent-coordination/references/roteamento-por-tier.md` | Playbook: ask the matrix before delegating, respect limits, fall back one tier once. |
| `tools/lib/coordination/` | Config of the four providers, backlog import, reducer, lock/persistence and projections. |
| `projects/<slug>/coordination/state.json` | Canonical versioned ledger of the project. |
| `projects/<slug>/coordination/events/*.jsonl` | Append-only audit log, split by event origin. |
| `projects/<slug>/coordination/inbox/*.md` | Generated inboxes for Claude, Gemini, OpenCode and Codex. |
| `projects/<slug>/context/coordination.md` | Generated summary any agent can load at task start. |
| `docs/harness-evolution/03-decisions/ADR-007-ledger-coordenacao-agentes.md` | Architectural decision and alternatives of the protocol. |
