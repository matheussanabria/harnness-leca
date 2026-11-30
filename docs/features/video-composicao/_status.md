---
feature: video-composicao
story: EP-27.07
route: completa
updated: 2026-11-28
---
# video-composicao: final video with cuts, captions and sound

Delivered in two parts: the command-line core, then the job queue and the upload, render and download routes. Open: acceptance with a real 60 s recording; identity and audit of ADR-013 are not implemented in the repository, so the routes use the existing PIN and same-origin guards.

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | no claim: the story depends on 27.06, whose ledger status is still open |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-27-edicao-video-gravado/27.07-composicao-render-job.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-18 |
| Prototype (prototype) | skipped | Sem elemento visual novo | | the look of the captions was approved in 27.06 |
| Modeling (modeling) | done | | `../../harness-evolution/03-decisions/ADR-021-recorded-video-editing.md` | 27.07 notes: `fit` key, `caption-states@1` use, `render.json` |
| Development (dev) | done | | `ui/server/services/video-render*.service.js`, `video-queue.service.js`, `video-upload.service.js`, `ui/server/controllers/video.controller.js`, `tools/video-render.js` | |
| Tests (tests) | done | | `tests/video-render.test.js`, `tests/video-render-queue.test.js` | CP-01 to CP-18 pass; no 60 s real recording yet |
| Review (review) | done | | `../../../tests/video-review-fixes.test.js` | code review of 2026-11-28: 10 findings, all fixed |
| Commit and PR (commit-pr) | done | | | on main; latest commit on these paths: 07b5aa3 |
