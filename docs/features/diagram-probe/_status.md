---
feature: diagram-probe
story: EP-21.06
route: completa
updated: 2026-11-26
---
# diagram-probe: probe of models for Mermaid diagrams (EP-21.06)

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-21-diagramas-estruturados/21.06-sonda-modelos.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-08 (CP-08 is the real run) |
| Prototype (prototype) | skipped | Sem tela: é uma ferramenta de linha de comando | | |
| Modeling (modeling) | skipped | Sem contrato novo: estende a sonda P-109 e usa o código do app | | |
| Development (dev) | done | | `tools/lib/canvas-probe/` | scenarios, judge, validator, run, report, CLI modes; llm.js reads tokens |
| Tests (tests) | done | | `tests/diagram-probe*.test.js` | 16 with canned answers, 2 with the real validator in Chrome; CP-08 (the real run) is NOT done |
| Review (review) | done | | | self-review of the diff: no emojis, files under 130 lines, free models only, existing llm.js consumers still pass |
| Commit and PR (commit-pr) | done | | | the tool is merged; the story stays em-andamento until the measurement runs (blocked by the free usage limit) |