---
feature: carrossel-briefing
story: EP-26.03
route: completa
updated: 2026-11-25
---
# carrossel-briefing: Structures library and carousel briefing (EP-26.03)

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-26-carrosseis/26.03-biblioteca-estruturas-briefing.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | |
| Prototype (prototype) | n/a | a dialog in the existing editor, same controls as the 26.01 import dialog; checked by screenshot | | |
| Modeling (modeling) | done | | `../../mapa/frontend/canvas/canvas-carousel-island.md` | library as typed data; briefing stored in meta.briefing; prompt assembled from chosen pieces only |
| Development (dev) | done | | `ui/web/src/features/carousel/briefing.ts` | dialog delegated to a Sonnet subagent, reviewed and fixed in session |
| Tests (tests) | done | | `tests/carousel-briefing.test.js` | CP-01 to CP-06 automated (unit and real browser); CP-07 manual |
| Review (review) | open | | | waiting for the user |
| Commit and PR (commit-pr) | open | | | |
