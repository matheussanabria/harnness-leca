---
feature: project-picker
story: EP-22.04
route: completa
updated: 2026-11-26
---
# project-picker: searchable project picker in the header (EP-22.04)

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-22-navegacao-projetos/22.04-seletor-projeto.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-17 @auto, CP-18 @manual |
| Prototype (prototype) | done | | `03-prototype.md` | approved by the user on 2026-11-26; screenshots in `evidence/` |
| Modeling (modeling) | skipped | Contrato já definido na história | | files and roles in section 5 of the story; no new API or file format |
| Development (dev) | done | | `ui/public/js/shared/project-picker.js` | plus data, view and keys modules and CSS |
| Tests (tests) | done | | `tests/project-picker.test.js` | unit and Chrome (`project-picker-browser.test.js`) |
| Review (review) | done | | | self review of the diff and screenshots; three visual defects fixed |
| Commit and PR (commit-pr) | done | | | merged into main on 2026-11-27 (aa802eb); accepted by the user on 2026-11-28 |
