---
feature: projects-tab
story: EP-22.05
route: completa
updated: 2026-12-02
---
# projects-tab: Projetos tab with table, cards, search and filters (EP-22.05)

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-22-navegacao-projetos/22.05-aba-projetos.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-10 @auto, CP-11 @manual (screen reader) |
| Prototype (prototype) | done | | `03-prototype.md` | five differences decided with the recommendations; final acceptance is the user's |
| Modeling (modeling) | skipped | Contrato já definido na história | | no new API or file format; the model (22.03) and `GET /api/projects` (22.02) already exist |
| Development (dev) | done | | `ui/public/js/projetos.js` | plus view, filters and data modules, page and CSS; notes in `04-dev.md` |
| Tests (tests) | done | | `tests/projetos-page.test.js` | markup and data flows, and Chrome (CP-10) on a temporary root |
| Review (review) | open | | | the user checks the browser items listed in `04-dev.md` |
| Commit and PR (commit-pr) | open | | | commit on `feat/ep-22-navegacao`; no push or merge; acceptance pending |
