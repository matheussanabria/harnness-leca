---
feature: video-fonte-longa
story: EP-28.02
route: completa
updated: 2026-11-28
---
# video-fonte-longa: Fonte longa: transcricao retomavel e indice

Not done: the measurement of time and memory with a real 1 h recording (RF4). The source limit is already separate from the output limit: the probe allows 6 h and the 30 min limit applies to each finished video.

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | no claim: the epic has no ledger card yet |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-28-recortes-de-videos-longos/28.02.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-05 automatic |
| Prototype (prototype) | skipped | Sem elemento visual novo | | no screen |
| Modeling (modeling) | done | | `../../harness-evolution/03-decisions/ADR-021-recorded-video-editing.md` | EP-28.02 notes |
| Development (dev) | done | | `ui/server/services/video-transcribe-resume.service.js`, `video-index.service.js`, `video-transcribe.service.js`, `tools/lib/video/transcribe_worker.py` | |
| Tests (tests) | done | | `tests/video-long.test.js` | |
| Review (review) | done | | | reviewed 2026-12-08, no blocker; tests pass. Follow-ups: `peekProgress` does not compare the header with the current model and language, so the panel can offer a resume that `loadResume` will discard; the window size is not part of the resume header (only the spike script changes it today); two template literals in `video-transcribe.service.js` hold a real line break |
| Commit and PR (commit-pr) | done | | | on main; latest commit on these paths: 07b5aa3 |
