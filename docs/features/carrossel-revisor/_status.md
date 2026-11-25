---
feature: carrossel-revisor
story: EP-26.05
route: completa
updated: 2026-11-25
---
# carrossel-revisor: Automatic carousel review (EP-26.05)

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-26-carrosseis/26.05-revisor-automatico.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | |
| Prototype (prototype) | n/a | a side panel with the same pattern as the edit panel; checked by screenshot | | |
| Modeling (modeling) | done | | `../../mapa/frontend/canvas/canvas-carousel-island.md` | text checks pure; contrast measured on painted slides; chat prefill through a window event |
| Development (dev) | done | | `ui/web/src/features/carousel/review.ts` | panel delegated to a Sonnet subagent, integrated and fixed in session |
| Tests (tests) | done | | `tests/carousel-review.test.js` | CP-01 to CP-07 automated (unit, stubbed DOM and real browser); CP-08 manual |
| Review (review) | open | | | waiting for the user |
| Commit and PR (commit-pr) | open | | | |
