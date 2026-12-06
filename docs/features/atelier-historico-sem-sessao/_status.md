---
feature: atelier-historico-sem-sessao
story: EP-15.10
route: curta
updated: 2026-12-05
---
# atelier-historico-sem-sessao: engines without server-side history get the whole run

Story: `../../harness-evolution/02-epics/EP-15-atelier-agent-runtime/stories/15.10-historico-motores-sem-sessao.md`.

## Stages
| Stage | Status | Reason | Artifact | Note |
|---|---|---|---|---|
| Start (start) | done | | this file | |
| Story (story) | done | | the story above | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-03, all automatic |
| Prototype (prototype) | skipped | Sem elemento visual novo | | |
| Modeling (modeling) | skipped | Dispensada na rota curta | | |
| Development (dev) | done | | `ui/server/services/atelier-cli-engine-turn.service.js` | |
| Tests (tests) | done | | `tests/atelier-cli-engine-turn.test.js` | Failed before the fix, passes after |
| Review (review) | done | | | Self review of the diff; no external reviewer |
| Commit and PR (commit-pr) | pending | | | Awaiting the person approval |
