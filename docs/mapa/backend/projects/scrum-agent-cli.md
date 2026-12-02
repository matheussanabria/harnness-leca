---
domain: backend
module: projects
feature: scrum-agent-cli
summary: Scrum CRUD CLI for agents and scripts over the existing scrum services, with a recorded actor and human-only approvals.
paths: [tools/scrum.js, tools/lib/scrum-cli/*.js, ui/server/services/project-scrum-actor.js, tests/scrum-cli.test.js, tools/sync-index-to-scrum.js, tools/lib/scrum-index-sync/*.js, tests/scrum-index-sync.test.js, tests/scrum-index-sync-cli.test.js, tests/done-check-stages.test.js, tests/project-scrum-sprints.test.js, tests/scrum-sprint-http.test.js, docs/features/done-check-dossiers/*]
keywords: [scrum, cli, agent, actor, crud, story, transition, guard, done-check, gate, dossie, ledger]
updated: 2026-11-27
---
# Scrum CLI for agents

Same services as the HTTP API (`projects-scrum.md`); the store is `scrum.json` today and moves behind `HARNESS_SCRUM_STORE` with EP-17 story 17.07(b).

| File | Responsibility |
|---|---|
| `tools/scrum.js` | Entry: `story list\|get\|capture\|update\|link\|move\|maturity|done-check`, `epic list`; JSON out; exit 0 ok, 1 error, 2 usage, 3 needs a human. |
| `tools/lib/scrum-cli/context.js` | Resolves slug (`--project` or `projects/.active`), project folder and code repo like the server. |
| `tools/lib/scrum-cli/commands.js` | Command handlers over `project-scrum.service` and `project-scrum-capture`; update accepts content fields only. |
| `tools/lib/scrum-cli/sprint-commands.js` | `sprint list\|create\|plan\|start\|close`; agents may create and plan, start and close need a human actor (`--carry-over backlog\|next`, `--next <id>`). |
| `tools/lib/scrum-cli/done-check.js` | `story done-check <id>`: read-only definition of done (criteria on the story plus declared evidence for tests, lint, browser, map, commit; `na:<reason>` allowed); exit 3 while any item is open. |
| `tools/lib/scrum-cli/done-check-stages.js` | Stage gate used by done-check: reads the story dossier registry (matched by story key or ledger id, such as EP-21.05); see `process/delivery/rota-curta.md`. Without a dossier, `--stages na:<reason>` is required. Commands accept a story id, key or unique ledger id; `--dossiers <dir>` reads dossiers from another folder (a project without a configured repository, such as this repository's `docs/features`). |
| `docs/features/done-check-dossiers/` | Dossier of that change. |
| `tools/lib/scrum-cli/guard.js` | Requires `--actor` on writes; agents cannot mark `ready` or move into `pronto-para-deploy` or `concluido`. |
| `ui/server/services/project-scrum-actor.js` | Validates `human:<id>` / `agent:<engine>:<run>` (stored as `actor` on transitions) and `normalizeLedgerId` for the story `ledgerId` field. |
| `tests/project-scrum-sprints.test.js`, `tests/scrum-sprint-http.test.js` | Lifecycle rules, merge-safe `upsertSprint`, summary and velocity, 409 on a second running sprint, CLI actor rules. |
| `tests/scrum-cli.test.js` | End to end on a temp projects folder: actor rules, draft capture, duplicates, agent limits, recorded actor. |
| `tools/sync-index-to-scrum.js` | EP-36.01: `--project <slug> [--apply] [--json]`; mirrors the epic index into scrum.json (dry run by default, backup `scrum.backup-<stamp>.json`, refuses Jira-backed projects with exit 4). |
| `tools/lib/scrum-index-sync/read-index.js` | Reads epics (table and `### EP-NN` headings) and stories (via `readBacklog`) from the index. |
| `tools/lib/scrum-index-sync/plan.js` | Pure `planSync`: creates, updates title/epic/doc path only, reports drift, orphans and cards without epic; never deletes. |
| `tests/scrum-index-sync.test.js`, `tests/scrum-index-sync-cli.test.js` | CP-01..CP-05 (pure) and CP-06/CP-07 (CLI on a temp projects folder). |
