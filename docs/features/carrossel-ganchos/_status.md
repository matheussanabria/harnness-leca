---
feature: carrossel-ganchos
story: EP-26.06
route: completa
updated: 2026-11-25
---
# carrossel-ganchos: Hook variations of the cover (EP-26.06)

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-26-carrosseis/26.06-variacoes-de-gancho.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | |
| Prototype (prototype) | n/a | a dialog with the same pattern as the briefing dialog; checked by screenshot | | |
| Modeling (modeling) | done | | `../../mapa/frontend/canvas/canvas-carousel-core.md` | variants in meta.capas; capas chat block never touches the slides; carousel map split in core and island |
| Development (dev) | done | | `ui/web/src/features/carousel/covers.ts` | dialog delegated to a Sonnet subagent, checked in session after the session restart |
| Tests (tests) | done | | `tests/carousel-covers.test.js` | CP-01 to CP-06 automated (unit and real browser); CP-07 manual |
| Review (review) | open | | | waiting for the user |
| Commit and PR (commit-pr) | open | | | |
