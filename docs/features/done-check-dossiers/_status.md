---
feature: done-check-dossiers
story: none
route: completa
updated: 2026-11-27
---
# done-check-dossiers: the delivery gate finds the dossiers by ledger id

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | |
| Story (story) | skipped | Correção de ferramenta, sem história no backlog | | acceptance criteria are the BDD scenarios |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-03, all @auto |
| Prototype (prototype) | skipped | Sem tela: é uma ferramenta de linha de comando | | |
| Modeling (modeling) | skipped | Um parâmetro novo e uma busca a mais, sem formato novo | | complete route because the command line gained a flag |
| Development (dev) | done | | `tools/lib/scrum-cli/` | |
| Tests (tests) | done | | `tests/done-check-stages.test.js` | CP-01 there, CP-02 and CP-03 in scrum-cli |
| Review (review) | done | | | self-review of the diff: read-only command, no change to how stories are written except lookup by unique ledger id |
| Commit and PR (commit-pr) | done | | | merged into main on 2026-11-27 with the user's authorization |
