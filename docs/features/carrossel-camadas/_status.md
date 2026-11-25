---
feature: carrossel-camadas
story: EP-26.14
route: completa
updated: 2026-11-25
---
# carrossel-camadas: Atelier-style layer inspector (EP-26.14)

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | continues the OpenCode chat "controles do Ateliê no carrossel"; its worktree did not compile |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-26-carrosseis/26.14-inspetor-de-camadas.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | |
| Prototype (prototype) | n/a | the Atelier layer tree is the prototype; the OpenCode prototype note listed a fourth tab "Ambos" that its own scenarios do not ask for; checked by screenshot | | |
| Modeling (modeling) | done | | `../../mapa/frontend/canvas/canvas-carousel-core.md` | per-layer locks and extra elements in the slide model; shared inspector knows no editor |
| Development (dev) | done | | `ui/web/src/shared/inspector/` | Properties tab delegated to a Sonnet subagent |
| Tests (tests) | done | | `tests/carousel-layers.test.js` | CP-01 to CP-07 automated (unit and real browser); CP-08 manual |
| Review (review) | open | | | waiting for the user |
| Commit and PR (commit-pr) | open | | | |
