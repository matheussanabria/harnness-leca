---
feature: projects-tab
story: EP-22.06
route: completa
updated: 2026-12-02
---
# projects-tab: Projetos tab with table, cards, search and filters (EP-22.05) and classify from the tab (EP-22.06)

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-22-navegacao-projetos/22.05-aba-projetos.md`, `22.06-classificar-fechamento.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-10 and CP-12 to CP-20 @auto, CP-11 and CP-21 @manual (screen reader) |
| Prototype (prototype) | done | | `03-prototype.md` | five differences decided with the recommendations; final acceptance is the user's |
| Modeling (modeling) | skipped | Contrato já definido na história | | no new API or file format; the model (22.03) and `GET /api/projects` (22.02) already exist |
| Development (dev) | done | | `ui/public/js/projetos.js` | plus view, filters, data and classify modules, `tools/project-meta.js seed`, page and CSS; notes in `04-dev.md` |
| Tests (tests) | done | | `tests/projetos-page.test.js` | markup and data flows, and Chrome (CP-10) on a temporary root; EP-22.06: `tests/projetos-classify.test.js` (CP-12 to CP-16, Chrome CP-20), `tests/project-meta-cli.test.js` (CP-17, CP-18), `tests/overview.test.js` (CP-19) |
| Review (review) | open | | | the user checks the browser items listed in `04-dev.md` (22.05 and 22.06) |
| Commit and PR (commit-pr) | open | | | commit on `feat/ep-22-navegacao`; no push or merge; acceptance pending (22.06 is not ticked in the index until the user accepts) |
