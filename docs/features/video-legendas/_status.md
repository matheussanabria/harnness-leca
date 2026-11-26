---
feature: video-legendas
story: EP-27.06
route: completa
updated: 2026-11-26
---
# video-legendas: word captions layer

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | no claim: the story depends on 27.01 and 27.05, still open; cuts (27.05) are not built, so words are assumed to be on the output timeline |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-27-edicao-video-gravado/27.06-camada-legenda.md` | |
| BDD (bdd) | open | | `02-bdd.feature` | layout scenarios done; render scenarios after the prototype is approved |
| Prototype (prototype) | open | | `03-prototype.html` | waiting for the user's choice of style, font, position and size; screenshots in `evidence/` |
| Modeling (modeling) | done | | `../../harness-evolution/03-decisions/ADR-021-recorded-video-editing.md` | pages and states, see the 27.06 notes in the ADR |
| Development (dev) | open | | `ui/server/services/video-captions-layout.service.js` | pure layout done; render page and capture not started |
| Tests (tests) | open | | `tests/video-captions.test.js` | CP-01 to CP-06 |
| Review (review) | open | | | |
| Commit and PR (commit-pr) | open | | | |
