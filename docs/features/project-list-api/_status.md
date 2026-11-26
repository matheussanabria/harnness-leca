---
feature: project-list-api
story: EP-22.02
route: completa
updated: 2026-11-26
---
# project-list-api: project list and metadata write endpoints (EP-22.02)

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-22-navegacao-projetos/22.02-api-projetos.md` | acceptance criteria also on the board card |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-09, all @auto |
| Prototype (prototype) | skipped | Sem elemento visual novo | | API only |
| Modeling (modeling) | skipped | Contrato já definido na história | | response contract in section 5 of the story |
| Development (dev) | done | | `ui/server/controllers/project-meta.controller.js` | controller, routes file, aggregator line, listMeta optimization |
| Tests (tests) | done | | `tests/project-meta-http.test.js` | 9 tests; regression server, overview, route-registry 25 of 25 |
| Review (review) | done | | | self review of the diff |
| Commit and PR (commit-pr) | open | | | commit on the story branch; no merge or PR without the user |
