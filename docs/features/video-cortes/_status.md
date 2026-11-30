---
feature: video-cortes
story: EP-27.05
route: completa
updated: 2026-11-28
---
# video-cortes: automatic cuts by pause

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | no claim: the story depends on 27.04, still open in the ledger |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-27-edicao-video-gravado/27.05-cortes-por-pausa.md` | RF3 editing tool belongs to 27.09 |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-08 |
| Prototype (prototype) | skipped | Sem elemento visual novo | | CLI and service only |
| Modeling (modeling) | done | | `../../harness-evolution/03-decisions/ADR-021-recorded-video-editing.md` | new file contract `cuts@1`, see the 27.05 notes |
| Development (dev) | done | | `ui/server/services/video-cuts*.service.js`, `tools/video-cuts.js` | |
| Tests (tests) | done | | `tests/video-cuts.test.js` | not tried on real speech |
| Review (review) | done | | `../../../tests/video-review-fixes.test.js` | code review of 2026-11-28: 10 findings, all fixed |
| Commit and PR (commit-pr) | done | | | on main; latest commit on these paths: b5bf115 |
