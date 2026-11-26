---
feature: project-meta
story: EP-22.01
route: completa
updated: 2026-11-26
---
# project-meta: project metadata and category taxonomy (EP-22.01)

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-22-navegacao-projetos/22.01-metadados-projeto.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-10, all @auto |
| Prototype (prototype) | skipped | Sem elemento visual novo | | backend only; the screens come in 22.04 and 22.05 |
| Modeling (modeling) | skipped | Contrato já definido na história | | project-meta.json and project-taxonomy.json are specified in RF1 and RF2 of the story |
| Development (dev) | done | | `ui/server/services/project-meta.service.js` | normalize (pure), service, global/project-taxonomy.json |
| Tests (tests) | done | | `tests/project-meta.test.js` | 12 tests, CP-01 to CP-10, all green |
| Review (review) | done | | | self review of the diff (checklist); one harmless redundant validateCategory call left |
| Commit and PR (commit-pr) | skipped | Sem merge nem PR sem o usuario | | commit on the story branch only; merge and PR wait for the user |
