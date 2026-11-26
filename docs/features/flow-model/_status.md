---
feature: flow-model
story: EP-21.07
route: completa
updated: 2026-11-25
---
# flow-model: pure model of the flow@1 graph (EP-21.07)

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-21-diagramas-estruturados/21.07-modelo-flow.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-13, all @auto |
| Prototype (prototype) | skipped | Sem elemento visual novo | | pure model; the editor island is 21.08 |
| Modeling (modeling) | skipped | Contrato já definido no ADR-014 | | flow@1 and the shallow server check exist since 21.01 and 21.02 |
| Development (dev) | done | | `ui/web/src/features/flow/` | 7 files, 3 to 120 lines each |
| Tests (tests) | done | | `tests/flow-model.test.js`, `tests/flow-adapt.test.js` | 13 tests, one per CP |
| Review (review) | done | | | self-review: tsc, Biome and the 13 tests; a bug in mapNode (no-op returned a new doc) was found and fixed before merge |
| Commit and PR (commit-pr) | done | | | merged into main (a243893) on 2026-11-25 with the user approval |
