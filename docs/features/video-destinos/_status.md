---
feature: video-destinos
story: EP-28.01
route: completa
updated: 2026-11-28
---
# video-destinos: Destinos e formatos de saida

Horizontal output has no captions yet (28.06). The ranges are suggestions with `checkedAt: null`: they were not confirmed against the platforms. The panel has a destination select in the edit step.

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | no claim: the epic has no ledger card yet |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-28-recortes-de-videos-longos/28.01.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-05 automatic |
| Prototype (prototype) | skipped | Sem elemento visual novo | | only a select in the existing edit step |
| Modeling (modeling) | done | | `../../harness-evolution/03-decisions/ADR-021-recorded-video-editing.md` | EP-28.01 notes |
| Development (dev) | done | | `ui/server/services/video-targets.js`, `video-render-request.service.js`, `video-render.service.js`, `video-check-rules.service.js` | |
| Tests (tests) | done | | `tests/video-targets.test.js` | |
| Review (review) | done | | | reviewed 2026-12-08, no blocker; tests 11 of 11 pass. Follow-ups: reels and shorts carry `checkedAt: 2026-11-30` from the user's research, not from the platform page (the header above says null); `target: null` is accepted as the default by `checkRequest` |
| Commit and PR (commit-pr) | done | | | on main; latest commit on these paths: 07b5aa3 |
