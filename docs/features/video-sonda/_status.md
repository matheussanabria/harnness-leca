---
feature: video-sonda
story: EP-27.03
route: completa
updated: 2026-11-26
---
# video-sonda: media probe of a recorded video

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | no claim: depends on 27.02, still open in the ledger; drafted in a worktree |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-27-edicao-video-gravado/27.03-sonda-midia.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | |
| Prototype (prototype) | skipped | Sem elemento visual novo | | CLI and service only |
| Modeling (modeling) | done | | `../../harness-evolution/03-decisions/ADR-021-recorded-video-editing.md` | new file contract `video-probe@1`, see the 27.03 notes in the ADR |
| Development (dev) | done | | `ui/server/services/video-probe*.service.js`, `tools/video-probe.js` | |
| Tests (tests) | done | | `tests/video-probe.test.js` | |
| Review (review) | open | | | |
| Commit and PR (commit-pr) | done | | | on main; latest commit on these paths: ea64b8d |
