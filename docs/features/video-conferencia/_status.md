---
feature: video-conferencia
story: EP-27.08
route: completa
updated: 2026-11-28
---
# video-conferencia: automatic check of a finished video

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | no claim: the story depends on 27.07, still open in the ledger |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-27-edicao-video-gravado/27.08-conferencia-automatica.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-08 |
| Prototype (prototype) | skipped | Sem elemento visual novo | | report file and contact sheet; the panel is 27.11 |
| Modeling (modeling) | done | | `../../harness-evolution/03-decisions/ADR-021-recorded-video-editing.md` | new file contract `video-check@1`, see the 27.08 notes |
| Development (dev) | done | | `ui/server/services/video-check*.service.js`, `tools/video-check.js` | |
| Tests (tests) | done | | `tests/video-check.test.js` | synthetic videos only |
| Review (review) | done | | `../../../tests/video-review-fixes.test.js` | code review of 2026-11-28: 10 findings, all fixed |
| Commit and PR (commit-pr) | done | | | on main; latest commit on these paths: 07b5aa3 |
