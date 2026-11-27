---
feature: diagram-probe
story: EP-21.06
route: completa
updated: 2026-11-27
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
| Tests (tests) | open | | `tests/diagram-probe*.test.js` | automated tests pass; CP-08 (the real run) is still partial: Haiku complete, nemotron 34 runs, deepseek none |
| Review (review) | done | | | self-review of the diff: no emojis, files under 130 lines, existing llm.js consumers still pass; paid or quota engines only with the flags and the user's request |
| Commit and PR (commit-pr) | done | | | tool and fixes merged (113a750); the story stays em-andamento until the free models are measured and the combo proposal is decided |