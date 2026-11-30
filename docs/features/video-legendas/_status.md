---
feature: video-legendas
story: EP-27.06
route: completa
updated: 2026-11-27
---
# video-legendas: word captions layer

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | no claim: the story depends on 27.01 and 27.05, still open; cuts (27.05) are not built, so words are assumed to be on the output timeline |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-27-edicao-video-gravado/27.06-camada-legenda.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | |
| Prototype (prototype) | done | | `03-prototype.html` | approved by the user on 2026-11-27: all three styles available, picked at generation time; screenshots in `evidence/` |
| Modeling (modeling) | done | | `../../harness-evolution/03-decisions/ADR-021-recorded-video-editing.md` | pages and states, see the 27.06 notes in the ADR |
| Development (dev) | done | | `ui/server/services/video-captions*`, `ui/public/video-captions/`, `tools/video-captions.js` | cuts (27.05) are not applied yet |
| Tests (tests) | done | | `tests/video-captions.test.js`, `tests/video-captions-render.test.js` | CP-01 to CP-13; CP-09 to CP-11 need Windows with Chrome or Edge |
| Review (review) | open | | | |
| Commit and PR (commit-pr) | done | | | on main; latest commit on these paths: 18d521c |

Fix 2026-11-28 (found by the 27.08 check on an end-to-end run): the `box` highlight passed the safe width by 10 px on each side; regression test CP-09 of `video-conferencia`.
