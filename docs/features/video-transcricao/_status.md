---
feature: video-transcricao
story: EP-27.04
route: completa
updated: 2026-11-26
---
# video-transcricao: transcription with word timing

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | no claim: depends on 27.03, still open in the ledger; drafted in a worktree |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-27-edicao-video-gravado/27.04-transcricao.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-10 is manual and waits for the user's recording |
| Prototype (prototype) | skipped | Sem elemento visual novo | | CLI and service only |
| Modeling (modeling) | done | | `../../harness-evolution/03-decisions/ADR-021-recorded-video-editing.md` | new file contract `transcription@1`, see the 27.04 notes in the ADR |
| Development (dev) | done | | `ui/server/services/video-transcribe*.service.js`, `tools/video-transcribe.js`, `tools/lib/video/transcribe_worker.py` | |
| Tests (tests) | done | | `tests/video-transcribe.test.js` | CP-01 to CP-09 automatic |
| Review (review) | open | | | |
| Commit and PR (commit-pr) | done | | | on main; latest commit on these paths: 07b5aa3 |
