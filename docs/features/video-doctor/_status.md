---
feature: video-doctor
story: EP-27.02
route: completa
updated: 2026-11-26
---
# video-doctor: external-program checks and the video folder convention

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | no claim: depends on 27.01 and 27.00, both still open in the ledger; drafted in a worktree |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-27-edicao-video-gravado/27.02-doctor-pastas.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | |
| Prototype (prototype) | skipped | Sem elemento visual novo | | CLI only |
| Modeling (modeling) | skipped | Sem contrato novo de arquivo ou API | | follows ADR-021 and tools/lib/bin.js |
| Development (dev) | done | | `tools/video-doctor.js`, `tools/lib/video/*.js` | |
| Tests (tests) | done | | `tests/video-doctor.test.js` | |
| Review (review) | open | | | |
| Commit and PR (commit-pr) | done | | | on main; latest commit on these paths: a132845 |
